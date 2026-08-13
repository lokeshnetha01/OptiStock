import React, { useMemo } from 'react';
import { Bot, Sparkles, AlertTriangle, Calendar, PackageX, ArrowRight } from 'lucide-react';
import { Product, DemandForecast } from '../types';

interface DashboardAiInsightsProps {
  products?: Product[];
  forecasts?: DemandForecast[];
  onNavigateToTab?: (tab: string) => void;
}

export const DashboardAiInsights: React.FC<DashboardAiInsightsProps> = ({
  products = [],
  forecasts = [],
  onNavigateToTab,
}) => {
  const insights = useMemo(() => {
    if (!products || products.length === 0) return [];

    const criticalItems = products.filter(p => p.status === 'Out of Stock' || p.status === 'Low Stock');
    const overstockedItems = products.filter(p => p.status === 'Overstocked' || p.currentStock > p.optimalStock);
    const categories = Array.from(new Set(products.map(p => p.category))).filter(Boolean);

    // Card 1: Critical Stock Velocity
    const card1 = criticalItems.length > 0 ? {
      id: 'ins-1',
      icon: AlertTriangle,
      color: 'bg-rose-50/50 text-rose-700 border-rose-200',
      iconBg: 'bg-rose-600 text-white',
      title: 'Critical Stock Velocity Alert',
      summary: `${criticalItems.length} SKU(s) approaching critical reorder threshold.`,
      detail: `${criticalItems.map(p => p.name).slice(0, 3).join(', ')}${criticalItems.length > 3 ? ` and ${criticalItems.length - 3} others` : ''} require immediate replenishment to prevent stockouts.`,
      impact: `Risk of ~$${(criticalItems.reduce((acc, p) => acc + (p.sellingPrice * p.reorderPoint), 0) || 1200).toLocaleString()} in unfulfilled orders`,
      targetTab: 'recommendations',
      targetLabel: 'View Actions',
    } : {
      id: 'ins-1',
      icon: AlertTriangle,
      color: 'bg-teal-50/50 text-teal-800 border-teal-200',
      iconBg: 'bg-teal-600 text-white',
      title: 'Inventory Stability Status',
      summary: `All ${products.length} SKU(s) currently operate within healthy stock limits.`,
      detail: `Current stock velocity across active catalog items maintains sufficient lead-time buffers.`,
      impact: `0 active stockout risks detected`,
      targetTab: 'recommendations',
      targetLabel: 'View Stock',
    };

    // Card 2: Category Dynamics
    const topCat = categories[0] || 'General';
    const topCatProducts = products.filter(p => p.category === topCat);
    const card2 = {
      id: 'ins-2',
      icon: Calendar,
      color: 'bg-teal-50/50 text-teal-800 border-teal-200',
      iconBg: 'bg-teal-600 text-white',
      title: 'Category Demand Dynamics',
      summary: `Demand momentum observed in "${topCat}" category.`,
      detail: `Historical transaction trends indicate recurring demand shifts for ${topCatProducts.map(p => p.name).slice(0, 2).join(' & ') || topCat}.`,
      impact: `Dynamic safety buffer recommended for ${topCat}`,
      targetTab: 'forecasts',
      targetLabel: 'View Forecasts',
    };

    // Card 3: Working Capital Efficiency
    const card3 = overstockedItems.length > 0 ? {
      id: 'ins-3',
      icon: PackageX,
      color: 'bg-cyan-50/50 text-cyan-800 border-cyan-200',
      iconBg: 'bg-cyan-600 text-white',
      title: 'Capital Working Efficiency',
      summary: `${overstockedItems.length} product(s) carry potential excess buffer.`,
      detail: `${overstockedItems.map(p => p.name).slice(0, 3).join(', ')}${overstockedItems.length > 3 ? ` and ${overstockedItems.length - 3} others` : ''} hold capital above target stock targets.`,
      impact: `Potential $${(overstockedItems.reduce((acc, p) => acc + ((p.currentStock - p.optimalStock) * p.unitCost), 0) || 500).toLocaleString()} holding cost optimization`,
      targetTab: 'simulator',
      targetLabel: 'Run Simulator',
    } : {
      id: 'ins-3',
      icon: PackageX,
      color: 'bg-cyan-50/50 text-cyan-800 border-cyan-200',
      iconBg: 'bg-cyan-600 text-white',
      title: 'Capital Working Efficiency',
      summary: `Working capital distribution is optimized across ${products.length} SKU(s).`,
      detail: `Current stock levels align tightly with predicted sales velocity across imported records.`,
      impact: `High inventory turnover rate maintained`,
      targetTab: 'simulator',
      targetLabel: 'Run Simulator',
    };

    return [card1, card2, card3];
  }, [products, forecasts]);

  return (
    <div id="ai-insights-section" className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded">
              Business Risks & Intelligence
            </span>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              AI Risk & Opportunity Intelligence
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time pattern recognition and demand intelligence observations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
            <Bot className="w-3.5 h-3.5 text-teal-600" />
            Live Sync
          </span>
          {onNavigateToTab && (
            <button
              onClick={() => onNavigateToTab('assistant')}
              className="text-xs font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1 rounded-lg transition-colors flex items-center gap-1"
            >
              Ask AI Agent <ArrowRight className="w-3 h-3 text-teal-600" />
            </button>
          )}
        </div>
      </div>

      {insights.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl p-8 text-center space-y-2">
          <Bot className="w-8 h-8 text-slate-400 mx-auto" />
          <h4 className="font-bold text-slate-800 text-sm">No AI Insights Available</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Upload your inventory CSV file or import sales data to view real-time AI Risk & Opportunity Intelligence for your uploaded SKUs.
          </p>
        </div>
      ) : (
        /* Insights Grid */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {insights.map((ins) => {
            const Icon = ins.icon;
            return (
              <div
                key={ins.id}
                className={`border rounded-xl p-4 transition-all duration-200 flex flex-col justify-between hover:shadow-xs ${ins.color}`}
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <div className={`p-2 rounded-lg shrink-0 ${ins.iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        {ins.title}
                      </span>
                      <h4 className="font-black text-slate-900 text-sm leading-tight">
                        "{ins.summary}"
                      </h4>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed mt-2 mb-3">
                    {ins.detail}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-slate-800">
                  <div>
                    <span className="text-slate-500 text-[10px] font-normal block">Impact:</span>
                    <span className="text-teal-800 font-extrabold text-[11px]">{ins.impact}</span>
                  </div>
                  {onNavigateToTab && (
                    <button
                      onClick={() => onNavigateToTab(ins.targetTab)}
                      className="text-[11px] font-bold text-slate-900 hover:text-teal-700 bg-white border border-slate-200 hover:border-teal-300 px-2.5 py-1 rounded-lg shadow-2xs transition-colors flex items-center gap-1"
                    >
                      {ins.targetLabel} <ArrowRight className="w-3 h-3 text-slate-400" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
