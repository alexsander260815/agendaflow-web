import { supabase } from "@/lib/supabase";

export interface PermissaoDaPessoa { chave: string; descricao: string; concedida: boolean; personalizada: boolean }

export async function listarPermissoesDaPessoa(perfilId: string): Promise<PermissaoDaPessoa[]> {
  const { data, error } = await supabase.rpc("permissoes_do_perfil", { p_perfil_id: perfilId });
  if (error) throw error;
  return data as PermissaoDaPessoa[];
}

export async function definirPermissaoDaPessoa(perfilId: string, chave: string, concedida: boolean): Promise<void> {
  const { error } = await supabase.rpc("definir_permissao_individual", { p_perfil_id: perfilId, p_chave: chave, p_concedida: concedida });
  if (error) throw error;
}
