// @ts-nocheck
import test from "node:test";
import assert from "node:assert/strict";
import { contaNoFaturamento } from "./faturamento.ts";

test("concluído e reaberto contam no faturamento; aberto, cancelado e falta não", () => {
  assert.equal(contaNoFaturamento({ status: "CONCLUIDO" }), true);
  assert.equal(contaNoFaturamento({ status: "AGENDADO", reaberto_em: "2026-12-17T10:00:00Z" }), true);
  for (const status of ["AGENDADO", "CONFIRMADO", "CANCELADO", "FALTOU"]) assert.equal(contaNoFaturamento({ status, reaberto_em: null }), false);
});
