'use client';

import React, { useState, useRef } from 'react';
import { FoodLog, FoodLogItem } from '@/lib/db';
import { Language, translations } from '@/lib/translations';
import { mockParseFood } from '@/lib/mockParser';
import { 
  Plus, Trash2, Edit3, Loader2, Check, AlertCircle, 
  Sparkles, ChevronDown, ChevronUp, Image as ImageIcon, Camera, X 
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface DashboardTabProps {
  userId: string;
  dailyGoal: number;
  foodLogs: FoodLog[];
  isMockMode: boolean;
  lang: Language;
  onLogsChanged: () => void;
}

export default function DashboardTab({
  userId,
  dailyGoal,
  foodLogs,
  isMockMode,
  lang,
  onLogsChanged,
}: DashboardTabProps) {
  const t = translations[lang] || translations.en;

  const [logMode, setLogMode] = useState<'text' | 'photo'>('text');
  const [input, setInput] = useState('');
  
  // Photo states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [photoComments, setPhotoComments] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  // State for expanded logs
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // State for manual editing modal
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);
  const [editingItems, setEditingItems] = useState<FoodLogItem[]>([]);
  const [editingTotalCal, setEditingTotalCal] = useState<number>(0);

  // Calculate stats
  const totalConsumed = foodLogs.reduce((sum, log) => sum + log.total_calories, 0);
  const remaining = dailyGoal - totalConsumed;
  const isOverGoal = remaining < 0;

  // SVG Progress Ring calculations
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.min(100, Math.max(0, (totalConsumed / dailyGoal) * 100));
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Quick chips
  const suggestions = [
    t.textPlaceholder.split(',')[0] || '2 eggs',
    lang === 'uz' ? '1 bo‘lak pizza va koka kola' : lang === 'ru' ? 'Пицца и кола' : 'Cheese pizza and coke',
    lang === 'uz' ? 'Grilda pishgan tovuq va guruch' : lang === 'ru' ? 'Куриная грудка и рис' : 'Grilled chicken and rice',
    lang === 'uz' ? 'Banan va bodomli yogurt' : lang === 'ru' ? 'Йогурт с бананом' : 'Greek yogurt with banana'
  ];

  const handleSuggestionClick = (text: string) => {
    setInput(text);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg(t.invalidFileType);
      return;
    }
    setSelectedFile(file);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onloadend = () => {
      const resultStr = reader.result as string;
      setImagePreview(resultStr);
      setBase64Data(resultStr);
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const clearPhoto = () => {
    setSelectedFile(null);
    setImagePreview(null);
    setBase64Data(null);
    setPhotoComments('');
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLogMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (logMode === 'text' && !input.trim()) return;
    if (logMode === 'photo' && !base64Data) {
      setErrorMsg(t.noImageSelected);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const todayStr = new Date().toLocaleDateString('en-CA');

    try {
      let parsedItems: FoodLogItem[] = [];
      let totalCalories = 0;
      const rawText = logMode === 'text' ? input : (photoComments || 'Uploaded photo log');

      if (isMockMode) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        
        if (logMode === 'photo') {
          parsedItems = [
            { item: lang === 'uz' ? 'Grile tovuq va salat' : lang === 'ru' ? 'Салат с курицей гриль' : 'Grilled Chicken Salad', calories: 380 },
            { item: lang === 'uz' ? 'Zaytun moyi sousi' : lang === 'ru' ? 'Заправка оливковым маслом' : 'Olive oil dressing', calories: 90 },
            { item: lang === 'uz' ? 'Suxariklar' : lang === 'ru' ? 'Гренки' : 'Garlic croutons', calories: 50 }
          ];
        } else {
          parsedItems = mockParseFood(input);
        }
        totalCalories = parsedItems.reduce((sum, item) => sum + item.calories, 0);
      } else {
        const payload: any = {
          userId,
          dateStr: todayStr
        };

        if (logMode === 'text') {
          payload.rawInput = input;
        } else {
          payload.image = base64Data;
          payload.rawInput = photoComments;
        }

        const res = await fetch('/api/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || 'Failed to parse food.');
        }

        parsedItems = data.parsedItems;
        totalCalories = data.totalCalories;
      }

      if (parsedItems.length === 0) {
        setErrorMsg(t.noFoodDetected);
        setLoading(false);
        return;
      }

      const { addFoodLog } = await import('@/lib/db');
      const savedLog = await addFoodLog(userId, rawText, parsedItems, totalCalories, todayStr);

      if (savedLog) {
        setInput('');
        clearPhoto();
        setSuccessMsg(t.successLogged.replace('{cal}', String(totalCalories)));
        onLogsChanged();

        const isGoalAchieved = totalConsumed + totalCalories >= dailyGoal && totalConsumed < dailyGoal;
        if (isGoalAchieved) {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.65 }
          });
        }
      } else {
        throw new Error('Database write error.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Analysis error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLog = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(t.confirmDeleteLog)) return;
    const { deleteFoodLog } = await import('@/lib/db');
    const success = await deleteFoodLog(id);
    if (success) {
      onLogsChanged();
    }
  };

  const startEditLog = (log: FoodLog, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingLog(log);
    setEditingItems([...log.parsed_items]);
    setEditingTotalCal(log.total_calories);
  };

  const handleEditItemChange = (index: number, field: keyof FoodLogItem, value: string | number) => {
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
      onLogsChanged();
    } else {
      alert('Failed to save manual changes.');
    }
  };

  return (
    <div className="flex-1 max-w-5xl mx-auto px-4 py-8 space-y-8 w-full">

      {/* Progress Metric Section */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl p-8 shadow-md">
        
        {/* SVG Progress Circle */}
        <div className="md:col-span-4 flex justify-center relative select-none">
          <svg className="w-44 h-44 transform -rotate-90">
            <circle
              cx="88"
              cy="88"
              r={radius}
              stroke="var(--card-border)"
              strokeWidth="9"
              fill="transparent"
            />
            <circle
              cx="88"
              cy="88"
              r={radius}
              stroke="var(--color-accent)"
              strokeWidth="9"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-3xl font-extrabold tracking-tight">{totalConsumed}</span>
            <span className="text-[10px] text-[var(--muted-text)] font-extrabold uppercase tracking-widest mt-1">
              / {dailyGoal} kkal
            </span>
          </div>
        </div>

        {/* Stats and Info description */}
        <div className="md:col-span-8 space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">{t.todayBudget}</h2>
            <p className="text-[var(--muted-text)] text-sm leading-relaxed mt-1">
              {t.budgetDesc}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-4">
              <span className="block text-[9px] uppercase font-bold text-[var(--muted-text)] tracking-wider">{t.goal}</span>
              <span className="text-base font-extrabold mt-1 block">{dailyGoal} kkal</span>
            </div>
            
            <div className="bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-4">
              <span className="block text-[9px] uppercase font-bold text-[var(--muted-text)] tracking-wider">{t.logged}</span>
              <span className="text-base font-extrabold mt-1 block">{totalConsumed} kkal</span>
            </div>

            <div className={`border rounded-2xl p-4 transition-all ${
              isOverGoal 
                ? 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400' 
                : 'bg-teal-500/10 border-teal-500/20 text-teal-600 dark:text-teal-400'
            }`}>
              <span className="block text-[9px] uppercase font-bold tracking-wider">
                {isOverGoal ? t.overBudget : t.remaining}
              </span>
              <span className="text-base font-extrabold mt-1 block">
                {Math.abs(remaining)} kkal
              </span>
            </div>
          </div>
        </div>

      </section>

      {/* Main Logging Console */}
      <section className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl p-6 shadow-md space-y-6">
        
        {/* Tab Toggle between Text Input and Photo Capture */}
        <div className="flex justify-between items-center border-b border-[var(--card-border)] pb-4">
          <h3 className="text-base font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="text-accent animate-pulse" size={16} />
            {logMode === 'text' ? t.logFoodHeader : t.photoHeader}
          </h3>

          <div className="flex bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-0.5 text-xs font-bold shadow-sm">
            <button
              type="button"
              onClick={() => { setLogMode('text'); setErrorMsg(null); }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                logMode === 'text' ? 'bg-accent text-white' : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>{t.textMode}</span>
            </button>
            <button
              type="button"
              onClick={() => { setLogMode('photo'); setErrorMsg(null); }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                logMode === 'photo' ? 'bg-accent text-white' : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
              }`}
            >
              <ImageIcon size={14} />
              <span>{t.photoMode}</span>
            </button>
          </div>
        </div>

        {/* Input Forms */}
        <form onSubmit={handleLogMeal} className="space-y-4">
          {logMode === 'text' ? (
            /* Text Mode */
            <div className="space-y-4">
              <textarea
                required
                rows={3}
                placeholder={t.textPlaceholder}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-4 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all resize-none disabled:opacity-50"
              />
              
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSuggestionClick(s)}
                    className="text-xs bg-[var(--muted-bg)] hover:bg-[var(--card-border)] text-[var(--muted-text)] hover:text-[var(--foreground)] border border-[var(--card-border)] px-3 py-1.5 rounded-full transition-all cursor-pointer font-medium"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Photo Mode Upload Panel */
            <div className="space-y-4">
              {!imagePreview ? (
                /* Drag Drop Box */
                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px] ${
                    dragActive 
                      ? 'border-accent bg-accent/5' 
                      : 'border-[var(--card-border)] hover:border-accent bg-[var(--muted-bg)]/40 hover:bg-[var(--muted-bg)]'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="w-12 h-12 rounded-full bg-accent/15 flex items-center justify-center text-accent mb-3">
                    <Camera size={22} />
                  </div>
                  <span className="text-xs font-bold tracking-tight block mb-1">
                    {t.photoDropzone}
                  </span>
                  <span className="text-[10px] text-[var(--muted-text)] max-w-sm">
                    {t.photoSupported}
                  </span>
                </div>
              ) : (
                /* Image preview and scan animation line */
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                  
                  {/* Photo with scanline element */}
                  <div className="sm:col-span-5 relative rounded-2xl overflow-hidden border border-[var(--card-border)] aspect-square bg-[var(--muted-bg)] max-w-[240px] mx-auto sm:mx-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={imagePreview} 
                      alt="Uploaded food plate" 
                      className="w-full h-full object-cover" 
                    />
                    
                    {loading && (
                      /* Upscale scan line overlay */
                      <div className="absolute inset-x-0 h-1 text-accent z-10 scan-line" />
                    )}

                    <button
                      type="button"
                      onClick={clearPhoto}
                      disabled={loading}
                      className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-black text-white hover:text-red-500 rounded-full transition-all cursor-pointer border border-white/20"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  {/* Comment context side box */}
                  <div className="sm:col-span-7 space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">
                        {lang === 'uz' ? 'Izoh qo‘shish (ixtiyoriy)' : lang === 'ru' ? 'Добавить комментарий (опционально)' : 'Add comments or detail adjustments (Optional)'}
                      </label>
                      <textarea
                        rows={3}
                        disabled={loading}
                        value={photoComments}
                        onChange={(e) => setPhotoComments(e.target.value)}
                        placeholder={lang === 'uz' ? 'Masalan: Men ushbu salatga zaytun moyi qo‘shdim...' : lang === 'ru' ? 'Например: Я добавил оливковое масло в салат...' : 'E.g., I added olive oil dressing, or estimated portion count...'}
                        className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-3.5 text-xs focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold rounded-2xl flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 text-xs font-semibold rounded-2xl flex items-center gap-2">
              <Check size={14} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex justify-end pt-2 border-t border-[var(--card-border)]">
            <button
              type="submit"
              disabled={loading || (logMode === 'text' && !input.trim()) || (logMode === 'photo' && !base64Data)}
              className="bg-accent hover:bg-accent-hover text-white text-sm font-semibold rounded-2xl px-6 py-3 shrink-0 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {logMode === 'text' ? t.btnAnalyzing : t.uploadingPhoto}
                </>
              ) : (
                <>
                  <Plus size={16} />
                  {logMode === 'text' ? t.btnLogMeal : t.btnAnalyzePhoto}
                </>
              )}
            </button>
          </div>

        </form>
      </section>

      {/* Logs Feed */}
      <section className="space-y-4">
        <h3 className="text-base font-extrabold tracking-tight">{t.todayLogs}</h3>

        {foodLogs.length === 0 ? (
          <div className="border border-dashed border-[var(--card-border)] bg-[var(--card-bg)]/40 rounded-3xl p-12 text-center text-[var(--muted-text)] text-sm leading-relaxed">
            {t.noLogsToday}
          </div>
        ) : (
          <div className="space-y-3.5">
            {foodLogs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              return (
                <div 
                  key={log.id} 
                  className="premium-card rounded-2xl shadow-sm overflow-hidden"
                >
                  {/* Summary row */}
                  <div 
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="p-4.5 flex items-center justify-between cursor-pointer hover:bg-[var(--muted-bg)]/40 transition-all select-none"
                  >
                    <div className="flex-1 pr-4">
                      <p className="text-sm font-semibold tracking-tight text-[var(--foreground)] line-clamp-1">{log.raw_input}</p>
                      <p className="text-[10px] text-[var(--muted-text)] font-semibold mt-1 uppercase tracking-wider">
                        {t.logTimePrefix} {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-xs font-bold text-accent bg-accent/10 border border-accent/20 px-3 py-1 rounded-xl">
                        {log.total_calories} kkal
                      </span>
                      
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => startEditLog(log, e)}
                          title="Override or Edit Items"
                          className="p-1.5 text-[var(--muted-text)] hover:text-accent hover:bg-accent/10 rounded-lg transition-all cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteLog(log.id, e)}
                          title="Delete Log"
                          className="p-1.5 text-[var(--muted-text)] hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                        <span className="text-[var(--muted-text)] ml-0.5">
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Items */}
                  {isExpanded && (
                    <div className="px-5 pb-5 pt-1 border-t border-[var(--card-border)] bg-[var(--muted-bg)]/15 divide-y divide-[var(--card-border)]">
                      <div className="text-[10px] font-bold text-[var(--muted-text)] uppercase tracking-wider py-2">
                        {t.parsedBreakdown}
                      </div>
                      {log.parsed_items.map((item, idx) => (
                        <div key={idx} className="py-3 flex justify-between items-center text-xs">
                          <span className="text-[var(--foreground)] font-medium">{item.item}</span>
                          <span className="text-[10px] text-[var(--muted-text)] font-extrabold bg-[var(--muted-bg)] border border-[var(--card-border)] px-2.5 py-1 rounded-lg">
                            {item.calories} kkal
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Override Modal */}
      {editingLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-scale-up">
            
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
                      <Trash2 size={15} />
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
                <Check size={14} />
                {t.btnSaveChanges}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
