'use client';

import React, { useState, useEffect } from 'react';
import { FoodLog, getAllFoodLogs } from '@/lib/db';
import { Language, translations } from '@/lib/translations';
import { Trash2, Edit3, ChevronDown, ChevronUp, Calendar, Check, Plus } from 'lucide-react';

interface HistoryTabProps {
  userId: string;
  dailyGoal: number;
  isMockMode: boolean;
  lang: Language;
  onLogsChanged: () => void;
}

export default function HistoryTab({
  userId,
  dailyGoal,
  isMockMode,
  lang,
  onLogsChanged,
}: HistoryTabProps) {
  const t = translations[lang] || translations.en;

  const [allLogs, setAllLogs] = useState<FoodLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Manual Editing States
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);
  const [editingItems, setEditingItems] = useState<any[]>([]);
  const [editingTotalCal, setEditingTotalCal] = useState<number>(0);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const logs = await getAllFoodLogs(userId);
      setAllLogs(logs);
      
      // Auto-expand the first date
      if (logs.length > 0) {
        const uniqueDates = Array.from(new Set(logs.map(l => l.log_date)));
        setExpandedDates(prev => ({ [uniqueDates[0]]: true, ...prev }));
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [userId, isMockMode]);

  // Group logs by date
  const logsByDate: Record<string, FoodLog[]> = {};
  allLogs.forEach(log => {
    if (!logsByDate[log.log_date]) {
      logsByDate[log.log_date] = [];
    }
    logsByDate[log.log_date].push(log);
  });

  // Helper to format date header with multi-lingual translations
  const formatDateHeader = (dateStr: string) => {
    const today = new Date().toLocaleDateString('en-CA');
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA');

    if (dateStr === today) {
      return lang === 'uz' ? 'Bugun' : lang === 'ru' ? 'Сегодня' : 'Today';
    }
    if (dateStr === yesterday) {
      return lang === 'uz' ? 'Kecha' : lang === 'ru' ? 'Вчера' : 'Yesterday';
    }

    const date = new Date(dateStr + 'T00:00:00');
    // For standard dates, format nicely based on locale lang
    const localeCode = lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-US';
    return date.toLocaleDateString(localeCode, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const toggleDate = (dateStr: string) => {
    setExpandedDates(prev => ({
      ...prev,
      [dateStr]: !prev[dateStr],
    }));
  };

  const handleDeleteLog = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(t.confirmDeleteLog)) return;
    const { deleteFoodLog } = await import('@/lib/db');
    const success = await deleteFoodLog(id);
    if (success) {
      fetchHistory();
      onLogsChanged();
    }
  };

  const startEditLog = (log: FoodLog, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingLog(log);
    setEditingItems([...log.parsed_items]);
    setEditingTotalCal(log.total_calories);
  };

  const handleEditItemChange = (index: number, field: string, value: string | number) => {
    const updated = [...editingItems];
    if (field === 'calories') {
      updated[index].calories = Math.max(0, Number(value));
    } else {
      updated[index].item = String(value);
    }
    setEditingItems(updated);
    setEditingTotalCal(updated.reduce((sum, item) => sum + item.calories, 0));
  };

  const handleAddEditItem = () => {
    setEditingItems([...editingItems, { item: 'New Item', calories: 100 }]);
    setEditingTotalCal(editingTotalCal + 100);
  };

  const handleRemoveEditItem = (index: number) => {
    const updated = editingItems.filter((_, i) => i !== index);
    setEditingItems(updated);
    setEditingTotalCal(updated.reduce((sum, item) => sum + item.calories, 0));
  };

  const saveEditedLog = async () => {
    if (!editingLog) return;
    const { updateFoodLog } = await import('@/lib/db');
    
    const updated = await updateFoodLog(editingLog.id, editingItems, editingTotalCal);
    if (updated) {
      setEditingLog(null);
      fetchHistory();
      onLogsChanged();
    } else {
      alert('Failed to update log.');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 max-w-5xl mx-auto px-4 py-16 flex flex-col items-center justify-center text-[var(--muted-text)] gap-3 bg-[var(--background)]">
        <div className="w-8 h-8 border-2 border-accent/25 border-t-accent rounded-full animate-spin" />
        <span className="text-sm font-semibold tracking-tight">Loading history...</span>
      </div>
    );
  }

  const sortedDates = Object.keys(logsByDate).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  return (
    <div className="flex-1 max-w-5xl mx-auto px-4 py-8 space-y-6 w-full">
      <div className="flex items-center gap-2 mb-2">
        <Calendar className="text-accent" size={20} />
        <h2 className="text-2xl font-extrabold tracking-tight">{t.historyHeader}</h2>
      </div>

      {sortedDates.length === 0 ? (
        <div className="border border-dashed border-[var(--card-border)] bg-[var(--card-bg)]/40 rounded-3xl p-16 text-center text-[var(--muted-text)] text-sm leading-relaxed">
          {t.noHistory}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedDates.map(dateStr => {
            const dayLogs = logsByDate[dateStr];
            const dayTotal = dayLogs.reduce((sum, log) => sum + log.total_calories, 0);
            const isExpanded = !!expandedDates[dateStr];
            const pct = Math.min(100, Math.round((dayTotal / dailyGoal) * 100));
            const isOver = dayTotal > dailyGoal;

            return (
              <div 
                key={dateStr}
                className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all"
              >
                {/* Date Group header panel */}
                <div 
                  onClick={() => toggleDate(dateStr)}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-[var(--muted-bg)]/20 transition-all select-none"
                >
                  <div className="flex-1 space-y-2">
                    <h3 className="font-extrabold text-base tracking-tight">{formatDateHeader(dateStr)}</h3>
                    {/* Progress ratio line */}
                    <div className="w-full max-w-xs bg-[var(--card-border)] h-1.5 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${pct}%` }} 
                        className={`h-full rounded-full transition-all duration-500 ${
                          isOver ? 'bg-red-500' : 'bg-accent'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6">
                    <div className="text-right">
                      <span className="text-sm font-extrabold text-[var(--foreground)]">{dayTotal} kkal</span>
                      <span className="text-[9px] text-[var(--muted-text)] font-extrabold uppercase tracking-widest block mt-1">
                        {t.pctOfGoal.replace('{pct}', String(pct)).replace('{goal}', String(dailyGoal))}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[var(--muted-text)]">
                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Day Logs */}
                {isExpanded && (
                  <div className="border-t border-[var(--card-border)] bg-[var(--muted-bg)]/10 divide-y divide-[var(--card-border)] px-5 py-2">
                    {dayLogs.map(log => {
                      const isLogDetailsExpanded = expandedLogId === log.id;
                      return (
                        <div key={log.id} className="py-4">
                          <div 
                            onClick={() => setExpandedLogId(isLogDetailsExpanded ? null : log.id)}
                            className="flex items-start justify-between cursor-pointer hover:text-accent transition-all"
                          >
                            <div className="flex-1 pr-4">
                              <p className="text-sm font-semibold tracking-tight text-[var(--foreground)] leading-relaxed">{log.raw_input}</p>
                              <p className="text-[10px] text-[var(--muted-text)] font-semibold mt-1 uppercase tracking-wider">
                                {t.logTimePrefix} {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>

                            <div className="flex items-center gap-4 shrink-0 mt-0.5">
                              <span className="text-xs font-bold text-accent bg-accent/10 border border-accent/25 px-2.5 py-0.5 rounded-lg">
                                {log.total_calories} kkal
                              </span>
                              
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={(e) => startEditLog(log, e)}
                                  className="p-1.5 text-[var(--muted-text)] hover:text-accent hover:bg-accent/10 rounded-lg transition-all cursor-pointer"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  onClick={(e) => handleDeleteLog(log.id, e)}
                                  className="p-1.5 text-[var(--muted-text)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Expanded list details */}
                          {isLogDetailsExpanded && (
                            <div className="mt-3 pl-4 border-l-2 border-accent/25 space-y-2 bg-[var(--card-bg)] p-3.5 rounded-xl border border-[var(--card-border)] shadow-inner">
                              <span className="text-[9px] uppercase font-extrabold tracking-widest text-[var(--muted-text)] block mb-1">
                                {t.parsedBreakdown}
                              </span>
                              {log.parsed_items.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center text-xs">
                                  <span className="font-medium text-[var(--foreground)]">{item.item}</span>
                                  <span className="font-bold text-[var(--muted-text)] bg-[var(--muted-bg)] border border-[var(--card-border)] px-2 py-0.5 rounded">{item.calories} kkal</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Editing Dialog Modal */}
      {editingLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden">
            
            <div className="px-6 py-5 border-b border-[var(--card-border)] flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold">{t.overrideTitle}</h4>
                <p className="text-[10px] text-[var(--muted-text)] mt-1 truncate max-w-sm font-semibold uppercase tracking-wider">
                  &ldquo;{editingLog.raw_input}&rdquo;
                </p>
              </div>
              <button
                onClick={() => setEditingLog(null)}
                className="text-[10px] uppercase font-bold tracking-wider hover:bg-[var(--muted-bg)] px-3 py-1.5 rounded-xl border border-[var(--card-border)] transition-all cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[300px] overflow-y-auto">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)]">
                {t.parsedBreakdown}
              </label>
              
              <div className="space-y-3">
                {editingItems.map((item, idx) => (
                  <div key={idx} className="flex gap-3 items-center">
                    <input
                      type="text"
                      value={item.item}
                      onChange={(e) => handleEditItemChange(idx, 'item', e.target.value)}
                      placeholder={t.overrideItemName}
                      className="flex-1 bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-accent"
                    />
                    <input
                      type="number"
                      value={item.calories}
                      onChange={(e) => handleEditItemChange(idx, 'calories', e.target.value)}
                      placeholder={t.overrideCalories}
                      className="w-24 bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl px-3 py-2 text-xs text-right focus:outline-none focus:border-accent"
                    />
                    <button
                      onClick={() => handleRemoveEditItem(idx)}
                      className="p-2 text-red-500 hover:bg-red-500/10 rounded-xl transition-all cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddEditItem}
                className="w-full py-2.5 bg-[var(--muted-bg)] hover:bg-[var(--card-border)] border border-dashed border-[var(--card-border)] text-[10px] font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus size={12} />
                {t.btnAddItem}
              </button>

              <div className="pt-4 border-t border-[var(--card-border)] flex items-center justify-between">
                <span className="text-xs font-bold">{t.overrideCalories} (Total):</span>
                <input
                  type="number"
                  value={editingTotalCal}
                  onChange={(e) => setEditingTotalCal(Math.max(0, Number(e.target.value)))}
                  className="w-28 bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl px-3 py-2 text-xs text-right font-bold text-accent focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-[var(--muted-bg)] border-t border-[var(--card-border)] flex justify-end gap-3">
              <button
                onClick={() => setEditingLog(null)}
                className="px-4 py-2 hover:bg-[var(--card-border)] text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer border border-[var(--card-border)] bg-[var(--card-bg)]"
              >
                {t.btnCancel}
              </button>
              <button
                onClick={saveEditedLog}
                className="px-6 py-2 bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Check size={16} />
                {t.btnSaveChanges}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
