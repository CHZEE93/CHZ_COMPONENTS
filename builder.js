import { inspect } from "./inspector.js";
import { t, phrase, el, button, select, modal, toast, copy } from "./ui.js";
import { registry, node } from "./registry.js";
import { validate, serialize } from "./engine.js";
import { renderPage } from "./runtime.js";
import { themes } from "./theme.js";
export function builder(
  record,
  { save, appearance, setTheme, sources, onDirty, insertType },
) {
  let doc = copy(record.draft),
    selected = null,
    tab = "Properties",
    panel = "Components",
    query = "",
    device = "Desktop",
    past = [],
    future = [],
    baseline = JSON.stringify(doc);
  const host = el("section", { class: "builder" });
  let canvas, inspector, palette, undoBtn, redoBtn;
  function locate(id, list = doc.children) {
    for (const [i, n] of list.entries()) {
      if (n.id === id) return { n, list, i };
      const found = locate(id, n.children);
      if (found) return found;
    }
  }
  function sync() {
    onDirty(JSON.stringify(doc) !== baseline);
    undoBtn.disabled = !past.length;
    redoBtn.disabled = !future.length;
  }
  function change(fn) {
    const old = copy(doc);
    try {
      fn();
      validate(doc);
      past.push(old);
      if (past.length > 75) past.shift();
      future = [];
      refresh();
    } catch (e) {
      doc = old;
      toast(e.message);
      refresh();
    }
  }
  function travel(back) {
    const from = back ? past : future,
      to = back ? future : past;
    if (from.length) {
      to.push(copy(doc));
      doc = from.pop();
      refresh();
    }
  }
  function add(type, target = selected) {
    const dest = locate(target);
    const n = node(type);
    change(() => {
      if (dest && registry.get(dest.n.type).allowedChildren === "*")
        dest.n.children.push(n);
      else if (dest) dest.list.splice(dest.i + 1, 0, n);
      else doc.children.push(n);
      selected = n.id;
    });
  }
  function move(id, target, inside) {
    const a = locate(id),
      b = locate(target);
    if (!a || id === target || locate(target, a.n.children)) return;
    change(() => {
      a.list.splice(a.i, 1);
      if (!b) doc.children.push(a.n);
      else if (inside) b.n.children.push(a.n);
      else b.list.splice(b.list.indexOf(b.n) + 1, 0, a.n);
    });
  }
  function drops(element, target, inside) {
    element.ondragover = (e) => {
      e.preventDefault();
      e.stopPropagation();
      element.classList.add("drop");
    };
    element.ondragleave = () => element.classList.remove("drop");
    element.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      element.classList.remove("drop");
      const type = e.dataTransfer.getData("forma-type"),
        id = e.dataTransfer.getData("forma-node");
      if (registry.has(type)) add(type, target);
      else move(id, target, inside);
    };
  }
  function commit(publish) {
    try {
      save(doc, publish);
      baseline = JSON.stringify(doc);
      sync();
      toast(publish ? t("페이지를 발행했습니다.") : t("초안을 저장했습니다."));
    } catch (e) {
      toast(e.message);
    }
  }
  function paletteList() {
    palette.replaceChildren(
      el(
        "div",
        { class: "tabs" },
        ...["Components", "Layers"].map((x) =>
          button(
            t(x),
            () => {
              panel = x;
              paletteList();
            },
            panel === x ? "active" : "",
          ),
        ),
      ),
    );
    if (panel === "Layers") {
      const walk = (ns, depth) =>
        ns.forEach((n) => {
          const b = button(
            registry.get(n.type).name,
            () => {
              selected = n.id;
              refresh();
            },
            n.id === selected ? "chosen" : "",
          );
          b.style.marginLeft = depth * 10 + "px";
          palette.append(b);
          walk(n.children, depth + 1);
        });
      walk(doc.children, 0);
      return;
    }
    const list = el("div"),
      paint = () => {
        list.replaceChildren();
        for (const cat of new Set(
          [...registry.values()].map((r) => r.category),
        )) {
          const matches = [...registry.values()].filter(
            (r) =>
              r.category === cat &&
              (r.name + " " + r.description)
                .toLowerCase()
                .includes(query.toLowerCase()),
          );
          if (!matches.length) continue;
          list.append(el("h4", {}, t(cat)));
          for (const r of matches) {
            const b = button(
              [
                el("b", {}, r.icon),
                el(
                  "span",
                  {},
                  phrase(r.description, r.name),
                  el("small", {}, r.type),
                ),
              ],
              () => add(r.type),
              "palette-item",
              t(r.description),
            );
            b.draggable = true;
            b.ondragstart = (e) => e.dataTransfer.setData("forma-type", r.type);
            const preview = button(
              "◉",
              () => {
                const d = copy(doc);
                d.children = [node(r.type)];
                modal(r.name, renderPage(d));
              },
              "icon",
              t("미리보기"),
            );
            list.append(el("div", { class: "palette-row" }, b, preview));
          }
        }
      };
    const search = el("input", {
      placeholder: t("컴포넌트 검색"),
      "aria-label": t("컴포넌트 검색"),
      value: query,
      oninput: (e) => {
        query = e.target.value;
        paint();
      },
    });
    palette.append(search, list);
    paint();
  }
  function renderInspector() {
    inspect({
      inspector,
      item: locate(selected),
      doc,
      tab,
      selectTab: (x) => {
        tab = x;
        renderInspector();
      },
      change,
      sources,
      selectNode: (id) => (selected = id),
      refreshCanvas: (id, key, value) => {
        const n = locate(id).n,
          old = n.props[key];
        n.props[key] = value;
        drawCanvas();
        n.props[key] = old;
        onDirty(true);
      },
    });
  }
  function drawCanvas() {
    canvas.className = "canvas " + device;
    const rendered = renderPage(doc, {
      decorate: (n, control) => {
        const wrap = el(
          "div",
          {
            class: "editable" + (n.id === selected ? " selected" : ""),
            draggable: true,
            title: n.type,
          },
          control,
        );
        if (registry.get(n.type).allowedChildren !== "*") control.inert = true;
        if (n.type === "Accordion") control.open = true;
        wrap.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          selected = n.id;
          refresh();
        };
        wrap.ondragstart = (e) => {
          e.stopPropagation();
          e.dataTransfer.setData("forma-node", n.id);
        };
        drops(wrap, n.id, registry.get(n.type).allowedChildren === "*");
        return wrap;
      },
    });
    canvas.replaceChildren(
      rendered,
      button(
        t("+  루트에 컴포넌트 추가"),
        () => {
          selected = null;
          panel = "Components";
          refresh();
          palette.querySelector("input")?.focus();
        },
        "drop-end",
      ),
    );
    drops(canvas, null, true);
  }
  function refresh() {
    if (!locate(selected)) selected = null;
    drawCanvas();
    paletteList();
    renderInspector();
    sync();
  }
  undoBtn = button("↶", () => travel(true), "icon", t("실행 취소"));
  redoBtn = button("↷", () => travel(false), "icon", t("다시 실행"));
  palette = el("aside", { class: "palette" });
  inspector = el("aside", { class: "inspector" });
  canvas = el("div");
  host.append(
    el(
      "div",
      { class: "builder-tools" },
      el("strong", {}, doc.page.name),
      undoBtn,
      redoBtn,
      select(
        ["Desktop", "Tablet", "Mobile"],
        device,
        (x) => {
          device = x;
          refresh();
        },
        t("화면 크기"),
      ),
      select(Object.keys(themes), appearance.theme, setTheme, t("테마")),
      button("JSON", () =>
        modal(
          phrase("메타데이터 JSON", "Metadata JSON"),
          el("pre", {}, serialize(doc)),
        ),
      ),
      button(t("미리보기"), () => modal(doc.page.name, renderPage(doc))),
      button(t("저장"), () => commit(false)),
      button(t("발행"), () => commit(true), "primary"),
    ),
    el(
      "div",
      { class: "studio" },
      palette,
      el("div", { class: "canvas-area" }, canvas),
      inspector,
    ),
  );
  if (registry.has(insertType)) add(insertType, null);
  else refresh();
  return host;
}
