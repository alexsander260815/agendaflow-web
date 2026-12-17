import { supabase } from '@/lib/supabase';
import { Despesa } from '@/lib/types';
import { buscarTodos, porInstante } from "../paginacao";

export async function listarDespesas(salaoId: string): Promise<Despesa[]> {
  const linhas = await buscarTodos<Despesa>(supabase, "despesas", { salao_id: salaoId });
  return linhas.sort(porInstante<Despesa>((d) => d.data_despesa)).reverse();
}

export async function salvarDespesa(despesa: Despesa): Promise<void> {
  const { error } = await supabase.from('despesas').insert(despesa);
  if (error) throw error;
}

export async function deletarDespesa(id: string): Promise<void> {
  const { error } = await supabase.from('despesas').delete().eq('id', id);
  if (error) throw error;
}
