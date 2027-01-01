-- =============================================================================
-- Caderno Diário (StudyFlow) — Estrutura de Banco de Dados para Supabase
-- Banco gratuito: PostgreSQL + Auth + Row Level Security (RLS) + Storage
-- =============================================================================
-- Como usar:
-- 1. Acesse https://supabase.com e crie um projeto gratuito.
-- 2. No menu lateral, clique em "SQL Editor" -> "New query".
-- 3. Cole todo este arquivo e clique em "Run".
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. TABELAS
-- -----------------------------------------------------------------------------

-- Perfil do usuário (vinculado à tabela interna auth.users do Supabase)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Matérias de estudo de cada usuário
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  color text not null default '#3B5BDB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subjects_user_id on public.subjects(user_id);

-- Tarefas diárias de estudo
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  date date not null,
  title text not null check (char_length(trim(title)) > 0),
  priority text not null default 'media' check (priority in ('baixa', 'media', 'alta')),
  estimated_minutes integer not null default 30 check (estimated_minutes >= 0),
  spent_seconds integer not null default 0 check (spent_seconds >= 0),
  completed boolean not null default false,
  notes text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_date on public.tasks(user_id, date);
create index if not exists idx_tasks_user_subject on public.tasks(user_id, subject_id);

-- Metadados de anexos vinculados às tarefas
create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  name text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  storage_path text,
  added_at timestamptz not null default now()
);

create index if not exists idx_task_attachments_task_id on public.task_attachments(task_id);
create index if not exists idx_task_attachments_user_id on public.task_attachments(user_id);

-- -----------------------------------------------------------------------------
-- 2. TRIGGERS DE ATUALIZAÇÃO E ONBOARDING AUTOMÁTICO
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_subjects_updated_at on public.subjects;
create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Cria automaticamente o perfil e matérias padrão quando um novo usuário se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;

  if not exists (select 1 from public.subjects where user_id = new.id) then
    insert into public.subjects (user_id, name, color) values
      (new.id, 'Matemática', '#3B5BDB'),
      (new.id, 'Física', '#0284C7'),
      (new.id, 'Química', '#0D9488'),
      (new.id, 'Biologia', '#16A34A'),
      (new.id, 'História', '#D97706'),
      (new.id, 'Redação', '#BE123C');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. PERMISSÕES (GRANTS) E ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.task_attachments to authenticated;

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_attachments enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Subjects
drop policy if exists "subjects_select_own" on public.subjects;
create policy "subjects_select_own" on public.subjects
  for select using (auth.uid() = user_id);

drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own" on public.subjects
  for insert with check (auth.uid() = user_id);

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own" on public.subjects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "subjects_delete_own" on public.subjects;
create policy "subjects_delete_own" on public.subjects
  for delete using (auth.uid() = user_id);

-- Tasks
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

-- Task Attachments
drop policy if exists "attachments_select_own" on public.task_attachments;
create policy "attachments_select_own" on public.task_attachments
  for select using (auth.uid() = user_id);

drop policy if exists "attachments_insert_own" on public.task_attachments;
create policy "attachments_insert_own" on public.task_attachments
  for insert with check (auth.uid() = user_id);

drop policy if exists "attachments_update_own" on public.task_attachments;
create policy "attachments_update_own" on public.task_attachments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "attachments_delete_own" on public.task_attachments;
create policy "attachments_delete_own" on public.task_attachments
  for delete using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. STORAGE GRATUITO PARA ANEXOS (Bucket privado por usuário)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 15728640)
on conflict (id) do nothing;

drop policy if exists "storage_attachments_select_own" on storage.objects;
create policy "storage_attachments_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_attachments_insert_own" on storage.objects;
create policy "storage_attachments_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_attachments_update_own" on storage.objects;
create policy "storage_attachments_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_attachments_delete_own" on storage.objects;
create policy "storage_attachments_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
