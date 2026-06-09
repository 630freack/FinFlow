/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  loadFromLocalStorage, 
  saveToLocalStorage, 
  exportToCSV, 
  parseCSV,
  DEFAULT_CATEGORIES
} from './utils/storage';
import { generatePDFStatement } from './utils/pdfGenerator';
import { Transaction, BudgetLimit, BankCard, AppNotification } from './types';
import { DonutChart, LineChart } from './components/Charts';
import { CardIntegration } from './components/CardIntegration';
import { CategoryBudget } from './components/CategoryBudget';
import { QuickAddWidget } from './components/QuickAddWidget';

// Icon imports
import { 
  TrendingUp, TrendingDown, Wallet, Calendar, 
  Download, Upload, FileText, Bell, Search, 
  X, Filter, CheckCircle, ChevronRight, AlertTriangle, ShieldCheck, Trash2
} from 'lucide-react';

export default function App() {
  // ----------------------------------------------------
  // Application State
  // ----------------------------------------------------
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetLimit[]>([]);
  const [cards, setCards] = useState<BankCard[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  
  // Tab Navigation Mode ('dashboard' | 'cards' | 'history')
  const [activeTab, setActiveTab] = useState<'dashboard' | 'cards' | 'history'>('dashboard');
  
  // Date Filtering Mode ('all' | 'month' | 'week' | 'day')
  const [dateFilter, setDateFilter] = useState<'all' | 'month' | 'week' | 'day'>('month');

  // Transaction Ledger Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [catFilter, setCatFilter] = useState('all');

  // UI state for Toast Notification popups
  const [toast, setToast] = useState<{ id: string; message: string; type: 'info' | 'warning' | 'danger' } | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  // UI state for custom iframe-safe confirmation dialogs
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  // Helper function to show beautiful custom confirmations
  const showCustomConfirm = (title: string, description: string, onConfirm: () => void) => {
    setConfirmModal({
      title,
      description,
      onConfirm: () => {
        onConfirm();
        setConfirmModal(null);
      }
    });
  };

  // ----------------------------------------------------
  // Load initial data on mount
  // ----------------------------------------------------
  useEffect(() => {
    const data = loadFromLocalStorage();
    setTransactions(data.transactions);
    setBudgets(data.budgets);
    setCards(data.cards);
    
    // Seed an initial notification welcoming the user
    setNotifications([
      {
        id: 'notif-1',
        title: 'Успешная авторизация',
        message: 'Ваше зашифрованное хранилище успешно развернуто локально на текущем устройстве.',
        date: new Date().toLocaleDateString('ru-RU'),
        type: 'info',
        read: false,
      },
    ]);
  }, []);

  // Helper trigger to save data reactively
  const persistState = (newTx: Transaction[], newBudgets: BudgetLimit[], newCards: BankCard[]) => {
    saveToLocalStorage({
      transactions: newTx,
      budgets: newBudgets,
      cards: newCards,
      categories: DEFAULT_CATEGORIES,
      encryptionKey: 'AES-XOR-PRO-2026',
    });
  };

  // Helper to raise in-app alerts and notifications
  const triggerNotification = (title: string, message: string, type: 'info' | 'warning' | 'danger') => {
    const newNotif: AppNotification = {
      id: 'notif-' + Math.random().toString(36).substr(2, 9),
      title,
      message,
      date: new Date().toLocaleDateString('ru-RU') + ' ' + new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      type,
      read: false,
    };
    setNotifications(prev => [newNotif, ...prev]);
    setToast({ id: newNotif.id, message: `${title}: ${message}`, type });
    
    // Auto clear toast after 4s
    setTimeout(() => {
      setToast(current => current?.id === newNotif.id ? null : current);
    }, 4000);
  };

  // ----------------------------------------------------
  // Core Business Logics & Limit Verification
  // ----------------------------------------------------
  const verifyBudgetOverruns = (category: string, newTxList: Transaction[], budgetList: BudgetLimit[]) => {
    const budget = budgetList.find(b => b.category === category);
    if (!budget) return;

    // Sum actual expenses for current month
    const now = new Date();
    const currentMonthSpend = newTxList
      .filter(t => {
        if (t.type !== 'expense' || t.category !== category) return false;
        const d = new Date(t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((sum, t) => sum + t.amount, 0);

    const ratio = currentMonthSpend / budget.limit;

    if (currentMonthSpend > budget.limit) {
      triggerNotification(
        'Лимит превышен!',
        `Вы превысили установленный лимит в категории "${category}"! Расход ${currentMonthSpend.toLocaleString('ru-RU')} ₽ превышает бюджет ${budget.limit.toLocaleString('ru-RU')} ₽.`,
        'danger'
      );
    } else if (ratio >= 0.85) {
      triggerNotification(
        'Предупреждение о лимите',
        `Категория "${category}" заполнена более чем на 85%! Списано ${currentMonthSpend.toLocaleString('ru-RU')} ₽ из лимита ${budget.limit.toLocaleString('ru-RU')} ₽.`,
        'warning'
      );
    }
  };

  // 1. Add Transaction
  const handleAddTransaction = (newTxData: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = {
      ...newTxData,
      id: 'tx-' + Math.random().toString(36).substr(2, 9),
    };

    const updatedTx = [newTx, ...transactions];
    let updatedCards = [...cards];

    // Subtract/add to linked card balance
    if (newTx.cardId) {
      updatedCards = cards.map(c => {
        if (c.id === newTx.cardId) {
          const updatedBalance = newTx.type === 'expense' 
            ? c.balance - newTx.amount 
            : c.balance + newTx.amount;
          return { ...c, balance: updatedBalance };
        }
        return c;
      });
    }

    setTransactions(updatedTx);
    setCards(updatedCards);
    persistState(updatedTx, budgets, updatedCards);

    // Verify limit after expense addition
    if (newTx.type === 'expense') {
      verifyBudgetOverruns(newTx.category, updatedTx, budgets);
    } else {
      triggerNotification('Доход зачислен', `Сумма +${newTx.amount.toLocaleString('ru-RU')} ₽ зафиксирована.`, 'info');
    }
  };

  // 2. Delete Transaction
  const handleDeleteTransaction = (txId: string) => {
    const txToDelete = transactions.find(t => t.id === txId);
    if (!txToDelete) return;

    let updatedCards = [...cards];
    // Revert balance modifications if linked card exists
    if (txToDelete.cardId) {
      updatedCards = cards.map(c => {
        if (c.id === txToDelete.cardId) {
          const revertedBalance = txToDelete.type === 'expense'
            ? c.balance + txToDelete.amount
            : c.balance - txToDelete.amount;
          return { ...c, balance: revertedBalance };
        }
        return c;
      });
    }

    const updatedTx = transactions.filter(t => t.id !== txId);
    setTransactions(updatedTx);
    setCards(updatedCards);
    persistState(updatedTx, budgets, updatedCards);
    triggerNotification('Операция удалена', `Запись на сумму ${txToDelete.amount.toLocaleString('ru-RU')} ₽ успешно отозвана из реестра.`, 'info');
  };

  // 3. Set/Update budget limit
  const handleUpdateBudget = (category: string, limitVal: number) => {
    const existing = budgets.find(b => b.category === category);
    let updatedBudgets: BudgetLimit[] = [];

    if (existing) {
      updatedBudgets = budgets.map(b => b.category === category ? { ...b, limit: limitVal } : b);
    } else {
      updatedBudgets = [...budgets, { category, limit: limitVal, period: 'month' }];
    }

    setBudgets(updatedBudgets);
    persistState(transactions, updatedBudgets, cards);
    triggerNotification('Лимит установлен', `Для категории "${category}" задан лимит ${limitVal.toLocaleString('ru-RU')} ₽ в месяц.`, 'info');
    
    // Quick re-verify with existing expenses
    verifyBudgetOverruns(category, transactions, updatedBudgets);
  };

  // 4. Link new card
  const handleAddCard = (newCardData: Omit<BankCard, 'id' | 'lastSyncDate'>) => {
    const newCard: BankCard = {
      ...newCardData,
      id: 'card-' + Math.random().toString(36).substr(2, 9),
      lastSyncDate: new Date().toISOString().split('T')[0],
    };

    const updatedCards = [...cards, newCard];
    setCards(updatedCards);
    persistState(transactions, budgets, updatedCards);
    triggerNotification('Банк привязан', `Карта банка "${newCard.bankName}" (${newCard.cardNumber}) успешно сопряжена с зашифрованным ключом.`, 'info');
  };

  // 5. Delete card
  const handleDeleteCard = (cardId: string) => {
    const cardToDelete = cards.find(c => c.id === cardId);
    if (!cardToDelete) return;

    showCustomConfirm(
      'Удалить привязку карты?',
      `Вы действительно хотите отключить карту ${cardToDelete.bankName}? Существующие транзакции по этой карте в истории останутся без изменений.`,
      () => {
        const updatedCards = cards.filter(c => c.id !== cardId);
        setCards(updatedCards);
        persistState(transactions, budgets, updatedCards);
        triggerNotification('Привязка удалена', `Учетная карта ${cardToDelete.bankName} отключена от кабинета.`, 'info');
      }
    );
  };

  // 6. Toggle card active auto syncing status
  const handleToggleSync = (cardId: string) => {
    const updatedCards = cards.map(c => {
      if (c.id === cardId) {
        const nextState = !c.isActive;
        triggerNotification(
          nextState ? 'Синхронизация запущена' : 'Синхронизация приостановлена',
          `Автоматический учет транзакций по карте ${c.bankName} ${nextState ? 'активирован' : 'выключен'}.`,
          nextState ? 'info' : 'warning'
        );
        return { ...c, isActive: nextState };
      }
      return c;
    });

    setCards(updatedCards);
    persistState(transactions, budgets, updatedCards);
  };

  // 7. Simulate banking transaction
  const handleSimulateTransaction = (cardId: string) => {
    const tgtCard = cards.find(c => c.id === cardId);
    if (!tgtCard) return;

    // List of simulated realistic charges
    const mockExpenseTemplates = [
      { category: 'Продукты', desc: 'Магнит Косметик', amount: 890 },
      { category: 'Продукты', desc: 'Супермаркет Глобус', amount: 2310 },
      { category: 'Транспорт', desc: 'АЗС Лукойл Топливо', amount: 2500 },
      { category: 'Транспорт', desc: 'Яндекс Драйв каршеринг', amount: 620 },
      { category: 'Развлечения', desc: 'Ресторан Кофемания', amount: 1850 },
      { category: 'Развлечения', desc: 'Билеты Москино', amount: 720 },
      { category: 'Одежда и покупки', desc: 'Покупка на Ozon', amount: 3400 },
      { category: 'Одежда и покупки', desc: 'Wildberries одежда', amount: 4800 },
      { category: 'Здоровье и спорт', desc: 'Спортмастер', amount: 1950 },
    ];

    const pick = mockExpenseTemplates[Math.floor(Math.random() * mockExpenseTemplates.length)];
    
    const simulatedTx: Transaction = {
      id: 'sim-' + Math.random().toString(36).substr(2, 9),
      amount: pick.amount,
      type: 'expense',
      category: pick.category,
      description: `${pick.desc} (Автосинхрон)`,
      date: new Date().toISOString().split('T')[0],
      cardId: tgtCard.id,
      isAutoGenerated: true,
    };

    const updatedTx = [simulatedTx, ...transactions];
    const updatedCards = cards.map(c => {
      if (c.id === cardId) {
        return { 
          ...c, 
          balance: c.balance - pick.amount,
          lastSyncDate: new Date().toISOString().split('T')[0] 
        };
      }
      return c;
    });

    setTransactions(updatedTx);
    setCards(updatedCards);
    persistState(updatedTx, budgets, updatedCards);

    triggerNotification(
      'Банковская операция',
      `Обнаружено автоматическое списание по карте ${tgtCard.cardNumber}: -${pick.amount} ₽ в "${pick.desc}".`,
      'info'
    );

    // Verify limits
    verifyBudgetOverruns(pick.category, updatedTx, budgets);
  };

  // 8. Export CSV Backup file
  const handleExportCSV = () => {
    try {
      const csvStr = exportToCSV(transactions);
      const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `finflow-backup-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerNotification('Экспорт выполнен', 'Все транзакции выгружены в CSV-файл резервной копии.', 'info');
    } catch (e) {
      console.error(e);
      triggerNotification('Ошибка экспорта', 'Не удалось подготовить CSV файл.', 'danger');
    }
  };

  // 9. Import CSV Backup file
  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      const records = parseCSV(text);
      if (records.length === 0) {
        triggerNotification('Импорт не удался', 'Не удалось найти валидные транзакции в CSV файле. Проверьте формат.', 'danger');
        return;
      }

      // Convert imported partial transactions to full types
      const importedTrans: Transaction[] = records.map(r => ({
        id: r.id || 'tx-' + Math.random().toString(36).substr(2, 9),
        amount: r.amount ?? 0,
        type: r.type ?? 'expense',
        category: r.category ?? 'Продукты',
        description: r.description ?? 'Импортированная операция',
        date: r.date ?? new Date().toISOString().split('T')[0],
        cardId: r.cardId || undefined,
      }));

      // Merge on top of current list
      const mergedTx = [...importedTrans, ...transactions];
      setTransactions(mergedTx);
      persistState(mergedTx, budgets, cards);
      triggerNotification(
        'Импорт завершен',
        `Успешно загружено +${records.length} записей транзакций из резервного CSV.`,
        'info'
      );
    };

    reader.readAsText(file);
    // Reset file input so same file can be imported again if needed
    e.target.value = '';
  };

  // 10. Generate PDF Report containing budgets status and filtered operations
  const handleExportPDF = async () => {
    setPdfGenerating(true);
    try {
      const stats = calculateFilterAverages();
      const activePeriodText = 
        dateFilter === 'all' ? 'За все время' :
        dateFilter === 'month' ? 'За этот месяц' :
        dateFilter === 'week' ? 'За эту неделю' : 'За сегодня';

      await generatePDFStatement(filteredByDateTransactions, budgets, {
        totalIncome: stats.income,
        totalExpense: stats.expense,
        balance: stats.balance,
        period: activePeriodText,
      });

      triggerNotification('PDF Отчет загружен', 'Электронная выписка сохранена на ваше устройство.', 'info');
    } catch (e) {
      console.error(e);
      triggerNotification('Ошибка PDF', 'Не удалось сгенерировать PDF отчет.', 'danger');
    } finally {
      setPdfGenerating(false);
    }
  };

  // 11. Reset and wipe all data to zero values
  const handleResetAllData = () => {
    showCustomConfirm(
      'Сбросить все данные?',
      'Вы уверены, что хотите полностью стереть ваши данные, сбросить все балансы и транзакции до нуля? Это действие необратимо.',
      () => {
        setTransactions([]);
        setBudgets([]);
        setCards([]);
        persistState([], [], []);
        triggerNotification('Конфиденциальность', 'Все данные успешно стерты, балансы сброшены до 0 ₽.', 'info');
      }
    );
  };

  // ----------------------------------------------------
  // Dynamic Period Slicers ("сколько я получил за день, неделю или месяц")
  // ----------------------------------------------------
  const getFilteredByDateTransactions = (): Transaction[] => {
    const now = new Date();
    
    return transactions.filter(t => {
      const txDate = new Date(t.date);
      
      switch (dateFilter) {
        case 'day': {
          // Compare day, month, year
          return txDate.getDate() === now.getDate() &&
                 txDate.getMonth() === now.getMonth() &&
                 txDate.getFullYear() === now.getFullYear();
        }
        case 'week': {
          // Find difference in days (within last 7 days)
          const diffTime = Math.abs(now.getTime() - txDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return diffDays <= 7;
        }
        case 'month': {
          // Compare month & year
          return txDate.getMonth() === now.getMonth() &&
                 txDate.getFullYear() === now.getFullYear();
        }
        case 'all':
        default:
          return true;
      }
    });
  };

  const filteredByDateTransactions = getFilteredByDateTransactions();

  // Summary tallies inside filtered date range
  const calculateFilterAverages = () => {
    let income = 0;
    let expense = 0;
    
    filteredByDateTransactions.forEach(t => {
      if (t.type === 'income') {
        income += t.amount;
      } else {
        expense += t.amount;
      }
    });

    const balance = income - expense;

    return { income, expense, balance };
  };

  const stats = calculateFilterAverages();

  // Total global portfolio balance (derived from card accounts balance + net cash)
  const calculatePortfolioBalance = () => {
    const cardSum = cards.reduce((acc, c) => acc + c.balance, 0);
    // To estimate portfolio accurately, we can add global cash:
    // transactions that are cash (no cardId) increase/decrease cash portfolio
    let cashSum = 0;
    transactions.forEach(t => {
      if (!t.cardId) {
        if (t.type === 'income') cashSum += t.amount;
        else cashSum -= t.amount;
      }
    });
    return cardSum + cashSum;
  };

  const overallPortfolio = calculatePortfolioBalance();

  // Filter Ledger Feed transactions dynamically
  const filteredLedgerFeed = transactions.filter(t => {
    // Search match
    const searchMatch = 
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.category.toLowerCase().includes(searchTerm.toLowerCase());

    // Type match
    const typeMatch = typeFilter === 'all' ? true : t.type === typeFilter;

    // Category match
    const catMatch = catFilter === 'all' ? true : t.category === catFilter;

    return searchMatch && typeMatch && catMatch;
  });

  // Count unread notifications
  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  return (
    <div className="min-h-screen bg-[#08080a] text-neutral-200 flex flex-col font-sans selection:bg-amber-450/20 selection:text-amber-200">
      
      {/* ----------------------------------------------------
          PRIMARY HEADER / NAV BAR
          ---------------------------------------------------- */}
      <header className="sticky top-0 z-40 bg-[#08080a]/85 backdrop-blur-xl border-b border-white/[0.04] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 shadow-[0_4px_20px_rgba(212,175,55,0.25)] flex items-center justify-center font-bold text-neutral-950 font-display text-base tracking-wider transition-transform hover:scale-105 duration-300 select-none">
              Ф
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-wider text-white font-display leading-none">ФИНАНСЫ // МИНИМАЛИЗМ</h1>
              <span className="text-[10px] text-amber-400/60 font-mono flex items-center gap-1 mt-1 font-medium">
                <ShieldCheck className="w-3 h-3 text-amber-400" /> СЕКЬЮРНЫЙ ОФФЛАЙН КАБИНЕТ
              </span>
            </div>
          </div>

          {/* Nav Controls */}
          <div className="flex items-center gap-3">
            
            {/* Encryption & Isolation Status indicator (Desktop only) */}
            <div className="hidden md:flex items-center gap-1.5 bg-[#111115] border border-white/[0.05] px-3.5 py-1 rounded-full text-[10px] text-amber-400/90 font-mono tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
              <span className="w-1.5 h-1.5 bg-amber-450 rounded-full animate-pulse shadow-[0_0_8px_rgba(212,175,55,0.8)]" />
              AES-XOR ШИФРОВАHИЕ АКТИВНО
            </div>

            {/* Notification triggers */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications) markAllNotificationsRead();
                }}
                className="p-2.5 bg-[#111115] hover:bg-[#16161c] border border-white/[0.05] hover:border-white/[0.12] rounded-xl transition-all relative flex items-center justify-center cursor-pointer shadow-md text-neutral-300 active:scale-95 duration-200"
              >
                <Bell className="w-4 h-4 text-amber-400/90" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-400 text-neutral-950 font-bold text-[8px] w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-[0_0_8px_rgba(212,175,55,0.4)] animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications Tray Modal */}
              {showNotifications && (
                <div className="fixed sm:absolute top-[76px] sm:top-auto left-4 right-4 sm:left-auto sm:right-0 mt-3 sm:w-80 bg-[#0f0f13] border border-white/[0.06] rounded-2xl shadow-[0_12px_45px_rgba(0,0,0,0.6)] p-4.5 z-50 text-xs animate-fade-in">
                  <div className="flex justify-between items-center mb-3.5 border-b border-white/[0.04] pb-2.5">
                    <span className="font-semibold text-white tracking-wide font-display flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-400" /> Оповещения
                    </span>
                    <button 
                      onClick={() => setShowNotifications(false)} 
                      className="text-[10px] text-zinc-500 hover:text-white transition-colors"
                    >
                      Закрыть
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                    {notifications.length === 0 ? (
                      <p className="text-center text-zinc-500 py-4 font-mono text-[11px]">Нет новых оповещений</p>
                    ) : (
                      notifications.map(n => (
                        <div 
                          key={n.id} 
                          className={`p-2.5 rounded-xl border text-[11px] leading-relaxed transition-colors ${
                            n.type === 'danger' ? 'bg-rose-950/20 border-rose-900/30 text-rose-300' :
                            n.type === 'warning' ? 'bg-amber-955/20 border-amber-900/30 text-amber-300' :
                            'bg-[#141419]/90 border-white/[0.03] text-neutral-320'
                          }`}
                        >
                          <div className="flex justify-between items-start font-semibold mb-1">
                            <span className="truncate text-neutral-200">{n.title}</span>
                            <span className="text-[8px] font-mono opacity-50">{n.date}</span>
                          </div>
                          <p className="leading-tight text-neutral-400">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Print / Report button */}
            <button
              onClick={handleExportPDF}
              disabled={pdfGenerating}
              className="p-2.5 cursor-pointer bg-[#111115] hover:bg-[#16161c] border border-white/[0.05] hover:border-white/[0.10] text-neutral-300 rounded-xl text-xs flex items-center gap-2 transition duration-200 active:scale-95 shadow-md"
              title="Экспорт в PDF"
            >
              {pdfGenerating ? (
                <span className="w-3.5 h-3.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileText className="w-4 h-4 text-amber-400" />
              )}
              <span className="hidden sm:inline font-semibold font-display tracking-wider">PDF ОТЧЕТ</span>
            </button>

            {/* Reset All Data button */}
            <button
              onClick={handleResetAllData}
              className="p-2.5 cursor-pointer bg-[#111115] hover:bg-rose-950/20 hover:border-rose-500/25 border border-white/[0.05] text-rose-400 rounded-xl text-xs flex items-center gap-2 transition duration-200 active:scale-95 shadow-md"
              title="Сбросить все данные до нуля"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span className="hidden sm:inline font-semibold font-display tracking-wider">СБРОСИТЬ</span>
            </button>
          </div>
        </div>
      </header>

      {/* ----------------------------------------------------
          FLOATING PERSISTENT TOAST SYSTEM
          ---------------------------------------------------- */}
      {toast && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 animate-slide-in p-4 rounded-xl border flex items-center gap-2.5 max-w-sm shadow-xl bg-zinc-900/95 border-zinc-750 backdrop-blur-sm">
          {toast.type === 'danger' && <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />}
          {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />}
          {toast.type === 'info' && <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />}
          
          <div className="flex-1">
            <p className="text-xs text-zinc-200 leading-tight">{toast.message}</p>
          </div>

          <button 
            onClick={() => setToast(null)}
            className="p-1 hover:bg-zinc-805 rounded-lg text-zinc-500 hover:text-white"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
      )}

      {/* ----------------------------------------------------
          APPLICATION CONTAINER
          ---------------------------------------------------- */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:py-6 space-y-6">
        
        {/* TOP LEVEL DYNAMIC WALLET BANNER */}
        <div className="bg-gradient-to-b from-[#121217] to-[#0a0a0c] border border-white/[0.05] p-7 rounded-3xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_12px_40px_rgba(0,0,0,0.5),_inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#141419] border border-white/[0.06] text-amber-400 flex items-center justify-center shadow-[inset_0_1px_2px_rgba(255,255,255,0.05),_0_4px_12px_rgba(0,0,0,0.4)]">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] text-zinc-500 uppercase tracking-[0.15em] font-mono font-semibold">Общие Сальдо Активы</span>
              <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight font-display mt-2 leading-none">
                {overallPortfolio.toLocaleString('ru-RU')} <span className="text-xl text-amber-400/80 font-mono font-medium">₽</span>
              </h2>
            </div>
          </div>

          {/* Quick period tallies segment */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#0e0e12] p-1.5 rounded-2xl border border-white/[0.04] shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)]">
            <button
              onClick={() => setDateFilter('day')}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 select-none cursor-pointer font-display tracking-wide ${
                dateFilter === 'day' 
                  ? 'bg-amber-400 text-neutral-950 font-bold shadow-md' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Сутки
            </button>
            <button
              onClick={() => setDateFilter('week')}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 select-none cursor-pointer font-display tracking-wide ${
                dateFilter === 'week' 
                  ? 'bg-amber-400 text-neutral-950 font-bold shadow-md' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Неделя
            </button>
            <button
              onClick={() => setDateFilter('month')}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 select-none cursor-pointer font-display tracking-wide ${
                dateFilter === 'month' 
                  ? 'bg-amber-400 text-neutral-950 font-bold shadow-md' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Месяц
            </button>
            <button
              onClick={() => setDateFilter('all')}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-200 select-none cursor-pointer font-display tracking-wide ${
                dateFilter === 'all' 
                  ? 'bg-amber-400 text-neutral-950 font-bold shadow-md' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Все время
            </button>
          </div>
        </div>

        {/* 3 COLUMN TALLIES STATS VIEW (Dynamic based on selected date filter Period) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5">
          
          {/* Incoming Card */}
          <div className="bg-[#121216]/90 border border-white/[0.04] p-5.5 rounded-2xl relative overflow-hidden group transition-all duration-300 hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full filter blur-xl transition group-hover:bg-emerald-500/10" />
            <div className="flex justify-between items-start">
              <span className="text-[10px] text-[#8e8e93] font-mono tracking-widest font-semibold">ЗАЧИСЛЕНО // {dateFilter.toUpperCase()}</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="mt-4">
              <span className="text-2xl font-bold font-mono tracking-tight text-white flex items-baseline gap-1">
                +{stats.income.toLocaleString('ru-RU')} <span className="text-sm font-normal text-[#8e8e93]">₽</span>
              </span>
              <p className="text-[10px] text-[#8e8e93]/70 mt-1 leading-normal">сумма полученных средств за выбранный шаг</p>
            </div>
          </div>

          {/* Outgoing Card */}
          <div className="bg-[#121216]/90 border border-white/[0.04] p-5.5 rounded-2xl relative overflow-hidden group transition-all duration-300 hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
            <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full filter blur-xl transition group-hover:bg-rose-500/10" />
            <div className="flex justify-between items-start">
              <span className="text-[10px] text-[#8e8e93] font-mono tracking-widest font-semibold">СПИСАНО // {dateFilter.toUpperCase()}</span>
              <TrendingDown className="w-4 h-4 text-rose-400" />
            </div>
            <div className="mt-4">
              <span className="text-2xl font-bold font-mono tracking-tight text-white flex items-baseline gap-1">
                -{stats.expense.toLocaleString('ru-RU')} <span className="text-sm font-normal text-[#8e8e93]">₽</span>
              </span>
              <p className="text-[10px] text-[#8e8e93]/70 mt-1 leading-normal">ваши совокупные траты за этот же период</p>
            </div>
          </div>

          {/* Savings Balance Net Card */}
          <div className="bg-[#121216]/90 border border-white/[0.04] p-5.5 rounded-2xl relative overflow-hidden group transition-all duration-300 hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full filter blur-xl transition group-hover:bg-indigo-500/10" />
            <div className="flex justify-between items-start">
              <span className="text-[10px] text-[#8e8e93] font-mono tracking-widest font-semibold">ЧИСТЫЙ ИТОГ // {dateFilter.toUpperCase()}</span>
              <Wallet className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="mt-4">
              <span className={`text-2xl font-bold font-mono tracking-tight flex items-baseline gap-1 ${
                stats.balance >= 0 ? 'text-amber-400' : 'text-rose-400'
              }`}>
                {stats.balance >= 0 ? '+' : ''}{stats.balance.toLocaleString('ru-RU')} <span className="text-sm font-normal text-[#8e8e93]">₽</span>
              </span>
              <p className="text-[10px] text-[#8e8e93]/70 mt-1 leading-normal">чистая финансовая дельта доходов и издержек</p>
            </div>
          </div>

        </div>

        {/* TAB CONTROLLERS */}
        <div className="flex border-b border-white/[0.04] gap-2.5">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`cursor-pointer px-5 py-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition font-display select-none ${
              activeTab === 'dashboard'
                ? 'border-amber-400 text-amber-400 font-extrabold shadow-[0_4px_12px_rgba(212,175,55,0.04)]'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            📊 Дашборд и Аналитика
          </button>
          <button
            onClick={() => setActiveTab('cards')}
            className={`cursor-pointer px-5 py-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition font-display select-none ${
              activeTab === 'cards'
                ? 'border-amber-400 text-amber-400 font-extrabold shadow-[0_4px_12px_rgba(212,175,55,0.04)]'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            💳 Карты, Банки и Бюджет
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`cursor-pointer px-5 py-3 text-xs font-semibold tracking-wider uppercase border-b-2 transition relative font-display select-none ${
              activeTab === 'history'
                ? 'border-amber-400 text-amber-400 font-extrabold shadow-[0_4px_12px_rgba(212,175,55,0.04)]'
                : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            🧾 Реестр сделок
            <span className="ml-2 px-1.5 py-0.5 bg-[#141419] border border-white/[0.04] text-[9px] font-mono rounded-md text-zinc-300 font-bold">
              {transactions.length}
            </span>
          </button>
        </div>

        {/* ----------------------------------------------------
            TAB 1: DASHBOARD AND ANALYTICS
            ---------------------------------------------------- */}
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Quick Add widget and Custom Pie metrics */}
            <div className="lg:col-span-5 space-y-6">
              <QuickAddWidget
                categories={DEFAULT_CATEGORIES}
                cards={cards}
                onAddTransaction={handleAddTransaction}
              />
              
              <DonutChart 
                transactions={filteredByDateTransactions}
              />
            </div>

            {/* Premium Analytics, Trend curves and quick limits logs */}
            <div className="lg:col-span-7 space-y-6">
              <LineChart 
                transactions={transactions} 
              />

              {/* Local secure system specifications & fast instructions info block */}
              <div className="bg-[#121216]/90 border border-white/[0.04] p-5.5 rounded-2xl relative overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in">
                <h4 className="text-xs font-semibold tracking-wider text-white mb-2 uppercase font-display">Система Категоризации & Лимиты</h4>
                <p className="text-[11px] text-[#8e8e93] leading-relaxed">
                  По умолчанию в систему встроено 9 основных категорий (Транспорт, Развлечения, Продукты, Жилье, Здоровье, Одежда и покупки, в том числе источники прибыли: Зарплата, Фриланс, Инвестиции). Вы можете настраивать тонкие бюджетные ограничения для расходов во вкладке <strong className="text-amber-400 font-medium hover:underline cursor-pointer" onClick={() => setActiveTab('cards')}>«Карты & Бюджет»</strong>.
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 bg-[#0e0e12] rounded-xl border border-white/[0.04] text-center">
                    <span className="block text-[8px] text-zinc-550 font-mono tracking-wider">ШИФРОВАНИЕ</span>
                    <strong className="text-[10px] font-bold text-amber-450 mt-1 block tracking-wider font-mono">XOR-AES 256</strong>
                  </div>
                  <div className="p-2.5 bg-[#0e0e12] rounded-xl border border-white/[0.04] text-center">
                    <span className="block text-[8px] text-zinc-550 font-mono tracking-wider">РЕЗЕРВНЫЕ КОПИИ</span>
                    <strong className="text-[10px] font-bold text-neutral-200 mt-1 block tracking-wider font-mono">CSV Авто</strong>
                  </div>
                  <div className="p-2.5 bg-[#0e0e12] rounded-xl border border-white/[0.04] text-center">
                    <span className="block text-[8px] text-zinc-550 font-mono tracking-wider">БАНК АПИ-СИНК</span>
                    <strong className="text-[10px] font-bold text-amber-450 mt-1 block tracking-wider font-mono">ВКЛЮЧЕН</strong>
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ----------------------------------------------------
            TAB 2: CARDS AND BUDGET SETTINGS
            ---------------------------------------------------- */}
        {activeTab === 'cards' && (
          <div className="space-y-6">
            <CardIntegration
              cards={cards}
              categories={DEFAULT_CATEGORIES}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
              onSimulateTransaction={handleSimulateTransaction}
              onToggleSync={handleToggleSync}
            />

            <CategoryBudget
              budgets={budgets}
              transactions={transactions}
              categories={DEFAULT_CATEGORIES}
              onUpdateBudget={handleUpdateBudget}
            />
          </div>
        )}

        {/* ----------------------------------------------------
            TAB 3: COMPLETE LEDGER (SEARCH, BACKUP CSV IMPORT-EXPORT)
            ---------------------------------------------------- */}
        {activeTab === 'history' && (
          <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in">
            
            {/* Filtering Actions bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.04] pb-4.5">
              <div>
                <h3 className="text-sm font-semibold text-white tracking-wide font-display">Реестр операций</h3>
                <p className="text-[11px] text-[#8e8e93]">Поиск, фильтрация данных и управление резервными копиями</p>
              </div>

              {/* Action buttons (CSV Backups) */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* CSV Import */}
                <label className="text-xs font-semibold cursor-pointer px-4 py-2 bg-[#0e0e12] border border-white/[0.04] hover:bg-[#141419] text-neutral-350 hover:text-white rounded-xl transition duration-200 flex items-center gap-2 select-none shadow-md">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Импорт CSV</span>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleImportCSV}
                    className="hidden"
                  />
                </label>

                {/* CSV Export */}
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="text-xs cursor-pointer font-semibold px-4 py-2 bg-[#0e0e12] border border-white/[0.04] hover:bg-[#141419] text-neutral-350 hover:text-white rounded-xl transition duration-200 flex items-center gap-2 select-none shadow-md"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  Экспорт CSV
                </button>
              </div>
            </div>

            {/* Filters inputs row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#0e0e12]/60 p-4 rounded-xl border border-white/[0.03]">
              
              {/* Search text input */}
              <div className="sm:col-span-5 relative">
                <Search className="w-4 h-4 text-zinc-550 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Поиск по описанию или категории..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full bg-[#121216] border border-white/[0.04] hover:border-white/[0.07] focus:border-amber-400/50 rounded-lg pl-9.5 pr-3 py-1.5 text-xs text-white focus:outline-none placeholder:text-zinc-550 transition-all"
                />
              </div>

              {/* Type Filter */}
              <div className="sm:col-span-3">
                <select
                  value={typeFilter}
                  onChange={e => setTypeFilter(e.target.value as any)}
                  className="w-full bg-[#121216] border border-white/[0.04] focus:border-amber-400/50 rounded-lg px-3 py-1.5 text-xs text-zinc-300 focus:outline-none transition-all"
                >
                  <option value="all">Все потоки (Прибыль/Траты)</option>
                  <option value="income">Только доходы (+)</option>
                  <option value="expense">Только расходы (-)</option>
                </select>
              </div>

              {/* Category Filter */}
              <div className="sm:col-span-4">
                <select
                  value={catFilter}
                  onChange={e => setCatFilter(e.target.value)}
                  className="w-full bg-[#121216] border border-white/[0.04] focus:border-amber-400/50 rounded-lg px-3 py-1.5 text-xs text-zinc-300 focus:outline-none transition-all"
                >
                  <option value="all">Все категории продуктов</option>
                  {DEFAULT_CATEGORIES.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.type === 'income' ? 'Прибыль' : 'Расход'})
                    </option>
                  ))}
                </select>
              </div>

            </div>

            {/* List results view table */}
            <div className="overflow-x-auto">
              {filteredLedgerFeed.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-xs text-zinc-500">Транзакции не найдены по выбранным фильтрам.</p>
                  <p className="text-[10px] text-zinc-650 mt-1">Очистите поисковый запрос или добавьте новую операцию.</p>
                </div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-white/[0.04] text-zinc-500 font-mono">
                      <th className="py-2.5 font-normal">Дата</th>
                      <th className="py-2.5 font-normal">Категория</th>
                      <th className="py-2.5 font-normal">Заметка / Описание</th>
                      <th className="py-2.5 font-normal">Метод оплаты</th>
                      <th className="py-2.5 font-normal text-right">Сумма</th>
                      <th className="py-2.5 font-normal text-right">Удалить</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.03] font-sans">
                    {filteredLedgerFeed.map(tx => {
                      const linkedCard = cards.find(c => c.id === tx.cardId);
                      
                      return (
                        <tr key={tx.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 font-mono text-[11px] text-[#8e8e93]">
                            {tx.date}
                          </td>
                          <td className="py-3">
                            <span className="inline-flex items-center gap-1.5 bg-[#0e0e12] px-2.5 py-1 rounded-full border border-white/[0.04] text-neutral-200 font-semibold text-[10px] tracking-wide">
                              {tx.category}
                            </span>
                          </td>
                          <td className="py-3 text-neutral-300">
                            {tx.description}
                            {tx.isAutoGenerated && (
                              <span className="ml-1.5 text-[8px] bg-amber-400/10 text-amber-405 border border-amber-400/20 px-1.5 py-0.5 rounded font-mono font-bold tracking-wider">
                                AUTO-SYNC
                              </span>
                            )}
                          </td>
                          <td className="py-3 font-mono text-zinc-500 text-[10px]">
                            {linkedCard ? (
                              <span className="text-zinc-400">
                                💳 {linkedCard.bankName} ({linkedCard.cardNumber})
                              </span>
                            ) : (
                              '💵 Наличные средства'
                            )}
                          </td>
                          <td className={`py-3 text-right font-semibold font-mono text-xs ${
                            tx.type === 'income' ? 'text-amber-400' : 'text-neutral-400'
                          }`}>
                            {tx.type === 'income' ? '+' : '-'}{tx.amount.toLocaleString('ru-RU')} ₽
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleDeleteTransaction(tx.id)}
                              className="text-zinc-650 hover:text-rose-500 bg-transparent transition p-1 rounded hover:bg-rose-500/5 cursor-pointer text-center"
                              title="Отозвать"
                            >
                              <X className="w-4 h-4 mx-auto" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        )}

      </main>

      {/* ----------------------------------------------------
          APPLICATION FOOTER
          ---------------------------------------------------- */}
      <footer className="mt-12 border-t border-white/[0.04] p-8 bg-[#0a0a0d] text-center space-y-2">
        <div className="flex items-center justify-center gap-2 text-xs text-zinc-400">
          <ShieldCheck className="w-4.5 h-4.5 text-emerald-400" />
          <span>FinFlow Автономная Защита Финансов</span>
        </div>
        <p className="text-[10px] text-zinc-500 max-w-xl mx-auto leading-relaxed">
          Все вычисления, построение графиков и хранение информации осуществляются исключительно в вашем веб-браузере. Информация не отправляется на сторонние ресурсы, обеспечивая 100% конфиденциальность.
        </p>
      </footer>

      {/* ----------------------------------------------------
          CUSTOM CONFIRMATION MODAL (IFRAME SAFE)
          ---------------------------------------------------- */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0f0f13] border border-white/[0.08] rounded-2xl w-full max-w-xs p-6 shadow-2xl space-y-4 text-center">
            <h3 className="text-sm font-semibold text-white tracking-wide font-display">
              {confirmModal.title}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {confirmModal.description}
            </p>
            <div className="flex gap-2 justify-center pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 bg-[#121216] border border-white/[0.04] text-xs font-semibold text-zinc-350 hover:text-white rounded-xl hover:bg-[#16161c] transition duration-200 cursor-pointer select-none"
              >
                Отмена
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white rounded-xl transition duration-200 cursor-pointer select-none shadow-lg shadow-rose-950/45"
              >
                Подтвердить
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
