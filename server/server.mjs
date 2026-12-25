// Server hry: subory z dist/ + hra viacerych cez WebSocket. Port 8090.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
const root = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "dist",
  ),
  PORT = +process.env.PORT || 8090,
  MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".wasm": "application/wasm",
    ".glb": "model/gltf-binary",
  };
const srv = http.createServer((q, s) => {
  let p;
  try {
    p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  } catch {
    s.writeHead(400);
    return s.end();
  }
  if (p === "/ip") {
    s.setHeader("Content-Type", "application/json");
    return s.end(JSON.stringify(ips()));
  }
  if (p === "/") p = "/index.html";
  const f = path.normalize(path.join(root, p));
  if (!f.startsWith(root + path.sep)) {
    s.writeHead(403);
    return s.end();
  }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) {
      s.writeHead(404);
      return s.end("404");
    }
    s.writeHead(200, {
      "Content-Type": MIME[path.extname(f)] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": "no-cache",
    });
    fs.createReadStream(f).pipe(s);
  });
});
const ips = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
const wss = new WebSocketServer({ server: srv, path: "/ws", maxPayload: 4096 }),
  rooms = new Map();
let ids = 0;
const str = (v, n) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f]/g, "")
    .slice(0, n);
wss.on("connection", (ws) => {
  let me = null,
    room = null;
  const all = (m, self) => {
    const d = JSON.stringify(m);
    for (const c of room?.values() || [])
      if (
        (self || c.ws !== ws) &&
        c.ws.readyState === 1 &&
        c.ws.bufferedAmount < 1e5
      )
        c.ws.send(d);
  };
  ws.on("message", (d) => {
    let m;
    try {
      m = JSON.parse(d);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (m.t === "join" && !me) {
      const k = str(m.room, 24) || "PRIEVIDZA",
        a = m.me || {};
      room = rooms.get(k);
      if (!room) rooms.set(k, (room = new Map()));
      if (room.size >= 12) {
        room = null;
        return ws.close();
      }
      me = {
        id: ++ids,
        k,
        ws,
        me: {
          name: str(a.name, 18) || "Hráč",
          car: ["handlovka", "vtacnik", "koncept"].includes(a.car)
            ? a.car
            : "handlovka",
          color: Number(a.color) & 0xffffff,
          sex: a.sex === "f" ? "f" : "m",
          spz: str(a.spz, 9),
        },
      };
      ws.send(
        JSON.stringify({
          t: "hi",
          id: me.id,
          room: k,
          host: room.size ? [...room.keys()][0] : me.id,
          players: [...room.values()].map((p) => ({ id: p.id, me: p.me })),
        }),
      );
      room.set(me.id, me);
      all({ t: "add", p: { id: me.id, me: me.me } });
    } else if (!me) return;
    else if (
      m.t === "s" &&
      Array.isArray(m.s) &&
      m.s.length === 9 &&
      m.s.every(Number.isFinite)
    )
      all({ t: "s", id: me.id, s: m.s });
    else if (m.t === "chat")
      all({ t: "chat", n: me.me.name, x: str(m.x, 140) }, true);
    else if (m.t === "race" && Number.isInteger(m.i))
      all({ t: "race", i: m.i, n: me.me.name }, true);
  });
  ws.on("close", () => {
    if (!me) return;
    room.delete(me.id);
    all({ t: "del", id: me.id });
    if (room.size) all({ t: "host", id: [...room.keys()][0] });
    else rooms.delete(me.k);
  });
  ws.on("error", () => {});
});
wss.on("error", () => {});
srv.on("error", (e) => {
  console.log(
    e.code === "EADDRINUSE" ? "Server uz bezi na porte " + PORT : e.message,
  );
  process.exit(e.code === "EADDRINUSE" ? 0 : 1);
});
srv.listen(PORT, () =>
  console.log(
    `PRIEVIDZA bezi: http://localhost:${PORT}\nKamarati v rovnakej sieti: ${ips()
      .map((i) => `http://${i}:${PORT}`)
      .join("  ")}`,
  ),
);
