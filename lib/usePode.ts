"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { podeExecutar } from "@/lib/authorization";

/** Só esconde botões: quem decide de verdade é o servidor (migration 0038). Enquanto não carrega, não oferece. */
export function usePode(chave: string): boolean {
  const { perfil } = useAuth();
  const [pode, setPode] = useState(false);
  useEffect(() => {
    if (perfil) podeExecutar(perfil, chave).then(setPode, () => setPode(false));
  }, [perfil, chave]);
  return pode;
}

/** Como o usePode, mas diz quando ainda está carregando (null): para não mostrar "acesso restrito" antes da hora. */
export function useAcesso(chave: string): boolean | null {
  const { perfil } = useAuth();
  const [pode, setPode] = useState<boolean | null>(null);
  useEffect(() => {
    if (perfil) podeExecutar(perfil, chave).then(setPode, () => setPode(false));
  }, [perfil, chave]);
  return pode;
}
