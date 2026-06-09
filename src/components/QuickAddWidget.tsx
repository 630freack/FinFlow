/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FinanceCategory, BankCard, Transaction } from '../types';
import { 
  ShoppingBag, Car, Film, Home, Heart, Shirt, 
  Briefcase, Laptop, TrendingUp, HelpCircle, 
  Plus, Check, Sparkles, DollarSign 
} from 'lucide-react';

interface QuickAddWidgetProps {
  categories: FinanceCategory[];
  cards: BankCard[];
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => void;
}

// Map strings to Lucide icon components dynamically
export const LucideIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  ShoppingBag,
  Car,
  Film,
  Home,
  Heart,
  Shirt,
  Briefcase,
  Laptop,
  TrendingUp,
};

export const QuickAddWidget: React.FC<QuickAddWidgetProps> = ({
  categories,
  cards,
  onAddTransaction,
}) => {
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCardId, setSelectedCardId] = useState('');
  const [success, setSuccess] = useState(false);

  // Filter categories by selected type
  const filteredCategories = categories.filter(c => c.type === type);

  // Set default category on type toggle
  React.useEffect(() => {
    if (filteredCategories.length > 0) {
      setSelectedCategory(filteredCategories[0].name);
    }
  }, [type]);

  // Set default card if available
  React.useEffect(() => {
    if (cards.length > 0) {
      setSelectedCardId(cards[0].id);
    }
  }, [cards]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    onAddTransaction({
      amount: numAmount,
      type,
      category: selectedCategory || 'Другое',
      description: description.trim() || `${selectedCategory}`,
      date: new Date().toISOString().split('T')[0],
      cardId: selectedCardId || undefined,
    });

    // Reset Form
    setAmount('');
    setDescription('');
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2000);
  };

  const addPresetAmount = (val: number) => {
    const current = parseFloat(amount) || 0;
    setAmount((current + val).toString());
  };

  return (
    <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl flex flex-col gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in font-sans">
      {/* Widget Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 font-display tracking-wide">
            <Sparkles className="w-4.5 h-4.5 text-amber-400" />
            Быстрая операция
          </h3>
          <p className="text-[11px] text-[#8e8e93]">Добавьте транзакцию в одно касание</p>
        </div>

        {/* Income / Expense Toggle Switch */}
        <div className="bg-[#0e0e12] p-1 rounded-xl border border-white/[0.04] flex select-none">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`px-3 py-1 cursor-pointer text-[10px] uppercase tracking-wider rounded-lg border transition-all duration-200 ${
              type === 'expense'
                ? 'bg-[#1a1a23] text-amber-400 border-amber-400/25 font-bold shadow-sm'
                : 'text-zinc-500 border-transparent hover:text-white'
            }`}
          >
            Расход
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`px-3 py-1 cursor-pointer text-[10px] uppercase tracking-wider rounded-lg border transition-all duration-200 ${
              type === 'income'
                ? 'bg-[#1a1a23] text-amber-400 border-amber-400/25 font-bold shadow-sm'
                : 'text-zinc-500 border-transparent hover:text-white'
            }`}
          >
            Доход
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Amount Input and Presets Row */}
        <div>
          <div className="relative">
            <input
              type="number"
              placeholder="Сумма (₽)"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              required
              min="0"
              step="any"
              className="w-full bg-[#0e0e12] border border-white/[0.04] rounded-xl px-4 py-2.5 text-base font-semibold text-white focus:outline-none focus:border-amber-400/50 placeholder:text-zinc-655 transition-all font-mono"
            />
            <span className="absolute right-4 top-3 text-xs text-zinc-500 font-bold">₽</span>
          </div>
          
          {/* Preset Chips */}
          <div className="flex gap-2 mt-2 overflow-x-auto pb-1 max-w-full">
            {[100, 500, 1000, 5000].map(val => (
              <button
                key={val}
                type="button"
                onClick={() => addPresetAmount(val)}
                className="px-2.5 py-1 text-[10px] bg-[#0e0e12] cursor-pointer hover:bg-[#141419] border border-white/[0.03] text-zinc-400 font-mono rounded-lg hover:text-white transition-all active:scale-95"
              >
                +{val} ₽
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Horizontal Grid of Categories with matched colors */}
        <div>
          <span className="block text-[10px] text-[#8e8e93] font-mono mb-2 uppercase tracking-wider">Выберите категорию:</span>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-[135px] overflow-y-auto pr-1">
            {filteredCategories.map(cat => {
              const IconComp = LucideIconMap[cat.icon] || HelpCircle;
              const isSelected = selectedCategory === cat.name;
              
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  style={{ borderColor: isSelected ? cat.color + '40' : undefined }}
                  className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#1a1a23] text-white shadow-sm font-semibold'
                      : 'bg-[#0e0e12]/60 border-white/[0.03] text-zinc-500 hover:bg-[#0e0e12] hover:text-[#d1d1d6]'
                  }`}
                >
                  <IconComp className="w-5 h-5 mb-1" style={{ color: cat.color }} />
                  <span className="text-[9px] truncate max-w-[65px] font-sans">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Description + Connected Card Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] text-[#8e8e93] font-mono mb-1.5">Краткое описание (заметка)</label>
            <input
              type="text"
              placeholder="Напр. Супермаркет, Кофе"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-[#0e0e12] border border-white/[0.04] px-3 py-1.5 rounded-lg text-xs text-white focus:outline-none focus:border-amber-400/50 placeholder:text-zinc-650 transition-all"
            />
          </div>

          <div>
            <label className="block text-[10px] text-[#8e8e93] font-mono mb-1.5">Списать с карты (опционально)</label>
            <select
              value={selectedCardId}
              onChange={e => setSelectedCardId(e.target.value)}
              className="w-full bg-[#0e0e12] border border-white/[0.04] px-3 py-1.5 rounded-lg text-xs text-zinc-300 focus:outline-none focus:border-amber-400/50 transition-all"
            >
              <option value="" className="bg-[#121216]">Наличные (Без привязки)</option>
              {cards.map(card => (
                <option key={card.id} value={card.id} className="bg-[#121216]">
                  {card.bankName} ({card.cardNumber})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          className={`w-full py-2.5 rounded-xl text-xs font-semibold tracking-wider transition-all duration-250 select-none cursor-pointer transform flex items-center justify-center gap-1.5 active:scale-95 duration-200 ${
            success 
              ? 'bg-amber-405 border border-amber-500/30 text-[#0e0e12] font-bold'
              : 'bg-amber-400 hover:bg-[#d4af37] text-zinc-950 font-bold shadow-md'
          }`}
        >
          {success ? (
            <>
              <Check className="w-4 h-4 stroke-[2.5] text-[#0e0e12]" />
              Добавлено в реестр транзакций!
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 stroke-[2.5]" />
              {type === 'expense' ? 'Учесть Расход' : 'Зачислить Доход'}
            </>
          )}
        </button>
      </form>
    </div>
  );
};
