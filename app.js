import {
  t,
  phrase,
  setLanguage,
  getLanguage,
  el,
  button,
  field,
  select,
  modal,
  toast,
  copy,
  uid,
} from "./ui.js";
import { registry, node } from "./registry.js";
import { blank, validate, serialize, deserialize } from "./engine.js";
import { PageRepository } from "./repository.js";
import { renderPage } from "./runtime.js";
import { builder } from "./builder.js";
import { themes, applyTheme } from "./theme.js";
const repo = new PageRepository(localStorage),
  root = document.querySelector("#app");
const nav = [
  ["dashboard", "▦", "Dashboard"],
  ["pages", "▤", "Page Management"],
  ["builder", "⊞", "Page Builder"],
  ["gallery", "◈", "Component Gallery"],
  ["sources", "▱", "Data Sources"],
  ["settings", "⚙", "Settings"],
];
let dirty = false,
  lastHash = "",
  reverting = false,
  activeId,
  pendingType,
  appearance = repo.read().appearance;
if (!appearance.atlasPalette) {
 appearance = {...appearance, language: appearance.language || "ko", theme: "Atlas Blue", atlasPalette: true};
 repo.settings(appearance);
}
setLanguage(appearance.language);
const go = (path) => {
  location.hash = "/" + path;
};
function theme(key, value) {
  appearance = { ...appearance, [key]: value };
  repo.settings(appearance);
  applyTheme(appearance);
  if (key === "language") {
    setLanguage(value);
    render();
  }
}
applyTheme(appearance);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () =>
  applyTheme(appearance),
);
function guard() {
  return !dirty || confirm(t("저장하지 않은 변경 내용을 버리고 이동할까요?"));
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
function pageForm(record, starter) {
  const draft = record ? copy(record.draft) : starter ?? blank(),
    p = draft.page;
  const form = el("form", { class: "form" }),
    controls = {};
  for (const [k, name] of Object.entries({
    name: t("페이지 이름"),
    key: t("Page Key"),
    route: t("실행 경로"),
    category: t("카테고리"),
    description: t("설명"),
  })) {
    controls[k] = el("input", {
      value: p[k],
      required: ["name", "key", "route"].includes(k) ? "" : undefined,
    });
    form.append(field(name, controls[k]));
  }
  form.append(
    field(
      t("페이지 너비"),
      select(
        ["full", "narrow"],
        draft.layout.width,
        (v) => (draft.layout.width = v),
        t("페이지 너비"),
      ),
    ),
  );
  const visible = el("input", { type: "checkbox", checked: p.sidebar });
  form.append(
    field(t("발행 메뉴에 표시"), visible),
    el("button", { class: "primary" }, record ? t("저장") : t("페이지 만들기")),
  );
  const d = modal(record ? t("페이지 정보 편집") : t("새 페이지"), form);
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      for (const [k, input] of Object.entries(controls))
        p[k] = input.value.trim();
      p.sidebar = visible.checked;
      repo.save(draft, { create: !record });
      d.close();
      if (record) render();
      else go("builder/" + p.id);
    } catch (err) {
      toast(err.message);
    }
  };
}
function newCopy(source) {
  const d = copy(source),
    identity = blank(d.page.name + phrase(" 사본", " copy")).page;
  Object.assign(d.page, {
    id: identity.id,
    key: identity.key,
    route: identity.route,
    name: identity.name,
  });
  repo.save(d, { create: true });
  return d;
}
function exportDoc(d) {
  const url = URL.createObjectURL(
    new Blob([serialize(d)], { type: "application/json" }),
  );
  const a = el("a", { href: url, download: d.page.key + ".json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importDoc() {
  const f = el("input", {
    type: "file",
    accept: ".json,application/json",
    onchange: async () => {
      try {
        if (f.files[0].size > 4000000) throw Error(t("파일 크기 초과"));
        const d = newCopy(deserialize(await f.files[0].text()));
        go("builder/" + d.page.id);
      } catch (e) {
        toast(e.message);
      }
    },
  });
  f.click();
}
const iconPaths = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  pages: "M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6",
  builder: "M3 4h18v16H3z M9 4v16 M9 10h12",
  gallery: "M12 2 22 8l-10 6L2 8z M3 12l9 5 9-5 M3 16l9 5 9-5",
  sources:
    "M3 6c0-5 18-5 18 0s-18 5-18 0z M3 6v12c0 5 18 5 18 0V6 M3 12c0 5 18 5 18 0",
  settings: "M4 6h9m4 0h3 M4 12h2m4 0h10 M4 18h9m4 0h3 M13 3v6 M7 9v6 M14 15v6",
};
function navIcon(id) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", iconPaths[id]);
  svg.append(path);
  return svg;
}
function menus() {
  const hash = location.hash.split("/")[1] || "dashboard";
  const list = el(
    "nav",
    {},
    nav.map(([id, icon, name]) =>
      button(
        [navIcon(id), t(name)],
        () => go(id === "builder" && activeId ? "builder/" + activeId : id),
        hash === id ? "nav active" : "nav",
      ),
    ),
  );
  const published = repo.list().filter((p) => p.published?.page.sidebar);
  return el(
    "aside",
    { class: "sidebar" },
    el("div", { class: "brand" }, "CHZ-Components"),
    el("small", { class: "nav-label" }, t("WORKSPACE")),
    list,
    el("small", { class: "nav-label" }, t("PUBLISHED")),
    published.map((p) =>
      button(
        [el("i", {}, "◧"), p.published.page.name],
        () => go("run" + p.published.page.route),
        "nav",
      ),
    ),
    el(
      "div",
      { class: "profile" },

      el(
        "div",
        {},
        el("strong", {}, t("로컬 워크스페이스")),
        el("small", {}, t("Personal workspace")),
      ),
    ),
  );
}
function actions(r) {
  const d = modal(r.draft.page.name);
  const act = (label, fn) =>
    button(label, () => {
      d.close();
      try {
        fn();
      } catch (e) {
        toast(e.message);
      }
    });
  d.append(
    el(
      "div",
      { class: "action-grid" },
      act(t("정보 편집"), () => pageForm(r)),
      act(t("미리보기"), () => modal(r.draft.page.name, renderPage(r.draft))),
      act(t("복제"), () => {
        newCopy(r.draft);
        render();
      }),
      act(t("JSON 내보내기"), () => exportDoc(r.draft)),
      act(t("발행"), () => {
        repo.save(r.draft, { publish: true });
        render();
      }),
      r.published
        ? act(t("발행본 실행"), () => go("run" + r.published.page.route))
        : null,
      act(t("삭제"), () => {
        if (
          confirm(
            phrase(
              "‘" + r.draft.page.name + "’ 페이지와 발행본을 삭제할까요?",
              "Delete " + r.draft.page.name + " and its published version?",
            ),
          )
        ) {
          repo.delete(r.id);
          render();
        }
      }),
    ),
  );
}
function pageTable(records) {
  return el(
    "div",
    { class: "table-wrap" },
    el(
      "table",
      {},
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          [t("페이지 이름"), t("상태"), t("수정일"), ""].map((x) =>
            el("th", {}, x),
          ),
        ),
      ),
      el(
        "tbody",
        {},
        records.map((r) =>
          el(
            "tr",
            {},
            el(
              "td",
              {},
              button(
                [
                  el("span", { class: "file-icon" }, "▤"),
                  el(
                    "span",
                    {},
                    el("strong", {}, r.draft.page.name),
                    el("small", {}, r.draft.page.route),
                  ),
                ],
                () => go("builder/" + r.id),
                "file-link",
              ),
            ),
            el(
              "td",
              {},
              el(
                "span",
                { class: r.published ? "status live" : "status" },
                r.published ? t("발행됨") : t("초안"),
              ),
            ),
            el(
              "td",
              {},
              new Date(r.updatedAt).toLocaleDateString(getLanguage()),
            ),
            el(
              "td",
              {},
              button(
                "···",
                () => actions(r),
                "icon",
                phrase(
                  r.draft.page.name + " 관리",
                  "Manage " + r.draft.page.name,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
    records.length
      ? null
      : el("p", { class: "empty" }, t("표시할 페이지가 없습니다.")),
  );
}

const categories = [...new Set([...registry.values()].map((r) => r.category))];
const categoryLabel = {
  Layout: "레이아웃",
  Basic: "기본 요소",
  Form: "입력",
  Navigation: "탐색",
  Feedback: "피드백",
  Overlay: "오버레이",
  "Data Display": "데이터 표시",
};
function specimen(type) {
  const d = blank(),
    n = node(type);
  if (
    [
      "Container",
      "Row",
      "Column",
      "Grid",
      "BentoGrid",
      "SplitView",
      "Card",
    ].includes(type)
  ) {
    n.children = [t("디자인"), t("개발"), t("운영")].map((text) =>
      node("StatusBadge", { text, tone: "Accent" }),
    );
  }
  if (type === "DataTable") {
    n.props.rows =
      getLanguage() === "en"
        ? [
            { Name: "Seoyeon Kim", Status: "Done" },
            { Name: "Jiwoo Lee", Status: "In progress" },
          ]
        : [
            { 이름: "김서연", 상태: t("완료") },
            { 이름: "이지우", 상태: t("진행 중") },
          ];
  }
  d.children = [n];
  return renderPage(d);
}
function showPattern(type) {
  const r = registry.get(type),
    d = modal(r.name, specimen(type));
  d.classList.add("pattern-dialog");
  const records = repo.list(),
    picker = el(
      "select",
      { "aria-label": t("추가할 페이지") },
      records.map((row) =>
        el("option", { value: row.id }, row.draft.page.name),
      ),
    );
  if (activeId && repo.get(activeId)) picker.value = activeId;
  d.append(
    el(
      "footer",
      {},
      el("small", {}, t(categoryLabel[r.category] || r.category)),
      picker,
      button(
        records.length ? t("빌더에 추가") : t("새 페이지에 추가"),
        () => {
          if (records.length) {
            pendingType = type;
            d.close();
            go("builder/" + picker.value);
          } else {
            d.close();
            const doc = blank();
            repo.save(doc, { create: true });
            pendingType = type;
            go("builder/" + doc.page.id);
          }
        },
        "primary",
      ),
    ),
  );
}
function patternTile(type) {
  const r = registry.get(type),
    demo = el(
      "div",
      {
        class: "tile-demo theme-" + r.category.split(" ")[0],
        inert: "",
        "aria-hidden": "true",
      },
      specimen(type),
    );
  return el(
    "div",
    { class: "pattern-tile" },
    demo,
    el(
      "div",
      { class: "tile-caption" },
      el("strong", {}, getLanguage() === "ko" ? r.description : r.name),
      el(
        "small",
        {},
        getLanguage() === "ko" ? r.name : t(categoryLabel[r.category]),
      ),
    ),
    button(
      "",
      () => showPattern(type),
      "tile-hit",
      phrase(r.name + " 미리보기", "Preview " + r.name),
    ),
  );
}
function heading(title, action) {
  return el("div", { class: "section-head" }, el("h2", {}, title), action);
}
const layoutPatterns = [
 ["hero","히어로","Hero section"],["bento","벤토 그리드","Bento grid"],["split","스플릿","Split screen"],
 ["cards","카드 그리드","Card grid"],["sidebar","사이드바","Sidebar layout"],["magazine","매거진","Magazine"],
 ["metrics","대시보드","Dashboard"],["zigzag","Z 패턴","Z-pattern"],["bleed","풀블리드","Full bleed"]
];
function layoutThumbnail(id){
 const box=(cls,...children)=>el("div",{class:"wire-"+cls},children);
 const line=()=>box("line"),title=()=>box("title"),block=()=>box("block"),blue=()=>box("blue"),pill=()=>box("pill");
 const copy=()=>box("copy",title(),line(),line());
 const mini=()=>box("mini",block(),line(),line());
 const shapes={
 hero:()=>[box("intro",title(),line(),pill()),box("orb")],
 bento:()=>[blue(),block(),block(),block(),block()],
 split:()=>[box("visual",box("disc")),box("copy",title(),line(),line(),pill())],
 cards:()=>Array.from({length:6},mini),
 sidebar:()=>[box("rail",line(),pill(),line(),line()),box("copy",title(),line(),block())],
 magazine:()=>[title(),line(),box("story",blue(),copy(),copy())],
 metrics:()=>[box("stats",box("stat",line(),title()),box("stat",line(),title())),box("bars",...Array.from({length:7},block))],
 zigzag:()=>[box("row",pill(),line()),box("center",title(),line()),box("row",line(),pill())],
 bleed:()=>[box("moon"),box("hill"),box("caption",title(),line())]
 };
 return el("div",{class:"wire-stage","aria-hidden":"true"},el("div",{class:"wire wire-"+id},shapes[id]()));
}
function templateDraft([id,ko,en]){
 const name=phrase(ko,en),d=blank(name);
 const group=(type,props,...children)=>({...node(type,props),children});
 const head=(text,level="h2")=>node("Heading",{text,level});
 const text=v=>node("Text",{text:v});
 const card=(ko,en)=>group("Card",{title:phrase(ko,en)},text(phrase("내용을 입력하세요.","Add your content.")));
 const intro=()=>group("Column",{},head(name,"h1"),text(phrase("페이지 소개를 입력하세요.","Introduce your page.")));
 const highlight=()=>group("Card",{title:phrase("하이라이트","Highlights")},node("ProgressBar"));
 const summary=()=>node("Statistic",{label:phrase("전체 항목","Total items"),value:"128"});
 const split=(a,b,ratio="1:1")=>group("SplitView",{ratio},a,b);
 const templates={
 hero:()=>[intro(),node("Divider"),highlight()],
 bento:()=>[head(name),group("BentoGrid",{columns:3},highlight(),summary(),node("BarChart"),card("최근 활동","Recent activity"))],
 split:()=>[split(intro(),highlight())],
 cards:()=>[head(name),group("Grid",{columns:3},...["A","B","C","D","E","F"].map(v=>card("카드 "+v,"Card "+v)))],
 sidebar:()=>[split(group("Column",{},head(phrase("메뉴","Menu")),node("RadioGroup")),group("Column",{},intro(),highlight()),"1:2")],
 magazine:()=>[head(name,"h1"),node("Divider"),split(highlight(),group("Column",{},card("추천 기사","Featured story"),card("최근 소식","Latest news")),"2:1")],
 metrics:()=>[head(name),group("Grid",{columns:2},summary(),node("Statistic",{label:phrase("완료율","Completion"),value:"86%"})),node("BarChart")],
 zigzag:()=>[split(intro(),highlight()),node("Divider"),split(card("프로젝트","Project"),card("다음 단계","Next steps"))],
 bleed:()=>{const band=intro();band.style={background:"#275FDA",color:"#FFFFFF",padding:48};return [band,card("개요","Overview")]}
 };
 d.children=templates[id]();return d;
}
function dashboard(){
 const records=repo.list();
 return el("div",{class:"dashboard"},
 el("header",{class:"home-head"},el("div",{},el("h1",{},phrase("레이아웃 라이브러리","Layout library")),el("p",{},phrase("레이아웃을 선택해 새 페이지를 시작하세요.","Choose a layout to start a new page."))),
 button(phrase("＋ 빈 페이지","＋ Blank page"),()=>pageForm(),"primary")),
 el("div",{class:"layout-grid"},layoutPatterns.map(pattern=>{
 const [id,ko,en]=pattern;
 return button([layoutThumbnail(id),el("span",{class:"layout-caption"},el("strong",{},phrase(ko,en)),el("small",{},phrase(en,ko)))],()=>pageForm(undefined,templateDraft(pattern)),"layout-card");
 })),
 heading(t("최근 페이지"),button(t("전체 보기"),()=>go("pages"),"text-btn")),
 pageTable([...records].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5)),
 heading(t("컴포넌트 라이브러리"),button(t("라이브러리 열기"),()=>go("gallery"),"text-btn")),
 el("div",{class:"featured-grid"},["SegmentedControl","BarChart","ProgressRing","ToggleSwitch"].map(patternTile)));
}
function management() {
  const list = el("div");
  const paint = (q) => {
    list.replaceChildren(
      pageTable(
        repo
          .list()
          .filter((r) =>
            (
              r.draft.page.name +
              " " +
              r.draft.page.key +
              " " +
              r.draft.page.category
            )
              .toLowerCase()
              .includes(q.toLowerCase()),
          ),
      ),
    );
  };
  paint("");
  return el(
    "div",
    {},
    heading(
      t("페이지 관리"),
      el(
        "div",
        { class: "tools" },
        button(t("JSON 가져오기"), importDoc),
        button(
          phrase("＋ 새 페이지", "＋ New page"),
          () => pageForm(),
          "primary",
        ),
      ),
    ),
    el("input", {
      class: "search",
      placeholder: t("이름, 키, 카테고리 검색"),
      "aria-label": t("페이지 검색"),
      oninput: (e) => paint(e.target.value),
    }),
    list,
  );
}
function gallery(initial) {
  let cat = categories.includes(initial) ? initial : t("전체"),
    query = "";
  const grid = el("div", { class: "pattern-grid" }),
    filters = el("div", { class: "library-filters" });
  function paint() {
    const featured = [
      "ToggleSwitch",
      "SegmentedControl",
      "BarChart",
      "Calendar",
      "ProgressRing",
      "TabBar",
      "StatusBadge",
      "RangeSlider",
      "BentoGrid",
      "KanbanBoard",
      "AvatarGroup",
      "FilterChips",
    ];
    const ordered = [
      ...featured,
      ...[...registry.keys()].filter((k) => !featured.includes(k)),
    ];
    const matches = ordered
      .map((k) => registry.get(k))
      .filter(
        (r) =>
          (cat === t("전체") || cat === r.category) &&
          (r.name + r.type + r.description)
            .toLowerCase()
            .includes(query.toLowerCase()),
      );
    grid.replaceChildren(...matches.map((r) => patternTile(r.type)));
    if (!matches.length)
      grid.append(el("p", { class: "empty" }, t("검색 결과가 없습니다.")));
    filters.replaceChildren(
      ...[t("전체"), ...categories].map((c) => {
        const b = button(t(categoryLabel[c] || c), () => {
          cat = c;
          paint();
        });
        b.setAttribute("aria-pressed", String(c === cat));
        return b;
      }),
    );
  }
  paint();
  return el(
    "section",
    { class: "library" },
    el(
      "div",
      { class: "library-head" },
      el(
        "div",
        {},
        el("h1", {}, t("컴포넌트 라이브러리")),
        el(
          "p",
          {},
          phrase(
            registry.size +
              "개 컴포넌트 · " +
              categories.length +
              "개 카테고리",
            registry.size +
              " components · " +
              categories.length +
              " categories",
          ),
        ),
      ),
      el("input", {
        type: "search",
        placeholder: t("이름 또는 패턴 검색"),
        "aria-label": t("컴포넌트 검색"),
        oninput: (e) => {
          query = e.target.value;
          paint();
        },
      }),
    ),
    filters,
    grid,
  );
}
function sourceScreen() {
  const area = el(
    "textarea",
    { rows: 20, "aria-label": "Mock JSON" },
    JSON.stringify(repo.read().sources, null, 2),
  );
  return el(
    "div",
    {},
    heading(t("Mock 데이터 소스")),
    el(
      "div",
      { class: "source-list" },
      Object.entries(repo.read().sources).map(([key, rows]) =>
        el(
          "div",
          {},
          el("b", {}, key),
          el(
            "small",
            {},
            phrase(rows.length + "개 항목", rows.length + " items"),
          ),
        ),
      ),
    ),
    el(
      "p",
      {},
      t(
        "이름별 배열을 JSON으로 관리합니다. 빌더의 Data 탭에서 페이지에 가져올 수 있습니다.",
      ),
    ),
    area,
    button(
      t("저장"),
      () => {
        try {
          const d = blank();
          d.sources = JSON.parse(area.value);
          validate(d);
          repo.sources(d.sources);
          render();
          toast(t("Mock 데이터를 저장했습니다."));
        } catch (e) {
          toast(e.message);
        }
      },
      "primary",
    ),
  );
}
function settings() {
  return el(
    "div",
    {},
    heading(t("워크스페이스 설정")),
    el(
      "div",
      { class: "settings-card" },
      el(
        "div",
        { class: "appearance-sample", "aria-hidden": "true" },
        el("i"),
        el("section", {}, el("b"), el("div", {}, el("i"), el("i"), el("i"))),
      ),
      field(
        t("표시 언어"),
        el(
          "select",
          {
            "aria-label": t("표시 언어"),
            onchange: (e) => theme("language", e.target.value),
          },
          ["ko", "en"].map((code) =>
            el(
              "option",
              {
                value: code,
                selected: appearance.language === code ? "" : null,
              },
              code === "ko" ? "한국어" : "English",
            ),
          ),
        ),
      ),
      field(
        t("색상 테마"),
        select(
          Object.keys(themes),
          appearance.theme,
          (v) => theme("theme", v),
          t("색상 테마"),
        ),
      ),
      field(
        t("화면 모드"),
        select(
          ["Light", "Dark", "System"],
          appearance.mode,
          (v) => theme("mode", v),
          t("화면 모드"),
        ),
      ),
    ),
  );
}
function render() {
  const [, section = "dashboard", ...parts] = (
    location.hash.slice(1) || "/dashboard"
  ).split("/");
  let view;
  dirty = false;
  const sidebar = menus(),
    published =
      section === "run" ? repo.findRoute("/" + parts.join("/")) : null;
  if (section === "dashboard") view = dashboard();
  else if (section === "pages") view = management();
  else if (section === "gallery")
    view = gallery(decodeURIComponent(parts[0] || ""));
  else if (section === "sources") view = sourceScreen();
  else if (section === "settings") view = settings();
  else if (section === "run")
    view = published
      ? renderPage(published.published)
      : el("p", {}, t("발행된 페이지를 찾을 수 없습니다."));
  else if (section === "builder") {
    const r = parts[0]
      ? repo.get(parts[0])
      : repo.get(activeId) || repo.list()[0];
    if (r) {
      activeId = r.id;
      view = builder(r, {
        save: (d, publish) => {
          repo.save(d, { publish });
          root.querySelector(".sidebar").replaceWith(menus());
        },
        insertType: pendingType,
        appearance,
        setTheme: (v) => theme("theme", v),
        sources: () => repo.read().sources,
        onDirty: (v) => (dirty = v),
      });
      pendingType = undefined;
    } else
      view = el(
        "div",
        {},
        heading(t("페이지 빌더")),
        button(t("새 페이지"), () => pageForm(), "primary"),
      );
  } else view = el("p", {}, t("경로를 찾을 수 없습니다."));
  const label =
    nav.find((n) => n[0] === section)?.[2] ||
    published?.published.page.name ||
    "Page";
  root.replaceChildren(
    sidebar,
    el(
      "main",
      {},
      el(
        "header",
        { class: "topbar" },
        el(
          "div",
          {},
          el("span", {}, t("Workspace")),
          el("i", {}, "/"),
          el("strong", {}, published ? label : t(label)),
        ),
        el(
          "div",
          {},
          button(
            "◐",
            () => {
              const dark = document.documentElement.dataset.dark === "true";
              theme("mode", dark ? "Light" : "Dark");
            },
            "icon",
            t("밝기 모드 전환"),
          ),

        ),
      ),
      el(
        "article",
        { class: section === "builder" ? "builder-body" : "screen-" + section },
        view,
      ),
    ),
  );
  lastHash = location.hash;
}
window.addEventListener("hashchange", () => {
  if (reverting) {
    reverting = false;
    return;
  }
  if (!guard()) {
    reverting = true;
    location.hash = lastHash;
    return;
  }
  render();
});
async function start() {
  if (!repo.initialized()) {
    const res = await fetch("./demo/customer.json");
    if (!res.ok) throw Error(t("데모 로드 실패"));
    const demo = deserialize(await res.text());
    repo.save(demo, { publish: true, create: true });
    repo.sources(demo.sources);
  }
  render();
}
start().catch((e) =>
  root.replaceChildren(el("p", { role: "alert" }, e.message)),
);
