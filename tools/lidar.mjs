// Budovy z laseroveho skenovania (LLS: UGKK SR, obrysy Freemap roof-trace): obrys strechy, vyska hrebena a tvar strechy v metroch hry.
import fs from 'node:fs';
export function lidar(X, Z, box) {
  const out = []; let fi = 0;
  for (const f of fs.readdirSync('data/raw/lidar').filter(f => f.endsWith('.osm')).sort()) {
    fi++; const s = fs.readFileSync('data/raw/lidar/' + f, 'utf8'), N = new Map(), use = new Map(), W = new Map();
    for (const m of s.matchAll(/<node id='(-?\d+)' lat='([\d.]+)' lon='([\d.]+)'/g)) { const x = X(+m[3]), z = Z(+m[2]); if (x > box[0] && x < box[1] && z > box[2] && z < box[3]) N.set(m[1], [x, z]); }
    const tags = b => Object.fromEntries([...b.matchAll(/<tag k='([^']+)' v='([^']*)'/g)].map(m => [m[1], m[2]]));
    for (const m of s.matchAll(/<way id='(-?\d+)'>([\s\S]*?)<\/way>/g)) { const r = [...m[2].matchAll(/ref='(-?\d+)'/g)].map(q => q[1]); if (r.some(q => !N.has(q))) continue; W.set(m[1], { r, t: tags(m[2]), id: fi * 1e6 - m[1] }); for (let i = 1; i < r.length; i++) { const k = r[i - 1] < r[i] ? r[i - 1] + r[i] : r[i] + r[i - 1]; use.set(k, (use.get(k) || 0) + 1); } }
    const push = (w, t, inn) => { const o = w.r.map(q => N.get(q)), sh = []; for (let i = 1; i < w.r.length; i++) { const a = w.r[i - 1], b = w.r[i]; sh.push(use.get(a < b ? a + b : b + a) > 1 ? 1 : 0); } let A = 0, cx = 0, cz = 0; for (let i = 1; i < o.length; i++) { const k = o[i - 1][0] * o[i][1] - o[i][0] * o[i - 1][1]; A += k; cx += (o[i - 1][0] + o[i][0]) * k; cz += (o[i - 1][1] + o[i][1]) * k; } if (Math.abs(A) < 6) return; out.push({ id: w.id, o, inn, sh, A: Math.abs(A / 2), cx: cx / 3 / A, cz: cz / 3 / A, h: +t.height || 0, rs: t['roof:shape'] || '', rh: +t['roof:height'] || 0, ro: t['roof:orientation'] || '' }); };
    const rel = new Set(); for (const m of s.matchAll(/<relation id='(-?\d+)'>([\s\S]*?)<\/relation>/g)) { const t = tags(m[2]), M = [...m[2].matchAll(/ref='(-?\d+)' role='(\w*)'/g)], O = M.filter(q => q[2] !== 'inner').map(q => W.get(q[1])).filter(Boolean), I = M.filter(q => q[2] === 'inner').map(q => W.get(q[1])).filter(Boolean); for (const w of [...O, ...I]) rel.add(w); for (const w of O) push(w, t, I.map(q => q.r.map(k => N.get(k)))); }
    for (const w of W.values()) if (!rel.has(w) && w.t.building) push(w, w.t, []);
  }
  return out;
}
// kde lezi obrys vzhladom na budovy z mapy: vrati [budova, podiel plochy]
export function owner(l, near, inside) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of l.o) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const c = new Map(); let n = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = x0 + (x1 - x0) * (i + .5) / 6, z = z0 + (z1 - z0) * (j + .5) / 6; if (!inside(l.o, x, z)) continue; n++; for (const b of near(x, z)) if (inside(b.o, x, z)) { c.set(b, (c.get(b) || 0) + 1); break; } }
  let B = null, m = 0; for (const [b, k] of c) if (k > m) { m = k; B = b; } return [B, n ? m / n : 0];
}
