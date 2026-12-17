"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { mensagemDeGravacao } from "@/lib/falhaGravacao";
import { definirPermissaoDaPessoa, listarPermissoesDaPessoa, PermissaoDaPessoa } from "@/lib/repositories/permissoesIndividuaisRepository";
import { Perfil } from "@/lib/types";

const cartao = "card-elevated rounded-2xl bg-surface p-4";

/** O que a pessoa pode fazer. O cargo dá o modelo inicial; aqui o Dono ajusta uma a uma. */
export function PermissoesDaPessoa({ perfilId, versao }: { perfilId: string; versao: string }) {
  const [lista, setLista] = useState<PermissaoDaPessoa[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    listarPermissoesDaPessoa(perfilId).then(setLista, (e) => setErro(mensagemDeGravacao(e)));
  }, [perfilId, versao]);

  async function alternar(p: PermissaoDaPessoa) {
    setErro(null);
    try {
      await definirPermissaoDaPessoa(perfilId, p.chave, !p.concedida);
      setLista(await listarPermissoesDaPessoa(perfilId));
    } catch (e) {
      setErro(mensagemDeGravacao(e));
    }
  }

  return (
    <div className={cartao}>
      <p className="font-medium">O que pode fazer</p>
      <p className="mb-3 text-xs text-muted">Começa conforme o cargo. O que você mudar aqui vale só para esta pessoa.</p>
      {erro && <p className="mb-2 text-sm text-danger">{erro}</p>}
      <div className="flex flex-col gap-2.5">
        {lista.map((p) => (
          <label key={p.chave} className="flex items-center justify-between gap-3 text-sm">
            <span>{p.descricao}{p.personalizada && <span className="ml-1.5 text-xs text-accent">ajustado</span>}</span>
            <input type="checkbox" checked={p.concedida} onChange={() => alternar(p)} className="h-4 w-4 shrink-0 accent-accent" />
          </label>
        ))}
      </div>
    </div>
  );
}

const MODOS = [
  { valor: "", label: "As mesmas que vê" },
  { valor: "PROPRIA", label: "Apenas a própria" },
  { valor: "SELECIONADOS", label: "A própria e as selecionadas" },
  { valor: "EQUIPE", label: "Equipe inteira" },
];

/** Em quais agendas a pessoa pode criar e alterar. Nunca vai além das que ela vê. */
export function EdicaoDaAgenda({ salaoId, perfilId, outros }: { salaoId: string; perfilId: string; outros: Perfil[] }) {
  const [modo, setModo] = useState("");
  const [veDono, setVeDono] = useState(false);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    const [e, c] = await Promise.all([
      supabase.from("escopos_visualizacao").select("modo,ve_dono").eq("usuario_id", perfilId).eq("categoria", "AGENDA_EDITAR").maybeSingle(),
      supabase.from("escopos_visualizacao_concessoes").select("alvo_id").eq("visualizador_id", perfilId).eq("categoria", "AGENDA_EDITAR"),
    ]);
    if (e.error) throw e.error;
    if (c.error) throw c.error;
    setModo(e.data?.modo ?? "");
    setVeDono(e.data?.ve_dono ?? false);
    setSelecionados((c.data ?? []).map((x) => x.alvo_id as string));
  }
  useEffect(() => { carregar().catch((e) => setErro(mensagemDeGravacao(e))); /* eslint-disable-line react-hooks/exhaustive-deps */ }, [perfilId]);

  async function gravar(acao: () => PromiseLike<{ error: unknown }>) {
    setErro(null);
    try {
      const { error } = await acao();
      if (error) throw error;
    } catch (e) {
      setErro(mensagemDeGravacao(e));
    }
    await carregar().catch(() => {});
  }
  const escopo = (novoModo: string, dono: boolean) => gravar(() =>
    novoModo === ""
      ? supabase.from("escopos_visualizacao").delete().eq("usuario_id", perfilId).eq("categoria", "AGENDA_EDITAR")
      : supabase.from("escopos_visualizacao").upsert(
          { salao_id: salaoId, usuario_id: perfilId, categoria: "AGENDA_EDITAR", modo: novoModo, ve_dono: dono },
          { onConflict: "usuario_id,categoria" }));
  const conceder = (alvo: string, sim: boolean) => gravar(() =>
    sim
      ? supabase.from("escopos_visualizacao_concessoes").insert({ salao_id: salaoId, visualizador_id: perfilId, alvo_id: alvo, categoria: "AGENDA_EDITAR" })
      : supabase.from("escopos_visualizacao_concessoes").delete().eq("visualizador_id", perfilId).eq("alvo_id", alvo).eq("categoria", "AGENDA_EDITAR"));

  return (
    <div className={cartao}>
      <p className="font-medium">Pode alterar a agenda de</p>
      <p className="mb-3 text-xs text-muted">Criar, editar e cancelar. Só vale para agendas que a pessoa também vê.</p>
      {erro && <p className="mb-2 text-sm text-danger">{erro}</p>}
      <div className="flex flex-col gap-1.5">
        {MODOS.map((m) => (
          <label key={m.valor} className="flex items-center gap-2.5 text-sm">
            <input type="radio" checked={modo === m.valor} onChange={() => escopo(m.valor, veDono)} className="h-4 w-4 accent-accent" />
            {m.label}
          </label>
        ))}
      </div>
      {modo === "SELECIONADOS" && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-border-subtle pt-3">
          {outros.filter((p) => p.papel !== "DONO").map((p) => (
            <label key={p.id} className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={selecionados.includes(p.id)} onChange={(e) => conceder(p.id, e.target.checked)} className="h-4 w-4 accent-accent" />
              {p.nome}
            </label>
          ))}
        </div>
      )}
      {(modo === "SELECIONADOS" || modo === "EQUIPE") && (
        <label className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3 text-sm">
          Incluir a agenda do Dono
          <input type="checkbox" checked={veDono} onChange={(e) => escopo(modo, e.target.checked)} className="h-4 w-4 accent-accent" />
        </label>
      )}
    </div>
  );
}
