import { 
  Product, 
  SaleTransaction, 
  DemandForecast, 
  InventoryRecommendation, 
  InventoryAlert, 
  BusinessSummary,
  MLPredictRequest,
  MLPredictResponse
} from '../types';
import { 
  getProducts, 
  addProduct, 
  updateProduct as updateProductDb, 
  deleteProduct as deleteProductDb, 
  getSales, 
  addSale, 
  bulkAddSales,
  getPredictions, 
  updatePredictionInDb,
  getInventoryAlerts, 
  markAlertReadInDb,
  getRecommendationsFromDb,
  saveRecommendationsToDb,
  updateRecommendationStatusInDb,
  clearAllSalesData
} from './dbService';
import { 
  runOptimizationEngine, 
  calculateProductOptimization, 
  generateActionableRecommendations,
  ProductInventoryOptimization 
} from './optimizationEngine';
import { INITIAL_RECOMMENDATIONS } from '../data/mockData';

export async function fetchSummary(): Promise<BusinessSummary> {
  const products = await getProducts();
  const sales = await getSales();
  const forecasts = await getPredictions();
  const optimizations = runOptimizationEngine(products, forecasts);

  const totalInventoryValue = products.reduce((acc, p) => acc + (p.currentStock * p.unitCost), 0);
  const lowStockSkusCount = optimizations.filter(o => o.status === 'REORDER').length;
  const outOfStockSkusCount = optimizations.filter(o => o.status === 'CRITICAL').length;
  const overstockedSkusCount = optimizations.filter(o => o.status === 'OVERSTOCK').length;
  const monthlyRevenue = sales.reduce((acc, s) => acc + s.totalRevenue, 0);

  const totalReorderCost = optimizations.reduce((acc, o) => {
    const p = products.find(prod => prod.id === o.productId);
    return acc + (o.recommendedOrder * (p?.unitCost || 20));
  }, 0);

  return {
    totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
    totalSkus: products.length,
    lowStockSkusCount,
    outOfStockSkusCount,
    overstockedSkusCount,
    stockoutRiskIndex: Math.min(100, (outOfStockSkusCount * 20) + (lowStockSkusCount * 5)),
    monthlyRevenue: Number(monthlyRevenue.toFixed(2)),
    pendingReordersValue: Number(totalReorderCost.toFixed(2)),
    carryingCostEstimateMonthly: Number((totalInventoryValue * 0.015).toFixed(2)),
  };
}

export async function fetchProducts(filters?: { category?: string; status?: string; search?: string }): Promise<Product[]> {
  let products = await getProducts();

  if (filters?.category && filters.category !== 'ALL') {
    products = products.filter(p => p.category === filters.category);
  }
  if (filters?.status && filters.status !== 'ALL') {
    products = products.filter(p => p.status === filters.status);
  }
  if (filters?.search && typeof filters.search === 'string') {
    const q = filters.search.toLowerCase();
    products = products.filter(p => 
      p.name.toLowerCase().includes(q) || 
      p.sku.toLowerCase().includes(q) || 
      p.supplier.toLowerCase().includes(q)
    );
  }

  return products;
}

export async function createProduct(productData: Partial<Product>): Promise<Product> {
  return addProduct(productData);
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
  return updateProductDb(id, updates);
}

export async function deleteProduct(id: string): Promise<{ success: boolean }> {
  return deleteProductDb(id);
}

export async function fetchSales(): Promise<SaleTransaction[]> {
  return getSales();
}

export async function createSale(saleData: Partial<SaleTransaction> & { promotion?: boolean; date?: string; quantitySold?: number; price?: number }): Promise<SaleTransaction> {
  return addSale(saleData);
}

export async function bulkCreateSales(
  salesList: Array<Partial<SaleTransaction> & { date?: string; quantitySold?: number; price?: number; promotion?: boolean }>,
  onProgress?: (processed: number, total: number) => void
): Promise<SaleTransaction[]> {
  return bulkAddSales(salesList, onProgress);
}

export async function fetchForecasts(): Promise<DemandForecast[]> {
  return getPredictions();
}

export async function fetchRecommendations(): Promise<InventoryRecommendation[]> {
  const products = await getProducts();
  const forecasts = await getPredictions();
  const optimizations = runOptimizationEngine(products, forecasts);
  const calculatedRecs = generateActionableRecommendations(optimizations, products);

  // Save generated recommendations to Firestore recommendations collection
  await saveRecommendationsToDb(calculatedRecs);

  // Fetch stored recommendations from Firestore
  const dbRecs = await getRecommendationsFromDb();

  const recMap = new Map<string, InventoryRecommendation>();
  dbRecs.forEach(r => recMap.set(r.id, r));
  calculatedRecs.forEach(r => {
    if (!recMap.has(r.id)) {
      recMap.set(r.id, r);
    }
  });

  return Array.from(recMap.values());
}

export async function updateRecommendationStatus(id: string, status: InventoryRecommendation['status']): Promise<InventoryRecommendation> {
  await updateRecommendationStatusInDb(id, status);
  const all = await fetchRecommendations();
  const target = all.find(r => r.id === id);
  if (target) return { ...target, status };
  return {
    id,
    productId: 'unknown',
    productName: 'Recommendation',
    productSku: 'SKU',
    type: 'REORDER_NOW',
    urgency: 'HIGH',
    title: 'Updated Recommendation',
    description: '',
    impactMetric: '',
    estimatedCostOrSavings: 0,
    recommendedAction: '',
    status,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchAlerts(): Promise<InventoryAlert[]> {
  return getInventoryAlerts();
}

export async function markAlertAsRead(id: string): Promise<{ success: boolean }> {
  const ok = await markAlertReadInDb(id);
  return { success: ok };
}

export async function sendAiChat(
  prompt: string, 
  history?: { sender: 'user' | 'assistant'; text: string }[],
  contextData?: { products?: Product[]; forecasts?: DemandForecast[] }
): Promise<{ reply: string }> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, history, contextData }),
  });
  if (!res.ok) throw new Error('Failed to connect with OptiStock AI');
  return res.json();
}

/**
 * Dedicated ML Prediction API Call: POST /predict
 * Input: { productId, historicalSales: [{ date, quantitySold }] }
 * Output: { productId, predictedDemand, confidence, modelType, stage, isMockBaseline }
 */
export async function requestMLPredict(payload: MLPredictRequest): Promise<MLPredictResponse> {
  const res = await fetch('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `ML Prediction service request failed with status ${res.status}`);
  }

  return res.json();
}

/**
 * Triggers ML demand forecasting for a product using actual historical sales from Firestore
 */
export async function triggerMLDemandForecast(productId: string): Promise<DemandForecast> {
  const products = await getProducts();
  const sales = await getSales();
  const existingForecasts = await getPredictions();

  const product = products.find(p => p.id === productId || p.sku === productId);
  const pId = product ? product.id : productId;
  const productName = product ? product.name : 'Selected Product';
  const productSku = product ? product.sku : productId;
  const currentStock = product ? product.currentStock : 20;

  // Filter historical sales for this product
  const productSales = sales.filter(s => s.productId === pId || s.productSku === productSku || s.productName === productName);

  const historicalSalesPoints = productSales.map(s => ({
    date: s.date || (s.timestamp ? s.timestamp.split('T')[0] : new Date().toISOString().split('T')[0]),
    quantitySold: s.quantitySold ?? s.quantity ?? 1,
  }));

  // Call POST /predict ML Endpoint
  const mlRes = await requestMLPredict({
    productId: pId,
    historicalSales: historicalSalesPoints,
  });

  const predictedDemand = mlRes.predictedDemand;
  const confidencePct = Math.round(mlRes.confidence * 100);

  // OptiStock Inventory Optimization Calculations
  const optResult = calculateProductOptimization(
    {
      id: pId,
      name: productName,
      sku: productSku,
      category: product?.category || 'General',
      currentStock,
      salesVelocityPerDay: product?.salesVelocityPerDay || 2,
    },
    predictedDemand,
    {
      confidencePct,
      modelType: mlRes.modelType,
      isPythonService: mlRes.isPythonService,
    }
  );

  const updatedForecast: Partial<DemandForecast> = {
    productId: pId,
    productName,
    productSku,
    category: product?.category || 'General',
    currentStock,
    historicalAvgMonthly: Math.round(historicalSalesPoints.reduce((acc, p) => acc + p.quantitySold, 0) || 50),
    projectedNextMonthDemand: predictedDemand,
    forecastConfidencePct: confidencePct,
    suggestedReorderQuantity: optResult.recommendedOrder,
    predictedDaysUntilStockout: optResult.estimatedStockoutDays,
    seasonalityMultiplier: 1.1,
    monthlyTrend: [
      { month: 'Jul', actual: Math.round(predictedDemand * 0.8), forecast: Math.round(predictedDemand * 0.8), upperBound: Math.round(predictedDemand * 0.85), lowerBound: Math.round(predictedDemand * 0.75) },
      { month: 'Aug', forecast: predictedDemand, upperBound: Math.round(predictedDemand * 1.1), lowerBound: Math.round(predictedDemand * 0.9) },
      { month: 'Sep', forecast: Math.round(predictedDemand * 1.15), upperBound: Math.round(predictedDemand * 1.25), lowerBound: Math.round(predictedDemand * 1.05) },
    ],
    modelType: mlRes.modelType,
    stage: mlRes.stage,
    isMockBaseline: mlRes.isMockBaseline,
    isPythonService: mlRes.isPythonService,
    pythonServiceError: mlRes.pythonServiceError,
    serviceUrl: mlRes.serviceUrl,
  };

  const existing = existingForecasts.find(f => f.productId === pId || f.productSku === productSku);
  const forecastId = existing ? existing.id : `fc-${pId}`;

  const savedForecast = await updatePredictionInDb(forecastId, updatedForecast);

  // Save generated recommendations to Firestore recommendations collection
  if (product) {
    const recs = generateActionableRecommendations([optResult], [product]);
    await saveRecommendationsToDb(recs);
  }

  return savedForecast;
}

export async function clearSalesData(): Promise<void> {
  return clearAllSalesData();
}
