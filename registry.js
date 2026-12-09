import { t, phrase, getLanguage, el, uid, copy, modal, toast } from "./ui.js";
export const registry = new Map();
export const fieldDef = (
  name,
  defaultValue,
  editor = "text",
  options = [],
  rules = {},
) => ({
  name,
  defaultValue,
  editor,
  options,
  type:
    editor === "number"
      ? "number"
      : editor === "checkbox"
        ? "boolean"
        : editor === "json"
          ? "array"
          : "string",
  required: true,
  ...rules,
});
const f = fieldDef;
const valueField = f("value", "");
export function register(
  type,
  category,
  icon,
  description,
  fields,
  render,
  { children = false, events = [], bindings = [], manualClick = false } = {},
) {
  if (registry.has(type)) throw Error("중복 유형 " + type);
  registry.set(type, {
    type,
    name: type.replace(/([a-z])([A-Z])/g, "$1 $2"),
    category,
    icon,
    description,
    version: 1,
    fields,
    render,
    allowedChildren: children ? "*" : [],
    manualClick,
    events,
    bindings,
    defaults: Object.fromEntries(fields.map((s) => [s.name, s.defaultValue])),
  });
}
// Only translate seed properties before a new node is created.
function seedValue(value) {
  if (typeof value === "string") return t(value);
  if (Array.isArray(value)) return value.map(seedValue);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, seedValue(v)]),
    );
  return value;
}
export function node(type, props = {}) {
  const defaults = registry.get(type).defaults;
  return {
    id: uid(),
    type,
    props: {
      ...(getLanguage() === "en" ? seedValue(defaults) : copy(defaults)),
      ...props,
    },
    style: {},
    bindings: {},
    events: {},
    children: [],
  };
}
for (const [type, icon, description] of [
  ["Container", "▣", "콘텐츠 그룹"],
  ["Row", "⇆", "가로 배치"],
  ["Column", "☷", "세로 배치"],
  ["Grid", "⊞", "격자 배치"],
]) {
  const fields =
    type === "Grid"
      ? [f("columns", 2, "number", [], { min: 1, max: 8, step: 1 })]
      : [];
  register(
    type,
    "Layout",
    icon,
    description,
    fields,
    (p) => {
      const e = el(type === "Container" ? "form" : "div", {
        class: "rt-" + type,
      });
      if (type === "Grid") e.style.setProperty("--cols", p.columns);
      return e;
    },
    { children: true, events: type === "Container" ? ["onSubmit"] : [] },
  );
}
register(
  "Heading",
  "Basic",
  "H",
  "섹션 제목",
  [f("text", "페이지 제목"), f("level", "h2", "select", ["h1", "h2", "h3"])],
  (p) => el(p.level, {}, p.text),
  { bindings: ["text"] },
);
register(
  "Text",
  "Basic",
  "T",
  "본문 텍스트",
  [f("text", "텍스트")],
  (p) => el("p", {}, p.text),
  { bindings: ["text"] },
);
register(
  "Button",
  "Basic",
  "▭",
  "액션 버튼",
  [
    f("text", "실행"),
    f("variant", "Primary", "select", ["Primary", "Secondary"]),
    f("submit", false, "checkbox"),
  ],
  (p) =>
    el(
      "button",
      {
        class: p.variant === "Primary" ? "primary" : "",
        type: p.submit ? "submit" : "button",
      },
      p.text,
    ),
  { events: ["onClick"] },
);
register("Divider", "Basic", "─", "구분선", [], () => el("hr"));
for (const [type, icon] of [
  ["Input", "⌨"],
  ["DatePicker", "▦"],
  ["Checkbox", "☑"],
  ["Select", "▾"],
]) {
  const fields = [
    f(
      "label",
      { Input: "이름", DatePicker: "날짜", Checkbox: "선택", Select: "분류" }[
        type
      ],
    ),
    type === "Checkbox" ? f("value", false, "checkbox") : valueField,
  ];
  if (type === "Input") fields.push(f("placeholder", "입력하세요"));
  if (type === "Select")
    fields.push(f("options", ["전체"], "json", [], { items: "string" }));
  register(
    type,
    "Form",
    icon,
    {
      Input: "텍스트 입력",
      DatePicker: "날짜 선택기",
      Checkbox: "체크박스",
      Select: "셀렉트 박스",
    }[type],
    fields,
    (p, c) => {
      const input =
        type === "Select"
          ? el(
              "select",
              {},
              p.options.map((x) => el("option", { value: x }, x || t("전체"))),
            )
          : el("input", {
              type:
                type === "Checkbox"
                  ? "checkbox"
                  : type === "DatePicker"
                    ? "date"
                    : "text",
              placeholder: p.placeholder,
            });
      if (type === "Checkbox") input.checked = Boolean(p.value);
      else if (type === "Select" && !p.options.includes(p.value))
        input.selectedIndex = 0;
      else input.value = p.value ?? "";
      input.dataset.focus = c.node.id;
      input.addEventListener(
        type === "Select" || type === "Checkbox" ? "change" : "input",
        () => c.change(type === "Checkbox" ? input.checked : input.value),
      );
      return el("label", { class: "field" }, el("span", {}, p.label), input);
    },
    {
      events: ["onChange"],
      bindings: type === "Select" ? ["value", "options"] : ["value"],
    },
  );
}
register(
  "Card",
  "Data Display",
  "▤",
  "콘텐츠 카드",
  [f("title", "카드")],
  (p) => el("section", { class: "rt-card" }, el("h3", {}, p.title)),
  { children: true },
);
register(
  "Statistic",
  "Data Display",
  "↗",
  "지표 요약",
  [f("label", "전체 고객"), f("value", "0")],
  (p) =>
    el(
      "div",
      { class: "rt-stat" },
      el("small", {}, p.label),
      el("strong", {}, String(p.value)),
    ),
  { bindings: ["value"] },
);
register(
  "DataTable",
  "Data Display",
  "▦",
  "행과 열로 구성된 목록",
  [
    f("rows", [], "json", [], { items: "object" }),
    f("columns", [], "json", [], { items: "string" }),
  ],
  (p, c) => {
    const keys = p.columns.length ? p.columns : Object.keys(p.rows[0] || {});
    const table = el(
      "table",
      {},
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          keys.map((k) => el("th", {}, k)),
        ),
      ),
      el(
        "tbody",
        {},
        p.rows.map((row) => {
          const tr = el(
            "tr",
            {},
            keys.map((k) => el("td", {}, String(row[k] ?? ""))),
          );
          if (c.node.events.onClick?.length) {
            tr.tabIndex = 0;
            tr.onclick = (e) => {
              e.stopPropagation();
              c.fire("onClick", row);
            };
            tr.onkeydown = (e) => {
              if (e.key === "Enter") tr.click();
            };
          }
          return tr;
        }),
      ),
    );
    return el(
      "div",
      { class: "table-wrap" },
      table,
      p.rows.length ? null : el("p", {}, t("표시할 데이터가 없습니다.")),
    );
  },
  { events: ["onClick"], manualClick: true, bindings: ["rows"] },
);

// Pattern components share the same metadata, inspector and event contracts.
const listField = (name, items) =>
  f(name, items, "json", [], { items: "string" });
const numberField = (name, value, min, max) =>
  f(name, value, "number", [], { min, max, step: 1 });
const choices = listField("options", ["전체", "진행 중", "완료"]);
const choiceBindings = { events: ["onChange"], bindings: ["options", "value"] };
const editValue = { events: ["onChange"], bindings: ["value"] };
const chip = (text, attrs = {}) =>
  el("button", { type: "button", ...attrs }, text);
function choiceButtons(type, category, description, options = choices) {
  register(
    type,
    category,
    "◫",
    description,
    [options, f("value", options.defaultValue[0])],
    (p, c) =>
      el(
        "div",
        {
          class: "pt-choices pt-" + type,
          role: "group",
          "aria-label": t(description),
        },
        p.options.map((x) =>
          chip(x, {
            "aria-pressed": x === p.value,
            onclick: () => c.change(x),
          }),
        ),
      ),
    choiceBindings,
  );
}
choiceButtons("SegmentedControl", "Form", "세그먼트 컨트롤");
choiceButtons("FilterChips", "Form", "필터 칩");
choiceButtons(
  "TabBar",
  "Navigation",
  "탭 바",
  listField("options", ["개요", "활동", "설정"]),
);
register(
  "ToggleSwitch",
  "Form",
  "◒",
  "토글 스위치",
  [f("label", "알림 받기"), f("value", true, "checkbox")],
  (p, c) =>
    el(
      "label",
      { class: "pt-switch" },
      el("input", {
        type: "checkbox",
        role: "switch",
        checked: p.value,
        onchange: (e) => c.change(e.target.checked),
      }),
      el("i", { "aria-hidden": "true" }),
      p.label,
    ),
  editValue,
);
register(
  "RadioGroup",
  "Form",
  "◉",
  "라디오 버튼 그룹",
  [choices, f("value", "전체")],
  (p, c) =>
    el(
      "div",
      { class: "pt-radio" },
      p.options.map((x) =>
        el(
          "label",
          {},
          el("input", {
            type: "radio",
            name: c.node.id,
            value: x,
            checked: x === p.value,
            onchange: () => c.change(x),
          }),
          x,
        ),
      ),
    ),
  choiceBindings,
);
register(
  "RangeSlider",
  "Form",
  "⊸",
  "범위 슬라이더",
  [f("label", "강도"), numberField("value", 65, 0, 100)],
  (p, c) =>
    el(
      "label",
      { class: "pt-range" },
      el("span", {}, p.label, el("b", {}, p.value + "%")),
      el("input", {
        type: "range",
        min: 0,
        max: 100,
        value: p.value,
        oninput: (e) =>
          (e.target.previousElementSibling.lastChild.textContent =
            e.target.value + "%"),
        onchange: (e) => c.change(+e.target.value),
      }),
    ),
  editValue,
);
register(
  "NumberStepper",
  "Form",
  "±",
  "수량 스테퍼",
  [f("label", "수량"), numberField("value", 2, 0, 999)],
  (p, c) =>
    el(
      "div",
      { class: "pt-step" },
      el("span", {}, p.label),
      chip("−", {
        disabled: p.value <= 0,
        "aria-label": t("감소"),
        onclick: () => c.change(p.value - 1),
      }),
      el("b", {}, String(p.value)),
      chip("+", {
        disabled: p.value >= 999,
        "aria-label": t("증가"),
        onclick: () => c.change(p.value + 1),
      }),
    ),
  editValue,
);
register(
  "SearchField",
  "Form",
  "⌕",
  "검색 필드",
  [f("placeholder", "검색어를 입력하세요"), f("value", "")],
  (p, c) =>
    el(
      "label",
      { class: "pt-search" },
      el("i", { "aria-hidden": "true" }, "⌕"),
      el("input", {
        type: "search",
        value: p.value,
        placeholder: p.placeholder,
        "aria-label": p.placeholder,
        "data-focus": c.node.id,
        oninput: (e) => c.change(e.target.value),
      }),
    ),
  editValue,
);
register(
  "TextArea",
  "Form",
  "≡",
  "여러 줄 입력",
  [f("placeholder", "메모를 입력하세요"), f("value", "")],
  (p, c) =>
    el("textarea", {
      rows: 3,
      value: p.value,
      placeholder: p.placeholder,
      "aria-label": p.placeholder,
      "data-focus": c.node.id,
      oninput: (e) => c.change(e.target.value),
    }),
  editValue,
);
register(
  "DropdownMenu",
  "Navigation",
  "⌄",
  "드롭다운 메뉴",
  [choices, f("value", "전체")],
  (p, c) =>
    el(
      "details",
      { class: "pt-menu" },
      el("summary", {}, p.value || t("선택")),
      el(
        "div",
        {},
        p.options.map((x) => chip(x, { onclick: () => c.change(x) })),
      ),
    ),
  choiceBindings,
);
register(
  "Breadcrumb",
  "Navigation",
  "›",
  "브레드크럼 경로",
  [
    listField("options", ["스튜디오", "라이브러리", "패턴"]),
    f("value", "패턴"),
  ],
  (p, c) =>
    el(
      "nav",
      { class: "pt-crumb", "aria-label": t("현재 경로") },
      p.options.map((x) =>
        chip(x, {
          "aria-current": x === p.value ? "page" : null,
          onclick: () => c.change(x),
        }),
      ),
    ),
  choiceBindings,
);
register(
  "Pagination",
  "Navigation",
  "⋯",
  "페이지네이션",
  [numberField("pages", 5, 1, 100), numberField("value", 1, 1, 100)],
  (p, c) => {
    const pages = Array.from({ length: p.pages }, (_, i) => i + 1).filter(
      (i) => i === 1 || i === p.pages || Math.abs(i - p.value) < 2,
    );
    return el(
      "nav",
      { class: "pt-pages", "aria-label": t("페이지 선택") },
      pages.flatMap((i, j) => [
        j && i - pages[j - 1] > 1 ? el("span", {}, "…") : null,
        chip(String(i), {
          "aria-current": i === p.value ? "page" : null,
          onclick: () => c.change(i),
        }),
      ]),
    );
  },
  editValue,
);
register(
  "Steps",
  "Navigation",
  "⇢",
  "단계 표시",
  [listField("options", ["기본 정보", "구성", "발행"]), f("value", "구성")],
  (p, c) =>
    el(
      "div",
      { class: "pt-steps" },
      p.options.map((x, i) =>
        chip([el("b", {}, String(i + 1)), x], {
          "aria-current": x === p.value ? "step" : null,
          onclick: () => c.change(x),
        }),
      ),
    ),
  choiceBindings,
);
register(
  "Accordion",
  "Layout",
  "⌄",
  "아코디언 접이식 영역",
  [
    f("title", "상세 정보"),
    f("description", "세부 설정과 정보를 확인하세요."),
    f("open", false, "checkbox"),
  ],
  (p) =>
    el(
      "details",
      { class: "pt-accordion", open: p.open ? "" : null },
      el("summary", {}, p.title),
      el("p", {}, p.description),
    ),
  { children: true },
);
register(
  "BentoGrid",
  "Layout",
  "▦",
  "벤토 그리드",
  [numberField("columns", 3, 2, 4)],
  (p) => {
    const grid = el("div", { class: "pt-bento" });
    grid.style.setProperty("--cols", p.columns);
    return grid;
  },
  { children: true },
);
register(
  "SplitView",
  "Layout",
  "◧",
  "분할 뷰",
  [f("ratio", "1:1", "select", ["1:1", "1:2", "2:1"])],
  (p) => {
    const grid = el("div", { class: "pt-split" });
    grid.style.setProperty(
      "--split",
      p.ratio
        .split(":")
        .map((x) => x + "fr")
        .join(" "),
    );
    return grid;
  },
  { children: true },
);
register(
  "StatusBadge",
  "Feedback",
  "●",
  "상태 배지",
  [
    f("text", "운영 중"),
    f("tone", "Success", "select", ["Success", "Accent", "Neutral", "Warning"]),
  ],
  (p) => el("span", { class: "pt-badge tone-" + p.tone }, el("i"), p.text),
  { bindings: ["text"] },
);
register(
  "ProgressBar",
  "Feedback",
  "━",
  "프로그레스 바",
  [f("label", "작업 진행률"), numberField("value", 72, 0, 100)],
  (p) =>
    el(
      "div",
      { class: "pt-progress" },
      el("span", {}, p.label, el("b", {}, p.value + "%")),
      el("progress", { max: 100, value: p.value, "aria-label": p.label }),
    ),
  { bindings: ["value", "label"] },
);
register(
  "ProgressRing",
  "Feedback",
  "◴",
  "원형 진행률",
  [f("label", "달성률"), numberField("value", 72, 0, 100)],
  (p) => {
    const ring = el(
      "div",
      {
        class: "pt-ring",
        role: "meter",
        "aria-valuenow": p.value,
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-label": p.label,
      },
      el("b", {}, p.value + "%"),
    );
    ring.style.setProperty("--progress", p.value + "%");
    return ring;
  },
  { bindings: ["value"] },
);
register(
  "Skeleton",
  "Feedback",
  "☰",
  "스켈레톤 로딩",
  [numberField("lines", 3, 1, 8)],
  (p) =>
    el(
      "div",
      { class: "pt-skeleton", role: "status", "aria-label": t("불러오는 중") },
      Array.from({ length: p.lines }, () => el("i")),
    ),
);
register(
  "Spinner",
  "Feedback",
  "◌",
  "로딩 스피너",
  [f("label", "불러오는 중")],
  (p) => el("div", { class: "pt-spinner", role: "status" }, el("i"), p.label),
);
register(
  "Banner",
  "Feedback",
  "ⓘ",
  "안내 배너",
  [f("title", "업데이트 안내"), f("message", "새 버전을 사용할 수 있습니다.")],
  (p) =>
    el(
      "aside",
      { class: "pt-banner" },
      el("b", {}, "i"),
      el("div", {}, el("strong", {}, p.title), el("p", {}, p.message)),
    ),
  { bindings: ["title", "message"] },
);
register(
  "EmptyState",
  "Feedback",
  "□",
  "빈 상태",
  [
    f("title", "아직 항목이 없어요"),
    f("message", "첫 번째 항목을 추가하세요."),
  ],
  (p) =>
    el(
      "div",
      { class: "pt-empty" },
      el("i", {}, "▱"),
      el("strong", {}, p.title),
      el("small", {}, p.message),
    ),
  { bindings: ["title", "message"] },
);
register(
  "Tooltip",
  "Overlay",
  "?",
  "툴팁 도움말",
  [f("label", "도움말"), f("message", "여기에 안내 문구를 입력하세요.")],
  (p) => {
    const id = uid();
    return el(
      "span",
      { class: "pt-tooltip" },
      chip(p.label, { "aria-describedby": id }),
      el("span", { id, role: "tooltip" }, p.message),
    );
  },
);
register(
  "Popover",
  "Overlay",
  "◩",
  "팝오버",
  [f("label", "더 보기"), f("message", "추가 정보를 확인하세요.")],
  (p) =>
    el(
      "details",
      { class: "pt-menu" },
      el("summary", {}, p.label),
      el("div", {}, p.message),
    ),
);
register(
  "ToastNotice",
  "Overlay",
  "◱",
  "토스트 알림",
  [f("label", "알림 보기"), f("message", "변경 내용을 저장했습니다.")],
  (p, c) =>
    chip(p.label, {
      onclick: () => {
        if (!c.editing) toast(p.message);
      },
    }),
  { events: ["onClick"] },
);
for (const [type, description] of [
  ["ModalDialog", "모달 대화상자"],
  ["BottomSheet", "바텀 시트"],
  ["SideDrawer", "사이드 드로어"],
]) {
  register(
    type,
    "Overlay",
    "◩",
    description,
    [
      f("label", description + " 열기"),
      f("title", "상세 정보"),
      f("message", "항목의 세부 정보를 확인하세요."),
    ],
    (p, c) =>
      chip(p.label, {
        onclick: () => {
          if (c.editing) return;
          const d = modal(p.title, el("p", {}, p.message));
          d.classList.add("pt-" + type);
        },
      }),
    { events: ["onClick"] },
  );
}
register(
  "AvatarGroup",
  "Data Display",
  "◍",
  "아바타 그룹",
  [listField("names", ["지우", "준호", "서연", "민재"])],
  (p) =>
    el(
      "div",
      { class: "pt-avatars" },
      p.names.map((x, i) =>
        el(
          "span",
          { class: "swatch-" + (i % 4), title: x, "aria-label": x },
          Array.from(x)[0] || "·",
        ),
      ),
    ),
  { bindings: ["names"] },
);
register(
  "KeyValueList",
  "Data Display",
  "☷",
  "키값 리스트",
  [
    f(
      "items",
      [
        { label: "담당자", value: "디자인 팀" },
        { label: "상태", value: "검토 중" },
      ],
      "json",
      [],
      { items: "object" },
    ),
  ],
  (p) =>
    el(
      "dl",
      { class: "pt-kv" },
      p.items.flatMap((x) => [
        el("dt", {}, String(x.label ?? "")),
        el("dd", {}, String(x.value ?? "")),
      ]),
    ),
  { bindings: ["items"] },
);
register(
  "Timeline",
  "Data Display",
  "↧",
  "활동 타임라인",
  [listField("items", ["초안 생성", "디자인 검토", "발행 준비"])],
  (p) =>
    el(
      "ol",
      { class: "pt-timeline" },
      p.items.map((x) => el("li", {}, x)),
    ),
  { bindings: ["items"] },
);
register(
  "KanbanBoard",
  "Data Display",
  "▥",
  "칸반 보드",
  [
    f(
      "items",
      [
        { stage: "예정", title: "요구사항 정리" },
        { stage: "진행 중", title: "화면 설계" },
        { stage: "완료", title: "초안 작성" },
      ],
      "json",
      [],
      { items: "object" },
    ),
  ],
  (p) =>
    el(
      "div",
      { class: "pt-board" },
      [...new Set(p.items.map((x) => x.stage))].map((stage) =>
        el(
          "section",
          {},
          el("b", {}, String(stage ?? "")),
          p.items
            .filter((x) => x.stage === stage)
            .map((x) => el("p", {}, String(x.title ?? ""))),
        ),
      ),
    ),
  { bindings: ["items"] },
);
register(
  "BarChart",
  "Data Display",
  "▥",
  "막대그래프",
  [
    f("label", "주간 활동"),
    f(
      "series",
      [
        { label: "월", value: 35 },
        { label: "화", value: 62 },
        { label: "수", value: 48 },
        { label: "목", value: 85 },
        { label: "금", value: 74 },
      ],
      "json",
      [],
      { items: "object" },
    ),
  ],
  (p) => {
    const max = Math.max(1, ...p.series.map((x) => Number(x.value) || 0));
    return el(
      "figure",
      { class: "pt-chart" },
      el("figcaption", {}, p.label),
      el(
        "div",
        {},
        p.series.map((x) => {
          const bar = el("i");
          bar.style.height =
            (Math.max(0, Number(x.value) || 0) / max) * 100 + "%";
          return el(
            "div",
            { title: String(x.label) + " · " + x.value },
            el("span", {}, bar),
            el("small", {}, String(x.label ?? "")),
          );
        }),
      ),
    );
  },
  { bindings: ["series"] },
);
register(
  "ColorSwatches",
  "Form",
  "◉",
  "색상 팔레트",
  [
    listField("options", [
      "#275aff",
      "#8565db",
      "#32ad97",
      "#efaa5c",
      "#ec7696",
    ]),
    f("value", "#275aff"),
  ],
  (p, c) =>
    el(
      "div",
      { class: "pt-swatches" },
      p.options
        .filter((x) => /^#[\da-f]{6}$/i.test(x))
        .map((x) => {
          const b = chip(x === p.value ? "✓" : "", {
            "aria-label": x,
            "aria-pressed": x === p.value,
            onclick: () => c.change(x),
          });
          b.style.backgroundColor = x;
          return b;
        }),
    ),
  choiceBindings,
);

register(
  "StarRating",
  "Form",
  "☆",
  "별점 평가",
  [numberField("value", 4, 0, 5)],
  (p, c) =>
    el(
      "div",
      { class: "pt-rating", role: "group", "aria-label": t("별점") },
      [1, 2, 3, 4, 5].map((n) =>
        chip(n <= p.value ? "★" : "☆", {
          "aria-label": phrase(n + "점", n + " stars"),
          "aria-pressed": n === p.value,
          onclick: () => c.change(n),
        }),
      ),
    ),
  editValue,
);
register(
  "AutoComplete",
  "Form",
  "⌕",
  "자동 완성 검색",
  [
    listField("options", ["디자인", "개발", "기획", "운영"]),
    f("value", ""),
    f("placeholder", "분류 검색"),
  ],
  (p, c) => {
    const id = "options-" + c.node.id;
    return el(
      "div",
      {},
      el("input", {
        list: id,
        placeholder: p.placeholder,
        "aria-label": p.placeholder,
        value: p.value,
        onchange: (e) => c.change(e.target.value),
      }),
      el(
        "datalist",
        { id },
        p.options.map((x) => el("option", { value: x })),
      ),
    );
  },
  choiceBindings,
);
register(
  "TokenInput",
  "Form",
  "✦",
  "토큰 입력 태그",
  [listField("value", ["디자인", "제품"]), f("placeholder", "태그 추가")],
  (p, c) =>
    el(
      "div",
      { class: "pt-tokens" },
      p.value.map((x) =>
        chip(x + " ×", {
          "aria-label": phrase(x + " 삭제", "Remove " + x),
          onclick: () => c.change(p.value.filter((v) => v !== x)),
        }),
      ),
      el("input", {
        placeholder: p.placeholder,
        "aria-label": p.placeholder,
        "data-focus": c.node.id,
        onkeydown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            const x = e.target.value.trim();
            if (x && !p.value.includes(x)) c.change([...p.value, x]);
          }
        },
      }),
    ),
  editValue,
);
register(
  "Checklist",
  "Form",
  "☑",
  "체크리스트",
  [
    listField("options", ["컴포넌트 배치", "속성 설정", "페이지 발행"]),
    listField("value", ["컴포넌트 배치"]),
  ],
  (p, c) =>
    el(
      "div",
      { class: "pt-checklist" },
      p.options.map((x) =>
        el(
          "label",
          {},
          el("input", {
            type: "checkbox",
            checked: p.value.includes(x),
            onchange: (e) =>
              c.change(
                e.target.checked
                  ? [...p.value, x]
                  : p.value.filter((v) => v !== x),
              ),
          }),
          x,
        ),
      ),
    ),
  choiceBindings,
);
register(
  "PinInput",
  "Form",
  "⁙",
  "인증 코드 PIN 입력",
  [f("value", ""), numberField("length", 4, 3, 8)],
  (p, c) =>
    el("input", {
      class: "pt-pin",
      inputmode: "numeric",
      maxlength: p.length,
      value: p.value,
      "aria-label": t("인증 코드"),
      "data-focus": c.node.id,
      placeholder: "·".repeat(p.length),
      oninput: (e) =>
        c.change(e.target.value.replace(/\D/g, "").slice(0, p.length)),
    }),
  editValue,
);
register(
  "FileDrop",
  "Form",
  "⇧",
  "파일 드롭존",
  [f("label", "파일을 선택하거나 놓으세요"), f("value", "")],
  (p, c) => {
    const pick = (file) => {
      if (file && !c.editing) c.change(file.name);
    };
    return el(
      "label",
      {
        class: "pt-file",
        ondragover: (e) => {
          if (!c.editing) e.preventDefault();
        },
        ondrop: (e) => {
          if (!c.editing) {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }
        },
      },
      el("b", {}, "↑"),
      el("strong", {}, p.value || p.label),
      el("input", {
        type: "file",
        "aria-label": p.label,
        onchange: (e) => pick(e.target.files[0]),
      }),
    );
  },
  editValue,
);
register(
  "Calendar",
  "Data Display",
  "▦",
  "월간 캘린더",
  [f("value", "2026-06-12")],
  (p, c) => {
    let date = new Date(p.value + "T12:00:00Z");
    if (!Number.isFinite(+date)) date = new Date();
    const y = date.getUTCFullYear(),
      m = date.getUTCMonth();
    const iso = (d) => d.toISOString().slice(0, 10);
    const day = (n) => new Date(Date.UTC(y, m, n, 12));
    const month = (n) => c.change(iso(new Date(Date.UTC(y, m + n, 1, 12))));
    return el(
      "div",
      { class: "pt-calendar" },
      el(
        "header",
        {},
        chip("‹", { "aria-label": t("이전 달"), onclick: () => month(-1) }),
        el(
          "b",
          {},
          new Intl.DateTimeFormat(getLanguage(), {
            year: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(date),
        ),
        chip("›", { "aria-label": t("다음 달"), onclick: () => month(1) }),
      ),
      el(
        "div",
        {},
        ...(getLanguage() === "ko"
          ? "일월화수목금토".split("")
          : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
        ).map((x) => el("small", {}, x)),
        ...Array.from({ length: day(1).getUTCDay() }, () => el("i")),
        ...Array.from(
          { length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() },
          (_, i) =>
            chip(String(i + 1), {
              "aria-pressed": iso(day(i + 1)) === p.value,
              onclick: () => c.change(iso(day(i + 1))),
            }),
        ),
      ),
    );
  },
  editValue,
);
register(
  "Carousel",
  "Data Display",
  "▣",
  "캐러셀 카드",
  [
    listField("options", ["프로젝트 개요", "작업 현황", "다음 일정"]),
    f("value", "프로젝트 개요"),
  ],
  (p, c) => {
    const i = Math.max(0, p.options.indexOf(p.value));
    const step = (dir) =>
      c.change(p.options[(i + dir + p.options.length) % p.options.length]);
    return el(
      "div",
      { class: "pt-carousel" },
      el("strong", {}, p.options[i] || t("항목 없음")),
      el(
        "div",
        {},
        chip("‹", {
          disabled: !p.options.length,
          "aria-label": t("이전 카드"),
          onclick: () => step(-1),
        }),
        el(
          "small",
          {},
          (p.options.length ? i + 1 : 0) + " / " + p.options.length,
        ),
        chip("›", {
          disabled: !p.options.length,
          "aria-label": t("다음 카드"),
          onclick: () => step(1),
        }),
      ),
    );
  },
  choiceBindings,
);
register(
  "Snackbar",
  "Overlay",
  "▭",
  "스낵바 실행 취소 알림",
  [
    f("label", "알림 열기"),
    f("message", "항목을 이동했습니다."),
    f("action", "실행 취소"),
  ],
  (p, c) =>
    chip(p.label, {
      onclick: () => {
        if (c.editing) return;
        const snack = el(
          "div",
          { class: "toast pt-snack", role: "status" },
          p.message,
          chip(p.action, {
            onclick: () => {
              snack.remove();
              c.fire("onClick", p.action);
            },
          }),
        );
        document.body.append(snack);
        setTimeout(() => snack.remove(), 7000);
      },
    }),
  { events: ["onClick"], manualClick: true },
);
choiceButtons(
  "BottomNavigation",
  "Navigation",
  "하단 내비게이션",
  listField("options", ["홈", "검색", "보관함"]),
);
register(
  "NotificationFeed",
  "Data Display",
  "☷",
  "알림 피드",
  [
    f(
      "items",
      [
        { title: "새 댓글이 있습니다", time: "방금" },
        { title: "페이지가 발행되었습니다", time: "10분 전" },
      ],
      "json",
      [],
      { items: "object" },
    ),
  ],
  (p) =>
    el(
      "ul",
      { class: "pt-feed" },
      p.items.map((x) =>
        el(
          "li",
          {},
          el("i"),
          el("strong", {}, String(x.title ?? "")),
          el("small", {}, String(x.time ?? "")),
        ),
      ),
    ),
  { bindings: ["items"] },
);
