import { supabase } from "@/lib/supabase";
import { HorarioFuncionamento } from "@/lib/types";
import { buscarTodos } from "../paginacao";

export async function listarHorarios(salaoId: string): Promise<HorarioFuncionamento[]> {
  return buscarTodos<HorarioFuncionamento>(supabase, "horarios_funcionamento", { salao_id: salaoId });
}

export async function salvarHorario(horario: HorarioFuncionamento): Promise<void> {
  const { error } = await supabase.from("horarios_funcionamento").insert(horario);
  if (error) throw error;
}

export async function deletarHorario(id: string): Promise<void> {
  const { error } = await supabase.from("horarios_funcionamento").delete().eq("id", id);
  if (error) throw error;
}
