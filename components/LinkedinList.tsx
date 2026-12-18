"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Item = {
  id: string; kind: string; author_name: string | null; others_count: number; comment_text: string | null;
  profile_url: string | null; post_url: string | null; suggested_message: string | null; status: string; received_at: string;
  matched_keyword: string | null;
};

const KIND: Record<string, string> = { comment: "comentou", mention: "mencionou você", reply: "respondeu seu comentário" };

export default function LinkedinList({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<"pendente" | "todos">("pendente");
  const [copied, setCopied] = useState<string | null>(null);

  async function setStatus(id: string, status: string) {
    setItems((l) => l.map((i) => (i.id === id ? { ...i, status } : i)));
    await supabaseBrowser().from("linkedin_comments").update({ status }).eq("id", id);
  }
  async function copy(i: Item) {
    await navigator.clipboard.writeText(i.suggested_message ?? "");
    setCopied(i.id);
    setTimeout(() => setCopied(null), 1500);
  }

  // quem usou uma palavra-chave aparece primeiro entre os pendentes
  const hot = (i: Item) => (i.status === "pendente" && i.matched_keyword ? 0 : 1);
  const shown = items.filter((i) => filter === "todos" || i.status === "pendente").sort((x, y) => hot(x) - hot(y));
  const pend = items.filter((i) => i.status === "pendente").length;

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <button className={`btn btn-sm ${filter === "pendente" ? "btn-primary" : ""}`} onClick={() => setFilter("pendente")}>Pendentes ({pend})</button>
        <button className={`btn btn-sm ${filter === "todos" ? "btn-primary" : ""}`} onClick={() => setFilter("todos")}>Todos ({items.length})</button>
      </div>
      <div className="grid">
        {shown.map((i) => (
          <div key={i.id} className="card" style={hot(i) === 0 ? { borderColor: "var(--brand)" } : undefined}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <b>{i.author_name ?? "Alguém"}</b>{i.others_count > 0 && <span className="muted"> e mais {i.others_count}</span>}
                <span className="muted"> {KIND[i.kind] ?? "comentou"} · {new Date(i.received_at).toLocaleString("pt-BR")}</span>
              </div>
              {i.matched_keyword && <span className="chip">Palavra: {i.matched_keyword}</span>}
              <span className={`badge ${i.status === "respondido" ? "badge-on" : ""}`}>{i.status}</span>
            </div>
            {i.comment_text && <p style={{ margin: "10px 0", whiteSpace: "pre-wrap" }}>“{i.comment_text}”</p>}
            {i.others_count > 0 && <p className="muted" style={{ fontSize: 13 }}>E-mail agrupado: veja os outros comentários direto no post.</p>}
            <div className="step" style={{ background: "var(--bg)", marginTop: 10 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>Mensagem pronta pro privado</div>
              <div style={{ whiteSpace: "pre-wrap" }}>{i.suggested_message}</div>
            </div>
            <div className="row">
              <button className="btn btn-sm btn-primary" onClick={() => copy(i)}>{copied === i.id ? "Copiada!" : "Copiar mensagem"}</button>
              {i.profile_url && <a className="btn btn-sm" href={i.profile_url} target="_blank" rel="noreferrer">Abrir perfil</a>}
              {i.post_url && <a className="btn btn-sm" href={i.post_url} target="_blank" rel="noreferrer">Abrir post</a>}
              <div style={{ flex: 1 }} />
              {i.status === "pendente" ? (
                <>
                  <button className="btn btn-sm" onClick={() => setStatus(i.id, "respondido")}>Marcar respondido</button>
                  <button className="btn btn-sm btn-danger" onClick={() => setStatus(i.id, "ignorado")}>Ignorar</button>
                </>
              ) : (
                <button className="btn btn-sm" onClick={() => setStatus(i.id, "pendente")}>Voltar pra pendente</button>
              )}
            </div>
          </div>
        ))}
        {!shown.length && <div className="card muted" style={{ textAlign: "center", padding: 30 }}>Nenhum comentário {filter === "pendente" ? "pendente" : "ainda"}.</div>}
      </div>
    </>
  );
}
