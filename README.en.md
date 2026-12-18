# Pinas Responde

[Português](README.md) · **English**

Self-hosted Instagram automation, in the spirit of ManyChat. Someone comments a keyword, the app replies in public and sends a DM with a button. Tapping the button starts a sequence of text, links, images, video, audio and waits. It runs on Vercel and Supabase and uses Meta's official API.

![Illustrative demo](docs/demo-en.gif)

[Watch the 50-second tutorial](docs/tutorial-en.mp4)

> Early-stage project. The panel is currently in Portuguese only, and [contributions are welcome](CONTRIBUTING.md).

## Features
- Keyword-triggered comment replies and DM sequences
- Scheduled Instagram images, carousels and Reels
- Optional TikTok publishing
- Optional LinkedIn comment tracking, based on Gmail notifications
- Contacts and activity log

## Your data and tokens stay with you
You run your own copy, on your own Vercel, Supabase and Meta accounts. The project authors never receive your tokens, contacts or messages.

- Keys live in **your** Vercel environment variables. Never put them in code, issues or screenshots.
- Instagram and TikTok tokens are stored in **your** Supabase, encrypted with your `TOKEN_ENC_KEY`.
- Keep `TOKEN_ENC_KEY` safe. If you lose or change it, you must reconnect your accounts.
- You are responsible for protecting these keys and the data of people who interact with your accounts.
- WhatsApp alerts (CallMeBot) are optional. If enabled, alert contents go through that service.

## Setup
**Fork** this repository first. Replace `YOUR-APP` below with your Vercel address.

### 1. Supabase
- Create a project.
- SQL Editor → New query → paste `supabase/schema.sql` → **Run**.
- In Project Settings, copy the URL, the public key (anon/publishable) and the secret key (service role/secret). The secret key must only be used in `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Vercel
- Add New → Project → import **your fork**, but do not click Deploy yet.
- Under Environment Variables, fill them in based on `.env.example`, with `APP_URL=https://YOUR-APP.vercel.app`. QStash, TikTok, LinkedIn and CallMeBot are optional.
- Generate a different value for each of `TOKEN_ENC_KEY`, `CRON_SECRET` and `WEBHOOK_VERIFY_TOKEN`:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- Click **Deploy**. The build fails without `NEXT_PUBLIC_SUPABASE_URL`.
- If the final address differs from your `APP_URL`, fix the variable and redeploy.

### 3. Finish Supabase
- Authentication → URL Configuration → **Site URL** = `https://YOUR-APP.vercel.app`; add `https://YOUR-APP.vercel.app/auth/callback` to Redirect URLs.
- Open `supabase/002-posts.sql`, set `app_url` to your app's address and run it. It creates the posts table and the scheduler that calls your app every minute.
- Run the remaining files one at a time, in order: `003-tiktok.sql`, `004-first-comment.sql`, `005-linkedin.sql`, `006-linkedin-palavras.sql`, `007-linkedin-post.sql`. Run all of them, even if you don't use TikTok or LinkedIn.

If the panel shows `permission denied for table`, run this (row-level security still applies):
```sql
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
```

### 4. Meta app (developers.facebook.com)
- Create a **Business** app → add **Instagram** → "API setup with Instagram login".
- Copy the Instagram App ID and App Secret to `IG_APP_ID` and `IG_APP_SECRET` in Vercel, then redeploy.
- Webhooks: Callback URL `https://YOUR-APP.vercel.app/api/webhook`, Verify token = `WEBHOOK_VERIFY_TOKEN`. Subscribe to `comments`, `messages` and `messaging_postbacks`.
- Business login settings: Redirect URL `https://YOUR-APP.vercel.app/api/instagram/callback`.
- Privacy policy: `https://YOUR-APP.vercel.app/privacidade`. Adapt `app/privacidade/page.tsx` and `app/termos/page.tsx` to your business first.
- In development mode, add your Instagram account as a **tester** and accept the invite on Instagram.
- Switch the app to **Live** to receive comment webhooks from other people.

### 5. Use it
- Open the panel and create your account. Then disable new sign-ups in Supabase (Authentication).
- Click **Conectar Instagram** (Connect Instagram).
- **Automações → Nova** (Automations → New): choose posts, keywords, replies, message and sequence, check **Ativa** (Active), then **Salvar** (Save).

### Optional
- **QStash:** set the `QSTASH_*` variables for long waits. Without it, waits are limited to 8 seconds.
- **TikTok:** create an app at developers.tiktok.com with Redirect URI `https://YOUR-APP.vercel.app/api/tiktok/callback`, then set `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`. Leave `TIKTOK_PUBLIC` empty until your app passes TikTok's audit.
- **LinkedIn:** set the `LINKEDIN_*` variables and follow the instructions at the top of `scripts/linkedin-gmail.gs`.

## Meta's rules
- One DM per comment, within 7 days.
- After the person interacts, you have a 24-hour messaging window.
- Send PDFs and other files as links.

## Local development
```bash
npm install
npm run dev
```
Copy `.env.example` to `.env.local` and fill it in first. Never commit `.env.local`.

## License
[MIT](LICENSE)
