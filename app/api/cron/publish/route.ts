import { NextResponse } from "next/server";
import { runDue } from "@/lib/publish";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Chamado a cada minuto pelo pg_cron do Supabase. Só processa posts já aprovados e vencidos.
// O banco antigo ainda chama esta rota sem "src": ignora, para não publicar em dobro.
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("src") !== "v2") return NextResponse.json({ skipped: true });
  return NextResponse.json(await runDue());
}
