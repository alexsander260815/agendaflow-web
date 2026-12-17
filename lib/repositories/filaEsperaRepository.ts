import { supabase } from "@/lib/supabase";
import { FilaEspera } from "@/lib/types";
import { buscarTodos, porTexto } from "../paginacao";

export async function criarFilaEspera(item: Omit<FilaEspera, "criado_em">): Promise<void> {
  const { error } = await supabase.from("fila_espera").insert(item);
  if (error) throw error;
}

export async function listarFilaEspera(salaoId: string): Promise<FilaEspera[]> {
  const linhas = await buscarTodos<FilaEspera>(supabase, "fila_espera", { salao_id: salaoId });
  return linhas.sort(porTexto<FilaEspera>((f) => f.data_desejada));
}

export async function atualizarStatusFilaEspera(id: string, status: FilaEspera["status"]): Promise<void> {
  const { error } = await supabase.from("fila_espera").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deletarFilaEspera(id: string): Promise<void> {
  const { error } = await supabase.from("fila_espera").delete().eq("id", id);
  if (error) throw error;
}
