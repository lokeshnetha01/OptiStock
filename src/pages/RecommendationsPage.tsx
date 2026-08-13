import React, { useState } from 'react';
import { 
  Sparkles, 
  CheckCircle2, 
  ShoppingCart, 
  Tag, 
  Clock, 
  Filter, 
  DollarSign, 
  ShieldCheck,
  Check
} from 'lucide-react';
import { InventoryRecommendation } from '../types';
import { RecommendationCards } from '../components/RecommendationCards';

interface RecommendationsPageProps {
  recommendations: InventoryRecommendation[];
  onApproveRecommendation: (rec: InventoryRecommendation) => void;
  onDismissRecommendation: (id: string) => void;
  onApplyDiscount?: (rec: InventoryRecommendation) => void;
}

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  recommendations,
  onApproveRecommendation,
  onDismissRecommendation,
  onApplyDiscount,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');

  const pendingRecs = recommendations.filter(r => r.status === 'PENDING');
  const approvedRecs = recommendations.filter(r => r.status === 'APPROVED');

  const filteredRecs = recommendations.filter((r) => {
    if (filterType === 'ALL') return true;
    if (filterType === 'REORDER') return r.type === 'REORDER_NOW';
    if (filterType === 'OVERSTOCK') return r.type === 'REDUCE_OVERSTOCK';
    if (filterType === 'LEAD_TIME') return r.type === 'SUPPLIER_LEAD_TIME' || r.type === 'ADJUST_SAFETY_STOCK';
    return true;
  });

  const totalProtectedRevenue = pendingRecs.reduce((acc, r) => acc + r.estimatedCostOrSavings, 0);

  const handleApproveAll = () => {
    pendingRecs.forEach((rec) => {
      onApproveRecommendation(rec);
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Value Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">AI Reorder Engine</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Prescriptive Action Center</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            OptiStock evaluates inventory risks in real time and presents clear, ROI-verified actions.
          </p>
        </div>

        <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-6 shrink-0">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Protected Revenue / Capital</span>
            <span className="text-xl font-extrabold text-teal-700">${totalProtectedRevenue.toLocaleString()}</span>
          </div>

          {pendingRecs.length > 0 && (
            <button
              onClick={handleApproveAll}
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Check className="w-4 h-4 text-teal-400" />
              <span>Approve All Pending ({pendingRecs.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs flex items-center gap-2 flex-wrap">
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mr-2">
          <Filter className="w-3.5 h-3.5" /> Action Category:
        </span>

        {[
          { id: 'ALL', label: `All Actions (${recommendations.length})` },
          { id: 'REORDER', label: 'Urgent Reorders' },
          { id: 'OVERSTOCK', label: 'Excess Stock Reduction' },
          { id: 'LEAD_TIME', label: 'Safety Stock & Lead Times' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterType(tab.id)}
            className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-all ${
              filterType === tab.id
                ? 'bg-slate-900 text-white font-bold shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recommendation List */}
      <RecommendationCards
        recommendations={filteredRecs}
        onApproveAction={onApproveRecommendation}
        onDismissAction={onDismissRecommendation}
        onApplyDiscount={onApplyDiscount}
      />
    </div>
  );
};
