import React from 'react';
import { 
  DollarSign, 
  AlertTriangle, 
  TrendingUp, 
  Package, 
  ShieldAlert, 
  ArrowUpRight, 
  ArrowDownRight,
  Clock
} from 'lucide-react';
import { BusinessSummary } from '../types';

interface StatCardsProps {
  summary: BusinessSummary;
  onCardClick?: (filterType: string) => void;
}

export const StatCards: React.FC<StatCardsProps> = ({ summary, onCardClick }) => {
  const cards = [
    {
      id: 'value',
      title: 'Total Inventory Value',
      value: `$${summary.totalInventoryValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      change: '+4.2% vs last month',
      isPositive: true,
      icon: DollarSign,
      color: 'bg-emerald-500/10 text-emerald-600 border-emerald-200',
      description: `${summary.totalSkus} active SKUs across warehouses`,
    },
    {
      id: 'low-stock',
      title: 'Low Stock SKUs',
      value: `${summary.lowStockSkusCount} SKUs`,
      subValue: `${summary.outOfStockSkusCount} Out of Stock`,
      change: 'Requires immediate PO',
      isWarning: true,
      icon: AlertTriangle,
      color: 'bg-amber-500/10 text-amber-600 border-amber-200',
      description: 'Items below safe reorder thresholds',
    },
    {
      id: 'stockout-risk',
      title: 'Stockout Risk Index',
      value: `${summary.stockoutRiskIndex}%`,
      badge: summary.stockoutRiskIndex > 50 ? 'HIGH RISK' : 'STABLE',
      badgeColor: summary.stockoutRiskIndex > 50 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700',
      icon: ShieldAlert,
      color: 'bg-rose-500/10 text-rose-600 border-rose-200',
      description: 'Based on lead time & demand surge',
    },
    {
      id: 'monthly-revenue',
      title: 'Monthly Revenue',
      value: `$${summary.monthlyRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      change: '+12.8% velocity',
      isPositive: true,
      icon: TrendingUp,
      color: 'bg-teal-500/10 text-teal-600 border-teal-200',
      description: 'Multi-channel sales performance',
    },
    {
      id: 'pending-reorders',
      title: 'Pending Reorders Value',
      value: `$${summary.pendingReordersValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      change: '5 POs processing',
      icon: Clock,
      color: 'bg-cyan-500/10 text-cyan-600 border-cyan-200',
      description: 'Carrying cost est: $' + summary.carryingCostEstimateMonthly + '/mo',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <div
            key={card.id}
            onClick={() => onCardClick && onCardClick(card.id)}
            className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{card.title}</span>
                <div className={`p-2 rounded-lg border ${card.color} group-hover:scale-105 transition-transform`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-xl font-bold text-slate-900 tracking-tight">{card.value}</h3>
                {card.badge && (
                  <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full uppercase ${card.badgeColor}`}>
                    {card.badge}
                  </span>
                )}
              </div>

              {card.subValue && (
                <p className="text-xs font-semibold text-rose-600 mt-0.5">{card.subValue}</p>
              )}
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-slate-500 truncate">{card.description}</span>
              {card.change && (
                <span className={`font-semibold shrink-0 flex items-center ${card.isPositive ? 'text-emerald-600' : card.isWarning ? 'text-amber-600' : 'text-slate-600'}`}>
                  {card.isPositive && <ArrowUpRight className="w-3 h-3 mr-0.5" />}
                  {card.change}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
