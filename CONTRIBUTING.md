# Como contribuir

[English below](#contributing)

Toda ajuda é bem-vinda: código, tradução, documentação ou um relato de onde a instalação travou.

1. Procure uma tarefa com a etiqueta [`good first issue`](https://github.com/RenegedKrl/pinas-responde/labels/good%20first%20issue) e comente que vai pegar. Para mudanças grandes, abra uma issue antes.
2. Faça um fork e crie uma branch.
3. Rode `npm install`, copie `.env.example` para `.env.local` e preencha pelo menos as variáveis do Supabase (a compilação precisa delas).
4. Rode `npm run typecheck` e `npm run build`.
5. Abra um PR explicando o que mudou e como você testou. Em mudanças visuais, inclua um print.

**Cuidados**
- Nunca envie chaves, tokens, `.env.local` ou dados de clientes, nem em prints.
- Mudou o banco? Crie um novo arquivo numerado em `supabase/` em vez de editar os anteriores.
- Respeite as regras da Meta: 1 direct por comentário e janela de 24h.
- Prefira PRs pequenos, com um assunto só.

**Falha de segurança?** Não publique os detalhes. Abra uma issue dizendo apenas que precisa de um contato privado.

---

# Contributing

All help is welcome: code, translation, docs, or a report of where the setup got stuck. Issues and PRs in English or Portuguese are fine.

1. Pick a [`good first issue`](https://github.com/RenegedKrl/pinas-responde/labels/good%20first%20issue) and comment that you're taking it. For large changes, open an issue first.
2. Fork the repository and create a branch.
3. Run `npm install`, copy `.env.example` to `.env.local` and fill in at least the Supabase variables (the build needs them).
4. Run `npm run typecheck` and `npm run build`.
5. Open a PR explaining what changed and how you tested it. Include a screenshot for visual changes.

**Please**
- Never submit keys, tokens, `.env.local` or customer data, including in screenshots.
- For database changes, add a new numbered file in `supabase/` instead of editing existing ones.
- Follow Meta's rules: one DM per comment and a 24-hour messaging window.
- Keep PRs small and focused.

**Security issue?** Don't post details publicly. Open an issue saying only that you need a private contact.
