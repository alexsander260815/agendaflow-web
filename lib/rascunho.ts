"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { chaveDoRascunho, decidir, lerRascunho, type Rascunho } from "@/lib/rascunhoRegras";

export type EstadoRascunho = "nenhum" | "recuperado" | "conflito";

interface Opcoes<T> {
  /** Só começa depois que o que vem do servidor já preencheu o formulário. */
  pronto?: boolean;
  valores: T;
  aplicar: (valores: T) => void;
  /** Id do registro novo e como restaurá-lo. */
  id?: string;
  aplicarId?: (id: string) => void;
}

const apagar = (chave: string) => {
  try {
    localStorage.removeItem(chave);
  } catch {}
};

/** Nunca coloque em `valores` senha, chave Pix, dados de pagamento ou imagens. */
export function useRascunho<T>(formulario: string, { pronto = true, valores, aplicar, id, aplicarId }: Opcoes<T>) {
  const { perfil } = useAuth();
  const chave = perfil ? chaveDoRascunho(perfil.salao_id, perfil.id, formulario) : null;
  const json = JSON.stringify(valores);
  const atual = useRef(json);
  const sessao = useRef<{ chave: string; base: string; guardado: Rascunho | null; travado: boolean } | null>(null);
  const [estado, setEstado] = useState<EstadoRascunho>("nenhum");

  function recuperarDe(r: Rascunho) {
    aplicar(JSON.parse(r.valores) as T);
    if (r.id) aplicarId?.(r.id);
  }

  useEffect(() => {
    atual.current = json;
    if (!chave || !pronto) return;
    if (sessao.current?.chave !== chave) {
      const guardado = lerRascunho(localStorage, chave);
      const acao = decidir(guardado, json);
      sessao.current = { chave, base: json, guardado, travado: acao !== "nada" };
      if (acao === "restaurar") recuperarDe(guardado!);
      else if (acao === "nada") apagar(chave);
      setEstado(acao === "restaurar" ? "recuperado" : acao === "conflito" ? "conflito" : "nenhum");
      return;
    }
    const s = sessao.current;
    // Logo após restaurar, espera o formulário receber os valores antes de voltar a gravar.
    if (s.travado) {
      if (s.guardado && json === s.guardado.valores) s.travado = false;
      return;
    }
    if (json === s.base) return apagar(chave);
    try {
      localStorage.setItem(chave, JSON.stringify({ base: s.base, valores: json, id, em: Date.now() } satisfies Rascunho));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, pronto, json]);

  return {
    estado,
    recuperar() {
      if (sessao.current?.guardado) recuperarDe(sessao.current.guardado);
      setEstado("recuperado");
    },
    descartar() {
      const s = sessao.current;
      if (!s) return;
      apagar(s.chave);
      s.travado = false;
      aplicar(JSON.parse(s.base) as T);
      setEstado("nenhum");
    },
    /** Chamar SOMENTE depois que o servidor confirmar a gravação. */
    limpar() {
      const s = sessao.current;
      if (!s) return;
      apagar(s.chave);
      s.base = atual.current;
      s.travado = false;
      setEstado("nenhum");
    },
  };
}

/** Para reabrir uma janela (modal) que tinha algo digitado. */
export function useTemRascunho(formulario: string, aoEncontrar: () => void, pronto = true) {
  const { perfil } = useAuth();
  useEffect(() => {
    if (pronto && perfil && lerRascunho(localStorage, chaveDoRascunho(perfil.salao_id, perfil.id, formulario))) aoEncontrar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.id, pronto]);
}

/** Para apagar o rascunho de uma janela que já fechou, depois que o servidor confirmou. */
export function useApagarRascunho() {
  const { perfil } = useAuth();
  return (formulario: string) => {
    if (perfil) apagar(chaveDoRascunho(perfil.salao_id, perfil.id, formulario));
  };
}
