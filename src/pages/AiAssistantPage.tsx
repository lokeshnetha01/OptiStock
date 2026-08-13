import React from 'react';
import { Bot, Sparkles, Lightbulb, Zap, ShieldCheck } from 'lucide-react';
import { Product, DemandForecast } from '../types';
import { AiChatInterface } from '../components/AiChatInterface';

interface AiAssistantPageProps {
  products: Product[];
  forecasts?: DemandForecast[];
  onNavigateToTab: (tab: string) => void;
}

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  products,
  forecasts = [],
  onNavigateToTab,
}) => {
  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-400 text-slate-950 font-bold flex items-center justify-center shrink-0 shadow-lg">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded">
                  Gemini 3.6 Inventory Copilot
                </span>
                <span className="text-slate-400 text-xs">Connected to ML Demand Engine & Firestore</span>
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight">OptiStock AI Inventory Assistant</h2>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Get natural language explanations grounded strictly in your real warehouse inventory, ML 30-day demand predictions, stockout risks, and recommended reorders.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Chat Interface Component */}
      <AiChatInterface products={products} forecasts={forecasts} onNavigateToTab={onNavigateToTab} />
    </div>
  );
};
