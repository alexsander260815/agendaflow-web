import { supabase } from "@/lib/supabase";

/** Atendimento concluído: operações únicas no banco (0040), com permissão, motivo e histórico. */
export async function reabrirConcluido(id: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc("reabrir_atendimento", { p_agendamento_id: id, p_motivo: motivo });
  if (error) throw error;
}

export async function excluirConcluido(id: string, motivo: string): Promise<void> {
  const { error } = await supabase.rpc("excluir_atendimento", { p_agendamento_id: id, p_motivo: motivo });
  if (error) throw error;
}

export interface EventoDoAtendimento { acao: string; usuario_nome: string; motivo: string | null; criado_em: string }

export async function listarHistorico(id: string): Promise<EventoDoAtendimento[]> {
  const { data, error } = await supabase.from("atendimento_historico").select("acao,usuario_nome,motivo,criado_em").eq("agendamento_id", id).order("criado_em");
  if (error) throw error;
  return data as EventoDoAtendimento[];
}

export async function consultarReabertura(perfilId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("consultar_permissao_reabertura", { p_perfil_id: perfilId });
  if (error) throw error;
  return data === true;
}

export async function definirReabertura(perfilId: string, permitido: boolean): Promise<void> {
  const { error } = await supabase.rpc("definir_permissao_reabertura", { p_perfil_id: perfilId, p_permitido: permitido });
  if (error) throw error;
}
