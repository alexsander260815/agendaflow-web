import { supabase } from "@/lib/supabase";
import { AgendamentoServico } from "@/lib/types";
import { buscarTodos } from "../paginacao";

export async function listarAgendamentoServicos(salaoId: string): Promise<AgendamentoServico[]> {
  return buscarTodos<AgendamentoServico>(supabase, "agenda_itens", { salao_id: salaoId });
}

export async function listarItensPorAgendamento(agendamentoId: string): Promise<AgendamentoServico[]> {
  const { data, error } = await supabase
    .from("agenda_itens")
    .select("*")
    .eq("agendamento_id", agendamentoId);
  if (error) throw error;
  return data as AgendamentoServico[];
}

/** Uma operação só no banco: ou grava a comanda inteira ou nada. Preços que a pessoa não pode ver são mantidos pelo servidor. */
export async function salvarItensComanda(agendamentoId: string, itens: AgendamentoServico[]): Promise<void> {
  const { error } = await supabase.rpc("salvar_itens_agendamento", { p_agendamento_id: agendamentoId, p_itens: itens });
  if (error) throw error;
}

export async function marcarComoDescontado(itemId: string): Promise<void> {
  const { error } = await supabase
    .from("agendamento_servicos")
    .update({ pacote_descontado: true })
    .eq("id", itemId);
  if (error) throw error;
}

export async function marcarComissaoFechada(itemId: string): Promise<void> {
  const { error } = await supabase
    .from("agendamento_servicos")
    .update({ comissao_fechada: true })
    .eq("id", itemId);
  if (error) throw error;
}

export async function marcarComissoesFechadas(itemIds: string[]): Promise<void> {
  if (itemIds.length === 0) return;
  const { error } = await supabase
    .from('agendamento_servicos')
    .update({ comissao_fechada: true })
    .in('id', itemIds);
  if (error) throw error;
}

export async function deletarItensPorAgendamento(agendamentoId: string): Promise<void> {
  const { error } = await supabase.from("agendamento_servicos").delete().eq("agendamento_id", agendamentoId);
  if (error) throw error;
}

/** Marca o item e desconta a sessão numa operação só: repetir não desconta outra vez. */
export async function descontarSessaoDoItem(itemId: string, clientePacoteId: string): Promise<void> {
  const { error } = await supabase.rpc("descontar_sessao_do_item", { p_item_id: itemId, p_cliente_pacote_id: clientePacoteId });
  if (error) throw error;
}

/** Consumo de produtos dos serviços. As duas operações podem ser repetidas sem movimentar em dobro. */
export async function movimentarConsumo(agendamentoId: string, baixar: boolean): Promise<void> {
  const { error } = await supabase.rpc(baixar ? "baixar_consumo_automatico" : "devolver_consumo_automatico", { p_agendamento_id: agendamentoId });
  if (error) throw error;
}
