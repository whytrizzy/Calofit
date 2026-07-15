'use client';

import React from 'react';
import { LogOut, User, Sparkles, Sun, Moon, MessageCircle } from 'lucide-react';
import { Language, translations } from '@/lib/translations';

interface HeaderProps {
  lang: Language;
  setLang: (lang: Language) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  userEmail: string;
  isMockMode: boolean;
  activeTab: 'dashboard' | 'history' | 'settings' | 'chat';
  setActiveTab: (tab: 'dashboard' | 'history' | 'settings' | 'chat') => void;
  onSignOut: () => void;
}

export default function Header({
  lang,
  setLang,
  theme,
  setTheme,
  userEmail,
  isMockMode,
  activeTab,
  setActiveTab,
  onSignOut,
}: HeaderProps) {
  const t = translations[lang] || translations.en;

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  return (
    <header className="w-full glass-panel border-b border-[var(--glass-border)] sticky top-0 z-30 transition-all select-none">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        
        {/* Brand logo */}
        <div className="flex items-center gap-2 font-bold text-lg cursor-pointer" onClick={() => setActiveTab('dashboard')}>
          <div className="w-8.5 h-8.5 bg-accent/15 rounded-xl flex items-center justify-center text-accent shadow-sm border border-accent/20">
            <Sparkles size={18} className="animate-pulse" />
          </div>
          <span className="tracking-tight font-extrabold bg-gradient-to-r from-[var(--foreground)] via-accent to-[var(--foreground)] bg-clip-text text-transparent">
            {t.appName}
          </span>
          {isMockMode && (
            <span className="text-[9px] tracking-wider uppercase font-extrabold bg-amber-500/10 text-amber-600 border border-amber-500/25 px-1.5 py-0.5 rounded-md dark:text-amber-400">
              {t.mockMode}
            </span>
          )}
        </div>

        {/* Desktop Tabs Navigation */}
        <nav className="hidden md:flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-accent/10 text-accent border border-accent/20'
                : 'border border-transparent hover:bg-[var(--muted-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            {t.dashboard}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'history'
                ? 'bg-accent/10 text-accent border border-accent/20'
                : 'border border-transparent hover:bg-[var(--muted-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            {t.history}
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'chat'
                ? 'bg-accent/10 text-accent border border-accent/20'
                : 'border border-transparent hover:bg-[var(--muted-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            <MessageCircle size={13} />
            {t.chat}
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-accent/10 text-accent border border-accent/20'
                : 'border border-transparent hover:bg-[var(--muted-bg)] text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            {t.profile}
          </button>
        </nav>

        {/* Global Controls: Language, Theme, & User menu */}
        <div className="flex items-center gap-4">
          
          {/* Minimalist Language Switcher */}
          <div className="flex items-center bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-0.5 text-[10px] font-bold">
            {(['uz', 'en', 'ru'] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-2 py-1 rounded-lg uppercase transition-all cursor-pointer ${
                  lang === l
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Theme Toggler */}
          <button
            onClick={toggleTheme}
            className="p-2 border border-[var(--card-border)] bg-[var(--card-bg)] hover:bg-[var(--muted-bg)] rounded-xl text-[var(--muted-text)] hover:text-[var(--foreground)] transition-all cursor-pointer"
            title="Toggle Light/Dark Theme"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          {/* User Signout info menu */}
          <div className="flex items-center gap-2">
            <div className="hidden lg:flex items-center gap-1.5 text-[10px] uppercase font-bold text-[var(--muted-text)] bg-[var(--muted-bg)] border border-[var(--card-border)] px-2.5 py-1.5 rounded-xl">
              <User size={11} className="text-accent" />
              <span className="max-w-[100px] truncate">{userEmail}</span>
            </div>
            
            <button
              onClick={onSignOut}
              title={isMockMode ? t.resetMock : t.signOut}
              className="p-2 text-[var(--muted-text)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all cursor-pointer border border-[var(--card-border)] bg-[var(--card-bg)]"
            >
              <LogOut size={16} />
            </button>
          </div>

        </div>

      </div>
    </header>
  );
}
