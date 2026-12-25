// Test hry viacerych: dvaja hraci, poloha, sprava, preteky, odpojenie, zle vstupy.
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
const s = spawn(process.execPath, ["server/server.mjs"], {
    env: { ...process.env, PORT: 8199 },
  }),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
await new Promise((r) => s.stdout.once("data", r));
const mk = async (n) => {
  const w = new WebSocket("ws://localhost:8199/ws"),
    m = [];
  w.on("message", (d) => m.push(JSON.parse(d)));
  await new Promise((r) => w.once("open", r));
  w.send(
    JSON.stringify({
      t: "join",
      room: "A",
      me: { name: n, car: "vtacnik", color: 1 },
    }),
  );
  await wait(120);
  return {
    w,
    m,
    send: (x) => w.send(typeof x === "string" ? x : JSON.stringify(x)),
  };
};
let bad = 0;
const ok = (c, t) => {
  console.log(c ? "OK  " : "ZLE ", t);
  if (!c) bad++;
};
const a = await mk("Adam"),
  b = await mk("Beata");
ok(a.m[0].t === "hi" && b.m[0].players.length === 1, "druhy hrac vidi prveho");
ok(
  a.m.some((x) => x.t === "add" && x.p.me.name === "Beata"),
  "prvy hrac dostal spravu o pripojeni",
);
a.send({ t: "s", s: [1, 2, 3, 0, 0, 0, 1, 5, 2] });
a.send({ t: "chat", x: "Ahoj" });
b.send({ t: "race", i: 1 });
b.send("nezmysel");
b.send({ t: "s", s: [1, "x"] });
await wait(150);
ok(
  b.m.some((x) => x.t === "s" && x.s[2] === 3),
  "poloha sa prenasa",
);
ok(
  a.m.some((x) => x.t === "chat" && x.x === "Ahoj"),
  "spravy funguju",
);
ok(
  a.m.some((x) => x.t === "race" && x.i === 1) &&
    b.m.some((x) => x.t === "race"),
  "preteky sa spustia vsetkym",
);
ok(!a.m.some((x) => x.t === "s"), "chybna poloha sa zahodi");
b.w.close();
await wait(150);
ok(
  a.m.some((x) => x.t === "del"),
  "odpojenie sa ohlasi",
);
for (const [p, c] of [
  ["/", 200],
  ["/world/world.json", 200],
  ["/ip", 200],
  ["/..%2fpackage.json", 403],
  ["/nic", 404],
]) {
  const r = await fetch("http://localhost:8199" + p);
  ok(r.status === c, `${p} -> ${r.status}`);
  await r.arrayBuffer();
}
a.w.close();
s.kill();
process.exit(bad ? 1 : 0);
