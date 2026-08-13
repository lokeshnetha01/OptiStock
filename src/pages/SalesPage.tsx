import React, { useState } from 'react';
import { 
  TrendingUp, 
  Plus, 
  ShoppingBag, 
  Upload, 
  FileText, 
  Calendar, 
  X,
  CheckCircle2,
  AlertTriangle,
  Filter,
  RefreshCw,
  Tag,
  DollarSign,
  Info,
  Check,
  AlertCircle,
  Trash2,
  Loader2
} from 'lucide-react';
import { SaleTransaction, Product } from '../types';
import { SalesTable } from '../components/Tables';
import { SalesChannelChart, SalesTrendChart } from '../components/Charts';
import { parseSalesCSV, CSVParseResult } from '../utils/csvParser';
import { bulkCreateSales, createSale } from '../services/api';

interface SalesPageProps {
  sales: SaleTransaction[];
  products: Product[];
  onRecordSale: (sale: Partial<SaleTransaction>) => Promise<void> | void;
  onRefreshData?: () => Promise<void> | void;
  onClearSalesData?: () => Promise<void> | void;
}

export const SalesPage: React.FC<SalesPageProps> = ({
  sales,
  products,
  onRecordSale,
  onRefreshData,
  onClearSalesData,
}) => {
  // Modal states
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // Filter states
  const [selectedProductFilter, setSelectedProductFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Manual Sale Form state
  const todayStr = new Date().toISOString().split('T')[0];
  const [manualForm, setManualForm] = useState({
    date: todayStr,
    productId: products[0]?.id || '',
    quantitySold: '1',
    price: products[0]?.sellingPrice ? String(products[0].sellingPrice) : '20.00',
    promotion: false,
    salesChannel: 'E-Commerce Website' as SaleTransaction['salesChannel'],
    customerRegion: 'North America',
  });

  const [manualErrors, setManualErrors] = useState<{
    date?: string;
    productId?: string;
    quantitySold?: string;
    price?: string;
  }>({});

  const [isSubmittingManual, setIsSubmittingManual] = useState(false);

  // CSV Upload states
  const [csvRawText, setCsvRawText] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null);
  const [isUploadingCsv, setIsUploadingCsv] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [importSummary, setImportSummary] = useState<{
    successCount: number;
    failedRows: CSVParseResult['failedRows'];
    totalRows: number;
  } | null>(null);

  // Auto-populate price when product changes in manual form
  const handleProductSelectChange = (prodId: string) => {
    const selectedProd = products.find(p => p.id === prodId);
    setManualForm(prev => ({
      ...prev,
      productId: prodId,
      price: selectedProd?.sellingPrice ? String(selectedProd.sellingPrice) : prev.price,
    }));
    if (manualErrors.productId) setManualErrors(prev => ({ ...prev, productId: undefined }));
  };

  // Manual sale submission
  const handleManualSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: typeof manualErrors = {};

    if (!manualForm.date) errors.date = 'Date is required';
    if (!manualForm.productId) errors.productId = 'Product is required';

    const qty = Number(manualForm.quantitySold);
    if (!manualForm.quantitySold || isNaN(qty) || qty <= 0) {
      errors.quantitySold = 'Quantity sold must be > 0';
    }

    const pr = Number(manualForm.price);
    if (!manualForm.price || isNaN(pr) || pr <= 0) {
      errors.price = 'Price must be > 0';
    }

    if (Object.keys(errors).length > 0) {
      setManualErrors(errors);
      return;
    }

    setIsSubmittingManual(true);
    try {
      const selectedProd = products.find(p => p.id === manualForm.productId);

      await onRecordSale({
        date: manualForm.date,
        productId: manualForm.productId,
        productName: selectedProd?.name || 'Sale Product',
        productSku: selectedProd?.sku || 'SKU-SALE',
        quantity: qty,
        quantitySold: qty,
        unitPrice: pr,
        price: pr,
        totalRevenue: Number((qty * pr).toFixed(2)),
        promotion: manualForm.promotion,
        salesChannel: manualForm.salesChannel,
        customerRegion: manualForm.customerRegion,
        timestamp: `${manualForm.date}T12:00:00.000Z`,
      });

      setIsManualModalOpen(false);
      setManualForm({
        date: todayStr,
        productId: products[0]?.id || '',
        quantitySold: '1',
        price: products[0]?.sellingPrice ? String(products[0].sellingPrice) : '20.00',
        promotion: false,
        salesChannel: 'E-Commerce Website',
        customerRegion: 'North America',
      });
      setManualErrors({});
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      console.error('Error submitting manual sale:', err);
    } finally {
      setIsSubmittingManual(false);
    }
  };

  // CSV File Handler
  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFileName(file.name);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string || '';
      setCsvRawText(text);
      const res = parseSalesCSV(text);
      setParseResult(res);
    };
    reader.readAsText(file);
  };

  // CSV Raw Text Area Change Handler
  const handleCsvTextChange = (text: string) => {
    setCsvRawText(text);
    setImportSummary(null);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    const res = parseSalesCSV(text);
    setParseResult(res);
  };

  // CSV Bulk Upload to Firestore
  const handleConfirmCsvUpload = async () => {
    if (!parseResult || parseResult.validRecords.length === 0) return;

    setIsUploadingCsv(true);
    setUploadProgress({ current: 0, total: parseResult.validRecords.length });

    try {
      const salesPayloads = parseResult.validRecords.map((rec) => {
        const prod = products.find(p => p.id === rec.productId || p.sku === rec.productId);
        return {
          date: rec.date,
          productId: prod ? prod.id : rec.productId,
          productName: prod ? prod.name : rec.productId,
          productSku: prod ? prod.sku : rec.productId,
          quantity: rec.quantitySold,
          quantitySold: rec.quantitySold,
          unitPrice: rec.price,
          price: rec.price,
          totalRevenue: Number((rec.quantitySold * rec.price).toFixed(2)),
          promotion: rec.promotion,
          salesChannel: 'E-Commerce Website' as const,
          customerRegion: 'North America',
          timestamp: `${rec.date}T12:00:00.000Z`,
        };
      });

      const createdSales = await bulkCreateSales(salesPayloads, (processed, total) => {
        setUploadProgress({ current: processed, total });
      });

      setImportSummary({
        successCount: createdSales.length,
        failedRows: parseResult.failedRows,
        totalRows: parseResult.totalRows,
      });

      setCsvRawText('');
      setCsvFileName('');
      setParseResult(null);

      if (onRefreshData) await onRefreshData();
    } catch (err) {
      console.error('Failed to process bulk CSV sales upload:', err);
    } finally {
      setIsUploadingCsv(false);
      setUploadProgress(null);
    }
  };

  // Filter Sales logic
  const filteredSales = sales.filter((s) => {
    // Product Filter
    if (selectedProductFilter !== 'ALL') {
      const matchId = s.productId === selectedProductFilter;
      const matchName = s.productName === selectedProductFilter;
      const matchSku = s.productSku === selectedProductFilter;
      if (!matchId && !matchName && !matchSku) return false;
    }

    // Date Range Filter
    const saleDate = s.date || (s.timestamp ? s.timestamp.split('T')[0] : '');

    if (dateFrom && saleDate && saleDate < dateFrom) return false;
    if (dateTo && saleDate && saleDate > dateTo) return false;

    return true;
  });

  const handleClearConfirm = async () => {
    if (!onClearSalesData) return;
    setIsClearing(true);
    try {
      await onClearSalesData();
      setIsClearConfirmOpen(false);
      setIsCsvModalOpen(false);
    } catch (err) {
      console.error('Error clearing sales data:', err);
    } finally {
      setIsClearing(false);
    }
  };

  // Calculate overall KPIs
  const totalRevenue = sales.reduce((acc, s) => acc + (s.totalRevenue || ((s.quantity || s.quantitySold || 1) * (s.unitPrice || s.price || 0))), 0);
  const totalUnitsSold = sales.reduce((acc, s) => acc + (s.quantitySold ?? s.quantity ?? 1), 0);
  const avgOrderValue = sales.length > 0 ? totalRevenue / sales.length : 0;
  const promoSalesCount = sales.filter(s => s.promotion).length;

  return (
    <div className="space-y-6">
      {/* Empty State Banner when no sales exist */}
      {sales.length === 0 && (
        <div id="sales-page-empty-banner" className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-700 rounded-lg shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                No sales data available. Import a CSV to begin.
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Import sales history CSV file to start generating predictive demand models and catalog metrics.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setCsvRawText('');
              setCsvFileName('');
              setParseResult(null);
              setImportSummary(null);
              setIsCsvModalOpen(true);
            }}
            className="bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 shrink-0 shadow-2xs transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Import CSV</span>
          </button>
        </div>
      )}

      {/* Top Header Controls / Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
        <div>
          <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-teal-600" /> Sales Intelligence & Records
          </h2>
          <p className="text-xs text-slate-500">
            Log real-time transactions or upload batch CSV feeds directly to Firestore
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setManualErrors({});
              setIsManualModalOpen(true);
            }}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Plus className="w-4 h-4 text-teal-400" /> Manual Sales Entry
          </button>

          <button
            onClick={() => {
              setCsvRawText('');
              setCsvFileName('');
              setParseResult(null);
              setImportSummary(null);
              setIsCsvModalOpen(true);
            }}
            className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Upload className="w-4 h-4" /> CSV Upload
          </button>

          <button
            onClick={() => setIsClearConfirmOpen(true)}
            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Trash2 className="w-4 h-4 text-rose-600" /> Clear Existing Sales Data
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Sales Revenue</span>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
          <span className="text-xs text-teal-600 font-semibold mt-1 inline-flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> Live Firestore sync
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Units Sold</span>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{totalUnitsSold.toLocaleString()} units</h3>
          <span className="text-xs text-slate-500 mt-1 block">Across all recorded items</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Average Order Value</span>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">${avgOrderValue.toFixed(2)}</h3>
          <span className="text-xs text-slate-500 mt-1 block">Per transaction</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Promotional Orders</span>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{promoSalesCount} orders</h3>
          <span className="text-xs text-purple-600 font-medium mt-1 block">
            {sales.length > 0 ? ((promoSalesCount / sales.length) * 100).toFixed(1) : '0'}% of total sales
          </span>
        </div>
      </div>

      {/* Sales Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SalesTrendChart sales={filteredSales} />
        </div>
        <div>
          <SalesChannelChart sales={filteredSales} />
        </div>
      </div>

      {/* Filter Bar & History Table Section */}
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <h3 className="font-bold text-slate-900 text-sm">Filter Sales History</h3>
            <span className="text-xs text-slate-400 font-mono">({filteredSales.length} records)</span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Product Filter */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">Product:</span>
              <select
                value={selectedProductFilter}
                onChange={(e) => setSelectedProductFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/30 font-medium"
              >
                <option value="ALL">All Products</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            {/* Date Range Filters */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            {(selectedProductFilter !== 'ALL' || dateFrom || dateTo) && (
              <button
                onClick={() => {
                  setSelectedProductFilter('ALL');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 px-2 py-1 rounded bg-rose-50 border border-rose-200"
              >
                <X className="w-3 h-3" /> Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Transaction History Table */}
        <SalesTable sales={filteredSales} />
      </div>

      {/* ========================================================= */}
      {/* 1. MANUAL SALES ENTRY MODAL                                */}
      {/* ========================================================= */}
      {isManualModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-teal-600" /> Manual Sales Entry
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Record individual sales transaction to Firestore</p>
              </div>
              <button onClick={() => setIsManualModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualSaleSubmit} className="space-y-4 text-xs">
              {/* Transaction Date */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Date *</label>
                <input
                  type="date"
                  value={manualForm.date}
                  onChange={(e) => {
                    setManualForm({ ...manualForm, date: e.target.value });
                    if (manualErrors.date) setManualErrors({ ...manualErrors, date: undefined });
                  }}
                  className={`w-full bg-slate-50 border ${manualErrors.date ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2.5 text-slate-900 font-medium`}
                />
                {manualErrors.date && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold">{manualErrors.date}</p>
                )}
              </div>

              {/* Product Select */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Product *</label>
                <select
                  value={manualForm.productId}
                  onChange={(e) => handleProductSelectChange(e.target.value)}
                  className={`w-full bg-slate-50 border ${manualErrors.productId ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2.5 text-slate-800 font-medium`}
                >
                  <option value="">-- Select Product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) - ${p.sellingPrice} [{p.currentStock} in stock]
                    </option>
                  ))}
                </select>
                {manualErrors.productId && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold">{manualErrors.productId}</p>
                )}
              </div>

              {/* Quantity Sold & Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Quantity Sold *</label>
                  <input
                    type="number"
                    min="1"
                    value={manualForm.quantitySold}
                    onChange={(e) => {
                      setManualForm({ ...manualForm, quantitySold: e.target.value });
                      if (manualErrors.quantitySold) setManualErrors({ ...manualErrors, quantitySold: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${manualErrors.quantitySold ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {manualErrors.quantitySold && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{manualErrors.quantitySold}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={manualForm.price}
                    onChange={(e) => {
                      setManualForm({ ...manualForm, price: e.target.value });
                      if (manualErrors.price) setManualErrors({ ...manualErrors, price: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${manualErrors.price ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {manualErrors.price && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{manualErrors.price}</p>
                  )}
                </div>
              </div>

              {/* Promotion Checkbox */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block">Promotional Sale?</span>
                  <span className="text-[11px] text-slate-500">Tag transaction as discount / campaign item</span>
                </div>
                <input
                  type="checkbox"
                  checked={manualForm.promotion}
                  onChange={(e) => setManualForm({ ...manualForm, promotion: e.target.checked })}
                  className="w-4 h-4 text-teal-600 rounded focus:ring-teal-500 accent-teal-600"
                />
              </div>

              {/* Sales Channel & Customer Region */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Sales Channel</label>
                  <select
                    value={manualForm.salesChannel}
                    onChange={(e) => setManualForm({ ...manualForm, salesChannel: e.target.value as any })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-slate-800"
                  >
                    <option value="E-Commerce Website">E-Commerce Website</option>
                    <option value="Retail Store">Retail Store</option>
                    <option value="Wholesale Distributor">Wholesale Distributor</option>
                    <option value="B2B Marketplace">B2B Marketplace</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Region</label>
                  <select
                    value={manualForm.customerRegion}
                    onChange={(e) => setManualForm({ ...manualForm, customerRegion: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-slate-800"
                  >
                    <option value="North America">North America</option>
                    <option value="West Coast">West Coast</option>
                    <option value="East Coast">East Coast</option>
                    <option value="European Union">European Union</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingManual}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-2xs"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-400" />
                  {isSubmittingManual ? 'Saving Sale...' : 'Save Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. CSV UPLOAD MODAL                                        */}
      {/* ========================================================= */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Upload className="w-5 h-5 text-teal-600" /> Bulk CSV Sales Import
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Upload sales transaction records in standard CSV format</p>
              </div>
              <button 
                onClick={() => setIsCsvModalOpen(false)} 
                disabled={isUploadingCsv}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* CSV Specification Notice */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5 mb-4">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-teal-600" /> Required CSV Header Format:
              </span>
              <code className="block bg-slate-900 text-teal-300 font-mono text-[11px] p-2 rounded-lg overflow-x-auto">
                date,productId,quantitySold,price,promotion
              </code>
              <div className="text-slate-600 text-[11px] space-y-0.5 pt-1">
                <p><span className="font-semibold">Example line:</span> <code className="font-mono text-slate-800">2026-01-03,product1,32,40,1</code></p>
                <p><span className="font-semibold">Promotion values:</span> <code className="font-mono">1</code> or <code className="font-mono">true</code> (Yes), <code className="font-mono">0</code> or <code className="font-mono">false</code> (No)</p>
              </div>
            </div>

            {/* Clear Existing Sales Data Option Box */}
            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="text-xs text-rose-900">
                <span className="font-bold flex items-center gap-1.5 text-rose-800">
                  <AlertTriangle className="w-4 h-4 text-rose-600" /> Clear Existing Sales Records
                </span>
                <p className="text-[11px] text-rose-700 mt-0.5">
                  Wipe previously imported sales data before uploading a new CSV dataset.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(true)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Existing Sales Data
              </button>
            </div>

            {/* Import Summary if finished */}
            {importSummary && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs space-y-2 mb-4 animate-in fade-in">
                <div className="flex items-center gap-2 text-emerald-800 font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" /> CSV Import Completed!
                </div>
                <p className="text-emerald-700">
                  Successfully saved <span className="font-bold text-emerald-900">{importSummary.successCount}</span> valid records to Firestore out of {importSummary.totalRows} total rows.
                </p>
              </div>
            )}

            {/* CSV File Input */}
            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">Select CSV File</label>
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvFileChange}
                  disabled={isUploadingCsv}
                  className="w-full text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-900 file:text-white hover:file:bg-slate-800 file:cursor-pointer border border-slate-200 rounded-lg p-1 bg-slate-50"
                />
              </div>

              {/* Paste CSV Text Alternative */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Or Paste CSV Content</label>
                <textarea
                  rows={4}
                  placeholder={`date,productId,quantitySold,price,promotion\n2026-01-01,product1,20,40,0\n2026-01-02,product1,25,40,0\n2026-01-03,product1,32,40,1`}
                  value={csvRawText}
                  onChange={(e) => handleCsvTextChange(e.target.value)}
                  disabled={isUploadingCsv}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>

              {/* Live Parsing Validation Feedback */}
              {parseResult && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                    <span className="font-bold text-slate-800">Validation Breakdown:</span>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                        ✓ {parseResult.validRecords.length} Valid Records
                      </span>
                      {parseResult.failedRows.length > 0 && (
                        <span className="text-rose-700 font-bold bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
                          ⚠ {parseResult.failedRows.length} Failed Rows
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Failed Rows Table / List */}
                  {parseResult.failedRows.length > 0 && (
                    <div className="border border-rose-200 bg-rose-50/50 rounded-xl p-3 space-y-2">
                      <h4 className="font-bold text-rose-900 text-xs flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        Failed Rows ({parseResult.failedRows.length}) - These rows will be skipped
                      </h4>
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {parseResult.failedRows.map((fail, idx) => (
                          <div key={idx} className="bg-white border border-rose-200 rounded-lg p-2 text-[11px]">
                            <div className="flex items-center justify-between text-rose-800 font-semibold mb-0.5">
                              <span>Row {fail.rowNumber}</span>
                              <span className="font-mono text-[10px] text-slate-400 max-w-[200px] truncate">{fail.rawRow}</span>
                            </div>
                            <p className="text-rose-700 text-[11px]">{fail.reason}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Upload Progress Bar */}
              {uploadProgress && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>Uploading Records to Firestore...</span>
                    <span>{uploadProgress.current} / {uploadProgress.total}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-teal-600 h-full transition-all duration-200"
                      style={{ width: `${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Modal Action Footer */}
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  disabled={isUploadingCsv}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCsvUpload}
                  disabled={isUploadingCsv || !parseResult || parseResult.validRecords.length === 0}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-2xs"
                >
                  <Upload className="w-4 h-4 text-teal-400" />
                  {isUploadingCsv
                    ? 'Importing to Firestore...'
                    : `Import ${parseResult?.validRecords.length || 0} Valid Records`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. CLEAR SALES DATA CONFIRMATION DIALOG                    */}
      {/* ========================================================= */}
      {isClearConfirmOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" /> Clear Existing Sales Data
              </h3>
              <button
                type="button"
                onClick={() => !isClearing && setIsClearConfirmOpen(false)}
                disabled={isClearing}
                className="text-slate-400 hover:text-slate-700 p-1 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-700 space-y-2">
              <p className="font-semibold text-slate-900 text-sm leading-snug">
                This will permanently remove all imported sales records.
                <br />
                Are you sure you want to continue?
              </p>
              <p className="text-slate-500 text-[11px]">
                This will clear imported sales records, derived products, and cached analytics. Firebase settings and the ML forecast model will remain intact.
              </p>
            </div>

            {/* Confirmation Buttons */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(false)}
                disabled={isClearing}
                className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold text-xs disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearConfirm}
                disabled={isClearing}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
              >
                {isClearing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Clearing Data...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Clear Data</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
