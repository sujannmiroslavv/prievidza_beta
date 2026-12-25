// Presny vyskovy model: DMR 5.0 (c) UGKK SR, CC BY 4.0, dlazdice Mapterhorn (terrarium, 512 px, z14 = 3.15 m na bod).
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
const w = JSON.parse(fs.readFileSync("public/world/world.json")),
  D = "data/raw/dmr5";
fs.mkdirSync(D, { recursive: true });
const X0 = w.tx0 - 1,
  Y0 = w.ty0 - 1,
  NX = w.nx + 2,
  NY = w.ny + 2,
  L = [];
for (let a = 0; a < NX; a++)
  for (let b = 0; b < NY; b++) L.push([X0 + a, Y0 + b]);
let bytes = 0,
  bad = 0;
const q = [...L];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let t; (t = q.pop()); ) {
      const f = `${D}/14_${t[0]}_${t[1]}.webp`;
      if (fs.existsSync(f)) {
        bytes += fs.statSync(f).size;
        continue;
      }
      let ok = 0;
      for (let i = 0; i < 4 && !ok; i++)
        try {
          const r = await fetch(
            `https://tiles.mapterhorn.com/14/${t[0]}/${t[1]}.webp`,
            {
              headers: { "User-Agent": "open-world-game-dev/1.0" },
              signal: AbortSignal.timeout(20000),
            },
          );
          if (!r.ok) throw 0;
          const b = Buffer.from(await r.arrayBuffer());
          fs.writeFileSync(f, b);
          bytes += b.length;
          ok = 1;
        } catch {
          await new Promise((r) => setTimeout(r, 800));
        }
      if (!ok) {
        bad++;
        console.log("chyba", f);
      }
    }
  }),
);
console.log(L.length, "dlazdic", (bytes / 1e6).toFixed(1), "MB, chyb", bad);
if (bad) process.exit(1);
// WebP rozbali prehliadac Edge a posle spat ciste vysky (uint16, 1/20 m)
const W = NX * 512,
  H = NY * 512,
  out = new Uint16Array(W * H);
let done = 0;
const page = `<script>(async()=>{const L=${JSON.stringify(L)};const c=new OffscreenCanvas(512,512),g=c.getContext('2d',{willReadFrequently:true});for(const [x,y] of L){const b=await (await fetch('/t/'+x+'_'+y)).blob(),m=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'});if(m.width!==512)throw 0;g.drawImage(m,0,0);const d=g.getImageData(0,0,512,512).data,u=new Uint16Array(262144);for(let i=0;i<262144;i++)u[i]=Math.max(0,Math.min(65535,Math.round((d[i*4]*256+d[i*4+1]+d[i*4+2]/256-32768)*20)));await fetch('/o/'+x+'_'+y,{method:'POST',body:u.buffer});}await fetch('/end');})().catch(e=>fetch('/err?'+encodeURIComponent(String(e.stack||e))))</script>`;
let fin;
const end = new Promise((r) => (fin = r)),
  srv = http
    .createServer((a, r) => {
      const m = a.url.match(/^\/([to])\/(\d+)_(\d+)/);
      if (!m) {
        if (a.url === "/end") fin(0);
        if (a.url.startsWith("/err")) {
          console.log(decodeURIComponent(a.url));
          fin(1);
        }
        r.setHeader("Content-Type", "text/html");
        return r.end(a.url === "/" ? page : "");
      }
      if (m[1] === "t")
        return r.end(fs.readFileSync(`${D}/14_${m[2]}_${m[3]}.webp`));
      const c = [];
      a.on("data", (d) => c.push(d)).on("end", () => {
        const b = Buffer.concat(c),
          u = new Uint16Array(
            b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
          ),
          ox = (m[2] - X0) * 512,
          oy = (m[3] - Y0) * 512;
        for (let y = 0; y < 512; y++)
          out.set(u.subarray(y * 512, y * 512 + 512), (oy + y) * W + ox);
        done++;
        r.end();
      });
    })
    .listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r));
const exe = [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  ].find((p) => fs.existsSync(p)),
  prof = fs.mkdtempSync(path.join(os.tmpdir(), "pd-dem-")),
  ed = spawn(exe, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--user-data-dir=" + prof,
    `http://127.0.0.1:${srv.address().port}/`,
  ]);
const code = await Promise.race([
  end,
  new Promise((r) => setTimeout(() => r(2), 60000)),
]);
try {
  execFileSync("taskkill", ["/T", "/F", "/PID", String(ed.pid)], {
    stdio: "ignore",
  });
} catch {}
srv.close();
srv.closeAllConnections();
if (code || done !== L.length) {
  console.log("rozbalenie zlyhalo", code, done);
  process.exit(1);
}
fs.writeFileSync("data/raw/dmr5.bin", out);
let lo = 65535,
  hi = 0;
for (const v of out) {
  if (v < lo) lo = v;
  if (v > hi) hi = v;
}
console.log(
  `dmr5.bin ${W}x${H}, vysky ${(lo / 20).toFixed(1)} az ${(hi / 20).toFixed(1)} m`,
);
process.exit(0);
