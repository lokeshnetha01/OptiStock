import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  LayoutGrid, 
  List, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  X,
  Package,
  Edit3,
  ShoppingCart,
  Save,
  Trash2,
  DollarSign,
  Tag,
  Boxes,
  Truck,
  AlertTriangle
} from 'lucide-react';
import { Product, ProductCategory, StockStatus } from '../types';
import { ProductTable } from '../components/Tables';
import { ProductCard } from '../components/ProductCard';

interface ProductsPageProps {
  products: Product[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onAddProduct: (prod: Partial<Product>) => Promise<void> | void;
  onUpdateProduct: (id: string, updates: Partial<Product>) => Promise<void> | void;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onQuickReorder: (product: Product) => void;
}

interface FormErrors {
  name?: string;
  category?: string;
  sellingPrice?: string;
  currentStock?: string;
  reorderPoint?: string;
  supplier?: string;
}

const DEFAULT_CATEGORIES: ProductCategory[] = [
  'Electronics & Gadgets',
  'Apparel & Footwear',
  'Home & Kitchen',
  'Organic Food & Beverage',
  'Health & Personal Care',
  'Industrial & Warehousing',
];

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  searchQuery,
  onSearchChange,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onQuickReorder,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [selectedProductDetail, setSelectedProductDetail] = useState<Product | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states for Add Product
  const [addForm, setAddForm] = useState<{
    name: string;
    category: string;
    sellingPrice: string;
    currentStock: string;
    reorderPoint: string;
    supplier: string;
    sku: string;
    unitCost: string;
  }>({
    name: '',
    category: 'Electronics & Gadgets',
    sellingPrice: '',
    currentStock: '',
    reorderPoint: '',
    supplier: '',
    sku: '',
    unitCost: '',
  });

  const [addErrors, setAddErrors] = useState<FormErrors>({});

  // Form states for Edit Product
  const [editForm, setEditForm] = useState<{
    name: string;
    category: string;
    sellingPrice: string;
    currentStock: string;
    reorderPoint: string;
    supplier: string;
    sku: string;
    unitCost: string;
  }>({
    name: '',
    category: 'Electronics & Gadgets',
    sellingPrice: '',
    currentStock: '',
    reorderPoint: '',
    supplier: '',
    sku: '',
    unitCost: '',
  });

  const [editErrors, setEditErrors] = useState<FormErrors>({});

  // Combine categories dynamically from existing products + defaults
  const categories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...products.map((p) => p.category)])
  );

  // Filter products by Search, Category, and Status
  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = 
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.supplier.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);

    const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;
    const matchesStatus = selectedStatus === 'ALL' || p.status === selectedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Form Validation
  const validateForm = (form: typeof addForm): FormErrors => {
    const errors: FormErrors = {};

    if (!form.name || !form.name.trim()) {
      errors.name = 'Product name is required';
    }

    if (!form.category || !form.category.trim()) {
      errors.category = 'Category is required';
    }

    const priceNum = Number(form.sellingPrice);
    if (form.sellingPrice === '' || form.sellingPrice === undefined || isNaN(priceNum) || priceNum <= 0) {
      errors.sellingPrice = 'Price must be greater than 0';
    }

    const stockNum = Number(form.currentStock);
    if (form.currentStock === '' || form.currentStock === undefined || isNaN(stockNum) || stockNum < 0) {
      errors.currentStock = 'Current stock must be 0 or higher';
    }

    const reorderNum = Number(form.reorderPoint);
    if (form.reorderPoint === '' || form.reorderPoint === undefined || isNaN(reorderNum) || reorderNum < 0) {
      errors.reorderPoint = 'Reorder level must be 0 or higher';
    }

    if (!form.supplier || !form.supplier.trim()) {
      errors.supplier = 'Supplier name is required';
    }

    return errors;
  };

  // Open Edit Modal with existing product data
  const handleStartEdit = (product: Product) => {
    setEditingProduct(product);
    setEditForm({
      name: product.name || '',
      category: product.category || 'Electronics & Gadgets',
      sellingPrice: product.sellingPrice ? String(product.sellingPrice) : '0',
      currentStock: product.currentStock !== undefined ? String(product.currentStock) : '0',
      reorderPoint: product.reorderPoint !== undefined ? String(product.reorderPoint) : '10',
      supplier: product.supplier || '',
      sku: product.sku || '',
      unitCost: product.unitCost ? String(product.unitCost) : '',
    });
    setEditErrors({});
  };

  // Submit Add Product Form
  const handleSaveNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm(addForm);
    if (Object.keys(errors).length > 0) {
      setAddErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const priceVal = Number(addForm.sellingPrice);
      const unitCostVal = addForm.unitCost ? Number(addForm.unitCost) : Number((priceVal * 0.6).toFixed(2));
      const stockVal = Number(addForm.currentStock);
      const reorderVal = Number(addForm.reorderPoint);

      await onAddProduct({
        name: addForm.name.trim(),
        category: addForm.category as ProductCategory,
        sellingPrice: priceVal,
        price: priceVal,
        currentStock: stockVal,
        reorderPoint: reorderVal,
        reorderLevel: reorderVal,
        supplier: addForm.supplier.trim(),
        sku: addForm.sku.trim() || `SKU-${Math.floor(100000 + Math.random() * 900000)}`,
        unitCost: unitCostVal,
        optimalStock: Math.max(stockVal * 2, reorderVal * 3, 50),
        leadTimeDays: 7,
        salesVelocityPerDay: 1.5,
      });

      setIsAddModalOpen(false);
      setAddForm({
        name: '',
        category: 'Electronics & Gadgets',
        sellingPrice: '',
        currentStock: '',
        reorderPoint: '',
        supplier: '',
        sku: '',
        unitCost: '',
      });
      setAddErrors({});
    } catch (err) {
      console.error('Failed to add product to Firestore:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Edit Product Form
  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const errors = validateForm(editForm);
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const priceVal = Number(editForm.sellingPrice);
      const unitCostVal = editForm.unitCost ? Number(editForm.unitCost) : Number((priceVal * 0.6).toFixed(2));
      const stockVal = Number(editForm.currentStock);
      const reorderVal = Number(editForm.reorderPoint);

      await onUpdateProduct(editingProduct.id, {
        name: editForm.name.trim(),
        category: editForm.category as ProductCategory,
        sellingPrice: priceVal,
        price: priceVal,
        currentStock: stockVal,
        reorderPoint: reorderVal,
        reorderLevel: reorderVal,
        supplier: editForm.supplier.trim(),
        sku: editForm.sku.trim() || editingProduct.sku,
        unitCost: unitCostVal,
      });

      setEditingProduct(null);
      setEditErrors({});
    } catch (err) {
      console.error('Failed to update product in Firestore:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm Delete Handler
  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setIsSubmitting(true);
    try {
      await onDeleteProduct(deletingProduct.id);
      setDeletingProduct(null);
    } catch (err) {
      console.error('Failed to delete product from Firestore:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search products by name, SKU, or supplier..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filters & Controls */}
          <div className="flex items-center gap-3 flex-wrap justify-between lg:justify-end">
            {/* Category Select */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-500/30 font-medium"
              >
                <option value="ALL">All Categories ({products.length})</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="bg-slate-100 p-1 rounded-lg flex items-center gap-1 border border-slate-200">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            {/* Add Product Trigger Button */}
            <button
              onClick={() => {
                setAddErrors({});
                setIsAddModalOpen(true);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <Plus className="w-4 h-4 text-teal-400" /> Add Product
            </button>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pt-2 border-t border-slate-100">
          <span className="text-[11px] font-semibold text-slate-400 mr-2 uppercase tracking-wider">Status:</span>
          {['ALL', 'In Stock', 'Low Stock', 'Out of Stock', 'Overstocked'].map((status) => {
            const count = status === 'ALL' ? products.length : products.filter(p => p.status === status).length;
            return (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`text-xs px-3 py-1 rounded-md font-semibold transition-all whitespace-nowrap ${
                  selectedStatus === status
                    ? 'bg-slate-900 text-white shadow-2xs font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {status} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area: Product Table or Product Grid */}
      {viewMode === 'table' ? (
        <ProductTable
          products={filteredProducts}
          onEditStock={(p) => handleStartEdit(p)}
          onEditProduct={(p) => handleStartEdit(p)}
          onQuickReorder={onQuickReorder}
          onDeleteProduct={(id) => {
            const prod = products.find((p) => p.id === id);
            if (prod) setDeletingProduct(prod);
          }}
          onSelectProduct={(p) => setSelectedProductDetail(p)}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onEditStock={(prod) => handleStartEdit(prod)}
              onEditProduct={(prod) => handleStartEdit(prod)}
              onDeleteProduct={(id) => {
                const prod = products.find((item) => item.id === id);
                if (prod) setDeletingProduct(prod);
              }}
              onQuickReorder={onQuickReorder}
              onSelectProduct={(prod) => setSelectedProductDetail(prod)}
            />
          ))}
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. ADD PRODUCT MODAL                                       */}
      {/* ========================================================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Package className="w-5 h-5 text-teal-600" /> Add New Inventory Product
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Enter product specifications to store directly in Firestore</p>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)} 
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewProduct} className="space-y-4 text-xs">
              {/* Product Name */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Product Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Ergonomic Office Chair"
                  value={addForm.name}
                  onChange={(e) => {
                    setAddForm({ ...addForm, name: e.target.value });
                    if (addErrors.name) setAddErrors({ ...addErrors, name: undefined });
                  }}
                  className={`w-full bg-slate-50 border ${addErrors.name ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-slate-200'} rounded-lg p-2.5 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/30`}
                />
                {addErrors.name && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> {addErrors.name}
                  </p>
                )}
              </div>

              {/* Category & SKU */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Category *</label>
                  <select
                    value={addForm.category}
                    onChange={(e) => {
                      setAddForm({ ...addForm, category: e.target.value });
                      if (addErrors.category) setAddErrors({ ...addErrors, category: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${addErrors.category ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-800 font-medium`}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {addErrors.category && (
                    <p className="text-rose-600 text-[11px] mt-1 font-semibold">{addErrors.category}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">SKU Code (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. CHR-ERG-881"
                    value={addForm.sku}
                    onChange={(e) => setAddForm({ ...addForm, sku: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-slate-900 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Price & Current Stock & Reorder Level */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="29.99"
                    value={addForm.sellingPrice}
                    onChange={(e) => {
                      setAddForm({ ...addForm, sellingPrice: e.target.value });
                      if (addErrors.sellingPrice) setAddErrors({ ...addErrors, sellingPrice: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${addErrors.sellingPrice ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {addErrors.sellingPrice && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{addErrors.sellingPrice}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Current Stock *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="50"
                    value={addForm.currentStock}
                    onChange={(e) => {
                      setAddForm({ ...addForm, currentStock: e.target.value });
                      if (addErrors.currentStock) setAddErrors({ ...addErrors, currentStock: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${addErrors.currentStock ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {addErrors.currentStock && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{addErrors.currentStock}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Reorder Level *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="15"
                    value={addForm.reorderPoint}
                    onChange={(e) => {
                      setAddForm({ ...addForm, reorderPoint: e.target.value });
                      if (addErrors.reorderPoint) setAddErrors({ ...addErrors, reorderPoint: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${addErrors.reorderPoint ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {addErrors.reorderPoint && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{addErrors.reorderPoint}</p>
                  )}
                </div>
              </div>

              {/* Supplier */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Supplier *</label>
                <input
                  type="text"
                  placeholder="e.g. Apex Global Logistics"
                  value={addForm.supplier}
                  onChange={(e) => {
                    setAddForm({ ...addForm, supplier: e.target.value });
                    if (addErrors.supplier) setAddErrors({ ...addErrors, supplier: undefined });
                  }}
                  className={`w-full bg-slate-50 border ${addErrors.supplier ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2.5 text-slate-900 font-medium`}
                />
                {addErrors.supplier && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold">{addErrors.supplier}</p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-4 h-4 text-teal-400" />
                  {isSubmitting ? 'Saving to Firestore...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. EDIT PRODUCT MODAL                                      */}
      {/* ========================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-teal-600" /> Edit Product: {editingProduct.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Update details and save changes directly to Firestore</p>
              </div>
              <button 
                onClick={() => setEditingProduct(null)} 
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditProduct} className="space-y-4 text-xs">
              {/* Product Name */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Product Name *</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => {
                    setEditForm({ ...editForm, name: e.target.value });
                    if (editErrors.name) setEditErrors({ ...editErrors, name: undefined });
                  }}
                  className={`w-full bg-slate-50 border ${editErrors.name ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-slate-200'} rounded-lg p-2.5 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/30`}
                />
                {editErrors.name && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> {editErrors.name}
                  </p>
                )}
              </div>

              {/* Category & SKU */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Category *</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => {
                      setEditForm({ ...editForm, category: e.target.value });
                      if (editErrors.category) setEditErrors({ ...editErrors, category: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${editErrors.category ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-800 font-medium`}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {editErrors.category && (
                    <p className="text-rose-600 text-[11px] mt-1 font-semibold">{editErrors.category}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">SKU Code</label>
                  <input
                    type="text"
                    value={editForm.sku}
                    onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-slate-900 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Price & Current Stock & Reorder Level */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editForm.sellingPrice}
                    onChange={(e) => {
                      setEditForm({ ...editForm, sellingPrice: e.target.value });
                      if (editErrors.sellingPrice) setEditErrors({ ...editErrors, sellingPrice: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${editErrors.sellingPrice ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {editErrors.sellingPrice && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{editErrors.sellingPrice}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Current Stock *</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.currentStock}
                    onChange={(e) => {
                      setEditForm({ ...editForm, currentStock: e.target.value });
                      if (editErrors.currentStock) setEditErrors({ ...editErrors, currentStock: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${editErrors.currentStock ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {editErrors.currentStock && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{editErrors.currentStock}</p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Reorder Level *</label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.reorderPoint}
                    onChange={(e) => {
                      setEditForm({ ...editForm, reorderPoint: e.target.value });
                      if (editErrors.reorderPoint) setEditErrors({ ...editErrors, reorderPoint: undefined });
                    }}
                    className={`w-full bg-slate-50 border ${editErrors.reorderPoint ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2 text-slate-900 font-bold`}
                  />
                  {editErrors.reorderPoint && (
                    <p className="text-rose-600 text-[10px] mt-1 font-semibold">{editErrors.reorderPoint}</p>
                  )}
                </div>
              </div>

              {/* Supplier */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Supplier *</label>
                <input
                  type="text"
                  value={editForm.supplier}
                  onChange={(e) => {
                    setEditForm({ ...editForm, supplier: e.target.value });
                    if (editErrors.supplier) setEditErrors({ ...editErrors, supplier: undefined });
                  }}
                  className={`w-full bg-slate-50 border ${editErrors.supplier ? 'border-rose-500' : 'border-slate-200'} rounded-lg p-2.5 text-slate-900 font-medium`}
                />
                {editErrors.supplier && (
                  <p className="text-rose-600 text-[11px] mt-1 font-semibold">{editErrors.supplier}</p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-2xs"
                >
                  <Save className="w-4 h-4 text-teal-400" />
                  {isSubmitting ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. DELETE CONFIRMATION MODAL                              */}
      {/* ========================================================= */}
      {deletingProduct && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Delete Product?</h3>
                <p className="text-xs text-slate-500">This action requires confirmation</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs mb-5">
              <p className="text-slate-700 font-medium mb-1">
                Are you sure you want to delete <span className="font-bold text-slate-900">"{deletingProduct.name}"</span>?
              </p>
              <p className="text-slate-500 text-[11px]">
                SKU: <span className="font-mono">{deletingProduct.sku}</span> | Supplier: {deletingProduct.supplier}
              </p>
              <p className="text-rose-600 text-[11px] mt-2 font-semibold">
                ⚠️ This item will be permanently removed from the Firestore database.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isSubmitting ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Slide-out / Modal preview if selected */}
      {selectedProductDetail && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                  {selectedProductDetail.category}
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">{selectedProductDetail.name}</h3>
                <p className="text-xs font-mono text-slate-400">SKU: {selectedProductDetail.sku}</p>
              </div>
              <button onClick={() => setSelectedProductDetail(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-400 text-[10px] block font-semibold">PRICE</span>
                  <span className="text-base font-extrabold text-teal-700">${selectedProductDetail.sellingPrice}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block font-semibold">UNIT COST</span>
                  <span className="text-base font-bold text-slate-800">${selectedProductDetail.unitCost}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block font-semibold">CURRENT STOCK</span>
                  <span className="text-sm font-bold text-slate-900">{selectedProductDetail.currentStock} units</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block font-semibold">REORDER LEVEL</span>
                  <span className="text-sm font-bold text-amber-700">{selectedProductDetail.reorderPoint} units</span>
                </div>
              </div>

              <div className="p-3 border border-slate-100 rounded-xl space-y-1 text-slate-600">
                <p><span className="font-semibold text-slate-800">Supplier:</span> {selectedProductDetail.supplier}</p>
                <p><span className="font-semibold text-slate-800">Lead Time:</span> {selectedProductDetail.leadTimeDays} days</p>
                <p><span className="font-semibold text-slate-800">Sales Velocity:</span> {selectedProductDetail.salesVelocityPerDay} units/day</p>
                <p><span className="font-semibold text-slate-800">Status:</span> {selectedProductDetail.status}</p>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => {
                  const p = selectedProductDetail;
                  setSelectedProductDetail(null);
                  handleStartEdit(p);
                }}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg font-bold text-xs flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-teal-400" /> Edit Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
