'use client';

import React, { useState, useEffect } from 'react';
import { UserProfile, updateUserProfile, createSupportTicket, getSupportTickets, SupportTicket, generateTelegramLinkingCode } from '@/lib/db';
import { Language, translations } from '@/lib/translations';
import { supabase } from '@/lib/supabase';
import { 
  Settings, Calculator, MessageSquare, ShieldAlert, 
  Send, RefreshCw, CheckCircle2, Info, Trash2 
} from 'lucide-react';

interface SettingsTabProps {
  userId: string;
  userEmail: string;
  profile: UserProfile;
  isMockMode: boolean;
  lang: Language;
  onProfileUpdated: () => void;
  onSignOut: () => void;
}

export default function SettingsTab({
  userId,
  userEmail,
  profile,
  isMockMode,
  lang,
  onProfileUpdated,
  onSignOut,
}: SettingsTabProps) {
  const t = translations[lang] || translations.en;

  // Profile states
  const [goal, setGoal] = useState<number>(profile.daily_calorie_goal);
  const [timezone, setTimezone] = useState<string>(profile.timezone);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // TDEE Calculator states
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [weight, setWeight] = useState<number>(75);
  const [height, setHeight] = useState<number>(175);
  const [age, setAge] = useState<number>(28);
  const [activity, setActivity] = useState<number>(1.375); // Light active default
  const [calculatedTdee, setCalculatedTdee] = useState<number | null>(null);

  // Telegram states
  const [linkingCode, setLinkingCode] = useState<string | null>(null);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState<string | null>(profile.telegram_chat_id);

  // Support Ticket states
  const [ticketType, setTicketType] = useState<'suggestion' | 'complaint'>('suggestion');
  const [ticketMsg, setTicketMsg] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketStatusMsg, setTicketStatusMsg] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  // Account deletion states
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    setGoal(profile.daily_calorie_goal);
    setTimezone(profile.timezone);
    setTelegramStatus(profile.telegram_chat_id);
    fetchTickets();
  }, [profile]);

  const fetchTickets = async () => {
    try {
      const list = await getSupportTickets(userId);
      setTickets(list);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);

    try {
      const updated = await updateUserProfile(userId, {
        daily_calorie_goal: goal,
        timezone: timezone,
      });

      if (updated) {
        setProfileMsg({ text: t.feedbackSuccess, type: 'success' });
        onProfileUpdated();
      } else {
        throw new Error('Failed to update profile.');
      }
    } catch (err: any) {
      setProfileMsg({ text: err.message || t.feedbackError, type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const calculateTdeeValue = () => {
    const bmr = gender === 'male'
      ? (10 * weight) + (6.25 * height) - (5 * age) + 5
      : (10 * weight) + (6.25 * height) - (5 * age) - 161;
    
    const tdee = Math.round(bmr * activity);
    setCalculatedTdee(tdee);
  };

  const applyCalculatedTdee = () => {
    if (calculatedTdee) {
      setGoal(calculatedTdee);
      setProfileMsg({ text: `${t.estMaintenance}: ${calculatedTdee} kkal.`, type: 'success' });
    }
  };

  const handleGenerateTelegramCode = async () => {
    setGeneratingCode(true);
    try {
      const code = await generateTelegramLinkingCode(userId);
      setLinkingCode(code);
    } catch (err) {
      console.error(err);
      alert('Failed to generate Telegram linking code.');
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketMsg.trim()) return;

    setSubmittingTicket(true);
    setTicketStatusMsg(null);

    try {
      const res = await createSupportTicket(userId, ticketType, ticketMsg);
      if (res) {
        setTicketMsg('');
        setTicketStatusMsg(t.feedbackSuccess);
        fetchTickets();

        // Admin notification webhook trigger
        if (!isMockMode) {
          await fetch('/api/telegram/webhook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': 'internal-web' },
            body: JSON.stringify({
              internal_event: 'new_ticket',
              ticket: res,
              user_email: userEmail
            }),
          }).catch(err => console.error(err));
        }
      } else {
        throw new Error('Failed to create ticket.');
      }
    } catch (err) {
      console.error(err);
      setTicketStatusMsg(t.feedbackError);
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmation1 = confirm(t.deleteConfirmTitle);
    if (!confirmation1) return;

    const confirmation2 = prompt(t.deleteConfirmPrompt);
    if (confirmation2 !== 'DELETE MY ACCOUNT') {
      alert(t.deleteConfirmMismatch);
      return;
    }

    setDeletingAccount(true);

    try {
      if (isMockMode) {
        window.localStorage.removeItem('calofit_profile');
        window.localStorage.removeItem('calofit_logs');
        window.localStorage.removeItem('calofit_tickets');
        window.localStorage.removeItem('calofit_linking_codes');
        alert(t.deleteSuccessMsg);
        onSignOut();
      } else {
        const res = await fetch('/api/delete-account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId }),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to delete account.');
        }

        await supabase?.auth.signOut();
        alert(t.deleteSuccessMsg);
        onSignOut();
      }
    } catch (err: any) {
      alert(`Error: ${err.message || 'Error occurred.'}`);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="flex-1 max-w-5xl mx-auto px-4 py-8 space-y-8 w-full">
      <div className="flex items-center gap-2 mb-2">
        <Settings className="text-accent" size={20} />
        <h2 className="text-2xl font-extrabold tracking-tight">{t.profile}</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Left Column */}
        <div className="space-y-8">
          
          {/* Personal Settings details */}
          <section className="premium-card rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold tracking-tight">{t.personalDetails}</h3>
            
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">
                  {t.dailyTargetLabel}
                </label>
                <input
                  type="number"
                  value={goal}
                  onChange={(e) => setGoal(Math.max(100, Number(e.target.value)))}
                  className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">
                  {t.timezoneLabel}
                </label>
                <input
                  type="text"
                  placeholder="America/New_York, Asia/Tashkent, UTC"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-accent"
                />
                <span className="text-[9px] text-[var(--muted-text)] block mt-1 leading-relaxed">
                  {t.timezoneHelper}
                </span>
              </div>

              {profileMsg && (
                <div className={`p-3 rounded-xl text-xs font-semibold border ${
                  profileMsg.type === 'success' 
                    ? 'bg-teal-500/10 text-teal-600 border-teal-500/20' 
                    : 'bg-red-500/10 text-red-600 border-red-500/20'
                }`}>
                  {profileMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider rounded-xl py-3 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99] disabled:opacity-50 shadow-sm"
              >
                {savingProfile ? <RefreshCw size={14} className="animate-spin" /> : t.btnSaveProfile}
              </button>
            </form>
          </section>

          {/* TDEE Calculator */}
          <section className="premium-card rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold tracking-tight flex items-center gap-2">
              <Calculator className="text-accent animate-pulse" size={16} />
              {t.tdeeHeader}
            </h3>
            <p className="text-xs text-[var(--muted-text)] leading-relaxed">
              {t.tdeeDesc}
            </p>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.gender}</label>
                  <select 
                    value={gender} 
                    onChange={(e: any) => setGender(e.target.value)}
                    className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs focus:outline-none focus:border-accent"
                  >
                    <option value="male">{t.male}</option>
                    <option value="female">{t.female}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.age}</label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.weight}</label>
                  <input
                    type="number"
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                    className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.height}</label>
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(Number(e.target.value))}
                    className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.activityLevel}</label>
                <select
                  value={activity}
                  onChange={(e) => setActivity(Number(e.target.value))}
                  className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-2.5 text-xs focus:outline-none focus:border-accent"
                >
                  <option value={1.2}>{t.actSedentary}</option>
                  <option value={1.375}>{t.actLight}</option>
                  <option value={1.55}>{t.actModerate}</option>
                  <option value={1.725}>{t.actVery}</option>
                  <option value={1.9}>{t.actExtra}</option>
                </select>
              </div>

              <button
                type="button"
                onClick={calculateTdeeValue}
                className="w-full bg-[var(--muted-bg)] hover:bg-[var(--card-border)] border border-[var(--card-border)] text-xs font-bold uppercase tracking-wider py-2.5 rounded-xl transition-all cursor-pointer"
              >
                {t.btnCalculate}
              </button>

              {calculatedTdee && (
                <div className="p-4 bg-accent/5 border border-accent/15 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)]">{t.estMaintenance}</span>
                    <span className="block text-base font-extrabold text-accent mt-0.5">{calculatedTdee} kkal/kun</span>
                  </div>
                  <button
                    type="button"
                    onClick={applyCalculatedTdee}
                    className="bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider px-3.5 py-2 rounded-xl active:scale-95 transition-all cursor-pointer shadow-sm"
                  >
                    {t.btnApplyTarget}
                  </button>
                </div>
              )}
            </div>
          </section>

        </div>

        {/* Right Column */}
        <div className="space-y-8">
          
          {/* Telegram link */}
          <section className="premium-card rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold tracking-tight flex items-center gap-2">
              <span className="bg-sky-500/10 text-sky-500 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs">tg</span>
              {t.tgHeader}
            </h3>
            <p className="text-xs text-[var(--muted-text)] leading-relaxed">
              {t.tgDesc}
            </p>

            {telegramStatus ? (
              <div className="p-4 bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 rounded-xl flex items-center gap-2">
                <CheckCircle2 size={16} />
                <div className="text-xs">
                  <span className="font-bold">{t.tgLinkedBadge}</span>
                  <span className="block opacity-85 text-[10px] mt-0.5">Chat ID: {telegramStatus}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-[var(--muted-bg)] border border-[var(--card-border)] p-4 rounded-2xl text-xs flex gap-2.5">
                  <Info size={14} className="shrink-0 text-accent mt-0.5" />
                  <div>
                    <span className="font-bold block mb-1 text-[11px] uppercase tracking-wider">{t.tgInstructions}</span>
                    <ol className="list-decimal list-inside space-y-1.5 opacity-90 pl-0.5 leading-relaxed">
                      <li>{t.tgStep1}</li>
                      <li>{t.tgStep2}</li>
                      <li>{t.tgStep3}</li>
                    </ol>
                  </div>
                </div>

                {linkingCode ? (
                  <div className="text-center p-4 bg-accent/5 border border-dashed border-accent/25 rounded-2xl">
                    <span className="text-[9px] uppercase font-bold text-[var(--muted-text)] tracking-wider">{t.codeExpires}</span>
                    <span className="block text-2xl font-black tracking-widest text-accent mt-1.5">{linkingCode}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGenerateTelegramCode}
                    disabled={generatingCode}
                    className="w-full bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider py-2.5 rounded-xl transition-all cursor-pointer disabled:opacity-50 shadow-sm"
                  >
                    {generatingCode ? 'Generating...' : t.btnGenCode}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Feedback ticketing */}
          <section className="premium-card rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold tracking-tight flex items-center gap-2">
              <MessageSquare className="text-accent animate-pulse" size={16} />
              {t.submitFeedback}
            </h3>

            <form onSubmit={handleSubmitTicket} className="space-y-4">
              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.feedbackType}</label>
                <div className="flex gap-2 p-0.5 bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setTicketType('suggestion')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      ticketType === 'suggestion'
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {t.suggestion}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTicketType('complaint')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      ticketType === 'complaint'
                        ? 'bg-red-500/15 text-red-500 border border-red-500/20'
                        : 'text-[var(--muted-text)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {t.complaint}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--muted-text)] mb-2">{t.feedbackMsgLabel}</label>
                <textarea
                  required
                  rows={3}
                  value={ticketMsg}
                  onChange={(e) => setTicketMsg(e.target.value)}
                  placeholder={ticketType === 'suggestion' ? t.msgPlaceholderSuggest : t.msgPlaceholderComplain}
                  className="w-full bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-2xl p-3.5 text-xs focus:outline-none focus:border-accent resize-none"
                />
              </div>

              {ticketStatusMsg && (
                <div className="p-3 bg-accent/10 border border-accent/20 text-accent text-xs font-semibold rounded-xl">
                  {ticketStatusMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingTicket || !ticketMsg.trim()}
                className="w-full bg-accent hover:bg-accent-hover text-white text-xs font-bold uppercase tracking-wider py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50 shadow-sm"
              >
                <Send size={12} />
                {submittingTicket ? t.submitting : t.btnSubmitMsg}
              </button>
            </form>

            {/* Tickets logs list */}
            {tickets.length > 0 && (
              <div className="pt-4 border-t border-[var(--card-border)] space-y-2">
                <span className="text-[9px] uppercase font-bold text-[var(--muted-text)] tracking-wider block">{t.supportTicketsHeader}</span>
                <div className="space-y-2 max-h-[150px] overflow-y-auto pr-1">
                  {tickets.map(tRow => (
                    <div key={tRow.id} className="bg-[var(--muted-bg)] border border-[var(--card-border)] rounded-xl p-3 text-[10px] space-y-1">
                      <div className="flex justify-between items-center">
                        <span className={`font-bold px-1.5 py-0.5 rounded capitalize ${
                          tRow.type === 'suggestion' ? 'bg-accent/10 text-accent' : 'bg-red-500/10 text-red-500'
                        }`}>
                          {tRow.type === 'suggestion' ? t.suggestion : t.complaint}
                        </span>
                        <span className={`font-semibold px-1.5 py-0.5 rounded ${
                          tRow.status === 'resolved' ? 'bg-green-500/10 text-green-600' : 'bg-amber-500/10 text-amber-600'
                        }`}>
                          {tRow.status}
                        </span>
                      </div>
                      <p className="text-[var(--foreground)] mt-1.5 break-words leading-relaxed">{tRow.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* GDPR / CCPA Danger zone */}
          <section className="premium-card border-red-500/20 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold tracking-tight text-red-500 flex items-center gap-2">
              <ShieldAlert size={16} />
              {t.dangerZone}
            </h3>
            <p className="text-xs text-[var(--muted-text)] leading-relaxed">
              {t.dangerDesc}
            </p>

            <button
              onClick={handleDeleteAccount}
              disabled={deletingAccount}
              className="w-full bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/25 text-xs font-bold uppercase tracking-wider py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <Trash2 size={13} />
              {deletingAccount ? t.deleting : t.btnDeleteAccount}
            </button>
          </section>

        </div>

      </div>
    </div>
  );
}
