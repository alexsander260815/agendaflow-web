import { supabase } from "@/lib/supabase";
import { Servico } from "@/lib/types";
import { buscarTodos, porTexto } from "../paginacao";

export async function listarServicos(salaoId: string): Promise<Servico[]> {
  const linhas = await buscarTodos<Servico>(supabase, "servicos", { salao_id: salaoId });
  return linhas.sort(porTexto<Servico>((s) => s.nome));
}

export async function buscarServico(id: string): Promise<Servico | null> {
  const { data, error } = await supabase.from("servicos").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Servico | null;
}

export async function salvarServico(servico: Servico): Promise<void> {
  const { error } = await supabase.from("servicos").upsert(servico); // repetir com o mesmo id não duplica
  if (error) throw error;
}

export async function atualizarServico(id: string, servico: Servico): Promise<void> {
  const { error } = await supabase.from("servicos").update(servico).eq("id", id);
  if (error) throw error;
}

/** Arquiva (false) ou reativa (true). Falha se nenhuma linha foi alterada (ex.: sem permissão). */
export async function definirServicoAtivo(id: string, ativo: boolean): Promise<void> {
  const { data, error } = await supabase.from("servicos").update({ ativo }).eq("id", id).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Nenhum registro foi alterado.");
}

export async function deletarServico(id: string): Promise<void> {
  const { error } = await supabase.from("servicos").delete().eq("id", id);
  if (error) throw error;
}
