// Vlastne kockove pismo hry (src/pix.ttf): znaky su nakreslene nizsie ako obrazky z bodov, skript z nich spravi TrueType.
import fs from "node:fs";
const S = `A .###.|#...#|#...#|#####|#...#|#...#|#...#
B ####.|#...#|####.|#...#|#...#|#...#|####.
C .###.|#...#|#....|#....|#....|#...#|.###.
D ####.|#...#|#...#|#...#|#...#|#...#|####.
E #####|#....|###..|#....|#....|#....|#####
F #####|#....|###..|#....|#....|#....|#....
G .####|#....|#..##|#...#|#...#|#...#|.###.
H #...#|#...#|#####|#...#|#...#|#...#|#...#
I ###|.#.|.#.|.#.|.#.|.#.|###
J ....#|....#|....#|....#|....#|#...#|.###.
K #...#|#..#.|###..|#..#.|#...#|#...#|#...#
L #....|#....|#....|#....|#....|#....|#####
M #...#|##.##|#.#.#|#...#|#...#|#...#|#...#
N #...#|##..#|#.#.#|#..##|#...#|#...#|#...#
O .###.|#...#|#...#|#...#|#...#|#...#|.###.
P ####.|#...#|####.|#....|#....|#....|#....
Q .###.|#...#|#...#|#...#|#...#|#..#.|.##.#
R ####.|#...#|####.|#...#|#...#|#...#|#...#
S .####|#....|.###.|....#|....#|#...#|.###.
T #####|..#..|..#..|..#..|..#..|..#..|..#..
U #...#|#...#|#...#|#...#|#...#|#...#|.###.
V #...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..
W #...#|#...#|#...#|#...#|#.#.#|##.##|#...#
X #...#|.#.#.|..#..|.#.#.|#...#|#...#|#...#
Y #...#|.#.#.|..#..|..#..|..#..|..#..|..#..
Z #####|....#|...#.|..#..|.#...|#....|#####
a |.|.###.|....#|.####|#...#|.####
b #....|#....|#.##.|##..#|#...#|#...#|####.
c |.|.###.|#...#|#....|#...#|.###.
d ....#|....#|.##.#|#..##|#...#|#...#|.####
e |.|.###.|#...#|#####|#....|.####
f ..##|.#..|####|.#..|.#..|.#..|.#..
g |.|.####|#...#|#...#|.####|....#|####.
h #....|#....|#.##.|##..#|#...#|#...#|#...#
i #|.|#|#|#|#|#
j ....#|.....|....#|....#|....#|#...#|#...#|.###.
k #...|#...|#..#|#.#.|##..|#.#.|#..#
l #.|#.|#.|#.|#.|#.|.#
m |.|##.#.|#.#.#|#.#.#|#...#|#...#
n |.|####.|#...#|#...#|#...#|#...#
o |.|.###.|#...#|#...#|#...#|.###.
p |.|#.##.|##..#|#...#|####.|#....|#....
q |.|.##.#|#..##|#...#|.####|....#|....#
r |.|#.##.|##..#|#....|#....|#....
s |.|.####|#....|.###.|....#|####.
t .#.|.#.|###|.#.|.#.|.#.|..#
u |.|#...#|#...#|#...#|#...#|.####
v |.|#...#|#...#|#...#|.#.#.|..#..
w |.|#...#|#...#|#.#.#|#.#.#|.####
x |.|#...#|.#.#.|..#..|.#.#.|#...#
y |.|#...#|#...#|#...#|.####|....#|####.
z |.|#####|...#.|..#..|.#...|#####
0 .###.|#...#|#..##|#.#.#|##..#|#...#|.###.
1 ..#..|.##..|..#..|..#..|..#..|..#..|#####
2 .###.|#...#|....#|..##.|.#...|#...#|#####
3 .###.|#...#|....#|..##.|....#|#...#|.###.
4 ...##|..#.#|.#..#|#...#|#####|....#|....#
5 #####|#....|####.|....#|....#|#...#|.###.
6 ..##.|.#...|#....|####.|#...#|#...#|.###.
7 #####|#...#|....#|...#.|..#..|..#..|..#..
8 .###.|#...#|#...#|.###.|#...#|#...#|.###.
9 .###.|#...#|#...#|.####|....#|...#.|.##..
! #|#|#|#|#|.|#
" #.#|#.#
# .#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.
$ ..#..|.####|#....|.###.|....#|####.|..#..
% #...#|#..#.|...#.|..#..|.#...|.#..#|#...#
& ..#..|.#.#.|..#..|.##.#|#.##.|#..#.|.##.#
' #|#
( ..#|.#.|#..|#..|#..|.#.|..#
) #..|.#.|..#|..#|..#|.#.|#..
* |#.#|.#.|#.#
+ |.|..#..|..#..|#####|..#..|..#..
, |.|.|.|.|.|#|#
- |.|.|.|#####
. |.|.|.|.|.|#
/ ....#|...#.|...#.|..#..|.#...|.#...|#....
: |.|#|.|.|.|#
; |.|#|.|.|.|#|#
< |...#|..#.|.#..|#...|.#..|..#.|...#
= |.|#####|.|.|#####
> |#...|.#..|..#.|...#|..#.|.#..|#...
? .###.|#...#|....#|...#.|..#..|.....|..#..
@ .####.|#....#|#.##.#|#.##.#|#.####|#.....|.####.
[ ###|#..|#..|#..|#..|#..|###
] ###|..#|..#|..#|..#|..#|###
_ |.|.|.|.|.|.|#####
| #|#|#|#|#|#|#
© .#####.|#.....#|#.###.#|#.#...#|#.###.#|#.....#|.#####.
· |.|.|#
– |.|.|.|#####
× |.|#...#|.#.#.|..#..|.#.#.|#...#
° .#.|#.#|.#.
… |.|.|.|.|.|#.#.#
← |..#...|.#....|######|.#....|..#...
→ |...#..|....#.|######|....#.|...#..`;
const G = {};
for (const l of S.split("\n")) {
  const c = [...l][0];
  G[c] = l.slice(c.length + 1).split("|");
}
G["|"] = Array(7).fill("#");
G[" "] = [];
G["\u00a0"] = [];
// makcene, dlzne, vokan, prehlaska a kruzok; male pismena maju znamienko od riadku -1, velke od -3
const acc = {
    a: [".#", "#."],
    c: ["#.#", ".#."],
    o: [".#.", "#.#"],
    u: ["#.#"],
    r: [".#.", "#.#", ".#."],
  },
  W = (g) => Math.max(1, ...g.map((r) => r.length));
const comp = (ch, base, k) => {
  const b = G[base],
    w = W(b),
    up = base < "a" || /[dltbh]/.test(base);
  if (k === "q") {
    G[ch] = b.map((r, i) =>
      i > 1
        ? r
        : base === "L"
          ? "#..#."
          : r.padEnd(w, ".") + (base === "d" ? ".#" : "#"),
    );
    return;
  }
  const A = acc[k],
    wa = W(A),
    W2 = Math.max(w, wa),
    px = Math.floor((W2 - w) / 2),
    pa = Math.floor((W2 - wa) / 2) + (k === "a" && w > 2 ? 1 : 0),
    bb = base === "i" ? ["", ...b.slice(1)] : b;
  const rows = bb.map((r) => ".".repeat(px) + r);
  rows.top = A.map((r) => ".".repeat(pa) + r);
  rows.ty = up ? -1 - A.length : k === "u" ? 0 : 1 - A.length;
  G[ch] = rows;
};
for (const l of "áaa äau čcc ďdq éea ěec íia ĺla ľlq ňnc óoa ôoo öou ŕra řrc šsc ťtq úua ůur üuu ýya žzc ÁAa ÄAu ČCc ĎDc ÉEa ĚEc ÍIa ĹLa ĽLq ŇNc ÓOa ÔOo ÖOu ŔRa ŘRc ŠSc ŤTc ÚUa ŮUr ÜUu ÝYa ŽZc".split(
  " ",
))
  comp(l[0], l[1], l[2]);
const U = 128,
  chars = Object.keys(G).sort((a, b) => a.codePointAt(0) - b.codePointAt(0)),
  glyphs = [
    { rows: ["#####", "#...#", "#...#", "#...#", "#...#", "#...#", "#####"] },
    ...chars.map((c) => ({ c, rows: G[c] })),
  ];
const rects = (g) => {
  const cells = new Set();
  g.rows.forEach((r, y) =>
    [...r].forEach((v, x) => v === "#" && cells.add(x + "," + y)),
  );
  g.rows.top?.forEach((r, i) =>
    [...r].forEach((v, x) => v === "#" && cells.add(x + "," + (g.rows.ty + i))),
  );
  const o = [],
    P = [...cells]
      .map((k) => k.split(",").map(Number))
      .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y] of P) {
    if (!cells.has(x + "," + y)) continue;
    let x1 = x;
    while (cells.has(x1 + 1 + "," + y)) x1++;
    let y1 = y;
    const row = (q) => {
      for (let i = x; i <= x1; i++) if (!cells.has(i + "," + q)) return 0;
      return !cells.has(x - 1 + "," + q) && !cells.has(x1 + 1 + "," + q);
    };
    while (row(y1 + 1)) y1++;
    for (let j = y; j <= y1; j++)
      for (let i = x; i <= x1; i++) cells.delete(i + "," + j);
    o.push([x * U, (7 - y1 - 1) * U, (x1 + 1) * U, (7 - y) * U]);
  }
  return o;
};
const B = () => {
  const a = [];
  return {
    a,
    u8: (v) => a.push(v & 255),
    u16: (v) => a.push((v >> 8) & 255, v & 255),
    u32: (v) => a.push(v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255),
    s: (t) => a.push(...Buffer.from(t, "latin1")),
  };
};
const glyf = B(),
  loca = B(),
  hmtx = B();
let mxP = 0,
  mxC = 0,
  X0 = 0,
  Y0 = 0,
  X1 = 0,
  Y1 = 0;
for (const g of glyphs) {
  loca.u32(glyf.a.length);
  const R = rects(g);
  let w =
    g.c === " " || g.c === "\u00a0" ? 3 : W([...g.rows, ...(g.rows.top || [])]);
  hmtx.u16((w + 1) * U);
  hmtx.u16(R.length ? Math.min(...R.map((r) => r[0])) : 0);
  if (!R.length) continue;
  const bb = [
    Math.min(...R.map((r) => r[0])),
    Math.min(...R.map((r) => r[1])),
    Math.max(...R.map((r) => r[2])),
    Math.max(...R.map((r) => r[3])),
  ];
  X0 = Math.min(X0, bb[0]);
  Y0 = Math.min(Y0, bb[1]);
  X1 = Math.max(X1, bb[2]);
  Y1 = Math.max(Y1, bb[3]);
  glyf.u16(R.length);
  bb.forEach((v) => glyf.u16(v));
  R.forEach((_, i) => glyf.u16(i * 4 + 3));
  glyf.u16(0);
  const pt = R.flatMap(([a, b, c, d]) => [
    [a, b],
    [a, d],
    [c, d],
    [c, b],
  ]);
  mxP = Math.max(mxP, pt.length);
  mxC = Math.max(mxC, R.length);
  pt.forEach(() => glyf.u8(1));
  let q = 0;
  for (const p of pt) {
    glyf.u16(p[0] - q);
    q = p[0];
  }
  q = 0;
  for (const p of pt) {
    glyf.u16(p[1] - q);
    q = p[1];
  }
  while (glyf.a.length % 4) glyf.u8(0);
}
loca.u32(glyf.a.length);
const cp = chars.map((c, i) => [c.codePointAt(0), i + 1]),
  seg = [];
for (const [c, i] of cp) {
  const l = seg.at(-1);
  if (l && l[1] === c - 1 && l[2] + (c - l[0]) === i) l[1] = c;
  else seg.push([c, c, i]);
}
seg.push([0xffff, 0xffff, 0]);
const cmap = B();
{
  const n = seg.length,
    sr = 2 * 2 ** Math.floor(Math.log2(n));
  cmap.u16(0);
  cmap.u16(1);
  cmap.u16(3);
  cmap.u16(1);
  cmap.u32(12);
  cmap.u16(4);
  cmap.u16(16 + n * 8);
  cmap.u16(0);
  cmap.u16(n * 2);
  cmap.u16(sr);
  cmap.u16(Math.log2(sr / 2));
  cmap.u16(n * 2 - sr);
  seg.forEach((s) => cmap.u16(s[1]));
  cmap.u16(0);
  seg.forEach((s) => cmap.u16(s[0]));
  seg.forEach((s) => cmap.u16(s[0] === 0xffff ? 1 : s[2] - s[0]));
  seg.forEach(() => cmap.u16(0));
}
const asc = 10 * U,
  desc = 2 * U,
  head = B();
head.u32(0x10000);
head.u32(0x10000);
head.u32(0);
head.u32(0x5f0f3cf5);
head.u16(11);
head.u16(1024);
head.u32(0);
head.u32(3849984000);
head.u32(0);
head.u32(3849984000);
[X0, Y0, X1, Y1].forEach((v) => head.u16(v));
head.u16(0);
head.u16(8);
head.u16(2);
head.u16(1);
head.u16(0);
const hhea = B();
hhea.u32(0x10000);
hhea.u16(asc);
hhea.u16(-desc);
hhea.u16(0);
hhea.u16(8 * U);
[0, 0, X1, 1, 0, 0, 0, 0, 0, 0, 0].forEach((v) => hhea.u16(v));
hhea.u16(glyphs.length);
const maxp = B();
maxp.u32(0x10000);
[glyphs.length, mxP, mxC, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0].forEach((v) =>
  maxp.u16(v),
);
const os2 = B();
[
  4,
  6 * U,
  400,
  5,
  0,
  5 * U,
  5 * U,
  0,
  U,
  5 * U,
  5 * U,
  0,
  3 * U,
  U,
  3 * U,
  0,
].forEach((v) => os2.u16(v));
for (let i = 0; i < 10; i++) os2.u8(0);
[7, 0, 0, 0].forEach((v) => os2.u32(v));
os2.s("PDPX");
[0x40, 32, 0x2192, asc, -desc, 0, asc, desc].forEach((v) => os2.u16(v));
os2.u32(3);
os2.u32(0);
[5 * U, 7 * U, 0, 32, 1].forEach((v) => os2.u16(v));
const name = B(),
  nm = [
    [1, "PD Pixel"],
    [2, "Regular"],
    [3, "PD Pixel 1.0"],
    [4, "PD Pixel"],
    [5, "Version 1.0"],
    [6, "PDPixel"],
  ],
  enc = (t) => [...t].flatMap((c) => [0, c.charCodeAt(0)]);
name.u16(0);
name.u16(nm.length);
name.u16(6 + nm.length * 12);
{
  let o = 0;
  for (const [i, t] of nm) {
    [3, 1, 0x409, i, t.length * 2, o].forEach((v) => name.u16(v));
    o += t.length * 2;
  }
  nm.forEach(([, t]) => name.a.push(...enc(t)));
}
const post = B();
post.u32(0x30000);
post.u32(0);
post.u16(-U);
post.u16(U);
for (let i = 0; i < 5; i++) post.u32(0);
const T = { "OS/2": os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post },
  keys = Object.keys(T).sort(),
  out = B(),
  sum = (a) => {
    let s = 0;
    for (let i = 0; i < a.length; i += 4)
      s =
        (s +
          (((a[i] << 24) |
            ((a[i + 1] || 0) << 16) |
            ((a[i + 2] || 0) << 8) |
            (a[i + 3] || 0)) >>>
            0)) >>>
        0;
    return s;
  },
  n = keys.length,
  sr = 16 * 2 ** Math.floor(Math.log2(n));
out.u32(0x10000);
out.u16(n);
out.u16(sr);
out.u16(Math.log2(sr / 16));
out.u16(n * 16 - sr);
let off = 12 + n * 16,
  ho;
for (const k of keys) {
  const a = T[k].a;
  out.s(k.padEnd(4));
  out.u32(sum(a));
  out.u32(off);
  out.u32(a.length);
  if (k === "head") ho = off;
  off += (a.length + 3) & ~3;
}
for (const k of keys) {
  const a = T[k].a;
  for (const v of a) out.a.push(v);
  while (out.a.length % 4) out.u8(0);
}
const buf = Buffer.from(out.a);
buf.writeUInt32BE((0xb1b0afba - sum(buf) + 2 ** 32) % 2 ** 32, ho + 8);
fs.writeFileSync("src/pix.ttf", buf);
console.log("pix.ttf", buf.length, "bajtov,", glyphs.length, "znakov");
