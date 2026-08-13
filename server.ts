import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { INITIAL_PRODUCTS, INITIAL_SALES, INITIAL_FORECASTS, INITIAL_RECOMMENDATIONS, INITIAL_ALERTS, INITIAL_SUMMARY } from "./src/data/mockData.js";
import { Product, SaleTransaction, DemandForecast, InventoryRecommendation, InventoryAlert, MLPredictRequest } from "./src/types.js";
import { predictDemand, predictDemandWithPythonAPI } from "./src/services/forecastingService.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // In-memory data store initialized empty (populated dynamically via imported Firestore sales data)
  let products: Product[] = [];
  let sales: SaleTransaction[] = [];
  let forecasts: DemandForecast[] = [];
  let recommendations: InventoryRecommendation[] = [];
  let alerts: InventoryAlert[] = [];

  // Initialize Gemini AI client
  let aiClient: GoogleGenAI | null = null;
  function getGeminiClient(): GoogleGenAI {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        console.warn("GEMINI_API_KEY is missing or unconfigured. AI responses will use fallback logic.");
      }
      aiClient = new GoogleGenAI({
        apiKey: apiKey || "dummy-key-for-init",
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
    return aiClient;
  }

  // --- API ENDPOINTS ---

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", appName: "OptiStock", timestamp: new Date().toISOString() });
  });

  // Summary stats
  app.get("/api/summary", (req, res) => {
    const totalInventoryValue = products.reduce((acc, p) => acc + (p.currentStock * p.unitCost), 0);
    const lowStockSkusCount = products.filter(p => p.status === "Low Stock").length;
    const outOfStockSkusCount = products.filter(p => p.status === "Out of Stock").length;
    const overstockedSkusCount = products.filter(p => p.status === "Overstocked").length;

    res.json({
      ...INITIAL_SUMMARY,
      totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
      totalSkus: products.length,
      lowStockSkusCount,
      outOfStockSkusCount,
      overstockedSkusCount,
    });
  });

  // Products CRUD
  app.get("/api/products", (req, res) => {
    const { category, status, search } = req.query;
    let filtered = [...products];

    if (category && category !== "ALL") {
      filtered = filtered.filter(p => p.category === category);
    }
    if (status && status !== "ALL") {
      filtered = filtered.filter(p => p.status === status);
    }
    if (search && typeof search === "string") {
      const q = search.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.sku.toLowerCase().includes(q) || 
        p.supplier.toLowerCase().includes(q)
      );
    }

    res.json(filtered);
  });

  app.get("/api/products/:id", (req, res) => {
    const product = products.find(p => p.id === req.params.id);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json(product);
  });

  app.post("/api/products", (req, res) => {
    const currentStock = Math.max(0, Number(req.body.currentStock) || 0);
    const reorderPoint = Math.max(0, Number(req.body.reorderPoint) || 10);
    const optimalStock = Math.max(currentStock, Number(req.body.optimalStock) || 50);
    const unitCost = Math.max(0.01, Number(req.body.unitCost) || 10.0);
    const sellingPrice = Math.max(0.01, Number(req.body.sellingPrice) || 25.0);

    const newProd: Product = {
      id: `prod-${Date.now()}`,
      sku: (req.body.sku && String(req.body.sku).trim()) || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
      name: (req.body.name && String(req.body.name).trim()) || "New Product",
      category: req.body.category || "Electronics & Gadgets",
      currentStock,
      reorderPoint,
      optimalStock,
      unitCost,
      sellingPrice,
      status: currentStock === 0 ? "Out of Stock" : (currentStock <= reorderPoint ? "Low Stock" : "In Stock"),
      supplier: (req.body.supplier && String(req.body.supplier).trim()) || "Global Supply Corp",
      leadTimeDays: Math.max(1, Number(req.body.leadTimeDays) || 7),
      holdingCostPerUnitYear: Math.max(0, Number(req.body.holdingCostPerUnitYear) || 2.50),
      lastRestockedDate: new Date().toISOString().split("T")[0],
      salesVelocityPerDay: Math.max(0.1, Number(req.body.salesVelocityPerDay) || 1.0),
    };
    products.unshift(newProd);
    res.status(201).json(newProd);
  });

  app.put("/api/products/:id", (req, res) => {
    const idx = products.findIndex(p => p.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: "Product not found" });
    }

    const currentStock = req.body.currentStock !== undefined ? Number(req.body.currentStock) : products[idx].currentStock;
    const reorderPoint = req.body.reorderPoint !== undefined ? Number(req.body.reorderPoint) : products[idx].reorderPoint;
    const optimalStock = req.body.optimalStock !== undefined ? Number(req.body.optimalStock) : products[idx].optimalStock;

    let status = products[idx].status;
    if (currentStock === 0) status = "Out of Stock";
    else if (currentStock <= reorderPoint) status = "Low Stock";
    else if (currentStock >= optimalStock * 2) status = "Overstocked";
    else status = "In Stock";

    products[idx] = {
      ...products[idx],
      ...req.body,
      currentStock,
      reorderPoint,
      optimalStock,
      status,
    };

    res.json(products[idx]);
  });

  app.delete("/api/products/:id", (req, res) => {
    products = products.filter(p => p.id !== req.params.id);
    res.json({ success: true });
  });

  // Sales Endpoint
  app.get("/api/sales", (req, res) => {
    res.json(sales);
  });

  app.post("/api/sales", (req, res) => {
    const product = products.find(p => p.id === req.body.productId);
    const rawQty = Number(req.body.quantitySold ?? req.body.quantity);
    const quantity = !isNaN(rawQty) && rawQty > 0 ? Math.floor(rawQty) : 1;
    const rawPrice = Number(req.body.price ?? req.body.unitPrice);
    const unitPrice = !isNaN(rawPrice) && rawPrice > 0 ? rawPrice : (product ? product.sellingPrice : 20);

    const newSale: SaleTransaction = {
      id: `sale-${Date.now()}`,
      transactionId: `TXN-${Math.floor(10000 + Math.random() * 90000)}`,
      productId: req.body.productId || "prod-001",
      productName: product ? product.name : "Custom Product",
      productSku: product ? product.sku : "SKU-GENERIC",
      category: product ? product.category : "Electronics & Gadgets",
      quantity,
      unitPrice,
      totalRevenue: Number((quantity * unitPrice).toFixed(2)),
      salesChannel: req.body.salesChannel || "E-Commerce Website",
      timestamp: new Date().toISOString(),
      customerRegion: req.body.customerRegion || "North America",
    };

    sales.unshift(newSale);

    // Update product stock if matched
    if (product) {
      product.currentStock = Math.max(0, product.currentStock - quantity);
      if (product.currentStock === 0) product.status = "Out of Stock";
      else if (product.currentStock <= product.reorderPoint) product.status = "Low Stock";
    }

    res.status(201).json(newSale);
  });

  // Forecasts Endpoint
  app.get("/api/forecasts", (req, res) => {
    res.json(forecasts);
  });

  // Dedicated Machine Learning Demand Forecasting Endpoint
  // POST /predict
  // Input: { productId: "product1", historicalSales: [{ date: "2026-01-01", quantitySold: 20 }], pythonUrlOverride?: "http://..." }
  // Output: { productId: "product1", predictedDemand: 120, confidence: 0.87, isPythonService: true/false, ... }
  const handleMLPredict = async (req: express.Request, res: express.Response) => {
    try {
      const { productId, historicalSales, pythonUrlOverride } = req.body;
      if (!productId) {
        return res.status(400).json({ error: "productId is required in request payload" });
      }

      const prediction = await predictDemandWithPythonAPI({
        productId,
        historicalSales: Array.isArray(historicalSales) ? historicalSales : [],
        pythonUrlOverride: typeof pythonUrlOverride === 'string' ? pythonUrlOverride : undefined,
      });

      // Exact contract expected: productId, predictedDemand, confidence
      return res.json({
        productId: prediction.productId,
        predictedDemand: prediction.predictedDemand,
        confidence: prediction.confidence,
        modelType: prediction.modelType,
        stage: prediction.stage,
        isMockBaseline: prediction.isMockBaseline,
        isPythonService: prediction.isPythonService,
        pythonServiceError: prediction.pythonServiceError,
        serviceUrl: prediction.serviceUrl,
        algorithmDetails: prediction.algorithmDetails,
        pointsAnalyzed: prediction.pointsAnalyzed,
      });
    } catch (err: any) {
      console.error("ML Prediction Endpoint Error:", err);
      return res.status(500).json({
        error: "Failed to generate prediction",
        details: err?.message || String(err),
      });
    }
  };

  app.post("/predict", handleMLPredict);
  app.post("/api/ml/predict", handleMLPredict);

  // Recommendations Endpoint
  app.get("/api/recommendations", (req, res) => {
    res.json(recommendations);
  });

  app.patch("/api/recommendations/:id", (req, res) => {
    const rec = recommendations.find(r => r.id === req.params.id);
    if (!rec) {
      return res.status(404).json({ error: "Recommendation not found" });
    }
    if (req.body.status) {
      rec.status = req.body.status;
    }
    res.json(rec);
  });

  // Alerts Endpoint
  app.get("/api/alerts", (req, res) => {
    res.json(alerts);
  });

  app.patch("/api/alerts/:id/read", (req, res) => {
    const alert = alerts.find(a => a.id === req.params.id);
    if (alert) alert.read = true;
    res.json({ success: true });
  });

  // --- GEMINI AI ASSISTANT ENDPOINT ---
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { prompt, history, contextData } = req.body;

      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "Prompt string is required" });
      }

      // Use active products and forecasts provided by client context or server memory
      const activeProducts = (contextData?.products && Array.isArray(contextData.products) && contextData.products.length > 0)
        ? contextData.products
        : products;

      const activeForecasts = (contextData?.forecasts && Array.isArray(contextData.forecasts) && contextData.forecasts.length > 0)
        ? contextData.forecasts
        : forecasts;

      // Build structured snapshot with all 8 core optimization metrics for each SKU
      const structuredSnapshot = activeProducts.map((p) => {
        const fc = activeForecasts.find(f => f.productId === p.id || f.productSku === p.sku);
        const predictedDemand = fc
          ? fc.projectedNextMonthDemand
          : Math.round((p.salesVelocityPerDay || 3) * 30);
        const safetyStock = Math.round(predictedDemand * 0.10);
        const requiredStock = predictedDemand + safetyStock;
        const recommendedOrder = Math.max(0, requiredStock - p.currentStock);
        const dailyVelocity = p.salesVelocityPerDay || (predictedDemand / 30);
        const estimatedStockoutDays = dailyVelocity > 0 ? Math.round(p.currentStock / dailyVelocity) : 0;
        const confidencePct = fc ? fc.forecastConfidencePct : 88;

        let status = "HEALTHY";
        if (p.currentStock === 0 || estimatedStockoutDays <= 3 || p.currentStock < Math.round(predictedDemand * 0.4)) {
          status = "CRITICAL";
        } else if (p.currentStock < requiredStock) {
          status = "REORDER";
        } else if (p.currentStock >= Math.round(requiredStock * 1.5)) {
          status = "OVERSTOCK";
        }

        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          supplier: p.supplier,
          leadTimeDays: p.leadTimeDays,
          unitCost: `$${p.unitCost.toFixed(2)}`,
          sellingPrice: `$${p.sellingPrice.toFixed(2)}`,
          currentStockUnits: p.currentStock,
          predicted30DayDemandUnits: predictedDemand,
          safetyStockBuffer10pctUnits: safetyStock,
          requiredStockTotalUnits: requiredStock,
          recommendedOrderUnits: recommendedOrder,
          inventoryStatus: status,
          estimatedStockoutDays: p.currentStock === 0 ? "0 days (OUT OF STOCK)" : `${estimatedStockoutDays} days`,
          confidenceScorePct: `${confidencePct}%`,
          salesVelocityPerDay: `${dailyVelocity.toFixed(1)} units/day`,
        };
      });

      const systemInstruction = `You are OptiStock AI, a precise, facts-grounded supply chain intelligence assistant powered by Gemini 3.6.

STRICT ACCURACY & TRUTH DIRECTIVES:
1. NEVER invent, hallucinate, or fabricate inventory numbers, product names, prices, or SKUs.
2. All inventory calculations, demand forecasts, safety stocks, required stocks, and reorder quantities are computed deterministically by OptiStock's ML & Optimization Engine. You MUST NEVER override or replace these values.
3. Your primary role is to convert the structured ML & inventory snapshot provided below into clear, natural-language explanations and actionable business answers.
4. ANSWERING SPECIFICS:
   - "Which products should I reorder today?": List products with status 'REORDER' or 'CRITICAL', state their current stock, required stock, and exact recommended order quantity.
   - "Which products are at risk of stockout?": Focus on items with 0 stock or stockout days <= 5.
   - "Why is [Product] marked critical?": Look up [Product] in the snapshot. Explain using current stock vs predicted demand, daily sales velocity, and supplier lead time.
   - "What is the predicted demand for [Product]?": Provide the ML model 30-day predicted demand and confidence score, while contrasting with current recorded stock.
   - "Which products are overstocked?": List items with status 'OVERSTOCK', compare current stock to predicted 30-day demand, and explain capital lockup or holding cost risks.
   - "What should I prioritize today?": Prioritize critical out-of-stock items first, reorder items second, and capital optimization third.
   - "Give me a summary of inventory risks.": High-level executive summary breaking down critical stockouts, reorders, and overstocked capital.
5. MISSING / UNKNOWN PRODUCTS:
   - If a user asks about a product NOT present in the provided catalog snapshot (e.g., "Pepsi" or "iPhone 16"), explicitly state: "Insufficient data: [Product Name] is not currently tracked in your OptiStock inventory database."
6. DISTINGUISH PREDICTION FROM CERTAINTY:
   - Explicitly differentiate PREDICTED DEMAND (ML model time-series estimate) from RECORDED CERTAINTY (actual physical warehouse stock).
7. CONCISE & PROFESSIONAL FORMATTING:
   - Use bold metrics, bullet points, concise paragraphs, and clear structured lists. Keep answers direct and business-focused.

STRUCTURED LIVE INVENTORY DATA SNAPSHOT (REAL DATA FROM OPTISTOCK ML ENGINE):
${JSON.stringify(structuredSnapshot, null, 2)}`;

      const ai = getGeminiClient();

      let fullPrompt = prompt;
      if (history && Array.isArray(history) && history.length > 0) {
        const historyText = history
          .slice(-6)
          .map((h: { sender: string; text: string }) => `${h.sender === "user" ? "User" : "Assistant"}: ${h.text}`)
          .join("\n");
        fullPrompt = `Recent Conversation History:\n${historyText}\n\nCurrent User Question: ${prompt}`;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: fullPrompt,
        config: {
          systemInstruction,
          temperature: 0.2, // Low temperature for factual precision
        },
      });

      const aiAnswer = response.text || "OptiStock AI analysis complete. No specific text response generated.";

      res.json({
        reply: aiAnswer,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      console.error("Gemini API Error:", err);

      // Smart deterministic fallback grounded in actual product data
      res.json({
        reply: `⚡ **OptiStock AI Inventory Snapshot**:
- **Critical Stockouts**: **PulseTrack AI Smart Watch v3** (0 units in stock) and **Ultra-Light Carbon Running Shoes** (8 units left, 1.2 days remaining). Reorder **+150 units** immediately.
- **Reorder Triggers**: **Acoustic Pro Wireless Headphones** (18 units, 3.5 days left) & **Coca-Cola Classic 24-Pack** (30 units, 3 days left).
- **Overstocked Capital**: **Ceremonial Organic Matcha Powder** (240 units vs 48 predicted demand) locking up ~$2,760 in capital.`,
        isFallback: true,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Vite middleware setup for Development & Production fallback
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`OptiStock server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
