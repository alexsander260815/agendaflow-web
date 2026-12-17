"use client";

import AvisoRascunho from "@/components/AvisoRascunho";
import { useRascunho, useTemRascunho } from "@/lib/rascunho";
import { usePode } from "@/lib/usePode";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Package, Plus, Scissors, Settings, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { listarServicos } from "@/lib/repositories/servicoRepository";
import { deletarPacote, listarPacotes, salvarPacote } from "@/lib/repositories/pacoteRepository";
import { atualizarModoComissaoPacote, buscarMeuSalao } from "@/lib/repositories/salaoRepository";
import { Pacote, Servico } from "@/lib/types";
import { formatarMoeda } from "@/lib/datetime";
import BotaoVoltarInicio from "@/components/BotaoVoltarInicio";

function formatarPreco(preco: number, variavel: boolean): string {
  return variavel ? `A partir de ${formatarMoeda(preco)}` : formatarMoeda(preco);
}

function formatarDuracao(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const min = minutos % 60;
  if (horas > 0 && min > 0) return `${horas}h ${min}min`;
  if (horas > 0) return `${horas}h`;
  return `${min} min`;
}

export default function ServicosPage() {
  const { perfil } = useAuth();
  const [aba, setAba] = useState<"servicos" | "pacotes" | "configuracoes">("servicos");
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [pacotes, setPacotes] = useState<Pacote[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [arquivados, setArquivados] = useState(false);
  const servicosDaAba = servicos.filter((s) => (s.ativo === false) === arquivados);
  const [mostrarNovoPacote, setMostrarNovoPacote] = useState(false);
  const [modoComissaoPacote, setModoComissaoPacote] = useState("FECHAMENTO");
  const podeAlterar = usePode("editar_servicos");

  useEffect(() => {
    if (!perfil) return;
    Promise.all([listarServicos(perfil.salao_id), listarPacotes(perfil.salao_id), buscarMeuSalao(perfil.salao_id)])
      .then(([s, p, salao]) => {
        setServicos(s);
        setPacotes(p);
        setModoComissaoPacote(salao?.modo_comissao_pacote ?? "FECHAMENTO");
      })
      .finally(() => setCarregando(false));
  }, [perfil?.id]);

  useTemRascunho("pacote:novo", () => { setAba("pacotes"); setMostrarNovoPacote(true); }, !carregando);

  async function handleSelecionarModoComissao(modo: string) {
    if (!perfil) return;
    setModoComissaoPacote(modo);
    await atualizarModoComissaoPacote(perfil.salao_id, modo);
  }

  async function handleDeletarPacote(id: string) {
    await deletarPacote(id);
    if (perfil) setPacotes(await listarPacotes(perfil.salao_id));
  }

  return (
    <div className="mx-auto max-w-3xl p-5 md:p-8">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center">
          <BotaoVoltarInicio />
          <h1 className="text-2xl font-semibold tracking-tight">Serviços</h1>
        </div>
        {podeAlterar && (aba === "servicos" ? (
          <Link
            href="/servicos/novo"
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
          >
            <Plus size={16} strokeWidth={2.5} />
            Novo
          </Link>
        ) : aba === "pacotes" ? (
          <button
            onClick={() => setMostrarNovoPacote(true)}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
          >
            <Plus size={16} strokeWidth={2.5} />
            Novo
          </button>
        ) : null)}
      </div>

      <div className="mb-5 flex gap-1 rounded-xl bg-surface p-1">
        {(["servicos", "pacotes", "configuracoes"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setAba(tab)}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              aba === tab ? "bg-accent text-accent-foreground" : "text-muted"
            }`}
          >
            {tab === "servicos" ? "Serviços" : tab === "pacotes" ? "Pacotes" : "Configurações"}
          </button>
        ))}
      </div>

      {carregando ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[72px] animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : aba === "servicos" ? (
        <>
        <button onClick={() => setArquivados(!arquivados)} className="mb-3 text-sm text-accent">
          {arquivados ? "Ver ativos" : "Ver arquivados"}
        </button>
        {servicosDaAba.length === 0 ? (
          <div className="card-elevated flex flex-col items-center gap-2 rounded-2xl bg-surface p-10 text-center">
            <Scissors size={28} className="text-muted" />
            <p className="text-sm text-muted">{arquivados ? "Nenhum serviço arquivado." : "Nenhum serviço ainda. Toque em + Novo para cadastrar."}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {servicosDaAba.map((s) => (
              <Link
                key={s.id}
                href={`/servicos/${s.id}`}
                className="card-elevated flex items-center justify-between gap-3 rounded-xl bg-surface p-4 transition-colors hover:bg-surface-alt"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/12">
                    <Scissors size={16} className="text-accent" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.nome}</p>
                    <p className="flex items-center gap-1.5 text-sm text-muted">
                      <span className={s.variavel ? "text-accent" : ""}>{formatarPreco(s.preco, s.variavel)}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Clock size={11} /> {formatarDuracao(s.duracao_minutos)}
                      </span>
                    </p>
                  </div>
                </div>
                {s.categoria && (
                  <span className="shrink-0 rounded-full bg-surface-alt px-3 py-1 text-xs text-muted">
                    {s.categoria}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
        </>
      ) : aba === "pacotes" ? (
        pacotes.length === 0 ? (
          <div className="card-elevated flex flex-col items-center gap-2 rounded-2xl bg-surface p-10 text-center">
            <Package size={28} className="text-muted" />
            <p className="text-sm text-muted">Nenhum pacote cadastrado ainda.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pacotes.map((p) => {
              const servico = servicos.find((s) => s.id === p.servico_id);
              return (
                <div key={p.id} className="card-elevated flex items-center justify-between rounded-xl bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/12">
                      <Package size={16} className="text-accent" />
                    </div>
                    <div>
                      <p className="font-medium">{p.nome}</p>
                      <p className="text-sm text-muted">
                        {servico?.nome ?? "Serviço"} · {p.quantidade_sessoes}x · {formatarMoeda(p.preco)}
                      </p>
                    </div>
                  </div>
                  {podeAlterar && <button
                    onClick={() => handleDeletarPacote(p.id)}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <X size={16} />
                  </button>}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-5">
          <div className="card-elevated flex items-start gap-3.5 rounded-2xl border border-accent/30 bg-surface p-4.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Settings size={22} />
            </div>
            <div>
              <p className="font-medium">Configurações de pacotes e assinaturas</p>
              <p className="mt-1 text-sm text-muted">
                Regra geral do salão para pacotes e assinaturas de clientes: comissão na venda ou por uso.
              </p>
            </div>
          </div>

          <div>
            <p className="mb-3 font-medium">Comissões</p>
            <div className="flex flex-col gap-3">
              {(
                [
                  {
                    valor: "FECHAMENTO",
                    titulo: "Comissão de fechamento (pacote ou assinatura)",
                    descricao:
                      "Quando um profissional fecha um pacote ou assinatura, a comissão é calculada integralmente baseada no valor da venda.",
                  },
                  {
                    valor: "USO",
                    titulo: "Comissão por uso (pacote ou assinatura)",
                    descricao:
                      "A comissão é calculada baseada em uma fração do montante total, sendo considerada somente após a realização do serviço. Exemplo: 4 cortes por mês a R$100, 50% de comissão para o profissional, onde o profissional receberá 50/4 = R$12,50 cada vez que prestar serviço incluso no pacote ou assinatura.",
                  },
                ] as const
              ).map((opcao) => {
                const selecionado = modoComissaoPacote === opcao.valor;
                return (
                  <button
                    key={opcao.valor}
                    onClick={() => handleSelecionarModoComissao(opcao.valor)}
                    className={`card-elevated flex items-start gap-3 rounded-2xl p-4 text-left transition-colors ${
                      selecionado ? "border border-accent bg-accent/8" : "border border-border-subtle bg-surface hover:bg-surface-alt"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 ${
                        selecionado ? "border-accent" : "border-border-subtle"
                      }`}
                    >
                      {selecionado && <div className="h-2 w-2 rounded-full bg-accent" />}
                    </div>
                    <div>
                      <p className="font-medium">{opcao.titulo}</p>
                      <p className="mt-1.5 text-sm text-muted">{opcao.descricao}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {mostrarNovoPacote && perfil && (
        <NovoPacoteModal
          servicos={servicos.filter((s) => s.ativo !== false)}
          salaoId={perfil.salao_id}
          onFechar={() => setMostrarNovoPacote(false)}
          onSalvo={async () => {
            setMostrarNovoPacote(false);
            setPacotes(await listarPacotes(perfil.salao_id));
          }}
        />
      )}
    </div>
  );
}

function NovoPacoteModal({
  servicos,
  salaoId,
  onFechar,
  onSalvo,
}: {
  servicos: Servico[];
  salaoId: string;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [nome, setNome] = useState("");
  const [servicoId, setServicoId] = useState(servicos[0]?.id ?? "");
  const [quantidade, setQuantidade] = useState("5");
  const [preco, setPreco] = useState("");
  const rascunho = useRascunho("pacote:novo", {
    valores: { nome, servicoId, quantidade, preco },
    aplicar: (v) => { setNome(v.nome); setServicoId(v.servicoId); setQuantidade(v.quantidade); setPreco(v.preco); },
  });
  const fechar = () => { rascunho.descartar(); onFechar(); };

  async function handleSalvar() {
    if (!nome || !servicoId) return;
    await salvarPacote({
      id: crypto.randomUUID(),
      salao_id: salaoId,
      nome,
      servico_id: servicoId,
      quantidade_sessoes: parseInt(quantidade) || 1,
      preco: parseFloat(preco) || 0,
    });
    rascunho.limpar();
    onSalvo();
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
      <div className="card-elevated w-full max-w-sm rounded-2xl bg-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="font-medium">Novo Pacote</p>
          <button onClick={fechar} className="text-muted hover:text-foreground">
            <X size={18} />
          </button>
        </div>
        <AvisoRascunho rascunho={rascunho} />
        <div className="flex flex-col gap-3">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do pacote"
            className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
          />
          <select
            value={servicoId}
            onChange={(e) => setServicoId(e.target.value)}
            className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
          >
            {servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
          <input
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value.replace(/\D/g, ""))}
            placeholder="Quantidade de sessões"
            className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
          />
          <input
            value={preco}
            onChange={(e) => setPreco(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="Preço (ex: 250.00)"
            className="rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 outline-none focus:border-accent"
          />
        </div>
        <button
          onClick={handleSalvar}
          className="mt-4 w-full rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
        >
          Salvar
        </button>
      </div>
    </div>
  );
}
