"use client";

import AvisoRascunho from "@/components/AvisoRascunho";
import { useRascunho } from "@/lib/rascunho";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Clock, DollarSign, Scissors, Tag, Archive } from "lucide-react";
import { mensagemDeGravacao } from "@/lib/falhaGravacao";
import { useAuth } from "@/lib/auth-context";
import { usePode } from "@/lib/usePode";
import {
  atualizarServico,
  buscarServico,
  definirServicoAtivo,
  salvarServico,
} from "@/lib/repositories/servicoRepository";

const inputClass =
  "flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-4 py-3 transition-colors focus-within:border-accent";

export default function ServicoFormPage() {
  const { perfil } = useAuth();
  const podeAlterar = usePode("editar_servicos");
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const editando = params.id !== "novo";
  const servicoId = editando ? params.id : null;

  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState("");
  const [duracao, setDuracao] = useState("");
  const [preco, setPreco] = useState("");
  const [variavel, setVariavel] = useState(false);
  const [mostrarConfirmacaoExclusao, setMostrarConfirmacaoExclusao] = useState(false);

  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(true);
  const [idNovo, setIdNovo] = useState(() => crypto.randomUUID());
  const [carregado, setCarregado] = useState(!editando);
  const rascunho = useRascunho(`servico:${params.id}`, {
    pronto: carregado && podeAlterar,
    valores: { nome, categoria, duracao, preco, variavel },
    aplicar: (v) => { setNome(v.nome); setCategoria(v.categoria); setDuracao(v.duracao); setPreco(v.preco); setVariavel(v.variavel); },
    id: editando ? undefined : idNovo,
    aplicarId: setIdNovo,
  });

  useEffect(() => {
    if (editando && servicoId) {
      buscarServico(servicoId).then((s) => {
        if (s) {
          setNome(s.nome);
          setCategoria(s.categoria ?? "");
          setDuracao(String(s.duracao_minutos));
          setPreco(String(s.preco));
          setVariavel(s.variavel);
          setAtivo(s.ativo !== false);
          setCarregado(true);
        }
      });
    }
  }, [servicoId, editando]);


  /** Só sai da tela quando o servidor confirma. */
  async function gravar(acao: () => Promise<void>, destino: string) {
    if (gravando) return;
    setGravando(true);
    setErro(null);
    try {
      await acao();
      router.push(destino);
    } catch (e) {
      setErro(mensagemDeGravacao(e));
      setGravando(false);
    }
  }

  async function handleSalvar() {
    if (!perfil) return;
    const dados = {
      id: servicoId ?? idNovo,
      salao_id: perfil.salao_id,
      nome,
      duracao_minutos: parseInt(duracao) || 0,
      preco: parseFloat(preco) || 0,
      categoria: categoria || null,
      variavel,
    };
    await gravar(async () => {
      if (editando && servicoId) await atualizarServico(servicoId, dados);
      else await salvarServico(dados);
      rascunho.limpar();
    }, "/servicos");
  }

  async function handleArquivar() {
    if (!servicoId) return;
    setMostrarConfirmacaoExclusao(false);
    await gravar(() => definirServicoAtivo(servicoId, !ativo), "/servicos");
  }

  return (
    <div className="mx-auto max-w-xl p-5 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{editando ? "Editar Serviço" : "Novo Serviço"}</h1>
        {editando && podeAlterar && (
          <button
            onClick={() => setMostrarConfirmacaoExclusao(true)}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-danger transition-colors hover:bg-danger/10"
          >
            <Archive size={15} /> {ativo ? "Arquivar" : "Reativar"}
          </button>
        )}
      </div>

      <AvisoRascunho rascunho={rascunho} />

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wide text-muted">Nome do serviço</label>
          <div className={inputClass}>
            <Scissors size={16} className="text-muted" />
            <input value={nome} onChange={(e) => setNome(e.target.value)} className="w-full bg-transparent outline-none" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wide text-muted">
            Categoria (ex: Cabelo, Unha, Alisamento)
          </label>
          <div className={inputClass}>
            <Tag size={16} className="text-muted" />
            <input
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wide text-muted">Duração (minutos)</label>
          <div className={inputClass}>
            <Clock size={16} className="text-muted" />
            <input
              value={duracao}
              onChange={(e) => setDuracao(e.target.value.replace(/\D/g, ""))}
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium uppercase tracking-wide text-muted">
            {variavel ? "Preço a partir de (ex: 50.00)" : "Preço (ex: 50.00)"}
          </label>
          <div className={inputClass}>
            <DollarSign size={16} className="text-muted" />
            <input
              value={preco}
              onChange={(e) => setPreco(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        <div className="card-elevated flex items-center justify-between gap-4 rounded-xl bg-surface p-4">
          <div>
            <p className="text-sm font-medium">Preço a partir de</p>
            <p className="mt-0.5 text-xs text-muted">
              Ative para serviços cujo valor varia (ex: por tamanho de cabelo). O valor final é ajustado na
              comanda ao criar o agendamento.
            </p>
          </div>
          <button
            onClick={() => setVariavel(!variavel)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              variavel ? "bg-accent" : "bg-surface-alt"
            }`}
          >
            <span
              className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                variavel ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>

        {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}

        {!podeAlterar && <p className="text-sm text-muted">Somente consulta: seu usuário não altera serviços e preços.</p>}

        <button
          disabled={gravando || !podeAlterar}
          onClick={handleSalvar}
          className="rounded-xl bg-accent px-4 py-3.5 font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {gravando ? "Salvando..." : "Salvar"}
        </button>
      </div>

      {mostrarConfirmacaoExclusao && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
          <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
            <p className="mb-2 font-medium">{ativo ? "Arquivar serviço?" : "Reativar serviço?"}</p>
            <p className="mb-4 text-sm text-muted">
              {ativo
                ? "Deixa de aparecer em novos agendamentos. Os atendimentos antigos, com nomes e valores cobrados, continuam como estão."
                : "Volta a aparecer nas listas e nos novos agendamentos."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setMostrarConfirmacaoExclusao(false)}
                className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-alt"
              >
                Cancelar
              </button>
              <button
                onClick={handleArquivar}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                {ativo ? "Arquivar" : "Reativar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
