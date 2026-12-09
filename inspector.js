import {
  t,
  phrase,
  el,
  button,
  field,
  select,
  toast,
  copy,
  uid,
} from "./ui.js";
import { registry } from "./registry.js";
import { effects } from "./engine.js";
export function inspect({
  inspector,
  item,
  doc,
  tab,
  selectTab,
  change,
  sources,
  selectNode,
  refreshCanvas,
}) {
  inspector.replaceChildren(el("h3", {}, t("Inspector")));
  if (!item) {
    inspector.append(
      el("p", { class: "muted" }, t("캔버스에서 컴포넌트를 선택하세요.")),
    );
    return;
  }
  const { n, list, i } = item,
    r = registry.get(n.type);
  inspector.append(
    el("h2", {}, r.name),
    el(
      "div",
      { class: "tabs wrap" },
      ...["General", "Properties", "Layout", "Style", "Data", "Events"].map(
        (x) => button(t(x), () => selectTab(x), x === tab ? "active" : ""),
      ),
    ),
  );
  const update = (fn) => change(fn);
  if (tab === "General") {
    inspector.append(
      el("small", {}, t("Component ID")),
      el("code", {}, n.id),
      el("p", {}, t(r.description)),
      el("small", {}, phrase("컴포넌트 버전 ", "Component v") + r.version),
    );
  }
  if (tab === "Properties") {
    for (const s of r.fields) {
      const v = n.props[s.name],
        set = (x) => update(() => (n.props[s.name] = x));
      let input;
      if (s.options.length) input = select(s.options, v, set, s.name);
      else if (s.editor === "json") input = jsonControl(v, set);
      else
        input = el("input", {
          type: s.editor,
          value: v,
          checked: s.editor === "checkbox" && v,
          min: s.min,
          max: s.max,
          onchange: (e) =>
            set(
              s.editor === "number"
                ? Number(e.target.value)
                : s.editor === "checkbox"
                  ? e.target.checked
                  : e.target.value,
            ),
        });
      if (s.editor === "text")
        input.addEventListener("input", () =>
          refreshCanvas(n.id, s.name, input.value),
        );
      inspector.append(field(t(s.name), input));
    }
    if (!r.fields.length)
      inspector.append(el("p", {}, t("Layout 탭에서 간격을 조정하세요.")));
  }
  if (tab === "Layout" || tab === "Style") {
    for (const k of tab === "Layout"
      ? ["padding", "gap"]
      : ["color", "background"]) {
      const numeric = tab === "Layout";
      inspector.append(
        field(
          t(k),
          el("input", {
            type: numeric ? "number" : "color",
            min: 0,
            max: 80,
            value: n.style[k] ?? (numeric ? 0 : "#ffffff"),
            onchange: (e) =>
              update(
                () =>
                  (n.style[k] = numeric
                    ? Number(e.target.value)
                    : e.target.value),
              ),
          }),
        ),
        button(
          t("기본값 복원"),
          () => update(() => delete n.style[k]),
          "text-btn",
        ),
      );
    }
  }
  if (tab === "Data") {
    for (const k of r.bindings) {
      inspector.append(
        field(
          t(k),
          jsonControl(n.bindings[k] ?? null, (v) =>
            update(() => {
              if (v === null) delete n.bindings[k];
              else n.bindings[k] = v;
            }),
          ),
        ),
      );
    }
    inspector.append(
      el(
        "small",
        {},
        phrase("예시", "Example") + ' {"kind":"source","path":"customers"}',
      ),
      field(
        t("Page state"),
        jsonControl(doc.state, (v) => update(() => (doc.state = v))),
      ),
      field(
        t("Page sources"),
        jsonControl(doc.sources, (v) => update(() => (doc.sources = v))),
      ),
      button(t("Mock 데이터 가져오기"), () =>
        update(() => Object.assign(doc.sources, copy(sources()))),
      ),
    );
  }
  if (tab === "Events") {
    for (const k of r.events)
      inspector.append(
        field(
          t(k),
          jsonControl(n.events[k] ?? [], (v) =>
            update(() => (n.events[k] = v)),
          ),
        ),
      );
    inspector.append(
      el(
        "small",
        {},
        r.events.length ? effects.join(" · ") : t("지원 이벤트 없음"),
      ),
    );
  }
  inspector.append(
    el(
      "div",
      { class: "edit-actions" },
      button(t("위로"), () => {
        if (i) change(() => list.splice(i - 1, 0, ...list.splice(i, 1)));
      }),
      button(t("아래로"), () => {
        if (i < list.length - 1)
          change(() => list.splice(i + 1, 0, ...list.splice(i, 1)));
      }),
      button(t("복제"), () =>
        change(() => {
          const clone = copy(n);
          const ids = new Map();
          function renew(x) {
            const old = x.id;
            x.id = uid();
            ids.set(old, x.id);
            x.children.forEach(renew);
          }
          renew(clone);
          function relink(x) {
            if (x && typeof x === "object") {
              if (x.kind === "component" && typeof x.path === "string") {
                const [first, ...rest] = x.path.split(".");
                if (ids.has(first))
                  x.path = [ids.get(first), ...rest].join(".");
              }
              Object.values(x).forEach(relink);
            }
          }
          relink(clone);
          list.splice(i + 1, 0, clone);
          selectNode(clone.id);
        }),
      ),
      button(t("삭제"), () =>
        change(() => {
          list.splice(i, 1);
          selectNode(null);
        }),
      ),
    ),
  );
}
function jsonControl(value, set) {
  return el(
    "textarea",
    {
      rows: 5,
      onchange: (e) => {
        try {
          set(JSON.parse(e.target.value));
        } catch (err) {
          toast(err.message);
        }
      },
    },
    JSON.stringify(value, null, 2),
  );
}
