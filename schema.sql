-- Enable UUID generation extension
create extension if not exists "uuid-ossp";

-- 1. Table: users
create table public.users (
    id uuid references auth.users(id) on delete cascade primary key,
    email text not null unique,
    timezone text not null default 'UTC',
    daily_calorie_goal integer not null default 2000,
    telegram_chat_id text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on users
alter table public.users enable row level security;

-- Policies for users
create policy "Users can view own profile" 
    on public.users for select 
    using (auth.uid() = id);

create policy "Users can update own profile" 
    on public.users for update 
    using (auth.uid() = id);

-- 2. Table: food_logs
create table public.food_logs (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references public.users(id) on delete cascade not null,
    log_date date not null default current_date,
    raw_input text not null,
    parsed_items jsonb not null,
    total_calories integer not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Index for querying food logs by user and date quickly
create index food_logs_user_date_idx on public.food_logs (user_id, log_date);

-- Enable RLS on food_logs
alter table public.food_logs enable row level security;

-- Policies for food_logs
create policy "Users can view own food logs" 
    on public.food_logs for select 
    using (auth.uid() = user_id);

create policy "Users can insert own food logs" 
    on public.food_logs for insert 
    with check (auth.uid() = user_id);

create policy "Users can update own food logs" 
    on public.food_logs for update 
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

create policy "Users can delete own food logs" 
    on public.food_logs for delete 
    using (auth.uid() = user_id);

-- 3. Table: food_cache (Shared across all users to optimize OpenAI API costs)
create table public.food_cache (
    id uuid default uuid_generate_v4() primary key,
    raw_input_hash text not null unique, -- SHA-256 hash of normalized lowercase input
    parsed_items jsonb not null,
    total_calories integer not null,
    hit_count integer default 1 not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on food_cache
alter table public.food_cache enable row level security;

-- Policies for food_cache
create policy "Authenticated users can read food cache" 
    on public.food_cache for select 
    using (auth.role() = 'authenticated');

create policy "Authenticated users can insert cache entries"
    on public.food_cache for insert
    with check (auth.role() = 'authenticated');

create policy "Authenticated users can update cache entries"
    on public.food_cache for update
    using (auth.role() = 'authenticated');

-- 4. Table: support_tickets (Telegram Support integration)
create table public.support_tickets (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references public.users(id) on delete cascade not null,
    type text not null check (type in ('suggestion', 'complaint')),
    message text not null,
    status text not null default 'open' check (status in ('open', 'resolved')),
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on support_tickets
alter table public.support_tickets enable row level security;

-- Policies for support_tickets
create policy "Users can view own support tickets" 
    on public.support_tickets for select 
    using (auth.uid() = user_id);

create policy "Users can insert own support tickets" 
    on public.support_tickets for insert 
    with check (auth.uid() = user_id);

-- 5. Table: telegram_linking_codes (Temporary 6-digit linking codes)
create table public.telegram_linking_codes (
    code text primary key,
    user_id uuid references public.users(id) on delete cascade not null unique,
    expires_at timestamp with time zone not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on telegram_linking_codes
alter table public.telegram_linking_codes enable row level security;

-- Policies for telegram_linking_codes
create policy "Users can view own linking codes"
    on public.telegram_linking_codes for select
    using (auth.uid() = user_id);

create policy "Users can manage own linking codes"
    on public.telegram_linking_codes for all
    using (auth.uid() = user_id);

-- 6. Trigger: Create a profile in public.users automatically when a user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, timezone, daily_calorie_goal)
  values (new.id, new.email, 'UTC', 2000);
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
