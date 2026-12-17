import { supabase } from "@/lib/supabase";
import { MovimentacaoEstoque } from "@/lib/types";
import { buscarTodos, porInstante } from "../paginacao";

export async function listarMovimentacoes(salaoId: string): Promise<MovimentacaoEstoque[]> {
  const linhas = await buscarTodos<MovimentacaoEstoque>(supabase, "movimentacoes_estoque", { salao_id: salaoId });
  return linhas.sort(porInstante<MovimentacaoEstoque>((m) => m.criado_em)).reverse();
}

export async function salvarMovimentacao(mov: MovimentacaoEstoque): Promise<void> {
  const { error } = await supabase.from("movimentacoes_estoque").insert(mov);
  if (error) throw error;
}
