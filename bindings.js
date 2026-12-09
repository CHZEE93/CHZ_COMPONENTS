import { copy } from "./ui.js";
export const mockAdapter = { read: (sources, key) => copy(sources[key] ?? []) };
export function writeState(state, path, value) {
  const keys = path.split(".");
  let target = state;
  for (const k of keys.slice(0, -1)) {
    if (
      !Object.hasOwn(target, k) ||
      target[k] === null ||
      typeof target[k] !== "object"
    )
      target[k] = {};
    target = target[k];
  }
  target[keys.at(-1)] = value;
}
export function resolve(b, ctx, event) {
  if (b.kind === "static") return b.value;
  let v = {
    state: ctx.state,
    source: ctx.sources,
    component: ctx.values,
    event,
  }[b.kind];
  for (const k of b.path?.split(".") || []) {
    if (v == null || !Object.hasOwn(Object(v), k)) return undefined;
    v = v[k];
  }
  return v;
}
