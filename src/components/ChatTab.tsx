'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Language, translations } from '@/lib/translations';
import { Send, Bot, User, Trash2, Sparkles, Loader2 } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatTabProps {
  lang: Language;
  isMockMode: boolean;
}

export default function ChatTab({ lang, isMockMode }: ChatTabProps) {
  const t = translations[lang] || translations.en;

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: t.chatWelcome,
      timestamp: new Date(),
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const suggestions = [
    t.chatSuggestion1,
    t.chatSuggestion2,
    t.chatSuggestion3,
    t.chatSuggestion4,
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
  }, [input]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMessage: Message = {
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      // Build history for API (exclude the welcome message, send only the conversation)
      const history = messages
        .filter((_, i) => i > 0) // skip welcome
        .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));

      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get response');

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.reply,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err: any) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `❌ ${err.message || 'Something went wrong. Please try again.'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => {
    setMessages([{
      role: 'assistant',
      content: t.chatWelcome,
      timestamp: new Date(),
    }]);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const showSuggestions = messages.length <= 1;

  return (
    <div className="flex-1 max-w-3xl mx-auto w-full px-4 py-6 flex flex-col" style={{ height: 'calc(100vh - 160px)' }}>
      
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-accent/15 rounded-2xl flex items-center justify-center border border-accent/20 shadow-sm">
            <Bot size={20} className="text-accent" />
          </div>
          <div>
            <h2 className="text-base font-extrabold tracking-tight">{t.chatHeader}</h2>
            <p className="text-[10px] text-[var(--muted-text)] font-medium">{t.chatDesc}</p>
          </div>
        </div>
        <button
          onClick={clearChat}
          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted-text)] hover:text-red-500 border border-[var(--card-border)] hover:border-red-500/30 bg-[var(--card-bg)] hover:bg-red-500/5 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
        >
          <Trash2 size={12} />
          {t.chatClear}
        </button>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4" style={{ minHeight: 0 }}>
        
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {/* Avatar */}
            <div className={`shrink-0 w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${
              msg.role === 'user'
                ? 'bg-accent text-white shadow-sm'
                : 'bg-[var(--muted-bg)] border border-[var(--card-border)] text-accent'
            }`}>
              {msg.role === 'user' ? <User size={14} /> : <Sparkles size={14} />}
            </div>

            {/* Bubble */}
            <div className={`max-w-[80%] group ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
              <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-accent text-white rounded-tr-sm shadow-sm'
                  : 'bg-[var(--card-bg)] border border-[var(--card-border)] rounded-tl-sm shadow-sm'
              }`}>
                {msg.content}
              </div>
              <span className="text-[9px] text-[var(--muted-text)] px-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {formatTime(msg.timestamp)}
              </span>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="flex gap-3">
            <div className="shrink-0 w-8 h-8 rounded-xl bg-[var(--muted-bg)] border border-[var(--card-border)] flex items-center justify-center text-accent">
              <Sparkles size={14} />
            </div>
            <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5 shadow-sm">
              <Loader2 size={14} className="text-accent animate-spin" />
              <span className="text-xs text-[var(--muted-text)] font-medium">{t.chatThinking}</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick suggestion chips — show only at start */}
      {showSuggestions && (
        <div className="flex flex-wrap gap-2 mb-3">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => sendMessage(s)}
              className="text-[10px] font-semibold px-3 py-1.5 bg-[var(--muted-bg)] hover:bg-accent/10 border border-[var(--card-border)] hover:border-accent/30 hover:text-accent rounded-full transition-all cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="relative">
        <div className="flex gap-2 items-end bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-2 shadow-sm focus-within:border-accent/50 transition-all">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.chatPlaceholder}
            rows={1}
            disabled={loading}
            className="flex-1 bg-transparent text-sm resize-none outline-none px-2 py-1.5 leading-relaxed placeholder:text-[var(--muted-text)] disabled:opacity-50"
            style={{ maxHeight: '120px' }}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="shrink-0 w-9 h-9 bg-accent hover:bg-accent-hover disabled:opacity-40 text-white rounded-xl flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-sm"
          >
            <Send size={15} />
          </button>
        </div>
        <p className="text-[9px] text-[var(--muted-text)] text-center mt-2 font-medium">
          Powered by Google Gemini 2.5 Flash • {lang === 'uz' ? 'Enter bosing yoki yuborish tugmasini bosing' : lang === 'ru' ? 'Enter или кнопка отправки' : 'Press Enter or click Send'}
        </p>
      </form>
    </div>
  );
}
