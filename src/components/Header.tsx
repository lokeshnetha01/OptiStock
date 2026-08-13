import React, { useState } from 'react';
import { 
  Search, 
  Bell, 
  Plus, 
  RefreshCw, 
  User, 
  Check, 
  AlertTriangle, 
  X,
  ExternalLink
} from 'lucide-react';
import { InventoryAlert } from '../types';

interface HeaderProps {
  title: string;
  subtitle: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  alerts: InventoryAlert[];
  onMarkAlertRead: (id: string) => void;
  onRefreshData: () => void;
  onOpenAddProductModal: () => void;
  onNavigateToTab: (tab: any) => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  searchQuery,
  onSearchChange,
  alerts,
  onMarkAlertRead,
  onRefreshData,
  onOpenAddProductModal,
  onNavigateToTab,
}) => {
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const unreadAlerts = alerts.filter(a => !a.read);

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-20 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Page Title & Subtitle */}
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            {title}
          </h1>
          <p className="text-xs text-slate-500 font-medium">{subtitle}</p>
        </div>

        {/* Global Search, Actions & User */}
        <div className="flex items-center gap-3">
          {/* Global Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search SKU, product, supplier..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Data Sync Refresh Button */}
          <button
            onClick={onRefreshData}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
            title="Refresh Inventory Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Notifications / Alerts Popover Toggle */}
          <div className="relative">
            <button
              onClick={() => setIsAlertsOpen(!isAlertsOpen)}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 relative"
              title="System Alerts"
            >
              <Bell className="w-4 h-4" />
              {unreadAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                  {unreadAlerts.length}
                </span>
              )}
            </button>

            {/* Alerts Dropdown Panel */}
            {isAlertsOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span className="font-semibold text-xs">Inventory Alerts ({alerts.length})</span>
                  </div>
                  <button
                    onClick={() => setIsAlertsOpen(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {alerts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      No system alerts at this time. All stock levels nominal.
                    </div>
                  ) : (
                    alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-3 text-xs flex items-start gap-2.5 transition-colors ${
                          alert.read ? 'bg-white opacity-70' : 'bg-slate-50 font-medium'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                            alert.severity === 'CRITICAL'
                              ? 'bg-rose-500'
                              : alert.severity === 'WARNING'
                              ? 'bg-amber-500'
                              : 'bg-teal-500'
                          }`}
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{alert.title}</span>
                            <span className="text-[10px] text-slate-400">{alert.timestamp}</span>
                          </div>
                          <p className="text-slate-600 mt-0.5 text-[11px]">{alert.message}</p>
                          <div className="mt-2 flex items-center gap-2">
                            <button
                              onClick={() => {
                                onNavigateToTab('products');
                                setIsAlertsOpen(false);
                              }}
                              className="text-[11px] text-teal-600 font-semibold hover:underline flex items-center gap-1"
                            >
                              View Product <ExternalLink className="w-3 h-3" />
                            </button>
                            {!alert.read && (
                              <button
                                onClick={() => onMarkAlertRead(alert.id)}
                                className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center gap-0.5 ml-auto"
                              >
                                <Check className="w-3 h-3" /> Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Action Button: Add Product */}
          <button
            onClick={onOpenAddProductModal}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4 text-teal-400" />
            <span className="hidden sm:inline">Add Product</span>
          </button>

          {/* User Profile Avatar */}
          <div className="flex items-center gap-2 border-l border-slate-200 pl-3 ml-1">
            <div className="w-8 h-8 rounded-full bg-slate-900 text-teal-300 font-bold text-xs flex items-center justify-center border border-slate-700">
              <User className="w-4 h-4 text-teal-300" />
            </div>
            <div className="hidden lg:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-900">Supply Manager</span>
              <span className="text-[10px] text-slate-500">OptiStock Admin</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
