import { supabase } from "@/lib/supabase";
import { RetornoCliente } from "@/lib/types";
import { buscarTodos, porTexto } from "../paginacao";

export async function criarRetornoCliente(retorno: Omit<RetornoCliente, "id" | "criado_em">): Promise<void> {
  const { error } = await supabase.from("retornos_clientes").insert(retorno);
  if (error) throw error;
}

export async function listarRetornosPendentes(salaoId: string): Promise<RetornoCliente[]> {
  const linhas = await buscarTodos<RetornoCliente>(supabase, "retornos_clientes", { salao_id: salaoId, status: "PENDENTE" });
  return linhas.sort(porTexto<RetornoCliente>((r) => r.data_retorno));
}

export async function marcarStatusRetorno(id: string, status: RetornoCliente["status"]): Promise<void> {
  const { error } = await supabase.from("retornos_clientes").update({ status }).eq("id", id);
  if (error) throw error;
}
