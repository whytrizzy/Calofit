import { supabase, isMockModeEnabled } from './supabase';

const checkDatabaseConnection = (): boolean => {
  if (isMockModeEnabled()) return true;
  if (!supabase) {
    throw new Error('Database is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables.');
  }
  return false;
};

export interface UserProfile {
  id: string;
  email: string;
  timezone: string;
  daily_calorie_goal: number;
  telegram_chat_id: string | null;
  created_at: string;
}

export interface FoodLogItem {
  item: string;
  calories: number;
}

export interface FoodLog {
  id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  raw_input: string;
  parsed_items: FoodLogItem[];
  total_calories: number;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  user_id: string;
  type: 'suggestion' | 'complaint';
  message: string;
  status: 'open' | 'resolved';
  created_at: string;
}

// Default Mock User Profile
const DEFAULT_MOCK_USER_ID = 'mock-user-123-abc';
const DEFAULT_MOCK_PROFILE: UserProfile = {
  id: DEFAULT_MOCK_USER_ID,
  email: 'hello@calofit.ai',
  timezone: 'America/New_York',
  daily_calorie_goal: 2000,
  telegram_chat_id: null,
  created_at: new Date().toISOString(),
};

// --- Mock LocalStorage Helpers ---
const getLocalStorageData = <T>(key: string, defaultValue: T): T => {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const item = window.localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error('LocalStorage read error:', error);
    return defaultValue;
  }
};

const setLocalStorageData = <T>(key: string, value: T): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error('LocalStorage write error:', error);
  }
};

// --- Database Service Interface ---

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const profile = getLocalStorageData<UserProfile>('calofit_profile', DEFAULT_MOCK_PROFILE);
    // Ensure the ID matches what is requested
    profile.id = userId || DEFAULT_MOCK_USER_ID;
    return profile;
  }

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }
  return data as UserProfile;
}

export async function updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | null> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const current = getLocalStorageData<UserProfile>('calofit_profile', DEFAULT_MOCK_PROFILE);
    const updated = { ...current, ...updates, id: userId || DEFAULT_MOCK_USER_ID };
    setLocalStorageData('calofit_profile', updated);
    return updated;
  }

  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    console.error('Error updating user profile:', error);
    return null;
  }
  return data as UserProfile;
}

export async function getFoodLogs(userId: string, dateStr: string): Promise<FoodLog[]> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const logs = getLocalStorageData<FoodLog[]>('calofit_logs', []);
    return logs.filter(log => log.user_id === userId && log.log_date === dateStr);
  }

  const { data, error } = await supabase
    .from('food_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('log_date', dateStr)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching food logs:', error);
    return [];
  }
  return data as FoodLog[];
}

export async function getAllFoodLogs(userId: string): Promise<FoodLog[]> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const logs = getLocalStorageData<FoodLog[]>('calofit_logs', []);
    return logs.filter(log => log.user_id === userId).sort((a, b) => new Date(b.log_date).getTime() - new Date(a.log_date).getTime());
  }

  const { data, error } = await supabase
    .from('food_logs')
    .select('*')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching food log history:', error);
    return [];
  }
  return data as FoodLog[];
}

export async function addFoodLog(
  userId: string,
  rawInput: string,
  parsedItems: FoodLogItem[],
  totalCalories: number,
  dateStr: string
): Promise<FoodLog | null> {
  const newLog = {
    user_id: userId,
    log_date: dateStr,
    raw_input: rawInput,
    parsed_items: parsedItems,
    total_calories: totalCalories,
  };

  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const logs = getLocalStorageData<FoodLog[]>('calofit_logs', []);
    const createdLog: FoodLog = {
      ...newLog,
      id: Math.random().toString(36).substring(2, 11),
      created_at: new Date().toISOString(),
    };
    logs.push(createdLog);
    setLocalStorageData('calofit_logs', logs);
    return createdLog;
  }

  const { data, error } = await supabase
    .from('food_logs')
    .insert(newLog)
    .select()
    .single();

  if (error) {
    console.error('Error inserting food log:', error);
    return null;
  }
  return data as FoodLog;
}

export async function updateFoodLog(
  logId: string,
  parsedItems: FoodLogItem[],
  totalCalories: number
): Promise<FoodLog | null> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const logs = getLocalStorageData<FoodLog[]>('calofit_logs', []);
    const index = logs.findIndex(l => l.id === logId);
    if (index === -1) return null;
    logs[index].parsed_items = parsedItems;
    logs[index].total_calories = totalCalories;
    setLocalStorageData('calofit_logs', logs);
    return logs[index];
  }

  const { data, error } = await supabase
    .from('food_logs')
    .update({
      parsed_items: parsedItems,
      total_calories: totalCalories,
    })
    .eq('id', logId)
    .select()
    .single();

  if (error) {
    console.error('Error updating food log:', error);
    return null;
  }
  return data as FoodLog;
}

export async function deleteFoodLog(logId: string): Promise<boolean> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const logs = getLocalStorageData<FoodLog[]>('calofit_logs', []);
    const filtered = logs.filter(l => l.id !== logId);
    const deleted = filtered.length < logs.length;
    setLocalStorageData('calofit_logs', filtered);
    return deleted;
  }

  const { error } = await supabase
    .from('food_logs')
    .delete()
    .eq('id', logId);

  if (error) {
    console.error('Error deleting food log:', error);
    return false;
  }
  return true;
}

export async function createSupportTicket(
  userId: string,
  type: 'suggestion' | 'complaint',
  message: string
): Promise<SupportTicket | null> {
  const newTicket = {
    user_id: userId,
    type,
    message,
    status: 'open' as const,
  };

  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const tickets = getLocalStorageData<SupportTicket[]>('calofit_tickets', []);
    const createdTicket: SupportTicket = {
      ...newTicket,
      id: Math.random().toString(36).substring(2, 11),
      created_at: new Date().toISOString(),
    };
    tickets.push(createdTicket);
    setLocalStorageData('calofit_tickets', tickets);
    return createdTicket;
  }

  const { data, error } = await supabase
    .from('support_tickets')
    .insert(newTicket)
    .select()
    .single();

  if (error) {
    console.error('Error creating support ticket:', error);
    return null;
  }
  return data as SupportTicket;
}

export async function getSupportTickets(userId: string): Promise<SupportTicket[]> {
  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const tickets = getLocalStorageData<SupportTicket[]>('calofit_tickets', []);
    return tickets.filter(t => t.user_id === userId);
  }

  const { data, error } = await supabase
    .from('support_tickets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching support tickets:', error);
    return [];
  }
  return data as SupportTicket[];
}

// Telegram Linking flow
export interface LinkingCode {
  code: string;
  user_id: string;
  expires_at: string;
}

export async function generateTelegramLinkingCode(userId: string): Promise<string> {
  // Generate a random 6-digit number
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes expiry

  if (checkDatabaseConnection() || !supabase) {
    // Mock Mode
    const codes = getLocalStorageData<LinkingCode[]>('calofit_linking_codes', []);
    // Remove any existing linking code for the user
    const filtered = codes.filter(c => c.user_id !== userId);
    filtered.push({ code, user_id: userId, expires_at: expiresAt });
    setLocalStorageData('calofit_linking_codes', filtered);
    return code;
  }

  // Insert code into database. Delete existing first.
  await supabase.from('telegram_linking_codes').delete().eq('user_id', userId);
  
  const { error } = await supabase
    .from('telegram_linking_codes')
    .insert({ code, user_id: userId, expires_at: expiresAt });

  if (error) {
    console.error('Error generating Telegram linking code:', error);
    throw error;
  }

  return code;
}

export async function checkTelegramLinked(userId: string): Promise<string | null> {
  const profile = await getUserProfile(userId);
  return profile?.telegram_chat_id || null;
}
