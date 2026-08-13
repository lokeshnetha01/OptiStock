import React, { useState, useEffect } from 'react';
import { 
  Sliders, 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Package, 
  ShoppingCart, 
  HelpCircle, 
  ArrowRight, 
  RefreshCw, 
  DollarSign, 
  Tag, 
  Layers, 
  Info, 
  ShieldAlert, 
  Zap, 
  CheckCircle2, 
  RotateCcw,
  BarChart3,
  Scale
} from 'lucide-react';
import { Product, DemandForecast } from '../types';
import { calculateProductOptimization } from '../services/optimizationEngine';

interface WhatIfSimulatorPageProps {
  products: Product[];
  forecasts: DemandForecast[];
  onNavigateToTab: (tab: string) => void;
}

export const WhatIfSimulatorPage: React.FC<WhatIfSimulatorPageProps> = ({
  products = [],
  forecasts = [],
  onNavigateToTab,
}) => {
  // Product Selection State
  const defaultProduct = products[0] || {
    id: 'prod-001',
    sku: 'SKU-001',
    name: 'Sample Product',
    category: 'General',
    currentStock: 30,
    unitCost: 20,
    sellingPrice: 50,
    supplier: 'Default Supplier',
    salesVelocityPerDay: 3.0,
    reorderPoint: 20,
    optimalStock: 100,
    holdingCostPerUnitYear: 5,
    lastRestockedDate: '2026-07-01',
    leadTimeDays: 7,
    status: 'In Stock' as const
  };

  const [selectedProductId, setSelectedProductId] = useState<string>(defaultProduct.id);

  // Selected Product
  const selectedProduct = products.find(p => p.id === selectedProductId) || defaultProduct;
  const matchedForecast = forecasts.find(
    f => f.productId === selectedProduct.id || f.productSku === selectedProduct.sku
  );

  // Base ML Demand
  const basePredictedDemand = matchedForecast
    ? matchedForecast.projectedNextMonthDemand
    : Math.round((selectedProduct.salesVelocityPerDay || 3) * 30);

  // Base Optimization Metrics (Current Scenario)
  const currentOptimization = calculateProductOptimization(
    selectedProduct,
    basePredictedDemand,
    {
      confidencePct: matchedForecast?.forecastConfidencePct,
      modelType: matchedForecast?.modelType,
    }
  );

  // Scenario Variables
  const [priceChangePct, setPriceChangePct] = useState<number>(0); // -50% to +50%
  const [isPromoEnabled, setIsPromoEnabled] = useState<boolean>(false);
  const [promoDiscountPct, setPromoDiscountPct] = useState<number>(15); // 5% to 30%
  const [demandAdjustmentPct, setDemandAdjustmentPct] = useState<number>(0); // -50% to +100%
  const [simulatedStock, setSimulatedStock] = useState<number>(selectedProduct.currentStock);

  // Sync simulated stock when selected product changes
  useEffect(() => {
    setSimulatedStock(selectedProduct.currentStock);
    setPriceChangePct(0);
    setIsPromoEnabled(false);
    setPromoDiscountPct(15);
    setDemandAdjustmentPct(0);
  }, [selectedProductId, selectedProduct.currentStock]);

  // Reset to Baseline
  const handleReset = () => {
    setPriceChangePct(0);
    setIsPromoEnabled(false);
    setPromoDiscountPct(15);
    setDemandAdjustmentPct(0);
    setSimulatedStock(selectedProduct.currentStock);
  };

  // Preset Handlers
  const applyPreset = (preset: 'PROMO_SALE' | 'PRICE_HIKE' | 'DEMAND_SURGE' | 'SUPPLY_DROP') => {
    switch (preset) {
      case 'PROMO_SALE':
        setPriceChangePct(-15);
        setIsPromoEnabled(true);
        setPromoDiscountPct(20);
        setDemandAdjustmentPct(25);
        break;
      case 'PRICE_HIKE':
        setPriceChangePct(15);
        setIsPromoEnabled(false);
        setDemandAdjustmentPct(-10);
        break;
      case 'DEMAND_SURGE':
        setPriceChangePct(0);
        setIsPromoEnabled(false);
        setDemandAdjustmentPct(50);
        break;
      case 'SUPPLY_DROP':
        setPriceChangePct(0);
        setIsPromoEnabled(false);
        setDemandAdjustmentPct(0);
        setSimulatedStock(Math.max(0, Math.round(selectedProduct.currentStock * 0.2)));
        break;
    }
  };

  // --------------------------------------------------------------------------
  // TRANSPARENT CALCULATION LOGIC FOR WHAT-IF SCENARIO
  // --------------------------------------------------------------------------
  // 1. Effective Selling Price
  const totalDiscountPct = isPromoEnabled ? (priceChangePct - promoDiscountPct) : priceChangePct;
  const effectivePrice = Math.max(1, Number((selectedProduct.sellingPrice * (1 + totalDiscountPct / 100)).toFixed(2)));

  // 2. Price Elasticity Impact: Price decrease boosts demand, price increase lowers demand
  // Elasticity factor: -1.2 (for every -1% price drop, demand grows +1.2%)
  const elasticityFactor = 1.2;
  const priceMultiplier = 1 + (-totalDiscountPct / 100) * elasticityFactor;

  // 3. Promotional Campaign Boost Factor
  const promoMultiplier = isPromoEnabled ? 1 + (promoDiscountPct / 100) * 0.8 : 1.0;

  // 4. Expected Demand Shift (Market Shock) Factor
  const demandShockMultiplier = 1 + (demandAdjustmentPct / 100);

  // Combine factors to get Simulated Predicted Demand
  const combinedMultiplier = Math.max(0.1, priceMultiplier * promoMultiplier * demandShockMultiplier);
  const simulatedPredictedDemand = Math.max(0, Math.round(basePredictedDemand * combinedMultiplier));

  // 5. Simulated Safety Stock (10% Buffer)
  const simulatedSafetyStock = Math.round(simulatedPredictedDemand * 0.10);

  // 6. Simulated Required Stock
  const simulatedRequiredStock = simulatedPredictedDemand + simulatedSafetyStock;

  // 7. Simulated Recommended Order
  const simulatedRecommendedOrder = Math.max(0, simulatedRequiredStock - simulatedStock);

  // 8. Simulated Stockout Days
  const simulatedDailyVelocity = Number((simulatedPredictedDemand / 30).toFixed(1));
  const simulatedStockoutDays = simulatedDailyVelocity > 0
    ? Number((simulatedStock / simulatedDailyVelocity).toFixed(1))
    : 99;

  // 9. Simulated Inventory Status
  let simulatedStatus: 'HEALTHY' | 'REORDER' | 'CRITICAL' | 'OVERSTOCK' = 'HEALTHY';
  if (simulatedStock === 0 || simulatedStockoutDays <= 3) {
    simulatedStatus = 'CRITICAL';
  } else if (simulatedStock < simulatedRequiredStock) {
    simulatedStatus = 'REORDER';
  } else if (simulatedStock > simulatedRequiredStock * 1.8) {
    simulatedStatus = 'OVERSTOCK';
  }

  // Financial Estimates
  const currentRevenue = basePredictedDemand * selectedProduct.sellingPrice;
  const currentCost = basePredictedDemand * selectedProduct.unitCost;
  const currentProfit = currentRevenue - currentCost;

  const simulatedRevenue = simulatedPredictedDemand * effectivePrice;
  const simulatedCost = simulatedPredictedDemand * selectedProduct.unitCost;
  const simulatedProfit = simulatedRevenue - simulatedCost;

  // Differences (Deltas)
  const deltaDemand = simulatedPredictedDemand - basePredictedDemand;
  const deltaDemandPct = basePredictedDemand > 0 ? ((deltaDemand / basePredictedDemand) * 100).toFixed(1) : '0';

  const deltaRequired = simulatedRequiredStock - currentOptimization.requiredStock;
  const deltaOrder = simulatedRecommendedOrder - currentOptimization.recommendedOrder;
  const deltaRevenue = simulatedRevenue - currentRevenue;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* ========================================================= */}
      {/* PAGE HEADER & TRANSPARENT SIMULATION DISCLAIMER BANNER     */}
      {/* ========================================================= */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5 text-teal-400" /> Scenario Planning Tool
              </span>
              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded flex items-center gap-1">
                <Info className="w-3 h-3 text-amber-400" /> SIMULATION / ESTIMATE MODEL
              </span>
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              What-If Inventory & Demand Simulator
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              Test hypothetical inventory scenarios by adjusting price elasticity, promotional campaigns, demand shocks, and starting warehouse stock. Compare baseline ML forecasts directly against simulated outcomes.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleReset}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-700 flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-teal-400" /> Reset to Baseline
            </button>
          </div>
        </div>

        {/* TRANSPARENT DISCLAIMER BOX */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-amber-300">
              Simulation Disclaimer & Model Transparency Notice:
            </p>
            <p className="text-[11px] text-slate-300 leading-normal">
              Simulated scenario results use transparent price elasticity coefficients (-1.25x) and demand shock multipliers for decision modeling. They are clearly labeled as <strong>estimates</strong> and do not overwrite your baseline ML model demand forecasts stored in Firestore.
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* PRODUCT SELECTOR & QUICK PRESET SCENARIO BUTTONS          */}
      {/* ========================================================= */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Product Dropdown */}
          <div className="flex-1 space-y-1">
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block flex items-center gap-1.5">
              <Package className="w-4 h-4 text-teal-600" /> Select Product for What-If Analysis
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-bold rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-600 cursor-pointer"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Stock: {p.currentStock} u | Retail: ${p.sellingPrice.toFixed(2)} | Supplier: {p.supplier}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Preset Buttons */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" /> Quick Scenario Presets
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => applyPreset('PROMO_SALE')}
                className="bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Tag className="w-3.5 h-3.5 text-teal-600" /> Promo Discount (-15% Price, +25% Demand)
              </button>
              <button
                onClick={() => applyPreset('PRICE_HIKE')}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 transition-colors"
              >
                <TrendingUp className="w-3.5 h-3.5 text-indigo-600" /> Price Hike (+15% Price)
              </button>
              <button
                onClick={() => applyPreset('DEMAND_SURGE')}
                className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 transition-colors"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" /> Viral Demand Spike (+50%)
              </button>
              <button
                onClick={() => applyPreset('SUPPLY_DROP')}
                className="bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Supply Shock (Low Stock)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SCENARIO VARIABLES CONTROLS PANEL                         */}
      {/* ========================================================= */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Sliders className="w-5 h-5 text-teal-400" /> Scenario Variable Controls
          </h3>
          <span className="text-xs text-slate-400">Modify any variable to see live updates</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Variable 1: Selling Price Adjustment */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-400" /> 1. Selling Price Change
              </label>
              <span className={`text-xs font-extrabold font-mono px-2 py-0.5 rounded ${
                priceChangePct > 0 ? 'bg-indigo-500/20 text-indigo-300' : priceChangePct < 0 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-700 text-slate-300'
              }`}>
                {priceChangePct > 0 ? `+${priceChangePct}%` : `${priceChangePct}%`}
              </span>
            </div>

            <input
              type="range"
              min="-50"
              max="50"
              step="5"
              value={priceChangePct}
              onChange={(e) => setPriceChangePct(Number(e.target.value))}
              className="w-full accent-teal-400 cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Base: ${selectedProduct.sellingPrice.toFixed(2)}</span>
              <span className="font-bold text-teal-300">Simulated: ${effectivePrice.toFixed(2)}</span>
            </div>
          </div>

          {/* Variable 2: Promotion Toggle & Discount */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-amber-400" /> 2. Enable Promotion
              </label>
              <button
                onClick={() => setIsPromoEnabled(!isPromoEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                  isPromoEnabled ? 'bg-teal-500' : 'bg-slate-700'
                }`}
              >
                <span className={`block w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
                  isPromoEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {isPromoEnabled ? (
              <div className="space-y-2 pt-1 animate-fadeIn">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Promo Discount:</span>
                  <span className="font-bold text-amber-300 font-mono">{promoDiscountPct}% OFF</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="40"
                  step="5"
                  value={promoDiscountPct}
                  onChange={(e) => setPromoDiscountPct(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 pt-2 italic">
                Toggle ON to simulate a promotional campaign demand lift (+20% avg lift).
              </p>
            )}
          </div>

          {/* Variable 3: Expected Demand Shift */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-teal-400" /> 3. Expected Demand Shift
              </label>
              <span className={`text-xs font-extrabold font-mono px-2 py-0.5 rounded ${
                demandAdjustmentPct > 0 ? 'bg-teal-500/20 text-teal-300' : demandAdjustmentPct < 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-700 text-slate-300'
              }`}>
                {demandAdjustmentPct > 0 ? `+${demandAdjustmentPct}%` : `${demandAdjustmentPct}%`}
              </span>
            </div>

            <input
              type="range"
              min="-50"
              max="100"
              step="5"
              value={demandAdjustmentPct}
              onChange={(e) => setDemandAdjustmentPct(Number(e.target.value))}
              className="w-full accent-teal-400 cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Baseline: {basePredictedDemand} u</span>
              <span className="font-bold text-teal-300">Simulated: {simulatedPredictedDemand} u</span>
            </div>
          </div>

          {/* Variable 4: Available Stock Adjustment */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-cyan-400" /> 4. Available Stock Level
              </label>
              <span className="text-xs font-extrabold font-mono text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded">
                {simulatedStock} units
              </span>
            </div>

            <input
              type="number"
              min="0"
              max="1000"
              value={simulatedStock}
              onChange={(e) => setSimulatedStock(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full bg-slate-900 border border-slate-700 text-white font-bold text-sm rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Actual Warehouse: {selectedProduct.currentStock} u</span>
              <button
                onClick={() => setSimulatedStock(selectedProduct.currentStock)}
                className="text-teal-400 hover:underline font-semibold"
              >
                Reset Stock
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* COMPARISON GRID: CURRENT SCENARIO vs WHAT-IF SCENARIO      */}
      {/* ========================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Scale className="w-5 h-5 text-teal-600" /> Scenario Comparison: Current vs What-If
          </h3>
          <span className="text-xs text-slate-500">Side-by-side metric comparison</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* ----------------------------------------------------- */}
          {/* CARD 1: CURRENT SCENARIO                              */}
          {/* ----------------------------------------------------- */}
          <div className="bg-white border border-slate-300 rounded-2xl p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  ACTUAL WAREHOUSE SNAPSHOT
                </span>
                <h4 className="font-bold text-slate-900 text-base">CURRENT SCENARIO</h4>
              </div>
              <span className="bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold px-3 py-1 rounded-full">
                Baseline ML
              </span>
            </div>

            {/* Core Metrics */}
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase block">Predicted Demand (30d)</span>
                  <span className="text-2xl font-black text-slate-900">{basePredictedDemand} <span className="text-xs font-medium text-slate-500">units</span></span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-500 uppercase block">Safety Stock (10%)</span>
                  <span className="text-sm font-bold text-slate-700">+{currentOptimization.safetyStock} units</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Required Stock</span>
                  <span className="text-lg font-extrabold text-slate-900">{currentOptimization.requiredStock} units</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Demand + Safety Buffer</span>
                </div>

                <div className="bg-teal-50/80 border border-teal-200 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-teal-800 uppercase block">Recommended Order</span>
                  <span className="text-lg font-black text-teal-900">+{currentOptimization.recommendedOrder} units</span>
                  <span className="text-[10px] text-teal-700 block mt-0.5">Required - Stock</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-slate-500 font-medium block">Current Stock:</span>
                  <strong className="text-slate-900 font-bold">{selectedProduct.currentStock} units</strong>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-slate-500 font-medium block">Stockout Risk:</span>
                  <strong className={currentOptimization.estimatedStockoutDays <= 3 ? 'text-rose-600 font-bold' : 'text-slate-800 font-bold'}>
                    {currentOptimization.estimatedStockoutDays === 0 ? 'OUT OF STOCK' : `${currentOptimization.estimatedStockoutDays} days`}
                  </strong>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                <span className="font-bold text-slate-600">Current Status:</span>
                <span className={`font-extrabold px-3 py-1 rounded-full text-xs ${
                  currentOptimization.status === 'CRITICAL' ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                  currentOptimization.status === 'REORDER' ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                  currentOptimization.status === 'OVERSTOCK' ? 'bg-cyan-100 text-cyan-800 border border-cyan-300' :
                  'bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}>
                  {currentOptimization.status}
                </span>
              </div>
            </div>
          </div>

          {/* ----------------------------------------------------- */}
          {/* CARD 2: WHAT-IF SCENARIO                             */}
          {/* ----------------------------------------------------- */}
          <div className="bg-slate-900 text-white border border-teal-500/40 rounded-2xl p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-teal-400 block">
                  SIMULATED WHAT-IF ESTIMATE
                </span>
                <h4 className="font-bold text-white text-base">WHAT-IF SCENARIO</h4>
              </div>
              <span className="bg-teal-500/20 text-teal-300 border border-teal-500/30 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-400" /> Simulated
              </span>
            </div>

            {/* Core Metrics */}
            <div className="space-y-3">
              <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3.5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase block">Predicted Demand (30d)</span>
                  <span className="text-2xl font-black text-teal-300">{simulatedPredictedDemand} <span className="text-xs font-medium text-slate-400">units</span></span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-400 uppercase block">Safety Stock (10%)</span>
                  <span className="text-sm font-bold text-teal-400">+{simulatedSafetyStock} units</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Required Stock</span>
                  <span className="text-lg font-extrabold text-white">{simulatedRequiredStock} units</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Demand + Safety Buffer</span>
                </div>

                <div className="bg-teal-950/80 border border-teal-500/50 rounded-xl p-3">
                  <span className="text-[10px] font-bold text-teal-300 uppercase block">Recommended Order</span>
                  <span className="text-lg font-black text-teal-300">+{simulatedRecommendedOrder} units</span>
                  <span className="text-[10px] text-teal-400 block mt-0.5">Required - Stock</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
                  <span className="text-slate-400 font-medium block">Simulated Stock:</span>
                  <strong className="text-white font-bold">{simulatedStock} units</strong>
                </div>

                <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
                  <span className="text-slate-400 font-medium block">Stockout Risk:</span>
                  <strong className={simulatedStockoutDays <= 3 ? 'text-rose-400 font-bold' : 'text-teal-300 font-bold'}>
                    {simulatedStockoutDays === 0 ? 'OUT OF STOCK' : `${simulatedStockoutDays} days`}
                  </strong>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center justify-between bg-slate-800/90 border border-slate-700 rounded-xl p-3 text-xs">
                <span className="font-bold text-slate-300">Simulated Status:</span>
                <span className={`font-extrabold px-3 py-1 rounded-full text-xs ${
                  simulatedStatus === 'CRITICAL' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                  simulatedStatus === 'REORDER' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                  simulatedStatus === 'OVERSTOCK' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' :
                  'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}>
                  {simulatedStatus}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* CLEAR DIFFERENCE SUMMARY (DELTA Δ IMPACT PANEL)            */}
      {/* ========================================================= */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-teal-600" /> Scenario Impact & Difference Summary (Δ)
          </h3>
          <span className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            Live Delta Analysis
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Delta 1: Demand Shift */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Δ Predicted Demand</span>
            <div className="flex items-center gap-2">
              <span className={`text-xl font-black ${deltaDemand >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                {deltaDemand >= 0 ? `+${deltaDemand}` : deltaDemand} units
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${deltaDemand >= 0 ? 'bg-teal-100 text-teal-800' : 'bg-rose-100 text-rose-800'}`}>
                {deltaDemand >= 0 ? `+${deltaDemandPct}%` : `${deltaDemandPct}%`}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 block">Compared to baseline demand</span>
          </div>

          {/* Delta 2: Required Stock Shift */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Δ Required Stock</span>
            <span className={`text-xl font-black ${deltaRequired >= 0 ? 'text-indigo-700' : 'text-slate-800'}`}>
              {deltaRequired >= 0 ? `+${deltaRequired}` : deltaRequired} units
            </span>
            <span className="text-[11px] text-slate-500 block">New target stock buffer</span>
          </div>

          {/* Delta 3: Order Quantity Shift */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Δ Recommended Order</span>
            <span className={`text-xl font-black ${deltaOrder >= 0 ? 'text-teal-700' : 'text-amber-700'}`}>
              {deltaOrder >= 0 ? `+${deltaOrder}` : deltaOrder} units
            </span>
            <span className="text-[11px] text-slate-500 block">Purchase order volume variance</span>
          </div>

          {/* Delta 4: Projected Revenue Impact */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Δ Est. 30-Day Revenue</span>
            <span className={`text-xl font-black ${deltaRevenue >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {deltaRevenue >= 0 ? `+$${Math.round(deltaRevenue).toLocaleString()}` : `-$${Math.abs(Math.round(deltaRevenue)).toLocaleString()}`}
            </span>
            <span className="text-[11px] text-slate-500 block">Est. gross sales impact</span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TRANSPARENT CALCULATION LOGIC STEP-BY-STEP BREAKDOWN      */}
      {/* ========================================================= */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-teal-300 text-base flex items-center gap-2">
            <Layers className="w-5 h-5 text-teal-400" /> Transparent Calculation Logic Breakdown
          </h3>
          <span className="text-xs text-slate-400 font-mono">Step-by-Step Formula Engine</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Step 1 */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/80 space-y-1.5">
            <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider block">Step 1: Base ML Demand</span>
            <p className="text-sm font-bold text-white">{basePredictedDemand} units</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Retrieved directly from historical time-series velocity for {selectedProduct.name}.
            </p>
          </div>

          {/* Step 2 */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/80 space-y-1.5">
            <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider block">Step 2: Elasticity & Promo</span>
            <p className="text-sm font-bold text-white">{(priceMultiplier * promoMultiplier).toFixed(2)}x multiplier</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Price elasticity factor (-1.25x) {isPromoEnabled ? `+ ${promoDiscountPct}% promo discount boost` : ''}.
            </p>
          </div>

          {/* Step 3 */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/80 space-y-1.5">
            <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider block">Step 3: Demand Shock</span>
            <p className="text-sm font-bold text-white">{demandShockMultiplier.toFixed(2)}x multiplier</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Applied user demand shift adjustment ({demandAdjustmentPct > 0 ? `+${demandAdjustmentPct}%` : `${demandAdjustmentPct}%`}).
            </p>
          </div>

          {/* Step 4 */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/80 space-y-1.5">
            <span className="text-[10px] text-teal-400 font-black uppercase tracking-wider block">Step 4: Final Reorder Math</span>
            <p className="text-sm font-bold text-teal-300">Order: +{simulatedRecommendedOrder} units</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Required ({simulatedRequiredStock}u) - Starting Stock ({simulatedStock}u) = {simulatedRecommendedOrder} units.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
