from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Union
from contextlib import asynccontextmanager
import os
import datetime
import pandas as pd
import numpy as np

from train import run_training_pipeline
from model import XGBoostDemandModel
from preprocessing import (
    clean_and_aggregate_sales_data,
    engineer_features,
    generate_7day_recursive_forecast,
    FEATURE_COLUMNS
)

MODEL_PATH = "models/demand_forecast_model.json"
METADATA_PATH = "models/model_metadata.json"
_MODEL_CACHE: Optional[XGBoostDemandModel] = None


def get_loaded_model() -> Optional[XGBoostDemandModel]:
    """
    Loads pre-trained XGBoost model into memory cache once at application startup.
    Avoids re-reading or retraining on every request.
    """
    global _MODEL_CACHE
    if _MODEL_CACHE is not None and _MODEL_CACHE.is_trained:
        return _MODEL_CACHE

    if os.path.exists(MODEL_PATH):
        try:
            model = XGBoostDemandModel()
            if model.load_model(model_path=MODEL_PATH, metadata_path=METADATA_PATH) and model.is_trained:
                _MODEL_CACHE = model
                return _MODEL_CACHE
        except Exception as err:
            print(f"[OptiStock Engine] Error loading model file {MODEL_PATH}: {err}")
            return None

    return None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    FastAPI lifespan handler: Loads trained XGBoost model into memory ONCE at app startup.
    """
    print("[OptiStock Engine] Initializing FastAPI server...")
    model = get_loaded_model()
    if model:
        print(f"[OptiStock Engine] Successfully pre-loaded trained XGBoost model from '{MODEL_PATH}'.")
    else:
        print(f"[OptiStock Engine] Warning: Model file '{MODEL_PATH}' not found. Train model before generating predictions.")
    yield


app = FastAPI(
    title="OptiStock ML Demand Forecasting Engine",
    description="Python FastAPI backend powered by XGBoost for 7-day inventory demand prediction.",
    version="3.0.0",
    lifespan=lifespan
)


# Input Pydantic Schemas
class SalesRecord(BaseModel):
    date: str = Field(..., description="Date of transaction in YYYY-MM-DD or ISO format")
    productId: str = Field(..., description="Unique product ID or SKU identifier")
    quantitySold: float = Field(..., description="Quantity sold on date")
    price: float = Field(..., description="Unit selling price")
    promotion: Optional[int] = Field(0, description="1 if promotional discount applied, else 0")
    storeId: Optional[str] = Field("default_store", description="Optional store or location identifier")


class TrainingRequest(BaseModel):
    salesData: List[SalesRecord] = Field(..., description="List of historical sales records from Firestore/CSV")
    trainRatio: Optional[float] = Field(0.8, description="Ratio of records reserved for training (default 0.8)")


class PredictionRequest(BaseModel):
    productId: Optional[str] = Field(None, description="Optional target product ID to forecast")
    salesData: List[SalesRecord] = Field(..., description="Historical sales records required to compute time-series lag/rolling features")
    price: Optional[float] = Field(None, description="Optional price override for future forecast horizon")
    promotion: Optional[int] = Field(None, description="Optional promotional discount override for future forecast horizon")
    forecastDays: Optional[int] = Field(7, description="Number of future days to forecast (default 7 days)")


# Output Response Schemas
class ForecastDay(BaseModel):
    forecastDate: str
    predictedQuantity: float


class ProductForecastResponse(BaseModel):
    productId: str
    forecast: List[ForecastDay]


class MultiProductForecastResponse(BaseModel):
    status: str
    forecastHorizonDays: int
    results: List[ProductForecastResponse]


@app.get("/")
def read_root():
    model = get_loaded_model()
    return {
        "service": "OptiStock XGBoost Demand Forecasting Backend",
        "status": "online",
        "model_status": "loaded" if (model and model.is_trained) else "not_found",
        "model_path": MODEL_PATH
    }


@app.get("/health")
def health_check():
    """
    Returns exact service health response:
    {
      "status": "ok",
      "model": "loaded" | "not_loaded"
    }
    """
    model = get_loaded_model()
    is_loaded = (model is not None and model.is_trained)
    return {
        "status": "ok",
        "model": "loaded" if is_loaded else "not_loaded"
    }


@app.post("/train", status_code=status.HTTP_200_OK)
def train_model_endpoint(payload: TrainingRequest):
    """
    Train XGBoost model on actual imported sales data from Firestore or CSV.
    Uses strict chronological 80/20 train/test split and saves trained model to models/demand_forecast_model.json.
    """
    global _MODEL_CACHE

    if not payload.salesData or len(payload.salesData) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot train model on empty sales data. Please provide imported sales records."
        )

    try:
        raw_dict_list = [record.model_dump() for record in payload.salesData]
        results = run_training_pipeline(
            sales_data=raw_dict_list,
            model_save_path=MODEL_PATH,
            metadata_save_path=METADATA_PATH,
            train_ratio=payload.trainRatio or 0.8
        )

        _MODEL_CACHE = None
        get_loaded_model()

        return results
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error executing training pipeline: {str(e)}"
        )


@app.post("/predict", response_model=Union[ProductForecastResponse, List[ProductForecastResponse], MultiProductForecastResponse])
def predict_demand_endpoint(payload: PredictionRequest):
    """
    POST /predict
    Loads pre-trained XGBoost model and generates 7-day demand forecasts for requested product(s).
    
    Response format for a single product request:
    {
      "productId": "product_1",
      "forecast": [
        { "forecastDate": "2026-08-15", "predictedQuantity": 18.0 },
        { "forecastDate": "2026-08-16", "predictedQuantity": 21.0 }
      ]
    }
    """
    # 1. Verify model is loaded from disk
    model = get_loaded_model()
    if model is None or not model.is_trained:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Trained XGBoost model file '{MODEL_PATH}' not found or not trained. Please execute training first."
        )

    # 2. Check historical sales data presence
    if not payload.salesData or len(payload.salesData) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Historical sales data required to compute time-series lag/rolling features for predictions."
        )

    try:
        raw_dict_list = [record.model_dump() for record in payload.salesData]
        aggregated_df, current_product_map = clean_and_aggregate_sales_data(raw_dict_list)

        # Merge product mapping from model metadata
        combined_map = {**model.product_map, **current_product_map}

        # Handle specific target productId filter if provided
        target_pid = payload.productId
        if target_pid is not None and str(target_pid).strip():
            target_pid = str(target_pid).strip()
            aggregated_df = aggregated_df[aggregated_df['productId_str'] == target_pid]
            if aggregated_df.empty:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product ID '{target_pid}' not found in provided historical sales dataset."
                )

        forecast_horizon = payload.forecastDays or 7
        results_list: List[ProductForecastResponse] = []

        for p_str, p_group in aggregated_df.groupby('productId_str'):
            p_group_sorted = p_group.sort_values('date').reset_index(drop=True)
            historical_days = len(p_group_sorted)

            # Requires at least 14 days of history for lag_14 and rolling_14 features
            forecast_list, err_msg = generate_7day_recursive_forecast(
                product_df=p_group_sorted,
                model=model,
                feature_columns=model.feature_columns,
                product_map=combined_map,
                forecast_days=forecast_horizon,
                min_historical_days=14,
                future_price=payload.price,
                future_promotion=payload.promotion
            )

            if err_msg or forecast_list is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient historical data for product '{p_str}'. Required at least 14 days of historical sales records to compute lag_14 and rolling_14 features, but found {historical_days} day(s)."
                )

            forecast_days_objects = [
                ForecastDay(
                    forecastDate=item["forecastDate"],
                    predictedQuantity=item["predictedQuantity"]
                )
                for item in forecast_list
            ]

            results_list.append(ProductForecastResponse(
                productId=str(p_str),
                forecast=forecast_days_objects
            ))

        if len(results_list) == 1:
            return results_list[0]
        else:
            return MultiProductForecastResponse(
                status="success",
                forecastHorizonDays=forecast_horizon,
                results=results_list
            )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating predictions: {str(e)}"
        )
