import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Bot, 
  User, 
  Sparkles, 
  RefreshCw, 
  Lightbulb, 
  Trash2,
  AlertTriangle,
  TrendingUp,
  PackageCheck,
  ShieldAlert,
  Info
} from 'lucide-react';
import { ChatMessage, Product, DemandForecast } from '../types';
import { sendAiChat } from '../services/api';

interface AiChatInterfaceProps {
  products: Product[];
  forecasts?: DemandForecast[];
  onNavigateToTab?: (tab: string) => void;
}

export const AiChatInterface: React.FC<AiChatInterfaceProps> = ({
  products,
  forecasts = [],
  onNavigateToTab,
}) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const sampleProdName = products[0]?.name || 'a product';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: `Hello! I am **OptiStock AI Assistant** powered by **Gemini 3.6**.

I analyze your real-time Firestore catalog (**${products.length} active SKUs**) and deterministic ML forecasting outputs to answer your inventory questions accurately without inventing numbers.

### Suggested Questions:
- **Reorder Advice**: *"Which products should I reorder today?"*
- **Stockout Risks**: *"Which products are at risk of stockout?"*
- **Critical Item Breakdown**: *"Why is ${sampleProdName} marked critical?"*
- **ML Demand Forecast**: *"What is the predicted demand for ${sampleProdName}?"*
- **Excess Capital**: *"Which products are overstocked?"*
- **Action Plan**: *"What should I prioritize today?"*
- **Executive Summary**: *"Give me a summary of inventory risks."*

How can I assist your business decisions today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const promptChips = [
    'Which products should I reorder today?',
    'Which products are at risk of stockout?',
    `Why is ${sampleProdName} marked critical?`,
    `What is the predicted demand for ${sampleProdName}?`,
    'Which products are overstocked?',
    'What should I prioritize today?',
    'Give me a summary of inventory risks.',
  ];

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const history = messages.map((m) => ({ sender: m.sender, text: m.text }));
      const response = await sendAiChat(query, history, { products, forecasts });

      const aiMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
      const criticals = products.filter(p => p.status === 'Out of Stock' || p.status === 'Low Stock');
      const overstocked = products.filter(p => p.status === 'Overstocked');
      const fallbackMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: `⚡ **OptiStock AI Inventory Snapshot**:
- **Active SKUs Monitored**: **${products.length} catalog items**
- **Critical / Low Stock Items**: ${criticals.length > 0 ? criticals.map(p => `**${p.name}** (${p.currentStock} units)`).join(', ') : 'None detected'}
- **Overstocked Capital**: ${overstocked.length > 0 ? overstocked.map(p => `**${p.name}** (${p.currentStock} units)`).join(', ') : 'None detected'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to render basic markdown formatting (bold, italic, lists, headers)
  const renderFormattedMessage = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, lineIdx) => {
      let trimmed = line.trim();
      
      // Header formatting
      if (trimmed.startsWith('### ')) {
        return (
          <h4 key={lineIdx} className="font-bold text-slate-900 text-xs mt-2 mb-1">
            {trimmed.replace('### ', '')}
          </h4>
        );
      }
      if (trimmed.startsWith('## ')) {
        return (
          <h3 key={lineIdx} className="font-bold text-slate-900 text-xs mt-2.5 mb-1 text-teal-800">
            {trimmed.replace('## ', '')}
          </h3>
        );
      }

      // Bullet points
      const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
      if (isBullet) {
        trimmed = trimmed.substring(2);
      }

      // Parse bold **text**
      const parts = trimmed.split(/(\*\*.*?\*\*|\*.*?\*)/g);
      const renderedLine = parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={pIdx} className="font-bold text-slate-900">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return <em key={pIdx} className="italic text-slate-700">{part.slice(1, -1)}</em>;
        }
        return part;
      });

      if (isBullet) {
        return (
          <li key={lineIdx} className="ml-3 list-disc text-slate-800 my-0.5">
            {renderedLine}
          </li>
        );
      }

      return (
        <p key={lineIdx} className={lineIdx > 0 ? 'mt-1' : ''}>
          {renderedLine}
        </p>
      );
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col h-[680px]">
      {/* Header */}
      <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold shadow-md">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-white flex items-center gap-2">
              OptiStock AI Inventory Assistant
              <span className="text-[10px] bg-teal-500/20 text-teal-300 font-semibold uppercase px-2 py-0.5 rounded border border-teal-500/30">
                Gemini 3.6
              </span>
            </h2>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse"></span>
              Grounded in {products.length} Firestore SKUs & ML Forecast Models
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setMessages([
              {
                id: 'msg-reset',
                sender: 'assistant',
                text: 'Conversation reset. Ask me anything about your current inventory, stockout risks, or ML demand predictions!',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
          }}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors text-xs flex items-center gap-1"
          title="Clear Conversation"
        >
          <Trash2 className="w-4 h-4" /> Clear
        </button>
      </div>

      {/* Messages Scroll View */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/50">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                  isUser
                    ? 'bg-slate-900 text-white'
                    : 'bg-teal-500 text-slate-950 font-bold'
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs ${
                  isUser
                    ? 'bg-slate-900 text-white rounded-tr-none'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1.5 border-b border-slate-100 pb-1 opacity-75 text-[10px]">
                  <span className="font-semibold flex items-center gap-1">
                    {isUser ? 'You' : 'OptiStock AI (Gemini 3.6)'}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>

                <div className="space-y-1">
                  {renderFormattedMessage(msg.text)}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-teal-500 text-slate-950 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 animate-bounce" />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-4 py-3 text-xs text-slate-500 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
              <span>Querying Firestore inventory & ML prediction models...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompt Chips */}
      <div className="p-2.5 bg-slate-100 border-t border-slate-200 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0 px-1.5 flex items-center gap-1">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Quick Questions:
        </span>
        {promptChips.map((chip) => (
          <button
            key={chip}
            onClick={() => handleSend(chip)}
            className="text-[11px] bg-white border border-slate-200/90 hover:border-teal-500 hover:text-teal-700 hover:bg-teal-50/50 text-slate-700 font-medium px-3 py-1 rounded-full whitespace-nowrap shrink-0 transition-colors shadow-2xs"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Box */}
      <div className="p-3 bg-white border-t border-slate-200">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={sampleProdName ? `Ask OptiStock AI (e.g. 'What is the demand for ${sampleProdName}?')...` : "Ask OptiStock AI..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all"
          />

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 text-xs transition-all shadow-sm shrink-0"
          >
            <span>Ask</span>
            <Send className="w-3.5 h-3.5 text-teal-400" />
          </button>
        </form>
      </div>
    </div>
  );
};

