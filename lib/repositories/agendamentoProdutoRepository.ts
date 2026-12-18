import { supabase } from "@/lib/supabase";
import { ProdutoComanda } from "@/lib/types";

export async function listarProdutosDaComanda(agendamentoId: string): Promise<ProdutoComanda[]> {
  const { data, error } = await supabase
    .from("agenda_produtos")
    .select("*")
    .eq("agendamento_id", agendamentoId)
    .order("criado_em", { ascending: true });
  if (error) throw error;
  return data as ProdutoComanda[];
}

/** Troca, numa transação, as linhas ainda não vendidas (a mesma função do Android). */
export async function salvarProdutosDaComanda(
  agendamentoId: string,
  _salaoId: string,
  produtos: Omit<ProdutoComanda, "id" | "salao_id" | "agendamento_id" | "estoque_baixado">[]
): Promise<void> {
  const { error } = await supabase.rpc("salvar_produtos_agendamento", { p_agendamento_id: agendamentoId, p_produtos: produtos });
  if (error) throw error;
}

export async function concluirVendaProdutos(agendamentoId: string, formaPagamento: string): Promise<void> {
  const { error } = await supabase.rpc("concluir_venda_produtos", {
    p_agendamento_id: agendamentoId,
    p_forma_pagamento: formaPagamento,
  });
  if (error) throw error;
}

// Contraparte de concluirVendaProdutos — devolve estoque de produtos vendidos
// e sessões de pacote descontadas quando uma comanda CONCLUIDO é cancelada,
// marcada como falta, ou reaberta.
export async function estornarComanda(agendamentoId: string): Promise<void> {
  const { error } = await supabase.rpc("estornar_comanda", {
    p_agendamento_id: agendamentoId,
  });
  if (error) throw error;
}
