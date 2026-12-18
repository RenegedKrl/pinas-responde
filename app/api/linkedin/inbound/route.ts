import { NextRequest, NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { supabaseAdmin } from "@/lib/supabase-server";
import { matchRule, parseLinkedinEmail, suggestMessage, type LinkedinEmail } from "@/lib/linkedin";

export const runtime = "nodejs";

// Recebe do Google Apps Script (conta do Kauê) os e-mails de notificação do LinkedIn.
// Body: { id, subject, from, date, plain, html }. Header: x-pinas-secret.
export async function POST(req: NextRequest) {
  const secret = process.env.LINKEDIN_INBOUND_SECRET ?? "";
  const got = req.headers.get("x-pinas-secret") ?? "";
  if (!secret || !got || !safeEqual(got, secret)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const userId = process.env.LINKEDIN_USER_ID;
  if (!userId) return NextResponse.json({ error: "LINKEDIN_USER_ID ausente" }, { status: 500 });

  const e = (await req.json()) as LinkedinEmail;
  if (!e?.id || !e.subject) return NextResponse.json({ error: "id e subject obrigatórios" }, { status: 400 });
  if (e.from && !/linkedin\.com/i.test(e.from)) return NextResponse.json({ skipped: "remetente não é LinkedIn" });

  const p = parseLinkedinEmail(e, process.env.LINKEDIN_OWN_SLUG);
  if (!p) return NextResponse.json({ skipped: "não é comentário" });

  const sb = supabaseAdmin();
  const { data: rules, error: rulesError } = await sb.from("linkedin_keywords")
    .select("keywords, message, post_id").eq("user_id", userId).eq("active", true).order("created_at");
  if (rulesError) return NextResponse.json({ error: rulesError.message }, { status: 500 });
  const hit = matchRule(p, rules ?? []);

  const row = {
    user_id: userId,
    email_id: e.id,
    ...p,
    suggested_message: hit?.message ?? suggestMessage(p),
    matched_keyword: hit?.keyword ?? null,
    subject: e.subject.slice(0, 300),
    received_at: e.date ? new Date(e.date).toISOString() : new Date().toISOString(),
  };
  const { data, error } = await sb.from("linkedin_comments")
    .upsert(row, { onConflict: "user_id,email_id", ignoreDuplicates: true }).select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const isNew = !!data?.length;
  if (isNew) await notifyWhatsapp(row).catch(() => {});
  return NextResponse.json({ ok: true, new: isNew, parsed: p });
}

// Aviso opcional no WhatsApp do Kauê (CallMeBot). Só roda se as 2 variáveis existirem.
async function notifyWhatsapp(r: { author_name: string | null; comment_text: string | null; profile_url: string | null; suggested_message: string }) {
  const phone = process.env.CALLMEBOT_PHONE, key = process.env.CALLMEBOT_APIKEY;
  if (!phone || !key) return;
  const app = process.env.APP_URL ?? "";
  const text = `LinkedIn: ${r.author_name ?? "alguém"} comentou\n"${(r.comment_text ?? "").slice(0, 200)}"\n\nPerfil: ${r.profile_url ?? "-"}\n\nMensagem pronta:\n${r.suggested_message}\n\nPainel: ${app}/dashboard/linkedin`;
  const u = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&apikey=${encodeURIComponent(key)}&text=${encodeURIComponent(text)}`;
  await fetch(u, { signal: AbortSignal.timeout(8000) });
}
