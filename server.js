import http from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  json: "application/json",
};
const publicFile =
  /^\/(?:index\.html|style\.css|(?:app|ui|engine|registry|runtime|theme|builder|repository|inspector|bindings|actions)\.js|demo\/customer\.json)$/;
const port = Number(process.env.PORT || 4173);
http
  .createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      const file = path === "/" ? "/index.html" : path;
      if (!publicFile.test(file) || !["GET", "HEAD"].includes(req.method)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const data = await readFile(new URL("." + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": types[file.split(".").at(-1)] + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log("CHZ-Components · http://127.0.0.1:" + port),
  );
