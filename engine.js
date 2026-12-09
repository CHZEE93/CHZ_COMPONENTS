import { registry } from "./registry.js";
import { uid, t, phrase } from "./ui.js";
export const effects = [
  "SetState",
  "ResetState",
  "FilterData",
  "RefreshData",
  "NavigatePage",
  "OpenModal",
  "CloseModal",
  "ShowToast",
];
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const safeKey = (k) =>
  typeof k === "string" &&
  /^[\p{L}_][\p{L}\d_-]*$/u.test(k) &&
  !["__proto__", "prototype", "constructor"].includes(k);
const validPath = (p) =>
  typeof p === "string" &&
  p.split(".").every((k) => safeKey(k) || /^\d+$/.test(k));
const must = (ok, msg) => {
  if (!ok) throw Error(msg);
};
export function blank(name = t("새 페이지")) {
  const id = uid(),
    key = "page-" + id.slice(0, 8);
  return {
    version: 1,
    page: {
      id,
      name,
      key,
      route: "/" + key,
      description: "",
      category: "Workspace",
      sidebar: true,
    },
    layout: { width: "full" },
    children: [],
    sources: {},
    state: {},
  };
}
export function checkBinding(b) {
  must(object(b), t("바인딩 객체가 필요합니다."));
  must(
    ["static", "state", "source", "component", "event"].includes(b.kind),
    t("알 수 없는 바인딩 종류"),
  );
  if (b.kind === "static") must(Object.hasOwn(b, "value"), t("정적 값 누락"));
  else if (b.kind === "event") {
    if (b.path) must(validPath(b.path), t("이벤트 경로 오류"));
  } else if (b.kind === "component")
    must(
      typeof b.path === "string" &&
        /^[\w-]+$/.test(b.path.split(".")[0]) &&
        (b.path.split(".").length === 1 ||
          validPath(b.path.split(".").slice(1).join("."))),
      t("컴포넌트 경로 오류"),
    );
  else must(validPath(b.path), t("허용되지 않는 데이터 경로"));
}
const params = {
  SetState: ["key", "value"],
  ResetState: [],
  FilterData: ["source", "target", "filters"],
  RefreshData: ["source"],
  NavigatePage: ["route"],
  OpenModal: ["title", "value"],
  CloseModal: [],
  ShowToast: ["message"],
};
export function checkAction(a) {
  must(object(a) && effects.includes(a.type), t("등록되지 않은 액션"));
  for (const key of params[a.type])
    must(
      Object.hasOwn(a, key),
      phrase("액션 필드 누락 ", "Missing action field: ") + key,
    );
  if ("key" in a) must(safeKey(a.key), t("상태 키 오류"));
  for (const k of ["source", "target"])
    if (k in a) must(safeKey(a[k]), t("데이터 키 오류"));
  if ("value" in a) checkBinding(a.value);
  for (const k of ["message", "title"])
    if (k in a) must(typeof a[k] === "string", t("문자열 필요"));
  if (a.type === "NavigatePage") must(routeValid(a.route), t("이동 경로 오류"));
  if (a.type === "FilterData")
    must(
      Array.isArray(a.filters) &&
        a.filters.every(
          (f) =>
            safeKey(f.field) &&
            safeKey(f.state) &&
            ["contains", "equals"].includes(f.mode),
        ),
      t("필터 정의 오류"),
    );
}
export const routeValid = (s) =>
  typeof s === "string" && /^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(s);
export function validate(doc) {
  const raw = JSON.stringify(doc, (k, v) => {
    must(
      typeof v !== "function" && typeof v !== "symbol" && v !== undefined,
      t("JSON 값 필요"),
    );
    return v;
  });
  must(raw && raw.length < 4000000, t("문서 크기 초과"));
  JSON.parse(raw, (k, v) => {
    must(
      !["__proto__", "constructor", "prototype"].includes(k),
      t("예약된 키"),
    );
    must(
      typeof v !== "string" || !/<\/?[a-z][^>]*>/i.test(v),
      t("HTML 태그는 저장할 수 없습니다."),
    );
    return v;
  });
  must(doc?.version === 1, t("지원하지 않는 스키마 버전"));
  const p = doc.page;
  must(
    object(p) &&
      ["id", "name", "key", "category", "description", "route"].every(
        (k) => typeof p[k] === "string",
      ) &&
      p.id &&
      p.name.trim() &&
      /^[\w-]+$/.test(p.key) &&
      routeValid(p.route) &&
      typeof p.sidebar === "boolean",
    t("페이지 정보 오류"),
  );
  must(
    object(doc.layout) &&
      ["full", "narrow"].includes(doc.layout.width) &&
      object(doc.sources) &&
      object(doc.state),
    t("페이지 설정 오류"),
  );
  for (const [k, v] of Object.entries(doc.sources))
    must(safeKey(k) && Array.isArray(v), t("Mock 배열 필요"));
  const ids = new Set();
  function visit(nodes, depth) {
    must(Array.isArray(nodes) && depth <= 32, t("트리 깊이 또는 배열 오류"));
    for (const n of nodes) {
      must(
        object(n) &&
          typeof n.id === "string" &&
          /^[\w-]+$/.test(n.id) &&
          !ids.has(n.id) &&
          ids.size < 2000,
        t("노드 ID 중복 또는 오류"),
      );
      ids.add(n.id);
      const r = registry.get(n.type);
      must(r, phrase("알 수 없는 컴포넌트 ", "Unknown component: ") + n.type);
      for (const k of ["props", "style", "events", "bindings"])
        must(object(n[k]), k + phrase(" 객체 필요", " must be an object"));
      must(
        Object.keys(n.props).every((k) => r.fields.some((f) => f.name === k)),
        t("알 수 없는 속성"),
      );
      for (const f of r.fields) {
        const v = n.props[f.name];
        if (v === undefined && !f.required) continue;
        must(
          f.type === "array" ? Array.isArray(v) : typeof v === f.type,
          n.type + "." + f.name + phrase(" 타입 오류", " has an invalid type"),
        );
        if (f.options.length) must(f.options.includes(v), t("옵션 오류"));
        if (f.editor === "number" && f.step === 1)
          must(Number.isInteger(v), t("정수가 필요합니다."));
        if (f.type === "number")
          must(
            Number.isFinite(v) &&
              v >= (f.min ?? -Infinity) &&
              v <= (f.max ?? Infinity),
            t("숫자 범위 오류"),
          );
        if (f.items === "string")
          must(
            v.every((x) => typeof x === "string"),
            t("문자열 배열 필요"),
          );
        if (f.items === "object") must(v.every(object), t("행 객체 배열 필요"));
      }
      for (const [k, v] of Object.entries(n.style))
        must(
          ["padding", "gap"].includes(k)
            ? Number.isInteger(v) && v >= 0 && v <= 80
            : ["color", "background"].includes(k) && /^#[0-9a-f]{6}$/i.test(v),
          t("스타일 값 오류"),
        );
      for (const [k, b] of Object.entries(n.bindings)) {
        must(r.bindings.includes(k), t("연결할 수 없는 속성"));
        checkBinding(b);
      }
      for (const [k, as] of Object.entries(n.events)) {
        must(
          r.events.includes(k) && Array.isArray(as),
          t("지원하지 않는 이벤트"),
        );
        as.forEach(checkAction);
      }
      must(
        Array.isArray(n.children) &&
          (r.allowedChildren === "*" || n.children.length === 0),
        t("하위 컴포넌트 배치 오류"),
      );
      visit(n.children, depth + 1);
    }
  }
  visit(doc.children, 0);
  return doc;
}
export const migrations = new Map();
export function deserialize(json) {
  let d = JSON.parse(json);
  while (
    Number.isInteger(d?.version) &&
    d.version < 1 &&
    migrations.has(d.version)
  ) {
    const v = d.version;
    d = migrations.get(v)(d);
    must(d.version > v, t("마이그레이션 오류"));
  }
  return validate(d);
}
export const serialize = (d) => JSON.stringify(validate(d), null, 2);
