// Lê o e-mail de notificação do LinkedIn ("Fulano comentou sua publicação")
// e monta a mensagem pronta pro privado. Nada aqui fala com o LinkedIn.
import { matchesKeyword, normalize, pick } from "./text";

export type LinkedinEmail = {
  id: string; subject: string; from?: string; date?: string; plain?: string; html?: string;
};

export type ParsedComment = {
  kind: "comment" | "mention" | "reply";
  author_name: string | null;
  others_count: number;
  comment_text: string | null;
  profile_url: string | null;
  post_url: string | null;
};

// Assuntos (pt e en) que interessam. Ordem importa: o mais específico primeiro.
const SUBJECT_RULES: { re: RegExp; kind: ParsedComment["kind"] }[] = [
  { re: /^(.+?)\s+(?:mencionou você|mentioned you)/i, kind: "mention" },
  { re: /^(.+?)\s+(?:respondeu (?:ao|a) seu comentário|replied to your comment)/i, kind: "reply" },
  { re: /^(.+?)\s+(?:e mais \d+.*?|and \d+ others?\s+)?(?:comentou|comentaram|commented)(?:\s+(?:em|na|no|on))?\s+(?:sua|seu|your)\b/i, kind: "comment" },
];

export function isCommentEmail(subject: string) {
  return SUBJECT_RULES.some((r) => r.re.test(subject.trim()));
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");

function urls(text: string) {
  return (decode(text).match(/https?:\/\/[^\s"'<>)\]]+/g) ?? []);
}

// Link do post limpo (sem rastreio), mantendo o comentário em foco quando vier
export function cleanPostUrl(u: string): string | null {
  const m = decodeURIComponent(u).match(/feed\/update\/(urn:li:(?:activity|ugcPost|share):\d+)/);
  if (!m) return null;
  const c = decodeURIComponent(u).match(/commentUrn=(urn:li:comment:\([^)]+\))/);
  return `https://www.linkedin.com/feed/update/${m[1]}/` + (c ? `?commentUrn=${encodeURIComponent(c[1])}` : "");
}

export function cleanProfileUrl(u: string): string | null {
  const m = u.match(/linkedin\.com\/(?:comm\/)?in\/([^/?#\s]+)/);
  return m ? `https://www.linkedin.com/in/${m[1]}/` : null;
}

function htmlToText(html: string) {
  return decode(html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<br\s*\/?>|<\/(p|div|tr|td|h\d)>/gi, "\n").replace(/<[^>]+>/g, ""))
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

// Linhas que não são o texto do comentário
const NOISE = /^(https?:|ver |view |responder|reply|curtir|like|veja |see |você |you |este e-mail|this email|cancelar|unsubscribe|ajuda|help|linkedin|©|\[|\d+ (comentário|comment|reaç|reaction))/i;

export function parseLinkedinEmail(e: LinkedinEmail, ownSlug?: string): ParsedComment | null {
  const subject = (e.subject ?? "").trim();
  const rule = SUBJECT_RULES.find((r) => r.re.test(subject));
  if (!rule) return null;
  const author = subject.match(rule.re)![1].replace(/\s+e mais.*$|\s+and \d+ others?.*$/i, "").trim();
  const others = Number(subject.match(/(?:e mais|and)\s+(\d+)/i)?.[1] ?? 0);

  const all = urls(`${e.html ?? ""}\n${e.plain ?? ""}`);
  const post_url = all.map(cleanPostUrl).find(Boolean) ?? null;
  const own = ownSlug ? normalize(ownSlug) : "";
  const profiles = [...new Set(all.map(cleanProfileUrl).filter((p): p is string => !!p))]
    .filter((p) => !own || !normalize(p).includes(`/in/${own}/`));
  // perfil cujo slug mais parece o nome de quem comentou
  const first = normalize(author.split(" ")[0] ?? "");
  const profile_url = profiles.find((p) => first && normalize(p).includes(first)) ?? profiles[0] ?? null;

  // Texto do comentário: linhas depois da linha com o nome, até bater em link/botão
  const text = e.plain?.trim() ? e.plain : htmlToText(e.html ?? "");
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const nameKey = normalize(author);
  let start = lines.findIndex((l) => normalize(l).includes(nameKey) && /coment|comment|mencion|mention|respond|repl/i.test(l));
  if (start < 0) start = lines.findIndex((l) => normalize(l) === nameKey);
  // junta parágrafos até o primeiro link/botão; o bloco "Nome / cargo" é descartado
  const blocks: string[][] = [[]];
  if (start >= 0) {
    for (const l of lines.slice(start + 1)) {
      if (NOISE.test(l)) { if (blocks.flat().length) break; else continue; }
      if (!l) { if (blocks[blocks.length - 1].length) blocks.push([]); continue; }
      blocks[blocks.length - 1].push(l);
    }
  }
  const out = blocks.filter((b) => b.length && normalize(b[0]) !== nameKey).flat();
  const comment_text = out.join(" ").replace(/^["“]|["”]$/g, "").trim() || null;

  return { kind: rule.kind, author_name: author || null, others_count: others, comment_text, profile_url, post_url };
}

// ---------- Mensagem pronta (tom do Kauê, máx. 2 frases, sem link) ----------
const OI = ["Oi", "Opa"];
const TUDO = ["tudo certo?", "tudo bem?"];

export function suggestMessage(p: Pick<ParsedComment, "author_name" | "comment_text" | "kind">) {
  const nome = (p.author_name ?? "").split(" ")[0] || "tudo bem";
  const c = normalize(p.comment_text ?? "");
  const oi = pick(OI)!;
  // pediu pra ver no caso dele / quer ajuda
  if (/meu caso|minha (clinica|empresa|loja)|quero|tenho interesse|interess|me ajuda|como faco|faz pra|orcamento|valor|preco|privado|direct|dm\b/.test(c)) {
    return `${oi}, ${nome}! Te chamei aqui pra gente ver o seu caso. Me conta rapidinho: qual o serviço principal que vocês querem vender mais?`;
  }
  // dúvida
  if (c.includes("?") || /^(como|qual|quanto|onde|por que|porque|da pra|funciona)/.test(c)) {
    return `${oi}, ${nome}! Respondi lá no post, mas aqui fica mais fácil. Hoje vocês já anunciam pra trazer conversa no WhatsApp ou vai mais por indicação?`;
  }
  // genérico ("muito bom", "top")
  return `${oi}, ${nome}, ${pick(TUDO)} Vi que você comentou no meu post. Você cuida do marketing aí na empresa ou é mais curiosidade mesmo?`;
}

// Palavra-chave cadastrada no painel: devolve a mensagem dela, já com o nome
export type KeywordRule = { keywords: string[]; message: string; post_id?: string | null };

// Número do post, em qualquer formato de link: /feed/update/urn:li:activity:N ou /posts/...-activity-N-xxxx
export function postId(url: string | null): string | null {
  if (!url) return null;
  let u = url;
  try { u = decodeURIComponent(url); } catch { /* link mal formado: usa como veio */ }
  return u.match(/(?:activity|ugcPost|share)[:-](\d{15,})/)?.[1] ?? null;
}

export function matchRule(p: Pick<ParsedComment, "author_name" | "comment_text" | "post_url">, rules: KeywordRule[]) {
  if (!p.comment_text) return null;
  const id = postId(p.post_url);
  // primeiro as palavras deste post, depois as que valem para todos
  const order = [...rules.filter((r) => r.post_id && r.post_id === id), ...rules.filter((r) => !r.post_id)];
  for (const r of order) {
    const keyword = r.keywords.find((k) => k.trim() && matchesKeyword(p.comment_text!, [k]));
    if (!keyword) continue;
    const nome = (p.author_name ?? "").split(" ")[0];
    const message = nome ? r.message.replace(/\{nome\}/gi, nome) : r.message.replace(/,?\s*\{nome\}/gi, "");
    return { keyword, message };
  }
  return null;
}
