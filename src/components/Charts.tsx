/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Transaction } from '../types';

interface ChartProps {
  transactions: Transaction[];
  themeColors?: Record<string, string>;
}

// Polar converter for safe SVG Pie slices
function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeArc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  
  return [
    'M', start.x, start.y,
    'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y,
  ].join(' ');
}

// ----------------------------------------------------
// Component 1: Minimal Donut Circle Chart
// ----------------------------------------------------
export const DonutChart: React.FC<ChartProps> = ({ transactions }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Group expense transactions by category
  const expenseTransactions = transactions.filter(t => t.type === 'expense');
  const totalExpense = expenseTransactions.reduce((acc, t) => acc + t.amount, 0);

  const categoryMap: Record<string, { amount: number; color: string }> = {};
  
  // Custom palettes for categories
  const categoryPresetColors: Record<string, string> = {
    'Продукты': '#f59e0b', // amber
    'Транспорт': '#3b82f6', // blue
    'Развлечения': '#8b5cf6', // purple
    'Жилье и ЖКХ': '#10b981', // emerald
    'Здоровье и спорт': '#ef4444', // red
    'Одежда и покупки': '#ec4899', // pink
  };

  expenseTransactions.forEach(t => {
    const color = categoryPresetColors[t.category] || '#94a3b8';
    if (!categoryMap[t.category]) {
      categoryMap[t.category] = { amount: 0, color };
    }
    categoryMap[t.category].amount += t.amount;
  });

  const categoriesData = Object.entries(categoryMap).map(([name, data]) => ({
    name,
    amount: data.amount,
    color: data.color,
    percentage: totalExpense > 0 ? (data.amount / totalExpense) * 100 : 0,
  })).sort((a, b) => b.amount - a.amount);

  // Calculate starting and ending angles for SVG segments
  let accumulatedAngle = 0;
  const segments = categoriesData.map((cat, idx) => {
    const angleSize = (cat.percentage / 100) * 360;
    const startAngle = accumulatedAngle;
    const endAngle = accumulatedAngle + angleSize;
    accumulatedAngle = endAngle;

    return {
      ...cat,
      startAngle,
      endAngle,
      index: idx,
    };
  });

  return (
    <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl flex flex-col md:flex-row gap-6 items-center shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in font-sans">
      {/* Visual Circle Area */}
      <div className="relative w-48 h-48 flex-shrink-0 flex items-center justify-center">
        {totalExpense === 0 ? (
          <div className="text-center">
            <div className="w-36 h-36 border border-dashed border-white/[0.04] rounded-full flex items-center justify-center text-zinc-500 text-xs font-mono">
              Нет расходов
            </div>
          </div>
        ) : (
          <>
            <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
              {segments.map((seg, i) => {
                // Let's create an arc segment
                // If 100%, draw complete circle
                const isFull = seg.percentage >= 99.9;
                const pathData = isFull 
                  ? describeArc(100, 100, 70, 0, 359.9)
                  : describeArc(100, 100, 70, seg.startAngle, seg.endAngle);

                const isHovered = hoveredIndex === i;

                return (
                  <path
                    key={i}
                    d={pathData}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHovered ? 22 : 14}
                    strokeLinecap="round"
                    className="transition-all duration-300 cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] text-[#8e8e93] font-mono tracking-wider uppercase">Расход</span>
              <span className="text-lg font-bold text-white tracking-tight font-mono">
                {hoveredIndex !== null 
                  ? `${segments[hoveredIndex].percentage.toFixed(0)}%`
                  : `${totalExpense.toLocaleString('ru-RU')} ₽`
                }
              </span>
              <span className="text-[9px] text-[#8e8e93] max-w-[100px] text-center truncate italic">
                {hoveredIndex !== null ? segments[hoveredIndex].name : 'Общий'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Categories Legend Panel */}
      <div className="flex-1 w-full space-y-3">
        <h4 className="text-xs text-zinc-400 font-mono tracking-wider uppercase mb-1">Категории расходов</h4>
        {segments.length === 0 ? (
          <p className="text-xs text-zinc-500">Добавьте транзакции для визуализации данных.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {segments.map((seg, idx) => (
              <div 
                key={idx}
                className={`p-2.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                  hoveredIndex === idx 
                    ? 'bg-[#1a1a23] border-white/[0.08]' 
                    : 'bg-[#0e0e12]/60 border-white/[0.03] hover:bg-[#0e0e12]'
                }`}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span 
                      className="w-2 h-2 rounded-full block" 
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="font-semibold text-neutral-200 text-xs truncate max-w-[100px] font-sans">
                      {seg.name}
                    </span>
                  </div>
                  <div className="text-right text-xs">
                    <span className="text-white font-mono font-bold block">
                      {seg.amount.toLocaleString('ru-RU')} ₽
                    </span>
                    <span className="text-[9px] text-[#8e8e93] font-mono font-semibold block">
                      {seg.percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


// ----------------------------------------------------
// Component 2: High-contrast Line Trend Chart
// ----------------------------------------------------
export const LineChart: React.FC<ChartProps> = ({ transactions }) => {
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  // Group transactions in the last 7 distinct active days
  const lastDaysMap: Record<string, { date: string; income: number; expense: number }> = {};
  
  // Sort transactions by date ascending
  const sortedTx = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  // Grab last 10 dates that have transaction activities or fill the last 10 calendar days
  const daysToShow = 10;
  for (let i = daysToShow - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    lastDaysMap[dateStr] = {
      date: new Date(dateStr).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
      income: 0,
      expense: 0,
    };
  }

  // Populate map with matching active transaction sums
  sortedTx.forEach(t => {
    if (lastDaysMap[t.date]) {
      if (t.type === 'income') {
        lastDaysMap[t.date].income += t.amount;
      } else {
        lastDaysMap[t.date].expense += t.amount;
      }
    }
  });

  const chartData = Object.values(lastDaysMap);

  // Find max value for graphing scaling bounds
  const maxVal = Math.max(
    ...chartData.map(d => Math.max(d.income, d.expense)), 
    5000 // default minimum bound so chart isn't squashed empty
  );

  // Draw pure SVG heights and vectors
  const width = 600;
  const height = 180;
  const paddingLeft = 60;
  const paddingRight = 20;
  const paddingTop = 15;
  const paddingBottom = 25;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Calculate points
  const points = chartData.map((d, index) => {
    const x = paddingLeft + (index / (chartData.length - 1)) * chartWidth;
    // Map bounds (bottom to top inversed)
    const yExpense = paddingTop + chartHeight - (d.expense / maxVal) * chartHeight;
    const yIncome = paddingTop + chartHeight - (d.income / maxVal) * chartHeight;
    return { x, yExpense, yIncome, ...d };
  });

  // Polyline strings builder
  const expensePointsStr = points.map(p => `${p.x},${p.yExpense}`).join(' ');
  const incomePointsStr = points.map(p => `${p.x},${p.yIncome}`).join(' ');

  return (
    <div className="bg-[#121216]/90 border border-white/[0.04] p-6 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] animate-fade-in font-sans">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h4 className="text-xs text-zinc-400 font-mono tracking-wider uppercase">Динамика расходов и доходов</h4>
          <span className="text-[10px] text-[#8e8e93]">Показаны последние {daysToShow} дней баланса</span>
        </div>
        <div className="flex gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 bg-amber-400 inline-block rounded" />
            <span className="text-zinc-300">Доходы</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-1 bg-[#8e8e93] inline-block rounded" />
            <span className="text-zinc-300">Расходы</span>
          </div>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
          {/* Horizontal Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
            const y = paddingTop + ratio * chartHeight;
            const gridVal = maxVal * (1 - ratio);
            return (
              <g key={i} className="opacity-30">
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={width - paddingRight} 
                  y2={y} 
                  stroke="rgba(255, 255, 255, 0.06)" 
                  strokeDasharray="4,4" 
                />
                <text 
                  x={paddingLeft - 10} 
                  y={y + 4} 
                  fill="#8e8e93" 
                  fontSize="8" 
                  textAnchor="end"
                  fontFamily="monospace"
                >
                  {Math.round(gridVal).toLocaleString('ru-RU')}
                </text>
              </g>
            );
          })}

          {/* Date Labels bottom axis */}
          {points.map((p, index) => (
            <text
              key={index}
              x={p.x}
              y={height - 6}
              fill="#8e8e93"
              fontSize="8"
              textAnchor="middle"
              className="text-[8px] font-mono"
            >
              {p.date}
            </text>
          ))}

          {/* Smooth shading polygons */}
          <path
            d={`M ${points[0].x} ${paddingTop + chartHeight} L ${expensePointsStr} L ${points[points.length - 1].x} ${paddingTop + chartHeight} Z`}
            fill="url(#expenseGrad)"
            opacity="0.08"
          />
          <path
            d={`M ${points[0].x} ${paddingTop + chartHeight} L ${incomePointsStr} L ${points[points.length - 1].x} ${paddingTop + chartHeight} Z`}
            fill="url(#incomeGrad)"
            opacity="0.1"
          />

          {/* Gradients declaration */}
          <defs>
            <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8e8e93" />
              <stop offset="100%" stopColor="#8e8e93" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Lines paths */}
          <polyline
            fill="none"
            stroke="#8e8e93"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={expensePointsStr}
          />
          <polyline
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={incomePointsStr}
          />

          {/* Hover interactive vertical highlights */}
          {points.map((p, index) => (
            <g key={index}>
              {/* Invisible interactive zone bar */}
              <rect
                x={p.x - ((width - paddingLeft - paddingRight) / daysToShow) / 2}
                y={paddingTop}
                width={(width - paddingLeft - paddingRight) / daysToShow}
                height={chartHeight}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPointIdx(index)}
                onMouseLeave={() => setHoveredPointIdx(null)}
              />

              {hoveredPointIdx === index && (
                <>
                  <line
                    x1={p.x}
                    y1={paddingTop}
                    x2={p.x}
                    y2={paddingTop + chartHeight}
                    stroke="rgba(255, 255, 255, 0.15)"
                    strokeWidth="1"
                    strokeDasharray="2,2"
                    pointerEvents="none"
                  />
                  {/* Expense Dot indicator */}
                  <circle
                    cx={p.x}
                    cy={p.yExpense}
                    r="4"
                    className="fill-zinc-400 stroke-zinc-950 stroke-2"
                    pointerEvents="none"
                  />
                  {/* Income Dot indicator */}
                  <circle
                    cx={p.x}
                    cy={p.yIncome}
                    r="4"
                    className="fill-amber-400 stroke-zinc-950 stroke-2"
                    pointerEvents="none"
                  />
                </>
              )}
            </g>
          ))}
        </svg>
      </div>

      {/* Floating tooltip metrics panel for selected day */}
      <div className="mt-3 min-h-[44px] bg-[#0e0e12] rounded-xl px-4 py-2.5 flex items-center justify-between border border-white/[0.03] font-mono text-[11px] text-zinc-300">
        {hoveredPointIdx !== null ? (
          <>
            <span className="text-zinc-400 text-[10px]">
              Выбранная дата: <strong className="text-white font-medium">{chartData[hoveredPointIdx].date}</strong>
            </span>
            <div className="flex gap-4 text-[10px]">
              <span className="text-amber-400 font-bold">
                Входящие: +{chartData[hoveredPointIdx].income.toLocaleString('ru-RU')} ₽
              </span>
              <span className="text-zinc-400">
                Исходящие: -{chartData[hoveredPointIdx].expense.toLocaleString('ru-RU')} ₽
              </span>
            </div>
          </>
        ) : (
          <span className="text-zinc-500 w-full text-center text-[10px]">
            Наведите на точки графика для получения ежедневной детальной сводки
          </span>
        )}
      </div>
    </div>
  );
};
