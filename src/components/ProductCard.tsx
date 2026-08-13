import React from 'react';
import { 
  Package, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Edit3, 
  ShoppingCart, 
  Truck,
  ArrowRight
} from 'lucide-react';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onEditStock: (product: Product) => void;
  onEditProduct?: (product: Product) => void;
  onDeleteProduct?: (id: string) => void;
  onQuickReorder: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onEditStock,
  onEditProduct,
  onDeleteProduct,
  onQuickReorder,
  onSelectProduct,
}) => {
  const stockPercentage = Math.min(100, Math.round((product.currentStock / product.optimalStock) * 100));

  const getStatusBadge = (status: Product['status']) => {
    switch (status) {
      case 'In Stock':
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> In Stock</span>;
      case 'Low Stock':
        return <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Low Stock</span>;
      case 'Out of Stock':
        return <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Out of Stock</span>;
      case 'Overstocked':
        return <span className="bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"><Clock className="w-3 h-3" /> Overstocked</span>;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
      <div>
        {/* Header: Category & Status */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded">
            {product.category}
          </span>
          {getStatusBadge(product.status)}
        </div>

        {/* Product Title & SKU */}
        <h3 
          onClick={() => onSelectProduct(product)}
          className="font-bold text-slate-900 text-sm hover:text-teal-600 transition-colors cursor-pointer line-clamp-1"
        >
          {product.name}
        </h3>
        <p className="text-xs text-slate-400 font-mono mt-0.5">SKU: {product.sku}</p>

        {/* Stock Level Progress Bar */}
        <div className="mt-3 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-500 font-medium">Current Stock</span>
            <span className="font-bold text-slate-900">
              {product.currentStock} <span className="text-slate-400 text-[10px] font-normal">/ {product.optimalStock} opt</span>
            </span>
          </div>

          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                product.status === 'Out of Stock'
                  ? 'bg-rose-500'
                  : product.status === 'Low Stock'
                  ? 'bg-amber-500'
                  : product.status === 'Overstocked'
                  ? 'bg-cyan-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(4, stockPercentage)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
            <span>Reorder at: {product.reorderPoint} units</span>
            <span>Lead: {product.leadTimeDays}d</span>
          </div>
        </div>

        {/* Pricing & Supplier Details */}
        <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
          <div className="bg-slate-50/80 p-2 rounded border border-slate-100">
            <span className="text-[10px] text-slate-400 block">Unit Cost / Sale</span>
            <span className="font-bold text-slate-800">${product.unitCost} / ${product.sellingPrice}</span>
          </div>
          <div className="bg-slate-50/80 p-2 rounded border border-slate-100">
            <span className="text-[10px] text-slate-400 block">Sales Velocity</span>
            <span className="font-bold text-slate-800 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-teal-600" />
              {product.salesVelocityPerDay}/day
            </span>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 mt-2 truncate flex items-center gap-1">
          <Truck className="w-3 h-3 text-slate-400" /> Supplier: <span className="font-medium text-slate-700">{product.supplier}</span>
        </p>
      </div>

      {/* Action Footer Buttons */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5">
        <button
          onClick={() => onEditProduct ? onEditProduct(product) : onEditStock(product)}
          className="flex-1 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition-colors"
          title="Edit Product"
        >
          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
          Edit
        </button>

        <button
          onClick={() => onQuickReorder(product)}
          className="flex-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 shadow-2xs transition-colors"
          title="Reorder Stock"
        >
          <ShoppingCart className="w-3.5 h-3.5 text-teal-400" />
          Reorder
        </button>

        {onDeleteProduct && (
          <button
            onClick={() => onDeleteProduct(product.id)}
            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors"
            title="Delete Product"
          >
            <Edit3 className="hidden" />
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};
