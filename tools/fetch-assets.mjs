// Stiahne modely, textury a vyskove data. Zdroje a licencie su v CREDITS.md.
import { mkdir, writeFile, stat } from "node:fs/promises";
import { dirname } from "node:path";
const UA = { "User-Agent": "open-world-game-dev/1.0" };
const RB =
  "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets";
const jobs = [];
const add = (url, out) => jobs.push({ url, out: "data/raw/" + out });

for (const [name, id] of [
  ["Male_Adult_01", "m002"],
  ["Female_Adult_01", "f001"],
]) {
  add(`${RB}/Avatars/Adults/${name}/Export/${name}.fbx`, `char/${name}.fbx`);
  for (const t of [
    "body_color",
    "body_normal",
    "head_color",
    "head_normal",
    "opacity_color",
  ])
    add(
      `${RB}/Avatars/Adults/${name}/Textures/${id}_${t}.tga`,
      `char/${id}_${t}.tga`,
    );
}
for (const a of [
  "m_walk_neutral",
  "m_run_neutral",
  "m_run_fast_01",
  "f_walk_neutral",
  "f_run_neutral",
  "f_run_fast_01",
])
  add(
    `${RB}/Animations/all_animations_max_motextr_xy/${a}.max.fbx`,
    `char/${a}.fbx`,
  );
add(
  "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb",
  "CarConcept.glb",
);

const TEX = [
  "asphalt_02",
  "aerial_grass_rock",
  "forrest_ground_01",
  "leafy_grass",
  "clay_roof_tiles_02",
  "beige_wall_001",
  "gravel_road",
];
await Promise.all(
  TEX.map(async (t) => {
    const j = await (
      await fetch("https://api.polyhaven.com/files/" + t, { headers: UA })
    ).json();
    for (const m of ["Diffuse", "nor_gl", "arm"])
      add(j[m]["1k"].jpg.url, `tex/${t}_${m}.jpg`);
  }),
);
{
  const j = await (
    await fetch(
      "https://api.polyhaven.com/files/kloofendal_48d_partly_cloudy_puresky",
      { headers: UA },
    )
  ).json();
  add(j.hdri["1k"].hdr.url, "tex/sky.hdr");
}
const Z = 14,
  n = 2 ** Z,
  tx = (lon) => Math.floor(((lon + 180) / 360) * n);
const ty = (lat) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n);
};
for (let x = tx(18.52) - 1; x <= tx(18.73) + 1; x++)
  for (let y = ty(48.82) - 1; y <= ty(48.675) + 1; y++)
    add(
      `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`,
      `dem/${Z}_${x}_${y}.png`,
    );

let bytes = 0,
  bad = 0,
  i = 0;
async function worker() {
  while (i < jobs.length) {
    const { url, out } = jobs[i++];
    if (
      await stat(out).then(
        (s) => s.size > 100,
        () => false,
      )
    )
      continue;
    for (let k = 0; ; k++) {
      try {
        const r = await fetch(url, {
          headers: UA,
          signal: AbortSignal.timeout(120000),
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const b = Buffer.from(await r.arrayBuffer());
        await mkdir(dirname(out), { recursive: true });
        await writeFile(out, b);
        bytes += b.length;
        break;
      } catch (e) {
        if (k >= 3) {
          bad++;
          console.log("CHYBA", url, e.message);
          break;
        }
        await new Promise((r) => setTimeout(r, 1500 * 2 ** k));
      }
    }
  }
}
await Promise.all(Array.from({ length: 10 }, worker));
console.log(
  `suborov ${jobs.length}, stiahnute ${(bytes / 1e6).toFixed(0)} MB, chyb ${bad}`,
);
process.exit(bad ? 1 : 0);
