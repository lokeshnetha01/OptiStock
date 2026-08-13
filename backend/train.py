import os
import json
import argparse
from datetime import datetime
from typing import List, Dict, Any, Optional

from preprocessing import (
    clean_and_aggregate_sales_data,
    engineer_features,
    chronological_split,
    FEATURE_COLUMNS
)
from model import XGBoostDemandModel


def run_training_pipeline(
    sales_data: List[Dict[str, Any]],
    model_save_path: str = "models/demand_forecast_model.json",
    metadata_save_path: str = "models/model_metadata.json",
    train_ratio: float = 0.8
) -> Dict[str, Any]:
    """
    Executes Stage 2 XGBoost Model Training Pipeline:
    1. Ingests raw historical sales data from OptiStock app / Firestore.
    2. Aggregates sales into daily timeline and creates numeric product mappings.
    3. Engineers features: productId, price, promotion, day_of_week, day_of_month, month, week_of_year, lag_1, lag_7, lag_14, rolling_7, rolling_14.
    4. Safely drops rows where lag/rolling features are unavailable due to lack of prior history.
    5. Performs strict chronological 80/20 train/test split.
    6. Fits XGBoost Regressor to predict target variable `quantitySold`.
    7. Evaluates performance calculating MAE, RMSE, R² score.
    8. Saves trained model to models/demand_forecast_model.json and feature column order.
    """
    if not sales_data:
        raise ValueError("Cannot train model: Sales dataset is empty.")

    num_raw_records = len(sales_data)

    # 1. Clean and aggregate sales data into daily timeline per product
    aggregated_df, product_map = clean_and_aggregate_sales_data(sales_data)
    num_products = len(product_map)

    # 2. Engineer required features & remove unusable initial rows safely
    full_featured_df, valid_train_df = engineer_features(aggregated_df, product_map=product_map)

    if valid_train_df.empty:
        raise ValueError("Insufficient historical data to compute required lag_14 and rolling_14 features across products.")

    # 3. Chronological 80/20 train/test split (no random split)
    train_df, test_df = chronological_split(valid_train_df, train_ratio=train_ratio)
    num_train_records = len(train_df)
    num_test_records = len(test_df)

    # 4. Initialize and Train XGBoost Regressor
    demand_model = XGBoostDemandModel(
        n_estimators=150,
        learning_rate=0.05,
        max_depth=5,
        subsample=0.8,
        colsample_bytree=0.8
    )
    demand_model.product_map = product_map

    X_train = train_df[FEATURE_COLUMNS]
    y_train = train_df['quantitySold']

    X_test = test_df[FEATURE_COLUMNS]
    y_test = test_df['quantitySold']

    demand_model.train(X_train, y_train, X_val=X_test, y_val=y_test)

    # 5. Model Evaluation (MAE, RMSE, R²)
    eval_metrics = demand_model.evaluate(X_test, y_test)
    mae = eval_metrics["mae"]
    rmse = eval_metrics["rmse"]
    r2 = eval_metrics["r2_score"]

    # 6. Save Model & Feature Metadata
    saved_model_file, saved_meta_file = demand_model.save_model(
        model_path=model_save_path,
        metadata_path=metadata_save_path
    )

    # Logging output as requested
    print("==================================================")
    print("   OPTISTOCK DEMAND FORECASTING TRAINING LOGS     ")
    print("==================================================")
    print(f"Number of raw records     : {num_raw_records}")
    print(f"Number of products        : {num_products}")
    print(f"Number of training records: {num_train_records}")
    print(f"Number of testing records : {num_test_records}")
    print("--------------------------------------------------")
    print("MODEL EVALUATION METRICS:")
    print(f"  MAE      : {mae}")
    print(f"  RMSE     : {rmse}")
    print(f"  R² Score : {r2}")
    print("--------------------------------------------------")
    print(f"Trained model saved to    : {saved_model_file}")
    print(f"Metadata saved to         : {saved_meta_file}")
    print("==================================================")

    return {
        "status": "success",
        "timestamp": datetime.utcnow().isoformat(),
        "num_raw_records": num_raw_records,
        "num_products": num_products,
        "num_train_records": num_train_records,
        "num_test_records": num_test_records,
        "metrics": {
            "MAE": mae,
            "RMSE": rmse,
            "R2": r2
        },
        "model_file": saved_model_file,
        "metadata_file": saved_meta_file
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="OptiStock XGBoost Demand Forecasting Model Trainer")
    parser.add_argument("--input-file", type=str, help="Path to JSON file containing actual historical sales data")
    parser.add_argument("--save-path", type=str, default="models/demand_forecast_model.json", help="Path to save trained XGBoost model JSON")
    
    args = parser.parse_args()

    if args.input_file and os.path.exists(args.input_file):
        with open(args.input_file, 'r') as f:
            data = json.load(f)
        results = run_training_pipeline(data, model_save_path=args.save_path)
    else:
        print("Usage: python backend/train.py --input-file <path_to_sales_json>")
        print("Or run via FastAPI backend or training script with actual sales data.")
