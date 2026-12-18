import { supabase } from "@/lib/supabase";
import { Agendamento } from "@/lib/types";
import { buscarTodos, porInstante } from "../paginacao";

export async function listarAgendamentos(salaoId: string): Promise<Agendamento[]> {
  const linhas = await buscarTodos<Agendamento>(supabase, "agenda_atendimentos", { salao_id: salaoId });
  return linhas.sort(porInstante<Agendamento>((a) => a.data_hora));
}

export async function buscarAgendamento(id: string): Promise<Agendamento | null> {
  const { data, error } = await supabase.from("agenda_atendimentos").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Agendamento | null;
}

/** A leitura vem de uma visão com avisos ("valor oculto", "detalhes ocultos") e a marca de transferência; nada disso é gravável. */
function soColunas({ valor_oculto: _v, detalhes_ocultos: _d, transferido_por: _t, ...colunas }: Agendamento) {
  return colunas;
}

export async function salvarAgendamento(agendamento: Agendamento): Promise<void> {
  const { error } = await supabase.from("agendamentos").insert(soColunas(agendamento));
  if (error) throw error;
}

export async function atualizarAgendamento(id: string, agendamento: Agendamento): Promise<void> {
  const { error } = await supabase.from("agendamentos").update(soColunas(agendamento)).eq("id", id);
  if (error) throw error;
}

export async function deletarAgendamento(id: string): Promise<void> {
  const { error } = await supabase.from("agendamentos").delete().eq("id", id);
  if (error) throw error;
}

export async function confirmarSinal(id: string): Promise<void> {
  const { error } = await supabase.from('agendamentos').update({ sinal_status: 'CONFIRMADO' }).eq('id', id);
  if (error) throw error;
}

export async function gerarCobrancaSinal(
  id: string,
  destino: "SALAO" | "PROFISSIONAL",
  recebedorPerfilId: string | null,
  valor: number,
  chavePix: string,
  nomeBeneficiario: string,
  cidade: string
): Promise<void> {
  const { error } = await supabase
    .from("agendamentos")
    .update({
      sinal_status: "PENDENTE",
      sinal_destino: destino,
      sinal_recebedor_perfil_id: recebedorPerfilId,
      sinal_valor: valor,
      sinal_chave_pix: chavePix,
      sinal_nome_beneficiario: nomeBeneficiario,
      sinal_cidade: cidade,
    })
    .eq("id", id);
  if (error) throw error;
}
