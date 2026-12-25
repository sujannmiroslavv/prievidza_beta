// Stiahne vleky, lanovky a zjazdovky z OpenStreetMap (ODbL).
import { writeFile } from "node:fs/promises";
const BBOX = "48.675,18.52,48.82,18.73",
  Q = `[out:json][timeout:50][bbox:${BBOX}];(nwr["aerialway"];nwr["piste:type"];nwr["landuse"="winter_sports"];nwr["leisure"="sports_centre"]["sport"~"ski"];nwr["man_made"~"bridge|tower|chimney"];);out geom;`;
const HOSTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
for (let i = 0; i < 6; i++)
  try {
    const r = await fetch(HOSTS[i % 3], {
        method: "POST",
        headers: {
          "User-Agent": "open-world-game-dev/1.0",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "data=" + encodeURIComponent(Q),
        signal: AbortSignal.timeout(25000),
      }),
      t = await r.text();
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = JSON.parse(t);
    if (j.remark || !j.elements) throw new Error(j.remark || "prazdne");
    await writeFile("data/raw/osm-ski.json", t);
    console.log(j.elements.length, "prvkov");
    process.exit(0);
  } catch (e) {
    console.log("pokus", i + 1, String(e.message).slice(0, 100));
    await new Promise((r) => setTimeout(r, 2500));
  }
process.exit(1);
