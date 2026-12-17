"use client";

import { useEffect, useState } from "react";
import { EventoDoAtendimento, listarHistorico } from "@/lib/repositories/reaberturaRepository";

const ACOES: Record<string, string> = {
  REABERTURA: "Reaberto", NOVA_CONCLUSAO: "Concluído de novo", CANCELAMENTO: "Cancelado após reabertura",
  FALTA: "Falta após reabertura", EXCLUSAO: "Excluído",
};

/** Histórico de reaberturas. Sem permissão ou sem rede, a lista só não aparece. */
export function HistoricoDoAtendimento({ id, versao }: { id: string; versao: string }) {
  const [eventos, setEventos] = useState<EventoDoAtendimento[]>([]);
  useEffect(() => {
    let vivo = true;
    listarHistorico(id).then((e) => { if (vivo) setEventos(e); }).catch(() => {});
    return () => { vivo = false; };
  }, [id, versao]);
  if (eventos.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 text-xs text-muted">
      {eventos.map((e) => (
        <li key={e.criado_em}>
          {ACOES[e.acao] ?? e.acao} por {e.usuario_nome} em {new Date(e.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
          {e.motivo ? `: ${e.motivo}` : ""}
        </li>
      ))}
    </ul>
  );
}

export function PedirMotivo({ acao, ocupado, onConfirmar, onVoltar }: {
  acao: "REABRIR" | "EXCLUIR"; ocupado: boolean; onConfirmar: (motivo: string) => void; onVoltar: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const excluindo = acao === "EXCLUIR";
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
        <p className="mb-2 font-medium">{excluindo ? "Excluir atendimento?" : "Reabrir atendimento?"}</p>
        <p className="mb-3 text-sm text-muted">
          {excluindo
            ? "O atendimento sai do faturamento e produtos e pacotes voltam ao saldo. Fica registrado quem excluiu e por quê."
            : "Produtos e pacotes voltam ao saldo até concluir de novo. O pagamento recebido continua registrado: isto não é um estorno."}
        </p>
        <textarea
          value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={3} placeholder="Motivo (obrigatório)"
          className="mb-4 w-full rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <div className="flex justify-end gap-2">
          <button onClick={onVoltar} className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-surface-alt">Voltar</button>
          <button
            onClick={() => onConfirmar(motivo.trim())} disabled={ocupado || motivo.trim().length < 5}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-50"
          >
            {excluindo ? "Excluir" : "Reabrir"}
          </button>
        </div>
      </div>
    </div>
  );
}
