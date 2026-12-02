"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useLanguage } from "@/components/i18n/language-provider";

export default function ArchiveProject({ projectId, archived }: { projectId: string; archived: boolean }) {
  const { locale } = useLanguage();
  const es = locale === "es";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function change() {
    if (busy) return;
    if (!archived && !window.confirm(es ? "El proyecto quedará disponible para lectura y exportación. ¿Archivar?" : "O projeto ficará disponível para leitura e exportação. Arquivar?")) return;
    setBusy(true); setError("");
    try {
      const { error: failed } = await supabaseBrowser().rpc("scholar_set_project_archived", { p_project: projectId, p_archived: !archived });
      if (failed) throw failed;
      router.refresh();
    } catch (failed) {
      const message = (failed as { message?: string }).message || "";
      setError(message.includes("ACTIVE_PROJECT_LIMIT") ? (es ? "Archiva otro proyecto para liberar una plaza." : "Arquive outro projeto para liberar uma vaga.")
        : message.includes("READ_ONLY") ? (es ? "Necesitas una licencia activa para reactivar el proyecto." : "É necessário ter uma licença ativa para reativar o projeto.")
        : (es ? "No se pudo actualizar el proyecto. Inténtalo de nuevo." : "Não foi possível atualizar o projeto. Tente novamente."));
    } finally { setBusy(false); }
  }
  return <div className="mt-3"><button type="button" disabled={busy} onClick={() => void change()} className="text-sm text-teal underline disabled:opacity-50">{busy ? (es ? "Guardando…" : "Salvando…") : archived ? (es ? "Reactivar proyecto" : "Reativar projeto") : (es ? "Archivar proyecto" : "Arquivar projeto")}</button>{error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</div>;
}
