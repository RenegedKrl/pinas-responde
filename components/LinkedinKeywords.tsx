"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Rule = { id: string; keywords: string[]; message: string; active: boolean };
type Draft = { id: string | null; words: string; message: string };

const EMPTY: Draft = { id: null, words: "", message: "Oi, {nome}! " };

export default function LinkedinKeywords({ initial }: { initial: Rule[] }) {
  const [rules, setRules] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    if (!draft) return;
    const keywords = draft.words.split(",").map((w) => w.trim()).filter(Boolean);
    const message = draft.message.trim();
    if (!keywords.length || !message) return setErr("Preencha a palavra e a mensagem.");
    setBusy(true); setErr("");
    const sb = supabaseBrowser();
    const { data: auth } = await sb.auth.getUser();
    const cols = "id, keywords, message, active";
    const { data, error } = draft.id
      ? await sb.from("linkedin_keywords").update({ keywords, message }).eq("id", draft.id).select(cols).single()
      : await sb.from("linkedin_keywords").insert({ user_id: auth.user?.id, keywords, message }).select(cols).single();
    setBusy(false);
    if (error) return setErr("Não deu para salvar: " + error.message);
    setRules((l) => (draft.id ? l.map((r) => (r.id === data.id ? data : r)) : [...l, data]));
    setDraft(null);
  }

  async function toggle(r: Rule) {
    const { error } = await supabaseBrowser().from("linkedin_keywords").update({ active: !r.active }).eq("id", r.id);
    if (error) return setErr(error.message);
    setRules((l) => l.map((x) => (x.id === r.id ? { ...x, active: !r.active } : x)));
  }

  async function remove(r: Rule) {
    if (!confirm(`Apagar a palavra "${r.keywords.join(", ")}"?`)) return;
    const { error } = await supabaseBrowser().from("linkedin_keywords").delete().eq("id", r.id);
    if (error) return setErr(error.message);
    setRules((l) => l.filter((x) => x.id !== r.id));
  }

  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>Palavras-chave</b>
        {!draft && <button className="btn btn-sm btn-primary" onClick={() => { setErr(""); setDraft(EMPTY); }}>Nova palavra</button>}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Quem comentar uma destas palavras aparece no topo, já com a mensagem dela. O envio no privado é você quem faz.
      </p>
      {err && <div className="alert alert-err">{err}</div>}
      {rules.map((r) => (
        <div key={r.id} className="step" style={{ opacity: r.active ? 1 : 0.55 }}>
          <div className="row">
            {r.keywords.map((k) => <span key={k} className="chip">{k}</span>)}
            <div style={{ flex: 1 }} />
            <button className="btn btn-sm" onClick={() => toggle(r)}>{r.active ? "Pausar" : "Ativar"}</button>
            <button className="btn btn-sm" onClick={() => { setErr(""); setDraft({ id: r.id, words: r.keywords.join(", "), message: r.message }); }}>Editar</button>
            <button className="btn btn-sm btn-danger" onClick={() => remove(r)}>Apagar</button>
          </div>
          <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{r.message}</div>
        </div>
      ))}
      {!rules.length && !draft && <p className="muted">Nenhuma palavra cadastrada.</p>}
      {draft && (
        <div className="step" style={{ display: "grid", gap: 10 }}>
          <label>Palavras (separe por vírgula)
            <input value={draft.words} placeholder="mapa, quero o mapa" onChange={(e) => setDraft({ ...draft, words: e.target.value })} style={{ width: "100%" }} />
          </label>
          <label>Mensagem para o privado ({"{nome}"} vira o primeiro nome da pessoa)
            <textarea rows={4} value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} style={{ width: "100%" }} />
          </label>
          <div className="row">
            <button className="btn btn-sm btn-primary" disabled={busy} onClick={save}>{busy ? "Salvando..." : "Salvar"}</button>
            <button className="btn btn-sm" onClick={() => setDraft(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
