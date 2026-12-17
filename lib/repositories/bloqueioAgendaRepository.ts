import { supabase } from "@/lib/supabase";
import { BloqueioAgenda } from "@/lib/types";
import { buscarTodos, porInstante } from "../paginacao";

export async function criarBloqueioAgenda(
  bloqueio: Omit<BloqueioAgenda, "id" | "criado_em">
): Promise<void> {
  const { error } = await supabase.from("bloqueios_agenda").insert(bloqueio);
  if (error) throw error;
}

export async function listarBloqueiosAgenda(salaoId: string): Promise<BloqueioAgenda[]> {
  const linhas = await buscarTodos<BloqueioAgenda>(supabase, "bloqueios_agenda", { salao_id: salaoId });
  return linhas.sort(porInstante<BloqueioAgenda>((b) => b.data_inicio));
}

export async function deletarBloqueioAgenda(id: string): Promise<void> {
  const { error } = await supabase.from("bloqueios_agenda").delete().eq("id", id);
  if (error) throw error;
}
