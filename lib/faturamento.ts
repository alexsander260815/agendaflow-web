/** Reabrir não é estornar: o que foi recebido continua no faturamento até a nova conclusão, o cancelamento ou a exclusão. */
export function contaNoFaturamento(a: { status: string; reaberto_em?: string | null }): boolean {
  return a.status === "CONCLUIDO" || !!a.reaberto_em;
}
