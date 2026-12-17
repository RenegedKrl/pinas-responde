-- LinkedIn: comentários avisados pelos e-mails de notificação (nada toca a conta do LinkedIn)
create table if not exists linkedin_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email_id text not null,                    -- id da mensagem no Gmail (dedup)
  kind text not null default 'comment',      -- comment | mention | reply
  author_name text,
  others_count int not null default 0,       -- "e mais N pessoas" (e-mail agrupado)
  comment_text text,
  profile_url text,
  post_url text,
  suggested_message text,
  status text not null default 'pendente',   -- pendente | respondido | ignorado
  subject text,
  received_at timestamptz default now(),
  created_at timestamptz default now(),
  unique (user_id, email_id)
);
create index if not exists linkedin_comments_user_idx on linkedin_comments (user_id, received_at desc);

alter table linkedin_comments enable row level security;
drop policy if exists own_linkedin_comments on linkedin_comments;
create policy own_linkedin_comments on linkedin_comments for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
