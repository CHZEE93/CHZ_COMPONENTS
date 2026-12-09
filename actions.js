import { copy } from "./ui.js";
import { checkAction } from "./engine.js";
import { resolve } from "./bindings.js";
export function dispatch(a, c, event) {
  checkAction(a);
  switch (a.type) {
    case "SetState":
      c.state[a.key] = copy(resolve(a.value, c, event));
      break;
    case "ResetState":
      c.state = copy(c.doc.state);
      c.sources = copy(c.doc.sources);
      c.values = {};
      break;
    case "RefreshData":
      c.sources[a.source] = c.adapter.read(c.doc.sources, a.source);
      break;
    case "FilterData": {
      const rows = c.adapter.read(c.doc.sources, a.source);
      c.sources[a.target] = rows.filter((row) =>
        a.filters.every((f) => {
          const q = String(c.state[f.state] ?? "")
            .trim()
            .toLowerCase();
          const v = String(row?.[f.field] ?? "").toLowerCase();
          return !q || (f.mode === "contains" ? v.includes(q) : v === q);
        }),
      );
      break;
    }
    case "NavigatePage":
      c.navigate(a.route);
      break;
    case "OpenModal":
      c.open(a.title, resolve(a.value, c, event));
      break;
    case "CloseModal":
      c.close();
      break;
    case "ShowToast":
      c.notify(a.message);
      break;
  }
}
