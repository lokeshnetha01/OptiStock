import React from 'react';
import { BusinessSummary, Product, DemandForecast, InventoryRecommendation, SaleTransaction } from '../types';
import { DashboardTopStats } from '../components/DashboardTopStats';
import { DashboardActionCenter } from '../components/DashboardActionCenter';
import { DashboardDemandChart } from '../components/DashboardDemandChart';
import { DashboardStatusTable } from '../components/DashboardStatusTable';
import { DashboardAiInsights } from '../components/DashboardAiInsights';
import { AlertTriangle, Upload } from 'lucide-react';

interface DashboardPageProps {
  summary: BusinessSummary;
  products: Product[];
  forecasts: DemandForecast[];
  recommendations: InventoryRecommendation[];
  sales: SaleTransaction[];
  onNavigateToTab: (tab: any) => void;
  onApproveRecommendation: (rec: InventoryRecommendation) => void;
  onDismissRecommendation: (id: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  products,
  forecasts = [],
  recommendations = [],
  sales = [],
  onNavigateToTab,
  onApproveRecommendation,
}) => {
  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Empty State Banner when no sales data exists */}
      {sales.length === 0 && (
        <div id="no-sales-data-banner" className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-700 rounded-lg shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                No sales data available. Import a CSV to begin.
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Upload your sales records CSV file to generate inventory metrics, demand forecasts, and order recommendations.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateToTab('sales')}
            className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 shrink-0 shadow-2xs transition-colors"
          >
            <Upload className="w-4 h-4 text-teal-400" />
            <span>Go to CSV Import</span>
          </button>
        </div>
      )}

      {/* TOP STATISTICS: Total Products, Healthy, Low, Critical, Overstock & Inventory Health Score */}
      <DashboardTopStats products={products} forecasts={forecasts} />

      {/* SECTION 1 — AI ACTION CENTER */}
      <DashboardActionCenter 
        products={products}
        forecasts={forecasts}
        recommendations={recommendations}
        onApproveRecommendation={onApproveRecommendation}
        onNavigateToTab={onNavigateToTab}
      />

      {/* SECTION 2 — DEMAND FORECAST */}
      <DashboardDemandChart />

      {/* SECTION 3 — INVENTORY STATUS */}
      <DashboardStatusTable 
        products={products} 
        forecasts={forecasts} 
        onNavigateToTab={onNavigateToTab}
      />

      {/* SECTION 4 — AI INSIGHTS */}
      <DashboardAiInsights 
        products={products}
        forecasts={forecasts}
        onNavigateToTab={onNavigateToTab}
      />
    </div>
  );
};
