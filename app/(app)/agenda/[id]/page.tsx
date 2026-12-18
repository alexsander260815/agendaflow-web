"use client";

import AvisoRascunho from "@/components/AvisoRascunho";
import { useRascunho } from "@/lib/rascunho";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  MessageCircle,
  Landmark,
  Minus,
  Package,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Scissors,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { profissionaisEditaveis } from "@/lib/authorization";
import { HistoricoDoAtendimento, PedirMotivo } from "@/components/ReaberturaDoAtendimento";
import { excluirConcluido, reabrirConcluido } from "@/lib/repositories/reaberturaRepository";
import { mensagemDeGravacao } from "@/lib/falhaGravacao";
import { useAuth } from "@/lib/auth-context";
import { usePode } from "@/lib/usePode";
import {
  buscarAgendamento,
  atualizarAgendamento,
  salvarAgendamento as salvarAgendamentoRepo,
  deletarAgendamento as deletarAgendamentoRepo,
  listarAgendamentos,
  listarAgendamentoServicos,
  listarItensPorAgendamento,
  salvarItensComanda,
  listarClientes,
  salvarCliente,
  listarServicos,
  listarEquipe,
  listarClientePacotesPorCliente,
  descontarSessaoDoItem,
  movimentarConsumo,
  confirmarSinal,
  gerarCobrancaSinal,
  buscarMeuSalao,
  listarProdutos,
  listarProdutosDaComanda,
  salvarProdutosDaComanda,
  concluirVendaProdutos,
  estornarComanda,
} from "@/lib/repositories";
import { criarRetornoCliente, listarBloqueiosAgenda } from "@/lib/repositories";
import { registrarAuditoria } from "@/lib/auditoria";
import { Agendamento, AgendamentoServico, Cliente, ClientePacote, ItemComanda, Perfil, Produto, ProdutoComanda, Salao, Servico } from "@/lib/types";
import { converterIsoParaMillis, converterMillisParaIso, formatarMoeda, formatarStatus } from "@/lib/datetime";
import {
  concluirComandaGravando,
  ErroComanda,
  estornarSeNecessario,
  gravarItensEProdutos,
  mensagemDeErro,
  type RepositorioComanda,
} from "@/lib/comandaFluxo";
import { abrirWhatsApp } from "@/lib/whatsapp";
import { montarPixCopiaECola } from "@/lib/pix";
import { mensagemEfetiva, mensagemPadraoConfirmacao, mensagemSinalPixPersonalizada, montarMensagemSinalPix, substituirMarcadores } from "@/lib/mensagens";
import Avatar from "@/components/Avatar";

const inputClass =
  "flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-4 py-3 transition-colors focus-within:border-accent";

// Acesso ao banco usado pelas regras de gravação/conclusão da comanda (lib/comandaFluxo.ts, coberto por testes).
const repositorioComanda: RepositorioComanda = {
  buscarStatus: async (id) => (await buscarAgendamento(id))?.status ?? null,
  salvarItens: salvarItensComanda,
  salvarProdutos: salvarProdutosDaComanda,
  listarProdutos: listarProdutosDaComanda,
  concluirVenda: concluirVendaProdutos,
  listarItens: listarItensPorAgendamento,
  estornar: estornarComanda,
};

const STATUS_ESTILO: Record<string, string> = {
  AGENDADO: "bg-info/12 text-info",
  CONFIRMADO: "bg-success/12 text-success",
  CONCLUIDO: "bg-finalizado/12 text-finalizado",
  FALTOU: "bg-warning/12 text-warning",
  CANCELADO: "bg-danger/12 text-danger",
};

export default function AgendamentoFormPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-5">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        </div>
      }
    >
      <AgendamentoFormInner />
    </Suspense>
  );
}

function AgendamentoFormInner() {
  const { perfil } = useAuth();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const editando = params.id !== "novo";
  const agendamentoId = editando ? params.id : null;
  const usuarioEProfissional = perfil?.papel === "PROFISSIONAL";
  const podeEditarFinanceiro = usePode("editar_financeiro");
  const podeReabrir = usePode("reabrir_atendimento");
  const podeAlterarPreco = usePode("alterar_precos");
  const podeDesconto = usePode("conceder_desconto");
  const podePrecoColegas = usePode("alterar_precos_colegas");
  const podeTransferir = usePode("transferir_agendamentos");
  const [editaveis, setEditaveis] = useState<string[] | null>([]);
  useEffect(() => { if (perfil) profissionaisEditaveis(perfil).then(setEditaveis, () => setEditaveis([perfil.id])); }, [perfil]);
  const [pedirMotivo, setPedirMotivo] = useState<"REABRIR" | "EXCLUIR" | null>(null);

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [equipe, setEquipe] = useState<Perfil[]>([]);
  const [agendamentoAtual, setAgendamentoAtual] = useState<Agendamento | null>(null);

  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [profissionalSelecionadoId, setProfissionalSelecionadoId] = useState<string | null>(
    searchParams.get("profissionalId")
  );
  const [dataSelecionada, setDataSelecionada] = useState<string>(() => {
    const millis = searchParams.get("data") ? Number(searchParams.get("data")) : Date.now();
    const d = new Date(millis);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [horaSelecionada, setHoraSelecionada] = useState<string>(() => {
    const minutos = searchParams.get("hora") ? Number(searchParams.get("hora")) : 9 * 60;
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  });
  const [observacoes, setObservacoes] = useState("");
  const [itensComanda, setItensComanda] = useState<ItemComanda[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [produtosComanda, setProdutosComanda] = useState<ProdutoComanda[]>([]);
  const [pacotesAtivos, setPacotesAtivos] = useState<Map<string, ClientePacote>>(new Map());

  const [mostrarSeletorCliente, setMostrarSeletorCliente] = useState(false);
  const [mostrarSeletorServico, setMostrarSeletorServico] = useState(false);
  const [mostrarSeletorProduto, setMostrarSeletorProduto] = useState(false);
  const [termoBuscaProduto, setTermoBuscaProduto] = useState("");
  const [termoBuscaServico, setTermoBuscaServico] = useState("");
  const [mostrarPagamento, setMostrarPagamento] = useState(false);
  const [diasParaRetorno, setDiasParaRetorno] = useState("");
  const [mostrarExclusao, setMostrarExclusao] = useState(false);
  const [mostrarExclusaoSerie, setMostrarExclusaoSerie] = useState(false);
  const [mensagemConflito, setMensagemConflito] = useState<string | null>(null);
  const [indiceEditandoPreco, setIndiceEditandoPreco] = useState<number | null>(null);
  const [precoEditado, setPrecoEditado] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmandoSinal, setConfirmandoSinal] = useState(false);
  const [duracaoManual, setDuracaoManual] = useState<number | null>(null);
  const [salao, setSalao] = useState<Salao | null>(null);
  const [gerandoSinal, setGerandoSinal] = useState(false);
  const [mensagemSinal, setMensagemSinal] = useState<string | null>(null);
  const [concluindo, setConcluindo] = useState(false);
  const [mensagemErroConcluir, setMensagemErroConcluir] = useState<string | null>(null);
  const [alterandoStatus, setAlterandoStatus] = useState(false);
  const [mensagemErroStatus, setMensagemErroStatus] = useState<string | null>(null);
  const [repetir, setRepetir] = useState(false);
  const [frequenciaRepeticao, setFrequenciaRepeticao] = useState<"SEMANAL" | "QUINZENAL" | "MENSAL">("SEMANAL");
  const [quantidadeRepeticoes, setQuantidadeRepeticoes] = useState("4");
  const [mensagemRecorrencia, setMensagemRecorrencia] = useState<string | null>(null);
  const [excluindoSerie, setExcluindoSerie] = useState(false);
  const [mensagemErroSalvar, setMensagemErroSalvar] = useState<string | null>(null);
  // Ao editar, a comanda só vale como "carregada" depois que serviços e produtos foram lidos com sucesso. Enquanto não,
  // a tela mostra "Carregando..." (ou o erro) em vez de "Nenhum serviço", e Salvar/Concluir ficam bloqueados — assim uma
  // falha de leitura nunca vira uma gravação por cima da comanda real.
  const [comandaCarregada, setComandaCarregada] = useState(!editando);
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
  const salvandoRef = useRef(false);
  const concluindoRef = useRef(false);
  const statusRef = useRef(false); // trava de duplo toque em Reabrir / Cancelar / Falta / Excluir
  const idNovoRef = useRef<string | null>(null);
  const agendamentoGravadoRef = useRef(false);

  const [idRascunho] = useState(() => crypto.randomUUID());
  const rascunho = useRascunho(`agendamento:${params.id}`, {
    pronto: !editando || (comandaCarregada && !!agendamentoAtual && agendamentoAtual.status !== "CONCLUIDO" && (!agendamentoAtual.cliente_id || !!clienteSelecionado)),
    valores: {
      c: clienteSelecionado, p: profissionalSelecionadoId, d: dataSelecionada, h: horaSelecionada, o: observacoes, dm: duracaoManual,
      i: itensComanda, pr: produtosComanda, r: repetir, f: frequenciaRepeticao, q: quantidadeRepeticoes,
    },
    aplicar: (v) => {
      setClienteSelecionado(v.c); setProfissionalSelecionadoId(v.p); setDataSelecionada(v.d); setHoraSelecionada(v.h);
      setObservacoes(v.o); setDuracaoManual(v.dm); setItensComanda(v.i); setProdutosComanda(v.pr); setRepetir(v.r);
      setFrequenciaRepeticao(v.f); setQuantidadeRepeticoes(v.q);
    },
    id: editando ? undefined : idRascunho,
    aplicarId: (id) => {
      idNovoRef.current = id;
      // Se o envio anterior chegou ao servidor e só a resposta se perdeu, salvar de novo completa o mesmo atendimento.
      void buscarAgendamento(id).then((ag) => { if (ag) agendamentoGravadoRef.current = true; }, () => undefined);
    },
  });

  async function handleGerarCobrancaPix() {
    if (!agendamentoAtual?.id || !clienteSelecionado) return;
    setMensagemSinal(null);

    if (!salao || !salao.sinal_ativo || salao.sinal_valor <= 0) {
      setMensagemSinal("O sinal não está ativado em Meu Negócio.");
      return;
    }

    const profissional = agendamentoAtual.profissional_id
      ? equipe.find((p) => p.id === agendamentoAtual.profissional_id)
      : null;

    // Quem recebe o sinal é decidido pelo salão (Meu Negócio > "Quem recebe o sinal"),
    // nunca por "o profissional por acaso tem alguma chave Pix cadastrada" — antes o
    // código ignorava salao.sinal_destino e preferia a chave do profissional sempre que
    // ela existisse, mesmo quando o salão tinha configurado para receber ele mesmo.
    const destinoProfissional = salao.sinal_destino === "PROFISSIONAL";
    const usaProfissional =
      destinoProfissional && !!profissional?.chave_pix && !!profissional?.pix_nome_beneficiario && !!profissional?.pix_cidade;

    if (destinoProfissional && !usaProfissional) {
      setMensagemSinal(
        `${profissional?.nome ?? "Este profissional"} ainda não cadastrou uma chave Pix para recebimento de sinal.`
      );
      return;
    }

    const chave = usaProfissional ? profissional!.chave_pix! : salao.chave_pix;
    const nome = usaProfissional ? profissional!.pix_nome_beneficiario! : salao.pix_nome_beneficiario || salao.nome;
    const cidade = (usaProfissional ? profissional!.pix_cidade : salao.pix_cidade) || "";

    if (!chave || !nome) {
      setMensagemSinal("Cadastre a chave Pix e o beneficiário em Meu Negócio.");
      return;
    }

    const destino: "SALAO" | "PROFISSIONAL" = usaProfissional ? "PROFISSIONAL" : "SALAO";
    const recebedorId = usaProfissional ? profissional!.id : null;

    setGerandoSinal(true);
    try {
      await gerarCobrancaSinal(agendamentoAtual.id, destino, recebedorId, salao.sinal_valor, chave, nome, cidade);
      setAgendamentoAtual({
        ...agendamentoAtual,
        sinal_status: "PENDENTE",
        sinal_destino: destino,
        sinal_recebedor_perfil_id: recebedorId,
        sinal_valor: salao.sinal_valor,
        sinal_chave_pix: chave,
        sinal_nome_beneficiario: nome,
        sinal_cidade: cidade,
      });

      const copiaECola = montarPixCopiaECola({
        chave,
        nomeBeneficiario: nome,
        cidade,
        valor: salao.sinal_valor,
        identificador: agendamentoAtual.id,
      });
      const primeiroNome = clienteSelecionado.nome.trim().split(" ")[0] ?? clienteSelecionado.nome;
      // Modelo personalizado do profissional do agendamento (se houver); senão o texto de sempre, com o Pix copia e cola.
      const modelo = mensagemSinalPixPersonalizada(salao, profissional);
      const mensagem =
        modelo !== null
          ? montarMensagemSinalPix(modelo, {
              nomeCliente: clienteSelecionado.nome,
              valor: salao.sinal_valor,
              chave,
              nomeBeneficiario: nome,
              cidade,
              dataHoraMillis: converterIsoParaMillis(agendamentoAtual.data_hora),
              nomeProfissional: profissional?.nome ?? "",
              nomesServicos: itensComanda.map((i) => i.servico.nome).join(", "),
            })
          : `Oi ${primeiroNome}! Pra confirmar seu horário, falta só o sinal de ${formatarMoeda(salao.sinal_valor)} via Pix.\n\n` +
            `Copia e cola o código abaixo no app do seu banco:\n\n${copiaECola}\n\n` +
            `Qualquer dúvida é só chamar por aqui 🙂`;
      abrirWhatsApp(clienteSelecionado.telefone, mensagem);
    } catch (e) {
      setMensagemSinal(e instanceof Error ? `Erro ao gerar a cobrança: ${e.message}` : "Erro ao gerar a cobrança.");
    } finally {
      setGerandoSinal(false);
    }
  }

  function handleEnviarConfirmacao() {
    if (!agendamentoAtual || !clienteSelecionado || !salao) return;
    const profissional = agendamentoAtual.profissional_id
      ? equipe.find((p) => p.id === agendamentoAtual.profissional_id)
      : null;
    const base = mensagemEfetiva("mensagem_confirmacao", salao, profissional, mensagemPadraoConfirmacao);
    const mensagem = substituirMarcadores(
      base,
      clienteSelecionado.nome,
      converterIsoParaMillis(agendamentoAtual.data_hora),
      profissional?.nome ?? "",
      itensComanda.map((i) => i.servico.nome).join(", ")
    );
    abrirWhatsApp(clienteSelecionado.telefone, mensagem);
  }

  async function carregarPacotesDoCliente(clienteId: string) {
    const todos = await listarClientePacotesPorCliente(clienteId);
    const ativos = new Map<string, ClientePacote>();
    todos.filter((p) => p.quantidade_restante > 0).forEach((p) => ativos.set(p.servico_id, p));
    setPacotesAtivos(ativos);
  }

  async function carregarAgendamento(id: string) {
    setErroCarregamento(null);
    try {
      const ag = await buscarAgendamento(id);
      setAgendamentoAtual(ag);
      if (!ag) {
        setComandaCarregada(false);
        setErroCarregamento("Atendimento não encontrado (ele pode ter sido excluído ou você não tem acesso a ele).");
        return;
      }
      setProfissionalSelecionadoId(ag.profissional_id);
      const d = new Date(converterIsoParaMillis(ag.data_hora));
      setDataSelecionada(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
      setHoraSelecionada(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
      setObservacoes(ag.observacoes);
      setDuracaoManual(ag.duracao_minutos ?? null);
      // Pacotes do cliente são só um complemento (marcam "incluso no pacote"): se falharem, a comanda ainda carrega.
      const pacotes = ag.cliente_id ? carregarPacotesDoCliente(ag.cliente_id).catch(() => undefined) : Promise.resolve();
      // Serviços e produtos são lidos juntos; se QUALQUER um falhar, a comanda NÃO é dada como carregada.
      const [itens, produtosSalvos] = await Promise.all([listarItensPorAgendamento(id), listarProdutosDaComanda(id)]);
      await pacotes;
      setProdutosComanda(produtosSalvos);
      setItensComanda(
        itens.map((item) => ({
          servico: {
            id: item.servico_id,
            salao_id: item.salao_id,
            nome: item.nome_servico,
            duracao_minutos: 0,
            preco: item.preco,
            categoria: null,
            variavel: false,
          },
          usaPacote: item.cliente_pacote_id !== null,
          clientePacoteId: item.cliente_pacote_id,
          precoCobrado: item.preco,
          pacoteDescontado: item.pacote_descontado,
          comissaoFechada: item.comissao_fechada,
        }))
      );
      setComandaCarregada(true);
    } catch (e) {
      setComandaCarregada(false);
      setErroCarregamento(`Não foi possível carregar os serviços e produtos desta comanda: ${mensagemDeErro(e)}`);
    }
  }

  useEffect(() => {
    if (!perfil) return;
    const frame = window.requestAnimationFrame(() => {
      listarClientes(perfil.salao_id).then(setClientes);
      listarServicos(perfil.salao_id).then(setServicos);
      listarProdutos(perfil.salao_id).then(setProdutos);
      listarEquipe(perfil.salao_id).then((lista) => setEquipe(lista.filter((p) => p.atende_clientes)));
      buscarMeuSalao(perfil.salao_id).then(setSalao);
      if (editando && agendamentoId) void carregarAgendamento(agendamentoId);
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.id]);

  useEffect(() => {
    if (!clienteSelecionado) return;
    const frame = window.requestAnimationFrame(() => void carregarPacotesDoCliente(clienteSelecionado.id));
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteSelecionado?.id]);

  // Preenche clienteSelecionado ao editar, assim que a lista de clientes carrega
  useEffect(() => {
    if (agendamentoAtual && clientes.length) {
      const c = clientes.find((c) => c.id === agendamentoAtual.cliente_id);
      if (!c) return;
      const frame = window.requestAnimationFrame(() => setClienteSelecionado(c));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [agendamentoAtual, clientes]);

  function adicionarServico(servico: Servico) {
    const pacote = pacotesAtivos.get(servico.id);
    setItensComanda((atual) => [
      ...atual,
      pacote
        ? { servico, usaPacote: true, clientePacoteId: pacote.id, precoCobrado: servico.preco, pacoteDescontado: false, comissaoFechada: false }
        : { servico, usaPacote: false, clientePacoteId: null, precoCobrado: servico.preco, pacoteDescontado: false, comissaoFechada: false },
    ]);
    setMostrarSeletorServico(false);
    setTermoBuscaServico("");
  }

  function removerServico(index: number) {
    setItensComanda((atual) => atual.filter((_, i) => i !== index));
  }

  function adicionarProduto(produto: Produto) {
    setProdutosComanda((atual) => {
      const existente = atual.find((item) => item.produto_id === produto.id && !item.estoque_baixado);
      if (existente) {
        if (existente.quantidade >= produto.saldo) return atual;
        return atual.map((item) =>
          item === existente ? { ...item, quantidade: item.quantidade + 1 } : item
        );
      }
      if (produto.saldo <= 0) return atual;
      return [
        ...atual,
        {
          id: crypto.randomUUID(),
          salao_id: produto.salao_id,
          agendamento_id: agendamentoId ?? "",
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: produto.preco,
          quantidade: 1,
          estoque_baixado: false,
        },
      ];
    });
    setMostrarSeletorProduto(false);
    setTermoBuscaProduto("");
  }

  function alterarQuantidadeProduto(produtoId: string, delta: number) {
    const saldo = produtos.find((produto) => produto.id === produtoId)?.saldo ?? 0;
    setProdutosComanda((atual) =>
      atual.flatMap((item) => {
        if (item.produto_id !== produtoId || item.estoque_baixado) return [item];
        const quantidade = Math.min(saldo, item.quantidade + delta);
        return quantidade > 0 ? [{ ...item, quantidade }] : [];
      })
    );
  }

  function confirmarEdicaoPreco() {
    if (indiceEditandoPreco === null) return;
    const novoPreco = parseFloat(precoEditado);
    if (!isNaN(novoPreco)) {
      setItensComanda((atual) =>
        atual.map((item, i) => (i === indiceEditandoPreco ? { ...item, precoCobrado: novoPreco } : item))
      );
    }
    setIndiceEditandoPreco(null);
  }

  const totalServicos = useMemo(
    () => itensComanda.filter((i) => !i.usaPacote).reduce((soma, i) => soma + i.precoCobrado, 0),
    [itensComanda]
  );
  const totalProdutos = useMemo(
    () => produtosComanda.reduce((soma, item) => soma + item.preco_unitario * item.quantidade, 0),
    [produtosComanda]
  );
  const total = totalServicos + totalProdutos;

  function calcularDataHoraMillis(): number {
    const [ano, mes, dia] = dataSelecionada.split("-").map(Number);
    const [hora, minuto] = horaSelecionada.split(":").map(Number);
    return new Date(ano, mes - 1, dia, hora, minuto, 0, 0).getTime();
  }

  function voltarParaAgenda() {
    const [ano, mes, dia] = dataSelecionada.split("-").map(Number);
    const millisDoDia = new Date(ano, mes - 1, dia, 0, 0, 0, 0).getTime();
    router.push(`/agenda?data=${millisDoDia}`);
  }

  // O item salvo não guarda duração: vem do cadastro do serviço (30 quando não há), como no banco.
  const duracaoAutomatica = itensComanda.reduce((soma, i) => soma + (i.servico.duracao_minutos || (servicos.find((s) => s.id === i.servico.id)?.duracao_minutos ?? 30)), 0) || 30;
  const duracaoEfetiva = duracaoManual ?? duracaoAutomatica;

  function formatarHoraFinal(duracaoMinutos: number): string {
    const [hora, minuto] = horaSelecionada.split(":").map(Number);
    const totalMin = hora * 60 + minuto + duracaoMinutos;
    const totalMinNoDia = ((totalMin % 1440) + 1440) % 1440;
    const h = Math.floor(totalMinNoDia / 60);
    const m = totalMinNoDia % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function handleMudarHoraFinal(valor: string) {
    const [hInicio, mInicio] = horaSelecionada.split(":").map(Number);
    const [hFim, mFim] = valor.split(":").map(Number);
    let diferenca = hFim * 60 + mFim - (hInicio * 60 + mInicio);
    if (diferenca <= 0) diferenca += 24 * 60;
    setDuracaoManual(diferenca);
  }

  async function buscarDadosConflito() {
    if (!perfil) return null;
    const [todos, todosItens, todosClientes, bloqueios] = await Promise.all([
      listarAgendamentos(perfil.salao_id),
      listarAgendamentoServicos(perfil.salao_id),
      listarClientes(perfil.salao_id),
      listarBloqueiosAgenda(perfil.salao_id),
    ]);
    const itensPorAgendamento = new Map<string, AgendamentoServico[]>();
    todosItens.forEach((i) => {
      const lista = itensPorAgendamento.get(i.agendamento_id) ?? [];
      lista.push(i);
      itensPorAgendamento.set(i.agendamento_id, lista);
    });
    const clientesMap = new Map(todosClientes.map((c) => [c.id, c.nome]));
    return { todos, itensPorAgendamento, clientesMap, bloqueios };
  }

  function checarConflitoEm(
    dados: NonNullable<Awaited<ReturnType<typeof buscarDadosConflito>>>,
    dataHoraMillis: number,
    duracaoMinutos: number
  ): string | null {
    if (!profissionalSelecionadoId) return null;
    const fimNovo = dataHoraMillis + duracaoMinutos * 60_000;

    for (const outro of dados.todos) {
      if (outro.id === agendamentoId) continue;
      if (outro.profissional_id !== profissionalSelecionadoId) continue;
      if (outro.status === "FALTOU" || outro.status === "CANCELADO") continue;
      const outroInicio = converterIsoParaMillis(outro.data_hora);
      const itensOutro = dados.itensPorAgendamento.get(outro.id) ?? [];
      const duracaoOutro =
        outro.duracao_minutos ??
        (itensOutro.reduce((soma, i) => {
          const s = servicos.find((s) => s.id === i.servico_id);
          return soma + (s?.duracao_minutos ?? 30);
        }, 0) || 30);
      const outroFim = outroInicio + duracaoOutro * 60_000;

      if (dataHoraMillis < outroFim && fimNovo > outroInicio) {
        const nomeCliente = dados.clientesMap.get(outro.cliente_id) ?? "outro cliente";
        const d = new Date(outroInicio);
        const hora = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        return `Já existe um agendamento às ${hora} com ${nomeCliente} para esse profissional.`;
      }
    }

    for (const b of dados.bloqueios) {
      if (b.profissional_id !== profissionalSelecionadoId) continue;
      const bloqueioInicio = converterIsoParaMillis(b.data_inicio);
      const bloqueioFim = converterIsoParaMillis(b.data_fim);
      if (dataHoraMillis < bloqueioFim && fimNovo > bloqueioInicio) {
        return `Esse horário está bloqueado: ${b.motivo}`;
      }
    }

    return null;
  }

  async function verificarConflito(): Promise<string | null> {
    if (!profissionalSelecionadoId || !perfil) return null;
    const dados = await buscarDadosConflito();
    if (!dados) return null;
    return checarConflitoEm(dados, calcularDataHoraMillis(), duracaoEfetiva);
  }

  function proximaDataRecorrencia(dataHoraMillis: number, frequencia: typeof frequenciaRepeticao, passo: number): number {
    const d = new Date(dataHoraMillis);
    if (frequencia === "SEMANAL") d.setDate(d.getDate() + 7 * passo);
    else if (frequencia === "QUINZENAL") d.setDate(d.getDate() + 14 * passo);
    else d.setMonth(d.getMonth() + passo);
    return d.getTime();
  }

  function montarItensParaSalvar(agendamentoIdDestino: string, salaoId: string): AgendamentoServico[] {
    return itensComanda.map((item) => ({
      id: crypto.randomUUID(),
      salao_id: salaoId,
      agendamento_id: agendamentoIdDestino,
      servico_id: item.servico.id,
      nome_servico: item.servico.nome,
      preco: item.precoCobrado,
      cliente_pacote_id: item.clientePacoteId,
      pacote_descontado: item.pacoteDescontado,
      comissao_fechada: item.comissaoFechada,
    }));
  }

  async function handleSalvar(ignorarConflito = false) {
    if (!perfil || !clienteSelecionado || itensComanda.length === 0) return;
    if (editando && !comandaCarregada) return; // nunca grava por cima de uma comanda que não foi lida
    if (salvandoRef.current) return; // duplo toque
    salvandoRef.current = true;
    setSalvando(true);
    setMensagemErroSalvar(null);
    try {
      if (!ignorarConflito) {
        const conflito = await verificarConflito();
        if (conflito) {
          setMensagemConflito(conflito);
          setSalvando(false);
          return;
        }
      }

      // "Salvar mesmo assim": a pessoa viu o aviso e confirmou. O banco (migration 0035) aceita a sobreposição com outros
      // agendamentos só nesta gravação, só para o dono ou a própria profissional, e nunca por cima de bloqueio de agenda.
      const excecaoSobreposicao = ignorarConflito ? { sobreposicao_autorizada: true } : {};
      const dataHoraMillisBase = calcularDataHoraMillis();
      const dataHoraIso = converterMillisParaIso(dataHoraMillisBase);
      const profissionalFinal = usuarioEProfissional ? perfil.id : profissionalSelecionadoId;
      // Em agendamento NOVO, o id é gerado uma única vez: se algo falhar depois de criar o agendamento e o usuário tocar em
      // Salvar de novo, o mesmo agendamento é completado em vez de nascer um segundo (duplicado).
      if (!agendamentoId && !idNovoRef.current) idNovoRef.current = idRascunho;
      const id = (agendamentoId ?? idNovoRef.current) as string;
      const quantidadeSerie = Math.min(24, Math.max(1, parseInt(quantidadeRepeticoes, 10) || 1));
      const recorrenciaId = !editando && repetir && quantidadeSerie > 1 ? crypto.randomUUID() : null;

      if ((editando && agendamentoId) || agendamentoGravadoRef.current) {
        await atualizarAgendamento(id, {
          id,
          salao_id: perfil.salao_id,
          cliente_id: clienteSelecionado.id,
          profissional_id: profissionalFinal,
          data_hora: dataHoraIso,
          status: agendamentoAtual?.status ?? "AGENDADO",
          observacoes,
          forma_pagamento: agendamentoAtual?.forma_pagamento ?? null,
          duracao_minutos: duracaoManual,
          duracao_prevista_minutos: duracaoEfetiva,
          recorrencia_id: editando ? (agendamentoAtual?.recorrencia_id ?? null) : recorrenciaId,
          ...excecaoSobreposicao,
        });
      } else {
        await salvarAgendamentoRepo({
          id,
          salao_id: perfil.salao_id,
          duracao_minutos: duracaoManual,
          duracao_prevista_minutos: duracaoEfetiva,
          cliente_id: clienteSelecionado.id,
          profissional_id: profissionalFinal,
          data_hora: dataHoraIso,
          status: "AGENDADO",
          observacoes,
          forma_pagamento: null,
          recorrencia_id: recorrenciaId,
          ...excecaoSobreposicao,
        });
        agendamentoGravadoRef.current = true;
      }

      const itensParaSalvar = montarItensParaSalvar(id, perfil.salao_id);
      // Grava serviços e produtos e CONFERE (lê de volta) que os produtos ficaram gravados.
      await gravarItensEProdutos(repositorioComanda, {
        agendamentoId: id,
        salaoId: perfil.salao_id,
        itens: itensParaSalvar,
        produtos: produtosComanda,
      });

      if (editando && agendamentoId) {
        registrarAuditoria(perfil.salao_id, perfil.id, "editar_comanda", "agendamento", agendamentoId, null, {
          total: itensParaSalvar.reduce((soma, i) => soma + i.preco, 0),
          quantidade_itens: itensParaSalvar.length,
        });
      }

      // Gera as próximas ocorrências da série (a primeira já foi salva acima
      // com o id `id`). Produtos não são repetidos — cada atendimento futuro
      // recebe o que for adicionado nele na hora. Ocorrência que colidir com
      // outro agendamento/bloqueio é pulada, não trava a série inteira.
      if (recorrenciaId && quantidadeSerie > 1) {
        const dados = await buscarDadosConflito();
        const puladas: string[] = [];
        if (dados) {
          for (let passo = 1; passo < quantidadeSerie; passo++) {
            const novaDataMillis = proximaDataRecorrencia(dataHoraMillisBase, frequenciaRepeticao, passo);
            const conflito = checarConflitoEm(dados, novaDataMillis, duracaoEfetiva);
            if (conflito) {
              puladas.push(new Date(novaDataMillis).toLocaleDateString("pt-BR"));
              continue;
            }
            const novoId = crypto.randomUUID();
            try {
            await salvarAgendamentoRepo({
              id: novoId,
              salao_id: perfil.salao_id,
              duracao_minutos: duracaoManual,
              duracao_prevista_minutos: duracaoEfetiva,
              cliente_id: clienteSelecionado.id,
              profissional_id: profissionalFinal,
              data_hora: converterMillisParaIso(novaDataMillis),
              status: "AGENDADO",
              observacoes,
              forma_pagamento: null,
              recorrencia_id: recorrenciaId,
            });
            } catch (e) {
              if (!String((e as { message?: string })?.message).includes("CONFLITO_AGENDA")) throw e;
              puladas.push(new Date(novaDataMillis).toLocaleDateString("pt-BR"));
              continue;
            }
            await salvarItensComanda(
              novoId,
              itensComanda.map((item) => ({
                id: crypto.randomUUID(),
                salao_id: perfil.salao_id,
                agendamento_id: novoId,
                servico_id: item.servico.id,
                nome_servico: item.servico.nome,
                preco: item.precoCobrado,
                cliente_pacote_id: item.clientePacoteId,
                pacote_descontado: false,
                comissao_fechada: false,
              }))
            );
          }
        }
        if (puladas.length > 0) {
          setMensagemRecorrencia(
            `Criado, mas ${puladas.length} data(s) da série não deu pra agendar por conflito de horário: ${puladas.join(", ")}.`
          );
          rascunho.limpar();
          return;
        }
      }

      if (ignorarConflito) registrarAuditoria(perfil.salao_id, perfil.id, "agendar_mesmo_assim", "agendamento", id, null, { sobreposicao: true });
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      // Tela desatualizada (comanda concluída/reaberta/estornada em outro lugar): recarrega do banco em vez de gravar por cima.
      if (e instanceof ErroComanda && e.etapa === "tela_desatualizada" && agendamentoId) void carregarAgendamento(agendamentoId);
      const base = String((e as { message?: string })?.message).includes("CONFLITO_AGENDA")
        ? "Esse horário acabou de ser ocupado ou bloqueado. Escolha outro."
        : mensagemDeErro(e, "Não foi possível salvar o agendamento.");
      setMensagemErroSalvar(
        !editando && agendamentoGravadoRef.current
          ? `${base} O agendamento já foi criado; toque em Salvar de novo para completar (ele não será duplicado).`
          : base
      );
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  }

  async function handleMarcarConcluido(formaPagamento: string) {
    if (!agendamentoAtual || !agendamentoId || !perfil) return;
    if (!comandaCarregada) {
      setMensagemErroConcluir("A comanda ainda não foi carregada. Atualize a página e tente de novo; nada foi alterado.");
      return;
    }
    if (concluindoRef.current) return; // duplo toque
    concluindoRef.current = true;
    setConcluindo(true);
    setMensagemErroConcluir(null);
    try {
      // 1) grava serviços e produtos que estão na tela, 2) CONFERE que foram gravados, 3) só então baixa o estoque e conclui
      //    (função do banco: atômica; não baixa duas vezes). Se algo falhar aqui, o atendimento NÃO é concluído.
      await concluirComandaGravando(
        repositorioComanda,
        {
          agendamentoId,
          salaoId: perfil.salao_id,
          itens: montarItensParaSalvar(agendamentoId, perfil.salao_id),
          produtos: produtosComanda,
        },
        formaPagamento
      );

      const itens = await listarItensPorAgendamento(agendamentoId);
      try {
        for (const item of itens) {
          if (item.cliente_pacote_id && !item.pacote_descontado) await descontarSessaoDoItem(item.id, item.cliente_pacote_id);
        }
      } catch (e) {
        throw new Error(
          `O atendimento foi concluído e o estoque baixado, mas não foi possível descontar a sessão do pacote: ${mensagemDeErro(e)}. Toque em concluir de novo para tentar só o desconto do pacote.`
        );
      }

      try {
        await movimentarConsumo(agendamentoId, true);
      } catch (e) {
        throw new Error(
          `O atendimento foi concluído, mas não foi possível baixar o consumo de produtos: ${mensagemDeErro(e)}. Toque em concluir de novo.`
        );
      }

      const dias = parseInt(diasParaRetorno, 10);
      if (!isNaN(dias) && dias > 0) {
        try {
          const dataRetornoMillis = converterIsoParaMillis(agendamentoAtual.data_hora) + dias * 24 * 60 * 60 * 1000;
          await criarRetornoCliente({
            salao_id: perfil.salao_id,
            cliente_id: agendamentoAtual.cliente_id,
            profissional_id: agendamentoAtual.profissional_id,
            agendamento_id: agendamentoId,
            nome_servico: itens.map((i) => i.nome_servico).join(", ") || "Atendimento",
            data_retorno: converterMillisParaIso(dataRetornoMillis),
            status: "PENDENTE",
          });
        } catch {
          // se o retorno não conseguir ser salvo, não trava a conclusão do agendamento
        }
      }
      setDiasParaRetorno("");
      setMostrarPagamento(false);
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      if (e instanceof ErroComanda && e.etapa === "tela_desatualizada" && agendamentoId) void carregarAgendamento(agendamentoId);
      setMensagemErroConcluir(mensagemDeErro(e, "Não foi possível concluir o atendimento."));
    } finally {
      concluindoRef.current = false;
      setConcluindo(false);
    }
  }

  async function handleConfirmarSinal() {
    if (!agendamentoAtual) return;
    setConfirmandoSinal(true);
    try {
      await confirmarSinal(agendamentoAtual.id);
      await carregarAgendamento(agendamentoAtual.id);
    } finally {
      setConfirmandoSinal(false);
    }
  }

  // Se a comanda já estava CONCLUIDO (produto/pacote já descontados) e agora
  // está sendo cancelada, marcada como falta, ou reaberta, devolve tudo que
  // tinha sido descontado — senão cancelar ou reabrir uma comanda concluída
  // perdia estoque e sessão de pacote pra sempre (o Android já trata isso).
  //
  // A decisão de estornar vem do BANCO (status real + produtos marcados como vendidos + pacotes descontados), nunca do que a tela
  // acha que é o status. O estorno é atômico e idempotente (só devolve o que ainda está marcado como feito), então repetir é seguro.
  async function estornarSeConcluida(): Promise<boolean> {
    if (!agendamentoId) return false;
    return (await estornarSeNecessario(repositorioComanda, agendamentoId)).estornou;
  }

  // Muda o status partindo da linha ATUAL do banco (não do objeto antigo da tela, que poderia gravar dados desatualizados).
  async function mudarStatusDoBanco(novoStatus: Agendamento["status"]) {
    if (!agendamentoId) return;
    const atual = await buscarAgendamento(agendamentoId);
    if (!atual) throw new Error("Atendimento não encontrado (talvez já tenha sido excluído). Nada foi alterado.");
    await atualizarAgendamento(agendamentoId, { ...atual, status: novoStatus });
    // Consumo de um atendimento que não vai acontecer volta ao estoque (repetir não devolve em dobro).
    if ((novoStatus === "CANCELADO" || novoStatus === "FALTOU") && agendamentoAtual?.estoque_auto_descontado) {
      await movimentarConsumo(agendamentoId, false);
    }
  }

  // Se o estorno já foi feito mas o passo seguinte falhou, o usuário precisa saber (e que tentar de novo não devolve em dobro).
  function mensagemDeStatus(e: unknown, estornou: boolean, padrao: string): string {
    const base = mensagemDeErro(e, padrao);
    return estornou
      ? `${base} Atenção: o estoque e as sessões de pacote JÁ foram devolvidos; tentar de novo não devolve em dobro.`
      : base;
  }

  async function handleMarcarFalta() {
    if (!agendamentoId || statusRef.current) return;
    statusRef.current = true;
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    let estornou = false;
    try {
      estornou = await estornarSeConcluida();
      await mudarStatusDoBanco("FALTOU");
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      setMensagemErroStatus(mensagemDeStatus(e, estornou, "Não foi possível marcar como falta."));
      if (estornou) void carregarAgendamento(agendamentoId); // mostra o estado real do banco
    } finally {
      statusRef.current = false;
      setAlterandoStatus(false);
    }
  }

  async function handleMarcarConfirmado() {
    if (!agendamentoAtual || !agendamentoId) return;
    await atualizarAgendamento(agendamentoId, { ...agendamentoAtual, status: "CONFIRMADO" });
    setAgendamentoAtual({ ...agendamentoAtual, status: "CONFIRMADO" });
  }

  async function handleMarcarCancelado() {
    if (!agendamentoId || statusRef.current) return;
    statusRef.current = true;
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    let estornou = false;
    try {
      estornou = await estornarSeConcluida();
      await mudarStatusDoBanco("CANCELADO");
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      setMensagemErroStatus(mensagemDeStatus(e, estornou, "Não foi possível cancelar o agendamento."));
      if (estornou) void carregarAgendamento(agendamentoId);
    } finally {
      statusRef.current = false;
      setAlterandoStatus(false);
    }
  }

  // Concluído: uma única operação no banco, que confere a permissão antes de devolver qualquer coisa.
  async function handleControlado(acao: "REABRIR" | "EXCLUIR", motivo: string) {
    if (!agendamentoId || statusRef.current) return;
    statusRef.current = true;
    setPedirMotivo(null);
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    try {
      if (acao === "REABRIR") {
        await reabrirConcluido(agendamentoId, motivo);
        await carregarAgendamento(agendamentoId);
      } else {
        await excluirConcluido(agendamentoId, motivo);
        rascunho.limpar();
        voltarParaAgenda();
      }
    } catch (e) {
      setMensagemErroStatus(mensagemDeGravacao(e));
    } finally {
      statusRef.current = false;
      setAlterandoStatus(false);
    }
  }

  async function handleReabrir() {
    if (!agendamentoId || statusRef.current) return;
    statusRef.current = true;
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    let estornou = false;
    try {
      // 1) devolve estoque/pacote se o BANCO diz que há o que devolver (se falhar, para: o status NÃO muda)
      estornou = await estornarSeConcluida();
      // 2) muda o status partindo da linha atual do banco
      await mudarStatusDoBanco("AGENDADO");
      // 3) recarrega agendamento, serviços e produtos DO BANCO. Não "remenda" a tela: produtos que estavam como "Vendido" passam a
      //    ser pendentes (o estorno zerou estoque_baixado) e pacote_descontado também — a tela e o banco voltam a ser a mesma coisa.
      await carregarAgendamento(agendamentoId);
    } catch (e) {
      setMensagemErroStatus(mensagemDeStatus(e, estornou, "Não foi possível reabrir o agendamento."));
      if (estornou) void carregarAgendamento(agendamentoId);
    } finally {
      statusRef.current = false;
      setAlterandoStatus(false);
    }
  }

  async function handleExcluir() {
    if (!agendamentoId || statusRef.current) return;
    statusRef.current = true;
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    let estornou = false;
    try {
      estornou = await estornarSeConcluida();
      await deletarAgendamentoRepo(agendamentoId);
      if (perfil && agendamentoAtual) {
        registrarAuditoria(perfil.salao_id, perfil.id, "cancelar_agendamento", "agendamento", agendamentoId, {
          cliente_id: agendamentoAtual.cliente_id,
          profissional_id: agendamentoAtual.profissional_id,
          data_hora: agendamentoAtual.data_hora,
          status: agendamentoAtual.status,
        });
      }
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      setMostrarExclusao(false);
      setMensagemErroStatus(mensagemDeStatus(e, estornou, "Não foi possível excluir o agendamento."));
      if (estornou) void carregarAgendamento(agendamentoId);
    } finally {
      statusRef.current = false;
      setAlterandoStatus(false);
    }
  }

  // Exclui esta ocorrência e as futuras da mesma série que ainda não
  // aconteceram (AGENDADO/CONFIRMADO) — nunca mexe em ocorrências já
  // concluídas, canceladas ou marcadas falta, mesmo que sejam "futuras" na
  // data (ex: reaberta manualmente com outra data).
  async function handleExcluirSerieFutura() {
    if (!perfil || !agendamentoId || !agendamentoAtual?.recorrencia_id) return;
    setAlterandoStatus(true);
    setMensagemErroStatus(null);
    try {
      const estaData = converterIsoParaMillis(agendamentoAtual.data_hora);
      const todos = await listarAgendamentos(perfil.salao_id);
      const daSerie = todos.filter(
        (a) =>
          a.recorrencia_id === agendamentoAtual.recorrencia_id &&
          converterIsoParaMillis(a.data_hora) >= estaData &&
          (a.status === "AGENDADO" || a.status === "CONFIRMADO")
      );
      for (const ag of daSerie) {
        await deletarAgendamentoRepo(ag.id);
      }
      rascunho.limpar();
      voltarParaAgenda();
    } catch (e) {
      setMostrarExclusaoSerie(false);
      setMensagemErroStatus(e instanceof Error ? e.message : "Não foi possível excluir a série.");
    } finally {
      setAlterandoStatus(false);
    }
  }

  const podeSalvar = clienteSelecionado !== null && itensComanda.length > 0 && comandaCarregada;
  const donoDaAgenda = agendamentoAtual?.profissional_id ?? null;
  // Reabrir tem permissão própria: não fica preso à agenda que a pessoa edita.
  const somenteLeitura = !!agendamentoAtual?.detalhes_ocultos || (!!donoDaAgenda && editaveis !== null && !editaveis.includes(donoDaAgenda)
    && !(podeReabrir && (agendamentoAtual?.status === "CONCLUIDO" || !!agendamentoAtual?.reaberto_em)));
  const valorOculto = !!agendamentoAtual?.valor_oculto;
  const dinheiro = (valor: number) => (valorOculto ? "Valor oculto" : formatarMoeda(valor));
  // Quem puxou o atendimento de um colega continua tratando os preços como de colega (o servidor garante).
  const atendimentoDeColega = (!!profissionalDoPrecoBase() && profissionalDoPrecoBase() !== perfil?.id) || !!agendamentoAtual?.transferido_por?.includes(perfil?.id ?? "");
  function profissionalDoPrecoBase() { return donoDaAgenda ?? profissionalSelecionadoId; }
  const podeMudarPreco = !valorOculto && (podeAlterarPreco || podeDesconto) && (!atendimentoDeColega || podePrecoColegas);
  const profissionalSelecionado = equipe.find((profissional) => profissional.id === profissionalSelecionadoId) ?? null;

  return (
    <div className="mx-auto max-w-4xl p-4 pb-28 sm:p-6 md:p-8 lg:pb-10">
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Atendimento</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{editando ? "Editar Comanda" : "Nova Comanda"}</h1>
        <p className="mt-1 text-sm text-muted">{editando ? "Atualize os dados do atendimento" : "Agende um atendimento para sua cliente"}</p>
      </div>

      <AvisoRascunho rascunho={rascunho} />

      {/* Enquanto o atendimento não chega do servidor, nada é editável: o que fosse digitado seria sobrescrito. */}
      {somenteLeitura && (
        <p className="mb-4 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          Você pode ver esta agenda, mas não alterar os atendimentos deste profissional.
        </p>
      )}
      <div className="flex flex-col gap-5" inert={(editando && !agendamentoAtual) || somenteLeitura}>
        <button
          onClick={() => setMostrarSeletorCliente(true)}
          className={`card-elevated flex items-center gap-4 rounded-2xl border border-border-subtle bg-surface p-5 text-left transition-colors hover:border-accent/50 ${clienteSelecionado ? "" : "text-muted"}`}
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent"><User size={22} /></div>
          <div className="min-w-0 flex-1"><p className="mb-1 text-xs font-bold uppercase tracking-wide text-accent">Cliente</p><p className="truncate font-semibold">{clienteSelecionado?.nome ?? "Escolher cliente"}</p>{clienteSelecionado && <p className="text-sm text-muted">{clienteSelecionado.telefone}</p>}</div>
          <ChevronRight size={20} className="text-accent" />
        </button>

        {(!usuarioEProfissional || editaveis === null || editaveis.length > 1) && (
          <div className="card-elevated flex items-center gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            {profissionalSelecionado ? <Avatar nome={profissionalSelecionado.nome} fotoUrl={profissionalSelecionado.foto_url} shape="square" className="h-12 w-12 rounded-2xl" /> : <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent"><Users size={22} /></div>}
            <div className="min-w-0 flex-1">
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-accent">Profissional</label>
              <select
                value={profissionalSelecionadoId ?? ""}
                onChange={(e) => setProfissionalSelecionadoId(e.target.value || null)}
                disabled={!!donoDaAgenda && !podeTransferir}
                className="w-full bg-transparent font-semibold outline-none"
              >
                <option value="" className="bg-surface">
                  Não atribuído
                </option>
                {equipe.filter((p) => editaveis === null || editaveis.includes(p.id) || p.id === profissionalSelecionadoId).map((p) => (
                  <option key={p.id} value={p.id} className="bg-surface">
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="card-elevated grid gap-3 rounded-2xl border border-accent/30 bg-surface p-4 sm:grid-cols-3">
          <div className={`flex-1 ${inputClass}`}>
            <Calendar size={16} className="text-muted" />
            <div className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-wide text-muted">Data</span><input
              type="date"
              value={dataSelecionada}
              onChange={(e) => setDataSelecionada(e.target.value)}
              className="w-full bg-transparent text-sm font-semibold outline-none"
            /></div>
          </div>
          <div className={`flex-1 ${inputClass}`}>
            <Clock size={16} className="text-muted" />
            <div className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-wide text-muted">Início</span><input
              type="time"
              value={horaSelecionada}
              onChange={(e) => setHoraSelecionada(e.target.value)}
              className="w-full bg-transparent text-sm font-semibold outline-none"
            /></div>
          </div>
          <div className={inputClass}>
            <Clock size={16} className="text-warning" />
            <div className="min-w-0 flex-1"><span className="block text-[10px] font-bold uppercase tracking-wide text-warning">Término</span><input
              type="time"
              value={formatarHoraFinal(duracaoEfetiva)}
              onChange={(e) => handleMudarHoraFinal(e.target.value)}
              className="w-full bg-transparent text-sm font-semibold text-warning outline-none"
            /></div>
          </div>
        </div>
        <div className="flex justify-end">
          {duracaoManual !== null && (
            <button
              onClick={() => setDuracaoManual(null)}
              className="flex items-center gap-1 whitespace-nowrap text-xs text-muted transition-colors hover:text-accent"
            >
              <RotateCcw size={12} /> Automático
            </button>
          )}
        </div>

        {!editando && (
          <div className="card-elevated rounded-2xl border border-border-subtle bg-surface p-4">
            <label className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                <Repeat size={16} className="text-accent" /> Repetir agendamento
              </span>
              <Toggle valor={repetir} onMudar={setRepetir} />
            </label>
            {repetir && (
              <div className="mt-3 flex flex-col gap-3 border-t border-border-subtle pt-3 sm:flex-row">
                <select
                  value={frequenciaRepeticao}
                  onChange={(e) => setFrequenciaRepeticao(e.target.value as typeof frequenciaRepeticao)}
                  className="flex-1 rounded-xl border border-border-subtle bg-background px-3 py-2.5 text-sm outline-none focus:border-accent"
                >
                  <option value="SEMANAL">Toda semana</option>
                  <option value="QUINZENAL">A cada 2 semanas</option>
                  <option value="MENSAL">Todo mês</option>
                </select>
                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    max={24}
                    value={quantidadeRepeticoes}
                    onChange={(e) => setQuantidadeRepeticoes(e.target.value.replace(/\D/g, ""))}
                    className="w-20 rounded-xl border border-border-subtle bg-background px-3 py-2.5 text-sm outline-none focus:border-accent"
                  />
                  <span className="text-sm text-muted">vezes no total</span>
                </div>
              </div>
            )}
          </div>
        )}

        {editando && agendamentoAtual?.recorrencia_id && (
          <div className="card-elevated flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-4">
            <span className="flex items-center gap-2 text-sm">
              <Repeat size={16} className="text-accent" /> Faz parte de um agendamento recorrente
            </span>
            <button
              onClick={() => setMostrarExclusaoSerie(true)}
              className="whitespace-nowrap text-sm text-danger transition-colors hover:underline"
            >
              Excluir esta e as futuras
            </button>
          </div>
        )}

        {mensagemRecorrencia && (
          <div className="card-elevated flex flex-col gap-2 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm">
            <p>{mensagemRecorrencia}</p>
            <button
              onClick={voltarParaAgenda}
              className="self-start rounded-lg bg-warning px-3 py-1.5 text-xs font-medium text-warning-foreground"
            >
              Entendi, voltar pra agenda
            </button>
          </div>
        )}

        <div className="mt-2 flex items-center gap-2">
          <Scissors size={16} className="text-accent" />
          <p className="font-medium">Serviços da comanda</p>
        </div>

        {editando && erroCarregamento ? (
          <div className="flex flex-col gap-2 rounded-xl bg-danger/10 p-3.5 text-sm text-danger">
            <p>{erroCarregamento}</p>
            <p className="text-xs">Nada foi alterado. Enquanto isso, Salvar e Concluir ficam bloqueados para não gravar por cima da comanda.</p>
            <button
              onClick={() => agendamentoId && void carregarAgendamento(agendamentoId)}
              className="self-start rounded-lg bg-danger px-3 py-1.5 text-xs font-medium text-white"
            >
              Tentar de novo
            </button>
          </div>
        ) : editando && !comandaCarregada ? (
          <p className="text-sm text-muted">Carregando a comanda…</p>
        ) : itensComanda.length === 0 ? (
          <p className="text-sm text-muted">Nenhum serviço adicionado ainda.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {itensComanda.map((item, index) => (
              <div key={index} className="card-elevated flex items-center justify-between rounded-xl bg-surface p-3.5">
                <div>
                  <p className="text-sm font-medium">{item.servico.nome}</p>
                  {item.usaPacote ? (
                    <p className="text-xs text-accent">Incluso no pacote</p>
                  ) : indiceEditandoPreco === index ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        autoFocus
                        value={precoEditado}
                        onChange={(e) => setPrecoEditado(e.target.value.replace(/[^0-9.]/g, ""))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") confirmarEdicaoPreco();
                        }}
                        className="w-20 rounded-lg border border-accent bg-background px-2 py-1 text-xs outline-none"
                      />
                      <button
                        onClick={confirmarEdicaoPreco}
                        className="rounded-full bg-accent/15 p-1 text-accent hover:bg-accent/25"
                      >
                        <Check size={13} />
                      </button>
                    </div>
                  ) :
                    !podeMudarPreco ? (
                      <p className="mt-0.5 text-xs text-muted">{dinheiro(item.precoCobrado)}</p>
                    ) : (
                    <button
                      onClick={() => {
                        setIndiceEditandoPreco(index);
                        setPrecoEditado(String(item.precoCobrado));
                      }}
                      className="mt-0.5 flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-accent"
                    >
                      {formatarMoeda(item.precoCobrado)}
                      <Pencil size={11} />
                    </button>
                    )
                  }
                </div>
                <button
                  onClick={() => removerServico(index)}
                  className="rounded-lg p-1.5 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => setMostrarSeletorServico(true)}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-4 py-2.5 text-sm transition-colors hover:bg-surface"
        >
          <Plus size={15} /> Adicionar Serviço
        </button>

        <div className="mt-2 flex items-center gap-2">
          <Package size={17} className="text-accent" />
          <p className="font-medium">Produtos da comanda</p>
        </div>

        {editando && !comandaCarregada ? (
          <p className="text-sm text-muted">{erroCarregamento ? "Não carregado (veja o aviso acima)." : "Carregando a comanda…"}</p>
        ) : produtosComanda.length === 0 ? (
          <p className="text-sm text-muted">Nenhum produto adicionado.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {produtosComanda.map((item) => (
              <div key={item.id} className="card-elevated flex items-center gap-3 rounded-xl bg-surface p-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <Package size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{item.nome_produto}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">
                      {dinheiro(item.preco_unitario * item.quantidade)}
                    </p>
                  </div>
                  <p className="text-xs text-muted">{valorOculto ? "" : `${formatarMoeda(item.preco_unitario)} por unidade`}</p>
                </div>
                {item.estoque_baixado ? (
                  <span className="rounded-full bg-success/10 px-2 py-1 text-[11px] font-medium text-success">Vendido</span>
                ) : (
                  <div className="flex items-center rounded-xl border border-border-subtle bg-background">
                    <button onClick={() => alterarQuantidadeProduto(item.produto_id, -1)} className="p-2 text-muted hover:text-foreground" aria-label={`Diminuir ${item.nome_produto}`}><Minus size={14} /></button>
                    <span className="min-w-7 text-center text-sm font-semibold tabular-nums">{item.quantidade}</span>
                    <button onClick={() => alterarQuantidadeProduto(item.produto_id, 1)} className="p-2 text-muted hover:text-foreground" aria-label={`Aumentar ${item.nome_produto}`}><Plus size={14} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => setMostrarSeletorProduto(true)}
          disabled={agendamentoAtual?.status === "CONCLUIDO" || (editando && !comandaCarregada)}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-accent/45 px-4 py-2.5 text-sm text-accent transition-colors hover:bg-accent/5 disabled:hidden"
        >
          <Plus size={15} /> Adicionar Produto
        </button>

        <div className="card-elevated rounded-2xl border border-accent/25 bg-surface p-4">
          <div className="flex items-center justify-between text-sm text-muted"><span>Serviços</span><span className="tabular-nums">{dinheiro(totalServicos)}</span></div>
          <div className="mt-1.5 flex items-center justify-between text-sm text-muted"><span>Produtos</span><span className="tabular-nums">{dinheiro(totalProdutos)}</span></div>
          <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3">
            <span className="font-semibold">Total da comanda</span>
            <span className="text-2xl font-bold tabular-nums text-accent">{dinheiro(total)}</span>
          </div>
        </div>

        <textarea
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          placeholder="Observações"
          className="rounded-xl border border-border-subtle bg-surface px-4 py-3 outline-none transition-colors focus:border-accent placeholder:text-muted/60"
          rows={2}
        />

        {mensagemErroSalvar && (
          <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{mensagemErroSalvar}</p>
        )}
        <button
          onClick={() => handleSalvar(false)}
          disabled={!podeSalvar || salvando}
          className="rounded-xl bg-accent px-4 py-3.5 font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {salvando ? "Salvando..." : editando ? "Salvar Alterações" : "Salvar Comanda"}
        </button>

        {editando && agendamentoAtual && (
          <>
            {agendamentoAtual.sinal_status === 'PENDENTE' && (
              <div className='card-elevated rounded-2xl border border-warning/35 bg-warning/10 p-4'>
                <div className='flex items-start gap-3'>
                  <Landmark size={20} className='mt-0.5 shrink-0 text-warning' />
                  <div className='flex-1'>
                    <p className='font-medium text-warning'>Sinal aguardando confirmação</p>
                    <p className='mt-1 text-sm'>Valor: {dinheiro(agendamentoAtual.sinal_valor ?? 0)}</p>
                    <p className='text-xs text-muted'>Recebedor: {agendamentoAtual.sinal_nome_beneficiario || (agendamentoAtual.sinal_destino === 'PROFISSIONAL' ? 'Profissional' : 'Salão')}</p>
                    <button onClick={handleConfirmarSinal} disabled={confirmandoSinal} className='mt-3 rounded-xl bg-warning px-4 py-2.5 text-sm font-medium text-warning-foreground disabled:opacity-60'>
                      {confirmandoSinal ? 'Confirmando...' : 'Confirmar sinal recebido'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {agendamentoAtual.sinal_status === 'CONFIRMADO' && (
              <div className='flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-sm text-success'>
                <Check size={17} /> Sinal de {dinheiro(agendamentoAtual.sinal_valor ?? 0)} confirmado
              </div>
            )}
            {(!agendamentoAtual.sinal_status || agendamentoAtual.sinal_status === 'NAO_APLICAVEL') &&
              salao?.sinal_ativo &&
              clienteSelecionado && (
                <div>
                  <button
                    onClick={handleGerarCobrancaPix}
                    disabled={gerandoSinal}
                    className='w-full rounded-xl border border-border-subtle px-4 py-3 text-sm font-medium transition-colors hover:bg-surface disabled:opacity-60'
                  >
                    {gerandoSinal ? 'Gerando...' : 'Gerar cobrança Pix e enviar no WhatsApp'}
                  </button>
                  {mensagemSinal && <p className='mt-2 text-xs text-danger'>{mensagemSinal}</p>}
                </div>
              )}
            <div className="mt-1 flex items-center gap-2 text-sm text-muted">
              Status:
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_ESTILO[agendamentoAtual.status] ?? "bg-surface-alt"}`}>
                {formatarStatus(agendamentoAtual.status)}
              </span>
            </div>
            {mensagemErroStatus && (
              <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{mensagemErroStatus}</p>
            )}
            {agendamentoAtual.reaberto_em && (
              <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
                Atendimento reaberto para correção. O pagamento recebido continua no faturamento; reabrir não devolve dinheiro.
                Cancelar ou marcar falta tira o valor do faturamento.
              </p>
            )}
            <HistoricoDoAtendimento id={agendamentoAtual.id} versao={`${agendamentoAtual.status}${agendamentoAtual.reaberto_em ?? ""}`} />
            {(agendamentoAtual.status === "AGENDADO" || agendamentoAtual.status === "CONFIRMADO") && (!agendamentoAtual.reaberto_em || podeReabrir) && (
              <>
                {agendamentoAtual.status === "AGENDADO" && (
                  <button
                    onClick={handleMarcarConfirmado}
                    disabled={alterandoStatus}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-info px-4 py-3 font-medium text-info-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <Check size={16} /> Confirmar Agendamento
                  </button>
                )}
                <button
                  onClick={() => {
                    setMensagemErroConcluir(null);
                    setMostrarPagamento(true);
                  }}
                  disabled={alterandoStatus || !comandaCarregada}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-finalizado px-4 py-3 font-medium text-finalizado-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Check size={16} /> Marcar como Concluído
                </button>
                <button
                  onClick={handleMarcarFalta}
                  disabled={alterandoStatus}
                  className="rounded-xl border border-border-subtle px-4 py-3 text-sm text-warning transition-colors hover:bg-surface disabled:opacity-60"
                >
                  {alterandoStatus ? "Processando..." : "Marcar como Falta"}
                </button>
                <button
                  onClick={handleMarcarCancelado}
                  disabled={alterandoStatus}
                  className="rounded-xl border border-border-subtle px-4 py-3 text-sm text-danger transition-colors hover:bg-surface disabled:opacity-60"
                >
                  {alterandoStatus ? "Processando..." : "Cancelar Agendamento"}
                </button>
              </>
            )}
            {((agendamentoAtual.status === "CONCLUIDO" && podeReabrir) ||
              agendamentoAtual.status === "FALTOU" ||
              agendamentoAtual.status === "CANCELADO") && (
              <button
                onClick={agendamentoAtual.status === "CONCLUIDO" ? () => setPedirMotivo("REABRIR") : handleReabrir}
                disabled={alterandoStatus}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-4 py-3 text-sm transition-colors hover:bg-surface disabled:opacity-60"
              >
                <RotateCcw size={15} /> {alterandoStatus ? "Processando..." : "Reabrir Agendamento"}
              </button>
            )}
            {clienteSelecionado && (
              <button
                onClick={handleEnviarConfirmacao}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-4 py-3 text-sm transition-colors hover:bg-surface"
              >
                <MessageCircle size={15} /> Enviar confirmação no WhatsApp
              </button>
            )}
            {((agendamentoAtual.status !== "CONCLUIDO" && !agendamentoAtual.reaberto_em) || podeEditarFinanceiro) && <button
              onClick={() => (agendamentoAtual.status === "CONCLUIDO" || agendamentoAtual.reaberto_em ? setPedirMotivo("EXCLUIR") : setMostrarExclusao(true))}
              disabled={alterandoStatus}
              className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
            >
              <Trash2 size={15} /> Excluir agendamento
            </button>}
          </>
        )}
      </div>

      {mostrarSeletorCliente && (
        <SeletorClienteModal
          clientes={clientes.filter((c) => c.ativo !== false)}
          onEscolher={(c) => {
            setClienteSelecionado(c);
            setMostrarSeletorCliente(false);
          }}
          onCriarNovo={async (nome, telefone) => {
            if (!perfil) return;
            const novo: Cliente = {
              id: crypto.randomUUID(),
              salao_id: perfil.salao_id,
              nome,
              telefone,
              observacoes: "",
              aniversario: null,
            };
            await salvarCliente(novo);
            setClientes((atual) => [...atual, novo]);
            setClienteSelecionado(novo);
            setMostrarSeletorCliente(false);
          }}
          onFechar={() => setMostrarSeletorCliente(false)}
        />
      )}

      {mostrarSeletorServico && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated flex max-h-[80vh] w-full max-w-sm flex-col rounded-2xl bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-medium">Escolher serviço</p>
              <button
                onClick={() => {
                  setMostrarSeletorServico(false);
                  setTermoBuscaServico("");
                }}
                className="text-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>
            {servicos.length === 0 ? (
              <p className="text-sm text-muted">Nenhum serviço cadastrado ainda.</p>
            ) : (
              <>
                <input
                  type="text"
                  value={termoBuscaServico}
                  onChange={(e) => setTermoBuscaServico(e.target.value)}
                  placeholder="Buscar serviço"
                  className="mb-3 w-full rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm outline-none focus:border-accent"
                />
                <div className="flex flex-col gap-1 overflow-y-auto">
                  {servicos
                    .filter((s) => s.ativo !== false)
                    .filter((s) => termoBuscaServico.trim() === "" || s.nome.toLowerCase().includes(termoBuscaServico.trim().toLowerCase()))
                    .map((s) => {
                      const pacote = pacotesAtivos.get(s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => adicionarServico(s)}
                          className="flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-alt"
                        >
                          <span>{s.nome}</span>
                          <span className={pacote ? "text-accent" : s.variavel ? "text-accent" : "text-muted"}>
                            {pacote
                              ? `Pacote ativo (${pacote.quantidade_restante}x)`
                              : s.variavel
                              ? `A partir de ${formatarMoeda(s.preco)}`
                              : formatarMoeda(s.preco)}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {mostrarSeletorProduto && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <div><p className="font-medium">Adicionar produto</p><p className="text-xs text-muted">A baixa acontece somente ao concluir a comanda.</p></div>
              <button onClick={() => { setMostrarSeletorProduto(false); setTermoBuscaProduto(""); }} className="text-muted hover:text-foreground"><X size={18} /></button>
            </div>
            <input value={termoBuscaProduto} onChange={(e) => setTermoBuscaProduto(e.target.value)} placeholder="Buscar produto" className="mb-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent" />
            <div className="flex flex-col gap-1 overflow-y-auto">
              {produtos
                .filter((produto) => !termoBuscaProduto.trim() || produto.nome.toLowerCase().includes(termoBuscaProduto.trim().toLowerCase()))
                .map((produto) => {
                  const quantidadeSelecionada = produtosComanda.find((item) => item.produto_id === produto.id && !item.estoque_baixado)?.quantidade ?? 0;
                  const disponivel = produto.saldo - quantidadeSelecionada;
                  return <button key={produto.id} onClick={() => adicionarProduto(produto)} disabled={disponivel <= 0} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-surface-alt disabled:opacity-45">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent"><Package size={18} /></div>
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{produto.nome}</p><p className="text-xs text-muted">Estoque disponível: {Math.max(0, disponivel)} {produto.unidade}</p></div>
                    <span className="text-sm font-semibold text-accent">{formatarMoeda(produto.preco)}</span>
                  </button>;
                })}
            </div>
          </div>
        </div>
      )}

      {mostrarPagamento && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
            <p className="mb-3 font-medium">Forma de pagamento</p>

            {mensagemErroConcluir && (
              <p className="mb-3 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{mensagemErroConcluir}</p>
            )}

            <input
              type="number"
              min={0}
              value={diasParaRetorno}
              onChange={(e) => setDiasParaRetorno(e.target.value.replace(/\D/g, ""))}
              placeholder="Retorno em quantos dias? (opcional)"
              disabled={concluindo}
              className="mb-3 w-full rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-60"
            />

            <div className="flex flex-col gap-1">
              {[
                { valor: "DINHEIRO", label: "Dinheiro" },
                { valor: "PIX", label: "Pix" },
                { valor: "CARTAO", label: "Cartão" },
              ].map((f) => (
                <button
                  key={f.valor}
                  onClick={() => handleMarcarConcluido(f.valor)}
                  disabled={concluindo}
                  className="rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-alt disabled:opacity-60"
                >
                  {concluindo ? "Concluindo..." : f.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setMostrarPagamento(false);
                setDiasParaRetorno("");
                setMensagemErroConcluir(null);
              }}
              disabled={concluindo}
              className="mt-3 w-full rounded-lg border border-border-subtle py-2 text-sm transition-colors hover:bg-surface-alt disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {mensagemConflito && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
            <div className="mb-2 flex items-center gap-2 text-amber-400">
              <AlertTriangle size={18} />
              <p className="font-medium text-foreground">Conflito de horário</p>
            </div>
            <p className="mb-4 text-sm text-muted">{mensagemConflito}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setMensagemConflito(null)}
                className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-alt"
              >
                Cancelar
              </button>
              {!mensagemConflito.startsWith("Esse horário está bloqueado") && (perfil?.papel === "DONO" || perfil?.id === (usuarioEProfissional ? perfil?.id : profissionalSelecionadoId)) && (
                <button
                  onClick={() => {
                    setMensagemConflito(null);
                    handleSalvar(true);
                  }}
                  className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  Salvar mesmo assim
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {mostrarExclusao && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
            <p className="mb-2 font-medium">Excluir agendamento?</p>
            <p className="mb-4 text-sm text-muted">Essa ação não pode ser desfeita.</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setMostrarExclusao(false)}
                disabled={alterandoStatus}
                className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-alt disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={handleExcluir}
                disabled={alterandoStatus}
                className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {alterandoStatus ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {pedirMotivo && (
        <PedirMotivo acao={pedirMotivo} ocupado={alterandoStatus} onVoltar={() => setPedirMotivo(null)} onConfirmar={(m) => handleControlado(pedirMotivo, m)} />
      )}

      {mostrarExclusaoSerie && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
            <p className="mb-2 font-medium">Excluir esta e as futuras?</p>
            <p className="mb-4 text-sm text-muted">
              Remove esta ocorrência e todas as futuras dessa série que ainda não aconteceram. Atendimentos já
              concluídos, cancelados ou marcados falta não são afetados. Essa ação não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setMostrarExclusaoSerie(false)}
                disabled={alterandoStatus}
                className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-alt disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={handleExcluirSerieFutura}
                disabled={alterandoStatus}
                className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {alterandoStatus ? "Excluindo..." : "Excluir série"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({ valor, onMudar }: { valor: boolean; onMudar: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onMudar(!valor)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${valor ? "bg-accent" : "bg-surface-alt"}`}
    >
      <span
        className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${valor ? "translate-x-5" : "translate-x-0.5"}`}
      />
    </button>
  );
}

function SeletorClienteModal({
  clientes,
  onEscolher,
  onCriarNovo,
  onFechar,
}: {
  clientes: Cliente[];
  onEscolher: (c: Cliente) => void;
  onCriarNovo: (nome: string, telefone: string) => void;
  onFechar: () => void;
}) {
  const [termo, setTermo] = useState("");
  const [mostrarNovo, setMostrarNovo] = useState(false);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");

  const filtrados = clientes.filter((c) => {
    const t = termo.trim().toLowerCase();
    if (!t) return true;
    return c.nome.toLowerCase().includes(t) || c.telefone.includes(t);
  });

  if (mostrarNovo) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
        <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
          <p className="mb-3 font-medium">Novo Cliente</p>
          <div className="flex flex-col gap-3">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome"
              className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
            />
            <input
              value={telefone}
              onChange={(e) => setTelefone(e.target.value.replace(/\D/g, ""))}
              placeholder="Telefone (WhatsApp)"
              className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => setMostrarNovo(false)}
              className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-alt"
            >
              Cancelar
            </button>
            <button
              onClick={() => nome && telefone && onCriarNovo(nome, telefone)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              Criar e Selecionar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
      <div className="card-elevated flex max-h-[80vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-medium">Escolher Cliente</p>
          <button onClick={onFechar} className="text-muted hover:text-foreground">
            <X size={18} />
          </button>
        </div>
        <input
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar por nome ou telefone"
          className="mb-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
        />
        <button
          onClick={() => setMostrarNovo(true)}
          className="mb-3 flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2.5 text-sm transition-colors hover:bg-surface-alt"
        >
          <Plus size={14} /> Cadastrar novo cliente
        </button>
        <div className="flex-1 overflow-y-auto">
          {filtrados.map((c) => (
            <button
              key={c.id}
              onClick={() => onEscolher(c)}
              className="w-full rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-alt"
            >
              {c.nome} <span className="text-muted">— {c.telefone}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
