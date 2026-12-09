import { validate, routeValid } from "./engine.js";
import { t, copy } from "./ui.js";
export class PageRepository {
  constructor(storage) {
    this.storage = storage;
    this.key = "forma.studio.v1";
  }
  initialized() {
    return this.storage.getItem(this.key) !== null;
  }
  read() {
    const raw = this.storage.getItem(this.key);
    return raw
      ? JSON.parse(raw)
      : {
          pages: [],
          sources: {},
          appearance: { theme: "Atlas Blue", mode: "System", language: "ko", atlasPalette:true },
        };
  }
  update(fn) {
    const db = this.read();
    fn(db);
    this.storage.setItem(this.key, JSON.stringify(db));
  }
  list() {
    return this.read().pages;
  }
  get(id) {
    return this.list().find((p) => p.id === id);
  }
  save(d, { publish = false, create = false } = {}) {
    validate(d);
    this.update((db) => {
      const id = d.page.id,
        now = new Date().toISOString();
      let p = db.pages.find((r) => r.id === id);
      if (create && p) throw Error(t("이미 존재하는 페이지"));
      if (
        db.pages.some(
          (r) =>
            r.id !== id &&
            [r.draft, r.published].some(
              (s) =>
                s &&
                (s.page.key === d.page.key || s.page.route === d.page.route),
            ),
        )
      )
        throw Error(t("페이지 키 또는 경로가 중복됩니다."));
      if (!p) {
        p = { id, createdAt: now, publishedAt: null, published: null };
        db.pages.unshift(p);
      }
      p.draft = copy(d);
      p.updatedAt = now;
      p.definition = {
        ...copy(d.page),
        schemaVersion: d.version,
        status: p.published || publish ? "Published" : "Draft",
      };
      if (publish) {
        p.published = copy(d);
        p.publishedAt = now;
      }
    });
  }
  delete(id) {
    this.update((db) => (db.pages = db.pages.filter((r) => r.id !== id)));
  }
  settings(v) {
    this.update((db) => (db.appearance = v));
  }
  sources(v) {
    this.update((db) => (db.sources = v));
  }
  findRoute(path) {
    return routeValid(path)
      ? this.list().find((r) => r.published?.page.route === path)
      : undefined;
  }
}
