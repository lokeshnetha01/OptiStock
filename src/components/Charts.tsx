import React from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line
} from 'recharts';
import { Product, DemandForecast, SaleTransaction } from '../types';

interface DemandTrendChartProps {
  data: DemandForecast[];
}

export const DemandTrendChart: React.FC<DemandTrendChartProps> = ({ data }) => {
  // Aggregate monthly trends across top product forecasts
  const primaryForecast = data[0] || { monthlyTrend: [] };
  const chartData = primaryForecast.monthlyTrend;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Demand vs Forecast Trend</h3>
          <p className="text-xs text-slate-500">Historical demand with upper/lower AI confidence bounds</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1 text-slate-600 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500 inline-block" /> Actual
          </span>
          <span className="flex items-center gap-1 text-slate-600 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" /> Forecast
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0d9488" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#1e293b',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Area type="monotone" dataKey="actual" name="Actual Demand" stroke="#0d9488" strokeWidth={2.5} fillOpacity={1} fill="url(#actualGradient)" />
            <Area type="monotone" dataKey="forecast" name="Forecast Demand" stroke="#06b6d4" strokeWidth={2} strokeDasharray="4 4" fillOpacity={1} fill="url(#forecastGradient)" />
            <Line type="monotone" dataKey="upperBound" name="Upper Confidence Bound" stroke="#cbd5e1" strokeWidth={1} strokeDasharray="2 2" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface CategoryDistributionChartProps {
  products: Product[];
}

export const CategoryDistributionChart: React.FC<CategoryDistributionChartProps> = ({ products }) => {
  const categoryCounts: { [cat: string]: number } = {};
  products.forEach(p => {
    categoryCounts[p.category] = (categoryCounts[p.category] || 0) + (p.currentStock * p.unitCost);
  });

  const chartData = Object.keys(categoryCounts).map(cat => ({
    name: cat.split(' ')[0], // short name
    fullName: cat,
    value: Math.round(categoryCounts[cat]),
  }));

  const COLORS = ['#0f172a', '#0d9488', '#0284c7', '#0284c7', '#8b5cf6', '#f59e0b'];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
      <div>
        <h3 className="font-bold text-slate-900 text-sm">Inventory Value by Category</h3>
        <p className="text-xs text-slate-500">Capital allocation across product categories</p>
      </div>

      <div className="h-56 w-full my-2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={4}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#1e293b',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '12px',
              }}
              formatter={(val: any) => `$${Number(val).toLocaleString()}`}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-100">
        {chartData.map((entry, index) => (
          <div key={entry.name} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: COLORS[index % COLORS.length] }}
            />
            <span className="text-slate-600 truncate">{entry.fullName}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface SalesChannelChartProps {
  sales: SaleTransaction[];
}

export const SalesChannelChart: React.FC<SalesChannelChartProps> = ({ sales }) => {
  const channelRevenue: { [ch: string]: number } = {};
  sales.forEach(s => {
    channelRevenue[s.salesChannel] = (channelRevenue[s.salesChannel] || 0) + s.totalRevenue;
  });

  const chartData = Object.keys(channelRevenue).map(ch => ({
    channel: ch.replace(' Channel', '').replace(' Distributor', ''),
    revenue: Math.round(channelRevenue[ch]),
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Revenue by Sales Channel</h3>
          <p className="text-xs text-slate-500">Sales velocity breakdown</p>
        </div>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="channel" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#1e293b',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '12px',
              }}
              formatter={(val: any) => `$${Number(val).toLocaleString()}`}
            />
            <Bar dataKey="revenue" fill="#0f172a" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface SalesTrendChartProps {
  sales: SaleTransaction[];
}

export const SalesTrendChart: React.FC<SalesTrendChartProps> = ({ sales }) => {
  // Aggregate sales by date
  const dateMap: { [date: string]: { revenue: number; units: number } } = {};

  sales.forEach((s) => {
    const rawDate = s.date || (s.timestamp ? s.timestamp.split('T')[0] : '2026-01-01');
    if (!dateMap[rawDate]) {
      dateMap[rawDate] = { revenue: 0, units: 0 };
    }
    dateMap[rawDate].revenue += s.totalRevenue || ((s.quantity || s.quantitySold || 1) * (s.unitPrice || s.price || 20));
    dateMap[rawDate].units += (s.quantity || s.quantitySold || 1);
  });

  const sortedDates = Object.keys(dateMap).sort();

  const chartData = sortedDates.map((d) => ({
    date: d,
    revenue: Number(dateMap[d].revenue.toFixed(2)),
    units: dateMap[d].units,
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Sales Trend Over Time</h3>
          <p className="text-xs text-slate-500">Daily revenue and unit sales history</p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> Revenue ($)
          </span>
          <span className="flex items-center gap-1.5 text-slate-600 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> Units Sold
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-400 text-xs font-medium">
            No sales transactions found for trend analysis
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="salesRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#1e293b',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '12px',
                }}
                formatter={(val: any, name: any) => [
                  name === 'Revenue ($)' ? `$${Number(val).toLocaleString()}` : `${val} units`,
                  name
                ]}
              />
              <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue ($)" stroke="#0d9488" strokeWidth={2.5} fillOpacity={1} fill="url(#salesRevGrad)" />
              <Line yAxisId="right" type="monotone" dataKey="units" name="Units Sold" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
