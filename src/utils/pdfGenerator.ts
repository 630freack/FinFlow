/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import { Transaction, BudgetLimit } from '../types';

/**
 * Generates a clean custom PDF statement for the user.
 * Renders into an offscreen canvas to avoid Cyrillic encoding problems in basic jsPDF Helvetica.
 */
export async function generatePDFStatement(
  transactions: Transaction[],
  budgets: BudgetLimit[],
  stats: {
    totalIncome: number;
    totalExpense: number;
    balance: number;
    period: string;
  }
): Promise<void> {
  const canvas = document.createElement('canvas');
  // standard A4 ratio: 595 x 842 points. At high resolution (2x):
  canvas.width = 1200;
  canvas.height = 1700;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#0f172a'; // Slate-900 (dark minimalist background)
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Border Accent
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top header geometric decoration
  ctx.fillStyle = '#10b981'; // Emerald 500
  ctx.fillRect(60, 60, 4, 80);

  // Logo / Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('FINFLOW // ОЧЕТ СДЕЛКИ', 80, 95);

  ctx.fillStyle = '#64748b'; // Slate 500
  ctx.font = '16px sans-serif';
  ctx.fillText(`ПЕРИОД: ${stats.period.toUpperCase()}`, 80, 125);
  ctx.fillText(`ДАТА ЭКСПОРТА: ${new Date().toLocaleDateString('ru-RU')}`, 80, 145);

  // Visual divider
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 180);
  ctx.lineTo(canvas.width - 60, 180);
  ctx.stroke();

  // Draw Financial Summary Cards
  const cardWidth = 330;
  const cardHeight = 130;
  const cardsX = [60, 435, 810];
  const cardY = 220;

  // Total Balance Card
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(cardsX[0], cardY, cardWidth, cardHeight, 12);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.font = '14px sans-serif';
  ctx.fillText('ТЕКУЩИЙ БАЛАНС', cardsX[0] + 25, cardY + 40);
  ctx.fillStyle = '#10b981'; // green
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${stats.balance.toLocaleString('ru-RU')} ₽`, cardsX[0] + 25, cardY + 90);

  // Total Income Card
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(cardsX[1], cardY, cardWidth, cardHeight, 12);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.font = '14px sans-serif';
  ctx.fillText('СУММА ДОХОДОВ', cardsX[1] + 25, cardY + 40);
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`+${stats.totalIncome.toLocaleString('ru-RU')} ₽`, cardsX[1] + 25, cardY + 90);

  // Total Expense Card
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(cardsX[2], cardY, cardWidth, cardHeight, 12);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.font = '14px sans-serif';
  ctx.fillText('СУММА РАСХОДОВ', cardsX[2] + 25, cardY + 40);
  ctx.fillStyle = '#f43f5e'; // rose
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`-${stats.totalExpense.toLocaleString('ru-RU')} ₽`, cardsX[2] + 25, cardY + 90);

  // Draw Recent Transactions Table
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px sans-serif';
  ctx.fillText('СТАТИСТИКА ТРАНЗАКЦИЙ (ПОСЛЕДНИЕ)', 60, 420);

  // Table Headers
  const tableY = 460;
  const rowHeight = 45;
  const cols = [60, 200, 420, 680, 950]; // Custom sizes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(60, tableY, canvas.width - 120, rowHeight);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('ДАТА', cols[0] + 15, tableY + 28);
  ctx.fillText('КАТЕГОРИЯ', cols[1] + 15, tableY + 28);
  ctx.fillText('ОПИСАНИЕ', cols[2] + 15, tableY + 28);
  ctx.fillText('ТИП', cols[3] + 15, tableY + 28);
  ctx.fillText('СУММА', cols[4] + 15, tableY + 28);

  // Draw rows
  const limitRows = 16;
  const recentTx = transactions.slice(0, limitRows);

  recentTx.forEach((tx, index) => {
    const y = tableY + rowHeight + index * rowHeight;
    ctx.fillStyle = index % 2 === 0 ? '#131d31' : '#0f172a';
    ctx.fillRect(60, y, canvas.width - 120, rowHeight);

    // Row lines
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, y + rowHeight);
    ctx.lineTo(canvas.width - 60, y + rowHeight);
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    ctx.fillText(tx.date, cols[0] + 15, y + 28);
    ctx.fillText(tx.category, cols[1] + 15, y + 28);
    
    // Elide long description
    const desc = tx.description.length > 25 ? tx.description.substring(0, 23) + '..' : tx.description;
    ctx.fillText(desc || '—', cols[2] + 15, y + 28);

    if (tx.type === 'income') {
      ctx.fillStyle = '#10b981';
      ctx.fillText('Доход', cols[3] + 15, y + 28);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`+${tx.amount.toLocaleString('ru-RU')} ₽`, cols[4] + 15, y + 28);
    } else {
      ctx.fillStyle = '#f43f5e';
      ctx.fillText('Расход', cols[3] + 15, y + 28);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`-${tx.amount.toLocaleString('ru-RU')} ₽`, cols[4] + 15, y + 28);
    }
  });

  // Footer metadata
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, canvas.height - 110);
  ctx.lineTo(canvas.width - 60, canvas.height - 110);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '13px sans-serif';
  ctx.fillText('Данные сохранены локально в зашифрованном хранилище FinFlow. Нет передачи данных на внешние сервера.', 60, canvas.height - 75);
  ctx.fillText('Сформировано автоматически в веб-приложении © 2026 Личные Финансы.', 60, canvas.height - 50);

  // Save via jsPDF
  const reportImg = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF('p', 'pt', [595, 842]);
  pdf.addImage(reportImg, 'PNG', 0, 0, 595, 842);
  pdf.save(`finflow-report-${new Date().toISOString().split('T')[0]}.pdf`);
}
