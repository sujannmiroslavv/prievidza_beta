// Sprava stvorcov s budovami okolo hraca.
import * as THREE from "three";
import { key } from "./world.js";
// mensie stvorce: menej sa kresli mimo zaberu aj do tienov
const S = 256;
export class City {
  constructor(scene, w, q, mat) {
    this.w = w;
    this.q = q;
    this.mat = mat;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.ch = new Map();
    this.wk = new Worker(new URL("./bworker.js", import.meta.url), {
      type: "module",
    });
    this.wk.onmessage = (e) => this.got(e.data);
    this.wk.onerror = (e) => console.error("bworker", e.message);
    this.busy = 0;
    for (const b of w.bld) {
      const a = Math.floor((b.x0 + b.x1) / 2 / S),
        c = Math.floor((b.z0 + b.z1) / 2 / S),
        k = key(a, c);
      let h = this.ch.get(k);
      if (!h)
        this.ch.set(
          k,
          (h = {
            k,
            x: (a + 0.5) * S,
            z: (c + 0.5) * S,
            list: [],
            big: 0,
            lod: -1,
            want: -1,
            mesh: null,
          }),
        );
      h.list.push(b);
      if (b.t === 6) h.big = 1;
    }
  }
  got(d) {
    this.busy--;
    const h = this.ch.get(d.id);
    if (h.want < 0) {
      h.lod = -1;
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d.P, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(d.N, 4, true));
    g.setAttribute("uv", new THREE.BufferAttribute(d.U, 2));
    g.setAttribute("aC", new THREE.BufferAttribute(d.C, 4, true));
    g.setAttribute("aL", new THREE.BufferAttribute(d.L, 4));
    g.setIndex(new THREE.BufferAttribute(d.I, 1));
    g.computeBoundingSphere();
    this.free(h);
    h.lod = d.lod;
    h.mesh = new THREE.Mesh(g, this.mat);
    h.mesh.position.set(h.x, 0, h.z);
    h.mesh.castShadow = h.mesh.receiveShadow = true;
    h.mesh.matrixAutoUpdate = false;
    h.mesh.updateMatrix();
    this.group.add(h.mesh);
  }
  free(h) {
    if (h.mesh) {
      this.group.remove(h.mesh);
      h.mesh.geometry.dispose();
      h.mesh = null;
    }
    h.lod = -1;
  }
  update(c) {
    const o = [];
    for (const h of this.ch.values()) {
      const d = Math.max(0, Math.hypot(h.x - c.x, h.z - c.z) - S * 0.7);
      const far = this.q.build * (h.big ? 4 : 1),
        near = h.big ? 1500 : this.q.bnear; // potialto ma kazdy dom vlastne okna, dvere a zlaby
      if (d > far * 1.15) {
        h.want = -1;
        if (h.mesh) this.free(h);
        continue;
      }
      if (d > far) continue;
      const lod =
        d < near || (h.lod === 0 && d < near * 1.15 + 30)
          ? 0
          : 1;
      h.want = lod;
      if (h.lod !== lod && h.req !== lod) o.push([d, h, lod]);
      if (h.lod === lod) h.req = -1;
    }
    o.sort((a, b) => a[0] - b[0]);
    for (const [, h, lod] of o) {
      if (this.busy >= 2) break;
      h.req = lod;
      this.busy++;
      this.wk.postMessage({ id: h.k, lod, ox: h.x, oz: h.z, list: h.list });
    }
    this.pending = o.length + this.busy;
  }
}
