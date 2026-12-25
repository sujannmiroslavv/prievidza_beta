import { CARS, COLORS } from "./vehicles.js";
import { PRESETS } from "./quality.js";
import { PROVIDERS } from "./terrain.js";
import { WEATHER } from "./sky.js";
import { logo, icon, pixelCss, SPLASH } from "./pixel.js";
export const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  $ = (h, p) => {
    const d = document.createElement("div");
    d.innerHTML = h.trim();
    const e = d.firstElementChild;
    p?.append(e);
    return e;
  },
  fmt = (t) =>
    t == null
      ? "–"
      : `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const KEYS = [
  ["W A S D alebo šípky", "pohyb a riadenie"],
  ["Myš", "rozhliadanie"],
  ["Shift", "beh, šprint na bicykli, turbo v aute a na motorke"],
  ["Medzerník", "skok, ručná brzda, šmyk"],
  ["F", "výskok na motorke a bicykli"],
  ["W + Q", "wheelie na motorke, pri pretiahnutí spadneš"],
  ["W / S vo vzduchu", "nakláňanie motorky, dlhým držaním salto"],
  ["A / D vo vzduchu", "otáčanie motorky do strán"],
  ["E", "nastúpiť a vystúpiť"],
  ["V, X, B", "privolať auto, motorku, bicykel"],
  ["C", "zmeniť kameru"],
  ["R", "vrátiť sa na cestu"],
  ["M", "veľká mapa, navigácia a rýchly presun"],
  ["N a T", "čas dňa a počasie"],
  ["H", "klaksón"],
  ["Enter", "správa v hre viacerých"],
  ["Esc", "pauza"],
];
const plain = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
  km = (m) =>
    m > 950
      ? (m / 1000).toFixed(1).replace(".", ",") + " km"
      : Math.round(m / 10) * 10 + " m",
  btn = (a, t, c = "", v) =>
    `<button class="btn ${c}" data-a="${a}"${v == null ? "" : ` data-v="${esc(v)}"`}>${t}</button>`;
const STILL = /^(one|streets|races|multi|keys|g3d)$/;
export class UI {
  constructor(g) {
    this.g = g;
    pixelCss();
    this.r = document.getElementById("ui");
    this.fadeE = $(
      '<div class="fade"><div class="ld"><span>Načítavam okolie</span><i><u></u></i></div></div>',
      this.r,
    );
    this.ld = (p) => {
      const e = this.fadeE.firstChild;
      e.classList.toggle("on", p != null);
      if (p != null)
        e.querySelector("u").style.width = Math.round(p * 100) + "%";
    };
    this.toastE = $('<div class="toast" role="status"></div>', this.r);
  }
  load(p, t) {
    if (!this.l) {
      this.l = $(
        '<div class="load"><div class="bar"><i></i></div><p></p></div>',
        this.r,
      );
      this.l.prepend(logo());
    }
    this.l.querySelector("i").style.width = p * 100 + "%";
    this.l.querySelector("p").textContent = t;
    if (p >= 1) {
      this.l.remove();
      this.l = null;
    }
  }
  toast(t, s = "", ms = 3200) {
    this.toastE.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : "");
    this.toastE.classList.add("on");
    clearTimeout(this.tt);
    this.tt = setTimeout(() => this.toastE.classList.remove("on"), ms);
  }
  close() {
    this.m?.remove();
    this.m = null;
    this.page = "";
    this.g.still = false;
    this.g.prep = null;
  }
  // stranka menu: hlavicka, telo a tlacidla dole. V zoznamoch stoji 3D krajina na pozadi, preto ide menu plynulo
  menu(page, o, on = {}) {
    this.close();
    this.page = page;
    const g = this.g,
      inGame = g.state !== "menu",
      still = STILL.test(page) && !inGame;
    const m = (this.m = $(
      `<div class="menu p-${page} ${inGame ? "dim" : still ? "earth" : page === "main" ? "pano" : ""}">${o.title ? `<header><h2>${o.title}</h2>${o.head || ""}</header>` : ""}<main>${o.body}</main>${o.foot ? `<footer>${o.foot}</footer>` : ""}</div>`,
      this.r,
    ));
    m.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]");
      if (b) {
        g.snd.beep(380, 0.045, 0.09, "square");
        on[b.dataset.a]?.(b.dataset.v, b);
      }
    });
    m.querySelector("input:not([type=range]),.btn")?.focus({
      preventScroll: true,
    });
    g.still = still;
    return m;
  }
  main() {
    const g = this.g;
    g.view = "tour";
    this.toastE.classList.remove("on");
    const m = this.menu(
      "main",
      {
        body: `<div class="ttl"><b class="spl">${esc(SPLASH[(Math.random() * SPLASH.length) | 0])}</b></div>${btn("one", "Hra pre jedného")}${btn("multi", "Hra viacerých")}${btn("gar", "Garáž a postava")}<div class="two gap">${btn("set", "Nastavenia...", "h")}${btn("keys", "Ovládanie...", "h")}</div>${btn("quit", "Ukončiť hru")}`,
      },
      {
        one: () => this.one(),
        multi: () => this.multi(),
        gar: () => this.garage(),
        set: () => this.settings(),
        keys: () => this.keys(),
        quit: () => {
          window.close();
          setTimeout(() => this.toast("Hru zavrieš klávesmi Alt + F4"), 200);
        },
      },
    );
    m.querySelector(".ttl").prepend(logo());
    $(
      `<div class="ver">PRIEVIDZA 1.4<br>${esc(PRESETS[g.lvl].label)} grafika</div>`,
      m,
    );
    $(
      `<div class="foot">${esc(g.google?.t ? g.google.attr() : PROVIDERS[g.save.prov].attr)}<br>Mapa © prispievatelia OpenStreetMap<br>Výšky a budovy © ÚGKK SR (CC BY 4.0), Mapterhorn, Freemap</div>`,
      m,
    );
  }
  one() {
    const g = this.g,
      n = g.save.found.length,
      j = g.save.jumps?.length || 0;
    g.view = "tour";
    const L = [
      [
        "walk",
        "Prechádzka ulicami",
        "Pešo. Vyber obec a ulicu",
        `Objavené miesta: ${n} z ${g.sights.length}`,
      ],
      [
        "car",
        "Voľná jazda",
        "Autom po celom kraji, bez cieľa a bez času",
        CARS[g.save.car].n,
      ],
      [
        "moto",
        "Na motorke do terénu",
        "Zjazdovka, lúky, lesné cesty a triky",
        `Objavené skoky: ${j} z ${g.w.ramps.length}`,
      ],
      [
        "bike",
        "Na bicykli",
        "Cyklotrasy, lesné cesty a kopce",
        "Šprint míňa silu",
      ],
      [
        "race",
        "Preteky",
        "Súperi, čas a najlepšie výsledky",
        `Tratí: ${g.races.length}`,
      ],
    ];
    this.menu(
      "one",
      {
        title: "Hra pre jedného",
        body: `<div class="list modes">${L.map(([k, a, b, c]) => `<button class="row tall" data-a="${k}"><img src="${icon(k)}" alt=""><b>${a}</b><span>${b}</span><span>${esc(c)}</span></button>`).join("")}</div>`,
        foot: btn("back", "Späť"),
      },
      {
        back: () => this.main(),
        walk: () => this.streets(0),
        car: () => this.streets(2),
        moto: () => this.streets(3, "Cigeľ"),
        bike: () => this.streets(1),
        race: () => this.races(),
      },
    );
  }
  // najprv obec, potom ulica, dole sa objavi tlacidlo a az to spusti hru
  streets(mode, town = "Prievidza") {
    const g = this.g,
      T = g.streets;
    let sel = null,
      hits = null;
    const m = this.menu(
      "streets",
      {
        title: mode ? "Odkiaľ vyrazíš?" : "Kam pôjdeme?",
        head: '<input class="txt" placeholder="Hľadaj ulicu vo všetkých obciach" aria-label="Hľadaj ulicu">',
        body: `<div class="cols"><div class="list towns" aria-label="Obec">${Object.keys(
          T,
        )
          .map(
            (t) =>
              `<button class="row" data-a="t" data-v="${esc(t)}"><b>${esc(t)}</b><i>${T[t].length}</i></button>`,
          )
          .join(
            "",
          )}</div><div class="list strs" aria-label="Ulica"></div><div class="prev"><canvas width="140" height="112"></canvas><b></b><span></span></div></div>`,
        foot: `<div class="slot"><button class="btn go w" data-a="go" hidden></button><p>Vyber obec a potom ulicu</p></div><div class="two">${btn("rnd", "Náhodná ulica", "m")}${btn("back", "Späť", "m")}</div>`,
      },
      {
        back: () => this.one(),
        t: (t) => {
          q.value = "";
          hits = null;
          pickTown(t);
        },
        s: (i) => choose(+i),
        go: () => go(),
        rnd: () => {
          q.value = "";
          hits = null;
          let n = T[town].map((s, i) => i).filter((i) => !T[town][i].at);
          if (!n.length) n = T[town].map((s, i) => i);
          draw();
          choose(n[(Math.random() * n.length) | 0], true);
        },
      },
    );
    const l = m.querySelector(".strs"),
      q = m.querySelector("input"),
      G = m.querySelector(".go"),
      hint = m.querySelector(".slot p"),
      cv = m.querySelector("canvas"),
      pb = m.querySelector(".prev b"),
      ps = m.querySelector(".prev span"),
      cur = () => hits || T[town].map((s) => [s, town]);
    const go = () => {
        if (sel) g.play(mode, sel);
      },
      mark = (box, f) => {
        for (const e of box.children) e.classList.toggle("on", !!f(e));
      };
    const show = (s, t) => {
      sel = s;
      G.hidden = !s;
      hint.hidden = !!s;
      clearTimeout(this.pt);
      g.prep = null;
      if (!s) {
        pb.textContent = t;
        ps.textContent = "Ulíc a miest: " + T[t].length;
        g.map.view(
          cv,
          T[t]
            .slice(0, 400)
            .map((s) => (s.at ? [s.at[0], s.at[1]] : [s.r.p[0], s.r.p[1]])),
          1,
        );
        return;
      }
      G.textContent = (mode ? "Vyraziť: " : "Ísť tam: ") + s.n;
      pb.textContent = s.n;
      ps.textContent = t + (s.at ? (t === "Známe miesta" ? "" : ", terén") : ", " + km(s.len));
      const i = s.at ? 0 : Math.max(0, (s.r.n >> 1) - 1),
        x = s.at ? s.at[0] : s.r.p[i * 2],
        z = s.at ? s.at[1] : s.r.p[i * 2 + 1];
      g.map.view(cv, s.at ? [[x, z]] : null, 0, s);
      this.pt = setTimeout(() => {
        if (sel === s && this.page === "streets") g.prep = { x, z };
      }, 250);
    };
    const draw = () => {
      const L = cur();
      l.innerHTML =
        L.map(
          ([s, t], i) =>
            `<button class="row" data-a="s" data-v="${i}"><b>${esc(s.n)}</b><i>${hits ? esc(t) : s.at ? "terén" : km(s.len)}</i></button>`,
        ).join("") || "<p>Takú ulicu tu nemáme. Skús iný názov.</p>";
      l.scrollTop = 0;
    };
    const choose = (i, sc) => {
        const [s, t] = cur()[i];
        mark(l, (e) => +e.dataset.v === i);
        show(s, t);
        if (sc) l.children[i]?.scrollIntoView({ block: "center" });
      },
      pickTown = (t) => {
        town = t;
        mark(m.querySelector(".towns"), (e) => e.dataset.v === t);
        draw();
        show(null, t);
      };
    q.oninput = () => {
      const s = plain(q.value.trim());
      hits = s
        ? Object.entries(T)
            .flatMap(([t, a]) =>
              a.filter((x) => plain(x.n).includes(s)).map((x) => [x, t]),
            )
            .sort(
              (a, b) =>
                plain(b[0].n).startsWith(s) - plain(a[0].n).startsWith(s),
            )
            .slice(0, 80)
        : null;
      draw();
      show(null, town);
      if (hits?.length === 1) choose(0);
    };
    l.ondblclick = (e) => {
      if (e.target.closest(".row")) go();
    };
    m.onkeydown = (e) => {
      if (/^Arrow(Up|Down)$/.test(e.key) && l.children.length) {
        e.preventDefault();
        const n = cur().length,
          i = [...l.children].findIndex((x) => x.classList.contains("on")),
          k = Math.max(
            0,
            Math.min(n - 1, i + (e.key === "ArrowDown" ? 1 : -1)),
          );
        if (n) {
          choose(k);
          l.children[k].scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "Enter" && e.target === q) {
        if (!sel && cur().length) choose(0);
        else go();
      }
    };
    pickTown(T[town] ? town : Object.keys(T)[0]);
  }
  races(net) {
    const g = this.g;
    let sel = -1;
    const m = this.menu(
      "races",
      {
        title: "Preteky",
        head: `<p>Ideš autom ${esc(CARS[g.save.car].n)}. Motokros sa ide na motorke.</p>`,
        body: `<div class="cols"><div class="list rcs">${g.races.map((r, i) => `<button class="row tall n" data-a="r" data-v="${i}"><b>${esc(r.n)}</b><i>${km(r.path().len)}</i><span>${esc(r.d)}</span><span>${g.save.best[r.id] ? "Rekord " + fmt(g.save.best[r.id]) : "Zatiaľ bez rekordu"}</span></button>`).join("")}</div><div class="prev"><canvas width="140" height="112"></canvas><b></b><span></span></div></div>`,
        foot: `<div class="slot"><button class="btn go w" data-a="go" hidden></button><p>Vyber trať</p></div>${btn("back", "Späť", "w")}`,
      },
      {
        back: () => (net ? g.resume() : this.one()),
        r: (i) => pick(+i),
        go: () => go(),
      },
    );
    const G = m.querySelector(".go"),
      go = () => {
        if (sel < 0) return;
        if (net) {
          g.net.send({ t: "race", i: sel });
          g.resume();
        } else g.startRace(sel);
      },
      pick = (i) => {
        sel = i;
        const r = g.races[i],
          p = r.path(),
          o = [];
        for (let s = 0; s < p.len; s += Math.max(8, p.len / 260)) {
          const a = p.at(s);
          o.push([a.x, a.z]);
        }
        for (const e of m.querySelectorAll(".row"))
          e.classList.toggle("on", +e.dataset.v === i);
        G.hidden = false;
        m.querySelector(".slot p").hidden = true;
        G.textContent = "Štart: " + r.n;
        m.querySelector(".prev b").textContent = r.n;
        m.querySelector(".prev span").textContent = km(p.len);
        g.map.view(m.querySelector("canvas"), o, 2);
        if (!net && g.state === "menu") g.prep = { x: o[0][0], z: o[0][1] };
      };
    m.querySelector(".rcs").ondblclick = () => go();
  }
  multi(err = "") {
    const g = this.g,
      local = /^(localhost|127\.)/.test(location.hostname);
    const m = this.menu(
        "multi",
        {
          title: "Hra viacerých",
          head: "<p>Hrajú spolu hráči v rovnakej sieti Wi-Fi. Jeden hru vytvorí, ostatní zadajú jeho adresu.</p>",
          body: `<div class="form"><label class="fld">Tvoje meno<input id="nm" maxlength="18" value="${esc(g.save.name)}"></label><label class="fld">Názov miestnosti<input id="rm" maxlength="24" value="PRIEVIDZA"></label><label class="fld">Adresa kamaráta<input id="ad" placeholder="napríklad 192.168.1.20" value="${esc(g.save.addr || (local ? "" : location.hostname))}"></label><p class="err" role="alert">${esc(err)}</p></div>`,
          foot: `<div class="two">${btn("host", "Vytvoriť hru", "m")}${btn("join", "Pripojiť sa", "m")}</div>${btn("back", "Späť", "w")}`,
        },
        {
          back: () => this.main(),
          host: (v, b) => go("", b),
          join: (v, b) => {
            const a = m.querySelector("#ad").value.trim();
            if (!a) {
              m.querySelector(".err").textContent = "Zadaj adresu kamaráta.";
              return;
            }
            g.save.addr = a;
            go(a, b);
          },
        },
      ),
      go = async (h, b) => {
        g.save.name = m.querySelector("#nm").value.trim() || "Hráč";
        g.store();
        b.disabled = true;
        m.querySelector(".err").textContent = "";
        try {
          await g.net.connect(h, m.querySelector("#rm").value.trim(), g.me());
          await g.play(2);
          g.toast(
            "Si v miestnosti " + g.net.room,
            h
              ? "Enter: správa"
              : "Adresa pre kamarátov: " +
                  (g.ips?.join(" alebo ") || location.host),
          );
        } catch (e) {
          b.disabled = false;
          m.querySelector(".err").textContent = e.message;
        }
      };
  }
  garage() {
    const g = this.g,
      s = g.save;
    g.view = "garage";
    g.showroom();
    const m = this.menu(
      "garage",
      {
        title: "Garáž a postava",
        body: `<div class="list">${Object.entries(CARS)
          .map(
            ([k, c]) =>
              `<button class="row tall n ${k === s.car ? "on" : ""}" data-a="car" data-v="${k}"><b>${esc(c.n)}</b><i>${c.kw} kW, ${c.top} km/h</i><span>${esc(c.d)}</span></button>`,
          )
          .join(
            "",
          )}</div><div class="sws" role="group" aria-label="Farba">${COLORS.map(([n, c]) => `<button class="sw ${c === s.color ? "on" : ""}" title="${n}" aria-label="${n}" style="background-color:${hex(c)}" data-a="col" data-v="${c}"></button>`).join("")}</div><label class="fld">ŠPZ<input id="spz" maxlength="8" value="${esc(s.spz)}"></label>${btn("sex", "Postava: " + (s.sex === "m" ? "muž" : "žena"), "w")}`,
        foot: btn("back", "Hotovo", "w"),
      },
      {
        back: () => {
          g.store();
          this.main();
        },
        car: (k) => {
          s.car = k;
          this.garage();
        },
        col: (c) => {
          s.color = +c;
          this.garage();
        },
        sex: () => {
          s.sex = s.sex === "m" ? "f" : "m";
          this.garage();
        },
      },
    );
    m.querySelector("#spz").onchange = (e) => {
      s.spz = e.target.value.toUpperCase().trim() || "PD 001PD";
      g.showroom();
    };
  }
  settings(from) {
    const g = this.g,
      s = g.save,
      Q = ["auto", ...Object.keys(PRESETS)],
      V = Object.keys(PROVIDERS),
      W = Object.keys(WEATHER),
      next = (l, v) => l[(l.indexOf(v) + 1) % l.length],
      qn = (q) =>
        q === "auto" ? `auto (${PRESETS[g.auto].label})` : PRESETS[q].label,
      pn = (p) =>
        ({ esri: "Esri", gku: "ortofoto SR" })[p] || PROVIDERS[p].name,
      hm = (t) => Math.floor(t) + ":" + (t % 1 ? "30" : "00");
    let q = s.q,
      pv = s.prov;
    const txt = {
        q: () => "Grafika: " + qn(q),
        p: () => "Snímky: " + pn(pv),
        w: () => "Počasie: " + WEATHER[g.sky.weather].n,
        t: () => "Čas dňa: " + hm((Math.round(g.sky.time * 2) / 2) % 24),
        v: () => "Hlasitosť: " + Math.round(s.vol * 100) + " %",
      },
      sl = (id, a, b, st, v) =>
        `<label class="sl"><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}"><span>${txt[id]()}</span></label>`;
    const m = this.menu(
      "set",
      {
        title: "Nastavenia",
        body: `<div class="grid">${btn("q", txt.q())}${btn("p", txt.p())}${btn("w", txt.w())}${sl("t", 0, 23.5, 0.5, g.sky.time)}${sl("v", 0, 1, 0.05, s.vol)}${btn("g3", "Google 3D svet...")}</div><p class="note"></p>`,
        foot: btn("back", "Hotovo"),
      },
      {
        q: (v, b) => {
          q = next(Q, q);
          b.textContent = txt.q();
          m.querySelector(".note").textContent =
            q === s.q
              ? ""
              : "Po stlačení Hotovo sa hra s novou grafikou spustí odznova.";
        },
        p: (v, b) => {
          pv = next(V, pv);
          b.textContent = txt.p();
        },
        w: (v, b) => {
          g.sky.weather = next(W, g.sky.weather);
          g.sky.instant = true;
          b.textContent = txt.w();
        },
        g3: () => {
          apply();
          this.google(from);
        },
        back: () => {
          if (apply()) return location.reload();
          from ? this.pause() : this.main();
        },
      },
    );
    const apply = () => {
        const re = q !== s.q;
        if (pv !== s.prov) {
          s.prov = g.terrain.provider = pv;
          g.terrain.reset();
        }
        s.q = q;
        g.store();
        return re;
      },
      I = (i) => m.querySelector("#" + i),
      S = (i) => I(i).nextElementSibling;
    I("t").oninput = (e) => {
      g.sky.time = +e.target.value;
      S("t").textContent = txt.t();
    };
    I("v").oninput = (e) => {
      s.vol = g.snd.vol = +e.target.value;
      if (g.snd.on) g.snd.m.gain.value = s.vol;
      S("v").textContent = txt.v();
    };
  }
  google(from) {
    const g = this.g,
      s = g.save,
      m = this.menu(
        "g3d",
        {
          title: "Google 3D svet",
          head: "<p>Skutočné 3D budovy od Google. Treba vlastný kľúč (Map Tiles API), ktorý môže byť spoplatnený.</p>",
          body: `<div class="form"><label class="fld">Vlastný API kľúč<input id="k" type="password" autocomplete="off" placeholder="Vlož kľúč z Google Cloud" value="${esc(s.gkey)}"></label><p class="err" role="alert"></p></div>`,
          foot:
            btn(
              "g",
              g.google.t ? "Vypnúť Google 3D" : "Zapnúť Google 3D",
              "w",
            ) + btn("back", "Späť", "w"),
        },
        {
          back: () => {
            g.store();
            this.settings(from);
          },
          g: async (v, b) => {
            const e = m.querySelector(".err");
            if (g.google.t) {
              g.google.stop();
              return this.google(from);
            }
            if (!s.gkey) {
              e.textContent = "Najprv vlož svoj Google API kľúč.";
              return;
            }
            b.disabled = true;
            e.textContent = "Pripájam sa ku Google...";
            g.still = false;
            try {
              await g.google.start(s.gkey);
              this.settings(from);
            } catch (x) {
              g.google.stop();
              g.still = g.state === "menu";
              e.textContent =
                "Google 3D sa nenačítal. Skontroluj kľúč a či máš zapnuté Map Tiles API.";
              b.disabled = false;
            }
          },
        },
      );
    const k = m.querySelector("#k");
    k.oninput = () => {
      s.gkey = k.value.trim();
      g.store();
    };
  }
  keys(from) {
    this.menu(
      "keys",
      {
        title: "Ovládanie",
        body: `<div class="list ks">${KEYS.map(([a, b]) => `<div class="row"><b>${b[0].toUpperCase() + b.slice(1)}</b><kbd>${a}</kbd></div>`).join("")}</div>`,
        foot: btn("back", "Hotovo"),
      },
      { back: () => (from ? this.pause() : this.main()) },
    );
  }
  pause() {
    const g = this.g;
    g.state = "pause";
    document.exitPointerLock?.();
    this.menu(
      "pause",
      {
        body: `<h2>Pauza</h2>${btn("go", "Späť do hry")}${g.race ? btn("re", "Preteky od začiatku") : g.net.ws ? btn("nr", "Spustiť spoločné preteky") : ""}<div class="two">${btn("set", "Nastavenia...", "h")}${btn("keys", "Ovládanie...", "h")}</div>${btn("end", "Uložiť a ísť do menu")}`,
      },
      {
        go: () => g.resume(),
        re: () => g.startRace(g.race.i),
        nr: () => this.races(true),
        set: () => this.settings(1),
        keys: () => this.keys(1),
        end: () => g.toMenu(),
      },
    );
  }
  result(r) {
    const g = this.g;
    document.exitPointerLock?.();
    this.menu(
      "res",
      {
        title:
          r.pos === 1
            ? "Vyhral si!"
            : r.total > 1
              ? r.pos + ". miesto"
              : "V cieli",
        head: `<p>${esc(r.n)}</p>`,
        body: `<div class="list ks">${r.rows.map((q, i) => `<div class="row ${q.me ? "me" : ""}"><b>${i + 1}. ${esc(q.n)}</b><i>${fmt(q.t)}</i></div>`).join("")}</div><p class="note">${r.rec ? "Nový rekord trate!" : "Rekord trate: " + fmt(r.best)}</p>`,
        foot:
          btn("re", "Ešte raz", "go") +
          `<div class="two">${btn("fr", "Voľná jazda", "h")}${btn("end", "Hlavné menu", "h")}</div>`,
      },
      {
        re: () => g.startRace(r.i),
        fr: () => {
          g.endRace();
          g.resume();
        },
        end: () => g.toMenu(),
      },
    );
  }
  // Esc v menu ide o krok spat
  esc() {
    const b = this.m?.querySelector("[data-a=back]");
    if (b) b.click();
    return !!b;
  }
  hud(on) {
    if (!on) {
      this.h?.remove();
      this.h = null;
      return;
    }
    if (this.h) return;
    this.h = $(
      '<div class="hud"><canvas class="mini" width="260" height="260"></canvas><div class="where"><b></b><span></span></div><div class="spd"><b>0</b><span>km/h</span><em></em><div class="rpm"><i></i></div><div class="rpm nit"><i></i></div></div><div class="keys"></div><div class="race"></div><div class="big"></div><div class="chat"></div></div>',
      this.r,
    );
    this.r.prepend(this.h);
    this.e = Object.fromEntries(
      ["mini", "where", "spd", "keys", "race", "big", "chat"].map((k) => [
        k,
        this.h.querySelector("." + k),
      ]),
    );
  }
  chat(n, x) {
    if (!this.h) return;
    const d = document.createElement("div");
    d.textContent = `${n}: ${x}`;
    this.e.chat.append(d);
    while (this.e.chat.children.length > 6) this.e.chat.firstChild.remove();
    setTimeout(() => d.remove(), 14000);
  }
  say() {
    if (!this.h || this.h.querySelector(".chat input")) return;
    const i = $(
      '<input class="txt" maxlength="140" placeholder="Napíš správu a stlač Enter" aria-label="Správa">',
      this.e.chat,
    );
    document.exitPointerLock?.();
    i.focus();
    i.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter" || e.key === "Escape") {
        if (e.key === "Enter" && i.value.trim())
          this.g.net.send({ t: "chat", x: i.value.trim() });
        i.remove();
      }
    };
  }
  map() {
    const g = this.g;
    if (this.mp) {
      this.mp.remove();
      this.mp = null;
      return;
    }
    document.exitPointerLock?.();
    const p = g.pos(),
      M = g.map;
    M.cx = p.x;
    M.cz = p.z;
    const m = (this.mp = $(
        '<div class="map"><canvas></canvas><p>Klikni na miesto a navigácia ťa tam dovedie. Kolieskom priblížiš, ťahaním posunieš.</p><button class="btn go tp" hidden>Presunúť sa sem hneď</button><button class="btn back">Zavrieť (M)</button></div>',
        this.r,
      )),
      c = m.querySelector("canvas"),
      draw = () => M.big(c, p.x, p.z, g.head());
    draw();
    const tp = m.querySelector(".tp");
    let at = M.wp;
    tp.hidden = !at || !!g.race;
    tp.onclick = () => {
      this.map();
      g.tp(at[0], at[1]);
    };
    m.querySelector(".back").onclick = () => this.map();
    let d = null;
    c.onpointerdown = (e) => {
      d = [e.clientX, e.clientY, 0];
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = (e) => {
      if (!d) return;
      const x = e.clientX - d[0],
        y = e.clientY - d[1];
      d[2] += Math.abs(x) + Math.abs(y);
      d[0] = e.clientX;
      d[1] = e.clientY;
      if (d[2] > 5) {
        M.cx -= x / M.z;
        M.cz -= y / M.z;
        draw();
      }
    };
    c.onpointerup = (e) => {
      if (d && d[2] <= 5) {
        const x = M.cx + (e.offsetX - c.clientWidth / 2) / M.z,
          z = M.cz + (e.offsetY - c.clientHeight / 2) / M.z,
          r = g.race ? null : M.go(x, z, p.x, p.z);
        if (!g.race) {
          at = [x, z];
          tp.hidden = false;
        }
        if (r)
          g.toast(`Trasa má ${(r.len / 1000).toFixed(1).replace(".", ",")} km`);
        draw();
      }
      d = null;
    };
    c.onwheel = (e) => {
      M.z = Math.max(0.03, Math.min(2.5, M.z * (e.deltaY < 0 ? 1.25 : 0.8)));
      draw();
    };
  }
}
