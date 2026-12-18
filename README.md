# Pinas Responde

**Português** · [English](README.en.md)

Automação estilo ManyChat para Instagram: comentário com palavra-chave → resposta pública + direct com botão → sequência (texto, link, imagem, vídeo, áudio, espera). Roda 24h na Vercel usando a API oficial e gratuita da Meta.

![Demonstração ilustrativa](docs/demo-pt.gif)

[Assista ao tutorial de 50 segundos](docs/tutorial-pt.mp4)

> Projeto em fase inicial. [Contribuições são bem-vindas](CONTRIBUTING.md).

## Como funciona
1. Alguém comenta num post escolhido com uma palavra-chave.
2. O webhook (`/api/webhook`) recebe, responde no comentário (frase sorteada) e manda 1 direct com botão.
3. Ao clicar no botão (ou responder o direct), a sequência configurada é enviada.
4. Tudo fica registrado em Contatos e Atividade.

## Seus dados e tokens ficam com você
Cada pessoa instala a própria cópia, nas próprias contas da Vercel, do Supabase e da Meta. Os autores do projeto não recebem nem conseguem ver seus tokens, contatos ou mensagens.

- As chaves ficam nas variáveis de ambiente da **sua** Vercel. Nunca as coloque no código, em issues ou em prints.
- Os tokens do Instagram e do TikTok ficam no **seu** Supabase, criptografados com a sua `TOKEN_ENC_KEY`.
- Guarde a `TOKEN_ENC_KEY` em lugar seguro. Se ela for perdida ou trocada, será preciso conectar as contas de novo.
- Você é responsável por proteger essas chaves e pelos dados de quem interage com as suas contas.
- O aviso de WhatsApp (CallMeBot) é opcional. Se for ativado, o conteúdo do aviso passa por esse serviço.

## Configuração (uma vez)
Antes de começar, faça um **fork** deste repositório na sua conta do GitHub.

### 1. Supabase
- Crie um projeto.
- SQL Editor → New query → cole `supabase/schema.sql` → **Run**.
- Em Project Settings, copie a URL, a chave pública (anon/publishable) e a chave secreta (service role/secret). A secreta só pode ir na variável `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Vercel
- Add New → Project → importe o **seu fork**, mas ainda não clique em Deploy.
- Em Environment Variables, preencha com base em `.env.example`, com `APP_URL=https://SEU-APP.vercel.app`. QStash, TikTok, LinkedIn e CallMeBot são opcionais.
- Para `TOKEN_ENC_KEY`, `CRON_SECRET` e `WEBHOOK_VERIFY_TOKEN`, gere um valor diferente para cada:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- Clique em **Deploy**. Sem `NEXT_PUBLIC_SUPABASE_URL`, a compilação falha.
- Se o endereço final for diferente do que você colocou em `APP_URL`, corrija a variável e faça Redeploy.

### 3. Terminar o Supabase
Agora que você já tem o endereço do app:
- Authentication → URL Configuration → **Site URL** = `https://SEU-APP.vercel.app`; adicione `https://SEU-APP.vercel.app/auth/callback` em Redirect URLs.
- Abra `supabase/002-posts.sql`, troque o endereço em `app_url` pelo do seu app e rode no SQL Editor. Ele cria as postagens e o agendador, que chama o seu app a cada minuto. Sem trocar o endereço, o arquivo para com um aviso.
- Rode os demais, um por vez e nesta ordem:
  1. `003-tiktok.sql`
  2. `004-first-comment.sql`
  3. `005-linkedin.sql`
  4. `006-linkedin-palavras.sql`
  5. `007-linkedin-post.sql`

Rode todos, mesmo sem usar TikTok ou LinkedIn: o painel depende dessas tabelas e colunas.

Se o painel mostrar `permission denied for table`, rode no SQL Editor (as regras de acesso por usuário continuam valendo):
```sql
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
```

### 4. App da Meta (developers.facebook.com)
- Criar app → tipo **Empresa** → adicionar produto **Instagram** → "API setup with Instagram login".
- Copie **Instagram App ID** e **App Secret** para `IG_APP_ID` e `IG_APP_SECRET` (na Vercel) e faça Redeploy.
- **Webhooks**: Callback URL `https://SEU-APP.vercel.app/api/webhook`, Verify token = `WEBHOOK_VERIFY_TOKEN`. Assine `comments`, `messages`, `messaging_postbacks`.
- **Business login settings**: Redirect URL `https://SEU-APP.vercel.app/api/instagram/callback`.
- Política de privacidade: `https://SEU-APP.vercel.app/privacidade`. Antes de usar, adapte `app/privacidade/page.tsx` e `app/termos/page.tsx` ao seu negócio: os textos atuais citam o Pinas Studio.
- Em modo desenvolvimento, adicione sua conta do Instagram como **testador** (App roles) e aceite o convite no Instagram.
- Deixe o app em modo **Live** para receber webhooks de comentários de outras pessoas.

### 5. Usar
- Abra o painel e crie sua conta. Depois, desative novos cadastros no Supabase (Authentication), para ninguém mais criar conta no seu painel.
- Clique em **Conectar Instagram**.
- Automações → Nova → escolha posts, palavras, respostas, mensagem e sequência → marque **Ativa** → Salvar.

### Opcional: QStash (esperas longas)
Upstash → QStash → copie `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` para a Vercel. Sem ele, esperas ficam limitadas a 8s.

### Opcional: TikTok
Crie um app em developers.tiktok.com, use `https://SEU-APP.vercel.app/api/tiktok/callback` como Redirect URI e preencha `TIKTOK_CLIENT_KEY` e `TIKTOK_CLIENT_SECRET`. Deixe `TIKTOK_PUBLIC` vazio até o app passar na auditoria; antes disso, os posts saem como privados.

### Opcional: LinkedIn
Preencha as variáveis `LINKEDIN_*` e siga as instruções no topo de `scripts/linkedin-gmail.gs`. O script roda na sua conta Google e só lê o Gmail.

## Regras da Meta
- 1 direct por comentário, em até 7 dias.
- Depois que a pessoa interage, janela de 24h para mensagens.
- PDF e arquivos: envie por link.

## Dev local
```bash
npm install
npm run dev
```
Copie `.env.example` para `.env.local` e preencha antes de rodar. O `.env.local` não deve ir para o Git.

## Licença
[MIT](LICENSE)
