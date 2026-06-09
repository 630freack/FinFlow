/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BudgetLimit, Transaction, FinanceCategory } from '../types';
import { Target, AlertTriangle, TrendingUp, Sparkles, Plus, Check } from 'lucide-react';

interface CategoryBudgetProps {
  budgets: BudgetLimit[];
  transactions: Transaction[];
  categories: FinanceCategory[];
  onUpdateBudget: (category: string, limit: number) => void;
}

export const CategoryBudget: React.FC<CategoryBudgetProps> = ({
  budgets,
  transactions,
  categories,
  onUpdateBudget,
}) => {
  const [selectedCategory, setSelectedCategory] = useState(categories.filter(c => c.type === 'expense')[0]?.name || '');
  const [limitInput, setLimitInput] = useState('');
  const [successMsg, setSuccessMsg] = useState(false);

  // Filter only current month transactions
  const currentMonthTransactions = transactions.filter(t => {
    if (t.type !== 'expense') return false;
    const txDate = new Date(t.date);
    const now = new Date();
    return txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear();
  });

  // Calculate actual spending by category
  const actualSpendMap: Record<string, number> = {};
  currentMonthTransactions.forEach(t => {
    actualSpendMap[t.category] = (actualSpendMap[t.category] || 0) + t.amount;
  });

  const handleSetBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !limitInput) return;
    const numLimit = parseFloat(limitInput);
    if (isNaN(numLimit) || numLimit <= 0) return;

    onUpdateBudget(selectedCategory, numLimit);
    setLimitInput('');
    setSuccessMsg(true);
    setTimeout(() => setSuccessMsg(false), 2000);
  };

  const expenseCategories = categories.filter(c => c.type === 'expense');

  return (
    <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl flex flex-col gap-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in font-sans">
      <div>
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 font-display tracking-wide">
          <Target className="w-5 h-5 text-amber-400" />
          Лимиты и Бюджет
        </h3>
        <p className="text-[11px] text-[#8e8e93]">Управляйте ограничениями расходов на этот месяц</p>
      </div>

      {/* Grid: Form to configure & Active limits indicators */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Set Budget Form */}
        <div className="lg:col-span-5 bg-[#0e0e12]/60 p-5 rounded-xl border border-white/[0.03]">
          <h4 className="text-xs font-semibold text-zinc-300 mb-3.5 flex items-center gap-1.5 font-display tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Настроить лимит
          </h4>
          <form onSubmit={handleSetBudget} className="space-y-4">
            <div>
              <label className="block text-[10px] text-[#8e8e93] font-mono mb-1.5">Выберите Категорию</label>
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="w-full bg-[#121216] border border-white/[0.04] px-4 py-2 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-amber-400/50 transition-all font-sans"
              >
                {expenseCategories.map(c => (
                  <option key={c.id} value={c.name} className="bg-[#121216]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[#8e8e93] font-mono mb-1.5">Месячный Лимит (₽)</label>
              <input
                type="number"
                placeholder="Например: 15000"
                value={limitInput}
                onChange={e => setLimitInput(e.target.value)}
                required
                className="w-full bg-[#121216] border border-white/[0.04] px-4 py-2 rounded-lg text-xs text-white focus:outline-none focus:border-amber-400/50 placeholder:text-zinc-650 transition-all font-sans font-medium"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-zinc-950 hover:bg-[#141419] text-white border border-white/[0.04] hover:border-white/[0.08] font-semibold py-2.5 rounded-lg text-xs transition duration-200 flex items-center justify-center gap-1.5 select-none cursor-pointer shadow-md active:scale-95 font-display tracking-wide"
            >
              {successMsg ? (
                <>
                  <Check className="w-3.5 h-3.5 text-amber-500 animate-bounce" />
                  Установлено!
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 text-amber-400 font-bold" />
                  Сохранить лимит
                </>
              )}
            </button>
          </form>
        </div>

        {/* Budget Progress Bars Panel */}
        <div className="lg:col-span-7 space-y-4">
          <h4 className="text-xs font-semibold text-zinc-300 font-display tracking-wider">Состояние ограничений</h4>
          
          {budgets.length === 0 ? (
            <div className="p-6 text-center bg-[#0e0e12]/30 border border-white/[0.03] border-dashed rounded-xl">
              <p className="text-xs text-[#8e8e93]">Месячные лимиты бюджетов не настроены.</p>
              <p className="text-[10px] text-zinc-650 mt-1">Определите бюджеты слева, чтобы получать предупреждения о перерасходах.</p>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[220px] overflow-y-auto pr-1">
              {budgets.map((b, idx) => {
                const actual = actualSpendMap[b.category] || 0;
                const percent = b.limit > 0 ? (actual / b.limit) * 100 : 0;
                
                // Color codes
                let progressColor = 'bg-amber-450';
                let textColor = 'text-emerald-400';
                let thresholdWarning = false;
                let limitExceeded = false;

                if (percent >= 100) {
                  progressColor = 'bg-rose-500 animate-pulse';
                  textColor = 'text-rose-500 font-bold';
                  limitExceeded = true;
                } else if (percent >= 80) {
                  progressColor = 'bg-amber-500';
                  textColor = 'text-amber-400';
                  thresholdWarning = true;
                }

                return (
                  <div key={idx} className="bg-[#0e0e12]/60 border border-white/[0.03] p-4 rounded-xl space-y-2">
                    {/* Header */}
                    <div className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-200 font-display tracking-wide">{b.category}</span>
                        {limitExceeded && (
                          <span className="flex items-center gap-0.5 bg-rose-500/10 text-rose-500 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold tracking-wider">
                            <AlertTriangle className="w-2.5 h-2.5" /> OVER
                          </span>
                        )}
                        {thresholdWarning && !limitExceeded && (
                          <span className="flex items-center gap-0.5 bg-amber-500/10 text-amber-500 text-[9px] px-2 py-0.5 rounded-full font-mono font-bold tracking-wider">
                            <AlertTriangle className="w-2.5 h-2.5" /> ВНИМАНИЕ 80%
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[#8e8e93]">
                        <strong className={textColor}>{actual.toLocaleString('ru-RU')} ₽</strong> / {b.limit.toLocaleString('ru-RU')} ₽
                      </span>
                    </div>

                    {/* Progress Bar Container */}
                    <div className="w-full bg-[#121216] h-1.5 rounded-full overflow-hidden border border-white/[0.02]">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>

                    {/* Percent Text Footer */}
                    <div className="flex justify-between items-center text-[9px] font-mono text-zinc-500">
                      <span>Использовано: {percent.toFixed(0)}%</span>
                      <span>Осталось: {Math.max(0, b.limit - actual).toLocaleString('ru-RU')} ₽</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
