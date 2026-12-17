import { supabase } from "@/lib/supabase";
import { FechamentoComissao } from "@/lib/types";

export async function salvarFechamentoComissao(fechamento: FechamentoComissao): Promise<void> {
  const { error } = await supabase.from("fechamentos_comissao").insert(fechamento);
  if (error) throw error;
}

/** Fechamento atômico, o mesmo do Android: o banco confere a permissão, fecha cada item no máximo uma vez e calcula o valor. */
export async function fecharComissao(profissionalId: string, itemIds: string[]): Promise<{ valorTotal: number; quantidade: number } | null> {
  const { data, error } = await supabase.rpc("fechar_comissao", { p_profissional_id: profissionalId, p_item_ids: itemIds });
  if (error) throw error;
  const linha = (data as { valor_total: number; quantidade_itens: number }[] | null)?.[0];
  return linha ? { valorTotal: linha.valor_total, quantidade: linha.quantidade_itens } : null;
}
