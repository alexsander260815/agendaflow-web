import { supabase } from "@/lib/supabase";
import { Cliente } from "@/lib/types";
import { buscarTodos, porTexto } from "../paginacao";

export async function listarClientes(salaoId: string): Promise<Cliente[]> {
  const linhas = await buscarTodos<Cliente>(supabase, "clientes", { salao_id: salaoId });
  return linhas.sort(porTexto<Cliente>((c) => c.nome));
}

export async function buscarCliente(id: string): Promise<Cliente | null> {
  const { data, error } = await supabase.from("clientes").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Cliente | null;
}

export async function salvarCliente(cliente: Cliente): Promise<void> {
  const { error } = await supabase.from("clientes").upsert(cliente); // repetir com o mesmo id não duplica
  if (error) throw error;
}

export async function atualizarCliente(id: string, cliente: Cliente): Promise<void> {
  const { error } = await supabase.from("clientes").update(cliente).eq("id", id);
  if (error) throw error;
}

/** Arquiva (false) ou reativa (true). Falha se nenhuma linha foi alterada (ex.: sem permissão). */
export async function definirClienteAtivo(id: string, ativo: boolean): Promise<void> {
  const { data, error } = await supabase.from("clientes").update({ ativo }).eq("id", id).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Nenhum registro foi alterado.");
}

export async function deletarCliente(id: string): Promise<void> {
  const { error } = await supabase.from("clientes").delete().eq("id", id);
  if (error) throw error;
}
