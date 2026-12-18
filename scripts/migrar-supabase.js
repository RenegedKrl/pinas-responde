// Troca o Supabase do painel: copia tudo, confere, atualiza a Vercel e publica.
// Uso: node scripts/migrar-supabase.js   (pede as 2 chaves do projeto novo e a senha do painel)
// O projeto antigo só é lido. As chaves antigas ficam em .env.antigo.
const { createClient } = require("@supabase/supabase-js");
const { spawnSync } = require("child_process");
const fs = require("fs");
process.chdir(require("path").join(__dirname, ".."));

const urlB = "https://ndrfvtfcomrdinundqbi.supabase.co";
const OLD = fs.existsSync(".env.antigo") ? ".env.antigo" : ".env.local";

function env(file) {
  const out = {};
  for (const l of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([\w.-]+)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^"|"$/g, "");
  }
  return out;
}

// pergunta mostrando só asteriscos
function ask(label) {
  return new Promise((res) => {
    process.stdout.write(label);
    const i = process.stdin;
    let v = "";
    i.setRawMode(true); i.resume(); i.setEncoding("utf8");
    const on = (d) => {
      for (const c of d.replace(/\x1b\[20[01]~/g, "")) {
        if (c === "\u0003") process.exit(1);
        if (c === "\r" || c === "\n") {
          if (!v.trim()) continue;
          i.setRawMode(false); i.pause(); i.off("data", on);
          process.stdout.write(`  (${v.trim().length} caracteres)\n`);
          return res(v.trim());
        }
        if (c === "\b" || c === "\x7f") { if (v) { v = v.slice(0, -1); process.stdout.write("\b \b"); } }
        else if (c >= " ") { v += c; process.stdout.write("*"); }
      }
    };
    i.on("data", on);
  });
}

function vercel(args, input) {
  const r = spawnSync("vercel " + args, { shell: true, input, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`vercel ${args.split(" ").slice(0, 3).join(" ")} falhou: ${(r.stderr || "").slice(-400)}`);
}

const opt = { auth: { persistSession: false } };
const A = env(OLD), urlA = A.NEXT_PUBLIC_SUPABASE_URL;
if (urlA === urlB) throw new Error("O .env já aponta para o projeto novo");
const a = createClient(urlA, A.SUPABASE_SERVICE_ROLE_KEY, opt);
let b;
// compara só as colunas que existem no antigo, com chaves em ordem
const canon = (v) => Array.isArray(v) ? v.map(canon)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
const same = (src, dst) => !!dst && Object.keys(src).every((k) => JSON.stringify(canon(src[k])) === JSON.stringify(canon(dst[k])));
const ok = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message || "sem mensagem"} (código ${r.error.statusCode || r.error.status || r.error.name || "?"})`); return r.data; };

// ordem respeita as chaves estrangeiras
const TABLES = [["ig_accounts", "id"], ["folders", "id"], ["automations", "id"], ["contacts", "id"],
  ["posts", "id"], ["tiktok_accounts", "user_id"], ["processed_events", "key"], ["events", "id"]];

async function all(sb, t, key) {
  const rows = [];
  for (let i = 0; ; i += 500) {
    const d = ok(await sb.from(t).select("*").order(key).range(i, i + 499), `ler ${t}`);
    rows.push(...d);
    if (d.length < 500) return rows;
  }
}

async function listFiles(sb, dir = "") {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const d = ok(await sb.storage.from("media").list(dir, { limit: 100, offset }), "listar mídia");
    for (const f of d) {
      const p = dir ? `${dir}/${f.name}` : f.name;
      if (f.id) out.push({ path: p, type: f.metadata?.mimetype, size: f.metadata?.size });
      else out.push(...(await listFiles(sb, p)));
    }
    if (d.length < 100) return out;
  }
}

// falha de rede ou do Supabase: tenta de novo com espera crescente
async function retry(fn) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) {
      if (i === 6) throw e;
      await new Promise((r) => setTimeout(r, i * 3000));
    }
  }
}

async function copyFiles() {
  const src = await listFiles(a);
  const done = new Map((await listFiles(b)).map((f) => [f.path, f.size]));
  const todo = src.filter((f) => done.get(f.path) !== f.size);
  let n = 0;
  for (const f of todo) {
    await retry(async () => {
      const blob = ok(await a.storage.from("media").download(f.path), `baixar ${f.path}`);
      ok(await b.storage.from("media").upload(f.path, Buffer.from(await blob.arrayBuffer()), { contentType: f.type, upsert: true }), `subir ${f.path}`);
    });
    process.stdout.write(`\r  mídia: ${++n}/${todo.length} enviados`);
  }
  const now = new Map((await listFiles(b)).map((f) => [f.path, f.size]));
  const bad = src.filter((f) => now.get(f.path) !== f.size).length;
  console.log(`\n  mídia: ${src.length} arquivos, ${bad} com problema`);
  return bad;
}

// links de mídia passam a apontar para o projeto novo
const read = async (t, key) => JSON.parse(JSON.stringify(await all(a, t, key)).split(urlA).join(urlB));

async function copyTables() {
  let bad = 0;
  for (const [t, key] of TABLES) {
    const rows = await read(t, key);
    for (let i = 0; i < rows.length; i += 200) ok(await b.from(t).upsert(rows.slice(i, i + 200), { onConflict: key }), `gravar ${t}`);
    const got = new Map((await all(b, t, key)).map((r) => [String(r[key]), r]));
    const diff = rows.filter((r) => !same(r, got.get(String(r[key])))).length;
    bad += diff;
    console.log(`  ${t}: ${rows.length} copiados, ${diff} diferentes`);
  }
  return bad;
}

(async () => {
  console.log("As chaves estão em Project Settings > API Keys do projeto Pinas. Só aparecem asteriscos aqui.\n");
  // aceita a chave mesmo se vier com aspas, espaços ou colada duas vezes
  const pick = (v, kind) => (v.match(new RegExp(`sb_${kind}_(?:(?!sb_)[\\w-])+`)) || v.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+?(?=eyJ|[^\w-]|$)/) || [""])[0];
  let pub, sec, have;
  const saved = fs.existsSync(".env.novo") ? env(".env.novo") : {};
  if (saved.SECRET) {
    ({ PUBLIC: pub, SECRET: sec } = saved);
    b = createClient(urlB, sec, opt);
    have = new Set(ok(await b.auth.admin.listUsers(), "chave guardada").users.map((u) => u.id));
    console.log("Usando as chaves que você já colou.\n");
  }
  while (!sec) {
    const v = await ask("1) Cole a chave PÚBLICA (começa com sb_publishable_) e aperte Enter:\n   ");
    pub = pick(v, "publishable");
    if (/sb_secret_/.test(v)) { console.log("   Essa é a SECRETA. Copie a da parte Publishable key."); continue; }
    if (!pub) { console.log("   Isso não é uma chave. Use o ícone de copiar ao lado de sb_publishable_ e cole de novo."); continue; }
    const r = await fetch(`${urlB}/auth/v1/settings`, { headers: { apikey: pub } });
    if (r.ok) { console.log("   Chave pública certa!\n"); break; }
    console.log(`   O projeto Pinas não aceitou essa chave (código ${r.status}). Copie pelo ícone, inteira, e cole só uma vez.`);
  }
  while (!have) {
    const v = await ask("2) Cole a chave SECRETA (começa com sb_secret_) e aperte Enter:\n   ");
    sec = pick(v, "secret");
    if (/sb_publishable_/.test(v)) { console.log("   Essa é a PÚBLICA. Copie a da parte Secret keys."); continue; }
    if (!sec) { console.log("   Isso não é uma chave. Use o ícone de copiar ao lado de sb_secret_ e cole de novo."); continue; }
    b = createClient(urlB, sec, opt);
    const r = await b.auth.admin.listUsers();
    if (!r.error) { have = new Set(r.data.users.map((u) => u.id)); console.log("   Chave secreta certa!\n"); break; }
    console.log(`   O projeto Pinas não aceitou essa chave (${r.error.message}). Copie pelo ícone e cole só uma vez.`);
  }
  fs.writeFileSync(".env.novo", `PUBLIC=${pub}\nSECRET=${sec}\n`);
  let pw;
  for (;;) {
    pw = await ask("3) Crie a senha do painel (mínimo 8 caracteres):");
    if (pw.length >= 8 && pw === (await ask("   Repita a senha:"))) break;
    console.log("   Senha curta ou diferente, tente de novo.");
  }

  console.log("\nCopiando...");
  for (const u of ok(await a.auth.admin.listUsers(), "usuários").users) {
    if (have.has(u.id)) ok(await b.auth.admin.updateUserById(u.id, { password: pw }), "senha");
    else ok(await b.auth.admin.createUser({ id: u.id, email: u.email, email_confirm: true, password: pw }), "criar usuário");
  }
  const bad = (await copyFiles()) + (await copyTables());
  if (bad) throw new Error("A cópia não bateu. Parei antes de trocar o painel; nada mudou no ar.");

  console.log("\nTrocando a Vercel e publicando (1 a 2 min)...");
  vercel("env update NEXT_PUBLIC_SUPABASE_URL --environment production --yes", urlB);
  vercel("env update NEXT_PUBLIC_SUPABASE_ANON_KEY --environment production --yes", pub);
  vercel("env update SUPABASE_SERVICE_ROLE_KEY --environment production --yes", sec);
  vercel("deploy --prod --yes");

  // o que chegou no banco antigo durante a troca
  for (const [t, key] of [["contacts", "user_id,igsid"], ["processed_events", "key"], ["events", "id"]]) {
    const rows = await read(t, key.split(",")[0]);
    if (rows.length) ok(await b.from(t).upsert(rows, { onConflict: key, ignoreDuplicates: true }), `final ${t}`);
  }

  if (OLD === ".env.local") fs.copyFileSync(".env.local", ".env.antigo");
  const NEW = { NEXT_PUBLIC_SUPABASE_URL: urlB, NEXT_PUBLIC_SUPABASE_ANON_KEY: pub, SUPABASE_SERVICE_ROLE_KEY: sec };
  fs.writeFileSync(".env.local", fs.readFileSync(".env.local", "utf8").split(/\r?\n/).map((l) => {
    const k = l.split("=")[0].trim();
    return NEW[k] ? `${k}=${NEW[k]}` : l;
  }).join("\n"));
  fs.rmSync(".env.novo", { force: true });
  console.log("\nPRONTO: painel no banco novo. Entre em https://pinaschat.vercel.app com a senha que você criou.");
})().catch((e) => { console.error("\nPAROU: " + e.message); process.exit(1); });
