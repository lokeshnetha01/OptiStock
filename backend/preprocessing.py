import pandas as pd
import numpy as np
from typing import List, Dict, Any, Tuple, Optional

# Required exact feature set for Stage 2 & 3 XGBoost model
FEATURE_COLUMNS = [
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


def clean_and_aggregate_sales_data(raw_data: List[Dict[str, Any]]) -> Tuple[pd.DataFrame, Dict[str, int]]:
    """
    Cleans raw historical sales records, groups by daily date and product ID,
    fills timeline gaps per product, and creates numeric product mappings.

    Expected fields per record:
    - date (str or datetime)
    - productId (str)
    - quantitySold (float/int)
    - price (float)
    - promotion (int/bool)
    """
    if not raw_data:
        raise ValueError("Sales dataset is empty. Cannot process empty data.")

    df = pd.DataFrame(raw_data)

    required_cols = ['date', 'productId']
    for col in required_cols:
        if col not in df.columns:
            raise KeyError(f"Missing required field in sales data: {col}")

    df['date'] = pd.to_datetime(df['date'], errors='coerce')
    df = df.dropna(subset=['date'])

    df['productId_str'] = df['productId'].astype(str)
    df['quantitySold'] = pd.to_numeric(df.get('quantitySold', df.get('quantity', 1)), errors='coerce').fillna(0)
    df['price'] = pd.to_numeric(df.get('price', df.get('unitPrice', 0.0)), errors='coerce').fillna(0.0)

    if 'promotion' in df.columns:
        df['promotion'] = df['promotion'].astype(int)
    else:
        df['promotion'] = 0

    # Build unique mapping for productId -> integer code
    unique_pids = sorted(df['productId_str'].unique())
    product_map = {pid: idx for idx, pid in enumerate(unique_pids)}

    # Group by date and productId_str
    group_cols = ['date', 'productId_str']
    aggregated = df.groupby(group_cols).agg({
        'quantitySold': 'sum',
        'price': 'mean',
        'promotion': 'max'
    }).reset_index()

    # Build continuous daily timeline per product
    processed_dfs = []
    for p_str, group in aggregated.groupby('productId_str'):
        group = group.sort_values('date').set_index('date')
        
        min_date = group.index.min()
        max_date = group.index.max()
        full_idx = pd.date_range(start=min_date, end=max_date, freq='D', name='date')

        reindexed = group.reindex(full_idx)
        reindexed['productId_str'] = p_str
        reindexed['productId'] = product_map.get(p_str, 0)
        reindexed['quantitySold'] = reindexed['quantitySold'].fillna(0)
        reindexed['price'] = reindexed['price'].ffill().bfill().fillna(0.0)
        reindexed['promotion'] = reindexed['promotion'].fillna(0)

        processed_dfs.append(reindexed.reset_index())

    if not processed_dfs:
        raise ValueError("Failed to aggregate valid sales records.")

    full_df = pd.concat(processed_dfs, ignore_index=True)
    full_df = full_df.sort_values(['productId_str', 'date']).reset_index(drop=True)

    return full_df, product_map


def engineer_features(
    df: pd.DataFrame, 
    product_map: Optional[Dict[str, int]] = None
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Engineers calendar, lag, and rolling features per product.
    Prevents data leakage by shifting rolling window by 1 day.
    
    Returns:
    - (full_featured_df, valid_training_df)
      valid_training_df has NaN rows dropped due to insufficient historical lag days.
    """
    df = df.copy()
    df['date'] = pd.to_datetime(df['date'])
    df = df.sort_values(['productId_str', 'date']).reset_index(drop=True)

    if product_map is not None:
        df['productId'] = df['productId_str'].map(product_map).fillna(-1).astype(int)

    # Temporal Calendar Features
    df['day_of_week'] = df['date'].dt.dayofweek
    df['day_of_month'] = df['date'].dt.day
    df['month'] = df['date'].dt.month
    df['week_of_year'] = df['date'].dt.isocalendar().week.astype(int)

    feature_dfs = []
    for p_str, group in df.groupby('productId_str'):
        g = group.copy()
        
        # Lag features
        g['lag_1'] = g['quantitySold'].shift(1)
        g['lag_7'] = g['quantitySold'].shift(7)
        g['lag_14'] = g['quantitySold'].shift(14)

        # Rolling average features (shifted by 1 to prevent current day target leakage)
        shifted_qty = g['quantitySold'].shift(1)
        g['rolling_7'] = shifted_qty.rolling(window=7, min_periods=7).mean()
        g['rolling_14'] = shifted_qty.rolling(window=14, min_periods=14).mean()

        feature_dfs.append(g)

    featured_df = pd.concat(feature_dfs, ignore_index=True)

    # For training, drop rows where lag/rolling features are unavailable due to lack of prior history
    valid_train_df = featured_df.dropna(subset=FEATURE_COLUMNS).copy()
    valid_train_df = valid_train_df.sort_values('date').reset_index(drop=True)

    return featured_df, valid_train_df


def chronological_split(
    df: pd.DataFrame, 
    train_ratio: float = 0.8
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Performs strict chronological time-based 80/20 train/test split.
    No random sampling to avoid time-series lookahead leakage.
    """
    sorted_df = df.sort_values('date').reset_index(drop=True)
    split_idx = int(len(sorted_df) * train_ratio)

    train_df = sorted_df.iloc[:split_idx].copy()
    test_df = sorted_df.iloc[split_idx:].copy()

    return train_train, test_df if 'train_train' in locals() else (train_df, test_df)


def generate_7day_recursive_forecast(
    product_df: pd.DataFrame,
    model: Any,
    feature_columns: List[str],
    product_map: Dict[str, int],
    forecast_days: int = 7,
    min_historical_days: int = 14,
    future_price: Optional[float] = None,
    future_promotion: Optional[int] = None
) -> Tuple[Optional[List[Dict[str, Any]]], Optional[str]]:
    """
    Generates a 7-day future demand forecast for a single product using the trained XGBoost model.
    """
    if len(product_df) < min_historical_days:
        return None, f"Insufficient historical sales records for product. Required at least {min_historical_days} consecutive days to compute lag/rolling features, but found {len(product_df)} day(s)."

    rolling_df = product_df.sort_values('date').copy().reset_index(drop=True)
    max_date = rolling_df['date'].max()
    p_str = str(rolling_df['productId_str'].iloc[-1])
    p_id = product_map.get(p_str, 0)
    
    price_to_use = future_price if future_price is not None else float(rolling_df['price'].iloc[-1])
    promo_to_use = future_promotion if future_promotion is not None else 0

    forecasts = []

    for step in range(1, forecast_days + 1):
        future_date = max_date + pd.Timedelta(days=step)

        future_row = pd.DataFrame([{
            'date': future_date,
            'productId_str': p_str,
            'productId': p_id,
            'quantitySold': 0.0,
            'price': price_to_use,
            'promotion': promo_to_use
        }])

        candidate_df = pd.concat([rolling_df, future_row], ignore_index=True)
        featured_all, _ = engineer_features(candidate_df, product_map=product_map)

        future_feature_row = featured_all[featured_all['date'] == future_date]
        if future_feature_row.empty:
            break

        pred_array = model.predict(future_feature_row[feature_columns])
        pred_qty = float(np.round(max(0.0, float(pred_array[0])), 2))

        forecasts.append({
            "forecastDate": future_date.strftime("%Y-%m-%d"),
            "predictedQuantity": pred_qty
        })

        # Update candidate_df with predicted quantity for subsequent lag calculations
        candidate_df.loc[candidate_df['date'] == future_date, 'quantitySold'] = pred_qty
        rolling_df = candidate_df

    return forecasts, None
