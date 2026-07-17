import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = (): boolean => {
  if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) return false;
  // Validate it's a real URL (not a placeholder like "your_supabase_project_url")
  try {
    const url = new URL(supabaseUrl);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

// Create client only if environment variables are properly provided
let _supabase: SupabaseClient | null = null;
try {
  if (isSupabaseConfigured()) {
    _supabase = createClient(supabaseUrl, supabaseAnonKey);
  }
} catch (e) {
  console.warn('Supabase client initialization skipped (running in mock mode):', e);
  _supabase = null;
}

export const supabase = _supabase;

export const isMockModeEnabled = (): boolean => {
  return !isSupabaseConfigured() && process.env.NODE_ENV === 'development';
};
