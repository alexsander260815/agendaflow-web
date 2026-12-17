// Integração real: PostgREST local com "Max rows" = 1000. Só roda com AGENDAFLOW_POSTGREST_TESTE definido.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PostgrestClient } from "@supabase/postgrest-js";
// @ts-expect-error o Node exige a extensão .ts no teste
import { buscarTodos } from "./paginacao.ts";

const url = process.env.AGENDAFLOW_POSTGREST_TESTE;
type Linha = { id: string; salao_id: string; centavos: number };

test("PostgREST corta em 1000 e a paginação traz tudo, sem repetir e com o mesmo total", { skip: !url }, async () => {
  const cliente = new PostgrestClient(`${url}/rest/v1`);
  const direto = await cliente.from("clientes").select("*").eq("salao_id", "S10500");
  assert.equal(direto.data?.length, 1000);
  for (const [salao, quantidade, soma] of [["S1001", 1001, 596616], ["S5001", 5001, 2982766], ["S10500", 10500, 6155775]] as const) {
    const linhas = await buscarTodos<Linha>(cliente, "clientes", { salao_id: salao });
    assert.equal(linhas.length, quantidade);
    assert.equal(new Set(linhas.map((l) => l.id)).size, quantidade);
    assert.equal(linhas.reduce((t, l) => t + l.centavos, 0), soma);
    assert.ok(linhas.every((l) => l.salao_id === salao));
  }
});
