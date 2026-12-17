import { supabase } from '@/lib/supabase';
import { FichaTecnica } from '@/lib/types';
import { buscarTodos, porInstante } from "../paginacao";

export async function listarFichasDoCliente(clienteId: string): Promise<FichaTecnica[]> {
  const linhas = await buscarTodos<FichaTecnica>(supabase, "fichas_tecnicas", { cliente_id: clienteId });
  return linhas.sort(porInstante<FichaTecnica>((f) => f.criado_em)).reverse();
}

export async function salvarFichaTecnica(ficha: FichaTecnica): Promise<void> {
  const { error } = await supabase.from('fichas_tecnicas').insert(ficha);
  if (error) throw error;
}

export async function enviarArquivoFicha(salaoId: string, prefixo: string, arquivo: Blob): Promise<string> {
  const caminho = `${salaoId}/${prefixo}_${Date.now()}_${crypto.randomUUID()}.png`;
  const { error } = await supabase.storage.from('fichas-tecnicas').upload(caminho, arquivo, {
    contentType: arquivo.type || 'image/png',
    upsert: false,
  });
  if (error) throw error;
  return supabase.storage.from('fichas-tecnicas').getPublicUrl(caminho).data.publicUrl;
}
