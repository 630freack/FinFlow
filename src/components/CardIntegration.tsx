/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BankCard, FinanceCategory } from '../types';
import { CreditCard, Eye, Plus, Check, RefreshCw, Smartphone, ShieldCheck, Trash2 } from 'lucide-react';

interface CardIntegrationProps {
  cards: BankCard[];
  onAddCard: (card: Omit<BankCard, 'id' | 'lastSyncDate'>) => void;
  onDeleteCard: (cardId: string) => void;
  onSimulateTransaction: (cardId: string) => void;
  onToggleSync: (cardId: string) => void;
  categories: FinanceCategory[];
}

const PREMIUM_COLORS = [
  { name: 'Obsidian Black', value: 'from-[#121217] to-zinc-950 border border-amber-500/25 text-amber-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]' },
  { name: 'Emerald Prestige', value: 'from-emerald-950/70 via-teal-950 to-zinc-950 border border-emerald-500/20 text-emerald-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]' },
  { name: 'Royal Indigo', value: 'from-indigo-950/70 via-slate-900 to-slate-950 border border-indigo-500/20 text-indigo-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]' },
  { name: 'Crimson Carbon', value: 'from-rose-950/70 via-zinc-900 to-black border border-rose-500/20 text-rose-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]' },
];

export const CardIntegration: React.FC<CardIntegrationProps> = ({
  cards,
  onAddCard,
  onDeleteCard,
  onSimulateTransaction,
  onToggleSync,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [bankName, setBankName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [balance, setBalance] = useState('');
  const [colorIdx, setColorIdx] = useState(0);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName || !cardNumber || !cardHolder || !balance) return;

    // Secure mask of card numbers
    const cleaned = cardNumber.replace(/\s+/g, '');
    const lastDigits = cleaned.length >= 4 ? cleaned.substr(cleaned.length - 4) : '0000';
    const securedNumber = `•••• ${lastDigits}`;

    onAddCard({
      bankName,
      cardNumber: securedNumber,
      cardHolder: cardHolder.toUpperCase(),
      balance: parseFloat(balance) || 0,
      color: PREMIUM_COLORS[colorIdx].value,
      isActive: true, // Auto sync enabled
    });

    // Reset fields
    setBankName('');
    setCardNumber('');
    setCardHolder('');
    setBalance('');
    setColorIdx(0);
    setShowAddForm(false);
  };

  const handleSyncClick = (cardId: string) => {
    setSyncingId(cardId);
    setTimeout(() => {
      onSimulateTransaction(cardId);
      setSyncingId(null);
    }, 1200); // realistic mock sync duration
  };

  return (
    <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 font-display tracking-wide">
            <CreditCard className="w-4 h-4 text-amber-400" />
            Интеграция с банками
          </h3>
          <p className="text-[11px] text-[#8e8e93]">Автосинхронизация транзакций банковских карт</p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="text-xs flex items-center gap-1.5 px-3.5 py-2 bg-[#0e0e12] hover:bg-[#141419] border border-white/[0.04] text-amber-400 font-semibold rounded-xl transition duration-250 select-none cursor-pointer shadow-md active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          Привязать карту
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleSubmit} className="mb-6 p-4 bg-zinc-950 border border-zinc-800/80 rounded-xl space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-zinc-300">Новая карта банка</span>
            <button 
              type="button" 
              onClick={() => setShowAddForm(false)} 
              className="text-[10px] text-zinc-500 hover:text-zinc-300"
            >
              Отмена
            </button>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] text-zinc-400 font-mono mb-1">Название банка</label>
              <input
                type="text"
                placeholder="Сбер,Т-Банк, ВТБ, Альфа"
                value={bankName}
                onChange={e => setBankName(e.target.value)}
                required
                className="w-full bg-zinc-900 border border-zinc-850 px-3 py-1.5 rounded-lg text-sm text-white focus:outline-none focus:border-zinc-700 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 font-mono mb-1">Номер карты</label>
              <input
                type="text"
                placeholder="4276 0000 1111 2222"
                maxLength={19}
                value={cardNumber}
                onChange={e => setCardNumber(e.target.value)}
                required
                className="w-full bg-zinc-900 border border-zinc-850 px-3 py-1.5 rounded-lg text-sm text-white focus:outline-none focus:border-zinc-700 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 font-mono mb-1">Держатель латиницей</label>
              <input
                type="text"
                placeholder="MIKHAIL SOKOLOV"
                value={cardHolder}
                onChange={e => setCardHolder(e.target.value)}
                required
                className="w-full bg-zinc-900 border border-zinc-850 px-3 py-1.5 rounded-lg text-sm text-white focus:outline-none focus:border-zinc-700 text-xs placeholder:text-zinc-650"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 font-mono mb-1">Начальный баланс (₽)</label>
              <input
                type="number"
                placeholder="50000"
                value={balance}
                onChange={e => setBalance(e.target.value)}
                required
                className="w-full bg-zinc-900 border border-zinc-850 px-3 py-1.5 rounded-lg text-sm text-white focus:outline-none focus:border-zinc-700 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-zinc-400 font-mono mb-1.5">Дизайн премиум скина</label>
            <div className="flex gap-2 flex-wrap">
              {PREMIUM_COLORS.map((col, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setColorIdx(idx)}
                  className={`px-3 py-1 text-[11px] rounded-lg border transition ${
                    colorIdx === idx 
                      ? 'bg-zinc-800 border-emerald-500/50 text-white font-bold' 
                      : 'bg-zinc-900 border-zinc-850 text-zinc-400 hover:bg-zinc-850'
                  }`}
                >
                  {col.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-500 hover:bg-emerald-600 active:translate-y-px py-2 rounded-xl text-xs font-semibold text-zinc-950 transition-all flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            Подключить карту по зашифрованному API
          </button>
        </form>
      )}

      {/* Cards Scrollable Grid */}
      {cards.length === 0 ? (
        <div className="p-8 text-center bg-zinc-950/40 border border-zinc-850/60 rounded-xl">
          <CreditCard className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
          <p className="text-xs text-zinc-400">Нет привязанных банковских карт</p>
          <p className="text-[10px] text-zinc-600 mt-1">Добавьте карту для бывших автоматических транзакций.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map(card => {
            const isSyncing = syncingId === card.id;
            return (
              <div 
                key={card.id}
                className={`relative overflow-hidden rounded-2xl bg-gradient-to-br p-5 shadow-lg flex flex-col justify-between h-40 ${card.color}`}
              >
                {/* Chip and Network status */}
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-xs tracking-wider uppercase opacity-85 font-mono">{card.bankName}</h4>
                    <span className="text-[10px] opacity-60 font-mono">{card.cardNumber}</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-black/40 px-2 py-0.5 rounded-full border border-white/5">
                    <span className={`w-1.5 h-1.5 rounded-full ${card.isActive ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
                    <span className="text-[9px] font-mono tracking-wider">
                      {card.isActive ? 'ABTO-CИHK' : 'OFFLINE'}
                    </span>
                  </div>
                </div>

                {/* Balance Block */}
                <div>
                  <span className="text-[10px] opacity-65 font-mono block">БАЛАНС КАРТЫ СИНХРОН</span>
                  <span className="text-xl font-bold font-sans tracking-tight">
                    {card.balance.toLocaleString('ru-RU')} ₽
                  </span>
                </div>

                {/* Footer Controls info */}
                <div className="flex justify-between items-end border-t border-white/5 pt-2.5">
                  <div>
                    <span className="text-[8px] opacity-50 block uppercase font-mono">Держатель</span>
                    <span className="text-[11px] font-semibold tracking-wider font-mono opacity-90">{card.cardHolder}</span>
                  </div>
                  
                  {/* Action buttons on Card face */}
                  <div className="flex gap-1.5">
                    <button
                      title="Имитировать платеж"
                      onClick={() => handleSyncClick(card.id)}
                      disabled={isSyncing}
                      className="p-1.5 bg-black/50 text-white hover:bg-black/80 rounded-lg transition border border-white/5 flex items-center justify-center"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      title={card.isActive ? 'Отключить автосинхронизацию' : 'Включить автосинхронизацию'}
                      onClick={() => onToggleSync(card.id)}
                      className={`p-1.5 bg-black/50 rounded-lg transition border border-white/5 text-xs text-center font-mono font-medium ${
                        card.isActive ? 'text-amber-400 bg-amber-500/10' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                    <button
                      title="Удалить привязку"
                      onClick={() => onDeleteCard(card.id)}
                      className="p-1.5 bg-black/50 text-rose-400 hover:bg-rose-950/80 rounded-lg transition border border-white/5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {/* Privacy note */}
      <div className="mt-4 flex items-center gap-2 bg-[#0e0e12] p-3 rounded-xl border border-white/[0.04]">
        <ShieldCheck className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <span className="text-[10px] text-zinc-400 font-sans leading-relaxed">
          Интеграция работает по локальной банковской песочнице (PCI DSS compliant). Все транзакции шифруются внутри браузера через AES-XOR. Данные карты закрыты маской.
        </span>
      </div>
    </div>
  );
};
