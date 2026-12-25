// Hra viacerych cez WebSocket server hry.
import * as THREE from "three";
export class Net {
  constructor(g) {
    this.g = g;
    this.o = new Map();
    this.id = 0;
    this.t = 0;
  }
  connect(host, room, me) {
    return new Promise((ok, no) => {
      this.close();
      let u;
      try {
        const h = (host || location.hostname)
          .trim()
          .replace(/^\w+:\/\//, "")
          .replace(/\/.*$/, "");
        u = new WebSocket(`ws://${h.includes(":") ? h : h + ":8090"}/ws`);
      } catch (e) {
        return no(new Error("Neplatná adresa."));
      }
      const T = setTimeout(() => {
        u.close();
        no(
          new Error(
            "Server neodpovedá. Skontroluj adresu a či kamarát spustil hru.",
          ),
        );
      }, 6000);
      u.onopen = () => u.send(JSON.stringify({ t: "join", room, me }));
      u.onerror = () => {
        clearTimeout(T);
        no(
          new Error(
            "Nepodarilo sa pripojiť. Skontroluj adresu a či server beží.",
          ),
        );
      };
      u.onclose = () => {
        if (this.ws === u) {
          this.ws = null;
          this.wipe();
          this.g.toast?.("Spojenie so serverom sa prerušilo.");
        }
      };
      u.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t === "hi") {
          clearTimeout(T);
          this.ws = u;
          this.id = m.id;
          this.room = m.room;
          this.host = m.host;
          for (const p of m.players) this.add(p);
          ok(m);
        } else this.on(m);
      };
    });
  }
  wipe() {
    for (const p of this.o.values()) {
      this.g.scene.remove(p.root);
      p.tag.remove();
    }
    this.o.clear();
  }
  close() {
    const w = this.ws;
    this.ws = null;
    w?.close();
    this.wipe();
  }
  send(m) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  async add(p) {
    if (p.id === this.id || this.o.has(p.id)) return;
    const e = {
      id: p.id,
      me: p.me,
      root: new THREE.Group(),
      buf: [],
      tag: document.createElement("div"),
      mode: "",
    };
    e.tag.className = "tag";
    e.tag.textContent = p.me.name;
    document.getElementById("ui").append(e.tag);
    this.o.set(p.id, e);
    this.g.scene.add(e.root);
    try {
      e.car = await this.g.carModel(p.me.car, p.me.color, p.me.spz);
      e.person = await this.g.Person.load(p.me.sex);
      e.bike = this.g.bikeModel(p.me.color);
      e.moto = this.g.motoModel(p.me.color);
      for (const k of ["car", "bike", "moto"]) {
        e[k].visible = false;
        e.root.add(e[k]);
      }
      e.person.root.visible = false;
      e.root.add(e.person.root);
    } catch (x) {
      console.error(x);
    }
  }
  on(m) {
    if (m.t === "add") {
      this.add(m.p);
      this.g.toast(`${m.p.me.name} sa pripojil(a) do hry.`);
    } else if (m.t === "del") {
      const p = this.o.get(m.id);
      if (p) {
        this.g.scene.remove(p.root);
        p.tag.remove();
        this.o.delete(m.id);
        this.g.toast(`${p.me.name} odišiel(a) z hry.`);
      }
    } else if (m.t === "s") {
      const p = this.o.get(m.id);
      if (p) {
        p.buf.push({ at: performance.now(), s: m.s });
        if (p.buf.length > 12) p.buf.shift();
      }
    } else if (m.t === "chat") this.g.chat?.(m.n, m.x);
    else if (m.t === "race") this.g.netRace?.(m);
    else if (m.t === "host") {
      this.host = m.id;
    }
  }
  update(dt, st, cam) {
    if (!this.ws) return;
    this.t -= dt;
    if (this.t < 0 && st) {
      this.t = 1 / 14;
      this.send({ t: "s", s: st });
    }
    const now = performance.now() - 130,
      v = (this._v ||= new THREE.Vector3()),
      qa = (this._a ||= new THREE.Quaternion()),
      qb = (this._b ||= new THREE.Quaternion());
    for (const p of this.o.values()) {
      const b = p.buf;
      if (!b.length || !p.person) {
        p.tag.style.display = "none";
        continue;
      }
      let i = b.length - 1;
      while (i > 0 && b[i].at > now) i--;
      const A = b[i],
        B = b[Math.min(b.length - 1, i + 1)],
        t =
          B === A
            ? 0
            : Math.min(1.2, Math.max(0, (now - A.at) / (B.at - A.at))),
        a = A.s,
        c = B.s,
        m = c[8],
        L = (k) => a[k] + (c[k] - a[k]) * t,
        X = L(0),
        Y = L(1),
        Z = L(2);
      qa.set(a[3], a[4], a[5], a[6]);
      qb.set(c[3], c[4], c[5], c[6]);
      qa.slerp(qb, Math.min(1, t));
      p.pos = [X, Y, Z];
      p.car.visible = m === 2;
      p.bike.visible = m === 1;
      p.moto.visible = m === 3;
      p.person.root.visible = m !== 2;
      const o =
        m === 2 ? p.car : m === 1 ? p.bike : m === 3 ? p.moto : p.person.root;
      o.position.set(X, Y, Z);
      o.quaternion.copy(qa);
      const sp = c[7];
      if (m === 2)
        p.car.userData.wheels.forEach((w) => {
          w.sp.rotation.x += (sp / 0.32) * dt;
        });
      else if (m === 3) {
        const u = p.moto.userData,
          R = p.person.root;
        u.w1.rotation.x += (sp / 0.35) * dt;
        u.w2.rotation.x += (sp / 0.335) * dt;
        if (R.parent !== p.moto) p.moto.add(R);
        R.position.set(0, 0, 0);
        R.quaternion.identity();
        p.person.sit(
          this.g.Moto.prototype.pose.call({ up: sp > 6 ? 0.6 : 0 }),
          dt,
        );
      } else if (m === 1) {
        p.cr = (p.cr || 0) + sp * 0.8 * dt;
        p.bike.userData.cr.rotation.x = p.cr;
        const f = { o: p.bike, cr: p.cr };
        if (p.person.root.parent !== p.bike) {
          p.bike.add(p.person.root);
          p.person.root.position.set(0, 0, 0);
          p.person.root.quaternion.identity();
        }
        p.person.root.position.set(0, 0, 0);
        p.person.root.quaternion.identity();
        p.person.sit(this.g.Bike.prototype.pose.call(f), dt);
      }
      if (m === 0) {
        if (p.person.root.parent !== p.root) p.root.add(p.person.root);
        p.person.move(sp, dt);
      }
      v.set(X, Y + 2.1, Z).project(cam);
      const vis = v.z < 1 && cam.position.distanceTo(o.position) < 400;
      p.tag.style.display = vis ? "" : "none";
      if (vis)
        p.tag.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`;
    }
  }
}
