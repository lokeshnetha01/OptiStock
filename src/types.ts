export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Overstocked';

export type ProductCategory = string;

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  currentStock: number;
  reorderPoint: number;
  reorderLevel?: number;
  optimalStock: number;
  unitCost: number;
  sellingPrice: number;
  price?: number;
  status: StockStatus;
  supplier: string;
  leadTimeDays: number;
  holdingCostPerUnitYear: number;
  lastRestockedDate: string;
  salesVelocityPerDay: number; // Avg units sold per day
  imageUrl?: string;
  createdAt?: string;
}

export interface SaleTransaction {
  id: string;
  transactionId: string;
  productId: string;
  productName: string;
  productSku: string;
  category: ProductCategory;
  quantity: number;
  quantitySold?: number;
  unitPrice: number;
  price?: number;
  totalRevenue: number;
  salesChannel: 'E-Commerce Website' | 'Retail Store' | 'Wholesale Distributor' | 'B2B Marketplace';
  timestamp: string;
  date?: string;
  customerRegion: string;
  promotion?: boolean;
}

export interface MLHistoricalSalesPoint {
  date: string;
  quantitySold: number;
}

export interface MLPredictRequest {
  productId: string;
  historicalSales: MLHistoricalSalesPoint[];
  pythonUrlOverride?: string;
}

export interface MLPredictResponse {
  productId: string;
  predictedDemand: number;
  confidence: number;
  modelType?: string;
  stage?: string;
  isMockBaseline?: boolean;
  isPythonService?: boolean;
  pythonServiceError?: string | null;
  serviceUrl?: string;
  algorithmDetails?: string;
  pointsAnalyzed?: number;
}

export interface DemandForecast {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  category: ProductCategory;
  currentStock: number;
  historicalAvgMonthly: number;
  projectedNextMonthDemand: number;
  forecastConfidencePct: number;
  suggestedReorderQuantity: number;
  predictedDaysUntilStockout: number;
  seasonalityMultiplier: number;
  monthlyTrend: {
    month: string;
    actual?: number;
    forecast: number;
    upperBound: number;
    lowerBound: number;
  }[];
  modelType?: string;
  stage?: string;
  isMockBaseline?: boolean;
  isPythonService?: boolean;
  pythonServiceError?: string | null;
  serviceUrl?: string;
}

export interface InventoryRecommendation {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  type: 'REORDER_NOW' | 'REDUCE_OVERSTOCK' | 'ADJUST_SAFETY_STOCK' | 'SUPPLIER_LEAD_TIME' | 'PRICING_OPTIMIZATION';
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  impactMetric: string;
  estimatedCostOrSavings: number;
  recommendedAction: string;
  quantity?: number;
  supplierName?: string;
  status: 'PENDING' | 'APPROVED' | 'DISMISSED' | 'IN_PROGRESS';
  createdAt: string;

  // Key structured fields
  whatText?: string;
  whyText?: string;
  riskText?: string;
  confidencePct?: number;

  // Actual data fields for "Why this recommendation?" explanation
  currentStock?: number;
  predictedDemand?: number;
  safetyStock?: number;
  requiredStock?: number;
  estimatedStockoutDays?: number;
  salesVelocityPerDay?: number;
  leadTimeDays?: number;
}

export interface InventoryAlert {
  id: string;
  productId: string;
  productName: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedActions?: {
    label: string;
    actionType: 'NAVIGATE' | 'CREATE_PO' | 'APPLY_DISCOUNT';
    targetId?: string;
  }[];
  dataContext?: {
    products?: Partial<Product>[];
    recommendations?: Partial<InventoryRecommendation>[];
  };
}

export interface BusinessSummary {
  totalInventoryValue: number;
  totalSkus: number;
  lowStockSkusCount: number;
  outOfStockSkusCount: number;
  overstockedSkusCount: number;
  stockoutRiskIndex: number; // 0 - 100
  monthlyRevenue: number;
  pendingReordersValue: number;
  carryingCostEstimateMonthly: number;
}
