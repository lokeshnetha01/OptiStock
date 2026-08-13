import React, { useState } from 'react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  ReferenceLine
} from 'recharts';
import { TrendingUp, Calendar, Filter } from 'lucide-react';

// Unified trend data containing historical sales and predicted demand
const DEFAULT_DEMAND_DATA = [
  { month: 'Jan', historicalSales: 105, predictedDemand: null, type: 'historical' },
  { month: 'Feb', historicalSales: 118, predictedDemand: null, type: 'historical' },
  { month: 'Mar', historicalSales: 130, predictedDemand: null, type: 'historical' },
  { month: 'Apr', historicalSales: 125, predictedDemand: null, type: 'historical' },
  { month: 'May', historicalSales: 142, predictedDemand: null, type: 'historical' },
  { month: 'Jun', historicalSales: 160, predictedDemand: 160, type: 'transition' }, // overlap point for smooth transition
  { month: 'Jul (Est)', historicalSales: null, predictedDemand: 178, type: 'predicted' },
  { month: 'Aug (Est)', historicalSales: null, predictedDemand: 195, type: 'predicted' },
  { month: 'Sep (Est)', historicalSales: null, predictedDemand: 210, type: 'predicted' },
];

export const DashboardDemandChart: React.FC = () => {
  const [selectedRange, setSelectedRange] = useState<'90d' | '180d'>('90d');

  return (
    <div id="demand-forecast-section" className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded">
              Section 2
            </span>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-600" />
              Demand Forecast
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Historical sales trajectory paired with AI-driven predictive demand modeling
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setSelectedRange('90d')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all text-xs ${
                selectedRange === '90d' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              90 Days
            </button>
            <button
              onClick={() => setSelectedRange('180d')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all text-xs ${
                selectedRange === '180d' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              180 Days
            </button>
          </div>
        </div>
      </div>

      {/* Legend & Stats Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-100 rounded-lg p-3 mb-4 text-xs">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-teal-600 inline-block shadow-2xs" />
            <span className="font-semibold text-slate-700">Historical Sales</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-cyan-500 inline-block border border-dashed border-cyan-700" />
            <span className="font-semibold text-slate-700">Predicted Demand (AI)</span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-slate-600 font-medium">
          <span>Avg Forecast Accuracy: <strong className="text-teal-700">94.2%</strong></span>
          <span className="hidden sm:inline">|</span>
          <span className="hidden sm:inline">Confidence Interval: <strong className="text-slate-800">± 4.8%</strong></span>
        </div>
      </div>

      {/* Recharts Line Chart */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={DEFAULT_DEMAND_DATA} margin={{ top: 15, right: 15, left: -15, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis 
              dataKey="month" 
              tick={{ fontSize: 11, fill: '#475569', fontWeight: 500 }} 
              axisLine={false}
              tickLine={false}
            />
            <YAxis 
              tick={{ fontSize: 11, fill: '#475569', fontWeight: 500 }} 
              axisLine={false}
              tickLine={false}
              unit=" u"
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="bg-slate-900 text-white text-xs p-3 rounded-lg shadow-xl border border-slate-800 space-y-1.5">
                      <p className="font-bold border-b border-slate-800 pb-1 text-slate-300">{label}</p>
                      {payload.map((entry, idx) => (
                        entry.value !== null && entry.value !== undefined && (
                          <div key={idx} className="flex items-center justify-between gap-4">
                            <span className="text-slate-400">{entry.name}:</span>
                            <span className="font-bold text-teal-300">{entry.value} units</span>
                          </div>
                        )
                      ))}
                    </div>
                  );
                }
                return null;
              }}
            />
            
            {/* Reference Line dividing historical vs prediction */}
            <ReferenceLine x="Jun" stroke="#0d9488" strokeDasharray="3 3" label={{ value: 'Today', fill: '#0d9488', fontSize: 10, position: 'top' }} />

            {/* Historical Sales Line */}
            <Line
              type="monotone"
              dataKey="historicalSales"
              name="Historical Sales"
              stroke="#0d9488"
              strokeWidth={3}
              dot={{ r: 4, fill: '#0d9488', strokeWidth: 2, stroke: '#ffffff' }}
              activeDot={{ r: 6, fill: '#0f172a' }}
              connectNulls={false}
            />

            {/* Predicted Demand Line */}
            <Line
              type="monotone"
              dataKey="predictedDemand"
              name="Predicted Demand"
              stroke="#06b6d4"
              strokeWidth={3}
              strokeDasharray="6 6"
              dot={{ r: 4, fill: '#06b6d4', strokeWidth: 2, stroke: '#ffffff' }}
              activeDot={{ r: 6, fill: '#0284c7' }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
