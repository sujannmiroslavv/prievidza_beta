// TGA postavy -> zmensene JPG/PNG, skopiruje modely a textury do public/.
import fs from "node:fs";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
function tga(f) {
  const b = fs.readFileSync(f),
    type = b[2],
    w = b.readUInt16LE(12),
    h = b.readUInt16LE(14),
    bpp = b[16] / 8,
    top = b[17] & 32;
  let o = 18 + b[0];
  const d = Buffer.alloc(w * h * 4);
  const put = (i, p) => {
    const y = Math.floor(i / w),
      k = ((top ? y : h - 1 - y) * w + (i % w)) * 4;
    d[k] = b[p + 2];
    d[k + 1] = b[p + 1];
    d[k + 2] = b[p];
    d[k + 3] = bpp === 4 ? b[p + 3] : 255;
  };
  if (type === 2) for (let i = 0; i < w * h; i++, o += bpp) put(i, o);
  else if (type === 10)
    for (let i = 0; i < w * h; ) {
      const c = b[o++],
        n = (c & 127) + 1;
      if (c & 128) {
        for (let k = 0; k < n; k++) put(i++, o);
        o += bpp;
      } else for (let k = 0; k < n; k++, o += bpp) put(i++, o);
    }
  else throw new Error("TGA typ " + type);
  return { w, h, d };
}
function half({ w, h, d }) {
  const W = w >> 1,
    H = h >> 1,
    o = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      for (let c = 0; c < 4; c++) {
        const k = (y * 2 * w + x * 2) * 4 + c;
        o[(y * W + x) * 4 + c] =
          (d[k] + d[k + 4] + d[k + w * 4] + d[k + w * 4 + 4] + 2) >> 2;
      }
  return { w: W, h: H, d: o };
}
for (const f of fs.readdirSync("data/raw/char")) {
  if (f.endsWith(".fbx")) {
    fs.copyFileSync("data/raw/char/" + f, "public/char/" + f);
    continue;
  }
  let t = half(tga("data/raw/char/" + f));
  const n = f.replace(".tga", "");
  if (f.includes("opacity"))
    fs.writeFileSync(
      `public/char/${n}.png`,
      PNG.sync.write(
        Object.assign(new PNG({ width: t.w, height: t.h }), { data: t.d }),
      ),
    );
  else
    fs.writeFileSync(
      `public/char/${n}.jpg`,
      jpeg.encode({ width: t.w, height: t.h, data: t.d }, 88).data,
    );
  console.log(n, t.w + "x" + t.h);
}
for (const f of fs.readdirSync("data/raw/tex"))
  fs.copyFileSync("data/raw/tex/" + f, "public/tex/" + f);
fs.copyFileSync("data/raw/CarConcept.glb", "public/models/CarConcept.glb");
const g = fs.readFileSync("public/models/CarConcept.glb"),
  j = JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)));
console.log(
  "auto uzly:",
  j.nodes
    .map((n) => n.name + (n.mesh != null ? "*" : ""))
    .join(", ")
    .slice(0, 2500),
);
console.log(
  "materialy:",
  j.materials
    .map((m) => m.name)
    .join(", ")
    .slice(0, 900),
  "| rozsirenia",
  j.extensionsUsed?.join(","),
  "| trojuholniky",
  Math.round(
    j.meshes.reduce(
      (s, m) =>
        s +
        m.primitives.reduce(
          (q, p) => q + (p.indices != null ? j.accessors[p.indices].count : 0),
          0,
        ),
      0,
    ) / 3,
  ),
);
