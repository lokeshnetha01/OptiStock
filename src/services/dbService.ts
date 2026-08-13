import { 
  collection, 
  getDocs, 
  getDoc, 
  addDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  orderBy, 
  Timestamp 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Product, SaleTransaction, DemandForecast, InventoryAlert, InventoryRecommendation } from '../types';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_SALES, 
  INITIAL_FORECASTS, 
  INITIAL_ALERTS,
  INITIAL_RECOMMENDATIONS 
} from '../data/mockData';

// Firestore Collection Names
const PRODUCTS_COLLECTION = 'products';
const SALES_COLLECTION = 'sales';
const PREDICTIONS_COLLECTION = 'predictions';
const ALERTS_COLLECTION = 'inventoryAlerts';
const RECOMMENDATIONS_COLLECTION = 'recommendations';

// Helper to identify and filter out hardcoded demo products and sales
export function isDemoProduct(product: Partial<Product>): boolean {
  if (!product) return false;
  const id = product.id || '';
  const name = (product.name || '').toLowerCase();
  const sku = (product.sku || '').toLowerCase();

  if (/^prod-0(0[1-9]|1[0-2])$/i.test(id)) return true;
  if (id.startsWith('prod-00') || id.startsWith('prod-01')) return true;

  const demoKeywords = [
    'coca-cola',
    'artisanal butter biscuits',
    'acoustic pro wireless headphones',
    'ultra-light carbon running shoes',
    'ceremonial organic matcha powder',
    'pulsetrack ai smart watch',
    'precision cold press juicer',
    'heavy duty ergonomic warehouse cart',
    'hydrating botanical facial serum',
    'weathershield waterproof mountain jacket',
    'organic farm fresh whole milk',
    'sparkling mineral water'
  ];

  return demoKeywords.some(keyword => name.includes(keyword) || sku.includes(keyword));
}

export function isDemoSale(sale: Partial<SaleTransaction>): boolean {
  if (!sale) return false;
  const id = sale.id || '';
  const prodId = sale.productId || '';
  const prodName = (sale.productName || '').toLowerCase();
  const prodSku = (sale.productSku || '').toLowerCase();

  if (/^sale-1(0[1-9]|1[0-2])$/i.test(id)) return true;
  if (prodId.startsWith('prod-00') || prodId.startsWith('prod-01')) return true;

  const demoKeywords = [
    'coca-cola',
    'artisanal butter biscuits',
    'acoustic pro wireless headphones',
    'ultra-light carbon running shoes',
    'ceremonial organic matcha powder',
    'pulsetrack ai smart watch',
    'precision cold press juicer',
    'heavy duty ergonomic warehouse cart',
    'hydrating botanical facial serum',
    'weathershield waterproof mountain jacket',
    'organic farm fresh whole milk',
    'sparkling mineral water'
  ];

  return demoKeywords.some(keyword => prodName.includes(keyword) || prodSku.includes(keyword));
}

/**
 * Helper to ensure seeding on empty Firestore database
 */
let isSeeded = false;

async function seedIfEmpty() {
  if (isSeeded) return;
  // Seeding demo data disabled to use imported Firestore data as source of truth
  isSeeded = true;
}

/**
 * 1. getProducts()
 * Fetches all products from Firestore using imported sales data as the source of truth
 */
export async function getProducts(): Promise<Product[]> {
  try {
    await seedIfEmpty();

    // 1. Fetch sales transactions from Firestore (filtering out demo sales)
    const sales = await getSales();

    // 2. Fetch explicit product records from Firestore products collection
    const prodCol = collection(db, PRODUCTS_COLLECTION);
    const snap = await getDocs(prodCol);

    const explicitProductsMap = new Map<string, Product>();

    if (!snap.empty) {
      snap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const p: Product = {
          id: docSnap.id,
          sku: data.sku || `SKU-${docSnap.id.substring(0, 6)}`,
          name: data.name || 'Unnamed Product',
          category: data.category || 'General',
          currentStock: data.currentStock ?? 0,
          reorderPoint: data.reorderLevel ?? data.reorderPoint ?? 10,
          optimalStock: data.optimalStock ?? 50,
          unitCost: data.unitCost ?? (data.price ? data.price * 0.6 : 10),
          sellingPrice: data.price ?? data.sellingPrice ?? 20,
          status: data.status || (data.currentStock === 0 ? 'Out of Stock' : (data.currentStock <= (data.reorderLevel || 10) ? 'Low Stock' : 'In Stock')),
          supplier: data.supplier || 'Global Supplier',
          leadTimeDays: data.leadTimeDays ?? 7,
          holdingCostPerUnitYear: data.holdingCostPerUnitYear ?? 2.50,
          lastRestockedDate: data.lastRestockedDate || new Date().toISOString().split('T')[0],
          salesVelocityPerDay: data.salesVelocityPerDay ?? 1.0,
          imageUrl: data.imageUrl,
        };

        if (!isDemoProduct(p)) {
          explicitProductsMap.set(p.id, p);
          if (p.sku) explicitProductsMap.set(p.sku, p);
        }
      });
    }

    // 3. Derive/Hydrate products from imported sales data as source of truth
    const derivedProductsMap = new Map<string, Product>();

    // Group sales by productId
    const salesByProduct = new Map<string, SaleTransaction[]>();
    sales.forEach((s) => {
      const key = s.productId || s.productSku || 'unknown';
      if (!salesByProduct.has(key)) {
        salesByProduct.set(key, []);
      }
      salesByProduct.get(key)!.push(s);
    });

    salesByProduct.forEach((pSales, key) => {
      const existing = explicitProductsMap.get(key) || explicitProductsMap.get(pSales[0].productSku);

      const totalQtySold = pSales.reduce((acc, s) => acc + (s.quantitySold ?? s.quantity ?? 1), 0);
      const totalRev = pSales.reduce((acc, s) => acc + (s.totalRevenue ?? ((s.quantitySold ?? 1) * (s.price ?? 20))), 0);
      const avgPrice = totalQtySold > 0 ? totalRev / totalQtySold : (pSales[0].price || 20);

      // Calculate velocity
      const dates = pSales.map(s => s.date).filter(Boolean).sort();
      let velocity = 1.0;
      if (dates.length > 1) {
        const start = new Date(dates[0]).getTime();
        const end = new Date(dates[dates.length - 1]).getTime();
        const days = Math.max(1, (end - start) / (1000 * 3600 * 24));
        velocity = Number((totalQtySold / days).toFixed(1)) || 1.0;
      } else if (pSales.length > 0) {
        velocity = Number((totalQtySold / 7).toFixed(1)) || 1.0;
      }

      const formattedName = pSales[0].productName && pSales[0].productName !== key
        ? pSales[0].productName
        : (key.startsWith('product_') ? `Product ${key.replace('product_', '')}` : key);

      const currentStock = existing ? existing.currentStock : Math.max(12, Math.round(totalQtySold * 0.8));
      const reorderPoint = existing ? existing.reorderPoint : Math.max(10, Math.round(velocity * 7));
      const optimalStock = existing ? existing.optimalStock : Math.max(40, Math.round(velocity * 25));

      let status: Product['status'] = 'In Stock';
      if (currentStock === 0) status = 'Out of Stock';
      else if (currentStock <= reorderPoint) status = 'Low Stock';
      else if (currentStock >= optimalStock * 2) status = 'Overstocked';

      const prod: Product = {
        id: key,
        sku: existing?.sku || pSales[0].productSku || `SKU-${key.toUpperCase()}`,
        name: existing?.name || formattedName,
        category: existing?.category || pSales[0].category || 'General',
        currentStock,
        reorderPoint,
        optimalStock,
        unitCost: existing?.unitCost || Number((avgPrice * 0.6).toFixed(2)),
        sellingPrice: existing?.sellingPrice || Number(avgPrice.toFixed(2)),
        status: existing?.status || status,
        supplier: existing?.supplier || 'Imported Supplier',
        leadTimeDays: existing?.leadTimeDays || 7,
        holdingCostPerUnitYear: existing?.holdingCostPerUnitYear || 2.50,
        lastRestockedDate: existing?.lastRestockedDate || (dates.length > 0 ? dates[dates.length - 1] : new Date().toISOString().split('T')[0]),
        salesVelocityPerDay: velocity,
      };

      derivedProductsMap.set(key, prod);
    });

    // Combine derived products and any explicit non-demo products
    explicitProductsMap.forEach((p, key) => {
      if (!derivedProductsMap.has(p.id) && !derivedProductsMap.has(p.sku)) {
        derivedProductsMap.set(p.id, p);
      }
    });

    return Array.from(derivedProductsMap.values());
  } catch (err) {
    console.error('Firestore getProducts failed:', err);
    return [];
  }
}

/**
 * 2. addProduct()
 * Adds a new product document to Firestore
 */
export async function addProduct(productData: Partial<Product>): Promise<Product> {
  await seedIfEmpty();
  const prodCol = collection(db, PRODUCTS_COLLECTION);

  const currentStock = Number(productData.currentStock) || 0;
  const reorderPoint = Number(productData.reorderPoint || productData.reorderLevel) || 10;
  const optimalStock = Number(productData.optimalStock) || 50;
  const unitCost = Number(productData.unitCost) || 10.0;
  const sellingPrice = Number(productData.sellingPrice || productData.price) || 25.0;

  let status: Product['status'] = 'In Stock';
  if (currentStock === 0) status = 'Out of Stock';
  else if (currentStock <= reorderPoint) status = 'Low Stock';
  else if (currentStock >= optimalStock * 2) status = 'Overstocked';

  const nowIso = new Date().toISOString();

  const docPayload = {
    name: productData.name || 'New Product',
    category: productData.category || 'General',
    price: sellingPrice,
    sellingPrice: sellingPrice,
    unitCost: unitCost,
    currentStock: currentStock,
    reorderLevel: reorderPoint,
    reorderPoint: reorderPoint,
    optimalStock: optimalStock,
    supplier: productData.supplier || 'Global Supply Corp',
    status: status,
    sku: productData.sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
    leadTimeDays: Number(productData.leadTimeDays) || 7,
    holdingCostPerUnitYear: Number(productData.holdingCostPerUnitYear) || 2.50,
    lastRestockedDate: nowIso.split('T')[0],
    salesVelocityPerDay: Number(productData.salesVelocityPerDay) || 1.0,
    createdAt: nowIso,
  };

  const docRef = await addDoc(prodCol, docPayload);

  return {
    id: docRef.id,
    ...docPayload,
  } as Product;
}

/**
 * 3. updateProduct()
 * Updates an existing product document in Firestore
 */
export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
  await seedIfEmpty();
  const docRef = doc(db, PRODUCTS_COLLECTION, id);

  const existingSnap = await getDoc(docRef);
  const existingData = existingSnap.exists() ? existingSnap.data() : {};

  const payload: Record<string, any> = { ...updates };

  const currentStock = updates.currentStock !== undefined ? Number(updates.currentStock) : Number(existingData.currentStock ?? 0);
  const reorderLevel = updates.reorderPoint !== undefined ? Number(updates.reorderPoint) : (updates.reorderLevel !== undefined ? Number(updates.reorderLevel) : Number(existingData.reorderLevel ?? existingData.reorderPoint ?? 10));
  const optimalStock = updates.optimalStock !== undefined ? Number(updates.optimalStock) : Number(existingData.optimalStock ?? 50);

  let calculatedStatus: Product['status'] = 'In Stock';
  if (currentStock === 0) calculatedStatus = 'Out of Stock';
  else if (currentStock <= reorderLevel) calculatedStatus = 'Low Stock';
  else if (currentStock >= optimalStock * 2) calculatedStatus = 'Overstocked';

  payload.status = calculatedStatus;
  payload.currentStock = currentStock;
  payload.reorderLevel = reorderLevel;
  payload.reorderPoint = reorderLevel;

  if (updates.sellingPrice !== undefined) {
    payload.price = Number(updates.sellingPrice);
    payload.sellingPrice = Number(updates.sellingPrice);
  } else if (updates.price !== undefined) {
    payload.price = Number(updates.price);
    payload.sellingPrice = Number(updates.price);
  }

  await updateDoc(docRef, payload);

  const updatedSnap = await getDoc(docRef);
  const data = updatedSnap.data() || {};

  return {
    id: updatedSnap.id,
    sku: data.sku || `SKU-${id.substring(0, 6)}`,
    name: data.name || 'Product',
    category: data.category || 'General',
    currentStock: data.currentStock ?? 0,
    reorderPoint: data.reorderLevel ?? data.reorderPoint ?? 10,
    optimalStock: data.optimalStock ?? 50,
    unitCost: data.unitCost ?? 10,
    sellingPrice: data.price ?? data.sellingPrice ?? 20,
    status: data.status || 'In Stock',
    supplier: data.supplier || 'Supplier',
    leadTimeDays: data.leadTimeDays ?? 7,
    holdingCostPerUnitYear: data.holdingCostPerUnitYear ?? 2.5,
    lastRestockedDate: data.lastRestockedDate || new Date().toISOString().split('T')[0],
    salesVelocityPerDay: data.salesVelocityPerDay ?? 1.0,
  } as Product;
}

/**
 * 4. deleteProduct()
 * Removes a product document from Firestore
 */
export async function deleteProduct(id: string): Promise<{ success: boolean }> {
  await seedIfEmpty();
  const docRef = doc(db, PRODUCTS_COLLECTION, id);
  await deleteDoc(docRef);
  return { success: true };
}

/**
 * 5. getSales()
 * Fetches all sales logs from Firestore
 */
export async function getSales(): Promise<SaleTransaction[]> {
  try {
    await seedIfEmpty();
    const salesCol = collection(db, SALES_COLLECTION);
    const snap = await getDocs(salesCol);

    if (snap.empty) {
      return [];
    }

    return snap.docs
      .map((docSnap) => {
        const data = docSnap.data();
        const qty = data.quantitySold ?? data.quantity ?? 1;
        const unitP = data.price ?? data.unitPrice ?? 20;

        return {
          id: docSnap.id,
          transactionId: data.transactionId || `TXN-${docSnap.id.substring(0, 6)}`,
          productId: data.productId || '',
          productName: data.productName || 'Sale Product',
          productSku: data.productSku || 'SKU-SALE',
          category: data.category || 'General',
          quantity: qty,
          quantitySold: qty,
          unitPrice: unitP,
          price: unitP,
          totalRevenue: data.totalRevenue ?? Number((qty * unitP).toFixed(2)),
          salesChannel: data.salesChannel || 'E-Commerce Website',
          timestamp: data.createdAt || data.timestamp || (data.date ? `${data.date}T12:00:00.000Z` : new Date().toISOString()),
          date: data.date || (data.timestamp ? data.timestamp.split('T')[0] : new Date().toISOString().split('T')[0]),
          customerRegion: data.customerRegion || 'North America',
          promotion: Boolean(data.promotion),
        } as SaleTransaction;
      })
      .filter(s => !isDemoSale(s));
  } catch (err) {
    console.error('Firestore getSales failed:', err);
    return [];
  }
}

/**
 * 6. addSale()
 * Records a new sales transaction in Firestore and updates stock level
 */
export async function addSale(saleData: Partial<SaleTransaction> & { promotion?: boolean; date?: string; quantitySold?: number; price?: number }): Promise<SaleTransaction> {
  await seedIfEmpty();
  const salesCol = collection(db, SALES_COLLECTION);

  const qty = Number(saleData.quantitySold ?? saleData.quantity) || 1;
  const price = Number(saleData.price ?? saleData.unitPrice) || 20;
  const totalRev = Number((qty * price).toFixed(2));
  const dateStr = saleData.date || (saleData.timestamp ? saleData.timestamp.split('T')[0] : new Date().toISOString().split('T')[0]);
  const timestamp = saleData.timestamp || (saleData.date ? `${saleData.date}T12:00:00.000Z` : new Date().toISOString());

  let pName = saleData.productName || '';
  let pSku = saleData.productSku || '';
  let pCategory = saleData.category || 'General';

  if ((!pName || pName === 'Sale Product') && saleData.productId) {
    try {
      const prodRef = doc(db, PRODUCTS_COLLECTION, saleData.productId);
      const prodSnap = await getDoc(prodRef);
      if (prodSnap.exists()) {
        const pData = prodSnap.data();
        pName = pData.name || saleData.productId;
        pSku = pData.sku || `SKU-${saleData.productId.substring(0, 6)}`;
        pCategory = pData.category || 'General';
      }
    } catch (e) {
      console.warn('Failed to fetch product details for sale:', e);
    }
  }

  if (!pName) pName = saleData.productId || 'Sale Product';
  if (!pSku) pSku = saleData.productId ? `SKU-${saleData.productId.substring(0, 6)}` : 'SKU-SALE';

  const docPayload = {
    productId: saleData.productId || '',
    date: dateStr,
    quantitySold: qty,
    quantity: qty,
    price: price,
    unitPrice: price,
    totalRevenue: totalRev,
    promotion: Boolean(saleData.promotion),
    transactionId: saleData.transactionId || `TXN-${Math.floor(10000 + Math.random() * 90000)}`,
    productName: pName,
    productSku: pSku,
    category: pCategory,
    salesChannel: saleData.salesChannel || 'E-Commerce Website',
    customerRegion: saleData.customerRegion || 'North America',
    createdAt: timestamp,
    timestamp: timestamp,
  };

  const docRef = await addDoc(salesCol, docPayload);

  // Automatically update product stock in Firestore if productId exists
  if (saleData.productId) {
    try {
      const prodRef = doc(db, PRODUCTS_COLLECTION, saleData.productId);
      const prodSnap = await getDoc(prodRef);
      if (prodSnap.exists()) {
        const prodData = prodSnap.data();
        const newStock = Math.max(0, (prodData.currentStock ?? 0) - qty);
        let newStatus = prodData.status;
        if (newStock === 0) newStatus = 'Out of Stock';
        else if (newStock <= (prodData.reorderLevel || prodData.reorderPoint || 10)) newStatus = 'Low Stock';

        await updateDoc(prodRef, {
          currentStock: newStock,
          status: newStatus,
        });
      }
    } catch (e) {
      console.error('Failed to auto-update product stock on sale:', e);
    }
  }

  return {
    id: docRef.id,
    ...docPayload,
  } as SaleTransaction;
}

/**
 * 6b. bulkAddSales()
 * Records multiple sales transactions in Firestore with progress callback
 */
export async function bulkAddSales(
  salesList: Array<Partial<SaleTransaction> & { date?: string; quantitySold?: number; price?: number; promotion?: boolean }>,
  onProgress?: (processed: number, total: number) => void
): Promise<SaleTransaction[]> {
  await seedIfEmpty();
  const created: SaleTransaction[] = [];
  const total = salesList.length;

  for (let i = 0; i < total; i++) {
    const sale = salesList[i];
    const createdSale = await addSale(sale);
    created.push(createdSale);
    if (onProgress) {
      onProgress(i + 1, total);
    }
  }

  return created;
}

/**
 * 7. getPredictions()
 * Fetches AI demand predictions from Firestore or generates for active products
 */
export async function getPredictions(): Promise<DemandForecast[]> {
  try {
    await seedIfEmpty();
    const products = await getProducts();
    if (products.length === 0) return [];

    const predCol = collection(db, PREDICTIONS_COLLECTION);
    const snap = await getDocs(predCol);

    const dbMap = new Map<string, DemandForecast>();

    if (!snap.empty) {
      snap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const pId = data.productId || docSnap.id;
        const fc: DemandForecast = {
          id: docSnap.id,
          productId: pId,
          productName: data.productName || 'Forecasted Product',
          productSku: data.productSku || 'SKU-FC',
          category: data.category || 'General',
          currentStock: data.currentStock ?? 20,
          historicalAvgMonthly: data.historicalAvgMonthly ?? 80,
          projectedNextMonthDemand: data.predictedDemand ?? data.projectedNextMonthDemand ?? 100,
          forecastConfidencePct: data.confidence ? Math.round(data.confidence * 100) : (data.forecastConfidencePct ?? 90),
          suggestedReorderQuantity: data.recommendedOrder ?? data.suggestedReorderQuantity ?? 50,
          predictedDaysUntilStockout: data.predictedDaysUntilStockout ?? 12,
          seasonalityMultiplier: data.seasonalityMultiplier ?? 1.1,
          monthlyTrend: data.monthlyTrend || [
            { month: 'Jul', actual: 80, forecast: 80, upperBound: 85, lowerBound: 75 },
            { month: 'Aug', forecast: 95, upperBound: 105, lowerBound: 85 },
            { month: 'Sep', forecast: 110, upperBound: 122, lowerBound: 98 },
          ],
          modelType: data.modelType,
          stage: data.stage,
          isMockBaseline: data.isMockBaseline,
          isPythonService: data.isPythonService,
          pythonServiceError: data.pythonServiceError,
          serviceUrl: data.serviceUrl,
        };
        if (!pId.startsWith('prod-00') && !pId.startsWith('prod-01')) {
          dbMap.set(pId, fc);
        }
      });
    }

    const forecasts: DemandForecast[] = [];
    for (const prod of products) {
      if (dbMap.has(prod.id)) {
        forecasts.push(dbMap.get(prod.id)!);
      } else {
        const projDemand = Math.round((prod.salesVelocityPerDay || 1) * 30);
        const reorderQty = Math.max(0, Math.round(projDemand * 1.1) - prod.currentStock);
        const stockoutDays = prod.salesVelocityPerDay > 0 ? Math.round(prod.currentStock / prod.salesVelocityPerDay) : 30;

        forecasts.push({
          id: `fc-${prod.id}`,
          productId: prod.id,
          productName: prod.name,
          productSku: prod.sku,
          category: prod.category,
          currentStock: prod.currentStock,
          historicalAvgMonthly: Math.round(projDemand * 0.9),
          projectedNextMonthDemand: projDemand,
          forecastConfidencePct: 88,
          suggestedReorderQuantity: reorderQty,
          predictedDaysUntilStockout: stockoutDays,
          seasonalityMultiplier: 1.05,
          monthlyTrend: [
            { month: 'Jul', actual: Math.round(projDemand * 0.8), forecast: Math.round(projDemand * 0.85), upperBound: Math.round(projDemand * 0.95), lowerBound: Math.round(projDemand * 0.75) },
            { month: 'Aug', forecast: projDemand, upperBound: Math.round(projDemand * 1.1), lowerBound: Math.round(projDemand * 0.9) },
            { month: 'Sep', forecast: Math.round(projDemand * 1.1), upperBound: Math.round(projDemand * 1.25), lowerBound: Math.round(projDemand * 0.95) },
          ],
        });
      }
    }

    return forecasts;
  } catch (err) {
    console.error('Firestore getPredictions failed:', err);
    return [];
  }
}

/**
 * 7b. updatePredictionInDb()
 * Updates or creates a forecast prediction document in Firestore
 */
export async function updatePredictionInDb(
  forecastId: string, 
  forecastData: Partial<DemandForecast>
): Promise<DemandForecast> {
  await seedIfEmpty();
  const predDocRef = doc(db, PREDICTIONS_COLLECTION, forecastId);

  const pDemand = Math.max(0, Math.round(forecastData.projectedNextMonthDemand ?? 100));
  const cStock = Math.max(0, Number(forecastData.currentStock ?? 20));

  // OptiStock Engine Calculations
  const safetyStock = Math.round(pDemand * 0.10);
  const requiredStock = pDemand + safetyStock;
  const recommendedOrder = Math.max(0, requiredStock - cStock);
  const dailyVelocity = pDemand > 0 ? (pDemand / 30.0) : 0.1;
  const estimatedStockoutDays = cStock === 0 ? 0 : (dailyVelocity > 0 ? Math.max(0, Math.round((cStock / dailyVelocity) * 10) / 10) : 999);

  let status: 'HEALTHY' | 'REORDER' | 'CRITICAL' | 'OVERSTOCK' = 'HEALTHY';
  if (cStock === 0 || (estimatedStockoutDays <= 3 && cStock < requiredStock) || (pDemand > 0 && cStock < Math.round(pDemand * 0.5))) {
    status = 'CRITICAL';
  } else if (cStock < requiredStock) {
    status = 'REORDER';
  } else if (cStock >= Math.round(requiredStock * 1.5) || (pDemand > 0 && cStock >= Math.round(pDemand * 1.8))) {
    status = 'OVERSTOCK';
  }

  const payload = {
    ...forecastData,
    predictedDemand: pDemand,
    currentStock: cStock,
    safetyStock,
    requiredStock,
    recommendedOrder,
    status,
    estimatedStockoutDays,
    confidence: forecastData.forecastConfidencePct ? forecastData.forecastConfidencePct / 100 : 0.85,
    updatedAt: new Date().toISOString(),
  };

  await setDoc(predDocRef, payload, { merge: true });

  return {
    id: forecastId,
    productId: forecastData.productId || '',
    productName: forecastData.productName || 'Forecasted Product',
    productSku: forecastData.productSku || 'SKU-FC',
    category: forecastData.category || 'General',
    currentStock: cStock,
    historicalAvgMonthly: forecastData.historicalAvgMonthly ?? 80,
    projectedNextMonthDemand: pDemand,
    forecastConfidencePct: forecastData.forecastConfidencePct ?? 85,
    suggestedReorderQuantity: recommendedOrder,
    predictedDaysUntilStockout: estimatedStockoutDays,
    seasonalityMultiplier: forecastData.seasonalityMultiplier ?? 1.1,
    monthlyTrend: forecastData.monthlyTrend || [
      { month: 'Jul', actual: 80, forecast: 80, upperBound: 85, lowerBound: 75 },
      { month: 'Aug', forecast: 95, upperBound: 105, lowerBound: 85 },
      { month: 'Sep', forecast: 110, upperBound: 122, lowerBound: 98 },
    ],
    modelType: forecastData.modelType,
    stage: forecastData.stage,
    isMockBaseline: forecastData.isMockBaseline,
    isPythonService: forecastData.isPythonService,
    pythonServiceError: forecastData.pythonServiceError,
    serviceUrl: forecastData.serviceUrl,
  };
}

/**
 * 8. getInventoryAlerts()
 * Fetches inventory alerts from Firestore or computes for active products
 */
export async function getInventoryAlerts(): Promise<InventoryAlert[]> {
  try {
    await seedIfEmpty();
    const products = await getProducts();
    if (products.length === 0) return [];

    const alertsCol = collection(db, ALERTS_COLLECTION);
    const snap = await getDocs(alertsCol);

    const alerts: InventoryAlert[] = [];

    if (!snap.empty) {
      snap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        let sev: InventoryAlert['severity'] = 'INFO';
        if (data.severity === 'critical' || data.severity === 'CRITICAL') sev = 'CRITICAL';
        else if (data.severity === 'warning' || data.severity === 'WARNING') sev = 'WARNING';

        const pId = data.productId || '';
        if (!pId.startsWith('prod-00') && !pId.startsWith('prod-01')) {
          alerts.push({
            id: docSnap.id,
            productId: pId,
            productName: data.productName || 'Product',
            severity: sev,
            title: data.type || data.title || 'Stock Alert',
            message: data.message || 'Inventory notification',
            timestamp: data.createdAt || data.timestamp || new Date().toISOString(),
            read: data.read ?? false,
          });
        }
      });
    }

    if (alerts.length === 0) {
      products.forEach((p) => {
        if (p.currentStock === 0) {
          alerts.push({
            id: `alt-critical-${p.id}`,
            productId: p.id,
            productName: p.name,
            severity: 'CRITICAL',
            title: 'Out of Stock Alert',
            message: `${p.name} (${p.sku}) is completely out of stock. Immediate reorder required.`,
            timestamp: 'Just now',
            read: false,
          });
        } else if (p.currentStock <= p.reorderPoint) {
          alerts.push({
            id: `alt-low-${p.id}`,
            productId: p.id,
            productName: p.name,
            severity: 'WARNING',
            title: 'Low Stock Level',
            message: `${p.name} stock (${p.currentStock} units) is at or below reorder point (${p.reorderPoint} units).`,
            timestamp: 'Just now',
            read: false,
          });
        }
      });
    }

    return alerts;
  } catch (err) {
    console.error('Firestore getInventoryAlerts failed:', err);
    return [];
  }
}

/**
 * Helper to mark alert read in Firestore
 */
export async function markAlertReadInDb(id: string): Promise<boolean> {
  try {
    const alertRef = doc(db, ALERTS_COLLECTION, id);
    await updateDoc(alertRef, { read: true });
    return true;
  } catch (err) {
    console.error('Failed to mark alert as read in Firestore:', err);
    return false;
  }
}

/**
 * 9. getRecommendationsFromDb()
 * Fetches inventory recommendations from Firestore
 */
export async function getRecommendationsFromDb(): Promise<InventoryRecommendation[]> {
  await seedIfEmpty();
  const recCol = collection(db, RECOMMENDATIONS_COLLECTION);
  const snap = await getDocs(recCol);

  if (snap.empty) {
    return [];
  }

  return snap.docs
    .map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        productId: data.productId || '',
        productName: data.productName || 'Product',
        productSku: data.productSku || '',
        type: data.type || 'REORDER_NOW',
        urgency: data.urgency || 'MEDIUM',
        title: data.title || 'Inventory Recommendation',
        description: data.description || '',
        impactMetric: data.impactMetric || '',
        estimatedCostOrSavings: data.estimatedCostOrSavings ?? 0,
        recommendedAction: data.recommendedAction || '',
        quantity: data.quantity,
        supplierName: data.supplierName,
        status: data.status || 'PENDING',
        createdAt: data.createdAt || new Date().toISOString(),
      } as InventoryRecommendation;
    })
    .filter(r => !r.productId.startsWith('prod-00') && !r.productId.startsWith('prod-01') && !r.id.startsWith('rec-00'));
}

/**
 * 10. saveRecommendationsToDb()
 * Saves multiple recommendations to Firestore recommendations collection
 */
export async function saveRecommendationsToDb(recs: InventoryRecommendation[]): Promise<void> {
  await seedIfEmpty();
  for (const rec of recs) {
    try {
      const docRef = doc(db, RECOMMENDATIONS_COLLECTION, rec.id);
      await setDoc(docRef, rec, { merge: true });
    } catch (err) {
      console.error(`Failed to save recommendation ${rec.id} to Firestore:`, err);
    }
  }
}

/**
 * 11. updateRecommendationStatusInDb()
 * Updates recommendation status in Firestore
 */
export async function updateRecommendationStatusInDb(
  id: string, 
  status: InventoryRecommendation['status']
): Promise<boolean> {
  try {
    const docRef = doc(db, RECOMMENDATIONS_COLLECTION, id);
    await updateDoc(docRef, { status, updatedAt: new Date().toISOString() });
    return true;
  } catch (err) {
    console.error(`Failed to update status for recommendation ${id}:`, err);
    return false;
  }
}

/**
 * 12. clearAllSalesData()
 * Permanently removes all imported sales records, derived products, cached predictions,
 * recommendations, and alerts from Firestore.
 */
export async function clearAllSalesData(): Promise<void> {
  try {
    const collectionsToClear = [
      SALES_COLLECTION,
      PRODUCTS_COLLECTION,
      PREDICTIONS_COLLECTION,
      RECOMMENDATIONS_COLLECTION,
      ALERTS_COLLECTION,
    ];

    for (const colName of collectionsToClear) {
      const colRef = collection(db, colName);
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const deletePromises = snap.docs.map((docSnap) => deleteDoc(doc(db, colName, docSnap.id)));
        await Promise.all(deletePromises);
      }
    }

    isSeeded = true;
  } catch (err) {
    console.error('Failed to clear all sales data from Firestore:', err);
    throw err;
  }
}

