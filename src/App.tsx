import React, { useState, useEffect } from 'react';
import { ActiveTab, Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { AlertsBanner } from './components/Alerts';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { SalesPage } from './pages/SalesPage';
import { ForecastPage } from './pages/ForecastPage';
import { WhatIfSimulatorPage } from './pages/WhatIfSimulatorPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { 
  Product, 
  SaleTransaction, 
  DemandForecast, 
  InventoryRecommendation, 
  InventoryAlert, 
  BusinessSummary 
} from './types';
import { 
  fetchSummary, 
  fetchProducts, 
  createProduct, 
  updateProduct, 
  deleteProduct, 
  fetchSales, 
  createSale, 
  fetchForecasts, 
  fetchRecommendations, 
  updateRecommendationStatus, 
  fetchAlerts, 
  markAlertAsRead,
  clearSalesData 
} from './services/api';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Data State
  const [summary, setSummary] = useState<BusinessSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<SaleTransaction[]>([]);
  const [forecasts, setForecasts] = useState<DemandForecast[]>([]);
  const [recommendations, setRecommendations] = useState<InventoryRecommendation[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load All Inventory Data
  const loadData = async () => {
    try {
      const [sumRes, prodRes, saleRes, fcRes, recRes, altRes] = await Promise.all([
        fetchSummary(),
        fetchProducts(),
        fetchSales(),
        fetchForecasts(),
        fetchRecommendations(),
        fetchAlerts(),
      ]);

      setSummary(sumRes);
      setProducts(prodRes);
      setSales(saleRes);
      setForecasts(fcRes);
      setRecommendations(recRes);
      setAlerts(altRes);
    } catch (err) {
      console.error("Failed to load initial inventory data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Actions
  const handleAddProduct = async (prodData: Partial<Product>) => {
    try {
      const newProd = await createProduct(prodData);
      setProducts((prev) => [newProd, ...prev]);
      showToast(`Product "${newProd.name}" successfully added to Firestore.`);
      await loadData();
    } catch (err) {
      console.error(err);
      showToast('Failed to save product to Firestore.');
    }
  };

  const handleUpdateProduct = async (id: string, updates: Partial<Product>) => {
    try {
      const updated = await updateProduct(id, updates);
      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      showToast(`Product "${updated.name}" successfully updated in Firestore.`);
      await loadData();
    } catch (err) {
      console.error(err);
      showToast('Failed to update product in Firestore.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      showToast('Product successfully deleted from Firestore.');
      await loadData();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete product from Firestore.');
    }
  };

  const handleRecordSale = async (saleData: Partial<SaleTransaction>) => {
    try {
      const newSale = await createSale(saleData);
      setSales((prev) => [newSale, ...prev]);
      showToast(`Sale recorded! Revenue: +$${newSale.totalRevenue.toFixed(2)}`);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearSalesData = async () => {
    try {
      await clearSalesData();
      showToast('Previous sales data cleared successfully.');
      await loadData();
    } catch (err) {
      console.error('Error clearing sales data:', err);
      showToast('Failed to clear sales data.');
      throw err;
    }
  };

  const handleApproveRecommendation = async (rec: InventoryRecommendation) => {
    try {
      const updated = await updateRecommendationStatus(rec.id, 'APPROVED');
      setRecommendations((prev) => prev.map((r) => (r.id === rec.id ? updated : r)));

      // If reorder action, update product stock
      if (rec.quantity && rec.productId) {
        const product = products.find((p) => p.id === rec.productId);
        if (product) {
          await updateProduct(product.id, {
            currentStock: product.currentStock + rec.quantity,
          });
        }
      }

      showToast(`Approved Purchase Order for ${rec.productName}!`);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDismissRecommendation = async (id: string) => {
    try {
      const updated = await updateRecommendationStatus(id, 'DISMISSED');
      setRecommendations((prev) => prev.map((r) => (r.id === id ? updated : r)));
      showToast('Recommendation dismissed.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAlertRead = async (id: string) => {
    try {
      await markAlertAsRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
    } catch (err) {
      console.error(err);
    }
  };

  const getPageHeaderInfo = () => {
    switch (activeTab) {
      case 'dashboard':
        return {
          title: 'Inventory Command Center',
          subtitle: 'Real-time stock analytics, demand curves, and automated PO suggestions',
        };
      case 'products':
        return {
          title: 'Product Catalog & Stock Management',
          subtitle: 'SKU levels, reorder thresholds, unit costs, and supplier lead times',
        };
      case 'sales':
        return {
          title: 'Sales & Channel Velocity',
          subtitle: 'Omnichannel revenue, sales velocity, and live transaction logs',
        };
      case 'forecast':
        return {
          title: 'AI Predictive Demand Forecasting',
          subtitle: 'Multi-month demand curves, confidence intervals, and stockout risk estimates',
        };
      case 'simulator':
        return {
          title: 'What-If Scenario Simulator',
          subtitle: 'Simulate price changes, promos, demand shifts, and stock adjustments with transparent calculation logic',
        };
      case 'recommendations':
        return {
          title: 'Inventory Optimization Actions',
          subtitle: 'Prescriptive PO triggers, excess stock reduction, and supplier lead time calibration',
        };
      case 'ai-assistant':
        return {
          title: 'OptiStock AI Copilot',
          subtitle: 'Natural language supply chain analysis and economic order quantity reasoning',
        };
    }
  };

  const headerInfo = getPageHeaderInfo();
  const unreadAlertsCount = alerts.filter((a) => !a.read).length;
  const pendingRecsCount = recommendations.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans antialiased overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        unreadAlertsCount={unreadAlertsCount}
        pendingRecsCount={pendingRecsCount}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          title={headerInfo.title}
          subtitle={headerInfo.subtitle}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          alerts={alerts}
          onMarkAlertRead={handleMarkAlertRead}
          onRefreshData={loadData}
          onOpenAddProductModal={() => setActiveTab('products')}
          onNavigateToTab={setActiveTab}
        />

        {/* Global Critical Alerts Banner */}
        <AlertsBanner
          alerts={alerts}
          onNavigateToRecommendations={() => setActiveTab('recommendations')}
          onDismissAlert={handleMarkAlertRead}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTab === 'dashboard' && (
              <DashboardPage
                summary={summary || {
                  totalProducts: products.length,
                  healthyStockItems: products.filter(p => p.currentStock > p.reorderPoint).length,
                  lowStockAlerts: products.filter(p => p.currentStock > 0 && p.currentStock <= p.reorderPoint).length,
                  outOfStockCritical: products.filter(p => p.currentStock === 0).length,
                  overstockedItems: products.filter(p => p.currentStock > p.optimalStock).length,
                  inventoryHealthScore: 85,
                  totalInventoryValue: products.reduce((acc, p) => acc + (p.currentStock * p.unitCost), 0),
                  monthlyRevenue: sales.reduce((acc, s) => acc + (s.totalRevenue || ((s.quantitySold || 1) * (s.price || 20))), 0),
                  lastUpdated: new Date().toISOString(),
                }}
                products={products}
                forecasts={forecasts}
                recommendations={recommendations}
                sales={sales}
                onNavigateToTab={setActiveTab}
                onApproveRecommendation={handleApproveRecommendation}
                onDismissRecommendation={handleDismissRecommendation}
              />
            )}

            {activeTab === 'products' && (
              <ProductsPage
                products={products}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onQuickReorder={(p) => {
                  const rec = recommendations.find((r) => r.productId === p.id);
                  if (rec) handleApproveRecommendation(rec);
                  else {
                    handleUpdateProduct(p.id, {
                      currentStock: p.currentStock + p.reorderPoint,
                    });
                    showToast(`Restocked ${p.reorderPoint} units of ${p.name}!`);
                  }
                }}
              />
            )}

            {activeTab === 'sales' && (
              <SalesPage
                sales={sales}
                products={products}
                onRecordSale={handleRecordSale}
                onRefreshData={loadData}
                onClearSalesData={handleClearSalesData}
              />
            )}

            {activeTab === 'forecast' && (
              <ForecastPage
                forecasts={forecasts}
                products={products}
                sales={sales}
                onNavigateToTab={setActiveTab}
                onRefreshData={loadData}
              />
            )}

            {activeTab === 'simulator' && (
              <WhatIfSimulatorPage
                products={products}
                forecasts={forecasts}
                onNavigateToTab={setActiveTab}
              />
            )}

            {activeTab === 'recommendations' && (
              <RecommendationsPage
                recommendations={recommendations}
                onApproveRecommendation={handleApproveRecommendation}
                onDismissRecommendation={handleDismissRecommendation}
              />
            )}

            {activeTab === 'ai-assistant' && (
              <AiAssistantPage
                products={products}
                forecasts={forecasts}
                onNavigateToTab={setActiveTab}
              />
            )}
          </div>
        </main>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl z-50 flex items-center gap-2 border border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
