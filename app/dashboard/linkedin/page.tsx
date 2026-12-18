import { requireUser } from "@/lib/supabase-server";
import LinkedinKeywords from "@/components/LinkedinKeywords";
import LinkedinList from "@/components/LinkedinList";

export const dynamic = "force-dynamic";

export default async function Linkedin() {
  const { sb } = await requireUser();
  const [{ data }, { data: rules }] = await Promise.all([
    sb.from("linkedin_comments")
    .select("matched_keyword, id, kind, author_name, others_count, comment_text, profile_url, post_url, suggested_message, status, received_at")
    .order("received_at", { ascending: false }).limit(300),
    sb.from("linkedin_keywords").select("id, keywords, message, active, post_url, post_name").order("created_at"),
  ]);
  return (
    <>
      <h1>LinkedIn</h1>
      <p className="muted" style={{ marginTop: -6 }}>
        Comentários nos seus posts, lidos dos e-mails de notificação do LinkedIn. Abra o perfil, cole a mensagem no privado e marque como respondido.
      </p>
      <LinkedinKeywords initial={rules ?? []} />
      <LinkedinList initial={data ?? []} />
    </>
  );
}
