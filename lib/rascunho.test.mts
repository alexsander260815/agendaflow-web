// @ts-nocheck  (arquivo de teste rodado com 'node --test'; o import com extensao .ts so vale no Node)
import assert from "node:assert/strict";
import test from "node:test";
import { apagarTodosOsRascunhos, chaveDoRascunho, decidir, lerRascunho, VALIDADE_MS } from "./rascunhoRegras.ts";

function armazem() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

test("a chave separa salão, usuário e formulário", () => {
  const chaves = new Set([chaveDoRascunho("s1", "u1", "f"), chaveDoRascunho("s2", "u1", "f"), chaveDoRascunho("s1", "u2", "f"), chaveDoRascunho("s1", "u1", "g")]);
  assert.equal(chaves.size, 4);
});

test("só restaura sozinho quando o cadastro não mudou", () => {
  const r = { base: "A", valores: "B", em: 0 };
  assert.equal(decidir(r, "A"), "restaurar");
  assert.equal(decidir(r, "C"), "conflito");
  assert.equal(decidir(r, "B"), "nada");
  assert.equal(decidir(null, "A"), "nada");
});

test("rascunho vencido é apagado", () => {
  const a = armazem();
  a.setItem("k", JSON.stringify({ base: "A", valores: "B", em: 1000 }));
  assert.ok(lerRascunho(a, "k", 1000 + VALIDADE_MS));
  assert.equal(lerRascunho(a, "k", 1001 + VALIDADE_MS), null);
  assert.equal(a.length, 0);
});

test("sair da conta apaga os rascunhos e só eles", () => {
  const a = armazem();
  a.setItem(chaveDoRascunho("s", "u", "1"), "x");
  a.setItem(chaveDoRascunho("s", "u", "2"), "x");
  a.setItem("tema", "escuro");
  apagarTodosOsRascunhos(a);
  assert.equal(a.length, 1);
});
