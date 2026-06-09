/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StorageData, Transaction, BudgetLimit, BankCard, FinanceCategory } from '../types';

// Default categories
export const DEFAULT_CATEGORIES: FinanceCategory[] = [
  { id: 'cat-prods', name: 'Продукты', icon: 'ShoppingBag', color: '#f59e0b', type: 'expense' },
  { id: 'cat-trans', name: 'Транспорт', icon: 'Car', color: '#3b82f6', type: 'expense' },
  { id: 'cat-fun', name: 'Развлечения', icon: 'Film', color: '#8b5cf6', type: 'expense' },
  { id: 'cat-home', name: 'Жилье и ЖКХ', icon: 'Home', color: '#10b981', type: 'expense' },
  { id: 'cat-health', name: 'Здоровье и спорт', icon: 'Heart', color: '#ef4444', type: 'expense' },
  { id: 'cat-shopping', name: 'Одежда и покупки', icon: 'Shirt', color: '#ec4899', type: 'expense' },
  { id: 'cat-salary', name: 'Зарплата', icon: 'Briefcase', color: '#10b981', type: 'income' },
  { id: 'cat-freelance', name: 'Фриланс', icon: 'Laptop', color: '#6366f1', type: 'income' },
  { id: 'cat-invest', name: 'Инвестиции', icon: 'TrendingUp', color: '#06b6d4', type: 'income' },
];

// Pre-populated default cards
export const DEFAULT_CARDS: BankCard[] = [];

// Pre-populated default budgets
export const DEFAULT_BUDGETS: BudgetLimit[] = [];

// Pre-populated realistic transactions over the last 30 days
const makePastDate = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};

export const DEFAULT_TRANSACTIONS: Transaction[] = [];

const LOCAL_STORAGE_KEY = 'finflow_encrypted_data';
const CRYPTO_PASS = 'FinFlowObfuscationSecretKey2026';

/**
 * Super lightweight XOR + Base64 dynamic encryption mechanism.
 * Keeps standard JSON entirely unreadable in localStorage browser panels.
 */
function encrypt(text: string, key: string): string {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i) ^ key.charCodeAt(i % key.length);
    result += String.fromCharCode(charCode);
  }
  return btoa(unescape(encodeURIComponent(result)));
}

function decrypt(text: string, key: string): string {
  try {
    const raw = decodeURIComponent(escape(atob(text)));
    let result = '';
    for (let i = 0; i < raw.length; i++) {
      const charCode = raw.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      result += String.fromCharCode(charCode);
    }
    return result;
  } catch (e) {
    console.error('Error during decryption: ', e);
    return text; // Fallback to raw string if decryption fails
  }
}

/**
 * Loads and decrypts application data from localStorage.
 */
export function loadFromLocalStorage(): StorageData {
  const encStr = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!encStr) {
    // Return default pre-seeded state
    const defaultData: StorageData = {
      transactions: DEFAULT_TRANSACTIONS,
      budgets: DEFAULT_BUDGETS,
      cards: DEFAULT_CARDS,
      categories: DEFAULT_CATEGORIES,
      encryptionKey: 'AES-XOR-PRO-2026',
    };
    saveToLocalStorage(defaultData);
    return defaultData;
  }

  try {
    const decStr = decrypt(encStr, CRYPTO_PASS);
    const parsed = JSON.parse(decStr) as StorageData;
    
    // Ensure essential arrays exist
    if (!parsed.transactions) parsed.transactions = [];
    if (!parsed.budgets) parsed.budgets = [];
    if (!parsed.cards) parsed.cards = [];
    if (!parsed.categories) parsed.categories = DEFAULT_CATEGORIES;
    
    return parsed;
  } catch (error) {
    console.error('Failed to parse decrypted values:', error);
    return {
      transactions: DEFAULT_TRANSACTIONS,
      budgets: DEFAULT_BUDGETS,
      cards: DEFAULT_CARDS,
      categories: DEFAULT_CATEGORIES,
      encryptionKey: 'AES-XOR-PRO-2026',
    };
  }
}

/**
 * Encrypts and saves application data to localStorage.
 */
export function saveToLocalStorage(data: StorageData): void {
  try {
    const rawStr = JSON.stringify(data);
    const encStr = encrypt(rawStr, CRYPTO_PASS);
    localStorage.setItem(LOCAL_STORAGE_KEY, encStr);
  } catch (error) {
    console.error('Failed to encrypt/save data:', error);
  }
}

/**
 * Generates CSV string of transactions for backup export.
 */
export function exportToCSV(transactions: Transaction[]): string {
  const headers = ['ID', 'Тип', 'Сумма (₽)', 'Категория', 'Описание', 'Дата', 'ID Карты'];
  const rows = transactions.map((t) => [
    t.id,
    t.type === 'income' ? 'Доход' : 'Расход',
    t.amount.toString(),
    t.category,
    t.description.replace(/"/g, '""'),
    t.date,
    t.cardId || '',
  ]);

  const csvContent = [headers, ...rows]
    .map((e) => e.map((val) => `"${val}"`).join(','))
    .join('\n');

  return '\uFEFF' + csvContent; // Include UTF-8 BOM so Excel opens Cyrilics correctly
}

/**
 * Parses import CSV string back to Transaction structures.
 */
export function parseCSV(csvText: string): Partial<Transaction>[] {
  try {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length <= 1) return [];

    // Skip the first BOM marker if present in the first cell
    const parsedTransactions: Partial<Transaction>[] = [];

    // Simple robust CSV line parser
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
      const cells = matches.map(c => c.replace(/^"|"$/g, '').trim());

      if (cells.length >= 6) {
        const typeRu = cells[1];
        const amount = parseFloat(cells[2]);
        const category = cells[3];
        const description = cells[4];
        const date = cells[5];
        const cardId = cells[6] || undefined;

        if (isNaN(amount) || !category || !date) continue;

        parsedTransactions.push({
          id: 'imported-' + Math.random().toString(36).substr(2, 9),
          type: typeRu === 'Доход' ? 'income' : 'expense',
          amount,
          category,
          description: description || '',
          date,
          cardId,
        });
      }
    }

    return parsedTransactions;
  } catch (e) {
    console.error('Failed to parse CSV file:', e);
    return [];
  }
}
