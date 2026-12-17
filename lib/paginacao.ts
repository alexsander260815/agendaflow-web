// O servidor corta cada resposta num máximo de linhas ("Max rows"), sem avisar. Toda lista que cresce com o uso é lida em páginas.
// A página seguinte começa DEPOIS do último id recebido: registros criados ou apagados durante a leitura não fazem outro ser
// repetido nem pulado. O fim é a contagem exata ou uma página vazia — nunca o tamanho da página.

export const TAMANHO_DA_PAGINA = 1000;

export type Pagina<T> = { itens: T[]; total: number | null };

export async function buscarTodasAsPaginas<T extends { id?: string | null }>(
  pagina: (depoisDoId: string | null, limite: number, contar: boolean) => Promise<Pagina<T>>,
  tamanho = TAMANHO_DA_PAGINA,
): Promise<T[]> {
  const todos: T[] = [];
  let cursor: string | null = null;
  let total: number | null = null;
  for (;;) {
    const atual: Pagina<T> = await pagina(cursor, tamanho, cursor === null);
    if (cursor === null) total = atual.total;
    if (atual.itens.length === 0) break;
    todos.push(...atual.itens);
    const proximo = String(atual.itens[atual.itens.length - 1].id);
    // Sem avanço seria um laço sem fim e uma lista errada: melhor falhar do que mostrar valores incorretos.
    if (cursor !== null && proximo <= cursor) throw new Error("A leitura em páginas não avançou.");
    cursor = proximo;
    if (total !== null && todos.length >= total) break;
  }
  return todos;
}

/** Todas as linhas de `tabela` em que cada coluna de `iguais` tem o valor dado, em ordem de id. */
export async function buscarTodos<T extends { id?: string | null }>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cliente: { from: (tabela: string) => any },
  tabela: string,
  iguais: Record<string, string>,
): Promise<T[]> {
  return buscarTodasAsPaginas<T>(async (depois, limite, contar) => {
    let consulta = cliente.from(tabela).select("*", contar ? { count: "exact" } : undefined);
    for (const [coluna, valor] of Object.entries(iguais)) consulta = consulta.eq(coluna, valor);
    if (depois !== null) consulta = consulta.gt("id", depois);
    const { data, error, count } = await consulta.order("id", { ascending: true }).limit(limite);
    if (error) throw error;
    return { itens: (data ?? []) as T[], total: contar ? (count ?? null) : null };
  });
}

export function porTexto<T>(valor: (item: T) => string | null | undefined) {
  return (a: T, b: T) => (valor(a) ?? "").localeCompare(valor(b) ?? "", "pt-BR");
}

export function porInstante<T>(valor: (item: T) => string | null | undefined) {
  return (a: T, b: T) => Date.parse(valor(a) ?? "") - Date.parse(valor(b) ?? "") || 0;
}
