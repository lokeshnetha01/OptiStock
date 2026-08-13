import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  AlertTriangle, 
  RefreshCw, 
  PackageX, 
  CheckCircle2, 
  ArrowUpRight, 
  Zap,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  Info,
  Layers,
  ArrowRight
} from 'lucide-react';
import { Product, DemandForecast, InventoryRecommendation } from '../types';

export interface ActionItem {
  id: string;
  type: 'CRITICAL' | 'REORDER' | 'OVERSTOCK';
  productName: string;
  category: string;
  currentStock: number;
  predictedDemand: number;
  recommendedOrder?: number;
  stockoutRisk?: string;
  potentialExcess?: number;
  supplier?: string;
  confidencePct?: number;
  leadTimeDays?: number;
}

interface DashboardActionCenterProps {
  products?: Product[];
  forecasts?: DemandForecast[];
  recommendations?: InventoryRecommendation[];
  onApproveRecommendation?: (rec: InventoryRecommendation) => void;
  onNavigateToTab?: (tab: string) => void;
}

export const DashboardActionCenter: React.FC<DashboardActionCenterProps> = ({
  products = [],
  forecasts = [],
  recommendations = [],
  onApproveRecommendation,
  onNavigateToTab,
}) => {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  // Dynamically compute priority actions from user uploaded products and forecasts
  const actions: ActionItem[] = useMemo(() => {
    if (!products || products.length === 0) return [];

    const computed: ActionItem[] = [];

    products.forEach((p) => {
      const fc = forecasts.find(f => f.productId === p.id || f.productSku === p.sku);
      const predictedDemand = fc?.projectedNextMonthDemand || Math.round((p.salesVelocityPerDay || 1) * 30) || 50;
      const confidencePct = fc?.forecastConfidencePct || 88;

      if (p.status === 'Out of Stock' || p.currentStock === 0) {
        const recommendedOrder = fc?.suggestedReorderQuantity || Math.round(predictedDemand * 1.1);
        computed.push({
          id: `act-${p.id}-crit`,
          type: 'CRITICAL',
          productName: p.name,
          category: p.category,
          currentStock: p.currentStock,
          predictedDemand,
          recommendedOrder,
          stockoutRisk: 'Immediate (Out of Stock)',
          supplier: p.supplier || 'Primary Supplier',
          confidencePct,
          leadTimeDays: p.leadTimeDays || 7,
        });
      } else if (p.status === 'Low Stock' || p.currentStock <= p.reorderPoint) {
        const recommendedOrder = fc?.suggestedReorderQuantity || Math.max(10, Math.round(predictedDemand * 1.1) - p.currentStock);
        const daysLeft = p.salesVelocityPerDay > 0 ? Math.max(1, Math.round(p.currentStock / p.salesVelocityPerDay)) : 5;
        computed.push({
          id: `act-${p.id}-reorder`,
          type: 'REORDER',
          productName: p.name,
          category: p.category,
          currentStock: p.currentStock,
          predictedDemand,
          recommendedOrder,
          stockoutRisk: `${daysLeft} days`,
          supplier: p.supplier || 'Primary Supplier',
          confidencePct,
          leadTimeDays: p.leadTimeDays || 7,
        });
      } else if (p.status === 'Overstocked' || p.currentStock >= p.optimalStock * 1.5) {
        const potentialExcess = p.currentStock - p.optimalStock;
        computed.push({
          id: `act-${p.id}-overstock`,
          type: 'OVERSTOCK',
          productName: p.name,
          category: p.category,
          currentStock: p.currentStock,
          predictedDemand,
          potentialExcess: Math.max(10, potentialExcess),
          supplier: p.supplier || 'Primary Supplier',
          confidencePct,
          leadTimeDays: p.leadTimeDays || 7,
        });
      }
    });

    // If no items flagged critical/low/overstock, pick top 4 uploaded items for active monitoring
    if (computed.length === 0 && products.length > 0) {
      products.slice(0, 4).forEach((p) => {
        const fc = forecasts.find(f => f.productId === p.id || f.productSku === p.sku);
        const predictedDemand = fc?.projectedNextMonthDemand || Math.round((p.salesVelocityPerDay || 1) * 30) || 50;
        const recommendedOrder = Math.max(10, Math.round(predictedDemand * 1.1) - p.currentStock);
        computed.push({
          id: `act-${p.id}-sched`,
          type: 'REORDER',
          productName: p.name,
          category: p.category,
          currentStock: p.currentStock,
          predictedDemand,
          recommendedOrder,
          supplier: p.supplier || 'Primary Supplier',
          confidencePct: fc?.forecastConfidencePct || 90,
          leadTimeDays: p.leadTimeDays || 7,
        });
      });
    }

    return computed;
  }, [products, forecasts]);

  const handleExecuteAction = (action: ActionItem) => {
    setCompletedIds(prev => [...prev, action.id]);
    
    // Find matching recommendation if available and execute approval
    const matchingRec = recommendations.find(r => 
      r.productName?.toLowerCase() === action.productName.toLowerCase() ||
      r.id === action.id
    );

    if (matchingRec && onApproveRecommendation) {
      onApproveRecommendation(matchingRec);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div id="ai-action-center-section" className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded">
              Priority Actions
            </span>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              AI Recommended Action Center
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Prescriptive inventory optimization tasks flagged for immediate executive approval
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 bg-teal-50 text-teal-800 border border-teal-200/60 rounded-lg">
            <Zap className="w-3.5 h-3.5 text-teal-600 fill-teal-500" />
            {actions.length - completedIds.length} Pending
          </span>

          {onNavigateToTab && (
            <button
              onClick={() => onNavigateToTab('recommendations')}
              className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1 rounded-lg transition-colors flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3 text-slate-500" />
            </button>
          )}
        </div>
      </div>

      {actions.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 text-center space-y-2">
          <Zap className="w-8 h-8 text-slate-400 mx-auto" />
          <h4 className="font-bold text-slate-800 text-sm">No Action Recommendations Pending</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Upload your inventory CSV file or import sales data to view real-time AI action recommendations for your uploaded SKUs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
          {actions.map((action) => {
            const isDone = completedIds.includes(action.id);
            const isExpanded = expandedIds.includes(action.id);

            // Color themes for CRITICAL, REORDER, OVERSTOCK
            let badgeBg = 'bg-rose-100 text-rose-800 border-rose-300';
            let borderAccent = 'border-rose-200 hover:border-rose-300 bg-rose-50/20';
            let tagIcon = <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />;

            if (action.type === 'REORDER') {
              badgeBg = 'bg-amber-100 text-amber-800 border-amber-300';
              borderAccent = 'border-amber-200 hover:border-amber-300 bg-amber-50/20';
              tagIcon = <RefreshCw className="w-3.5 h-3.5 text-amber-600" />;
            } else if (action.type === 'OVERSTOCK') {
              badgeBg = 'bg-cyan-100 text-cyan-800 border-cyan-300';
              borderAccent = 'border-cyan-200 hover:border-cyan-300 bg-cyan-600';
              tagIcon = <PackageX className="w-3.5 h-3.5 text-cyan-600" />;
            }

            // Structured text
            const what = action.type === 'OVERSTOCK' 
              ? `Apply promo discount on ${action.potentialExcess || 10} excess units.` 
              : `Order ${action.recommendedOrder || 50} units of ${action.productName}.`;

            const why = action.type === 'OVERSTOCK'
              ? `Current stock (${action.currentStock}u) exceeds predicted demand (${action.predictedDemand}u).`
              : `Current stock (${action.currentStock}u) is below predicted demand (${action.predictedDemand}u).`;

            const risk = action.stockoutRisk 
              ? `Stockout expected in ${action.stockoutRisk}.`
              : action.type === 'OVERSTOCK'
              ? `Excess holding costs & tied capital.`
              : `Safety threshold breached.`;

            const confidence = action.confidencePct || 88;
            const safetyBuffer = Math.round(action.predictedDemand * 0.10);
            const requiredStock = action.predictedDemand + safetyBuffer;

            return (
              <div
                key={action.id}
                className={`border rounded-xl p-4 transition-all duration-200 flex flex-col justify-between relative space-y-3 ${
                  isDone ? 'bg-slate-50 border-slate-200 opacity-60' : borderAccent
                }`}
              >
                <div>
                  {/* Header Badge & Action Type */}
                  <div className="flex items-center justify-between mb-2">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${badgeBg}`}>
                      {tagIcon}
                      {action.type}
                    </span>
                    {action.category && (
                      <span className="text-[10px] text-slate-400 font-medium truncate max-w-[110px]">
                        {action.category}
                      </span>
                    )}
                  </div>

                  {/* Product Name */}
                  <h4 className="font-bold text-slate-900 text-xs mb-2 line-clamp-2 min-h-[32px] flex items-center">
                    {action.productName}
                  </h4>

                  {/* Structured 4-Block Grid */}
                  <div className="grid grid-cols-1 gap-2 text-xs mb-2">
                    <div className="bg-white/90 border border-slate-200/80 rounded-lg p-2 space-y-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <ShoppingCart className="w-3 h-3 text-teal-600" /> WHAT
                      </span>
                      <p className="font-bold text-slate-900 text-[11px] leading-tight">{what}</p>
                    </div>

                    <div className="bg-white/90 border border-slate-200/80 rounded-lg p-2 space-y-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Info className="w-3 h-3 text-blue-600" /> WHY
                      </span>
                      <p className="font-medium text-slate-800 text-[11px] leading-tight">{why}</p>
                    </div>

                    <div className="bg-white/90 border border-slate-200/80 rounded-lg p-2 space-y-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-rose-600" /> RISK
                      </span>
                      <p className="font-bold text-rose-800 text-[11px] leading-tight">{risk}</p>
                    </div>

                    <div className="bg-white/90 border border-slate-200/80 rounded-lg p-2 space-y-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-teal-600" /> CONFIDENCE
                      </span>
                      <p className="font-bold text-teal-800 text-[11px] leading-tight">Forecast confidence: {confidence}%</p>
                    </div>
                  </div>

                  {/* Why this recommendation toggle */}
                  <button
                    onClick={() => toggleExpand(action.id)}
                    className="w-full flex items-center justify-between text-[11px] font-bold text-teal-800 bg-teal-50/90 hover:bg-teal-100 px-2.5 py-1.5 rounded-lg border border-teal-200/80 transition-colors mb-2"
                  >
                    <span className="flex items-center gap-1">
                      <HelpCircle className="w-3 h-3 text-teal-600" />
                      Why this recommendation?
                    </span>
                    {isExpanded ? <ChevronUp className="w-3 h-3 text-teal-700" /> : <ChevronDown className="w-3 h-3 text-teal-700" />}
                  </button>

                  {isExpanded && (
                    <div className="bg-slate-900 text-white rounded-lg p-3 space-y-2 text-[10px] border border-slate-800 mb-2 animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-1 font-bold text-teal-300">
                        <span className="flex items-center gap-1">
                          <Layers className="w-3 h-3 text-teal-400" /> Data Breakdown
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-slate-300 bg-slate-800/80 p-2 rounded border border-slate-700">
                        <div>Current Stock: <strong className="text-white">{action.currentStock} u</strong></div>
                        <div>30d Demand: <strong className="text-teal-300">{action.predictedDemand} u</strong></div>
                        <div>Safety Buffer: <strong className="text-teal-300">+{safetyBuffer} u</strong></div>
                        <div>Target Stock: <strong className="text-white">{requiredStock} u</strong></div>
                      </div>
                      <p className="text-slate-300 leading-normal">
                        <strong>Reorder Math:</strong> Target ({requiredStock}u) - Current ({action.currentStock}u) = {action.recommendedOrder || (requiredStock - action.currentStock)} units from {action.supplier || 'supplier'}.
                      </p>
                    </div>
                  )}
                </div>

                {/* Quick Execution Button */}
                <button
                  disabled={isDone}
                  onClick={() => handleExecuteAction(action)}
                  className={`w-full py-2 px-3 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                    isDone
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : action.type === 'CRITICAL'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-2xs'
                      : action.type === 'REORDER'
                      ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-2xs'
                      : 'bg-teal-700 hover:bg-teal-800 text-white shadow-2xs'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Action Completed
                    </>
                  ) : (
                    <>
                      {action.type === 'CRITICAL' && `Approve Reorder (${action.recommendedOrder || 80}u)`}
                      {action.type === 'REORDER' && `Approve PO (${action.recommendedOrder || 43}u)`}
                      {action.type === 'OVERSTOCK' && 'Apply Promo Discount'}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
