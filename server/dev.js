import { PGlite } from "@electric-sql/pglite";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import { initialize, secret } from "./db.js";
import { makeApi } from "./api.js";
mkdirSync(".local", { recursive: true });
const db = new PGlite(".local/pg");
const pass = secret().slice(0, 20),
  email = "equipo@gasca.test";
await initialize(db, email, pass);
const { password } = await import("./db.js");
await db.query("UPDATE members SET password=$1 WHERE admin", [
  await password(pass),
]);
const origin = "http://127.0.0.1:5173";
const api = makeApi({
  db,
  local: true,
  key: secret(),
  origin,
  send: async (m) => console.log("Correo local", m.text),
});
const server = await createServer({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: {
      deny: [
        ".local/**",
        "**/.local/**",
        "**/.env*",
        "**/.git/**",
        "**/*.{pem,crt}",
      ],
    },
  },
  plugins: [
    {
      name: "local-api",
      configureServer(v) {
        v.middlewares.use("/api", async (req, res) => {
          const body = [];
          for await (const chunk of req) body.push(chunk);
          const r = await api(
            new Request(origin + "/api", {
              headers: req.headers,
              method: "POST",
              body: Buffer.concat(body),
            }),
          );
          res.writeHead(r.status, Object.fromEntries(r.headers));
          res.end(await r.text());
        });
      },
    },
  ],
});
await server.listen();
console.log("Solo pruebas:", origin, origin + "/admin", email, pass);
