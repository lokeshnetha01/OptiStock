import React, { useState } from 'react';
import { Product, DemandForecast } from '../types';
import { calculateProductOptimization, InventoryOptimizationStatus } from '../services/optimizationEngine';
import { Layers, Search } from 'lucide-react';

interface DashboardStatusTableProps {
  products: Product[];
  forecasts?: DemandForecast[];
  onNavigateToTab?: (tab: string) => void;
}

export const DashboardStatusTable: React.FC<DashboardStatusTableProps> = ({ 
  products, 
  forecasts = [],
  onNavigateToTab,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Compute optimization for all products using forecasts or sales velocity
  const optimizations = products.map((product) => {
    const matchingFc = forecasts.find(f => f.productId === product.id || f.productSku === product.sku);
    const predictedDemand = matchingFc
      ? matchingFc.projectedNextMonthDemand
      : Math.round((product.salesVelocityPerDay || 3) * 30);

    return {
      product,
      opt: calculateProductOptimization(product, predictedDemand, {
        confidencePct: matchingFc?.forecastConfidencePct,
        modelType: matchingFc?.modelType,
        isPythonService: matchingFc?.isPythonService,
      }),
    };
  });

  // Filter products by search and status
  const filteredList = optimizations.filter(({ product, opt }) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchTerm.toLowerCase());

    if (statusFilter === 'ALL') return matchesSearch;
    return matchesSearch && opt.status === statusFilter;
  });

  return (
    <div id="inventory-status-section" className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded">
              OptiStock MVP Engine
            </span>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-600" />
              Inventory Optimization Status
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time SKU optimization: Safety Stock (10%), Required Stock, Recommended Order & Status
          </p>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 w-40 sm:w-52"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 bg-white font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="HEALTHY">Healthy</option>
            <option value="REORDER">Reorder Required</option>
            <option value="CRITICAL">Critical Stockout Risk</option>
            <option value="OVERSTOCK">Overstock</option>
          </select>
        </div>
      </div>

      {/* Table or Empty State */}
      {filteredList.length === 0 ? (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="font-bold text-slate-700 text-sm">No SKUs match the selected criteria</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Try adjusting your search terms or clearing the status filter.
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setStatusFilter('ALL');
            }}
            className="text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg transition-colors mt-2"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200/80">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <th className="py-3 px-3">Product / SKU</th>
                <th className="py-3 px-3 text-right">Current Stock</th>
                <th className="py-3 px-3 text-right">Predicted Demand</th>
                <th className="py-3 px-3 text-right">Safety Stock (10%)</th>
                <th className="py-3 px-3 text-right">Required Stock</th>
                <th className="py-3 px-3 text-right">Rec. Order</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Stockout</th>
                {onNavigateToTab && <th className="py-3 px-3 text-center">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white font-medium">
              {filteredList.map(({ product, opt }) => {
                // Status Badge Rendering
                let statusBadge = (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    HEALTHY
                  </span>
                );

                if (opt.status === 'REORDER') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      REORDER
                    </span>
                  );
                } else if (opt.status === 'CRITICAL') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                      CRITICAL
                    </span>
                  );
                } else if (opt.status === 'OVERSTOCK') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-600" />
                      OVERSTOCK
                    </span>
                  );
                }

                return (
                  <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-900 block text-xs">{product.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{product.category} • {product.sku}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      <span className={opt.currentStock === 0 ? 'text-rose-600 font-extrabold' : opt.currentStock < opt.requiredStock ? 'text-amber-600 font-bold' : 'text-slate-900'}>
                        {opt.currentStock}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700 font-semibold">
                      {opt.predictedDemand}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500 font-medium">
                      {opt.safetyStock}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-900 font-bold">
                      {opt.requiredStock}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {opt.recommendedOrder > 0 ? (
                        <span className="inline-block font-extrabold text-xs text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                          +{opt.recommendedOrder}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">0</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {statusBadge}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-600">
                      {opt.estimatedStockoutDays === 0 ? (
                        <span className="text-rose-600 font-bold">OUT OF STOCK</span>
                      ) : opt.estimatedStockoutDays >= 90 ? (
                        <span className="text-slate-400">90+ days</span>
                      ) : (
                        <span>{opt.estimatedStockoutDays} days</span>
                      )}
                    </td>
                    {onNavigateToTab && (
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => onNavigateToTab('simulator')}
                          className="text-[11px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2 py-1 rounded transition-colors"
                          title="Simulate scenarios for this product"
                        >
                          Simulate
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
