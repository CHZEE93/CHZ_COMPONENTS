import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  blank,
  validate,
  serialize,
  deserialize,
  checkAction,
} from "../engine.js";
import { mockAdapter, resolve } from "../bindings.js";
import { dispatch } from "../actions.js";
import { registry, node, register } from "../registry.js";
import { PageRepository } from "../repository.js";
const demo = () =>
  deserialize(
    readFileSync(new URL("../demo/customer.json", import.meta.url), "utf8"),
  );
const context = () => {
  const doc = demo();
  return {
    doc,
    state: structuredClone(doc.state),
    sources: structuredClone(doc.sources),
    adapter: mockAdapter,
    values: {},
  };
};
test("registry defaults and extension round-trip", () => {
  register("TestNote", "Test", "N", "note", [], () => null);
  for (const type of registry.keys()) {
    const d = blank();
    d.children = [node(type)];
    assert.deepEqual(deserialize(serialize(d)), d);
  }
});
test("reject invalid structures and properties", () => {
  for (const edit of [
    (d) => (d.version = 7),
    (d) => (d.children[0].type = "Invalid"),
    (d) => (d.children[0].props.level = "script"),
    (d) => d.children[0].children.push(node("Text")),
    (d) => (d.children[1].id = d.children[0].id),
    (d) => (d.children[0].style.background = "url(file)"),
    (d) =>
      (d.children[0].bindings.text = { kind: "state", path: "a.__proto__" }),
    (d) => (d.children[0].events.onClick = []),
  ]) {
    const d = demo();
    edit(d);
    assert.throws(() => validate(d));
  }
});
test("demo filter, reset, refresh and binding reads", () => {
  const c = context();
  c.state.query = "윤서";
  const row = c.doc.children.find((n) => n.type === "Row");
  dispatch(row.children[2].events.onClick[0], c);
  assert.equal(c.sources.results.length, 1);
  assert.equal(c.sources.results[0].고객명, "윤서연");
  dispatch({ type: "ResetState" }, c);
  assert.equal(c.sources.results.length, 8);
  assert.equal(c.state.query, "");
  dispatch({ type: "RefreshData", source: "customers" }, c);
  assert.equal(
    resolve({ kind: "source", path: "customers.0.고객명" }, c),
    "윤서연",
  );
  c.values.input = "a";
  assert.equal(resolve({ kind: "component", path: "input" }, c), "a");
});
test("action handlers receive validated declarative values", () => {
  const c = context(),
    calls = [];
  for (const k of ["open", "close", "notify", "navigate"])
    c[k] = (...args) => calls.push([k, ...args]);
  dispatch(
    { type: "SetState", key: "query", value: { kind: "event" } },
    c,
    "abc",
  );
  assert.equal(c.state.query, "abc");
  dispatch({ type: "OpenModal", title: "상세", value: { kind: "event" } }, c, {
    id: 1,
  });
  dispatch({ type: "CloseModal" }, c);
  dispatch({ type: "ShowToast", message: "저장" }, c);
  dispatch({ type: "NavigatePage", route: "/customers" }, c);
  assert.deepEqual(calls, [
    ["open", "상세", { id: 1 }],
    ["close"],
    ["notify", "저장"],
    ["navigate", "/customers"],
  ]);
  assert.throws(() => checkAction({ type: "RunScript" }));
});
test("isolated draft, publication, route collisions and restoration", () => {
  const map = new Map(),
    storage = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) },
    repo = new PageRepository(storage),
    d = demo();
  repo.save(d, { publish: true });
  d.page.name = "변경";
  d.page.route = "/edited";
  repo.save(d);
  assert.equal(
    new PageRepository(storage).findRoute("/customers").published.page.name,
    "고객 관리",
  );
  assert.equal(repo.get(d.page.id).draft.page.name, "변경");
  const other = blank();
  other.page.route = "/customers";
  assert.throws(() => repo.save(other));
  repo.save(d, { publish: true });
  assert.equal(repo.findRoute("/customers"), undefined);
  repo.delete(d.page.id);
  assert.equal(repo.list().length, 0);
});
