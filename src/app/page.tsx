'use client';

import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured, isMockModeEnabled } from '@/lib/supabase';
import { getUserProfile, UserProfile, getFoodLogs, FoodLog } from '@/lib/db';
import { Language, translations } from '@/lib/translations';
import Auth from '@/components/Auth';
import Header from '@/components/Header';
import DashboardTab from '@/components/DashboardTab';
import HistoryTab from '@/components/HistoryTab';
import SettingsTab from '@/components/SettingsTab';
import ChatTab from '@/components/ChatTab';
import { Sparkles, Calendar, Settings, MessageCircle } from 'lucide-react';

/**
 * Returns YYYY-MM-DD formatted date string in the target timezone
 */
function getLocalDateString(timezoneStr: string = 'UTC'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezoneStr,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  } catch (e) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date());
  }
}

export default function Home() {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [todayLogs, setTodayLogs] = useState<FoodLog[]>([]);
  
  // Language & Theme State
  const [lang, setLang] = useState<Language>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'settings' | 'chat'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [isMockMode, setIsMockMode] = useState(false);
  const [isConfigError, setIsConfigError] = useState(false);

  // Helper translations dictionary
  const t = translations[lang] || translations.en;

  // 1. Language & Theme Initialization (including Tashkent Auto-Dark Mode)
  useEffect(() => {
    // A. Language Init
    const storedLang = window.localStorage.getItem('calofit_lang') as Language | null;
    if (storedLang && ['en', 'uz', 'ru'].includes(storedLang)) {
      setLang(storedLang);
    } else {
      const browserLang = navigator.language.split('-')[0] as Language;
      if (['en', 'uz', 'ru'].includes(browserLang)) {
        setLang(browserLang);
      } else {
        setLang('en');
      }
    }

    // B. Theme Init (Auto Tashkent check at 7:00 PM if no manual override)
    const storedTheme = window.localStorage.getItem('calofit_theme') as 'light' | 'dark' | null;
    if (storedTheme) {
      setTheme(storedTheme);
    } else {
      try {
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Tashkent',
          hour: 'numeric',
          hour12: false,
        });
        const hour = parseInt(formatter.format(new Date()), 10);
        // Switch to dark mode if between 7:00 PM (19) and 7:00 AM (7) Tashkent time
        const shouldBeDark = hour >= 19 || hour < 7;
        setTheme(shouldBeDark ? 'dark' : 'light');
      } catch (err) {
        console.warn('Tashkent timezone calculation failed, falling back to local time:', err);
        const localHour = new Date().getHours();
        const shouldBeDark = localHour >= 19 || localHour < 7;
        setTheme(shouldBeDark ? 'dark' : 'light');
      }
    }
  }, []);

  // 2. Synchronize theme state with DOM and LocalStorage
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Set theme override
  const handleSetTheme = (newTheme: 'light' | 'dark') => {
    setTheme(newTheme);
    window.localStorage.setItem('calofit_theme', newTheme);
  };

  // Set language override
  const handleSetLang = (newLang: Language) => {
    setLang(newLang);
    window.localStorage.setItem('calofit_lang', newLang);
  };

  // 3. Check database configurations & handle authentication
  useEffect(() => {
    const checkConfig = async () => {
      const mockEnabled = isMockModeEnabled();
      setIsMockMode(mockEnabled);

      if (mockEnabled) {
        // Run in local mock session
        const mockUser = { id: 'mock-user-123-abc', email: 'hello@calofit.ai' };
        setSessionUser(mockUser);
        await loadUserData(mockUser.id, mockUser.email);
        setLoading(false);
      } else {
        const configured = isSupabaseConfigured();
        if (!configured) {
          setIsConfigError(true);
          setLoading(false);
          return;
        }

        // Supabase authentication check
        const { data: { session } } = await supabase!.auth.getSession();
        
        if (session?.user) {
          setSessionUser(session.user);
          await loadUserData(session.user.id, session.user.email!);
        } else {
          setSessionUser(null);
          setLoading(false);
        }

        // Listen for auth changes
        const { data: { subscription } } = supabase!.auth.onAuthStateChange(async (_event, session) => {
          if (session?.user) {
            setSessionUser(session.user);
            await loadUserData(session.user.id, session.user.email!);
          } else {
            setSessionUser(null);
            setProfile(null);
            setTodayLogs([]);
          }
          setLoading(false);
        });

        return () => {
          subscription.unsubscribe();
        };
      }
    };

    checkConfig();
  }, []);

  // 4. Load user profile and food logs
  const loadUserData = async (userId: string, email: string) => {
    try {
      let userProfile = await getUserProfile(userId);
      if (!userProfile) {
        userProfile = {
          id: userId,
          email: email,
          timezone: 'UTC',
          daily_calorie_goal: 2000,
          telegram_chat_id: null,
          created_at: new Date().toISOString(),
        };
      }
      setProfile(userProfile);

      // Load today's logs according to profile timezone
      const localTodayDate = getLocalDateString(userProfile.timezone);
      const logs = await getFoodLogs(userId, localTodayDate);
      setTodayLogs(logs);
    } catch (err) {
      console.error('Error loading user data:', err);
    }
  };

  // Reload data when log history updates
  const handleLogsChanged = async () => {
    if (sessionUser && profile) {
      const localTodayDate = getLocalDateString(profile.timezone);
      const logs = await getFoodLogs(sessionUser.id, localTodayDate);
      setTodayLogs(logs);
    }
  };

  // Reload profile settings
  const handleProfileUpdated = async () => {
    if (sessionUser) {
      await loadUserData(sessionUser.id, sessionUser.email);
    }
  };

  const handleSignOut = async () => {
    if (isMockMode) {
      if (confirm('Reset offline database and configuration?')) {
        window.localStorage.clear();
        window.location.reload();
      }
    } else {
      await supabase?.auth.signOut();
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-[var(--muted-text)] gap-3 bg-[var(--background)]">
        <div className="w-10 h-10 border-2 border-accent/25 border-t-accent rounded-full animate-spin" />
        <span className="text-sm font-semibold tracking-tight">Booting CaloFit...</span>
      </div>
    );
  }

  if (isConfigError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[var(--background)] min-h-screen">
        <div className="w-full max-w-md bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl p-8 shadow-xl relative overflow-hidden">
          <div className="absolute -top-12 -left-12 w-24 h-24 bg-red-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -right-12 w-24 h-24 bg-red-500/5 rounded-full blur-2xl pointer-events-none" />

          <div className="w-12 h-12 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mb-6 border border-red-500/15 mx-auto shadow-sm animate-pulse">
            <Settings size={22} className="animate-spin" style={{ animationDuration: '3s' }} />
          </div>
          <h1 className="text-xl font-black tracking-tight text-[var(--foreground)] mb-3">Database Setup Required</h1>
          <p className="text-xs text-[var(--muted-text)] mb-6 leading-relaxed">
            CaloFit environment variables are not configured on this server. Please set the following environment variables in your hosting settings to enable user authentication and database persistence:
          </p>
          <div className="bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-4 text-[11px] font-mono text-left text-[var(--muted-text)] mb-6 overflow-x-auto space-y-2 select-all">
            <div>NEXT_PUBLIC_SUPABASE_URL</div>
            <div>NEXT_PUBLIC_SUPABASE_ANON_KEY</div>
          </div>
          <div className="text-[10px] text-accent font-bold uppercase tracking-wider">
            Running in Production Mode
          </div>
        </div>
      </div>
    );
  }

  // Render auth screen if in Supabase mode and not authenticated
  if (!sessionUser) {
    return <Auth onAuthSuccess={() => {}} />;
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[var(--background)] select-none">
      
      {/* Navbar Header */}
      <Header
        lang={lang}
        setLang={handleSetLang}
        theme={theme}
        setTheme={handleSetTheme}
        userEmail={sessionUser.email || 'offline@calofit.ai'}
        isMockMode={isMockMode}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onSignOut={handleSignOut}
      />

      {/* Main Tab Panels */}
      <main className="flex-1 flex flex-col pb-20 md:pb-8">
        {activeTab === 'dashboard' && profile && (
          <DashboardTab
            userId={sessionUser.id}
            dailyGoal={profile.daily_calorie_goal}
            foodLogs={todayLogs}
            isMockMode={isMockMode}
            lang={lang}
            onLogsChanged={handleLogsChanged}
          />
        )}

        {activeTab === 'history' && profile && (
          <HistoryTab
            userId={sessionUser.id}
            dailyGoal={profile.daily_calorie_goal}
            isMockMode={isMockMode}
            lang={lang}
            onLogsChanged={handleLogsChanged}
          />
        )}

        {activeTab === 'settings' && profile && (
          <SettingsTab
            userId={sessionUser.id}
            userEmail={sessionUser.email || 'hello@calofit.ai'}
            profile={profile}
            isMockMode={isMockMode}
            lang={lang}
            onProfileUpdated={handleProfileUpdated}
            onSignOut={handleSignOut}
          />
        )}

        {activeTab === 'chat' && (
          <ChatTab
            lang={lang}
            isMockMode={isMockMode}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full py-6 border-t border-[var(--card-border)] bg-[var(--card-bg)] text-center text-[10px] text-[var(--muted-text)] font-medium select-none">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>&copy; {new Date().getFullYear()} CaloFit. {t.footerCopyright}</span>
          <span className="flex items-center gap-1">
            AI estimates are approximate • {t.footerTzInfo} <span className="font-bold text-accent">{profile?.timezone || 'UTC'}</span>
          </span>
        </div>
      </footer>

      {/* Mobile Sticky Tab bar (Sub-navigation) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-[var(--card-bg)] border-t border-[var(--card-border)] grid grid-cols-4 z-30 shadow-md">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
            activeTab === 'dashboard' ? 'text-accent' : 'text-[var(--muted-text)]'
          }`}
        >
          <Sparkles size={16} />
          <span>{t.dashboard}</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
            activeTab === 'history' ? 'text-accent' : 'text-[var(--muted-text)]'
          }`}
        >
          <Calendar size={16} />
          <span>{t.history}</span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
            activeTab === 'chat' ? 'text-accent' : 'text-[var(--muted-text)]'
          }`}
        >
          <MessageCircle size={16} />
          <span>{t.chat}</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
            activeTab === 'settings' ? 'text-accent' : 'text-[var(--muted-text)]'
          }`}
        >
          <Settings size={16} />
          <span>{t.profile}</span>
        </button>
      </div>

    </div>
  );
}
