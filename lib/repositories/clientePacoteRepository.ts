import { supabase } from "@/lib/supabase";
import { ClientePacote } from "@/lib/types";
import { buscarTodos } from "../paginacao";

export async function listarClientePacotes(salaoId: string): Promise<ClientePacote[]> {
  return buscarTodos<ClientePacote>(supabase, "cliente_pacotes", { salao_id: salaoId });
}

export async function listarClientePacotesPorCliente(clienteId: string): Promise<ClientePacote[]> {
  return buscarTodos<ClientePacote>(supabase, "cliente_pacotes", { cliente_id: clienteId });
}

export async function buscarClientePacote(id: string): Promise<ClientePacote | null> {
  const { data, error } = await supabase.from("cliente_pacotes").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as ClientePacote | null;
}

export async function comprarPacote(clientePacote: ClientePacote): Promise<void> {
  const { error } = await supabase.from("cliente_pacotes").insert(clientePacote);
  if (error) throw error;
}

export async function atualizarQuantidadeClientePacote(id: string, novaQuantidade: number): Promise<void> {
  const { error } = await supabase
    .from("cliente_pacotes")
    .update({ quantidade_restante: novaQuantidade })
    .eq("id", id);
  if (error) throw error;
}

// Remove um pacote cadastrado errado no cliente.
export async function deletarClientePacote(id: string): Promise<void> {
  const { error } = await supabase.from("cliente_pacotes").delete().eq("id", id);
  if (error) throw error;
}
