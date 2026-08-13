import { Product, DemandForecast, InventoryRecommendation, MLPredictResponse } from '../types';

export type InventoryOptimizationStatus = 'HEALTHY' | 'REORDER' | 'CRITICAL' | 'OVERSTOCK';

export interface ProductInventoryOptimization {
  productId: string;
  productName: string;
  productSku: string;
  category: string;
  currentStock: number;
  predictedDemand: number;
  safetyStock: number;       // Safety Stock = Predicted Demand × 10%
  requiredStock: number;     // Required Stock = Predicted Demand + Safety Stock
  recommendedOrder: number;  // Recommended Order = Required Stock - Current Stock (min 0)
  status: InventoryOptimizationStatus;
  estimatedStockoutDays: number; // Stock / Daily Velocity
  confidencePct: number;
  modelType?: string;
  isPythonService?: boolean;
  lastCalculatedAt: string;
}

/**
 * OptiStock Inventory Optimization Engine Core Formula
 * 
 * Rules:
 * 1. Safety Stock = Math.round(Predicted Demand * 0.10)
 * 2. Required Stock = Predicted Demand + Safety Stock
 * 3. Recommended Order = Math.max(0, Required Stock - Current Stock)
 * 4. Status Rules:
 *    - CRITICAL: Current Stock == 0 OR Current Stock < (Predicted Demand * 0.5) OR Estimated Stockout Days <= 3 (and Current Stock < Required Stock)
 *    - OVERSTOCK: Current Stock >= Math.round(Required Stock * 1.5) OR Current Stock >= Math.round(Predicted Demand * 1.8)
 *    - REORDER: Current Stock < Required Stock (and not CRITICAL)
 *    - HEALTHY: Current Stock >= Required Stock (and not OVERSTOCK)
 * 5. Estimated Stockout Days = Current Stock / Daily Velocity (where Daily Velocity = Predicted Demand / 30)
 */
export function calculateProductOptimization(
  product: Partial<Product> & { id: string; currentStock: number },
  predictedDemand: number,
  options?: {
    confidencePct?: number;
    modelType?: string;
    isPythonService?: boolean;
  }
): ProductOptimizationResult {
  const currentStock = Math.max(0, Number(product.currentStock) || 0);
  const pDemand = Math.max(0, Math.round(Number(predictedDemand) || 0));

  // 1. Safety Stock = Predicted Demand × 10%
  const safetyStock = Math.round(pDemand * 0.10);

  // 2. Required Stock = Predicted Demand + Safety Stock
  const requiredStock = pDemand + safetyStock;

  // 3. Recommended Order = Required Stock - Current Stock (If < 0, set to 0)
  const rawOrder = requiredStock - currentStock;
  const recommendedOrder = Math.max(0, rawOrder);

  // 4. Daily Velocity & Estimated Stockout Days
  const dailyVelocity = pDemand > 0 ? (pDemand / 30.0) : (product.salesVelocityPerDay || 0.1);
  let estimatedStockoutDays = 999;
  if (currentStock === 0) {
    estimatedStockoutDays = 0;
  } else if (dailyVelocity > 0) {
    estimatedStockoutDays = Math.max(0, Math.round((currentStock / dailyVelocity) * 10) / 10);
  }

  // 5. Inventory Status Rules
  let status: InventoryOptimizationStatus = 'HEALTHY';

  const isSignificantlyBelowDemand = pDemand > 0 && currentStock < Math.round(pDemand * 0.5);
  const isImminentStockout = currentStock === 0 || (estimatedStockoutDays <= 3 && currentStock < requiredStock);

  if (isImminentStockout || isSignificantlyBelowDemand) {
    status = 'CRITICAL';
  } else if (currentStock < requiredStock) {
    status = 'REORDER';
  } else if (currentStock >= Math.round(requiredStock * 1.5) || (pDemand > 0 && currentStock >= Math.round(pDemand * 1.8))) {
    status = 'OVERSTOCK';
  } else {
    status = 'HEALTHY';
  }

  return {
    productId: product.id,
    productName: product.name || 'Product',
    productSku: product.sku || product.id,
    category: product.category || 'General',
    currentStock,
    predictedDemand: pDemand,
    safetyStock,
    requiredStock,
    recommendedOrder,
    status,
    estimatedStockoutDays,
    confidencePct: options?.confidencePct ?? 88,
    modelType: options?.modelType || 'OptiStock ML Engine',
    isPythonService: options?.isPythonService ?? false,
    lastCalculatedAt: new Date().toISOString(),
  };
}

export type ProductOptimizationResult = ProductInventoryOptimization;

/**
 * Runs OptiStock Inventory Optimization Engine for a list of products using their ML forecasts
 */
export function runOptimizationEngine(
  products: Product[],
  forecasts: DemandForecast[]
): ProductInventoryOptimization[] {
  return products.map((product) => {
    // Find matching ML prediction for this product
    const matchingForecast = forecasts.find(
      (f) => f.productId === product.id || f.productSku === product.sku
    );

    const predictedDemand = matchingForecast
      ? matchingForecast.projectedNextMonthDemand
      : Math.round((product.salesVelocityPerDay || 3) * 30);

    return calculateProductOptimization(product, predictedDemand, {
      confidencePct: matchingForecast?.forecastConfidencePct,
      modelType: matchingForecast?.modelType,
      isPythonService: matchingForecast?.isPythonService,
    });
  });
}

/**
 * Transforms Optimization Results into Actionable Inventory Recommendations
 */
export function generateActionableRecommendations(
  optimizations: ProductInventoryOptimization[],
  products: Product[]
): InventoryRecommendation[] {
  const recommendations: InventoryRecommendation[] = [];

  optimizations.forEach((opt) => {
    const product = products.find((p) => p.id === opt.productId || p.sku === opt.productSku);
    const unitCost = product?.unitCost || 25;
    const supplierName = product?.supplier || 'Default Supplier';
    const salesVelocityPerDay = product?.salesVelocityPerDay || (opt.predictedDemand > 0 ? opt.predictedDemand / 30 : 1);
    const leadTimeDays = product?.leadTimeDays || 7;

    if (opt.status === 'CRITICAL') {
      const stockoutStr = opt.estimatedStockoutDays === 0 ? '0 days (Currently OUT OF STOCK)' : `${opt.estimatedStockoutDays} days`;
      recommendations.push({
        id: `rec-critical-${opt.productId}`,
        productId: opt.productId,
        productName: opt.productName,
        productSku: opt.productSku,
        type: 'REORDER_NOW',
        urgency: 'HIGH',
        title: `CRITICAL STOCKOUT RISK: ${opt.productName}`,
        description: `Current stock (${opt.currentStock} units) is critically below predicted demand (${opt.predictedDemand} units). Estimated stockout: ${stockoutStr}. Required stock with 10% safety buffer is ${opt.requiredStock} units.`,
        impactMetric: `Prevent stockout and protect ~$${Math.round(opt.predictedDemand * (product?.sellingPrice || 50)).toLocaleString()} in sales revenue`,
        estimatedCostOrSavings: Math.round(opt.recommendedOrder * unitCost),
        recommendedAction: `Immediately order ${opt.recommendedOrder} units from ${supplierName} (Safety Stock: ${opt.safetyStock} units).`,
        quantity: opt.recommendedOrder,
        supplierName,
        status: 'PENDING',
        createdAt: new Date().toISOString(),

        whatText: `Order ${opt.recommendedOrder} units of ${opt.productName}.`,
        whyText: `Current stock (${opt.currentStock} units) is critically below predicted 30-day demand (${opt.predictedDemand} units).`,
        riskText: `Estimated stockout in ${stockoutStr}.`,
        confidencePct: opt.confidencePct,

        currentStock: opt.currentStock,
        predictedDemand: opt.predictedDemand,
        safetyStock: opt.safetyStock,
        requiredStock: opt.requiredStock,
        estimatedStockoutDays: opt.estimatedStockoutDays,
        salesVelocityPerDay,
        leadTimeDays,
      });
    } else if (opt.status === 'REORDER') {
      recommendations.push({
        id: `rec-reorder-${opt.productId}`,
        productId: opt.productId,
        productName: opt.productName,
        productSku: opt.productSku,
        type: 'REORDER_NOW',
        urgency: 'MEDIUM',
        title: `Reorder Required: ${opt.productName}`,
        description: `Current stock (${opt.currentStock} units) is less than required stock (${opt.requiredStock} units = ${opt.predictedDemand} demand + ${opt.safetyStock} safety stock).`,
        impactMetric: `Maintain healthy inventory level & avoid future stockouts`,
        estimatedCostOrSavings: Math.round(opt.recommendedOrder * unitCost),
        recommendedAction: `Place reorder for ${opt.recommendedOrder} units to restore optimal stock levels.`,
        quantity: opt.recommendedOrder,
        supplierName,
        status: 'PENDING',
        createdAt: new Date().toISOString(),

        whatText: `Order ${opt.recommendedOrder} units of ${opt.productName}.`,
        whyText: `Current stock (${opt.currentStock} units) is below required stock (${opt.requiredStock} units).`,
        riskText: `Estimated stockout in ${opt.estimatedStockoutDays} days if reorder is delayed.`,
        confidencePct: opt.confidencePct,

        currentStock: opt.currentStock,
        predictedDemand: opt.predictedDemand,
        safetyStock: opt.safetyStock,
        requiredStock: opt.requiredStock,
        estimatedStockoutDays: opt.estimatedStockoutDays,
        salesVelocityPerDay,
        leadTimeDays,
      });
    } else if (opt.status === 'OVERSTOCK') {
      const excessUnits = Math.max(0, opt.currentStock - opt.requiredStock);
      recommendations.push({
        id: `rec-overstock-${opt.productId}`,
        productId: opt.productId,
        productName: opt.productName,
        productSku: opt.productSku,
        type: 'REDUCE_OVERSTOCK',
        urgency: 'MEDIUM',
        title: `Overstock Alert: ${opt.productName}`,
        description: `Current stock (${opt.currentStock} units) substantially exceeds required stock (${opt.requiredStock} units). Excess inventory: ${excessUnits} units.`,
        impactMetric: `Free up ~$${Math.round(excessUnits * unitCost).toLocaleString()} in tied-up working capital`,
        estimatedCostOrSavings: Math.round(excessUnits * unitCost * 0.15),
        recommendedAction: `Run targeted 15% promotional campaign or bundle discount to optimize inventory turnover.`,
        status: 'PENDING',
        createdAt: new Date().toISOString(),

        whatText: `Promote & discount ${excessUnits} excess units of ${opt.productName}.`,
        whyText: `Current stock (${opt.currentStock} units) exceeds required demand buffer (${opt.requiredStock} units).`,
        riskText: `Tying up ~$${Math.round(excessUnits * unitCost).toLocaleString()} in locked working capital.`,
        confidencePct: opt.confidencePct,

        currentStock: opt.currentStock,
        predictedDemand: opt.predictedDemand,
        safetyStock: opt.safetyStock,
        requiredStock: opt.requiredStock,
        estimatedStockoutDays: opt.estimatedStockoutDays,
        salesVelocityPerDay,
        leadTimeDays,
      });
    }
  });

  return recommendations;
}
