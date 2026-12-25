// Stiahne data OpenStreetMap pre Prievidzu a okolie (ODbL, (c) prispievatelia OpenStreetMap).
import { writeFile, stat } from "node:fs/promises";
const BBOX = "48.675,18.52,48.82,18.73";
const HOSTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const PARTS = {
  places: 'node["place"];node["natural"="peak"];',
  roads:
    'way["highway"];node["highway"~"traffic_signals|street_lamp|bus_stop|crossing"];',
  buildings: 'way["building"];relation["building"];way["building:part"];',
  land: 'way["landuse"];relation["landuse"];way["natural"];relation["natural"];way["leisure"];relation["leisure"];way["waterway"];way["amenity"="parking"];',
  misc: 'way["railway"];way["barrier"];node["natural"="tree"];node["power"="tower"];nwr["historic"];nwr["tourism"];node["amenity"];node["shop"];',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
for (const [name, body] of Object.entries(PARTS)) {
  const out = `data/raw/osm-${name}.json`;
  if (
    await stat(out).then(
      (s) => s.size > 500,
      () => false,
    )
  ) {
    console.log(name, "uz je stiahnute");
    continue;
  }
  let ok = false;
  for (let i = 0; i < 12 && !ok; i++) {
    const host = HOSTS[i % HOSTS.length];
    try {
      const r = await fetch(host, {
        method: "POST",
        headers: {
          "User-Agent": "open-world-game-dev/1.0",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body:
          "data=" +
          encodeURIComponent(
            `[out:json][timeout:90][bbox:${BBOX}];(${body});out geom;`,
          ),
        signal: AbortSignal.timeout(100000),
      });
      const text = await r.text();
      if (!r.ok) throw new Error("HTTP " + r.status);
      const json = JSON.parse(text);
      if (json.remark || !json.elements?.length)
        throw new Error(json.remark || "prazdna odpoved");
      await writeFile(out, text);
      console.log(
        name,
        json.elements.length,
        "prvkov",
        (text.length / 1e6).toFixed(1) + " MB",
        host,
      );
      ok = true;
    } catch (e) {
      console.log(name, "pokus", i + 1, host, String(e.message).slice(0, 120));
      await sleep(Math.min(60000, 4000 * 1.6 ** i));
    }
  }
  if (!ok) failed++;
}
console.log(failed ? `CHYBA: ${failed} casti chyba` : "HOTOVO");
process.exit(failed ? 1 : 0);
