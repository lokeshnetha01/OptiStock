import os
import json
import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
import xgboost as xgb
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


class XGBoostDemandModel:
    """
    XGBoost Regressor for product demand forecasting.
    Predicts quantitySold using temporal, price, promotion, lag, and rolling features.
    """

    def __init__(
        self,
        n_estimators: int = 150,
        learning_rate: float = 0.05,
        max_depth: int = 5,
        subsample: float = 0.8,
        colsample_bytree: float = 0.8,
        random_state: int = 42
    ):
        self.feature_columns = [
            'productId',
            'price',
            'promotion',
            'day_of_week',
            'day_of_month',
            'month',
            'week_of_year',
            'lag_1',
            'lag_7',
            'lag_14',
            'rolling_7',
            'rolling_14'
        ]
        
        self.model = xgb.XGBRegressor(
            n_estimators=n_estimators,
            learning_rate=learning_rate,
            max_depth=max_depth,
            subsample=subsample,
            colsample_bytree=colsample_bytree,
            objective='reg:squarederror',
            random_state=random_state
        )
        self.product_map: Dict[str, int] = {}
        self.is_trained = False

    def train(
        self,
        X_train: pd.DataFrame,
        y_train: pd.Series,
        X_val: Optional[pd.DataFrame] = None,
        y_val: Optional[pd.Series] = None
    ) -> Dict[str, Any]:
        """
        Trains XGBoost Regressor on feature matrix X_train and target y_train (quantitySold).
        """
        X_tr = X_train[self.feature_columns]
        
        eval_set = []
        if X_val is not None and y_val is not None:
            eval_set = [(X_val[self.feature_columns], y_val)]

        if eval_set:
            self.model.fit(
                X_tr,
                y_train,
                eval_set=eval_set,
                verbose=False
            )
        else:
            self.model.fit(X_tr, y_train)

        self.is_trained = True
        return {"status": "success", "samples_trained": len(X_train)}

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        """
        Predicts expected sales quantity. Clips negative predictions to zero.
        """
        if not self.is_trained:
            raise RuntimeError("Model is not trained. Call train() or load() before predicting.")

        X_input = X[self.feature_columns]
        raw_predictions = self.model.predict(X_input)
        return np.clip(raw_predictions, a_min=0, a_max=None)

    def evaluate(self, X_test: pd.DataFrame, y_test: pd.Series) -> Dict[str, float]:
        """
        Evaluates model performance against test dataset returning MAE, RMSE, and R2.
        """
        predictions = self.predict(X_test)
        
        mae = float(mean_absolute_error(y_test, predictions))
        rmse = float(np.sqrt(mean_squared_error(y_test, predictions)))
        r2 = float(r2_score(y_test, predictions)) if len(y_test) > 1 else 0.0

        return {
            "mae": round(mae, 4),
            "rmse": round(rmse, 4),
            "r2_score": round(r2, 4)
        }

    def save_model(
        self, 
        model_path: str = "models/demand_forecast_model.json",
        metadata_path: str = "models/model_metadata.json"
    ) -> Tuple[str, str]:
        """
        Saves XGBoost model to JSON format and metadata (feature column order, product map) to metadata_path.
        """
        os.makedirs(os.path.dirname(model_path), exist_ok=True)
        os.makedirs(os.path.dirname(metadata_path), exist_ok=True)

        self.model.save_model(model_path)

        metadata = {
            "feature_columns": self.feature_columns,
            "product_map": self.product_map,
            "is_trained": self.is_trained
        }
        with open(metadata_path, "w") as f:
            json.dump(metadata, f, indent=2)

        # Also save feature_columns.json explicitly for feature column reference
        feature_cols_path = os.path.join(os.path.dirname(model_path), "feature_columns.json")
        with open(feature_cols_path, "w") as f:
            json.dump({"feature_columns": self.feature_columns}, f, indent=2)

        return model_path, metadata_path

    def load_model(
        self, 
        model_path: str = "models/demand_forecast_model.json",
        metadata_path: str = "models/model_metadata.json"
    ) -> bool:
        """
        Loads pre-trained XGBoost model weights from JSON and metadata configuration.
        """
        if not os.path.exists(model_path):
            return False

        self.model.load_model(model_path)

        if os.path.exists(metadata_path):
            with open(metadata_path, "r") as f:
                meta = json.load(f)
                self.feature_columns = meta.get("feature_columns", self.feature_columns)
                self.product_map = meta.get("product_map", {})
                self.is_trained = meta.get("is_trained", True)
        else:
            self.is_trained = True

        return True
