import { el, copy, modal, toast } from "./ui.js";
import { validate } from "./engine.js";
import { dispatch } from "./actions.js";
import { resolve, mockAdapter, writeState } from "./bindings.js";
import { registry } from "./registry.js";
export function renderPage(
  doc,
  {
    decorate,
    adapter = mockAdapter,
    navigate = (route) => (location.hash = "/run" + route),
  } = {},
) {
  const root = el("div", { class: "runtime width-" + doc?.layout?.width });
  let warnings = [];
  try {
    validate(doc);
  } catch (e) {
    // Salvage valid top-level groups for viewing only. Import and persistence remain strict.
    try {
      const base = { ...doc, children: [] };
      validate(base);
      if (!Array.isArray(doc.children) || doc.children.length > 2000) throw e;
      const seen = new Set();
      function salvage(n, depth) {
        try {
          if (
            depth > 32 ||
            seen.size >= 2000 ||
            seen.has(n?.id) ||
            !Array.isArray(n?.children)
          )
            throw Error("잘못된 트리");
          const shallow = { ...n, children: [] };
          validate({ ...base, children: [shallow] });
          seen.add(n.id);
          if (n.children.length && registry.get(n.type).allowedChildren !== "*")
            throw Error("하위 노드 오류");
          shallow.children = n.children
            .map((x) => salvage(x, depth + 1))
            .filter(Boolean);
          return shallow;
        } catch (err) {
          warnings.push(String(n?.type ?? "Node") + " · " + err.message);
          return null;
        }
      }
      doc = {
        ...base,
        children: doc.children.map((n) => salvage(n, 0)).filter(Boolean),
      };
      if (!warnings.length) throw e;
    } catch (err) {
      root.append(el("p", { role: "alert" }, err.message));
      return root;
    }
  }
  let dialog;
  const c = {
    doc,
    state: copy(doc.state),
    sources: copy(doc.sources),
    values: {},
    adapter,
    navigate,
    notify: toast,
    open: (title, data) => {
      dialog?.close();
      dialog = modal(
        title,
        el(
          "dl",
          {},
          Object.entries(
            data && typeof data === "object" ? data : { 값: data },
          ).flatMap(([k, v]) => [
            el("dt", {}, k),
            el("dd", {}, String(v ?? "")),
          ]),
        ),
      );
    },
    close: () => dialog?.close(),
  };
  function collectInputs(list) {
    for (const n of list) {
      if (
        Object.hasOwn(n.props, "value") &&
        registry.get(n.type)?.events.includes("onChange")
      ) {
        const b = n.bindings.value;
        if (b && b.kind !== "component")
          c.values[n.id] = resolve(b, c) ?? n.props.value;
        else if (!Object.hasOwn(c.values, n.id)) c.values[n.id] = n.props.value;
      }
      collectInputs(n.children);
    }
  }
  function draw() {
    collectInputs(doc.children);
    const active = document.activeElement,
      focus = active?.dataset.focus,
      pos = active?.selectionStart;
    root.replaceChildren(
      ...warnings.map((msg) => el("p", { role: "alert" }, msg)),
      ...doc.children.map(render),
    );
    if (focus) {
      const input = Array.from(root.querySelectorAll("[data-focus]")).find(
        (x) => x.dataset.focus === focus,
      );
      input?.focus();
      if (pos != null && ["text", "search", "textarea"].includes(input?.type))
        input.setSelectionRange(pos, pos);
    }
  }
  function render(n) {
    try {
      const r = registry.get(n.type),
        p = { ...n.props };
      for (const [k, b] of Object.entries(n.bindings))
        p[k] = resolve(b, c) ?? p[k];
      if (Object.hasOwn(c.values, n.id) && !n.bindings.value)
        p.value = c.values[n.id];
      const fire = (event, value) => {
        if (decorate) return;
        try {
          for (const a of n.events[event] || []) dispatch(a, c, value);
          draw();
        } catch (e) {
          toast(e.message);
        }
      };
      const control = r.render(p, {
        node: n,
        editing: Boolean(decorate),
        fire,
        change: (v) => {
          if (decorate) return;
          c.values[n.id] = v;
          const b = n.bindings.value;
          if (b?.kind === "state") writeState(c.state, b.path, v);
          fire("onChange", v);
        },
      });
      for (const [k, v] of Object.entries(n.style))
        control.style[k] = typeof v === "number" ? v + "px" : v;
      if (r.events.includes("onSubmit"))
        control.onsubmit = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fire("onSubmit", {});
        };
      if (n.events.onClick?.length && !r.manualClick)
        control.addEventListener("click", () => fire("onClick", {}));
      control.append(...n.children.map(render));
      return decorate ? decorate(n, control) : control;
    } catch (e) {
      return el("div", { role: "alert" }, n.type + " · " + e.message);
    }
  }
  draw();
  return root;
}
