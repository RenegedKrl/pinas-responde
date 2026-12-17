import { requireUser } from "@/lib/supabase-server";
import LinkedinList from "@/components/LinkedinList";

export const dynamic = "force-dynamic";

export default async function Linkedin() {
  const { sb } = await requireUser();
  const { data } = await sb.from("linkedin_comments")
    .select("id, kind, author_name, others_count, comment_text, profile_url, post_url, suggested_message, status, received_at")
    .order("received_at", { ascending: false }).limit(300);
  return (
    <>
      <h1>LinkedIn</h1>
      <p className="muted" style={{ marginTop: -6 }}>
        Comentários nos seus posts, lidos dos e-mails de notificação do LinkedIn. Abra o perfil, cole a mensagem no privado e marque como respondido.
      </p>
      <LinkedinList initial={data ?? []} />
    </>
  );
}
