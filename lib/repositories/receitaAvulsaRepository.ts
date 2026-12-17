import { supabase } from "@/lib/supabase";
import { ReceitaAvulsa } from "@/lib/types";
import { buscarTodos } from "../paginacao";

export async function listarReceitasAvulsas(salaoId: string): Promise<ReceitaAvulsa[]> {
  return buscarTodos<ReceitaAvulsa>(supabase, "receitas_avulsas", { salao_id: salaoId });
}

export async function salvarReceitaAvulsa(receita: ReceitaAvulsa): Promise<void> {
  const { error } = await supabase.from("receitas_avulsas").insert(receita);
  if (error) throw error;
}
