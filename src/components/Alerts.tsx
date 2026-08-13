import React from 'react';
import { 
  AlertTriangle, 
  ShieldAlert, 
  Info, 
  X, 
  CheckCircle2, 
  ArrowRight 
} from 'lucide-react';
import { InventoryAlert } from '../types';

interface AlertsBannerProps {
  alerts: InventoryAlert[];
  onNavigateToRecommendations: () => void;
  onDismissAlert: (id: string) => void;
}

export const AlertsBanner: React.FC<AlertsBannerProps> = ({
  alerts,
  onNavigateToRecommendations,
  onDismissAlert,
}) => {
  const criticalAlerts = alerts.filter(a => a.severity === 'CRITICAL' && !a.read);

  if (criticalAlerts.length === 0) return null;

  const topAlert = criticalAlerts[0];

  return (
    <div className="bg-rose-900/90 text-white border-b border-rose-800 px-6 py-3 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 transition-all">
      <div className="flex items-center gap-3">
        <div className="p-1.5 rounded-lg bg-rose-500/30 text-rose-300 shrink-0">
          <ShieldAlert className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-rose-300 mr-2">
            Critical Inventory Action Required
          </span>
          <p className="text-xs font-medium text-slate-100 inline">
            <span className="font-bold">{topAlert.productName}:</span> {topAlert.message}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onNavigateToRecommendations}
          className="bg-white text-rose-950 hover:bg-rose-50 text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-xs"
        >
          Resolve via AI <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDismissAlert(topAlert.id)}
          className="p-1 text-rose-300 hover:text-white rounded hover:bg-rose-800/50"
          title="Dismiss Banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
