"use client";

import type { EstadoRascunho } from "@/lib/rascunho";

export default function AvisoRascunho({ rascunho }: { rascunho: { estado: EstadoRascunho; recuperar(): void; descartar(): void } }) {
  if (rascunho.estado === "nenhum") return null;
  const conflito = rascunho.estado === "conflito";
  return (
    <div role="status" className="mb-4 rounded-xl border border-accent/50 bg-accent/10 p-3 text-sm">
      <p>
        {conflito
          ? "Há um rascunho antigo, mas os dados desta tela mudaram desde então. Recuperar mesmo assim?"
          : "Rascunho recuperado. Ele ainda NÃO foi salvo: confira e toque em salvar."}
      </p>
      <div className="mt-2 flex gap-4">
        {conflito && (
          <button type="button" onClick={rascunho.recuperar} className="font-medium text-accent">
            Recuperar
          </button>
        )}
        <button type="button" onClick={rascunho.descartar} className="font-medium text-muted">
          Descartar rascunho
        </button>
      </div>
    </div>
  );
}
