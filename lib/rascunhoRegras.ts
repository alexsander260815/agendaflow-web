// Regras puras dos rascunhos (sem React): o que guardar, por quanto tempo e quando é seguro recuperar.
// Rascunho NUNCA é registro salvo: fica só neste navegador, separado por salão e usuário.

export const PREFIXO = "af:rascunho:v1:";
export const VALIDADE_MS = 48 * 60 * 60 * 1000;

export interface Rascunho {
  base: string; // o que o formulário mostrava antes de digitar (inclui o que veio do servidor)
  valores: string;
  id?: string; // id do registro novo: repetir o envio não duplica
  em: number;
}

type Armazem = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export function chaveDoRascunho(salaoId: string, usuarioId: string, formulario: string): string {
  return `${PREFIXO}${salaoId}:${usuarioId}:${formulario}`;
}

export function lerRascunho(armazem: Armazem, chave: string, agora = Date.now()): Rascunho | null {
  try {
    const bruto = armazem.getItem(chave);
    if (!bruto) return null;
    const r = JSON.parse(bruto) as Rascunho;
    if (typeof r.valores !== "string" || typeof r.base !== "string" || agora - r.em > VALIDADE_MS) {
      armazem.removeItem(chave);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}

/** "conflito": o cadastro mudou desde o rascunho (outro aparelho, por exemplo) — só recupera se a pessoa pedir. */
export function decidir(r: Rascunho | null, base: string): "nada" | "restaurar" | "conflito" {
  if (!r || r.valores === base) return "nada";
  return r.base === base ? "restaurar" : "conflito";
}

/** Sair da conta apaga os rascunhos deste navegador. */
export function apagarTodosOsRascunhos(armazem: Armazem): void {
  const chaves: string[] = [];
  for (let i = 0; i < armazem.length; i++) {
    const k = armazem.key(i);
    if (k?.startsWith(PREFIXO)) chaves.push(k);
  }
  chaves.forEach((k) => armazem.removeItem(k));
}
