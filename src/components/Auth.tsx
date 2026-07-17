'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Language, translations } from '@/lib/translations';
import { Mail, Lock, Sparkles, UserPlus, LogIn } from 'lucide-react';

interface AuthProps {
  onAuthSuccess: () => void;
}

export default function Auth({ onAuthSuccess }: AuthProps) {
  const [lang, setLang] = useState<Language>('en');

  // Load selected language from storage on init
  useEffect(() => {
    const storedLang = window.localStorage.getItem('calofit_lang') as Language | null;
    if (storedLang && ['en', 'uz', 'ru'].includes(storedLang)) {
      setLang(storedLang);
    }
  }, []);

  const changeLanguage = (newLang: Language) => {
    setLang(newLang);
    window.localStorage.setItem('calofit_lang', newLang);
  };

  const t = translations[lang] || translations.en;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isSignUpMode, setIsSignUpMode] = useState(false);

  const handleAuth = async (e: React.FormEvent, type: 'signin' | 'signup') => {
    e.preventDefault();
    if (!email) {
      setMessage({ text: 'Please enter your email.', type: 'error' });
      return;
    }
    if (!password) {
      setMessage({ text: 'Please enter your password.', type: 'error' });
      return;
    }
    if (password.length < 6) {
      setMessage({ text: 'Password must be at least 6 characters.', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      if (!supabase) throw new Error('Supabase client is not initialized.');

      if (type === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthSuccess();
      } else if (type === 'signup') {
        // Sign up with email confirmation disabled (auto-confirm)
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // Don't require email confirmation
            emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
        });
        if (error) throw error;

        // If the user session is returned directly, they're auto-confirmed
        if (data?.session) {
          onAuthSuccess();
        } else if (data?.user && !data.session) {
          // If Supabase still requires confirmation, try to sign in directly
          const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
          if (signInError) {
            // If sign-in fails, it means email confirmation is required on Supabase side
            setMessage({ text: t.authSuccessSignup || 'Account created! You can now sign in.', type: 'success' });
            setIsSignUpMode(false); // Switch to sign-in mode
          } else {
            onAuthSuccess();
          }
        }
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'An error occurred.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center px-4 py-12 bg-[var(--background)]">
      
      {/* Language Switcher on Auth panel */}
      <div className="flex items-center bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-0.5 text-[9px] font-bold mb-6 shadow-sm">
        {(['uz', 'en', 'ru'] as Language[]).map((l) => (
          <button
            key={l}
            onClick={() => changeLanguage(l)}
            className={`px-3 py-1.5 rounded-lg uppercase transition-all cursor-pointer ${
              lang === l
                ? 'bg-accent text-white shadow-sm'
                : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="w-full max-w-md bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl p-8 shadow-xl relative overflow-hidden">
        
        {/* Glow decoration */}
        <div className="absolute -top-12 -left-12 w-24 h-24 bg-accent/5 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-24 h-24 bg-accent/5 rounded-full blur-2xl pointer-events-none" />

        {/* Branding header */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center text-accent mb-3 border border-accent/15 shadow-sm">
            <Sparkles size={22} className="animate-pulse" />
          </div>
          <h1 className="text-2xl font-black tracking-tight">{t.appName}</h1>
          <p className="text-xs text-[var(--muted-text)] mt-1.5 leading-relaxed max-w-xs">
            {t.authDesc}
          </p>
        </div>

        {/* Auth form */}
        <form className="space-y-4" onSubmit={(e) => handleAuth(e, isSignUpMode ? 'signup' : 'signin')}>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">
              {t.emailLabel}
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[var(--muted-text)]" />
              <input
                type="email"
                required
                placeholder={t.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl pl-10.5 pr-4 py-3 text-xs focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">
              {t.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[var(--muted-text)]" />
              <input
                type="password"
                required
                placeholder={t.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl pl-10.5 pr-4 py-3 text-xs focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all"
              />
            </div>
          </div>

          {message && (
            <div className={`p-3 rounded-xl text-xs font-semibold border ${
              message.type === 'success' 
                ? 'bg-teal-500/10 text-teal-600 border-teal-500/20 dark:text-teal-400' 
                : 'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400'
            }`}>
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider rounded-2xl py-3.5 shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : isSignUpMode ? (
              <>
                <UserPlus size={14} />
                {t.btnSignUp}
              </>
            ) : (
              <>
                <LogIn size={14} />
                {t.btnSignIn}
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-[var(--card-border)] text-center">
          <button
            onClick={() => {
              setIsSignUpMode(!isSignUpMode);
              setMessage(null);
            }}
            className="text-[10px] font-bold uppercase tracking-wider text-accent hover:underline hover:text-accent-hover cursor-pointer"
          >
            {isSignUpMode ? t.switchToSignIn : t.switchToSignUp}
          </button>
        </div>

      </div>
    </div>
  );
}
