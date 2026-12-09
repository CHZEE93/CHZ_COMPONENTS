export const themes = {
  "Atlas Blue":["#246de2","#e9f2ff"],
  Green: ["#307253", "#e3f3e9"],
  Lavender: ["#74569e", "#eee6f8"],
  Lime: ["#507316", "#eff5dc"],
  "Sky Blue": ["#35749b", "#e3f2fc"],
  Mint: ["#23765e", "#dff4e9"],
  Rose: ["#ac4268", "#fae9ef"],
  Peach: ["#9a5031", "#fbeade"],
  Slate: ["#54627a", "#e8edf2"],
};
export function applyTheme({ theme, mode }) {
  const root = document.documentElement;
  const [accent, tint] = themes[theme] || themes["Atlas Blue"];
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--pastel", tint);
  root.dataset.dark = String(
    mode === "Dark" ||
      (mode === "System" && matchMedia("(prefers-color-scheme: dark)").matches),
  );
}
