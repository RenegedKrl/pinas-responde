-- LinkedIn: palavra-chave -> mensagem pronta (o envio no privado é manual)
create table if not exists linkedin_keywords (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  keywords text[] not null default '{}',
  message text not null,                     -- {nome} vira o primeiro nome
  active boolean not null default true,
  created_at timestamptz default now()
);
alter table linkedin_keywords enable row level security;
drop policy if exists own_linkedin_keywords on linkedin_keywords;
create policy own_linkedin_keywords on linkedin_keywords for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on linkedin_keywords to authenticated;
grant all on linkedin_keywords to service_role;

alter table linkedin_comments add column if not exists matched_keyword text;
