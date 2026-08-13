import React from 'react';
import { 
  LayoutDashboard, 
  Package, 
  TrendingUp, 
  LineChart, 
  Sparkles, 
  Bot, 
  Building2, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight,
  Boxes,
  ShieldAlert,
  Sliders
} from 'lucide-react';

export type ActiveTab = 'dashboard' | 'products' | 'sales' | 'forecast' | 'simulator' | 'recommendations' | 'ai-assistant';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  unreadAlertsCount?: number;
  pendingRecsCount?: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  unreadAlertsCount = 0,
  pendingRecsCount = 0,
  isCollapsed,
  onToggleCollapse,
}) => {
  const [selectedFacility, setSelectedFacility] = React.useState('Main Distribution Warehouse');
  const [isFacilityDropdownOpen, setIsFacilityDropdownOpen] = React.useState(false);

  const facilities = [
    'Main Distribution Warehouse',
    'E-Commerce Fulfillment Center (East)',
    'Downtown Retail Outlet',
    'Industrial Storage Facility',
  ];

  const navItems = [
    { id: 'dashboard' as ActiveTab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products' as ActiveTab, label: 'Products', icon: Package },
    { id: 'sales' as ActiveTab, label: 'Sales & Analytics', icon: TrendingUp },
    { id: 'forecast' as ActiveTab, label: 'Demand Forecast', icon: LineChart },
    { id: 'simulator' as ActiveTab, label: 'What-If Simulator', icon: Sliders },
    { 
      id: 'recommendations' as ActiveTab, 
      label: 'Recommendations', 
      icon: Sparkles,
      badge: pendingRecsCount > 0 ? pendingRecsCount : undefined,
      badgeColor: 'bg-emerald-500'
    },
    { 
      id: 'ai-assistant' as ActiveTab, 
      label: 'AI Assistant', 
      icon: Bot,
      highlight: true
    },
  ];

  return (
    <aside 
      className={`bg-slate-900 text-slate-100 flex flex-col transition-all duration-300 border-r border-slate-800 z-30 shrink-0 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* App Branding Logo Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between h-16">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 flex items-center justify-center shrink-0 shadow-lg shadow-teal-900/30">
            <Boxes className="w-6 h-6 text-slate-950 font-bold" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight text-white flex items-center gap-1.5">
                OptiStock <span className="text-[10px] font-semibold tracking-wider uppercase bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded border border-teal-500/30">AI MVP</span>
              </span>
              <span className="text-xs text-slate-400 truncate">Inventory Intelligence</span>
            </div>
          )}
        </div>
        
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
      </div>

      {/* Facility Switcher */}
      {!isCollapsed ? (
        <div className="p-3 border-b border-slate-800/80">
          <div className="relative">
            <button
              onClick={() => setIsFacilityDropdownOpen(!isFacilityDropdownOpen)}
              className="w-full bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs px-3 py-2 rounded-lg flex items-center justify-between border border-slate-700/60 transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                <Building2 className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate font-medium">{selectedFacility}</span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {isFacilityDropdownOpen && (
              <div className="absolute top-full left-0 w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-1 z-50">
                {facilities.map((facility) => (
                  <button
                    key={facility}
                    onClick={() => {
                      setSelectedFacility(facility);
                      setIsFacilityDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                      facility === selectedFacility ? 'bg-teal-500/10 text-teal-300 font-semibold' : 'text-slate-300 hover:bg-slate-700/60'
                    }`}
                  >
                    <span className="truncate">{facility}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="py-3 flex justify-center border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-cyan-400" title={selectedFacility}>
            <Building2 className="w-4 h-4" />
          </div>
        </div>
      )}

      {/* Navigation Items */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all relative ${
                isActive
                  ? 'bg-gradient-to-r from-teal-500 to-cyan-600 text-slate-950 font-bold shadow-md shadow-teal-500/20'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-slate-950' : item.highlight ? 'text-teal-400' : 'text-slate-400'}`} />
              
              {!isCollapsed && (
                <span className="flex-1 text-left truncate">{item.label}</span>
              )}

              {/* Badge Indicators */}
              {item.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold text-slate-950 ${
                    isActive ? 'bg-slate-950 text-white' : item.badgeColor || 'bg-teal-400'
                  } ${isCollapsed ? 'absolute top-1 right-1' : ''}`}
                >
                  {item.badge}
                </span>
              )}

              {item.highlight && !isCollapsed && (
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-teal-500/20 text-teal-300 rounded border border-teal-500/30">
                  AI
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* System Alert Status Footer */}
      <div className="p-3 border-t border-slate-800">
        {unreadAlertsCount > 0 && (
          <div className={`bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 flex items-center gap-2.5 ${isCollapsed ? 'justify-center' : ''}`}>
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            {!isCollapsed && (
              <div className="flex flex-col text-xs">
                <span className="font-semibold text-amber-300">{unreadAlertsCount} Action Alerts</span>
                <span className="text-slate-400 text-[11px]">Check low stock SKUs</span>
              </div>
            )}
          </div>
        )}

        {!isCollapsed && (
          <div className="mt-3 pt-2 text-[11px] text-slate-500 text-center flex items-center justify-between">
            <span>OptiStock Engine v1.4</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="System Status: Operational" />
          </div>
        )}
      </div>
    </aside>
  );
};
