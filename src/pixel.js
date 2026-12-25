// Kockove obrazky pre menu: textury, logo a ikony, vsetko sa kresli tu, nic sa nestahuje.
const rng = (s) => () => {
    s = (s * 16807) % 2147483647;
    return (s & 0xfffff) / 0xfffff;
  },
  C = (w, h, f) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    f(c.getContext("2d"), w, h);
    return c;
  };
const noise = (n, seed, cols, more) =>
  C(n, n, (x) => {
    const r = rng(seed);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        x.fillStyle = cols[Math.floor(r() ** 1.3 * cols.length)];
        x.fillRect(i, j, 1, 1);
      }
    more?.(x, r);
  });
const BIG = {
  P: "######|##..##|##..##|######|##....|##....|##....",
  R: "######|##..##|##..##|#####.|##..##|##..##|##..##",
  I: "##|##|##|##|##|##|##",
  E: "######|##....|##....|#####.|##....|##....|######",
  V: "##..##|##..##|##..##|##..##|##..##|.####.|..##..",
  D: "#####.|##..##|##..##|##..##|##..##|##..##|#####.",
  Z: "######|....##|...##.|..##..|.##...|##....|######",
  A: "######|##..##|##..##|######|##..##|##..##|##..##",
};
// logo: kamenne pismena s hrubkou, zospodu tmavsie
export function logo(t = "PRIEVIDZA") {
  const K = 5,
    L = [...t].map((c) => BIG[c].split("|")),
    W = L.reduce((s, g) => s + g[0].length + 1, -1) * K,
    d = 9,
    M = 2,
    r = rng(77),
    sp = C(W + M * 2, 7 * K + d + M * 2, (x, w, h) => {
      const on = new Set();
      let X = 0;
      for (const g of L) {
        g.forEach((row, j) =>
          [...row].forEach((v, i) => {
            if (v === "#")
              for (let b = 0; b < K; b++)
                for (let a = 0; a < K; a++)
                  on.add((X + i) * K + a + "," + (j * K + b));
          }),
        );
        X += g[0].length + 1;
      }
      const P = [...on].map((k) => k.split(",").map(Number)),
        px = (a, b, c) => {
          x.fillStyle = c;
          x.fillRect(a + M, b + M, 1, 1);
        };
      x.fillStyle = "#0b0b0c";
      for (const [a, b] of P) {
        x.fillRect(a + M - 1, b + M - 1, 3, d + 3);
        x.fillRect(a + M - 2, b + M, 5, d);
      }
      for (const [a, b] of P)
        if (!on.has(a + "," + (b + 1)))
          for (let k = 1; k <= d; k++) {
            const s = 70 - k * 3 + ((r() * 12) | 0) + (a % 5 === 0 ? -14 : 0);
            px(a, b + k, `rgb(${s},${s},${s + 3})`);
          }
      for (const [a, b] of P) {
        let s = 158 + ((r() * 34) | 0) - b * 0.7;
        if (r() < 0.07) s -= 34;
        if (b % 10 === 9 || (a + ((b / 10) | 0) * 6) % 13 === 0) s -= 30;
        if (!on.has(a + "," + (b - 1))) s = 238;
        else if (!on.has(a - 1 + "," + b)) s += 26;
        else if (!on.has(a + 1 + "," + b)) s -= 30;
        if (!on.has(a + "," + (b + 1))) s = 104;
        s = Math.max(60, Math.min(246, s));
        px(a, b, `rgb(${s | 0},${s | 0},${(s + 2) | 0})`);
      }
    });
  sp.className = "logo";
  sp.setAttribute("role", "img");
  sp.setAttribute("aria-label", t);
  return sp;
}
const ring = (x, a, b, s, c) => {
    x.fillStyle = c;
    x.fillRect(a + 1, b, s - 2, 1);
    x.fillRect(a + 1, b + s - 1, s - 2, 1);
    x.fillRect(a, b + 1, 1, s - 2);
    x.fillRect(a + s - 1, b + 1, 1, s - 2);
  },
  R = (x, l) => {
    for (const [c, ...q] of l) {
      x.fillStyle = c;
      x.fillRect(...q);
    }
  };
const ICO = {
  walk: [
    "#5d8a3c",
    (x) =>
      R(x, [
        ["#6b4423", 3, 2, 4, 8],
        ["#8a5a30", 4, 2, 2, 8],
        ["#6b4423", 3, 9, 6, 3],
        ["#8a5a30", 4, 9, 4, 1],
        ["#2a1b10", 3, 12, 6, 1],
        ["#6b4423", 9, 4, 3, 7],
        ["#8a5a30", 10, 4, 1, 7],
        ["#6b4423", 9, 10, 5, 3],
        ["#2a1b10", 9, 13, 5, 1],
        ["#d8c8a8", 3, 3, 4, 1],
        ["#d8c8a8", 9, 5, 3, 1],
      ]),
  ],
  car: [
    "#6c9bc9",
    (x) =>
      R(x, [
        ["#4a4f55", 0, 13, 16, 3],
        ["#c23a2a", 1, 8, 14, 4],
        ["#c23a2a", 3, 5, 8, 3],
        ["#e05a48", 1, 8, 14, 1],
        ["#bfe3f2", 4, 6, 3, 2],
        ["#bfe3f2", 8, 6, 2, 2],
        ["#ffd45a", 14, 9, 1, 1],
        ["#15171a", 3, 11, 3, 3],
        ["#15171a", 10, 11, 3, 3],
        ["#9aa1a8", 4, 12, 1, 1],
        ["#9aa1a8", 11, 12, 1, 1],
      ]),
  ],
  moto: [
    "#7d9f57",
    (x) => {
      R(x, [
        ["#6d4b2c", 0, 13, 16, 3],
        ["#8a6238", 0, 13, 16, 1],
        ["#d8d8d8", 11, 4, 1, 6],
        ["#1b1d20", 9, 3, 3, 1],
        ["#e0a021", 5, 7, 6, 2],
        ["#c9471f", 6, 6, 4, 2],
        ["#1b1d20", 3, 6, 4, 1],
        ["#777f86", 5, 9, 4, 2],
        ["#c9471f", 11, 7, 3, 1],
      ]);
      ring(x, 1, 9, 5, "#15171a");
      ring(x, 10, 9, 5, "#15171a");
    },
  ],
  bike: [
    "#5aa0a8",
    (x) => {
      ring(x, 0, 8, 6, "#15171a");
      ring(x, 10, 8, 6, "#15171a");
      R(x, [
        ["#f2f2f2", 3, 10, 5, 1],
        ["#f2f2f2", 5, 6, 1, 4],
        ["#f2f2f2", 5, 7, 6, 1],
        ["#f2f2f2", 7, 9, 1, 2],
        ["#f2f2f2", 8, 8, 1, 2],
        ["#f2f2f2", 9, 7, 1, 1],
        ["#f2f2f2", 11, 4, 1, 4],
        ["#f2f2f2", 12, 8, 1, 3],
        ["#15171a", 4, 5, 3, 1],
        ["#15171a", 10, 3, 3, 1],
      ]);
    },
  ],
  race: [
    "#4b6fae",
    (x) => {
      R(x, [
        ["#6b4423", 2, 1, 1, 15],
        ["#8a5a30", 3, 1, 1, 15],
      ]);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 5; i++)
          R(x, [
            [(i + j) % 2 ? "#111" : "#f4f4f4", 4 + i * 2, 2 + j * 2, 2, 2],
          ]);
    },
  ],
};
export const icon = (k) => {
  const c = C(16, 16, (x) => {
    const r = rng(9 + k.length * 7);
    x.fillStyle = ICO[k][0];
    x.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = r() < 0.5 ? "#ffffff18" : "#00000018";
      x.fillRect((r() * 16) | 0, (r() * 16) | 0, 1, 1);
    }
    ICO[k][1](x);
  });
  return c.toDataURL();
};
// textury do CSS a velkost jedneho bodu menu tak, aby vychadzal na cele body obrazovky
export function pixelCss() {
  const s = document.documentElement.style,
    u = (c) => `url(${c.toDataURL()})`;
  s.setProperty(
    "--stone",
    u(noise(16, 5, ["#7c7c7e", "#767678", "#707072", "#6a6a6c", "#838385"])),
  );
  s.setProperty(
    "--sel",
    u(noise(16, 8, ["#6b83b4", "#657cab", "#5f75a2", "#728bbd"])),
  );
  s.setProperty(
    "--grass",
    u(noise(16, 11, ["#5f9a41", "#588f3c", "#528637", "#68a548"])),
  );
  s.setProperty(
    "--earth",
    u(
      noise(
        16,
        21,
        ["#6e4d33", "#634530", "#7a573b", "#573c29", "#80603f"],
        (x, r) => {
          for (let i = 0; i < 5; i++) {
            const a = (r() * 14) | 0,
              b = (r() * 14) | 0;
            x.fillStyle = "#26221f";
            x.fillRect(a, b, 2, 1);
            x.fillRect(a + 1, b + 1, 1, 1);
            x.fillStyle = "#8d8a86";
            x.fillRect((r() * 16) | 0, (r() * 16) | 0, 1, 1);
          }
        },
      ),
    ),
  );
  const size = () => {
    const d = devicePixelRatio || 1,
      W = innerWidth * d,
      H = innerHeight * d,
      k = Math.max(
        1,
        Math.min(
          Math.floor(H / 250),
          Math.max(
            Math.floor(Math.min(W / 540, H / 300)),
            Math.min(Math.ceil(1.5 * d), Math.floor(W / 392)),
          ),
        ),
      );
    s.setProperty("--u", k / d + "px");
    document.documentElement.classList.toggle("nar", W / k < 540);
  };
  size();
  addEventListener("resize", size);
}
export const SPLASH = [
  "Teraz aj so saltom!",
  "68 skrytých skokov!",
  "Bez plotov na ceste!",
  "Mierka naozaj 1:1!",
  "Cez Cigeľ do kopca!",
  "Handlovka 1.3 ešte ide!",
  "Zámok už má stromy!",
  "Koš nie je na odpadky!",
  "Tráva je všade!",
  "Pozor na retardéry!",
  "Bryndzové halušky!",
  "Hore Nitrou!",
  "Turbo pod Shiftom!",
  "Stlač F a vyskoč!",
  "Sto percent uhlia!",
  "Pozdrav zo Sebedražia!",
];
