// Stiahne skutocne vysky a strechy budov (LLS UGKK SR cez Freemap), letecke snimky nad obcami na farby striech (GKU, NLC) a CC0 nahravky motorov.
import fs from 'node:fs';
const get = async (u, f, ms = 240000) => { if (fs.existsSync(f) && fs.statSync(f).size > 0) return 1; const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(r.status + ' ' + u); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); return 1; };
for (const d of ['lidar', 'ofoto', 'snd']) fs.mkdirSync('data/raw/' + d, { recursive: true });
const what = process.argv[2] || 'all';
if (what !== 'ofoto') {
  for (const s of ['-460000_-1240000', '-480000_-1240000', '-460000_-1220000', '-480000_-1220000']) { await get(`https://download.freemap.sk/lidar-budovy/${s}.osm`, `data/raw/lidar/${s}.osm`); console.log('budovy', s, fs.statSync(`data/raw/lidar/${s}.osm`).size); }
  for (const f of ['loop_0.wav', 'loop_1_0.wav', 'loop_2_0.wav', 'loop_3_0.wav', 'loop_4_0.wav', 'loop_5_0.wav', 'motor_looping_0.mp3']) await get('https://opengameart.org/sites/default/files/' + f, 'data/raw/snd/' + f); console.log('zvuky hotove');
}
if (what !== 'lidar') {
  const B = JSON.parse(fs.readFileSync('data/raw/osm-buildings.json')).elements, S = new Set(), n = 2 ** 18;
  for (const e of B) for (const g of [e.geometry, ...(e.members || []).map(m => m.geometry)]) for (const q of g || []) { const r = q.lat * Math.PI / 180; S.add(Math.floor((q.lon + 180) / 360 * n) + '_' + Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)); }
  const C = 2 * Math.PI * 6378137, s = C / n, gku = (x, y) => `https://zbgisws.skgeodesy.sk/zbgis_ortofoto_wms/service.svc/get?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=1,2,3&STYLES=&CRS=EPSG:3857&BBOX=${x * s - C / 2},${C / 2 - (y + 1) * s},${(x + 1) * s - C / 2},${C / 2 - y * s}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg`;
  const L = [...S].filter(k => !fs.existsSync(`data/raw/ofoto/${k}.jpg`)); const st = await fetch(gku(...L[0].split('_').map(Number)), { signal: AbortSignal.timeout(15000) }).then(r => r.ok && /jpeg/.test(r.headers.get('content-type')), () => false); console.log('snimky', L.length, st ? 'GKU' : 'kopia Freemap');
  let i = 0, bad = 0; const run = async () => { while (i < L.length) { const k = L[i++], [x, y] = k.split('_').map(Number); try { await get(st ? gku(x, y) : `https://ofmozaika.tiles.freemap.sk/18/${x}/${y}.jpg`, `data/raw/ofoto/${k}.jpg`, 20000); } catch { bad++; } if (i % 500 === 0) console.log(i, 'z', L.length, 'chyb', bad); } }; await Promise.all([run(), run(), run(), run()]); console.log('snimky hotove, chyb', bad);
}
