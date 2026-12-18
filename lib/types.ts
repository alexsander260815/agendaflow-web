// Tipos espelhando as DTOs do app Android (data/remote/dto/*.kt), mesmos nomes de coluna do Postgres.

export interface Perfil {
  id: string;
  salao_id: string;
  nome: string;
  papel: "DONO" | "ADMIN" | "PROFISSIONAL" | string;
  foto_url: string | null;
  comissao_percentual: number;
  atende_clientes: boolean;
  papel_id: string | null;
  whatsapp_phone_number_id?: string | null;
  chave_pix?: string | null;
  pix_nome_beneficiario?: string | null;
  pix_cidade?: string | null;
  tema_visual?: string | null;
  meta_faturamento_mensal?: number | null;
  mensagem_confirmacao?: string | null;
  mensagem_remarcacao?: string | null;
  mensagem_cancelamento?: string | null;
  mensagem_retorno?: string | null;
  mensagem_sinal_pix?: string | null;
}

export interface Papel {
  id: string;
  salao_id: string | null;
  nome: string;
  is_personalizado: boolean;
}

export interface Permissao {
  id: string;
  chave: string;
  descricao: string;
}

export interface PapelPermissao {
  papel_id: string;
  permissao_id: string;
}

export interface PerfilPermissaoExcecao {
  id?: string;
  salao_id: string;
  perfil_id: string;
  permissao_id: string;
  concedida: boolean;
}

export type CategoriaVisibilidade = "AGENDA" | "AGENDA_EDITAR" | "CLIENTES" | "FINANCEIRO" | "COMISSAO" | "RELATORIOS";

export interface EscopoVisualizacao {
  id?: string;
  salao_id: string;
  usuario_id: string;
  categoria: CategoriaVisibilidade;
  modo: "PROPRIA" | "SELECIONADOS" | "EQUIPE";
  ve_dono: boolean;
}

export interface EscopoVisualizacaoConcessao {
  id?: string;
  salao_id: string;
  visualizador_id: string;
  alvo_id: string;
  categoria: CategoriaVisibilidade;
}

export interface Cliente {
  id: string;
  /** false = arquivado (migration 0037). */
  ativo?: boolean;
  salao_id: string;
  nome: string;
  telefone: string;
  observacoes: string;
  aniversario: string | null;
}

export interface Servico {
  id: string;
  /** false = arquivado (migration 0037). */
  ativo?: boolean;
  salao_id: string;
  nome: string;
  duracao_minutos: number;
  preco: number;
  categoria: string | null;
  variavel: boolean;
}

export interface Pacote {
  id: string;
  salao_id: string;
  nome: string;
  servico_id: string;
  quantidade_sessoes: number;
  preco: number;
}

export interface ClientePacote {
  id: string;
  salao_id: string;
  cliente_id: string;
  pacote_id: string;
  nome_pacote: string;
  servico_id: string;
  quantidade_restante: number;
}

export type StatusAgendamento = "AGENDADO" | "CONFIRMADO" | "CONCLUIDO" | "FALTOU" | "CANCELADO";

export interface Agendamento {
  /** Preenchido pelo banco enquanto um concluído está reaberto para correção (0040). */
  reaberto_em?: string | null;
  estoque_auto_descontado?: boolean;
  id: string;
  salao_id: string;
  cliente_id: string;
  profissional_id: string | null;
  data_hora: string; // ISO com offset, ex: 2026-07-21T09:00:00-03:00
  status: StatusAgendamento;
  observacoes: string;
  forma_pagamento: string | null;
  duracao_minutos: number | null; // sobrescreve a soma das durações dos serviços, quando definida
  duracao_prevista_minutos?: number | null; // quanto deve durar; o banco usa para recusar conflitos (migration 0030)
  sobreposicao_autorizada?: boolean; // só o Web envia, ao tocar em "Salvar mesmo assim"; uso único, o banco apaga (migration 0035)
  lembrete_enviado?: boolean; // controlado pela Edge Function enviar-lembretes, não pelo app
  sinal_status?: 'NAO_APLICAVEL' | 'PENDENTE' | 'CONFIRMADO' | string;
  sinal_destino?: 'SALAO' | 'PROFISSIONAL' | string | null;
  sinal_recebedor_perfil_id?: string | null;
  sinal_valor?: number;
  sinal_chave_pix?: string | null;
  sinal_nome_beneficiario?: string | null;
  sinal_cidade?: string | null;
  /** Só na leitura (0044). */
  valor_oculto?: boolean;
  detalhes_ocultos?: boolean;
  transferido_por?: string[];
  recorrencia_id?: string | null; // agrupa ocorrências geradas juntas por um agendamento recorrente
}

export interface AgendamentoServico {
  id: string;
  salao_id: string;
  agendamento_id: string;
  servico_id: string;
  nome_servico: string;
  preco: number;
  cliente_pacote_id: string | null;
  pacote_descontado: boolean;
  comissao_fechada: boolean;
  valor_oculto?: boolean;
}

export interface RetornoCliente {
  id: string;
  salao_id: string;
  cliente_id: string;
  profissional_id: string | null;
  agendamento_id: string | null;
  nome_servico: string;
  data_retorno: string;
  status: "PENDENTE" | "AVISADO" | "CONCLUIDO";
  criado_em: string;
}

export interface BloqueioAgenda {
  id: string;
  salao_id: string;
  profissional_id: string;
  data_inicio: string;
  data_fim: string;
  motivo: string;
  criado_por: string | null;
  criado_em: string;
}

export interface PermissoesUsuario {
  id?: string;
  salao_id: string;
  usuario_id: string;
  agenda_modo: "PROPRIA" | "SELECIONADOS" | "EQUIPE";
  agenda_cria: boolean;
  agenda_edita: boolean;
  agenda_cancela: boolean;
  agenda_ve_dono: boolean;
  financeiro_modo: "PROPRIO" | "SELECIONADOS" | "EQUIPE";
  financeiro_ve_dono: boolean;
}

export interface PermissaoVisualizacao {
  id?: string;
  salao_id: string;
  visualizador_id: string;
  alvo_id: string;
  ve_agenda: boolean;
  ve_financeiro: boolean;
}

// Item de comanda em memória (equivalente a ItemComanda no Android) — não é uma linha de tabela.
export interface ItemComanda {
  servico: Servico;
  usaPacote: boolean;
  clientePacoteId: string | null;
  precoCobrado: number;
  pacoteDescontado: boolean;
  comissaoFechada: boolean;
}

export type TipoMovimentacao = "ENTRADA" | "VENDA" | "CONSUMO" | "AJUSTE";

export interface Produto {
  id: string;
  salao_id: string;
  nome: string;
  unidade: string;
  preco: number;
  saldo: number;
  minimo: number;
}

export interface ProdutoComanda {
  valor_oculto?: boolean;
  id: string;
  salao_id: string;
  agendamento_id: string;
  produto_id: string;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  estoque_baixado: boolean;
  criado_em?: string;
}

export interface MovimentacaoEstoque {
  id: string;
  salao_id: string;
  produto_id: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  observacao: string;
  criado_em?: string;
}

export interface ServicoProduto {
  id: string;
  salao_id: string;
  servico_id: string;
  produto_id: string;
  quantidade_consumida: number;
}

export interface FechamentoComissao {
  id: string;
  salao_id: string;
  profissional_id: string;
  data_inicio: string;
  data_fim: string;
  valor_total: number;
}

export interface Despesa {
  id: string;
  salao_id: string;
  descricao: string;
  valor: number;
  data_despesa: string;
  categoria: 'ALUGUEL' | 'PRODUTOS_INSUMOS' | 'CONTAS_FIXAS' | 'MARKETING' | 'MANUTENCAO' | 'OUTROS' | string;
}

// Receita registrada na hora da venda de um pacote/assinatura — não na hora
// do uso das sessões (essas ficam de fora dos somatórios de receita de
// atendimento, senão contaria o mesmo dinheiro duas vezes). Mesmo modelo do
// Android (tabela receitas_avulsas, criada pelas migrations do app).
export interface ReceitaAvulsa {
  id: string;
  salao_id: string;
  cliente_id: string | null;
  cliente_pacote_id: string | null;
  origem: string;
  descricao: string;
  valor: number;
  data_receita: string;
}

export interface FichaTecnica {
  id: string;
  salao_id: string;
  cliente_id: string;
  profissional_id: string;
  agendamento_id: string | null;
  formula: string;
  observacoes: string;
  foto_antes_url: string | null;
  foto_depois_url: string | null;
  assinatura_url: string | null;
  criado_em: string;
}

export interface Convite {
  id: string;
  salao_id: string;
  codigo: string;
  papel: string;
  usado: boolean;
}

export interface Salao {
  id: string;
  nome: string;
  modo_comissao_pacote: string;
  cnpj: string | null;
  tipo_empresa: string | null;
  faturamento_mensal: string | null;
  endereco: string | null;
  cep: string | null;
  numero: string | null;
  bairro: string | null;
  celular_unidade: string | null;
  descricao: string | null;
  instagram_url: string | null;
  whatsapp: string | null;
  cliente_escolhe_profissional: boolean;
  duracao_padrao_minutos: number;
  antecedencia_minima_ativa: boolean;
  antecedencia_minima_minutos: number;
  logo_url: string | null;
  trial_fim: string | null;
  mensagem_confirmacao: string | null;
  acesso_liberado_manualmente: boolean;
  mensagem_remarcacao: string | null;
  mensagem_cancelamento: string | null;
  mensagem_retorno: string | null;
  tema_visual: string;
  meta_faturamento_mensal: number | null;
  custo_fixo_mensal: number | null;
  atendimentos_estimados_mes: number | null;
  margem_lucro_desejada: number | null;
  sinal_ativo: boolean;
  sinal_valor: number;
  chave_pix: string | null;
  pix_nome_beneficiario: string | null;
  pix_cidade: string | null;
  sinal_destino: 'SALAO' | 'PROFISSIONAL' | string;
  forcar_mensagem_padrao: boolean;
}

export type StatusFilaEspera = "ATIVO" | "ATENDIDO" | "CANCELADO";

// Cliente quer um dia/horário lotado — fica anotado aqui até o salão avisar
// (WhatsApp) que abriu vaga. Não reserva nem bloqueia nada na agenda.
export interface FilaEspera {
  id: string;
  salao_id: string;
  cliente_id: string;
  servico_id: string | null;
  profissional_id: string | null;
  data_desejada: string; // "yyyy-MM-dd"
  observacao: string;
  status: StatusFilaEspera;
  criado_em?: string;
}

export interface HorarioFuncionamento {
  id: string;
  salao_id: string;
  // null = horário do salão inteiro (comportamento original); preenchido =
  // horário específico desse profissional, some da lista do salão.
  profissional_id: string | null;
  dias: number[]; // 0=Dom .. 6=Sáb
  abertura: string; // "HH:mm"
  fechamento: string; // "HH:mm"
}

export interface Plano {
  id: string;
  nome: string;
  faixa_min: number;
  faixa_max: number | null;
  frequencia: "MENSAL" | "ANUAL";
  preco: number;
  ativo: boolean;
}

export type StatusAssinatura = "PENDENTE" | "ATIVA" | "CANCELADA" | "ATRASADA" | string;

export interface Assinatura {
  id: string;
  salao_id: string;
  plano_id: string;
  mercadopago_preapproval_id: string | null;
  status: StatusAssinatura;
  data_inicio: string | null;
  data_proxima_cobranca: string | null;
}

export interface SuporteMensagem {
  id?: string;
  salao_id: string;
  remetente_nome: string;
  mensagem: string;
  status: string;
}

// Formatos de resposta das edge functions (não são linhas de tabela).
export interface SalaoPainel {
  salaoId: string;
  nomeSalao: string;
  contato: string;
  statusAssinatura: StatusAssinatura;
  nomePlano?: string;
  precoPlano?: number;
  assinaturaId?: string;
  mercadopagoPreapprovalId?: string;
  acessoLiberadoManualmente: boolean;
  trialFim?: string;
}

export interface SuporteMensagemPainel {
  id: string;
  salaoId?: string;
  nomeSalao: string;
  whatsapp?: string | null;
  celularUnidade?: string | null;
  remetenteNome: string;
  mensagem: string;
  status: string;
  criadoEm: string;
}
