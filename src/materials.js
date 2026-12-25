// Spolocne uniformy, textury a proceduralny atlas fasad.
import * as THREE from "three";
export const G = {
  uTime: { value: 0 },
  uWet: { value: 0 },
  uSnow: { value: 0 },
  uNight: { value: 0 },
  uWind: { value: 1 },
};
const loader = new THREE.TextureLoader(),
  cache = {};
export function tex(n, srgb) {
  if (cache[n]) return cache[n];
  const t = loader.load(`/tex/${n}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return (cache[n] = t);
}
export function patch(m, key, u, s) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vW,vWN,vVP;uniform float uTime,uWind;${s.vp || ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${s.pre || ""}`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>\n vec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp4=instanceMatrix*wp4;\n#endif\n vW=(modelMatrix*wp4).xyz; vVP=mvPosition.xyz; vWN=normalize(mat3(modelMatrix)*${m.isMeshBasicMaterial ? "vec3(normal)" : "objectNormal"});${s.vs || ""}`,
      );
    let f = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vW,vWN,vVP;uniform float uTime,uWet,uSnow,uNight;\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}\n${s.fp || ""}`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n${s.map || ""}`,
      );
    if (s.rough)
      f = f.replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>\n${s.rough}`,
      );
    if (s.normal)
      f = f.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${s.normal}`,
      );
    if (s.emis)
      f = f.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${s.emis}`,
      );
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key;
  return m;
}
export const TBN = `vec3 bump(vec3 N,vec2 uv,vec2 n){vec3 a=dFdx(vVP),b=dFdy(vVP);vec2 s=dFdx(uv),t=dFdy(uv);vec3 T=a*t.y-b*s.y,B=-a*t.x+b*s.x;float d=max(dot(T,T),dot(B,B));float k=d>0.?inversesqrt(d):0.;return normalize(T*k*n.x+B*k*n.y+N);}`;

const SZ = 512,
  NL = 30;
export function facades() {
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = c.height = SZ;
    return c.getContext("2d", { willReadFrequently: true });
  };
  const A = mk(),
    P = mk(),
    H = mk(),
    W = mk(),
    R = mk(),
    da = new Uint8Array(SZ * SZ * 4 * NL),
    db = new Uint8Array(SZ * SZ * 4 * NL);
  const f = (c, s, x, y, w, h) => {
      c.fillStyle = s;
      c.fillRect(x * SZ, y * SZ, w * SZ, h * SZ);
    },
    gray = (v) => {
      v = Math.round(v * 255);
      return `rgb(${v},${v},${v})`;
    };
  let sd = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const noise = (c, n, a, s = 1) => {
    for (let i = 0; i < n; i++) {
      const v = rnd() < 0.5 ? 0 : 255;
      c.fillStyle = `rgba(${v},${v},${v},${a * rnd()})`;
      const w = (1 + rnd() * 5) * s;
      c.fillRect(rnd() * SZ, rnd() * SZ, w, w * (0.4 + rnd()));
    }
  };
  const base = (col, paint = 1, r = 0.92) => {
    f(A, col, 0, 0, 1, 1);
    f(P, gray(paint), 0, 0, 1, 1);
    f(H, gray(0.5), 0, 0, 1, 1);
    f(W, "#000", 0, 0, 1, 1);
    f(R, gray(r), 0, 0, 1, 1);
  };
  const win = (x, y, w, h, o = {}) => {
    // x,y lavy horny roh, jednotky dlazdice
    const fr = o.fr ?? 0.018,
      fc = o.fc || "#f1efe9";
    if (o.trim) {
      f(A, o.trim, x - 0.035, y - 0.035, w + 0.07, h + 0.07);
      f(P, gray(0.15), x - 0.035, y - 0.035, w + 0.07, h + 0.07);
      f(H, gray(0.62), x - 0.035, y - 0.035, w + 0.07, h + 0.07);
    }
    f(H, gray(0.2), x, y, w, h);
    f(P, "#000", x, y, w, h);
    f(A, fc, x, y, w, h);
    f(R, gray(0.45), x, y, w, h);
    f(H, gray(0.3), x, y, w, h);
    const n = o.n || 2,
      pw = (w - fr * (n + 1)) / n;
    for (let i = 0; i < n; i++) {
      const px = x + fr + i * (pw + fr),
        py = y + fr,
        ph = h - 2 * fr,
        g = A.createLinearGradient(0, py * SZ, 0, (py + ph) * SZ);
      g.addColorStop(0, "#26323a");
      g.addColorStop(0.6, "#3c4a52");
      g.addColorStop(1, "#1d262b");
      A.fillStyle = g;
      A.fillRect(px * SZ, py * SZ, pw * SZ, ph * SZ);
      if (o.cur !== 0) {
        A.fillStyle = "rgba(225,222,210,.32)";
        A.fillRect(px * SZ, py * SZ, pw * SZ * (i ? 0.16 : 0.34), ph * SZ);
        if (i)
          A.fillRect((px + pw * 0.66) * SZ, py * SZ, pw * SZ * 0.34, ph * SZ);
      }
      f(W, "#fff", px, py, pw, ph);
      f(R, gray(0.07), px, py, pw, ph);
      f(H, gray(0.18), px, py, pw, ph);
    }
    if (o.sill !== 0) {
      f(A, o.sc || "#b9b6ae", x - 0.02, y + h, w + 0.04, 0.02);
      f(H, gray(0.8), x - 0.02, y + h, w + 0.04, 0.02);
      f(P, "#000", x - 0.02, y + h, w + 0.04, 0.02);
      A.fillStyle = "rgba(0,0,0,.16)";
      A.fillRect(
        (x - 0.01) * SZ,
        (y + h + 0.02) * SZ,
        (w + 0.02) * SZ,
        0.02 * SZ,
      );
    }
  };
  const img = (n) =>
    new Promise((r) => {
      const i = new Image();
      i.onload = () => r(i);
      i.onerror = () => r(null);
      i.src = `/tex/${n}.jpg`;
    });
  // brizolit: hruba skrabana omietka so sludou
  const briz = () => {
    base("#dcd6c8", 0.85, 0.96);
    noise(A, 16000, 0.17, 0.7);
    noise(H, 14000, 0.5, 0.7);
    A.fillStyle = "rgba(255,255,255,.5)";
    for (let i = 0; i < 500; i++) A.fillRect(rnd() * SZ, rnd() * SZ, 1.5, 1.5);
  };
  const L = [
    () => {
      base("#f4f2ee");
      noise(A, 2600, 0.05);
      noise(H, 4000, 0.16);
    },
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      win(0.3, 0.24, 0.4, 0.44, { trim: "#fbfaf6" });
    },
    () => {
      base("#efeeea");
      noise(A, 1200, 0.04);
      f(H, gray(0.3), 0, 0, 1, 0.012);
      f(H, gray(0.3), 0, 0, 0.01, 1);
      f(A, "rgba(0,0,0,.14)", 0, 0, 1, 0.01);
      f(A, "rgba(0,0,0,.1)", 0, 0, 0.008, 1);
      win(0.17, 0.22, 0.66, 0.5, { n: 3 });
    },
    () => {
      base("#8f8d88", 0.3);
      noise(A, 3000, 0.09);
      noise(H, 3000, 0.2);
      f(H, gray(0.8), 0, 0, 1, 0.05);
      for (const x of [0.12, 0.62]) win(x, 0.35, 0.26, 0.3, { n: 1, cur: 0 });
    },
    () => {
      base("#e9e7e2", 0.9, 0.7);
      f(A, "#ffffff", 0, 0, 1, 0.2);
      f(H, gray(0.8), 0, 0, 1, 0.2);
      f(P, "#fff", 0, 0, 1, 0.2);
      win(0.03, 0.25, 0.94, 0.7, {
        n: 3,
        cur: 0,
        sill: 0,
        fr: 0.02,
        fc: "#4b5157",
      });
    },
    () => {
      base("#d9dcdd", 0.8, 0.5);
      for (let i = 0; i < 24; i++) {
        f(H, gray(0.75), i / 24, 0, 0.5 / 24, 1);
        f(A, "rgba(0,0,0,.1)", (i + 0.5) / 24, 0, 0.5 / 24, 1);
      }
      win(0.06, 0.16, 0.88, 0.16, { n: 4, cur: 0, fr: 0.01 });
    },
    () => {
      base("#ece9e2", 0.8);
      noise(A, 1500, 0.06);
      f(A, "#c9ccce", 0.1, 0.14, 0.8, 0.86);
      f(P, gray(0.55), 0.1, 0.14, 0.8, 0.86);
      f(R, gray(0.5), 0.1, 0.14, 0.8, 0.86);
      f(H, gray(0.35), 0.1, 0.14, 0.8, 0.86);
      for (let i = 0; i < 6; i++) {
        f(H, gray(0.2), 0.1, 0.14 + i * 0.143, 0.8, 0.012);
        f(A, "rgba(0,0,0,.25)", 0.1, 0.14 + i * 0.143, 0.8, 0.01);
      }
    },
    () => {
      base("#f5f2ea");
      noise(A, 1500, 0.05);
      const pth = (c) => {
        c.beginPath();
        c.moveTo(0.38 * SZ, 0.8 * SZ);
        c.lineTo(0.38 * SZ, 0.3 * SZ);
        c.arc(0.5 * SZ, 0.3 * SZ, 0.12 * SZ, Math.PI, 0);
        c.lineTo(0.62 * SZ, 0.8 * SZ);
        c.closePath();
      };
      for (const [c, s, l] of [
        [A, "#cfc9ba", 26],
        [P, "#000", 26],
        [H, gray(0.75), 26],
      ]) {
        pth(c);
        c.strokeStyle = s;
        c.lineWidth = l;
        c.stroke();
      }
      for (const [c, s] of [
        [A, "#2b3440"],
        [P, "#000"],
        [H, gray(0.2)],
        [W, "#fff"],
        [R, gray(0.12)],
      ]) {
        pth(c);
        c.fillStyle = s;
        c.fill();
      }
      A.strokeStyle = "#555";
      A.lineWidth = 3;
      for (let i = 1; i < 6; i++) {
        A.beginPath();
        A.moveTo(0.38 * SZ, (0.25 + i * 0.09) * SZ);
        A.lineTo(0.62 * SZ, (0.25 + i * 0.09) * SZ);
        A.stroke();
      }
    },
    () => {
      base("#f3efe6");
      noise(A, 1800, 0.05);
      f(H, gray(0.75), 0, 0, 1, 0.07);
      f(A, "#fff", 0, 0, 1, 0.06);
      f(H, gray(0.62), 0, 0.07, 0.08, 0.93);
      f(A, "rgba(255,255,255,.6)", 0, 0.07, 0.08, 0.93);
      win(0.32, 0.24, 0.4, 0.52, { trim: "#ffffff" });
      f(A, "#fff", 0.28, 0.13, 0.48, 0.05);
      f(H, gray(0.85), 0.28, 0.13, 0.48, 0.05);
      f(P, gray(0.1), 0.28, 0.13, 0.48, 0.05);
    },
    (i) => {
      base("#b5624a", 0.75, 0.8);
      if (i.roof) {
        A.drawImage(i.roof, 0, 0, SZ, SZ);
        A.globalCompositeOperation = "saturation";
        A.fillStyle = "hsl(0,0%,50%)";
        A.globalAlpha = 0.75;
        A.fillRect(0, 0, SZ, SZ);
        A.globalAlpha = 1;
        A.globalCompositeOperation = "lighter";
        A.fillStyle = "rgb(88,88,88)";
        A.fillRect(0, 0, SZ, SZ);
        A.globalCompositeOperation = "source-over";
      }
      for (let k = 0; k < 6; k++)
        for (let j = 0; j < 8; j++) {
          const g = H.createLinearGradient(
            (k / 6) * SZ,
            0,
            ((k + 1) / 6) * SZ,
            0,
          );
          g.addColorStop(0, gray(0.2));
          g.addColorStop(0.5, gray(0.85));
          g.addColorStop(1, gray(0.2));
          H.fillStyle = g;
          H.fillRect((k / 6) * SZ, (j / 8) * SZ, SZ / 6, SZ / 8);
          H.fillStyle = "rgba(0,0,0,.55)";
          H.fillRect((k / 6) * SZ, (j / 8) * SZ, SZ / 6, SZ / 60);
          if (!i.roof) {
            A.fillStyle = "rgba(0,0,0,.35)";
            A.fillRect((k / 6) * SZ, (j / 8) * SZ, SZ / 6, SZ / 70);
          }
        }
    },
    () => {
      base("#77787a", 0.5, 0.96);
      noise(A, 9000, 0.12);
      noise(H, 6000, 0.2);
      for (let i = 0; i < 4; i++) {
        f(H, gray(0.66), i / 4, 0, 0.012, 1);
        f(A, "rgba(0,0,0,.16)", i / 4, 0, 0.008, 1);
      }
    },
    () => {
      base("#c4c8cb", 0.9, 0.42);
      noise(A, 1200, 0.05);
      for (let i = 0; i < 8; i++) {
        f(H, gray(0.95), i / 8, 0, 0.022, 1);
        f(A, "rgba(0,0,0,.16)", i / 8 + 0.022, 0, 0.012, 1);
      }
    },
    () => {
      base("#cfc6b4", 0.8, 0.95);
      for (let j = 0; j < 8; j++)
        for (let i = -1; i < 5; i++) {
          const x = i / 4 + (j & 1) / 8 + (rnd() - 0.5) * 0.02,
            w = 0.245 - rnd() * 0.02,
            v = Math.floor(170 + rnd() * 62);
          f(
            H,
            gray(0.55 + rnd() * 0.25),
            x + 0.006,
            j / 8 + 0.008,
            w - 0.008,
            0.112,
          );
          f(
            A,
            `rgb(${v},${v - 8},${v - 24})`,
            x + 0.004,
            j / 8 + 0.006,
            w,
            0.117,
          );
        }
      noise(A, 5000, 0.1);
    },
    () => {
      base("#e9dfca", 0.85);
      noise(A, 4000, 0.08);
      noise(H, 2500, 0.12);
      const ar = (c, s, o, l) => {
        c.beginPath();
        c.moveTo((0.36 - o) * SZ, 0.78 * SZ);
        c.lineTo((0.36 - o) * SZ, 0.4 * SZ);
        c.quadraticCurveTo(
          (0.38 - o) * SZ,
          0.24 * SZ,
          0.5 * SZ,
          (0.17 - o) * SZ,
        );
        c.quadraticCurveTo(
          (0.62 + o) * SZ,
          0.24 * SZ,
          (0.64 + o) * SZ,
          0.4 * SZ,
        );
        c.lineTo((0.64 + o) * SZ, 0.78 * SZ);
        c.closePath();
        c.fillStyle = s;
        c.fill();
      };
      ar(A, "#b8ab90", 0.035);
      ar(P, "#000", 0.035);
      ar(H, gray(0.8), 0.035);
      ar(A, "#27313a", 0);
      ar(H, gray(0.15), 0);
      ar(W, "#fff", 0);
      ar(R, gray(0.1), 0);
      f(A, "#a89c84", 0.49, 0.18, 0.02, 0.6);
      f(H, gray(0.7), 0.49, 0.18, 0.02, 0.6);
      f(W, "#000", 0.49, 0.18, 0.02, 0.6);
      f(A, "#a89c84", 0.36, 0.42, 0.28, 0.02);
      f(W, "#000", 0.36, 0.42, 0.28, 0.02);
    },
    () => {
      base("#8d8a84", 0.25, 0.95);
      noise(A, 7000, 0.12);
      noise(H, 6000, 0.3);
    },
    () => {
      base("#8a6a4a", 0.6, 0.9);
      for (let i = 0; i < 12; i++) {
        const v = 0.8 + rnd() * 0.35;
        f(
          A,
          `rgb(${(138 * v) | 0},${(106 * v) | 0},${(76 * v) | 0})`,
          i / 12,
          0,
          1 / 12,
          1,
        );
        f(H, gray(0.2), i / 12, 0, 0.01, 1);
        f(A, "rgba(0,0,0,.4)", i / 12, 0, 0.006, 1);
      }
      noise(A, 2500, 0.1);
    },
    // 16 moderne okno: antracitovy ram, bez sambrany
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      win(0.24, 0.2, 0.52, 0.5, { fc: "#3b3e42", sc: "#8d9094" });
    },
    // 17 starsi dom: brizolit a hnede drevene okno so svetlym pasom
    () => {
      briz();
      f(A, "#f6f2e8", 0.25, 0.19, 0.5, 0.54);
      f(P, gray(0.35), 0.25, 0.19, 0.5, 0.54);
      f(H, gray(0.62), 0.25, 0.19, 0.5, 0.54);
      win(0.3, 0.24, 0.4, 0.44, { fc: "#6a4630", sc: "#9a948a", fr: 0.022 });
    },
    // 18 okno so stiahnutou roletou do polovice
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      win(0.27, 0.22, 0.46, 0.47, { fc: "#f4f4f2" });
      const h = 0.17;
      f(A, "#dcd9d0", 0.285, 0.235, 0.43, h);
      f(H, gray(0.5), 0.285, 0.235, 0.43, h);
      f(W, "#000", 0.285, 0.235, 0.43, h);
      f(R, gray(0.7), 0.285, 0.235, 0.43, h);
      for (let i = 0; i < 8; i++) {
        f(A, "rgba(0,0,0,.2)", 0.285, 0.235 + (i * h) / 8, 0.43, 0.004);
        f(H, gray(0.35), 0.285, 0.235 + (i * h) / 8, 0.43, 0.005);
      }
    },
    // 19 vchodove dvere
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      f(A, "#e9e6de", 0.27, 0.22, 0.46, 0.78);
      f(P, gray(0.2), 0.27, 0.22, 0.46, 0.78);
      f(H, gray(0.62), 0.27, 0.22, 0.46, 0.78);
      f(A, "#5d3f2c", 0.31, 0.26, 0.27, 0.74);
      f(P, "#000", 0.31, 0.26, 0.38, 0.74);
      f(H, gray(0.3), 0.31, 0.26, 0.38, 0.74);
      f(R, gray(0.5), 0.31, 0.26, 0.38, 0.74);
      for (const [x, y, w, h] of [
        [0.345, 0.3, 0.2, 0.26],
        [0.345, 0.62, 0.2, 0.3],
      ]) {
        f(A, "#4a3122", x, y, w, h);
        f(H, gray(0.18), x, y, w, h);
        f(A, "#6b4a35", x + 0.015, y + 0.015, w - 0.03, h - 0.03);
      }
      for (const [x, y, w, h] of [
        [0.375, 0.325, 0.14, 0.2],
        [0.6, 0.29, 0.08, 0.66],
      ]) {
        f(A, "#33424a", x, y, w, h);
        f(W, "#fff", x, y, w, h);
        f(R, gray(0.1), x, y, w, h);
      }
      f(A, "#d8d8d4", 0.555, 0.6, 0.012, 0.07);
      f(H, gray(0.9), 0.555, 0.6, 0.012, 0.07);
      f(A, "#e8e4d4", 0.755, 0.34, 0.04, 0.07);
      f(H, gray(0.95), 0.755, 0.34, 0.04, 0.07);
      f(P, "#000", 0.755, 0.34, 0.04, 0.07);
      f(W, "#fff", 0.755, 0.34, 0.04, 0.07);
    },
    // 20 garazova brana v dome
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      const x = 0.09,
        y = 0.2,
        w = 0.82,
        h = 0.8;
      f(A, "#8a5a3c", x, y, w, h);
      f(P, "#000", x, y, w, h);
      f(H, gray(0.28), x, y, w, h);
      f(R, gray(0.55), x, y, w, h);
      for (let i = 0; i < 5; i++)
        for (let k = 0; k < 4; k++) {
          const a = x + 0.015 + (k * (w - 0.02)) / 4,
            b = y + 0.02 + (i * h) / 5;
          f(H, gray(0.45), a, b, w / 4 - 0.025, h / 5 - 0.035);
          f(A, "rgba(255,255,255,.07)", a, b, w / 4 - 0.025, h / 5 - 0.035);
          f(A, "rgba(0,0,0,.3)", a, b + h / 5 - 0.035, w / 4 - 0.025, 0.007);
        }
      f(A, "#cfcac0", x - 0.02, y - 0.03, w + 0.04, 0.03);
      f(H, gray(0.7), x - 0.02, y - 0.03, w + 0.04, 0.03);
    },
    // 21 balkonove dvere s oknom
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      win(0.24, 0.2, 0.26, 0.8, { n: 1, sill: 0 });
      win(0.5, 0.2, 0.28, 0.44, { n: 1 });
    },
    // 22 male okno (kupelna, spajza)
    () => {
      base("#f4f2ee");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      win(0.39, 0.26, 0.22, 0.24, { n: 1, cur: 0 });
    },
    // 23 brizolit
    () => briz(),
    // 24 neomietnuta tehla
    () => {
      base("#b0714f", 0.25, 0.95);
      for (let j = 0; j < 26; j++)
        for (let i = -1; i < 10; i++) {
          const v = 0.78 + rnd() * 0.42;
          f(
            A,
            `rgb(${(178 * v) | 0},${(104 * v) | 0},${(70 * v) | 0})`,
            (i + (j & 1) / 2) / 10 + 0.004,
            j / 26 + 0.004,
            0.092,
            1 / 26 - 0.008,
          );
        }
      for (let j = 0; j < 27; j++) {
        f(A, "#b9b2a4", 0, j / 26 - 0.004, 1, 0.008);
        f(H, gray(0.25), 0, j / 26 - 0.004, 1, 0.008);
      }
      noise(A, 2500, 0.1);
    },
    // 25 vchod do bytovky
    () => {
      base("#cfccc4", 0.4);
      noise(A, 1500, 0.05);
      win(0.08, 0.06, 0.84, 0.94, {
        n: 3,
        cur: 0,
        sill: 0,
        fr: 0.03,
        fc: "#7b8084",
      });
      f(A, "#7b8084", 0.08, 0.3, 0.84, 0.025);
      f(W, "#000", 0.08, 0.3, 0.84, 0.025);
    },
    // 26 solarny panel
    () => {
      base("#ffffff", 1, 0.2);
      f(A, "#c9d2e6", 0, 0, 1, 1);
      for (let i = 0; i < 7; i++) {
        f(A, "rgba(255,255,255,.7)", i / 6 - 0.004, 0, 0.007, 1);
        f(A, "rgba(255,255,255,.7)", 0, i / 6 - 0.003, 1, 0.006);
      }
      f(A, "#fff", 0, 0, 0.025, 1);
      f(A, "#fff", 0, 0, 1, 0.02);
    },
    // 27 zateplena bytovka: siroke okno a uzke okno vedla
    () => {
      base("#f2f1ed");
      noise(A, 900, 0.03);
      f(A, "rgba(0,0,0,.07)", 0, 0, 1, 0.006);
      win(0.1, 0.25, 0.44, 0.46, { n: 2, fc: "#f6f6f4", sc: "#d9d9d6" });
      win(0.67, 0.25, 0.2, 0.46, { n: 1, fc: "#f6f6f4", sc: "#d9d9d6" });
    },
    // 28 stresne okno
    () => {
      base("#4a4d50", 0, 0.5);
      win(0.07, 0.05, 0.86, 0.9, { n: 1, cur: 0, sill: 0, fc: "#5a5d60" });
    },
    // 29 hnede okno s otvorenymi okenicami
    () => {
      base("#f6f3ec");
      noise(A, 1500, 0.04);
      noise(H, 2500, 0.1);
      for (const x of [0.13, 0.7]) {
        f(A, "#6a3a22", x, 0.22, 0.17, 0.48);
        f(P, "#000", x, 0.22, 0.17, 0.48);
        f(H, gray(0.8), x, 0.22, 0.17, 0.48);
        for (let i = 0; i < 9; i++)
          f(A, "rgba(0,0,0,.35)", x + 0.02, 0.25 + i * 0.048, 0.13, 0.012);
      }
      win(0.31, 0.22, 0.38, 0.48, { fc: "#5b3420", sc: "#a5714f", cur: 0 });
    },
  ];
  return img("clay_roof_tiles_02_Diffuse").then((roof) => {
    L.forEach((fn, l) => {
      fn({ roof });
      const a = A.getImageData(0, 0, SZ, SZ).data,
        p = P.getImageData(0, 0, SZ, SZ).data,
        h = H.getImageData(0, 0, SZ, SZ).data,
        w = W.getImageData(0, 0, SZ, SZ).data,
        r = R.getImageData(0, 0, SZ, SZ).data;
      if (l > 8 && l < 12) {
        // stresne krytiny: neutralna siva so stalou svetlostou, farbu dava snimka
        let m = 0;
        for (let k = 0; k < a.length; k += 16)
          m += ((a[k] + a[k + 1] + a[k + 2]) / 765) ** 2.2;
        const q = ((0.5 * a.length) / 16 / m) ** (1 / 2.2);
        for (let k = 0; k < a.length; k += 4) {
          const g = (a[k] + a[k + 1] + a[k + 2]) / 3;
          for (let c = 0; c < 3; c++)
            a[k + c] = Math.min(255, (g + (a[k + c] - g) * 0.35) * q);
          p[k] = 255;
        }
      }
      let o = l * SZ * SZ * 4;
      for (let y = 0; y < SZ; y++) {
        const sy = SZ - 1 - y,
          up = ((sy - 1 + SZ) % SZ) * SZ,
          dn = ((sy + 1) % SZ) * SZ,
          rw = sy * SZ;
        for (let x = 0; x < SZ; x++, o += 4) {
          const k = (rw + x) * 4;
          da[o] = a[k];
          da[o + 1] = a[k + 1];
          da[o + 2] = a[k + 2];
          da[o + 3] = p[k];
          const nx =
              (h[(rw + ((x + SZ - 1) % SZ)) * 4] -
                h[(rw + ((x + 1) % SZ)) * 4]) *
              0.9,
            ny = (h[(dn + x) * 4] - h[(up + x) * 4]) * 0.9;
          db[o] = r[k];
          db[o + 1] = w[k];
          db[o + 2] = Math.max(0, Math.min(255, 128 + nx));
          db[o + 3] = Math.max(0, Math.min(255, 128 + ny));
        }
      }
    });
    const T = (d, s) => {
      const t = new THREE.DataArrayTexture(d, SZ, SZ, NL);
      t.format = THREE.RGBAFormat;
      t.type = THREE.UnsignedByteType;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      if (s) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      t.onUpdate = () => {
        t.image.data = null;
        t.onUpdate = null;
      };
      return t;
    };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    return patch(
      m,
      "facade",
      { tFa: { value: T(da, true) }, tFb: { value: T(db, false) } },
      {
        vp: "attribute vec4 aC;attribute vec4 aL;varying vec3 vC;flat varying vec2 vL;varying vec2 vU;",
        vs: "vC=aC.rgb;vL=aL.xy;vU=uv;",
        fp: `uniform highp sampler2DArray tFa,tFb;varying vec3 vC;flat varying vec2 vL;varying vec2 vU;vec4 fb;${TBN}`,
        map: "vec4 fa=texture(tFa,vec3(vU,vL.x));fb=texture(tFb,vec3(vU,vL.x));vec3 pc=pow(vC,vec3(2.2));diffuseColor.rgb=fa.rgb*mix(vec3(1.),pc,fa.a);float grime=vn(vW.xz*.7+vW.y*.35);diffuseColor.rgb*=.86+.2*grime;float sn=uSnow*smoothstep(.45,.75,vWN.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.96),sn);diffuseColor.rgb*=mix(1.,.8,uWet*(1.-sn));",
        rough:
          "roughnessFactor=mix(fb.r,.9,sn);roughnessFactor*=mix(1.,.6,uWet);metalnessFactor=fb.g*.55;",
        normal:
          "normal=bump(normal,vU,(fb.ba*2.-1.)*(1.-sn)*smoothstep(260.,40.,length(vVP)));",
        emis: "float lh=h21(floor(vU)+vL.y*7.31+vL.x);float on=step(lh,.34)*fb.g*uNight;totalEmissiveRadiance+=on*mix(vec3(1.,.66,.32),vec3(.75,.85,1.),step(lh,.05))*1.5;",
      },
    );
  });
}
export function paving() {
  const S = 256,
    c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#77736c";
  g.fillRect(0, 0, S, S);
  for (let j = 0; j < 8; j++)
    for (let i = -1; i < 4; i++) {
      const v = (150 + Math.random() * 42) | 0;
      g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      g.fillRect(
        ((i + (j & 1) / 2) * S) / 4 + 1.5,
        (j * S) / 8 + 1.5,
        S / 4 - 3,
        S / 8 - 3,
      );
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
