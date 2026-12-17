import { supabase } from "@/lib/supabase";
import { Pacote } from "@/lib/types";
import { buscarTodos } from "../paginacao";

export async function listarPacotes(salaoId: string): Promise<Pacote[]> {
  return buscarTodos<Pacote>(supabase, "pacotes", { salao_id: salaoId });
}

export async function salvarPacote(pacote: Pacote): Promise<void> {
  const { error } = await supabase.from("pacotes").insert(pacote);
  if (error) throw error;
}

export async function deletarPacote(id: string): Promise<void> {
  const { error } = await supabase.from("pacotes").delete().eq("id", id);
  if (error) throw error;
}
