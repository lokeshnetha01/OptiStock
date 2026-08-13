import React from 'react';
import { Product, DemandForecast } from '../types';
import { calculateProductOptimization } from '../services/optimizationEngine';
import { 
  Package, 
  CheckCircle2, 
  AlertTriangle, 
  AlertCircle, 
  PackageX, 
  Activity,
} from 'lucide-react';

interface DashboardTopStatsProps {
  products: Product[];
  forecasts?: DemandForecast[];
}

export const DashboardTopStats: React.FC<DashboardTopStatsProps> = ({ products, forecasts = [] }) => {
  const totalProducts = products.length;

  const optimizations = products.map((product) => {
    const matchingFc = forecasts.find(f => f.productId === product.id || f.productSku === product.sku);
    const predictedDemand = matchingFc
      ? matchingFc.projectedNextMonthDemand
      : Math.round((product.salesVelocityPerDay || 3) * 30);

    return calculateProductOptimization(product, predictedDemand, {
      confidencePct: matchingFc?.forecastConfidencePct,
      modelType: matchingFc?.modelType,
      isPythonService: matchingFc?.isPythonService,
    });
  });

  const healthyStockCount = optimizations.filter(o => o.status === 'HEALTHY').length;
  const lowStockCount = optimizations.filter(o => o.status === 'REORDER').length;
  const criticalStockCount = optimizations.filter(o => o.status === 'CRITICAL').length;
  const overstockCount = optimizations.filter(o => o.status === 'OVERSTOCK').length;

  const healthScore = Math.max(0, Math.min(100, Math.round(
    100 - (criticalStockCount * 12) - (lowStockCount * 4) - (overstockCount * 2)
  )));

  const stats = [
    {
      id: 'stat-total',
      label: 'Total Products',
      value: totalProducts,
      subtext: 'Active catalog SKUs',
      icon: Package,
      color: 'bg-slate-100 text-slate-800 border-slate-200',
      iconBg: 'bg-slate-900 text-white',
    },
    {
      id: 'stat-healthy',
      label: 'Healthy Stock',
      value: healthyStockCount,
      subtext: 'Optimal buffer levels',
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      iconBg: 'bg-emerald-600 text-white',
    },
    {
      id: 'stat-low',
      label: 'Low Stock',
      value: lowStockCount,
      subtext: 'Near reorder point',
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-900 border-amber-200',
      iconBg: 'bg-amber-500 text-white',
    },
    {
      id: 'stat-critical',
      label: 'Critical Stock',
      value: criticalStockCount,
      subtext: 'Immediate risk / Out',
      icon: AlertCircle,
      color: 'bg-rose-50 text-rose-900 border-rose-200',
      iconBg: 'bg-rose-600 text-white',
    },
    {
      id: 'stat-overstock',
      label: 'Overstock Items',
      value: overstockCount,
      subtext: 'Excess carrying cost',
      icon: PackageX,
      color: 'bg-cyan-50 text-cyan-900 border-cyan-200',
      iconBg: 'bg-cyan-600 text-white',
    },
  ];

  return (
    <div id="top-statistics-section" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Top Statistics & Health Overview
        </h2>
        <span className="text-[11px] text-slate-400 font-medium">
          Live Inventory Audit
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {/* Inventory Health Score Card (Card 1 of 6) */}
        <div className="lg:col-span-1 bg-slate-900 text-white border border-slate-800 rounded-xl p-4 shadow-sm flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
                <Activity className="w-3 h-3 text-teal-400" />
                Health Score
              </span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                GOOD
              </span>
            </div>

            <div className="my-1 flex items-baseline gap-1">
              <span className="text-3xl font-black tracking-tight text-white">{healthScore}</span>
              <span className="text-sm font-bold text-slate-400">/ 100</span>
            </div>
          </div>

          <div>
            {/* Progress Bar */}
            <div className="w-full bg-slate-800 rounded-full h-1.5 mb-2 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-teal-500 to-emerald-400 h-1.5 rounded-full transition-all duration-500" 
                style={{ width: `${healthScore}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 font-medium truncate">
              Optimal Operational Balance
            </p>
          </div>
        </div>

        {/* 5 Statistic Cards */}
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.id}
              className={`border rounded-xl p-4 transition-all duration-200 flex flex-col justify-between hover:shadow-xs ${stat.color}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-600">{stat.label}</span>
                  <div className={`p-1.5 rounded-lg shrink-0 ${stat.iconBg}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="text-2xl font-black tracking-tight text-slate-900 mt-1">
                  {stat.value}
                </div>
              </div>

              <div className="mt-2 text-[10px] text-slate-500 font-medium truncate pt-1.5 border-t border-slate-200/50">
                {stat.subtext}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
