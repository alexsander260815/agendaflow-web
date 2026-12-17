/** Mensagem em linguagem comum para uma gravação não confirmada. Não afirma que nada foi salvo: a resposta pode ter se perdido. */
export function mensagemDeGravacao(erro: unknown): string {
  const texto = String((erro as { message?: string } | null)?.message ?? erro).toLowerCase();
  if (texto.includes("ativo") && (texto.includes("schema cache") || texto.includes("does not exist"))) {
    return "O arquivamento ainda não está disponível no servidor. Nada foi alterado.";
  }
  if (texto.includes("failed to fetch") || texto.includes("networkerror") || texto.includes("load failed")) {
    return "Sem conexão com a internet. O servidor não confirmou a gravação. O que você digitou continua na tela: tente novamente.";
  }
  const recusa = /sem permissão para [^.]+\./.exec(texto);
  if (recusa) return `Você não tem ${recusa[0].slice(4)} Nada foi alterado.`;
  // Recusas de regra das operações controladas já vêm escritas para a pessoa.
  if (/nada foi alterado|atualize a tela/.test(texto)) return String((erro as { message?: string }).message);
  if (texto.includes("row-level security")) return "O servidor não permitiu esta alteração para o seu usuário.";
  return "Não foi possível confirmar a gravação. O que você digitou continua na tela: tente novamente.";
}
