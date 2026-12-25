// Volitelny rezim: fotorealisticke 3D dlazdice Google (vlastny API kluc hraca).
import * as THREE from "three";
export class GoogleWorld {
  constructor(g) {
    this.g = g;
  }
  async start(key) {
    const [{ TilesRenderer }, P, { DRACOLoader }] = await Promise.all([
      import("3d-tiles-renderer"),
      import("3d-tiles-renderer/plugins"),
      import("three/examples/jsm/loaders/DRACOLoader.js"),
    ]);
    const g = this.g,
      t = (this.t = new TilesRenderer());
    t.registerPlugin(
      new P.GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true }),
    );
    t.registerPlugin(
      new P.GLTFExtensionsPlugin({
        dracoLoader: new DRACOLoader().setDecoderPath("/draco/"),
      }),
    );
    t.setCamera(g.cam);
    t.setResolutionFromRenderer(g.cam, g.r);
    t.errorTarget = g.q.post > 1 ? 14 : 24;
    const enu = new THREE.Matrix4();
    t.ellipsoid.getEastNorthUpFrame(
      (g.w.lat0 * Math.PI) / 180,
      (g.w.lon0 * Math.PI) / 180,
      0,
      enu,
    );
    const m = new THREE.Matrix4()
      .makeBasis(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0, 1, 0),
      )
      .multiply(enu.invert());
    this.root = new THREE.Group();
    this.off = -313.5;
    this.root.position.y = this.off;
    t.group.matrixAutoUpdate = false;
    t.group.matrix.copy(m);
    t.group.matrixWorldNeedsUpdate = true;
    this.root.add(t.group);
    g.scene.add(this.root);
    this.show(false);
    this.ray = new THREE.Raycaster();
    this.ray.firstHitOnly = true;
    this.tm = 0;
    return new Promise((ok, no) => {
      const T = setTimeout(() => ok(), 9000);
      t.addEventListener("load-root-tileset", () => {
        clearTimeout(T);
        ok();
      });
      t.addEventListener("load-error", (e) => {
        if (!this.ok) {
          clearTimeout(T);
          no(e.error || new Error("Google 3D sa nepodarilo načítať."));
        }
      });
      t.addEventListener("load-model", () => {
        this.ok = true;
      });
    });
  }
  show(v) {
    const g = this.g;
    g.terrain.group.visible = g.city.group.visible = g.roads.group.visible = v;
    g.nature.hidden = !v;
    for (const h of [
      ...g.nature.ch.values(),
      ...g.nature.fch.values(),
      ...g.nature.rch.values(),
    ])
      if (h.mesh) h.mesh.visible = v;
    for (const k of g.nature.kinds) k.mb.visible = k.ml.visible = v;
    for (const T of g.nature.gs) T.m.visible = v;
    g.props.wm.visible = v;
  }
  update(dt, p) {
    if (!this.t) return;
    this.g.cam.updateMatrixWorld();
    this.t.setResolutionFromRenderer(this.g.cam, this.g.r);
    this.t.update();
    this.tm -= dt;
    if (this.tm < 0) {
      this.tm = 0.5;
      this.ray.set(
        new THREE.Vector3(p.x, p.y + 60, p.z),
        new THREE.Vector3(0, -1, 0),
      );
      const h = this.ray.intersectObject(this.t.group, true).at(-1);
      if (h)
        this.goal =
          this.root.position.y + this.g.w.ground(p.x, p.z, p.y) - h.point.y;
    }
    if (this.goal != null)
      this.root.position.y += Math.max(
        -dt * 4,
        Math.min(dt * 4, this.goal - this.root.position.y),
      );
  }
  attr() {
    const o = [];
    try {
      this.t?.getAttributions(o);
    } catch {}
    return (
      "Google · " +
      o
        .filter((a) => a.type === "string")
        .map((a) => a.value)
        .join(" ")
    );
  }
  stop() {
    if (!this.t) return;
    this.g.scene.remove(this.root);
    this.t.dispose();
    this.t = null;
    this.show(true);
  }
}
