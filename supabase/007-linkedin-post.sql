-- Palavra-chave do LinkedIn por postagem (vazio = vale para todos os posts)
alter table linkedin_keywords add column if not exists post_url text;
alter table linkedin_keywords add column if not exists post_id text;
alter table linkedin_keywords add column if not exists post_name text;
