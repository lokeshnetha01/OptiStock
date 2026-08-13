import React, { useState } from 'react';
import { 
  ArrowUpDown, 
  Edit3, 
  Trash2, 
  ShoppingCart, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  MoreHorizontal,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Product, SaleTransaction } from '../types';

interface ProductTableProps {
  products: Product[];
  onEditStock: (product: Product) => void;
  onEditProduct?: (product: Product) => void;
  onQuickReorder: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onSelectProduct: (product: Product) => void;
}

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  onEditStock,
  onEditProduct,
  onQuickReorder,
  onDeleteProduct,
  onSelectProduct,
}) => {
  const [sortField, setSortField] = useState<keyof Product>('currentStock');
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (field: keyof Product) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const sortedProducts = [...products].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];

    if (typeof valA === 'string') valA = (valA as string).toLowerCase();
    if (typeof valB === 'string') valB = (valB as string).toLowerCase();

    if (valA! < valB!) return sortAsc ? -1 : 1;
    if (valA! > valB!) return sortAsc ? 1 : -1;
    return 0;
  });

  const getStatusBadge = (status: Product['status']) => {
    switch (status) {
      case 'In Stock':
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> In Stock</span>;
      case 'Low Stock':
        return <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Low Stock</span>;
      case 'Out of Stock':
        return <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Out of Stock</span>;
      case 'Overstocked':
        return <span className="bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Overstocked</span>;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold text-[10px] tracking-wider">
            <tr>
              <th className="py-3 px-4">Product / SKU</th>
              <th className="py-3 px-4">Category</th>
              <th 
                className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors"
                onClick={() => handleSort('currentStock')}
              >
                <div className="flex items-center gap-1">
                  Current Stock <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-4">Reorder Pt / Optimal</th>
              <th 
                className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors"
                onClick={() => handleSort('unitCost')}
              >
                <div className="flex items-center gap-1">
                  Unit Cost / Price <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-4">Supplier & Lead Time</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedProducts.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                  No products matched the current search or filters.
                </td>
              </tr>
            ) : (
              sortedProducts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/80 transition-colors group">
                  <td className="py-3 px-4 font-medium text-slate-900">
                    <button
                      onClick={() => onSelectProduct(p)}
                      className="hover:text-teal-600 text-left font-bold block transition-colors"
                    >
                      {p.name}
                    </button>
                    <span className="text-[10px] font-mono text-slate-400 block">{p.sku}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{p.category}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {p.currentStock} units
                    <span className="text-[10px] text-slate-400 block font-normal">
                      {p.salesVelocityPerDay} sold/day
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    <span className="font-semibold text-slate-800">{p.reorderPoint}</span> / {p.optimalStock}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    ${p.unitCost} / <span className="text-teal-700 font-bold">${p.sellingPrice}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    <span className="font-medium text-slate-800 block truncate max-w-[140px]">{p.supplier}</span>
                    <span className="text-[10px] text-slate-400 block">{p.leadTimeDays} days lead</span>
                  </td>
                  <td className="py-3 px-4">{getStatusBadge(p.status)}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => onEditProduct ? onEditProduct(p) : onEditStock(p)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        title="Edit Product Details"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onQuickReorder(p)}
                        className="p-1.5 text-teal-600 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                        title="Reorder Item"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProduct(p.id)}
                        className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                        title="Delete Product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface SalesTableProps {
  sales: SaleTransaction[];
}

export const SalesTable: React.FC<SalesTableProps> = ({ sales }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold text-[10px] tracking-wider">
            <tr>
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Product</th>
              <th className="py-3 px-4 text-center">Quantity Sold</th>
              <th className="py-3 px-4 text-right">Price</th>
              <th className="py-3 px-4 text-right">Total Revenue</th>
              <th className="py-3 px-4 text-center">Promotion</th>
              <th className="py-3 px-4">Txn ID / Channel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sales.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                  No sales transactions matched your filter criteria.
                </td>
              </tr>
            ) : (
              sales.map((sale) => {
                const dateDisplay = sale.date || (sale.timestamp ? sale.timestamp.split('T')[0] : 'N/A');
                const qtySold = sale.quantitySold ?? sale.quantity ?? 1;
                const unitPrice = sale.price ?? sale.unitPrice ?? 0;
                const totalRev = sale.totalRevenue ?? (qtySold * unitPrice);

                return (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {dateDisplay}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900 block">{sale.productName}</span>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                        <span>{sale.productSku}</span>
                        {sale.productId && sale.productId !== sale.productSku && (
                          <span>({sale.productId})</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-900">
                      {qtySold}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 font-semibold">
                      ${unitPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-teal-700">
                      ${totalRev.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {sale.promotion ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 border border-purple-200">
                          Yes (Promo)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                          No
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[11px] font-semibold text-slate-800 block">{sale.transactionId}</span>
                      <span className="text-[10px] text-slate-500">{sale.salesChannel}</span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
