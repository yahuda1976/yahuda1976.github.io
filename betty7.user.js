// ==UserScript==
// @name         Betty 7
// @version      7.55.2
// @description  Travian yardımcı bot
// @downloadURL  https://yahuda1976.github.io/betty7.user.js
// @updateURL    https://yahuda1976.github.io/betty7.user.js
// @match        https://*.travian.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

// 7.11.23: Dar telefon ekranında oyun mobil görünüme geçiyor ve Betty düğmeleri bulamıyor.
// Sayfa açılırken ekran genişliğini 600 gibi göster: oyun masaüstü görünümde açılır.
try { window.__b7start = Date.now(); } catch (e) { /* yok */ }
(function () {
  try {
    if (window.top !== window) return;
    const w = Math.min(screen.width || 9999, screen.height || 9999);
    if (!/travian\.com$/.test(location.hostname)) return;
    // 7.11.24: genişlik cihaza göre ayarlanabilir (Ayarlar → Ekran). 0 = kapalı
    let vw = null; try { const o = JSON.parse(localStorage.getItem("betty7:" + location.host) || "null"); if (o && o.cfg && o.cfg.vpW != null) vw = +o.cfg.vpW; } catch (e) { /* yok */ }
    if (vw === null) { if (!(w < 560)) return; vw = 600; }
    if (!(vw > 0) || w >= vw) return;
    const VP = "width=" + vw;
    const fix = (m) => { if (m && m.getAttribute("content") !== VP) m.setAttribute("content", VP); };
    const ensure = () => {
      let m = document.querySelector('meta[name="viewport"]');
      if (!m && document.head) { m = document.createElement("meta"); m.name = "viewport"; document.head.appendChild(m); }
      fix(m);
    };
    ensure();
    const ob = new MutationObserver(() => ensure());
    ob.observe(document.documentElement || document, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    setTimeout(() => ob.disconnect(), 15000);
  } catch (e) { /* yok */ }
})();

(function () {
  // 7.38.1: sayfa yarım yüklenip kalırsa (ekran kapalıyken internet teklemesi) Betty hiç başlayamıyordu: 40 sn sonra sayfayı yeniden aç
  if (window.top === window && !window.__bettyTick) {
    window.__bettyTick = Date.now(); setInterval(() => { window.__bettyTick = Date.now(); }, 15000);
    const guard = () => {
      if (window.__betty7) return;
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
      fetch("/favicon.ico?" + Date.now(), { cache: "no-store", signal: ac.signal }).then(() => { clearTimeout(t); if (window.__betty7) return; try { localStorage.setItem("betty7stall", JSON.stringify({ t: Date.now(), p: location.pathname, r: document.readyState })); } catch (e) { /* dolu */ } location.replace("/dorf1.php"); }, () => { clearTimeout(t); setTimeout(guard, 20000); });
    };
    setTimeout(guard, 40000);
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", () => setTimeout(bettyMain, 50)); } else bettyMain();
  function bettyMain() {
  "use strict";
  if (window.top !== window) return;
  if (window.__betty7) return;
  window.__betty7 = true;

  const VER = "7.55.2";
  const HOST = location.host;
  const KEY = "betty7:" + HOST;
  const LOCK = KEY + ":lock";
  // 7.11.23: Android'de uykudan sonra performance.timeOrigin kayabiliyor; sayfa hep "eski" sanılıp sonsuz yenileniyordu
  const PAGE_AT = (() => { const t0 = Math.round((window.performance && performance.timeOrigin) || 0); const st = window.__b7start || Date.now(); return t0 && Math.abs(st - t0) < 60000 && t0 <= st ? t0 : st; })();
  // Oyunun sayaçları sayfa açıkken "value" değerini canlı azaltabiliyor. Açılıştaki değerleri saklıyoruz.
  const TSNAP = new WeakMap();
  try { for (const e of document.querySelectorAll(".timer[value], [class*='timer'][value]")) TSNAP.set(e, { sec: parseInt(e.getAttribute("value") || "", 10), t: Date.now(), init: 1 }); } catch (e) { /* yok */ }
  // Sayaç bitişi: canlıysa şimdi + kalan; değişmiyorsa sayfa açılışı + kalan
  function timerEnd(el, sec) {
    let s = TSNAP.get(el); if (!s) { s = { sec, t: Date.now() }; TSNAP.set(el, s); }
    if (sec !== s.sec) return Date.now() + sec * 1000;
    return (s.init ? PAGE_AT : s.t) + sec * 1000;
  }
  const NL = "\n";
  // 7.13: cevap gelmeyen bağlantı Betty'yi dondurmasın: her istek en çok 25 sn (büyük harita dosyası 120 sn)
  const fetch = (u, o) => { o = Object.assign({}, o); if (!o.signal) { const c = new AbortController(); setTimeout(() => c.abort(), /map\.sql/.test(String(u)) ? 120000 : 25000); o.signal = c.signal; } return window.fetch(u, o); };

  // ------------------------------------------------------------------ yardımcılar
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms >= 1000 ? Math.max(500, ms * 0.45) : ms)); // 7.30: bekleme süreleri yarıdan aza indi
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const now = () => Date.now();
  const MIN = 60000;
  const clean = (t) => String(t == null ? "" : t).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\u2212/g, "-").replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 15)); // Arapça/Farsça rakamlar da okunur
  const num = (t) => {
    const s = clean(t).replace(/[^0-9-]/g, "");
    if (!s || s === "-") return null;
    const n = parseInt(s, 10);
    return isNaN(n) ? null : n;
  };
  const two = (n) => String(n).padStart(2, "0");
  const clock = (t) => { const d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  const stamp = (t) => { const d = new Date(t); return two(d.getDate()) + "." + two(d.getMonth() + 1) + " " + clock(t); };
  const dur = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? h + " sa " + m + " dk" : m ? m + " dk" : s + " sn";
  };
  const fmtN = (n) => (n == null ? "?" : Number(n).toLocaleString("tr-TR"));

  // Bina adları (Galya oyuncusu için yazıldı, diğer kabilelerde de çalışır)
  const BNAME = {
    1: "Oduncu", 2: "Kil Ocağı", 3: "Demir Madeni", 4: "Tarla",
    5: "Kereste Fabrikası", 6: "Tuğla Ocağı", 7: "Demir Dökümhanesi", 8: "Değirmen", 9: "Ekmek Fırını",
    10: "Hammadde Deposu", 11: "Tahıl Ambarı", 13: "Demirci", 14: "Turnuva Alanı", 15: "Ana Bina",
    16: "Askeri Üs", 17: "Pazar Yeri", 18: "Elçilik", 19: "Kışla", 20: "Ahır", 21: "Atölye",
    22: "Akademi", 23: "Sığınak", 24: "Belediye", 25: "Köşk", 26: "Saray", 27: "Hazine",
    28: "Ticaret Merkezi", 29: "Büyük Kışla", 30: "Büyük Ahır", 31: "Sur", 32: "Toprak Sur",
    33: "Çit", 34: "Taşçı", 35: "Bira Fabrikası", 36: "Tuzakçı", 37: "Kahraman Kışlası",
    38: "Büyük Depo", 39: "Büyük Ambar", 40: "Dünya Harikası", 41: "At Yalağı",
  };
  const bname = (gid) => BNAME[gid] || "Bina " + gid;
  const RES_TR = ["Odun", "Kil", "Demir", "Tahıl"];
  const RES_COL = ["#a16207", "#c2410c", "#64748b", "#ca8a04"];

  // ------------------------------------------------------------------ oyun sayfası mı?
  function pageKind(path) {
    const p = String(path || location.pathname).replace(/\/+$/, "") || "/";
    if (p === "/dorf1.php" || p === "/resources") return "fields";
    if (p === "/dorf2.php" || p === "/village") return "village";
    if (p === "/build.php" || p === "/slot" || p === "/building") return "build";
    if (/^\/(karte\.php|map)/.test(p)) return "map";
    return "other";
  }
  const isGamePage = () => !!$("#l1, #stockBar, #sidebarBoxVillagelist, #sidebarBoxVillageList, .villageList");
  if (!isGamePage()) { // lobi, giriş sayfası, sunucu hatası
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "null");
      if (/^ts\d/.test(HOST) && o && o.cfg && o.cfg.running) {
        if ($('input[type="password"]')) { document.title = "⚠️ GİRİŞ YAP: Betty durdu"; if (window.Notification && Notification.permission === "granted") new Notification("Betty durdu: oyuna giriş yap", { body: HOST, tag: "betty-login" }); }
        else if (/^\/(dorf\d|build|building|resources|village|position_details|hero|tasks|report|slot|karte|map)/.test(location.pathname)) setTimeout(() => { if (!isGamePage() && !$('input[type="password"]')) location.href = "/dorf1.php"; }, 90000 + Math.random() * 60000);
      }
    } catch (e) { /* yok */ }
    return;
  }

  // ------------------------------------------------------------------ ayarlar ve veri
  const DEF = {
    running: false,       // Betty çalışıyor mu
    observer: false,      // (7.11: kaldırıldı, hep kapalı)
    bgScan: false,        // Diğer köyleri arka planda oku (aktif köyü sunucuda değiştirir)
    scanMin: 10, scanMax: 20,
    workFrom: "00:00", workTo: "24:00",
    breaks: false, workMins: [60, 70, 80, 90], restMins: [20, 25, 30, 35, 40, 45],
    userPause: 0,         // (7.11: kaldırıldı)
    actPerHour: 0,
    zoom: 1,
    buildOn: true,        // inşaat görevi
    queueMax: 0,          // 0 = otomatik, 1 ya da 2
    flexible: true,       // kaynak yetmezse sıradaki 3 işten yapılabileni seç
    fieldMode: "seviye",  // tarla seçimi: seviye ya da stok
    cropMin: 5,           // boş tahıl bunun altına inmesin
    trainOn: true, resOn: true, smithOn: true, tribe: 0, granMax: 3, whMax: 1,
    batchMin: 1, batchMax: 50, trainKeep: 0, trainMin: 3, trainMax: 8,
    rewOn: true, questOn: true, questMax: 5000, dq20: true, ointOn: true, bucketOn: true,
    smAuto: true, smMinTroops: 100, smMinFill: 70, orMin: 2, orLostH: 6,
    evOn: true, evRes: true, evLead: 15, evHero: true, chOn: true, chAlly: false,
    orHunt: false, huntRatio: 50, invOn: true, invMinWait: 10,
    scOn: true, scMax: 25, scLoot: 60, scH: 8, scKeep: 12,
    gfOn: false, glOn: true, glEvery: 4, gfEvery: 15, gfSkipLost: true, gfLostH: 6,
    orOn: true, oMaxMin: 20, orRadius: 30, orUnit: 0, orEmpty: 3, orMaxSend: 9999, orMaxLoss: 5, orEvery: 10, orScanH: 6, orFillAll: false,
    shipOn: true, shipKeep: 30, shipMin: 1000, shipEvery: 30, settleOn: true, findR: 30, celAuto: true, prepOn: true, prepAuto: true, prepH: 24,
    advOn: true, advMinHp: 40, reviveOn: true, ptsMode: "yok", atkOn: true, atkSound: true,
    instOn: false, instMinMin: 50, instMaxPerDay: 10,
    npcOn: false, npcHub: true, npcMaxPerDay: 10, npcMinWait: 5,
    infR: 10, inOn: false, inNoAlly: true, inR: 30, inDays: 1, inMaxPop: 0, ofOn: true, ofFill: 95, starveGuard: true,
    hubDid: "", merchKeep: 25, pullOn: true, pullFill: 60, pullMin: 3000, pullEvery: 120,
    groupOn: false, groupEvery: 20, groupMax: 15, routeOn: true, watchS: 60, ofShip: true,
    fdOn: true, tsOn: false, tsMax: 20, healOn: true, heroProd: true, heroHunt: true, heroHuntHp: 60, heroHuntLoss: 20, heroHuntR: 20,
  };
  // 7.10 öncesi kurulumlar: o zamanki varsayılanlar korunur, kurulum ekranı çıkmaz
  const OLDDEF = { evOn: true, evRes: true };
  function blank() { return { v: 1, cfg: {}, villages: {}, log: [], ui: {}, run: {} }; }
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "null");
      if (o && o.v === 1) {
        o.villages = o.villages || {}; o.log = o.log || []; o.ui = o.ui || {}; o.run = o.run || {}; o.cfg = o.cfg || {};
        return o;
      }
    } catch (e) { /* bozuk veri: sıfırdan başla */ }
    return blank();
  }
  let DB = load();
  if (!DB.run.mig7300) { DB.run.mig7300 = 1; DB.run.bgRaidBad = 0; DB.run.glBad = 0; DB.run.glNext = 0; if ((DB.run.stopO || 0) > Date.now() + 6 * 3600000) DB.run.stopO = Date.now() + 6 * 3600000; if (DB.run.job && DB.run.job.type === "train") DB.run.job = null; if (Object.keys(DB.villages).length) save(); }
  if (!DB.run.setupDone && (Object.keys(DB.villages).length || DB.log.length)) { for (const k in OLDDEF) if (!(k in DB.cfg)) DB.cfg[k] = OLDDEF[k]; DB.run.setupDone = true; save(); }
  if (!DB.run.mig7118) { const A = DB.run.attacks || {}; for (const d in A) if (!A[d].src) delete A[d]; DB.run.mig7118 = 1; save(); }
  if (!DB.run.mig71118) { DB.cfg.orFillAll = true; if (!(DB.cfg.orMaxSend > 500)) DB.cfg.orMaxSend = 9999; if (!(DB.cfg.orEvery > 0) || DB.cfg.orEvery > 20) DB.cfg.orEvery = 15; DB.run.mig71118 = 1; save(); }
  if (!DB.run.mig71116) { if (!(DB.cfg.orRadius >= 15)) DB.cfg.orRadius = 15; DB.cfg.groupOn = false; DB.run.mig71116 = 1; save(); }
  if (!DB.run.mig71115) { DB.cfg.tsOn = false; DB.run.mig71115 = 1; save(); }
  if (!DB.run.mig71114) {
    for (const k of ["orOn", "shipOn", "pullOn", "routeOn", "fdOn", "healOn", "heroProd", "trainOn", "resOn", "smithOn", "buildOn", "rewOn", "questOn", "advOn", "reviveOn", "settleOn", "ointOn", "bucketOn", "orHunt", "heroHunt"]) DB.cfg[k] = true;
    DB.cfg.groupOn = false; DB.cfg.breaks = false;
    for (const did in DB.villages) if (DB.villages[did].raidOn === undefined || DB.villages[did].raidOn === false) { DB.villages[did].raidOn = true; DB.villages[did].raidNext = 0; }
    DB.run.round = {}; DB.run.mig71114 = 1; save();
  }
  if (!DB.run.mig7115) { DB.cfg.actPerHour = 0; DB.run.mig7115 = 1; save(); }
  if (!DB.run.mig7112) { for (const k of ["evOn", "evRes", "atkOn", "ofOn", "starveGuard"]) DB.cfg[k] = true; DB.run.mig7112 = 1; save(); }
  if (DB.cfg.observer || DB.cfg.userPause) { DB.cfg.observer = false; DB.cfg.userPause = 0; save(); }
  // 7.12: "tüm askeri gönder" kaldırıldı · ilk sefer 3, en az 2 · hayvanlı vahaya saldırı ve Turnuva Alanı kapalı
  if (!DB.run.mig7120) { DB.cfg.orFillAll = false; if (!(DB.cfg.orEmpty > 0) || DB.cfg.orEmpty === 5) DB.cfg.orEmpty = 3; if (!(DB.cfg.orMin >= 1)) DB.cfg.orMin = 2; DB.cfg.orHunt = false; DB.cfg.tsOn = false; if (DB.cfg.batchMin === 5) DB.cfg.batchMin = 1; if (DB.cfg.trainMin === 8) DB.cfg.trainMin = 3; if (DB.cfg.trainMax === 20) DB.cfg.trainMax = 8; DB.run.mig7120 = 1; save(); }
  // 7.12.2: NPC takası sadece merkez köyde (kullanıcı istedi: merkezde dengele, hemen asker bas)
  if (!DB.run.mig7122) { DB.cfg.npcOn = true; DB.cfg.npcHub = true; DB.run.mig7122 = 1; save(); }
  if (!DB.run.mig7135) { DB.cfg.gfOn = true; DB.run.gfNext = 0; DB.run.mig7135 = 1; save(); }
  if (!DB.run.mig7136) { DB.run.bgRaidBad = 0; for (const id in DB.villages) DB.villages[id].raidNext = 0; DB.run.mig7136 = 1; save(); }
  if (!DB.run.mig7137) { DB.run.bgRaidBad = 0; DB.run.tileApiBad = 0; DB.run.advNext = 0; DB.run.tf = {}; for (const id in DB.villages) DB.villages[id].raidNext = 0; DB.run.mig7137 = 1; save(); }
  if (!DB.run.mig7139) { DB.run.bgRaidBad = 0; DB.run.tileApiBad = 0; DB.run.hprodNext = 0; DB.run.mig7139 = 1; save(); }
  if (!DB.run.mig7391) { DB.run.mig7391 = 1; if ((DB.run.stopO || 0) > Date.now()) { DB.run.orCap = { r: 20, at: Date.now() }; for (const id in DB.villages) DB.villages[id].raidNext = 0; } DB.run.stopO = 0; if (Object.keys(DB.villages).length) save(); }
  if (!DB.run.mig7140) { if (!(DB.cfg.orRadius >= 25)) DB.cfg.orRadius = 25; DB.run.orWide = 0; DB.run.orRescan = 1; DB.run.bgRaidBad = 0; for (const id in DB.villages) DB.villages[id].raidNext = 0; DB.run.mig7140 = 1; save(); }
  if (!DB.run.mig7150) { DB.cfg.orRadius = 30; DB.cfg.inR = 30; DB.cfg.inDays = 1; DB.cfg.infR = 10; DB.cfg.orUnit = 0; if (DB.run.setupDone) DB.cfg.inOn = true; DB.run.orWide = 0; DB.run.orRescan = 1; DB.run.inaForce = 1; DB.run.bgRaidBad = 0; for (const id in DB.villages) { DB.villages[id].raidU = 0; DB.villages[id].raidNext = 0; } DB.run.mig7150 = 1; save(); }
  if (!DB.run.mig7162) { DB.run.inaForce = 1; DB.run.mig7162 = 1; save(); }
  if (!DB.run.mig7163) { DB.cfg.inMaxPop = 0; DB.run.inaForce = 1; DB.run.mig7163 = 1; save(); }
  if (!DB.run.mig7168) { DB.run.inaForce = 1; DB.run.mig7168 = 1; save(); }
  if (!DB.run.mig7169) { DB.cfg.gfOn = false; DB.run.mig7169 = 1; save(); }
  if (!DB.run.mig7471) { DB.cfg.scMax = 25; DB.run.mig7471 = 1; save(); } // 7.47.1 (kullanıcı 26.12): 25'ten fazla savunmalı köye saldırılmaz
  if (!DB.run.mig7240) { const q = DB.cfg; if (q.glEvery == null || q.glEvery > 4) q.glEvery = 4; if (q.gfEvery == null || q.gfEvery > 15) q.gfEvery = 15; if (q.orEvery == null || q.orEvery > 10) q.orEvery = 10; DB.run.glNext = 0; for (const id in DB.villages) DB.villages[id].raidNext = 0; DB.run.mig7240 = 1; save(); }
  if (!DB.run.mig7170) { DB.run.glBad = 0; DB.run.glNext = 0; DB.run.inaForce = 1; DB.run.mig7170 = 1; save(); }
  const cfg = () => Object.assign({}, DEF, DB.cfg);
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); }
    catch (e) {
      DB.log = DB.log.slice(-100);
      try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e2) { try { localStorage.removeItem("betty7inact:" + HOST); localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e3) { /* depolama dolu */ } }
    }
  }
  // Başka sekme yazmış olabilir: her değişiklikte en güncel veriyi alıp üstüne yaz.
  function mutate(fn) { DB = load(); fn(DB); save(); }
  const BUILD_KEYS = ["buildOn", "queueMax", "flexible", "fieldMode", "cropMin", "npcOn", "observer"];
  function setCfg(k, v) { mutate((d) => { d.cfg[k] = v; if (BUILD_KEYS.indexOf(k) >= 0) for (const id in d.villages) d.villages[id].buildNext = 0; }); }

  // 7.32: bir düğme/sayfa ilk denemede okunamazsa Günlük'e yazılmaz, sessizce tekrar denenir. 6 saat içinde 3. kez olursa yazılır.
  const HICRE = /bulunamadı|okunamadı|gönderilemedi|kabul etmedi|açılmadı|düğmesi yok|formu yok|uyuşmadı|sayfası yüklenmedi|cevap yok/i;
  let ptBusy = false; // sayfa testi sürüyor mu
  function hicQuiet(level, text) {
    if (level === "err" || level === "ok" || ptBusy || /🛡|saldırı|Kahraman ölü/.test(text) || !HICRE.test(text)) return false;
    const k = text.replace(/\d+/g, "#").slice(0, 70); let hide = true;
    mutate((d) => {
      const H = d.run.hic = d.run.hic || {}; for (const q in H) if (now() - H[q].t > 6 * 60 * MIN) delete H[q];
      const h = H[k] = H[k] || { n: 0 }; h.n++; h.t = now(); hide = h.n < 3;
      d.run.hicLog = (d.run.hicLog || []).concat([[now(), text.slice(0, 220)]]).slice(-30);
    });
    return hide;
  }
  // İlk iki aksaklıkta kısa bekleyip yine dene, sonra normal bekleme
  function tryW(key, w) { let n = 0; mutate((d) => { const T = d.run.tryW = d.run.tryW || {}, x = T[key] && now() - T[key].t < 6 * 60 * MIN ? T[key] : { n: 0 }; x.n++; x.t = now(); T[key] = x; n = x.n; }); return n < 3 ? rnd(2, 4) * MIN : w; }
  function log(level, text) {
    if (hicQuiet(level, text)) return;
    mutate((d) => {
      const last = d.log[d.log.length - 1];
      if (last && last[2] === text && now() - last[0] < 10 * MIN) { last[0] = now(); last[3] = (last[3] || 1) + 1; }
      else d.log.push([now(), level, text, 1]);
      if (d.log.length > 400) d.log = d.log.slice(-400);
    });
    if (ui.view === "log") render();
  }

  // ------------------------------------------------------------------ tek sekme kilidi
  let TAB = window.BettyApp ? "uygulama" : sessionStorage.getItem("betty7tab"); // uygulamada dünya başına tek sayfa var: taze pencere 45 sn beklemesin
  if (!TAB) { TAB = Math.random().toString(36).slice(2, 10); sessionStorage.setItem("betty7tab", TAB); }
  function lockInfo() { try { return JSON.parse(localStorage.getItem(LOCK) || "null"); } catch (e) { return null; } }
  function haveLock() {
    const l = lockInfo();
    if (!l || l.tab === TAB || now() - l.t > 45000) {
      try { localStorage.setItem(LOCK, JSON.stringify({ tab: TAB, t: now() })); } catch (e) { /* depolama dolu */ }
      return true;
    }
    return false;
  }
  function takeLock() { localStorage.setItem(LOCK, JSON.stringify({ tab: TAB, t: now() })); }

  // ------------------------------------------------------------------ OKUYUCULAR (sayfa ya da indirilen sayfa)
  function readVillageList(doc) {
    const box = $("#sidebarBoxVillagelist, #sidebarBoxVillageList, .villageList", doc);
    const list = []; let active = null;
    if (!box) return { list, active };
    const seen = {};
    for (const el of $$('[data-did], a[href*="newdid="]', box)) {
      if (el.closest(".listEntry.group, [data-groupid]")) continue; // grup başlığı köy değil
      const did = String(el.getAttribute("data-did") || ((el.getAttribute("href") || "").match(/newdid=(\d+)/) || [])[1] || "");
      if (!/^\d+$/.test(did) || seen[did]) continue;
      seen[did] = 1;
      const entry = el.closest(".listEntry") || el;
      const name = clean(($(".name", entry) || entry).textContent).replace(/\s+/g, " ").trim().slice(0, 40) || "Köy " + did;
      if (/(^|\s)active(\s|$)/.test(entry.className + " " + el.className)) active = did;
      const ct = clean(($(".coordinatesGrid, [class*='coordinate']", entry) || {}).textContent || "");
      const c = ct.match(/(-?\d+)\s*\|\s*(-?\d+)/);
      list.push(c ? { did, name, x: +c[1], y: +c[2] } : { did, name });
    }
    // 7.12.4: köy adı kutusu (sağ üstte açık köyün adı) en güvenilir işaret; listedeki "active" sınıfı bazen yanlış köyü gösteriyor
    if (list.length > 1) { try { const names = {}; for (const v of list) names[v.name.toLowerCase()] = (names[v.name.toLowerCase()] ? "x" : v.did); for (const inp of $$("input", doc)) { if (inp.closest("#content, .contentContainer, #build, form") && !inp.closest("#sidebarBoxActiveVillage, #villageName, .villageInput")) continue; const k = clean(inp.value || "").replace(/\s+/g, " ").trim().toLowerCase(); if (k && names[k] && names[k] !== "x") { active = names[k]; break; } } } catch (e) { /* yok */ } }
    if (!active && list.length) active = activeFallback(doc, list);
    return { list, active };
  }
  // 7.11.23: telefonda köy listesinde "active" işareti okunamazsa: köy adı kutusu, adres, son gidilen köy
  function activeFallback(doc, list) {
    try {
      const names = {}; for (const v of list) names[v.name.toLowerCase()] = (names[v.name.toLowerCase()] ? "x" : v.did);
      for (const inp of $$("input", doc)) { const k = clean(inp.value || "").replace(/\s+/g, " ").trim().toLowerCase(); if (k && names[k] && names[k] !== "x") return names[k]; }
      if (doc === document) {
        const u = new URL(location.href).searchParams.get("newdid"); if (u && list.some((v) => v.did === u)) return u;
        const n = JSON.parse(sessionStorage.getItem("betty7nav") || "null"); if (n && Date.now() - n.t < 90000 && list.some((v) => v.did === n.did)) return n.did;
      }
    } catch (e) { /* yok */ }
    return null;
  }

  function levelOf(el) {
    const a = el.getAttribute("data-level");
    if (a != null && a !== "") return num(a);
    const c = $("[data-level]", el);
    if (c) return num(c.getAttribute("data-level"));
    const m = (el.getAttribute("class") || "").match(/(?:^|\s)level(\d+)(?:\s|$)/);
    if (m) return +m[1];
    const lab = $(".labelLayer, .level", el);
    if (lab) return num(lab.textContent);
    return null;
  }
  function hrefInfo(a) {
    const h = a && a.getAttribute && a.getAttribute("href");
    if (!h) return {};
    try {
      const u = new URL(h, location.origin);
      const id = +(u.searchParams.get("inslot") || u.searchParams.get("id") || 0);
      // /building?id=<gid>&inslot=<yuva>: burada id binanın türüdür
      const gid = u.searchParams.get("inslot") ? +u.searchParams.get("id") : +(u.searchParams.get("gid") || 0);
      return { id, gid };
    } catch (e) { return {}; }
  }

  // Tarlalar (yuva 1-18)
  function readFields(doc) {
    const out = {};
    for (const el of $$("#resourceFieldContainer a, #resourceFieldContainer [data-aid], #resourceFieldContainer .level", doc)) {
      const cls = " " + (el.getAttribute("class") || "") + " ";
      const hi = hrefInfo(el.tagName === "A" ? el : $("a", el));
      let id = +(el.getAttribute("data-aid") || (cls.match(/ buildingSlot(\d+) /) || [])[1] || hi.id || 0);
      if (!(id >= 1 && id <= 18)) continue;
      let gid = +(el.getAttribute("data-gid") || (cls.match(/ gid(\d+) /) || [])[1] || hi.gid || 0);
      if (!(gid >= 1 && gid <= 4)) continue;
      const lv = levelOf(el);
      if (lv == null) continue;
      const uc = / underConstruction /.test(cls) || !!$(".underConstruction", el);
      if (!out[id] || lv > out[id].lv) out[id] = { gid, lv, uc };
    }
    return out;
  }

  // Köy içi binalar (yuva 19-40)
  function readSlots(doc) {
    const out = {};
    for (const el of $$("#villageContent .buildingSlot[data-aid]", doc)) {
      const id = +el.getAttribute("data-aid");
      if (!(id >= 19 && id <= 40)) continue;
      let gid = +(el.getAttribute("data-gid") || 0);
      if (!gid) { const m = (el.getAttribute("class") || "").match(/(?:^|\s)g(\d+)(?:\s|$)/); if (m) gid = +m[1]; }
      if (!gid) { out[id] = { gid: 0, lv: 0, uc: false }; continue; }
      const a = $("a", el);
      const lv = levelOf(a && a.hasAttribute("data-level") ? a : el) || 0;
      const uc = /underConstruction/.test(el.className) || !!$(".underConstruction", el);
      out[id] = { gid, lv, uc };
    }
    return out;
  }

  // Kaynak, depo kapasitesi, boş tahıl
  function readStock(doc, live) {
    const n = (sel) => { const e = $(sel, doc); return e ? num(e.textContent) : null; };
    const s = {
      res: [n("#l1"), n("#l2"), n("#l3"), n("#l4")],
      wh: n("#stockBar .warehouse .capacity .value, #stockBarWarehouse"),
      gr: n("#stockBar .granary .capacity .value, #stockBarGranary"),
      free: n("#stockBarFreeCrop"),
      prod: null,
    };
    let r = null;
    if (live) { try { r = window.resources; } catch (e) { r = null; } }
    if (!r) r = resourcesFromScripts(doc);
    if (r) {
      const st = r.storage, mx = r.maxStorage || r.capacity, pr = r.production;
      if (st && s.res.some((v) => v == null)) s.res = [1, 2, 3, 4].map((i) => Math.floor(+st["l" + i]));
      if (mx) { if (s.wh == null) s.wh = +mx.l1; if (s.gr == null) s.gr = +(mx.l4 || mx.l1); }
      if (pr) { s.prod = [1, 2, 3, 4].map((i) => Math.round(+pr["l" + i])); if (s.free == null && pr.l5 != null) s.free = Math.round(+pr.l5); }
    }
    if (!s.prod) {
      const rows = $$("#production tbody tr", doc).map((tr) => num(($(".num", tr) || {}).textContent));
      if (rows.length >= 4 && rows.slice(0, 4).every((v) => v != null)) s.prod = rows.slice(0, 4);
    }
    return s.res.every((v) => v != null) ? s : null;
  }
  function resourcesFromScripts(doc) {
    for (const sc of $$("script", doc)) {
      const t = sc.textContent || "";
      const i = t.indexOf("resources");
      if (i < 0 || t.indexOf("production") < 0) continue;
      const m = t.match(/resources\s*=\s*(\{[\s\S]*?\})\s*;/);
      if (!m) continue;
      try { return JSON.parse(m[1]); } catch (e) { /* biçim farklı */ }
    }
    return null;
  }

  // İnşaat sırası
  function readQueue(doc, at) {
    const out = [];
    for (const li of $$(".buildingList li", doc)) {
      const nameEl = $(".name", li) || li;
      const txt = clean(nameEl.textContent).replace(/\s+/g, " ").trim();
      const lv = num((txt.match(/(\d+)\s*$/) || [])[1]);
      const tm = $(".timer", li);
      let sec = tm ? num(tm.getAttribute("value")) : null;
      if (sec == null && tm) { const m = clean(tm.textContent).match(/(\d+):(\d\d):(\d\d)/); if (m) sec = +m[1] * 3600 + +m[2] * 60 + +m[3]; }
      out.push({ name: txt.replace(/\s*(Level|Seviye|Stufe)\s*\d+\s*$/i, "").trim(), lv, ends: sec != null ? (tm && doc === document ? timerEnd(tm, sec) : at + sec * 1000) : null });
    }
    return out;
  }

  // ------------------------------------------------------------------ köy kimliği
  // Tek köyken oyun köy listesini göstermeyebilir. O zaman veriyi "tek" adıyla saklarız.
  // Liste görünür olunca "tek" kaydı EN ESKİ köye (en küçük numara) taşınır: ana köy odur.
  // (Betty 6'daki "yeni köye taşındı" hatası bu kuralla olmaz.)
  function settleSingle(d, list) {
    if (!d.villages.tek || !list.length) return;
    const oldest = list.map((v) => v.did).sort((a, b) => +a - +b)[0];
    const tgt = d.villages[oldest] || {};
    const src = d.villages.tek;
    for (const k in src) if (tgt[k] === undefined) tgt[k] = src[k];
    d.villages[oldest] = tgt;
    delete d.villages.tek;
  }

  function readTroops(doc) {
    const tb = doc.querySelector("#troops"); if (!tb) return null;
    const list = {}; const cnt = {};
    for (const tr of tb.querySelectorAll("tr")) {
      const ic = tr.querySelector('[class*="unit u"]'); const nm = tr.querySelector(".num"); if (!ic || !nm) continue;
      const m = (ic.getAttribute("class") || "").match(/\bu(\d+)\b/); if (!m) continue;
      const id = +m[1]; if (id > 80 || id === 0) continue;
      const t = Math.floor((id - 1) / 10) + 1, u = ((id - 1) % 10) + 1; if (t === 4 || t === 5) continue;
      const n = num(nm.textContent) || 0;
      list[t + ":" + u] = (list[t + ":" + u] || 0) + n; cnt[t] = (cnt[t] || 0) + n;
    }
    const tribeSeen = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 0;
    return { list, tribe: tribeSeen };
  }
  // 7.32.4: yeni oyunda daha asker yokken ırkı köy resminin sınıfından oku (tribe3, gaul …)
  function readTribeCls(doc) {
    const W = { roman: 1, teuton: 2, gaul: 3, egyptian: 6, hun: 7, spartan: 8 }, c = {};
    const box = doc.querySelector("#villageContent, #village_map, #resourceFieldContainer"); if (!box) return 0;
    for (const e of [box].concat([...box.querySelectorAll("[class]")])) {
      const m = (e.getAttribute("class") || "").toLowerCase().match(/(?:^|\s)(?:tribe([123678])|(roman|teuton|gaul|egyptian|hun|spartan)s?)(?=\s|$)/);
      if (m) { const t = m[1] ? +m[1] : W[m[2]]; c[t] = (c[t] || 0) + 1; }
    }
    return +Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 0;
  }
  function absorb(doc, live, source) {
    const at = now();
    const kind = live ? pageKind() : source;
    const vl = readVillageList(doc);
    let did = vl.active || (vl.list.length === 1 ? vl.list[0].did : null);
    if (!did && !vl.list.length && live && (DB.order || []).length > 1) { try { const n = JSON.parse(sessionStorage.getItem("betty7nav") || "null"); const u = new URL(location.href).searchParams.get("newdid"); const c = u || (n && Date.now() - n.t < 90000 ? n.did : null); if (c && DB.villages[c]) did = c; else if (DB.activeDid && DB.villages[DB.activeDid]) did = DB.activeDid; } catch (e) { /* yok */ } }
    if (!did && !vl.list.length && !(DB.order || []).length) did = "tek";
    if (!did) return null;
    const stock = readStock(doc, live);
    const queue = (kind === "fields" || kind === "village") ? readQueue(doc, live ? PAGE_AT : at) : null;
    const fields = kind === "fields" ? readFields(doc) : null;
    const slots = kind === "village" ? readSlots(doc) : null;
    const troops = kind === "fields" ? readTroops(doc) : null;
    const tcls = (kind === "fields" || kind === "village") && !DB.run.tribeSeen ? readTribeCls(doc) : 0;
    mutate((d) => {
      settleSingle(d, vl.list);
      // köy listesi: isim ve koordinat
      for (const v of vl.list) {
        const o = d.villages[v.did] || (d.villages[v.did] = { raidOn: true });
        o.name = v.name; if (v.x != null) { o.x = v.x; o.y = v.y; }
      }
      if (vl.list.length) d.order = vl.list.map((v) => v.did);
      const o = d.villages[did] || (d.villages[did] = { raidOn: true });
      if (did === "tek" && !o.name) o.name = "Ana köy";
      if (stock) { o.stock = stock; o.stockAt = at; }
      if (queue) { o.queue = queue; o.queueAt = at; }
      if (fields && Object.keys(fields).length >= 15) { o.fields = fields; o.fieldsAt = at; }
      if (slots && Object.keys(slots).length >= 10) { o.slots = slots; o.slotsAt = at; }
      if (troops) {
        o.troops = troops.list; o.troopsAt = live ? PAGE_AT : at;
        if (troops.tribe) d.run.tribeSeen = troops.tribe;
        o.troopsMax = o.troopsMax || {};
        for (const k in troops.list) { const [t, u] = k.split(":").map(Number); const m = o.troopsMax[t] || (o.troopsMax[t] = {}); m[u] = Math.max(m[u] || 0, troops.list[k]); }
      }
      if (tcls && !d.run.tribeSeen) d.run.tribeSeen = tcls;
      if (live) d.activeDid = did;
    });
    return did;
  }

  // ------------------------------------------------------------------ zamanlama ve güvenlik
  let userAt = +(sessionStorage.getItem("betty7user") || 0);
  let panelEls = [];
  const mine = (e) => panelEls.some((x) => x && x.contains(e.target));
  for (const ev of ["pointerdown", "keydown"]) {
    window.addEventListener(ev, (e) => {
      if (e.isTrusted && mine(e)) panelAt = now();
      if (e.isTrusted && !mine(e)) { userAt = now(); sessionStorage.setItem("betty7user", String(userAt)); }
    }, true);
  }
  const userBusy = () => cfg().userPause > 0 && now() - userAt < cfg().userPause * MIN;

  function inWorkHours() {
    const c = cfg();
    const toMin = (s) => { const m = String(s).match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
    const a = toMin(c.workFrom), b = toMin(c.workTo);
    if (a == null || b == null || (a === 0 && b >= 1440)) return true;
    const d = new Date(), t = d.getHours() * 60 + d.getMinutes();
    return a <= b ? t >= a && t < b : t >= a || t < b;
  }
  function breakState() {
    const c = cfg();
    if (!c.breaks) return { rest: false };
    let r = DB.run;
    if (!r.mode || !r.until || now() >= r.until) {
      mutate((d) => {
        const rest = d.run.mode === "work" && d.run.until && now() >= d.run.until;
        d.run.mode = rest ? "rest" : "work";
        d.run.until = now() + (rest ? pick(c.restMins) : pick(c.workMins)) * MIN;
      });
      r = DB.run;
    }
    return { rest: r.mode === "rest", until: r.until };
  }
  function actOk() {
    const t = now();
    const acts = (DB.run.acts || []).filter((x) => x > t - 3600000);
    return !(cfg().actPerHour > 0) || acts.length < cfg().actPerHour;
  }
  function actFreeAt() { const a = (DB.run.acts || []).filter((x) => x > now() - 3600000).sort((x, y) => x - y); const k = a.length - cfg().actPerHour; return k >= 0 ? a[k] + 3600000 : now(); }
  function actMark() { mutate((d) => { d.run.acts = (d.run.acts || []).filter((x) => x > now() - 3600000); d.run.acts.push(now()); }); }

  // ------------------------------------------------------------------ GÖREVLER
  // Her görev: id, ad, ne zaman (due), çalıştır (run). Aşama 2+ yeni görevleri buraya ekler.
  // navigates: true olan görevler sayfa değiştirir; gözlem modunda çalışmaz.
  const TASKS = [];
  function addTask(t) { TASKS.push(t); }

  async function fetchDoc(path) {
    const r = await fetch(path, { credentials: "same-origin" });
    if (!r.ok) throw new Error(path + " açılmadı (" + r.status + ")");
    return new DOMParser().parseFromString(await r.text(), "text/html");
  }

  // Görev: diğer köyleri arka planda oku (sayfayı değiştirmez, ama sunucudaki aktif köyü
  // kısa süreliğine değiştirir; sonunda geri alır)
  addTask({
    id: "scan", name: "Köyleri arka planda oku", navigates: false,
    enabled: () => cfg().bgScan,
    due: () => {
      const order = DB.order || [];
      if (order.length < 2) return Infinity;
      let soonest = Infinity;
      for (const did of order) soonest = Math.min(soonest, (DB.villages[did] || {}).scanNext || 0);
      return soonest;
    },
    run: async () => {
      const c = cfg();
      const order = (DB.order || []).slice();
      const back = DB.activeDid;
      let n = 0;
      try {
        for (const did of order) {
          const v = DB.villages[did] || {};
          if ((v.scanNext || 0) > now()) continue;
          for (const page of ["dorf1", "dorf2"]) {
            const doc = await fetchDoc("/" + page + ".php?newdid=" + did);
            const shown = readVillageList(doc).active;
            if (shown && shown !== did) throw new Error("köy " + did + " açılamadı");
            absorb(doc, false, page === "dorf1" ? "fields" : "village");
            await sleep(rnd(1200, 3000));
          }
          mutate((d) => { (d.villages[did] = d.villages[did] || {}).scanNext = now() + rnd(c.scanMin, c.scanMax) * MIN; });
          n++;
        }
      } finally {
        if (back && back !== "tek") { try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin" }); } catch (e) { /* önemli değil */ } }
      }
      if (n) log("ok", n + " köy arka planda okundu");
    },
  });

  // ================================================================== AŞAMA 2: İNŞAAT BEYNİ
  // Bina verileri: maliyet (c), katsayı (k), nüfus (u), kültür puanı tabanı (cp),
  // süre formülü (t: a·k^(sv−1) − b saniye, hız 1), en yüksek seviye (m), ön koşullar (p),
  // çoklu yapılabilir mi (multi), sabit yuva (slot).
  const TM = (a, k, b) => [a, k == null ? 1.16 : k, b == null ? 1875 : b];
  const BD = {
    1: { c: [40, 100, 50, 60], k: 1.67, u: 2, cp: 1, t: TM(1780 / 3, 1.6, 1000 / 3), m: 10, field: 1 },
    2: { c: [80, 40, 80, 50], k: 1.67, u: 2, cp: 1, t: TM(1660 / 3, 1.6, 1000 / 3), m: 10, field: 1 },
    3: { c: [100, 80, 30, 60], k: 1.67, u: 3, cp: 1, t: TM(2350 / 3, 1.6, 1000 / 3), m: 10, field: 1 },
    4: { c: [70, 90, 70, 20], k: 1.67, u: 0, cp: 1, t: TM(1450 / 3, 1.6, 1000 / 3), m: 10, field: 1 },
    5: { c: [520, 380, 290, 90], k: 1.8, u: 4, cp: 1, t: TM(5400, 1.5, 2400), m: 5, p: { 1: 10, 15: 5 } },
    6: { c: [440, 480, 320, 50], k: 1.8, u: 3, cp: 1, t: TM(5240, 1.5, 2400), m: 5, p: { 2: 10, 15: 5 } },
    7: { c: [200, 450, 510, 120], k: 1.8, u: 6, cp: 1, t: TM(6480, 1.5, 2400), m: 5, p: { 3: 10, 15: 5 } },
    8: { c: [500, 440, 380, 1240], k: 1.8, u: 3, cp: 1, t: TM(4240, 1.5, 2400), m: 5, p: { 4: 5, 15: 5 } },
    9: { c: [1200, 1480, 870, 1600], k: 1.8, u: 4, cp: 1, t: TM(6080, 1.5, 2400), m: 5, p: { 4: 10, 8: 5, 15: 5 } },
    10: { c: [130, 160, 90, 40], u: 1, cp: 1, t: TM(3875), p: { 15: 1 }, multi: 1 },
    11: { c: [80, 100, 70, 20], u: 1, cp: 1, t: TM(3475), p: { 15: 1 }, multi: 1 },
    13: { c: [180, 250, 500, 160], u: 4, cp: 2, t: TM(3875), p: { 15: 3, 22: 1 } },
    14: { c: [1750, 2250, 1530, 240], u: 1, cp: 1, t: TM(5375), p: { 16: 15 } },
    15: { c: [70, 40, 60, 20], u: 2, cp: 2, t: TM(3875) },
    16: { c: [110, 160, 90, 70], u: 1, cp: 1, t: TM(3875), slot: 39 },
    17: { c: [80, 70, 120, 70], u: 4, cp: 3, t: TM(3675), p: { 15: 3, 10: 1, 11: 1 } },
    18: { c: [180, 130, 150, 80], u: 3, cp: 4, t: TM(3875), p: { 15: 1 } },
    19: { c: [210, 140, 260, 120], u: 4, cp: 1, t: TM(3875), p: { 15: 3, 16: 1 } },
    20: { c: [260, 140, 220, 100], u: 5, cp: 2, t: TM(4075), p: { 13: 3, 22: 5 } },
    21: { c: [460, 510, 600, 320], u: 3, cp: 3, t: TM(4875), p: { 15: 5, 22: 10 } },
    22: { c: [220, 160, 90, 40], u: 4, cp: 4, t: TM(3875), p: { 15: 3, 19: 3 } },
    23: { c: [40, 50, 30, 10], u: 0, cp: 1, t: TM(2175, 1.16, 1875), m: 10, multi: 1 },
    24: { c: [1250, 1110, 1260, 600], u: 4, cp: 5, t: TM(14375), p: { 15: 10, 22: 10 } },
    25: { c: [580, 460, 350, 180], u: 1, cp: 2, t: TM(3875), p: { 15: 5 } },
    26: { c: [550, 800, 750, 250], u: 1, cp: 5, t: TM(6875), p: { 15: 5, 18: 1 } },
    27: { c: [2880, 2740, 2580, 990], k: 1.26, u: 4, cp: 6, t: TM(9875), p: { 15: 10 } },
    28: { c: [1400, 1330, 1200, 400], u: 3, cp: 3, t: TM(4875), p: { 17: 20, 20: 10 } },
    29: { c: [630, 420, 780, 360], u: 4, cp: 1, t: TM(3875), p: { 19: 20 } },
    30: { c: [780, 420, 660, 300], u: 5, cp: 2, t: TM(4075), p: { 20: 20 } },
    31: { c: [70, 90, 170, 70], u: 0, cp: 1, t: TM(3875), slot: 40 },
    32: { c: [120, 200, 0, 80], u: 0, cp: 1, t: TM(3875), slot: 40 },
    33: { c: [160, 100, 80, 60], u: 0, cp: 1, t: TM(3875), slot: 40 },
    34: { c: [155, 130, 125, 70], u: 2, cp: 1, t: TM(5950, 2, 0), p: { 15: 5 } },
    36: { c: [100, 100, 100, 100], u: 4, cp: 1, t: TM(2000), p: { 16: 1 }, multi: 1 },
    37: { c: [700, 670, 700, 240], k: 1.33, u: 2, cp: 1, t: TM(2300), p: { 15: 3, 16: 1 } },
    38: { c: [650, 800, 450, 200], u: 1, cp: 1, t: TM(10875), p: { 15: 10 }, multi: 1 },
    39: { c: [400, 500, 350, 100], u: 1, cp: 1, t: TM(8875), p: { 15: 10 }, multi: 1 },
  };
  const BUILDABLE = [15, 10, 11, 16, 17, 18, 19, 20, 21, 22, 13, 23, 24, 25, 26, 37, 34, 5, 6, 7, 8, 9, 14, 27, 28, 29, 30, 33, 36, 38, 39];
  const SPEED = (() => { const m = HOST.match(/\.x(\d+)\./); return m ? +m[1] : 1; })();
  const r5 = (v) => Math.round(v / 5) * 5;
  const bk = (g) => (BD[g] && BD[g].k) || 1.28;
  const maxLv = (g, capital) => (BD[g] && BD[g].field ? (capital ? 20 : 10) : (BD[g] && BD[g].m) || 20);
  function costOf(g, lv) { const d = BD[g]; return d ? d.c.map((v) => r5(v * Math.pow(bk(g), lv - 1))) : null; }
  function cpAt(g, lv) { const d = BD[g]; return d && lv > 0 ? Math.round(d.cp * Math.pow(1.2, lv)) : 0; }
  function cpGain(g, lv) { return cpAt(g, lv) - cpAt(g, lv - 1); }
  function buildSecs(g, lv, mb) {
    const d = BD[g]; if (!d) return 600;
    const [a, k, b] = d.t;
    const base = Math.max(30, a * Math.pow(k, lv - 1) - b);
    return Math.round((base * Math.pow(0.964, Math.max(0, (mb || 1) - 1))) / SPEED);
  }
  const PRODT = [2, 5, 9, 15, 22, 33, 50, 70, 100, 145, 200, 280, 375, 495, 635, 800, 1000, 1300, 1600, 2000, 2450, 3050];
  const fieldProd = (lv) => Math.round(PRODT[Math.min(lv, 21)] * 1.4) * SPEED;
  const STORE = (lv) => (lv <= 0 ? 800 : Math.round((2120 * Math.pow(1.2, lv) - 1320) / 100) * 100);

  // İngilizce/Türkçe sıradaki inşaat adlarından bina türünü bul (sıradaki seviyeleri saymak için)
  const QNAME = {
    woodcutter: 1, oduncu: 1, "clay pit": 2, "kil ocağı": 2, "iron mine": 3, "demir madeni": 3, cropland: 4, tarla: 4,
    sawmill: 5, brickyard: 6, "iron foundry": 7, "grain mill": 8, bakery: 9, warehouse: 10, granary: 11, smithy: 13,
    "tournament square": 14, "main building": 15, "rally point": 16, marketplace: 17, embassy: 18, barracks: 19,
    stable: 20, workshop: 21, academy: 22, cranny: 23, "town hall": 24, residence: 25, palace: 26, treasury: 27,
    "trade office": 28, "great barracks": 29, "great stable": 30, "city wall": 31, "earth wall": 32, palisade: 33,
    "stonemason's lodge": 34, trapper: 36, "hero's mansion": 37, "great warehouse": 38, "great granary": 39,
  };
  QNAME.pazar = 17; QNAME["dökümhane"] = 7;
  for (const g in BNAME) QNAME[BNAME[g].toLocaleLowerCase("tr")] = +g;
  const qGid = (name) => QNAME[String(name || "").toLocaleLowerCase("tr").trim()] || QNAME[String(name || "").toLowerCase().trim()] || 0;

  // Köyün "etkin" durumu: okunan seviyeler + inşa halindekiler + Betty'nin az önce başlattıkları
  function villageState(v) {
    const S = { slot: {}, byGid: {}, empty: [], fieldsKnown: !!v.fields, slotsKnown: !!v.slots };
    const started = v.started || {};
    const put = (id, gid, lv, uc) => {
      let e = lv + (uc ? 1 : 0);
      const st = started[id];
      if (st && st.gid === gid && now() - st.t < 6 * 3600000) e = Math.max(e, st.to);
      S.slot[id] = { gid, lv: e };
    };
    for (const id in v.fields || {}) { const f = v.fields[id]; put(+id, f.gid, f.lv, f.uc); }
    for (const id in v.slots || {}) { const s = v.slots[id]; if (s.gid) put(+id, s.gid, s.lv, s.uc); else if (!(started[id] && now() - started[id].t < 6 * 3600000)) S.empty.push(+id); else S.slot[id] = { gid: started[id].gid, lv: started[id].to }; }
    for (const id in S.slot) { const s = S.slot[id]; S.byGid[s.gid] = Math.max(S.byGid[s.gid] || 0, s.lv); }
    for (const q of v.queue || []) { const g = qGid(q.name); if (g && q.lv && (!q.ends || q.ends > now()) && !BD[g].field) S.byGid[g] = Math.max(S.byGid[g] || 0, q.lv); }
    if (!S.byGid[15] && v.slots && v.slots[26] == null) S.byGid[15] = 1;
    return S;
  }
  const lvOf = (S, g) => S.byGid[g] || 0;

  // Hazır planlar
  const PLANS = {
    oto: { name: "🏁 BAŞTAN SONA (bizim plan)", desc: "Sıfırdan sona kadar her şey. Hangi aşamada olduğunu Betty kendisi anlar: tek köyken 2. köye hazırlanır, 15'lik başkent olunca tarla ve asker büyütür, ilk köy başkenti besler, 3. köyden sonrakiler hızlı büyüyüp savunma ve sonraki köye hazırlık yapar.", steps: [] },
    baskent: { name: "BAŞKENT (15'lik)", desc: "Ana Bina 3 → Depo 2, Ambar 3 → Ana Bina 5-7. Ambar hep Depo'nun önünde. Tahıl tarlaları tur tur yükselir, odun/kil/demir 5'te kalır. Kışla ve Ahır 3-5-7-10, Kahraman Kışlası 3-5-7, Elçilik 1, Saray. Pazar yapılmaz: NPC takası Kışla/Ahır sayfasından yapılır. Değirmen 5, bir tahıl tarlası 10, sonra Fırın. Asker hedeflerini ASKER ekranından ver: kurulur kurulmaz basılır.",
      steps: [["b", 15, 3], ["b", 10, 2], ["b", 11, 3], ["b", 16, 1], ["f", 2, "r"], ["b", 15, 5], ["b", 10, 3], ["b", 11, 5], ["b", 19, 3], ["f", 3, "r"], ["b", 15, 7], ["b", 22, 5], ["b", 13, 3], ["b", 20, 3], ["f", 4, "r"], ["b", 10, 4], ["b", 11, 7], ["b", 18, 1], ["pal", 1], ["b", 19, 5], ["b", 20, 5], ["b", 37, 3], ["f", 5, "r"], ["b", 8, 5], ["f", 5, "nc"], ["b", 37, 5], ["b", 10, 5], ["b", 11, 9], ["f", 6, "r"], ["b", 19, 7], ["b", 20, 7], ["b", 37, 7], ["f1", 4, 10], ["b", 9, 2], ["f", 7, "r"], ["b", 10, 6], ["b", 11, 11], ["f", 8, "r"], ["b", 19, 10], ["b", 20, 10], ["f", 9, "r"], ["b", 10, 8], ["b", 11, 13], ["f", 10, "r"], ["b", 9, 5], ["pal", 3], ["f", 12, "r"], ["b", 11, 15], ["f", 15, "r"], ["b", 11, 20], ["f", 20, "r"]] },
    besle: { name: "BESLEME KÖYÜ (başkenti besler)", desc: "Sadece tarlalar ve üretim binaları. Arada Pazar, Depo, Ambar. Tarlalar 10 olunca Kereste/Tuğla/Dökümhane/Değirmen/Fırın, Kışla ve Ahır 10, Pazar 20, Ticaret Bürosu. Artan kaynak başkente gider (GENİŞLE ekranında hedef: başkent).",
      steps: [["b", 17, 1], ["f", 5], ["b", 17, 3], ["b", 10, 6], ["b", 11, 6], ["f", 7], ["b", 17, 5], ["b", 8, 3], ["f", 8], ["b", 10, 10], ["b", 11, 8], ["b", 17, 8], ["f", 10], ["b", 5, 5], ["b", 6, 5], ["b", 7, 5], ["b", 8, 5], ["b", 9, 5], ["b", 19, 10], ["b", 20, 10], ["b", 17, 15], ["b", 10, 15], ["b", 11, 12], ["b", 17, 20], ["b", 28, 10], ["b", 28, 20]] },
    yenikoy: { name: "YENİ KÖY (3.-20. köyler)", desc: "Ana Bina, Depo, Ambar 3-5 → tarlalar 5 → Depo/Ambar 6-8, Pazar, Kışla ve Ahır 6 (savunma: Falanks + Druid yarı yarıya, ASKER ekranından), Köşk 3-7 (sonraki köye hazırlık), Ana Bina 10, Akademi 10, Belediye, tarlalar 10.",
      steps: [["b", 15, 3], ["b", 10, 3], ["b", 11, 3], ["b", 15, 5], ["b", 16, 1], ["f", 5], ["b", 17, 3], ["b", 10, 6], ["b", 11, 6], ["b", 19, 3], ["b", 22, 5], ["b", 13, 3], ["b", 20, 3], ["b", 19, 6], ["b", 20, 6], ["b", 25, 3], ["f", 7], ["b", 10, 8], ["b", 11, 8], ["b", 17, 5], ["b", 25, 7], ["b", 15, 10], ["b", 22, 10], ["b", 24, 1], ["f", 8], ["b", 24, 5], ["f", 10], ["b", 24, 10], ["b", 25, 10], ["b", 17, 10]] },
    toytat: { name: "TOYTAT KÖYÜ", desc: "Odun/kil/demir 2→5, tahıl 2→4, ambar önde. Kışla → Akademi → Demirci → Ahır, Toytat'a hazırlık.",
      steps: [["f", 2, "nc"], ["b", 15, 3], ["b", 11, 3], ["b", 10, 3], ["b", 16, 1], ["f", 3, "nc"], ["f", 2, "r"], ["b", 19, 3], ["b", 15, 5], ["b", 22, 5], ["b", 11, 6], ["b", 13, 3], ["f", 4, "nc"], ["b", 20, 3], ["f", 4, "r"], ["b", 10, 6], ["b", 11, 9], ["f", 5, "nc"], ["b", 23, 3], ["b", 15, 10], ["b", 20, 10], ["b", 19, 10], ["b", 13, 10], ["b", 22, 10], ["f", 6, "r"], ["b", 11, 12]] },
    kultur: { name: "⚡ EN HIZLI YENİ KÖY (kültür puanı)", desc: "Videodaki plan ile en çok kültür puanı hesabı bir arada: önce liste, liste bitince hep en çok puan veren bina. Tarlalar 1-2-4, Ana Bina 3-7-10, depo 1-3-7-8, ambar 1-3-7, Köşk 1-3-7-10, Akademi 10, Pazar 1-3-7, Belediye 1, bir Sığınak 10, boş yuvalar Sığınak 3. Sonra en çok kültür puanı.",
      steps: [["f", 1], ["f", 2], ["b", 15, 3], ["b", 10, 1], ["b", 11, 1], ["b", 16, 1], ["b", 19, 3], ["f", 4], ["b", 10, 3], ["b", 11, 3], ["b", 17, 1], ["b", 22, 1], ["b", 18, 1], ["b", 15, 7], ["b", 25, 3], ["b", 13, 3], ["b", 20, 1], ["b", 17, 3], ["b", 10, 7], ["b", 11, 7], ["b", 22, 10], ["b", 15, 10], ["b", 25, 7], ["b", 21, 1], ["b", 24, 1], ["b", 10, 8], ["b", 25, 10], ["b", 17, 7], ["bm", 23, 10, 1], ["bm", 23, 3, 99], ["kp"]] },
    askertarla: { name: "ASKER + TARLA", desc: "ASKER ekranında seçtiğin birlikler için eksik binaları yapar ve araştırır. Sonra sırayla: bir parti asker, bir tarla, bir parti asker, bir tarla… Ambar dolarsa ambar (20 olunca 2. ve 3. ambar), depo dolarsa depo. Başka bina yapmaz.",
      steps: [["at"]] },
    kp: { name: "EN ÇOK KÜLTÜR PUANI", desc: "Her seferinde inşa saniyesi başına en çok kültür puanı veren yapıyı seçer.", steps: [["kp"]] },
    roi: { name: "ROI: EN KÂRLI EKONOMİ", desc: "Her seferinde kendini en kısa sürede geri ödeyen yatırımı seçer: tarlalar ve Kereste/Tuğla/Dökümhane/Değirmen/Fırın. Depo ve ambar gerektikçe.", steps: [["roi"]] },
    prod: { name: "EN HIZLI ÜRETİM", desc: "Her seferinde harcanan kaynağa göre en çok üretim artıran tarlayı seçer.", steps: [["prod"]] },
    uretim: { name: "🌾 SADECE DIŞ (tarlalar)", desc: "Sadece tarlalar 10'a (başkentte 20). Binalara dokunmaz, depo yetmezse sadece depoyu büyütür.", steps: [["f", 20]] },
    ic: { name: "🏠 SADECE İÇ (binalar)", desc: "Sadece köy içi binalar. Tarlalara hiç dokunmaz.",
      steps: [["b", 15, 5], ["b", 10, 5], ["b", 11, 5], ["b", 16, 1], ["b", 17, 3], ["b", 19, 3], ["b", 22, 5], ["b", 15, 10], ["b", 10, 10], ["b", 11, 10], ["b", 13, 3], ["b", 20, 5], ["b", 22, 10], ["b", 19, 10], ["b", 20, 10], ["b", 15, 20], ["b", 10, 15], ["b", 11, 15], ["kp"]] },
    liste: { name: "KENDİ LİSTEM", desc: "Senin sıraladığın işler, yukarıdan aşağıya.", steps: null },
    kapali: { name: "KAPALI", desc: "Bu köyde inşaat yapılmaz.", steps: [] },
  };
  const PLAN_MAIN = ["oto", "kultur", "ic", "uretim"], PLAN_MORE = ["liste", "askertarla", "baskent", "besle", "yenikoy", "toytat", "roi", "prod", "kp", "kapali"];
  // 7.26: "Baştan sona" planının o köy için şu anki aşaması
  function stageOf(v) {
    const ds = Object.keys(DB.villages).filter((d) => DB.villages[d].x != null && d !== "tek"), same = (h) => !!h && (h === v || (v.x != null && v.x === h.x && v.y === h.y));
    if (ds.length < 2) return "kultur";
    const crop = (h) => Object.values((h || {}).fields || {}).filter((f) => f && f.gid === 4).length, hd = DB.villages[cfg().hubDid] ? cfg().hubDid : ds.find((d) => crop(DB.villages[d]) === 15);
    if (hd && same(DB.villages[hd])) return "baskent";
    const first = ds.filter((d) => d !== hd).sort((a, b) => +a - +b)[0];
    return hd && same(DB.villages[first]) ? "besle" : "yenikoy";
  }
  const STAGE = { kultur: "2. köye hazırlık", baskent: "başkent", besle: "besleme köyü", yenikoy: "yeni köy" };
  const planOf = (v) => v.plan === "oto" ? stageOf(v) : PLANS[v.plan] ? v.plan : "kapali";
  const planName = (v) => v.plan === "oto" ? PLANS.oto.name + " · şu an: " + STAGE[stageOf(v)] : PLANS[planOf(v)].name;

  // Bir hedef: {slot, gid, to, why}. Ön koşulları önce çözer.
  function slotFor(S, g) {
    let best = null;
    for (const id in S.slot) { const s = S.slot[id]; if (s.gid === g && (!best || s.lv > S.slot[best].lv)) best = +id; }
    if (best) return { slot: best, lv: S.slot[best].lv };
    if (BD[g] && BD[g].slot) return S.empty.indexOf(BD[g].slot) >= 0 || !S.slotsKnown ? { slot: BD[g].slot, lv: 0 } : null;
    const free = S.empty.filter((x) => x !== 39 && x !== 40).sort((a, b) => a - b);
    return free.length ? { slot: free[0], lv: 0, fresh: true } : null;
  }
  function needFor(S, g, L, capital, depth) {
    if (!BD[g] || depth > 6) return null;
    L = Math.min(L, maxLv(g, capital));
    if (lvOf(S, g) >= L) return null;
    if (!lvOf(S, g)) for (const pg in BD[g].p || {}) {
      const pl = BD[g].p[pg];
      if (lvOf(S, +pg) < pl) { const x = needFor(S, +pg, pl, capital, depth + 1); if (x) return x; }
    }
    const sl = slotFor(S, g);
    if (!sl) return null;
    return { slot: sl.slot, gid: g, to: sl.lv + 1, fresh: !!sl.fresh };
  }
  function fieldNeed(S, v, L, filt, capital) {
    const c = [];
    const res = (v.stock && v.stock.res) || [0, 0, 0, 0];
    const cap = v.stock ? [v.stock.wh, v.stock.wh, v.stock.wh, v.stock.gr] : [1, 1, 1, 1];
    for (let id = 1; id <= 18; id++) {
      const s = S.slot[id]; if (!s) continue;
      if (filt === "nc" && s.gid === 4) continue;
      if (filt === "r" && s.gid !== 4) continue;
      const lim = Math.min(L, maxLv(s.gid, capital));
      if (s.lv >= lim) continue;
      const fill = cfg().fieldMode === "stok" ? res[s.gid - 1] / (cap[s.gid - 1] || 1) : 0;
      c.push({ slot: id, gid: s.gid, to: s.lv + 1, k: s.lv * 10 + fill * 5 + id / 100 });
    }
    c.sort((a, b) => a.k - b.k);
    return c[0] || null;
  }
  // 7.12: tek bir tarlayı (o türün en yükseğini) hedef seviyeye çıkar (Fırın için bir tahıl tarlası 10)
  function field1Need(S, gid, L, capital) {
    let best = null;
    for (let id = 1; id <= 18; id++) { const f = S.slot[id]; if (f && f.gid === gid && (!best || f.lv > S.slot[best].lv)) best = id; }
    if (!best) return null; const lv = S.slot[best].lv;
    if (lv >= Math.min(L, maxLv(gid, capital))) return null;
    return { slot: best, gid, to: lv + 1 };
  }
  function multiNeed(S, g, L, count) {
    const inst = Object.keys(S.slot).map(Number).filter((id) => S.slot[id].gid === g).sort((a, b) => S.slot[b].lv - S.slot[a].lv);
    for (let i = 0; i < count; i++) {
      if (i < inst.length) { const id = inst[i]; if (S.slot[id].lv < L) return { slot: id, gid: g, to: S.slot[id].lv + 1 }; continue; }
      for (const pg in BD[g].p || {}) if (lvOf(S, +pg) < BD[g].p[pg]) return null;
      const free = S.empty.filter((x) => x !== 39 && x !== 40).sort((a, b) => a - b);
      if (!free.length) return null;
      return { slot: free[0], gid: g, to: 1, fresh: true };
    }
    return null;
  }
  function kpNeed(S, capital) {
    let best = null;
    const mb = lvOf(S, 15) || 1;
    const consider = (slot, g, to) => {
      if (to > maxLv(g, capital)) return;
      const sc = cpGain(g, to) / buildSecs(g, to, mb);
      if (!best || sc > best.sc) best = { slot, gid: g, to, sc };
    };
    for (const id in S.slot) { const s = S.slot[id]; if (+id > 18) consider(+id, s.gid, s.lv + 1); }
    for (const g of BUILDABLE) {
      if (lvOf(S, g) > 0 && !BD[g].multi) continue;
      if (g === 25 && lvOf(S, 26)) continue; if (g === 26 && lvOf(S, 25)) continue;
      let ok = true; for (const pg in BD[g].p || {}) if (lvOf(S, +pg) < BD[g].p[pg]) ok = false;
      if (!ok) continue;
      const sl = BD[g].slot ? (S.empty.indexOf(BD[g].slot) >= 0 ? BD[g].slot : null) : S.empty.filter((x) => x !== 39 && x !== 40)[0];
      if (sl) consider(sl, g, 1);
    }
    return best ? { slot: best.slot, gid: best.gid, to: best.to, fresh: best.to === 1 } : null;
  }
  function prodNeed(S, capital) {
    let best = null;
    for (let id = 1; id <= 18; id++) {
      const s = S.slot[id]; if (!s || s.lv >= maxLv(s.gid, capital)) continue;
      const c = costOf(s.gid, s.lv + 1); const sum = c[0] + c[1] + c[2] + c[3];
      const sc = (fieldProd(s.lv + 1) - fieldProd(s.lv)) / sum;
      if (!best || sc > best.sc) best = { slot: id, gid: s.gid, to: s.lv + 1, sc };
    }
    return best;
  }
  // Depo/ambar ve tahıl güvenliği
  function guard(S, v, t, planKey, capital) {
    if (!t) return t;
    if (t.gid === 4 && v.stock && v.stock.gr && v.stock.res[3] >= v.stock.gr * 0.9 && (v.stock.free == null || v.stock.free > cfg().cropMin)) {
      const x = multiNeed(S, 11, 20, Math.max(1, cfg().granMax)) || needFor(S, 11, lvOf(S, 11) + 1, capital, 0);
      return x ? Object.assign(x, { why: "ambar dolu, tahıl tarlası yerine" }) : null;
    }
    const c = costOf(t.gid, t.to);
    const wh = v.stock ? v.stock.wh : STORE(lvOf(S, 10));
    const gr = v.stock ? v.stock.gr : STORE(lvOf(S, 11));
    if (t.gid !== 10 && Math.max(c[0], c[1], c[2]) > wh * 0.95) { const x = needFor(S, 10, lvOf(S, 10) + 1, capital, 0); if (x) return Object.assign(x, { why: "depo küçük" }); }
    if (t.gid !== 11 && c[3] > gr * 0.95) { const x = needFor(S, 11, lvOf(S, 11) + 1, capital, 0); if (x) return Object.assign(x, { why: "ambar küçük" }); }
    if (planKey !== "ic" && v.stock && v.stock.free != null && t.gid !== 4) {
      const up = BD[t.gid] ? (t.to === 1 ? BD[t.gid].u : Math.round((5 * BD[t.gid].u + t.to - 1) / 10)) : 0;
      if (v.stock.free - up < cfg().cropMin) { const x = fieldNeed(S, v, 99, "r", capital); if (x) return Object.assign(x, { why: "boş tahıl az" }); }
    }
    return t;
  }
  // Depo/ambar dolmaya başladıysa büyüt (önce ambar)
  function depoNeed(S, v, capital) {
    if (!v.stock) return null;
    const s = v.stock, r = s.res;
    const ag = activeGoals(v)[0]; const tt = (ag && uCost(ag.u)) || [0, 0, 0, 0], batch = Math.max(1, cfg().batchMin);
    const grFull = r[3] / (s.gr || 1) >= 0.7 || s.gr < s.wh || s.gr < tt[3] * batch * 2;
    const whFull = Math.max(r[0], r[1], r[2]) / (s.wh || 1) >= 0.75 || s.wh < Math.max(tt[0], tt[1], tt[2]) * batch * 1.5;
    if (grFull) { const x = multiNeed(S, 11, 20, Math.max(1, cfg().granMax)) || needFor(S, 11, lvOf(S, 11) + 1, capital, 0); if (x) return Object.assign(x, { why: "ambar doluyor" }); }
    if (whFull) { const x = multiNeed(S, 10, 20, Math.max(1, cfg().whMax)) || needFor(S, 10, lvOf(S, 10) + 1, capital, 0); if (x) return Object.assign(x, { why: "depo doluyor" }); }
    return null;
  }
  const isHubV = (v) => { const h = DB.villages[cfg().hubDid]; return !!h && (h === v || (v.x != null && v.x === h.x && v.y === h.y)); };
  // Planın sıradaki işi (look: kaç adım ileri bakılsın)
  // 7.48.7 (kullanıcı 26.12, ACİL): 20'de %50 tahıl vahası (11|65) için başkentte Kahraman Kışlası 10. Bitene kadar o köyde başka inşaat, asker, silah ve kutlama kaynak yemez. 10. seviye sıraya girince kendiliğinden biter
  const hmRush = (v) => { try { return !!v && (!!v.capital || isHubV(v)) && /^ts20\./.test(HOST) && rawLv(v, 37) >= 1 && lvOf(villageState(v), 37) < Math.max(10, v.hmSave || 0); } catch (e) { return false; } };
  // 7.48.9 (kullanıcı 26.12): hedef 15: 10'da %50, 15'te %25 tahıl vahası (toplam %75). Bedel depoya sığmıyorsa önce Hammadde Deposu. Bu sürede başkentte yarım saatte bir en çok 3 atlı basılır
  // 7.49.1 (kullanıcı 26.12): acil kural sadece 10'a kadar. 10-15 arası önce asker: Ahır sırası 5 saati geçince bir sonraki seviye için biriktirilir (hmSave = o seviye), sıra 2 saatin altına inerse yine askere dönülür
  const hmZone = (v) => { try { return !!v && (!!v.capital || isHubV(v)) && /^ts20\./.test(HOST) && lvOf(villageState(v), 37) >= 10 && lvOf(villageState(v), 37) < HMGOAL; } catch (e) { return false; } };
  const hmTick = (did) => { const v = DB.villages[did]; if (!v) return; const z = hmZone(v), q = qLeft(v, 4), L = z ? lvOf(villageState(v), 37) : 0; let n = v.hmSave || 0; if (!z || n <= L || q < 120 * MIN) n = 0; if (z && !n && q >= 300 * MIN) n = L + 1; if (n !== (v.hmSave || 0)) { vset(did, (o) => { o.hmSave = n; }); if (n) log("info", "🏛️ " + (v.name || did) + ": Ahır sırası " + dur(q) + ", şimdi Kahraman Kışlası " + n + " için biriktiriliyor"); } };
  const HMGOAL = 15, hmDrip = (v) => now() >= (v.hmDripAt || 0);
  // 7.49.0: 10'a kadar öbür köyler depoda sadece %3 bırakır, gerisi başkente ("köyde kalsın" ayarı yüzünden mal yeni köye gidiyordu)
  const hmFirst = () => { const T = DB.villages[cfg().hubDid]; return T && hmRush(T) && lvOf(villageState(T), 37) < 10 ? T : null; };
  const WHCAP = [800, 1200, 1700, 2300, 3100, 4000, 5000, 6300, 7800, 9600, 11800, 14400, 17600, 21400, 25900, 31300, 37900, 45700, 55100, 66400, 80000];
  const hmTarget = (v) => {
    const S0 = villageState(v);
    if (lvOf(S0, 37) >= 10 && lvOf(S0, 8) >= 5 && lvOf(S0, 9) < 5) { const f = needFor(S0, 9, 5, !!v.capital, 0); if (f) return f; } // 7.50.4: Fırın 5 (100 bin, +%15 tahıl) Kahraman Kışlası 11-15'ten (383 bin, +%25 tahıl) çok daha ucuz: önce o
    const t = needFor(S0, 37, HMGOAL, !!v.capital, 0); if (!t) return null; const c = costOf(37, t.to), m = Math.max(c[0], c[1], c[2]);
    if (v.stock && m > v.stock.wh) { const L = WHCAP.findIndex((x) => x >= m), w = L > 0 ? needFor(S0, 10, L, !!v.capital, 0) : null; if (w) return w; }
    return t;
  };
  function nextTargets(v, max) {
    if (prepBusy(v)) return prepTargets(v);
    if (hmRush(v)) { const S0 = villageState(v), t = hmTarget(v); if (t) { t.cost = costOf(t.gid, t.to); t.secs = buildSecs(t.gid, t.to, lvOf(S0, 15) || 1); t.cp = cpGain(t.gid, t.to); t.why = "vaha için"; return [t]; } }
    const planKey = planOf(v);
    const steps = planKey === "liste" ? (v.list || []) : PLANS[planKey].steps;
    const S = villageState(v);
    const capital = !!v.capital;
    const out = [], seen = {};
    const push = (t, why) => {
      if (!t) return;
      t = guard(S, v, t, planKey, capital);
      if (!t) return;
      if (t.gid === 17 && planKey !== "liste" && isHubV(v)) return; // 7.20: başkente Pazar yapılmaz, NPC takası Kışla/Ahır sayfasından
      const key = t.slot + ":" + t.to;
      if (seen[key] || ((v.skip || {})[t.slot] || 0) > now()) return;
      seen[key] = 1;
      t.cost = costOf(t.gid, t.to);
      t.secs = buildSecs(t.gid, t.to, lvOf(S, 15) || 1);
      t.cp = cpGain(t.gid, t.to);
      t.why = t.why || why;
      out.push(t);
    };
    if (cfg().celAuto && cfg().prepOn && planKey !== "kapali" && planKey !== "liste" && !lvOf(S, 24) && lvOf(S, 15) >= 10 && lvOf(S, 22) >= 10 && S.empty.length) push(needFor(S, 24, 1, capital, 0), "kutlama ve kültür puanı için");
    for (const st of steps || []) {
      if (out.length >= max) break;
      const [kind, a, b, c] = st;
      if (kind === "f") push(fieldNeed(S, v, a, b, capital), "plan");
      else if (kind === "b") push(needFor(S, a, b, capital, 0), "plan");
      else if (kind === "bm") push(multiNeed(S, a, b, c), "plan");
      else if (kind === "f1") push(field1Need(S, a, b, capital), "tek tarla");
      else if (kind === "pal") { if (!lvOf(S, 25)) push(needFor(S, 26, a, capital, 0), "plan"); }
      else if (kind === "kp") push(kpNeed(S, capital), "en çok KP");
      else if (kind === "prod") push(prodNeed(S, capital), "en hızlı üretim");
      else if (kind === "roi") push(roiNeed(S, v, capital), "ROI");
      else if (kind === "at") {
        for (const t of goalNeeds(v)) push(t, "Toytat için");
        push(depoNeed(S, v, capital), "depo");
        push(fieldNeed(S, v, capital ? 20 : 10, undefined, capital), "tarla");
      }
    }
    if (planKey !== "kapali" && planKey !== "uretim" && planKey !== "askertarla") {
      const first = out.slice(0, 1), rest = out.slice(1);
      out.length = 0; out.push.apply(out, first);
      for (const t of goalNeeds(v)) push(t, "asker hedefi");
      for (const t of questNeeds(v, S, capital)) push(t, "görev");
      out.push.apply(out, rest);
    }
    if (planKey !== "kapali") {
      const first = out.splice(0, 1), rest = out.splice(0);
      out.push.apply(out, first);
      for (const t of fdPlanNeeds(v, S, capital)) push(t, "bitir-yık");
      // 7.44.2: asker sırası uzunken iki inşaat yerinden biri hep Ahır'ın (sonra Kışla'nın): plan öbür yeri kullanır
      const Q = (v.queue || []).filter((q) => !q.ends || q.ends > now()), need = (armySlow(v, 20) || armySlow(v, 19)) && !Q.some((q) => [19, 20].indexOf(qGid(q.name)) >= 0), A = armyNeeds(v, S, capital).slice(0, 1);
      if (need && A.length) {
        const old = out.splice(0); for (const t of A) push(t, "ordu binası");
        if (out.length && Q.length && etaMs(out[0].cost, v) < 120 * MIN) return out; // son boş yer: ucuz iş kapmasın, kaynağı beklenir
        out.push.apply(out, old);
      } else for (const t of A) push(t, "ordu binası");
      out.push.apply(out, rest);
    }
    return out;
  }
  // Plan önizlemesi: kaynakları yok sayıp sıradaki N işi sırayla hesaplar
  function previewPlan(v, n) {
    const sim = JSON.parse(JSON.stringify(v));
    sim.started = {}; sim.queue = [];
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = nextTargets(sim, 1)[0];
      if (!t) break;
      out.push(t);
      if (t.slot <= 18) { sim.fields = sim.fields || {}; sim.fields[t.slot] = { gid: t.gid, lv: t.to, uc: false }; }
      else { sim.slots = sim.slots || {}; sim.slots[t.slot] = { gid: t.gid, lv: t.to, uc: false }; }
      if (sim.stock) { if (t.gid === 10) sim.stock.wh = STORE(t.to); if (t.gid === 11) sim.stock.gr = STORE(t.to); if (t.gid === 4) sim.stock.free = (sim.stock.free || 0) + fieldProd(t.to) - fieldProd(t.to - 1); else if (BD[t.gid]) sim.stock.free = (sim.stock.free || 0) - (t.to === 1 ? BD[t.gid].u : 1); }
    }
    return out;
  }
  const affordable = (c, s) => s && s.res && c.every((x, i) => s.res[i] >= x);
  function etaMs(c, v) {
    const s = v.stock; if (!s || !s.prod) return 15 * MIN;
    const at = v.stockAt || now();
    let w = 0;
    for (let i = 0; i < 4; i++) {
      const need = c[i] - s.res[i]; if (need <= 0) continue;
      const pr = s.prod[i]; if (!(pr > 0)) return 60 * MIN;
      w = Math.max(w, (need / pr) * 3600000);
    }
    return Math.max(0, w - (now() - at));
  }
  const tName = (t) => bname(t.gid) + (t.slot <= 18 ? " (tarla " + t.slot + ")" : t.fresh ? " (yeni, yuva " + t.slot + ")" : "") + " → " + t.to;

  // ------------------------------------------------------------------ İNŞAATI YAPAN KISIM
  function buildPageInfo() {
    const b = $("#build"); if (!b) return null;
    const cls = " " + (b.getAttribute("class") || "") + " ";
    const gid = +((cls.match(/ gid(\d+) /) || [])[1] || 0);
    let lv = +((cls.match(/ level(\d+) /) || [])[1] || 0);
    if (!lv) { const h = $(".titleInHeader .level, h1 .level"); if (h) lv = num(h.textContent) || 0; }
    const empty = gid === 0 || !!$("#build .buildingWrapper");
    const u = new URL(location.href);
    return { gid, lv, empty, slot: +(u.searchParams.get("id") || u.searchParams.get("inslot") || 0) };
  }
  const costsGold = (bt) => /gold|premium/i.test(bt.className) || !!bt.querySelector(".goldIcon, .gold, i.gold");
  function upgradeButton() {
    const sels = [
      ".upgradeButtonsContainer .section1 button.green:not(.videoFeatureButton):not(.purple):not(.gold)",
      "#contract button.green.build:not(.videoFeatureButton):not(.purple):not(.gold)",
      "button.green.build:not(.videoFeatureButton):not(.purple):not(.gold)",
    ];
    for (const s of sels) for (const bt of $$(s)) if (!bt.disabled && !bt.classList.contains("disabled") && !costsGold(bt)) return bt;
    return null;
  }
  function contractFor(gid) {
    const d = document.getElementById("contract_building" + gid);
    const w = d ? (d.closest(".buildingWrapper") || d) : (($(".buildingWrapper .g" + gid) || {}).closest ? $(".buildingWrapper .g" + gid).closest(".buildingWrapper") : null);
    if (!w) return null;
    for (const bt of $$("button.green:not(.videoFeatureButton):not(.purple):not(.gold)", w)) if (!bt.disabled && !bt.classList.contains("disabled") && !costsGold(bt)) return bt;
    return "nobtn";
  }
  function blockedReason() {
    const e = $(".upgradeBlocked .errorMessage, .upgradeBlocked, .contractLink .errorMessage");
    if (!e) return "";
    const c2 = e.cloneNode(true); for (const x of c2.querySelectorAll("script, style, button, .button")) x.remove();
    let t = clean(c2.textContent).replace(/jQuery\(.*$/s, "").replace(/\s+/g, " ").trim();
    { const q = t.match(/tarih\s*:?\s*(\d{1,2}\.\d{1,2})\.?\D{0,14}?(\d{1,2}:\d{2})/i); if (q) return "kaynak " + q[1] + " saat " + q[2] + "'de yetecek"; } // 7.39.2: Türkçe oyun yazısı
    const m = t.match(/(\d{1,2}\.\d{1,2}\.?\s*(?:at|um|saat)?\s*\d{1,2}:\d{2})/);
    if (m && /enough|genug|yeterli|kaynak/i.test(t)) t = "kaynak " + m[1].replace(/\s*(?:at|um|saat)\s*/, " saat ") + " yetecek";
    return t.slice(0, 90);
  }
  // Kahraman heybesinden eksik kaynağı tamamla (oyunun kendi "doldur" bağlantısı)
  // 7.41.2: heybedeki kaynak (odun, tuğla, demir, tahıl). Okunamazsa null
  async function heyBag() {
    try { const q = await fetch("/api/v1/hero/v2/screen/inventory", { credentials: "same-origin" }); if (!q.ok) return null; const J = await q.json(); if (!Array.isArray(J.itemsInventory)) return null; const b = [0, 0, 0, 0]; for (const o of J.itemsInventory) if (o.typeId >= 145 && o.typeId <= 148) b[o.typeId - 145] += +o.amount || 0; return b; } catch (e) { return null; }
  }
  function bagKeep(v) { try { if (!cfg().prepOn || !cfg().settleOn || (v && prepOf(v)) || DB.run.prepOff === prepVils().length) return null; const l = cpLeft(); if (l == null ? !(((DB.run.cpb || {}).p || 0) >= 40) : l > 72 * 60 * MIN) return null; /* kalan süre daha bilinmiyorsa (telefon değişince) bara bakılır */ if (Object.values(DB.villages).some((q) => settlersHome(q) >= 3)) return null; const c = uCost(10); return c ? c.map((x) => x * 3) : null; } catch (e) { return null; } }
  async function heyFill(scope, gid, to) {
    if (!cfg().invOn || (DB.run.invEmptyUntil || 0) > now()) return false;
    const fu = $(".resource.transfer.fillUp, [class*='fillUp']", scope || document); if (!fu) return false;
    // eksiğin tamamı heybede yoksa hiç dokunma: yarım doldurunca bina yine başlamıyor, kaynak köyde boşa duruyordu
    const c = gid ? costOf(gid, to || 1) : null, st = c ? readStock(document, true) : null;
    if (c && st && st.res) {
      const bag = await heyBag(), miss = c.map((x, i) => Math.max(0, x - Math.max(0, st.res[i] || 0)));
      // 7.45.1: kültür puanının dolmasına 40 saatten az kalınca 3 yerleşimcinin parası heybede saklanır; sadece hazırlık yapan köy kullanabilir
      const RS = bag && bagKeep(DB.villages[DB.activeDid]);
      if (RS && miss.some((m, i) => m > 0 && bag[i] - m < RS[i])) { vset(DB.activeDid, (o) => { o.bagNo = now() + 60 * MIN; }); if (now() - (DB.run.bagSay || 0) > 6 * 60 * MIN) { mutate((d) => { d.run.bagSay = now(); }); log("info", "🎒 Heybedeki kaynak yeni köy hazırlığı için saklanıyor"); } return false; }
      if (bag && miss.some((m, i) => m > bag[i])) {
        vset(DB.activeDid, (o) => { o.bagNo = now() + 30 * MIN; }); // aynı bina için boşuna gidip gelmesin
        if (now() - (DB.run.heySay || 0) > 60 * MIN) { mutate((d) => { d.run.heySay = now(); }); log("info", "🎒 " + bname(gid) + " için eksik " + miss.map((m, i) => (m > bag[i] ? fmtN(m) + " " + RES_TR[i].toLowerCase() + " (heybede " + fmtN(bag[i]) + ")" : "")).filter(Boolean).join(", ") + ": heybe yetmiyor, boşuna çekilmedi"); }
        return false;
      }
    }
    fu.click();
    let dlg = null; for (let i = 0; i < 12 && !dlg; i++) { await sleep(400); dlg = $("div.resourceTransferDialog"); }
    if (!dlg) return false;
    await sleep(rnd(700, 1400));
    const bts = $$(".actionButton button", dlg).filter((b) => !b.disabled && !/disabled|gold|purple|videoFeature/.test(b.className) && !costsGold(b));
    const ok = bts[bts.length - 1];
    if (!ok) { mutate((d) => { d.run.invEmptyUntil = now() + 60 * MIN; }); const c = $(".dialogCancelButton, .dialogWrapper .close, button.cancel", dlg.closest(".dialogWrapper") || document); if (c) c.click(); log("info", "🎒 Heybede yeterli kaynak yok, 1 saat denenmeyecek"); return false; }
    actMark(); ok.click();
    log("ok", "🎒 Eksik kaynak kahraman heybesinden tamamlandı");
    return true;
  }
  // Betty'nin bütün sayfa geçişleri: önce internet var mı bakar, yoksa sayfadan ayrılmaz (Firefox hata sayfasında Betty çalışamaz)
  let navBusy = false, netDown = 0;
  let leavingAt = 0; // 7.12.6: sayfa değişirken yeni tur başlatma (yavaş telefonda iş sayacı boşa dolmasın)
  try { window.addEventListener("beforeunload", () => { leavingAt = Date.now(); }); } catch (e) { /* yok */ }
  async function nav(u) {
    if (navBusy) return; navBusy = true;
    try {
      if (!(await netProbe())) { if (!netDown) { netDown = now(); log("warn", "🌐 İnternet yok. Betty sayfadan ayrılmadan bekliyor, gelince devam edecek"); } return; }
      // 7.12.7: her sayfayı Betty'nin çalıştığı köye sabitle. Aynı hesap başka yerden (elle oynarken) köy değiştirirse Betty şaşırmasın
      try { if (!/newdid=/.test(String(u)) && /^\//.test(String(u))) { const jd = DB.run.job && /^\d+$/.test(String(DB.run.job.did || "")) ? String(DB.run.job.did) : /^\d+$/.test(String(DB.activeDid || "")) ? String(DB.activeDid) : null; if (jd && Object.keys(DB.villages).length > 1) u = String(u) + (String(u).includes("?") ? "&" : "?") + "newdid=" + jd; } } catch (e) { /* yok */ }
      try { const m = String(u).match(/newdid=(\d+)/); if (m) sessionStorage.setItem("betty7nav", JSON.stringify({ did: m[1], t: Date.now() })); } catch (e) { /* yok */ }
      location.href = u; leavingAt = now();
    } finally { setTimeout(() => { navBusy = false; }, 3000); }
  }
  const goHome = (pref) => { nav(pref === "village" ? "/dorf2.php" : "/dorf1.php"); };
  const job = () => DB.run.job;
  const setJob = (j) => mutate((d) => { d.run.job = j; });
  const vset = (did, fn) => mutate((d) => { const v = d.villages[did] || (d.villages[did] = {}); fn(v); });

  // 7.45.3: kutlamanın parası az kaldıysa köy onu bekler; yoksa asker ve inşaat her seferinde önce alıyor, kutlama saatlerce başlamıyordu. Kutlama başlayınca ya da süre dolunca biter
  const celHold = (v) => { try { return (v.celHold || 0) > now() && (v.celEnds || 0) <= now() && !prepBusy(v); } catch (e) { return false; } };
  const bNext = (v) => Math.max(v.buildNext || 0, celHold(v) ? v.celHold : 0);
  function celSave(did, st, cost) {
    const v = DB.villages[did] || {}, P = (v.stock || {}).prod, R = (st || {}).res; if (!P || !R || (v.celHoldAt && now() - v.celHoldAt < 8 * 60 * MIN && now() - v.celHoldAt > 3 * 60 * MIN)) return 0;
    const t = Math.max(...cost.map((c, i) => (R[i] >= c ? 0 : P[i] > 0 ? (c - R[i]) / P[i] * 60 * MIN : Infinity))); if (!(t > 0) || t > 2.5 * 60 * MIN) return 0;
    const say = !(v.celHoldAt && now() - v.celHoldAt < 8 * 60 * MIN);
    vset(did, (o) => { if (say) o.celHoldAt = now(); o.celHold = now() + t + 6 * MIN; });
    if (say) log("info", "🎉 " + (v.name || did) + ": kutlamaya " + cost.map((c, i) => (R[i] < c ? fmtN(Math.ceil(c - R[i])) + " " + RES_TR[i].toLowerCase() : "")).filter(Boolean).join(", ") + " eksik. ~" + dur(t) + " asker ve inşaat bekleyip bunu biriktirecek, yağma sürüyor");
    return t;
  }
  function buildDue() {
    if (job() && job().type === "build") return 0;
    let soon = Infinity;
    for (const did of DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)) {
      const v = DB.villages[did]; if (!v || planOf(v) === "kapali") continue;
      soon = Math.min(soon, bNext(v));
    }
    return soon;
  }

  async function buildRun() {
    let j = job();
    if (j && j.type !== "build") return;
    if (!j) {
      // köy seç: zamanı en erken gelen
      let best = null;
      for (const did of DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)) {
        const v = DB.villages[did]; if (!v || planOf(v) === "kapali") continue;
        if (bNext(v) <= now() && (!best || (v.buildNext || 0) < (DB.villages[best].buildNext || 0))) best = did;
      }
      { const S = DB.run.stay, w = S && DB.villages[S]; if (w && planOf(w) !== "kapali" && bNext(w) <= now()) best = S; }
      if (!best) return;
      j = { type: "build", did: best, step: "look", t: now(), n: 0 };
      setJob(j);
    }
    const did = j.did, kind = pageKind();
    const v = DB.villages[did] || {};
    const here = DB.activeDid;
    if (j.n > 12) {
      // 7.11.11: aynı işe takılıp kalmasın: o hedefi 1 saat atla, köye 5 dk ara ver, nerede takıldığını yaz
      const age = (t) => (t ? Math.round((now() - t) / 60000) + " dk" : "yok");
      const why = "adım " + j.step + ", sayfa " + kind + (j.name ? ", hedef " + j.name : "") + ", tarlalar " + age(v.fieldsAt) + ", binalar " + age(v.slotsAt);
      vset(did, (o) => { if (j.slot) { o.skip = o.skip || {}; o.skip[j.slot] = now() + 60 * MIN; } o.buildNext = now() + 5 * MIN; o.buildNote = "Takıldı (" + why + "), 5 dk sonra başka hedef"; });
      setJob(null); log("warn", (v.name || did) + ": inşaat işi takıldı, atlandı (" + why + ")"); goHome(); return;
    }
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });

    if (j.step === "look") {
      if (here !== did && did !== "tek") {
        if ((j.vn || 0) >= 2) { setJob(null); vset(did, (o) => { o.buildNext = now() + 5 * MIN; o.buildNote = "Köye geçilemedi (aktif köy okunamadı)"; }); log("warn", (v.name || did) + ": köye geçilemedi, aktif köy okunamıyor (sayfa " + kind + ")"); return; }
        mutate((d) => { if (d.run.job) d.run.job.vn = (d.run.job.vn || 0) + 1; });
        await sleep(rnd(1500, 3000)); nav("/dorf1.php?newdid=" + did); return;
      }
      if (!v.fields || now() - (v.fieldsAt || 0) > 20 * MIN) { if (kind !== "fields") { await sleep(rnd(1200, 2500)); goHome("fields"); return; } }
      else if (!v.slots || now() - (v.slotsAt || 0) > 20 * MIN) { if (kind !== "village") { await sleep(rnd(1200, 2500)); goHome("village"); return; } }
      if (kind !== "fields" && kind !== "village") { await sleep(rnd(1200, 2500)); goHome("fields"); return; }
      if (now() - PAGE_AT > 3 * MIN) { await sleep(rnd(1000, 2500)); goHome(kind); return; } // sayfa eski: yenile
      hmTick(did); const V = DB.villages[did];
      const q = (V.queue || []).filter((x) => !x.ends || x.ends > now());
      if (q.length >= 2 && !DB.run.qmax2) mutate((d) => { d.run.qmax2 = true; });
      const qmax = cfg().queueMax === 1 ? 1 : (cfg().queueMax === 2 || DB.run.qmax2 || V.qmax2) ? 2 : 1;
      if (q.length >= qmax) {
        if (planOf(V) === "askertarla" && V.turn !== "asker") vset(did, (o) => { o.turn = "asker"; o.turnAt = now(); });
        const first = Math.min.apply(null, q.map((x) => x.ends || now() + 10 * MIN));
        vset(did, (o) => { o.buildNext = first + rnd(15000, 60000); o.buildNote = "Sıra dolu, " + clock(first) + " sonrası"; });
        setJob(null); return;
      }
      if (planOf(V) === "askertarla" && V.turn === "asker" && cfg().trainOn && canTrain(V) && now() - (V.turnAt || 0) < 45 * MIN) {
        vset(did, (o) => { o.buildNext = now() + rnd(2, 4) * MIN; o.buildNote = "Sıra askerde, sonra tarla"; o.trainNext = Math.min(o.trainNext || 0, now()); });
        setJob(null); return;
      }
      if (V.plan === "oto" && !allRead()) { vset(did, (o) => { o.buildNext = now() + 25000; o.buildNote = "Önce bütün köyler okunuyor"; }); setJob(null); return; }
      const list = nextTargets(V, cfg().flexible ? 3 : 1);
      if (!list.length && prepBusy(V) && prepOf(V).st === "b") { // 7.27: son seviye bitince köy içini hemen yeniden oku
        const e = q.map((x) => x.ends || 0).filter(Boolean);
        vset(did, (o) => { o.slotsAt = 0; o.buildNext = (e.length ? Math.max.apply(null, e) : now()) + rnd(15000, 40000); o.buildNote = "Yeni köy hazırlığı: son seviyenin bitmesi bekleniyor"; });
        setJob(null); return;
      }
      if (!list.length) {
        vset(did, (o) => { o.buildNext = now() + 10 * MIN; o.buildNote = prepBusy(o) ? "Yeni köy hazırlığı: yerleşimci için kaynak biriktiriliyor" : "Plan bitti ya da yapılacak iş yok"; if (planOf(o) === "askertarla") { o.turn = "asker"; o.turnAt = now(); } });
        setJob(null); return;
      }
      const t = list.find((x) => affordable(x.cost, V.stock));
      if (!t) {
        if (cfg().invOn && (DB.run.invEmptyUntil || 0) < now() && (V.bagNo || 0) < now() && etaMs(list[0].cost, V) > cfg().invMinWait * MIN && Math.max(list[0].cost[0], list[0].cost[1], list[0].cost[2]) <= (V.stock ? V.stock.wh : 0) && list[0].cost[3] <= (V.stock ? V.stock.gr : 0)) {
          const t0 = list[0];
          setJob({ type: "build", did, step: "open", t: now(), n: 0, slot: t0.slot, gid: t0.gid, to: t0.to, fresh: !!t0.fresh, qBefore: q.length, name: tName(t0), tab: 0, bag: 1 });
          lastSay = "Heybeyle tamamlanacak: " + tName(t0);
          await sleep(rnd(1500, 3500)); nav("/build.php?id=" + t0.slot + (t0.fresh ? "&gid=" + t0.gid : "")); return;
        }
        if (npcWanted(V, list[0].cost)) { setJob({ type: "npc", did, cost: list[0].cost, step: "go", t: now(), n: 0 }); lastSay = "NPC ile dengelenecek: " + tName(list[0]); return; }
        const w = Math.min((hmRush(V) ? 2.5 : 12) * MIN, Math.max(2 * MIN, etaMs(list[0].cost, V) + rnd(3000, 9000))); // boşuna uğrama
        vset(did, (o) => { o.buildNext = now() + w; o.buildNote = "Kaynak bekleniyor: " + tName(list[0]) + " (~" + dur(w) + ")"; });
        setJob(null); return;
      }
      const qn = q.length;
      setJob({ type: "build", did, step: "open", t: now(), n: 0, slot: t.slot, gid: t.gid, to: t.to, fresh: !!t.fresh, qBefore: qn, name: tName(t), tab: 0 });
      lastSay = "Gidiyor: " + tName(t);
      await sleep(rnd(1500, 3500));
      nav("/build.php?id=" + t.slot + (t.fresh ? "&gid=" + t.gid : ""));
      return;
    }

    if (j.step === "open") {
      if (kind !== "build") { await sleep(rnd(1000, 2000)); nav("/build.php?id=" + j.slot); return; }
      if (here && here !== did && did !== "tek") { setJob(null); log("warn", "Yanlış köydeyim, iş bırakıldı"); return; }
      await sleep(rnd(1200, 2500));
      const P = buildPageInfo();
      if (!P) { setJob(null); log("warn", j.name + ": sayfa okunamadı"); goHome(); return; }
      if (!P.empty) {
        if (P.gid && P.gid !== j.gid) {
          vset(did, (o) => { o.skip = o.skip || {}; o.skip[j.slot] = now() + 30 * MIN; });
          setJob(null); log("warn", "Yuva " + j.slot + " dolu (" + bname(P.gid) + "), başka yuva denenecek"); goHome("village"); return;
        }
        if (P.lv >= j.to) { setJob(null); vset(did, (o) => { o.buildNext = now() + rnd(5000, 15000); }); goHome(); return; }
        const bt = upgradeButton();
        if (!bt && !j.filled && (await heyFill($("#contract") || document, j.gid, j.to))) { mutate((d) => { d.run.job.filled = 1; d.run.job.t = now(); }); return; }
        // Sekmeli binalar (Askeri Üs, Pazar Yeri...): yükseltme "Yönetim" sekmesinde
        if (!bt && !j.mgmt && !blockedReason()) {
          const TB = $$(".contentNavi a.tabItem, .contentNavi a, .tabNavi a"), tb = TB.find((a) => /[?&]tt=0\b/.test(a.getAttribute("href") || "")) || TB[0]; // yazıya değil sıraya/adrese bakar
          const tab = tb && !/active|selected/.test(tb.className + " " + ((tb.parentElement || {}).className || "")) ? tb : null;
          mutate((d) => { d.run.job.mgmt = 1; d.run.job.t = now(); });
          if (tab) { tab.click(); await sleep(rnd(1500, 2500)); if (location.href.includes("build.php")) return; }
          else if (P.gid === 16 || P.gid === 17) { nav("/build.php?id=" + j.slot + "&tt=0"); return; }
        }
        if (!bt) {
          const why = blockedReason() || "yükselt düğmesi yok";
          vset(did, (o) => { o.buildNext = now() + rnd(4, 9) * MIN; o.buildNote = j.name + ": " + why; });
          setJob(null); log("warn", j.name + ": " + why); goHome(); return;
        }
        mutate((d) => { d.run.job.step = "verify"; d.run.job.t = now(); });
        actMark();
        bt.click();
        return;
      }
      // boş yuva: yeni bina
      let bt = contractFor(j.gid);
      if (!bt && j.tab < 3) {
        const tabs = $$(".contentNavi a.tabItem, .contentNavi .tabItem");
        if (tabs.length) {
          const order = { 19: 1, 20: 1, 21: 1, 22: 1, 13: 1, 14: 1, 37: 1, 16: 1, 33: 1, 36: 1, 5: 2, 6: 2, 7: 2, 8: 2, 9: 2 };
          const idx = ((order[j.gid] || 0) + j.tab) % tabs.length;
          mutate((d) => { d.run.job.tab = (d.run.job.tab || 0) + 1; d.run.job.t = now(); });
          tabs[idx].click();
          for (let i = 0; i < 12 && !contractFor(j.gid); i++) await sleep(500);
          bt = contractFor(j.gid);
        }
      }
      if (bt === "nobtn" && !j.filled) {
        const d0 = document.getElementById("contract_building" + j.gid);
        if (await heyFill(d0 ? (d0.closest(".buildingWrapper") || d0) : document, j.gid, 1)) { mutate((d) => { d.run.job.filled = 1; d.run.job.t = now(); }); return; }
      }
      if (!bt || bt === "nobtn") {
        const why = bt === "nobtn" ? "kaynak ya da ön koşul eksik" : "bu yuvada " + bname(j.gid) + " seçeneği yok";
        vset(did, (o) => { o.skip = o.skip || {}; o.skip[j.slot] = now() + 20 * MIN; o.buildNext = now() + rnd(1, 3) * MIN; o.buildNote = j.name + ": " + why; });
        setJob(null); log("warn", j.name + ": " + why); goHome("village"); return;
      }
      mutate((d) => { d.run.job.step = "verify"; d.run.job.t = now(); });
      actMark();
      bt.click();
      return;
    }

    if (j.step === "verify") {
      if (kind === "build" && now() - j.t < 8000) return; // sayfa daha değişmedi
      if (kind !== "fields" && kind !== "village") { goHome(j.slot <= 18 ? "fields" : "village"); return; }
      const V = DB.villages[did] || {};
      const q = (V.queue || []).filter((x) => !x.ends || x.ends > now());
      const ok = q.length > (j.qBefore || 0) || q.some((x) => qGid(x.name) === j.gid && x.lv === j.to);
      if (ok) {
        vset(did, (o) => { o.started = o.started || {}; o.started[j.slot] = { gid: j.gid, to: j.to, t: now() }; o.buildNext = now() + 500; o.buildNote = "Başladı: " + j.name; o.lastBuild = { t: now(), name: j.name }; if (planOf(o) === "askertarla") { o.turn = "asker"; o.turnAt = now(); o.trainNext = 0; } });
        setJob(null); log("ok", "🔨 " + (V.name || did) + ": " + j.name + " başladı"); return;
      }
      if (now() - j.t > 40000) {
        vset(did, (o) => { o.skip = o.skip || {}; o.skip[j.slot] = now() + 10 * MIN; o.buildNext = now() + rnd(1, 2) * MIN; });
        setJob(null); log("warn", j.name + ": başladığı doğrulanamadı"); return;
      }
    }
  }

  addTask({ id: "build", name: "İnşaat", navigates: true, enabled: () => cfg().buildOn, due: buildDue, run: buildRun });

  // ================================================================== AŞAMA 3a: ASKER
  // Irklara göre birlikler: ad (n), eğitildiği bina (b), maliyet (c, bilinmiyorsa null), araştırma ön koşulları (r)
  const mk = (n, b, c, r, noRes) => ({ n, b, c, r: r || {}, noRes: noRes ? 1 : 0 });
  const TRIBES = {
    1: { n: "Romalı", u: [mk("Lejyoner", 19, [120, 100, 150, 30], {}, 1), mk("Pretoryan", 19, [100, 130, 160, 70], { 22: 1, 13: 1 }), mk("Emperyan", 19, [150, 160, 210, 80], { 22: 5, 13: 1 }),
      mk("Equites Legati", 20, [140, 160, 20, 40], { 22: 5, 20: 1 }), mk("Equites Imperatoris", 20, [550, 440, 320, 100], { 22: 5, 20: 5 }), mk("Equites Caesaris", 20, [550, 640, 800, 180], { 22: 5, 20: 10 }),
      mk("Koçbaşı", 21, [900, 360, 500, 70], { 22: 10, 21: 1 }), mk("Ateş Mancınığı", 21, [950, 1350, 600, 90], { 22: 15, 21: 10 }), mk("Senatör", 25, [30750, 27200, 45000, 37500], { 16: 10, 22: 20 }), mk("Yerleşimci", 25, [4600, 4200, 5800, 4400], { 25: 10 }, 1)] },
    2: { n: "Cermen", u: [mk("Tokmaklı", 19, [95, 75, 40, 40], {}, 1), mk("Mızraklı", 19, [145, 70, 85, 40], { 22: 1, 19: 3 }), mk("Baltalı", 19, [130, 120, 170, 70], { 22: 3, 13: 1 }),
      mk("Casus", 19, [160, 100, 50, 50], { 22: 1, 15: 5 }), mk("Paladin", 20, [370, 270, 290, 75], { 22: 5, 20: 3 }), mk("Cermen Şövalyesi", 20, [450, 515, 480, 80], { 22: 15, 20: 10 }),
      mk("Koçbaşı", 21, [1000, 300, 350, 70], { 22: 10, 21: 1 }), mk("Mancınık", 21, [900, 1200, 600, 60], { 22: 15, 21: 10 }), mk("Reis", 25, [35500, 26600, 25000, 27200], { 16: 5, 22: 20 }), mk("Yerleşimci", 25, [5800, 4400, 4600, 5200], { 25: 10 }, 1)] },
    3: { n: "Galya", u: [mk("Falanks", 19, [100, 130, 55, 30], {}, 1), mk("Kılıçlı", 19, [140, 150, 185, 60], { 22: 3, 13: 1 }), mk("İzci", 20, [170, 150, 20, 40], { 22: 5, 20: 1 }),
      mk("Toytat Şimşeği", 20, [350, 450, 230, 60], { 22: 5, 20: 3 }), mk("Druid", 20, [360, 330, 280, 120], { 22: 5, 20: 5 }), mk("Heduan", 20, [500, 620, 675, 170], { 22: 15, 20: 10 }),
      mk("Koçbaşı", 21, [950, 555, 330, 75], { 22: 10, 21: 1 }), mk("Mancınık", 21, [960, 1450, 630, 90], { 22: 15, 21: 10 }), mk("Reis", 25, [30750, 45400, 31000, 37500], { 16: 10, 22: 20 }), mk("Yerleşimci", 25, [4400, 5600, 4200, 3900], { 25: 10 }, 1)] },
    6: { n: "Mısırlı", u: [mk("Köle Milis", 19, null, {}, 1), mk("Kül Muhafızı", 19, null), mk("Khopesh Savaşçısı", 19, null), mk("Sopdu Kâşifi", 20, null), mk("Anhur Muhafızı", 20, null), mk("Resheph Arabası", 20, null), mk("Koçbaşı", 21, null), mk("Taş Mancınığı", 21, null), mk("Nomarch", 25, null), mk("Yerleşimci", 25, null, { 25: 10 }, 1)] },
    7: { n: "Hun", u: [mk("Paralı Asker", 19, null, {}, 1), mk("Okçu", 19, null), mk("Gözcü", 20, null), mk("Bozkır Atlısı", 20, null), mk("Nişancı", 20, null), mk("Yağmacı", 20, null), mk("Koçbaşı", 21, null), mk("Mancınık", 21, null), mk("Logades", 25, null), mk("Yerleşimci", 25, null, { 25: 10 }, 1)] },
    8: { n: "Spartalı", u: [mk("Hoplit", 19, null, {}, 1), mk("Nöbetçi", 19, null), mk("Kalkanlı", 19, null), mk("Twinsteel Therion", 19, null), mk("Elpida Süvarisi", 20, null), mk("Korint Ezici", 20, null), mk("Koçbaşı", 21, null), mk("Balista", 21, null), mk("Ephor", 25, null), mk("Yerleşimci", 25, null, { 25: 10 }, 1)] },
  };
  const tribe = () => { const t = +cfg().tribe; return TRIBES[t] ? t : (TRIBES[DB.run.tribeSeen] ? DB.run.tribeSeen : 3); };
  const UNITS = new Proxy({}, { get: (_, k) => TRIBES[tribe()].u[+k - 1] });
  const uIcon = (u) => "u" + ((tribe() - 1) * 10 + u);
  const uCost = (u) => (UNITS[u] && UNITS[u].c) || null;
  const unitCount = (v, u) => Math.max(((v.troopsMax || {})[tribe()] || {})[u] || 0, goals(v).filter((g) => g.u === u).reduce((a, g) => a + (g.done || 0), 0));
  const uName = (u) => (UNITS[u] || { n: "Birlik " + u }).n;
  function unitBlock(u) {
    const ic = $$('#content [class~="' + uIcon(u) + '"]')[0];
    if (!ic) return null;
    let e = ic;
    for (let i = 0; i < 9 && e; i++) {
      e = e.parentElement;
      if (!e) break;
      if ($$("button", e).length) {
        const kinds = new Set($$('[class*="unit u"], [class~="unit"]', e).map((x) => ((x.getAttribute("class") || "").match(/\bu(\d+)\b/) || [])[1]).filter(Boolean));
        if (kinds.size > 1) return null;
        return e;
      }
    }
    return null;
  }
  function greenIn(root) {
    for (const bt of $$("button", root)) {
      if (bt.disabled || /disabled|gold|purple|videoFeature/i.test(bt.className) || costsGold(bt)) continue;
      if (/green|research|improve|upgrade|start/i.test(bt.className + " " + (bt.getAttribute("value") || "")) || /research|araştır|arastir|improve|geliştir|upgrade/i.test(bt.textContent || "")) return bt;
    }
    return null;
  }
  function setVal(inp, v) {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(inp, String(v));
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    inp.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
  }
  function pageMax(inp) {
    let e = inp;
    for (let i = 0; i < 5 && e; i++) {
      e = e.parentElement; if (!e) break;
      const a = $$("a", e).map((x) => clean(x.textContent).trim()).filter((t) => /^\d[\d.,]*$/.test(t));
      if (a.length) return num(a[a.length - 1]) || 0;
    }
    return 0;
  }
  function trainButton(inp) {
    const ok = (b) => !b.disabled && !costsGold(b) && !/gold|purple|videoFeature/i.test(b.className);
    const pick = (all) => all.find((b) => /train|eğit|egit|ausbilden/i.test(b.textContent || "")) || all.find((b) => /green|startTraining/i.test(b.className) || b.type === "submit") || null;
    // en yakın düğme: girişten yukarı doğru çık (gerçek oyunda formun tek "Eğit" düğmesi)
    let e = inp, stop = inp.closest("form") || document.body;
    while (e && e !== stop.parentElement) { const x = pick($$("button", e).filter(ok)); if (x) return x; e = e.parentElement; }
    return pick($$("button", document).filter(ok));
  }
  const goals = (v) => v.goals || [];
  const goalOn = (v, g) => !!UNITS[g.u] && (!g.n || (g.done || 0) < g.n) && (!g.after || unitCount(v, g.after.u) >= g.after.n) && (!g.ratio || unitCount(v, g.u) < Math.floor(unitCount(v, g.ratio.of) / Math.max(1, g.ratio.per)));
  // 7.27: yeni köy hazırlığındaki köyde sadece yerleşimci basılır
  const activeGoals = (v) => prepBusy(v) ? goals(v).filter((g) => g.u === 10 && prepOf(v).st === "s" && goalOn(v, g)) : goals(v).filter((g) => goalOn(v, g));
  // 7.12: Galya: Haeduan basılmaya başlayınca Toytat Şimşeği eğitimi durur (eldekiler yağmaya devam eder)
  const haeduanOn = (v) => tribe() === 3 && goals(v).some((x) => x.u === 6 && goalOn(v, x)) && unitCount(v, 6) > 0;
  // 7.32.2: eksik olan sadece Akademi/Demirci ise ve hiç bakılmadıysa birlik zaten araştırılmış olabilir: Kışla/Ahır'a girip kutusuna bakılır
  const mayKnow = (v, u) => (v.resOk || {})[u] == null && !bldMissing(v, u) && Object.keys(UNITS[u].r).every((g) => +g === 13 || +g === 22 || lvOf(villageState(v), altG(villageState(v), g)) >= UNITS[u].r[g]);
  // Yeni köy hazırlığı başlamak üzere: en yeni köyde kaynak askere gitmesin
  const prepSoon = (v) => { try { const n = prepVils(); if (!cfg().prepOn || !cfg().running || DB.run.prep || !n.length || DB.run.prepOff === n.length || DB.villages[n[n.length - 1]] !== v || planOf(v) === "kapali") return false; const l = cpLeft(); return l != null && l <= prepLead(); } catch (e) { return false; } };
  const trainable = (v, g) => !(g.u === 4 && haeduanOn(v)) && (!reqMissing(v, g.u).length || (g.u < 9 && ((v.resOk || {})[g.u] || mayKnow(v, g.u)))) && !bldMissing(v, g.u) && !(v.needRes && v.needRes[g.u]) && !((v.resWait || {})[g.u] > now());
  // 7.31: kuyruğu daha kısa olan binadan basılır, böylece ne Kışla ne Ahır boş kalır
  const QMAX = 180 * MIN, qMaxOf = (v) => (hmZone(v) ? 330 * MIN : QMAX);
  // 7.44.3: köyün bütün asker sıraları 3 saatten uzun mu (o zaman asker için altın harcanmaz)
  const queuesFull = (v) => { const A = activeGoals(v).filter((g) => UNITS[g.u] && g.u < 9 && trainable(v, g)); return A.length > 0 && A.every((g) => qLeft(v, g.u) > qMaxOf(v)); };
  const qLeft = (v, u) => Math.max(0, ((v.qEnd || {})[UNITS[u].b] || 0) - now());
  // 7.48.5 (kullanıcı 26.12): ÖNCE ATLI. Köyde 1500 atlı (Toytat + Heduan) olana kadar kaynak Ahır'a gider; Ahır sırası Kışla'dan 90 dk uzun olunca kılıçlıya da basılır
  const CAVGOAL = 1500, isCav = (u) => u === 4 || u === 6;
  const cavFirst = (v) => tribe() === 3 && unitCount(v, 4) + unitCount(v, 6) < CAVGOAL && activeGoals(v).some((g) => isCav(g.u) && trainable(v, g));
  const qEff = (v, u) => qLeft(v, u) - (isCav(u) && cavFirst(v) ? 90 * MIN : 0);
  const byQueue = (v) => (a, b) => (Math.abs(qEff(v, a.u) - qEff(v, b.u)) > 10 * MIN ? qEff(v, a.u) - qEff(v, b.u) : (a.u === v.lastU) - (b.u === v.lastU));
  // Eğitim sırasındaki satırlar: [bittiği an, birlik, sayı] (Kısa yollar listesi için)
  function queueList(did, b) {
    const off = (tribe() - 1) * 10, L = [];
    for (const tr of $$("#build table.under_progress tr")) { const x = clean(tr.textContent || ""), ic = $('[class*="unit"]', tr), u = +(((ic && ic.getAttribute("class")) || "").match(/\bu(\d+)\b/) || [])[1] - off, n = num((x.match(/\d[\d.,]*/) || [])[0]); const tm = $(".timer[value]", tr), h = x.match(/(\d+):(\d\d):(\d\d)/), sec = tm ? parseInt(tm.getAttribute("value"), 10) : h ? +h[1] * 3600 + +h[2] * 60 + +h[3] : NaN; if (u > 0 && u < 11 && n > 0 && sec >= 0) L.push([now() + sec * 1000, u, n]); }
    vset(did, (o) => { o.qList = Object.assign({}, o.qList, { [b]: L.slice(0, 80) }); });
  }
  function queueRead(did, u) {
    try { queueList(did, UNITS[u].b); } catch (e) { /* liste şart değil */ }
    let m = 0; for (const t of $$("#build table")) for (const e of $$("td, .timer", t)) { const q = clean(e.textContent || "").trim().match(/^(\d+):(\d\d):(\d\d)$/); if (q) m = Math.max(m, (+q[1] * 3600 + +q[2] * 60 + +q[3]) * 1000); }
    const has = $$('#build input[name^="t"]').map((e) => +((e.getAttribute("name") || "").match(/^t(\d+)$/) || [])[1]).filter((n) => n > 0 && n < 9);
    vset(did, (o) => { o.qEnd = Object.assign({}, o.qEnd, { [UNITS[u].b]: now() + m }); if (has.length) { o.resOk = o.resOk || {}; o.needRes = o.needRes || {}; for (const n of has) { o.resOk[n] = 1; o.needRes[n] = 0; } } });
  }
  const activeGoal = (v) => { const A = activeGoals(v); const R = A.filter((g) => trainable(v, g)); const L = R.length ? R : A; return L.slice().sort(byQueue(v))[0] || null; };
  // Köşk yerine Saray varsa yerleşimci/reis Saray'da
  const altG = (S, g) => (+g === 25 && lvOf(S, 26) > 0 ? 26 : +g);
  const fdGone = (v, g) => !!((v.fdDone || {})[g] || (v.fdGo || {})[g]);
  const reqMissing = (v, u) => { const S = villageState(v); return Object.keys(UNITS[u].r).filter((g) => !((+g === 13 || +g === 22) && fdGone(v, +g)) && lvOf(S, altG(S, g)) < UNITS[u].r[g]).map((g) => bname(altG(S, g)) + " " + UNITS[u].r[g]); };
  const bldMissing = (v, u) => { const S = villageState(v); return lvOf(S, altG(S, UNITS[u].b)) < 1; };
  const curStockSum = () => { const s = readStock(document, true); return s ? s.res.reduce((a, b) => a + b, 0) : null; };

  // Asker hedeflerinin eksik binaları: inşaat planına 2. sıradan eklenir
  function goalNeeds(v) {
    if (!cfg().trainOn) return [];
    const S = villageState(v), out = [];
    for (const g of activeGoals(v)) {
      const req = Object.assign({}, UNITS[g.u].r); req[UNITS[g.u].b] = Math.max(req[UNITS[g.u].b] || 0, 1);
      for (const bg0 in req) { if ((+bg0 === 13 || +bg0 === 22) && fdGone(v, +bg0)) continue; const bg = altG(S, bg0); if (lvOf(S, bg) < req[bg0]) { const t = needFor(S, bg, req[bg0], !!v.capital, 0); if (t) out.push(Object.assign(t, { why: UNITS[g.u].n + " için" })); } }
    }
    return out;
  }

  function jobStep(type, did, gotoPath) {
    if (DB.activeDid !== did && did !== "tek") { nav("/dorf1.php?newdid=" + did); return false; }
    if (pageKind() !== "build" || (buildPageInfo() || {}).gid !== +gotoPath.match(/gid=(\d+)/)[1]) { nav(gotoPath); return false; }
    return true;
  }
  function pickVillage(key, ok) {
    let best = null; { const S = DB.run.stay, w = S && DB.villages[S]; if (w && ok(w, S) && (w[key] || 0) <= now()) return S; }
    for (const did of DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)) {
      const v = DB.villages[did]; if (!v || !ok(v, did)) continue;
      if ((v[key] || 0) <= now() && (!best || (v[key] || 0) < (DB.villages[best][key] || 0))) best = did;
    }
    return best;
  }

  // --- EĞİTİM
  const canTrain = (v) => (!hmRush(v) || hmDrip(v)) && (!v.trainOff || prepBusy(v)) && !celHold(v) && !prepSoon(v) && !starving(v) && activeGoals(v).some((g) => trainable(v, g));
  const tarlaTurn = (v) => planOf(v) === "askertarla" && v.turn === "tarla" && cfg().buildOn && now() - (v.turnAt || 0) < 45 * MIN;
  function trainDue() {
    if (job() && job().type === "train") return 0;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (canTrain(v) && !tarlaTurn(v)) s = Math.min(s, v.trainNext || 0); }
    return s;
  }
  async function trainRun() {
    let j = job();
    if (!j) {
      const did = pickVillage("trainNext", (v) => canTrain(v) && !tarlaTurn(v)); if (!did) return;
      const V0 = DB.villages[did]; const g = activeGoals(V0).filter((x) => trainable(V0, x)).sort(byQueue(V0))[0];
      if (!g) return;
      const sc = scWant(did, V0); if (sc) vset(did, (o) => { o.scAt = now(); });
      j = { type: "train", did, u: sc ? scU() : g.u, step: "go", t: now(), n: 0 }; if (sc) j.sc = 1; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });
    if (j.n > 8) { vset(j.did, (o) => { o.trainNext = now() + 10 * MIN; }); setJob(null); log("warn", "Eğitim işi uzadı, bırakıldı"); return; }
    const v = DB.villages[j.did] || {}; const U = UNITS[j.u];
    if (pageKind() === "build" && (buildPageInfo() || {}).gid === altG(villageState(v), U.b)) queueRead(j.did, j.u);
    if (j.step === "verify") {
      const sum = curStockSum();
      const per = U.c ? U.c[0] + U.c[1] + U.c[2] + U.c[3] : 100;
      if (sum != null && j.pre - sum >= 0.5 * j.k * per) {
        vset(j.did, (o) => { const g = (o.goals || []).find((x) => x.u === j.u && (!x.n || (x.done || 0) < x.n)); if (g) g.done = (g.done || 0) + j.k; o.trainNext = now() + rnd(cfg().trainMin, cfg().trainMax) * MIN; o.trainNote = j.k + " " + U.n + " eğitime verildi"; if (!j.sc) o.lastU = j.u; if (hmRush(DB.villages[j.did])) o.hmDripAt = now() + 30 * MIN; o.resOk = o.resOk || {}; o.resOk[j.u] = 1; if (j.k >= 20) DB.run.dq20Day = new Date().toDateString(); o.turn = "tarla"; o.turnAt = now(); o.buildNext = 0; });
        setJob(null); log("ok", "⚔️ " + (v.name || j.did) + ": " + j.k + " " + U.n + " eğitime verildi" + (() => { const V2 = DB.villages[j.did] || {}, B = [...new Set(activeGoals(V2).map((x) => UNITS[x.u].b))].filter((b) => (V2.qEnd || {})[b] != null); return B.length > 1 ? " · sıra: " + B.map((b) => bname(b) + " " + dur(Math.max(0, V2.qEnd[b] - now()))).join(", ") : ""; })()); return;
      }
      if (now() - j.t > 30000) { vset(j.did, (o) => { o.trainNext = now() + 10 * MIN; o.trainNote = "Eğitim doğrulanamadı"; }); setJob(null); log("warn", U.n + ": eğitim doğrulanamadı"); }
      return;
    }
    if (j.step === "bag") {
      const off = (why) => { vset(j.did, (o) => { o.bagSet = now() + 60 * MIN; o.trainNext = now() + 5 * MIN; }); setJob(null); log("info", "🎒 Yerleşimci için heybeden kaynak alınamadı (" + why + "), köyün kendi malı beklenecek"); goHome(); };
      if (j.n > 5) { off("sayfa açılmadı"); return; }
      if (DB.activeDid !== j.did && j.did !== "tek") { await sleep(rnd(800, 1600)); nav("/dorf1.php?newdid=" + j.did); return; }
      if (!(await openInventory())) return;
      if (DB.activeDid !== j.did && j.did !== "tek") { off("başka köy açık"); return; }
      const e = await bagGive(j.bag || []); if (e) { off(e); return; }
      log("ok", "🎒 " + (v.name || j.did) + ": yerleşimci için heybeden " + j.bag.map((m, i) => (m > 0 ? fmtN(m) + " " + RES_TR[i].toLowerCase() : "")).filter(Boolean).join(", ") + " alındı");
      setJob({ type: "train", did: j.did, u: 10, step: "go", bagged: 1, t: now(), n: 0 }); nav("/build.php?gid=" + altG(villageState(v), U.b)); return;
    }
    await sleep(rnd(1200, 2600));
    if (!jobStep("train", j.did, "/build.php?gid=" + altG(villageState(v), U.b))) return;
    await sleep(rnd(800, 1600));
    // 7.32.1: basmadan önce saate bak: öbür binanın sırası daha kısaysa (ya da saati hiç okunmadıysa) burada basma, oraya geç
    if (j.u !== 10 && !j.sc && (j.sw || 0) < 2) {
      queueRead(j.did, j.u);
      const V1 = DB.villages[j.did], mine = qLeft(V1, j.u), rd = V1.qEnd || {};
      const o2 = activeGoals(V1).filter((x) => x.u !== 10 && UNITS[x.u].b !== U.b && trainable(V1, x)).sort(byQueue(V1))[0];
      if (o2) {
        const oq = qLeft(V1, o2.u), unread = rd[UNITS[o2.u].b] == null;
        if ((unread && !(isCav(j.u) && cavFirst(V1) && mine < 90 * MIN)) || qEff(V1, j.u) - qEff(V1, o2.u) > 10 * MIN) {
          log("info", "⏱️ " + (V1.name || j.did) + ": " + bname(U.b) + " sırası " + (mine ? dur(mine) : "boş") + ", " + bname(UNITS[o2.u].b) + (unread ? " saatine de bakılacak" : " " + (oq ? dur(oq) : "boş") + (isCav(o2.u) && cavFirst(V1) ? ": önce atlı basılacak" : ": az olana basılacak")));
          setJob({ type: "train", did: j.did, u: o2.u, step: "go", t: now(), n: 0, sw: (j.sw || 0) + 1 }); nav("/build.php?gid=" + altG(villageState(V1), UNITS[o2.u].b)); return;
        }
      }
    }
    let rsv = [0, 0, 0, 0];
    // 7.44.1: sıra uzunsa yeni verilen asker en sona girer, kaynak saatlerce boşa bağlanır. 3 saatten uzun sıraya eklenmez; 90 dakikadan uzunsa önce ordu binası
    if (j.u !== 10 && !j.sc) {
      const V3 = DB.villages[j.did], ql = qLeft(V3, j.u), nb = ql > 90 * MIN && cfg().buildOn && planOf(V3) !== "kapali" ? armyNeeds(V3, villageState(V3), !!V3.capital)[0] : null, save = nb && (!hmZone(V3) || (nb.gid === 20 && nb.to <= 15)) && !affordable(costOf(nb.gid, nb.to).map((x) => x * 2.5), V3.stock);
      const S4 = readStock(document, true), over = !!S4 && [0, 1, 2].some((i) => S4.res[i] >= S4.wh * 0.85); // depo taşacaksa sıraya yine de basılır, ama bina parası ayrılır
      if (over && (ql > qMaxOf(V3) || save) && nb) rsv = costOf(nb.gid, nb.to);
      if (!over && (ql > qMaxOf(V3) || save)) { vset(j.did, (o) => { o.trainNext = now() + Math.max(2 * MIN, Math.min(15 * MIN, ql - 80 * MIN)); o.trainNote = bname(U.b) + " sırası " + dur(ql) + " dolu, kaynak " + (nb ? tName(nb) : "binalar") + " için birikiyor"; o.buildNext = Math.min(o.buildNext || 0, now() + MIN); }); setJob(null); goHome(); return; }
    }
    let inp = $('input[name="t' + j.u + '"]');
    if (!inp && j.u === 10 && !j.tab) { // Köşk/Saray: eğitim ayrı sekmede
      const T = $$(".contentNavi a.tabItem, .contentNavi a, .tabNavi a"), a = T.find((x) => /train|eğit|ausbild/i.test(x.textContent || "")) || T[1];
      if (a) { mutate((d) => { d.run.job.tab = 1; }); a.click(); for (let i = 0; i < 10 && !inp; i++) { await sleep(400); inp = $('input[name="t10"]'); } if (!inp && now() - PAGE_AT > 20000) return; }
    }
    if (!inp && j.u === 10 && prepBusy(v)) { // seviye tamam ama eğitim kutusu yok: bu köyün yeni köy hakkı dolu olabilir
      const c = (v.prepTry || 0) + 1; vset(j.did, (o) => { o.prepTry = c; o.trainNext = now() + 10 * MIN; o.trainNote = "Yerleşimci kutusu yok (" + c + ". deneme)"; });
      if (c >= 3) { const lv = Math.max(rawLv(v, 25), rawLv(v, 26)); vset(j.did, (o) => { o.prepTry = 0; o.prepFull = lv; }); mutate((d) => { d.run.prep = null; }); log("warn", "🏘️ " + (v.name || j.did) + ": burada yerleşimci basılamıyor (yeni köy hakkı dolu), bir üst seviye denenecek"); }
      setJob(null); goHome(); return;
    }
    if (!inp) {
      if (!U.noRes && reqMissing(v, j.u).length) { vset(j.did, (o) => { o.resOk = o.resOk || {}; o.resOk[j.u] = 0; o.trainNext = 0; o.trainNote = U.n + " daha araştırılmamış"; }); }
      else if (!U.noRes) { vset(j.did, (o) => { o.needRes = o.needRes || {}; o.needRes[j.u] = 1; o.trainNote = U.n + " araştırılmamış, Akademi'ye gidilecek"; }); log("info", U.n + " araştırılmamış, araştırma sırasına alındı"); }
      else vset(j.did, (o) => { o.trainNext = now() + 20 * MIN; o.trainNote = U.n + " eğitim kutusu yok"; });
      setJob(null); goHome(); return;
    }
    const s = readStock(document, true);
    const keep = j.u === 10 ? 0 : Math.max(0, Math.min(90, cfg().trainKeep)) / 100;
    const cap = s ? [s.wh, s.wh, s.wh, s.gr] : [0, 0, 0, 0];
    const can = !s ? 0 : U.c ? Math.min.apply(null, U.c.map((c, i) => Math.floor(Math.max(0, s.res[i] - Math.max(keep * cap[i], rsv[i])) / c))) : pageMax(inp);
    const g = goals(v).find((x) => x.u === j.u && goalOn(v, x));
    let left = g && g.n ? g.n - (g.done || 0) : 1e9;
    if (g && g.ratio) left = Math.min(left, Math.max(1, Math.floor(unitCount(v, g.ratio.of) / Math.max(1, g.ratio.per)) - unitCount(v, g.u)));
    let k = Math.min(can, left, cfg().batchMax, j.sc || (hmRush(v) && j.u !== 10) ? 3 : 1e9);
    // Günlük görev: günde bir kez tek seferde 20 asker (ayrı ayrı 20 sayılmıyor)
    if (cfg().dq20 && !j.sc && !hmRush(v) && DB.run.dq20Day !== new Date().toDateString() && can >= 20 && left >= 20 && k < 20) k = 20;
    const need = j.u === 10 || j.sc ? 1 : Math.min(cfg().batchMin, left);
    if (k < 1 && j.u === 10 && !j.bagged && U.c && s && cfg().invOn && prepBusy(v) && !((v.bagSet || 0) > now())) { // 7.45.4: yerleşimcinin eksiği kahramanın heybesinden (eğitim sayfasında oyunun "doldur" tuşu yok, çanta sayfasından aktarılır)
      const bag = await heyBag(), miss = U.c.map((c, i) => Math.ceil(Math.max(0, c - Math.floor(s.res[i] || 0))));
      if (bag && U.c.every((c, i) => c <= cap[i]) && miss.some((m) => m > 0) && miss.every((m, i) => m <= bag[i])) { setJob({ type: "train", did: j.did, u: 10, step: "bag", bag: miss, t: now(), n: 0 }); return; }
    }
    if (k < Math.max(1, need)) {
      const w = U.c ? Math.min(30 * MIN, Math.max(cfg().trainMin * MIN, etaMs(U.c.map((c) => c * need), Object.assign({}, v, { stock: s, stockAt: now() })))) : 15 * MIN;
      vset(j.did, (o) => { o.trainNext = now() + w; o.trainNote = need + " " + U.n + " için kaynak bekleniyor (~" + dur(w) + ")"; });
      setJob(null); goHome(); return;
    }
    const bt = trainButton(inp);
    if (!bt) { vset(j.did, (o) => { o.trainNext = now() + 20 * MIN; o.trainNote = "Eğit düğmesi bulunamadı"; }); setJob(null); log("warn", "Eğit düğmesi bulunamadı"); goHome(); return; }
    setVal(inp, k);
    await sleep(rnd(900, 1800));
    mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now(), k, pre: s.res.reduce((a, b) => a + b, 0) }); });
    actMark();
    bt.click();
  }
  addTask({ id: "train", name: "Asker eğitimi", navigates: true, enabled: () => cfg().trainOn, due: trainDue, run: trainRun });

  // --- ARAŞTIRMA (Akademi)
  const resPending = (v) => { if (prepBusy(v) || hmRush(v)) return []; const L = Object.keys(v.needRes || {}).map(Number).filter((u) => v.needRes[u]); if (cfg().fdOn && v.fdOn && lvOf(villageState(v), 22) >= 1 && !fdGone(v, 22)) for (const g of goals(v)) if (UNITS[g.u] && !UNITS[g.u].noRes && g.u <= 8 && !(v.resOk || {})[g.u] && L.indexOf(g.u) < 0) L.push(g.u); return L.filter((u) => !((v.resWait || {})[u] > now()) && !reqMissing(v, u).length); };
  function resDue() {
    if (job() && job().type === "res") return 0;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (resPending(v).length) s = Math.min(s, v.resNext || 0); }
    return s;
  }
  async function resRun() {
    let j = job();
    if (!j) {
      const did = pickVillage("resNext", (v) => resPending(v).length > 0); if (!did) return;
      j = { type: "res", did, u: resPending(DB.villages[did])[0], step: "go", t: now(), n: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });
    if (j.n > 6) { vset(j.did, (o) => { o.resNext = now() + 10 * MIN; }); setJob(null); return; }
    await sleep(rnd(1200, 2600));
    if (!jobStep("res", j.did, "/build.php?gid=22")) return;
    await sleep(rnd(800, 1600));
    const blk = unitBlock(j.u);
    const done = (why, wait) => { vset(j.did, (o) => { o.needRes = o.needRes || {}; o.resWait = o.resWait || {}; if (wait) o.resWait[j.u] = now() + wait; else { o.needRes[j.u] = 0; o.resOk = o.resOk || {}; o.resOk[j.u] = 1; } o.trainNext = now() + (wait ? rnd(1, 3) * MIN : rnd(5000, 15000)); o.trainNote = why; }); setJob(null); };
    if (!blk) { const G = ((DB.villages[j.did] || {}).resGhost || {})[j.u] || 0; vset(j.did, (o) => { o.resGhost = o.resGhost || {}; o.resGhost[j.u] = now(); }); if (now() - G < 60 * MIN) { done(uName(j.u) + ": araştırma sürüyor ya da okunamadı, 30 dk sonra bakılacak", 30 * MIN); goHome(); return; } done(uName(j.u) + " Akademi'de yok: araştırılmış olabilir", 0); log("info", uName(j.u) + " Akademi'de görünmüyor (araştırılmış olabilir)"); goHome(); return; }
    const bt = greenIn(blk);
    if (!bt) {
      if ($(".timer", blk) || /researching|araştırılıyor|wird erforscht/i.test(blk.textContent || "")) { done(uName(j.u) + " araştırılıyor", 20 * MIN); goHome(); return; }
      vset(j.did, (o) => { o.resNext = now() + rnd(8, 15) * MIN; o.trainNote = uName(j.u) + " araştırması için kaynak bekleniyor"; }); setJob(null); goHome(); return;
    }
    actMark();
    done("🔬 " + uName(j.u) + " araştırması başladı", 30 * MIN);
    log("ok", "🔬 " + (DB.villages[j.did].name || j.did) + ": " + uName(j.u) + " araştırması başladı");
    bt.click();
  }
  addTask({ id: "res", name: "Akademi araştırması", navigates: true, enabled: () => cfg().trainOn && cfg().resOn, due: resDue, run: resRun });

  // --- DEMİRCİ GELİŞTİRMELERİ
  // Akıllı demirci: hedef birlikten yeteri kadar varsa ve depo doluysa demirci seviyesine kadar geliştir
  function smithList(v) {
    const L = (v.smithy || []).slice(); const c = cfg();
    if (c.fdOn && v.fdOn) { const sl = Math.min(20, lvOf(villageState(v), 13)); for (const g of goals(v)) if (UNITS[g.u] && g.u <= 8) { const x = L.find((y) => y.u === g.u); if (x) x.to = Math.max(x.to, sl); else L.push({ u: g.u, to: sl, fd: 1 }); } }
    if (c.smAuto) { const sl = lvOf(villageState(v), 13); for (const g of goals(v)) if (UNITS[g.u] && g.u <= 8 && !L.some((x) => x.u === g.u) && unitCount(v, g.u) >= c.smMinTroops) L.push({ u: g.u, to: sl, auto: 1 }); }
    return L;
  }
  const stockFill = (v) => { const s = v.stock; if (!s) return 0; return (s.res[0] + s.res[1] + s.res[2]) / (3 * (s.wh || 1)); };
  const smithPending = (v) => !prepBusy(v) && !hmRush(v) && !fdGone(v, 13) && lvOf(villageState(v), 13) >= 10 && // 7.12: silah geliştirmeleri Demirci 10'dan sonra
     stockFill(v) * 100 >= cfg().smMinFill ? smithList(v).filter((x) => (x.lv != null ? x.lv : ((v.smithLv || {})[x.u] || 0)) < x.to) : [];
  function smithDue() {
    if (job() && job().type === "smith") return 0;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (smithPending(v).length) s = Math.min(s, v.smithNext || 0); }
    return s;
  }
  async function smithRun() {
    let j = job();
    if (!j) {
      const did = pickVillage("smithNext", (v) => smithPending(v).length > 0); if (!did) return;
      j = { type: "smith", did, step: "go", t: now(), n: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });
    if (j.n > 6) { vset(j.did, (o) => { o.smithNext = now() + 10 * MIN; }); setJob(null); return; }
    await sleep(rnd(1200, 2600));
    if (!jobStep("smith", j.did, "/build.php?gid=13")) return;
    await sleep(rnd(800, 1600));
    const v = DB.villages[j.did];
    for (const it of smithPending(v)) {
      const blk = unitBlock(it.u); if (!blk) continue;
      const le = $$("[class*='level' i]", blk).find((e) => /\d/.test(ctext(e)) && ctext(e).length < 30);
      const m = clean(blk.textContent).match(/(?:level|seviye|stufe)\s*(\d+)/i) || (le && ctext(le).match(/(\d+)/));
      if (!m) { log("warn", "Demirhane: " + it.u + ". askerin seviyesi okunamadı, dokunulmadı"); continue; }
      const lv = +m[1];
      vset(j.did, (o) => { const x = (o.smithy || []).find((y) => y.u === it.u); if (x) x.lv = lv; o.smithLv = o.smithLv || {}; o.smithLv[it.u] = lv; });
      if (lv >= it.to) continue;
      const bt = greenIn(blk);
      if (!bt) continue;
      actMark();
      vset(j.did, (o) => { o.smithNext = now() + rnd(3, 6) * MIN; o.smithNote = uName(it.u) + " → " + (lv + 1) + " başladı"; });
      setJob(null); log("ok", "⚒️ " + (v.name || j.did) + ": " + uName(it.u) + " geliştirme → " + (lv + 1));
      bt.click(); return;
    }
    vset(j.did, (o) => { o.smithNext = now() + rnd(8, 15) * MIN; o.smithNote = "Demirci meşgul ya da kaynak yok"; });
    setJob(null); goHome();
  }
  addTask({ id: "smith", name: "Demirci geliştirmesi", navigates: true, enabled: () => cfg().trainOn && cfg().smithOn, due: smithDue, run: smithRun });

  // ================================================================== AŞAMA 3b: YAĞMA
  // Saldırı gücü (a), piyade mi (i), taşıma (p): Romalı, Cermen, Galya
  const STAT = {
    1: { a: [40, 30, 70, 0, 120, 180, 60, 75, 50, 0], i: [1, 1, 1, 0, 0, 0, 1, 1, 1, 1], p: [50, 20, 50, 0, 100, 70, 0, 0, 0, 3000] },
    2: { a: [40, 10, 60, 0, 55, 150, 65, 50, 40, 10], i: [1, 1, 1, 1, 0, 0, 1, 1, 1, 1], p: [60, 40, 50, 0, 110, 80, 0, 0, 0, 3000] },
    3: { a: [15, 65, 0, 100, 45, 140, 50, 70, 40, 0], i: [1, 1, 0, 0, 0, 0, 1, 1, 1, 1], p: [35, 45, 0, 75, 35, 65, 0, 0, 0, 3000] },
  };
  // Vaha hayvanları u31..u40: piyadeye ve atlıya karşı savunma
  const BEAST = { 31: [25, 20, "Fare"], 32: [35, 40, "Örümcek"], 33: [40, 60, "Yılan"], 34: [66, 50, "Yarasa"], 35: [70, 33, "Yaban domuzu"], 36: [80, 70, "Kurt"], 37: [140, 200, "Ayı"], 38: [380, 240, "Timsah"], 39: [170, 250, "Kaplan"], 40: [440, 520, "Fil"] };
  // Hayvanın tahıl tüketimi: öldürülen her hayvan için tüketim × 40 her kaynaktan kahramanın heybesine
  const BUPK = { 31: 1, 32: 1, 33: 1, 34: 1, 35: 2, 36: 2, 37: 3, 38: 3, 39: 3, 40: 5 };
  const bounty = (animals) => Object.keys(animals || {}).reduce((s, k) => s + (BUPK[k] || 1) * 40 * 4 * animals[k], 0);
  const ustat = (u) => { const S = STAT[tribe()]; return S ? { a: S.a[u - 1], inf: !!S.i[u - 1], p: S.p[u - 1] } : null; };
  const WORLD = 401;
  const wrapD = (a, b) => { let d = (a - b) % WORLD; if (d > 200) d -= WORLD; if (d < -200) d += WORLD; return d; };
  const dist = (a, b) => Math.hypot(wrapD(a.x, b.x), wrapD(a.y, b.y));
  const OKEY = "betty7oasis:" + HOST;
  let OAS = (() => { try { return JSON.parse(localStorage.getItem(OKEY)) || { list: {}, at: 0 }; } catch (e) { return { list: {}, at: 0 }; } })();
  // 7.16.9: oyuncunun kendi Gold listesi ayrı: daha önce oradan alınan köyler çıkarılır, Betty hedefleri sadece kendi aramasından bulur
  if (!DB.run.mig7169b) { for (const k in OAS.list) if (OAS.list[k].gold) delete OAS.list[k]; try { localStorage.setItem(OKEY, JSON.stringify(OAS)); } catch (e) { /* yok */ } mutate((d) => { d.run.mig7169b = 1; d.run.inaForce = 1; }); }
  if (DB.run.orRescan) { OAS.at = 0; mutate((d) => { d.run.orRescan = 0; }); }
  const saveOas = () => { try { localStorage.setItem(OKEY, JSON.stringify(OAS)); } catch (e) {} };

  // Harita: oyunun kendi harita isteği (oturum çereziyle)
  async function mapArea(x, y, z) {
    const r = await fetch("/api/v1/map/position", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json; charset=UTF-8", Accept: "application/json" }, body: JSON.stringify({ data: { x, y, zoomLevel: z || 1, ignorePositions: [] } }) });
    if (!r.ok) throw new Error("harita HTTP " + r.status);
    const j = await r.json();
    const t = j.tiles || (j.data && j.data.tiles) || (Array.isArray(j) ? j : null);
    if (!t) throw new Error("harita cevabı okunamadı");
    return t;
  }
  function tileInfo(t) {
    const s = (t.title || "") + " " + (t.text || "");
    const m = s.match(/\{k\.(fo|bt)\}/); if (!m) return null;
    const animals = {}; let crop = 0;
    for (const a of s.matchAll(/\bu(3[1-9]|40)\b\D{0,80}?(\d+)/g)) animals[a[1]] = (animals[a[1]] || 0) + +a[2];
    for (const a of s.matchAll(/r4\D{0,40}?(\d+)\s*%/g)) crop += +a[1];
    const x = t.position ? t.position.x : t.x, y = t.position ? t.position.y : t.y;
    return { x: +x, y: +y, free: m[1] === "fo", animals, crop };
  }
  // Hayvanların savunması (bizim birlik piyade mi atlı mı)
  const beastDef = (animals, inf) => Object.keys(animals || {}).reduce((s, k) => s + (BEAST[k] ? BEAST[k][inf ? 0 : 1] : 50) * animals[k], 0);
  const BEASTN = { 31: /\brats?\b|ratte|sıçan/i, 32: /spiders?|spinne|örümcek/i, 33: /snakes?|schlange|yılan/i, 34: /\bbats?\b|fledermaus|yarasa/i, 35: /wild ?boars?|wildschwein|domuz/i, 36: /\bwol(f|ves)\b|\bwölfe?\b|\bkurt/i, 37: /\bbears?\b|\bbär(en)?\b|\bayı/i, 38: /crocodiles?|krokodil|timsah/i, 39: /\btigers?\b|\btiger\b|kaplan/i, 40: /elephants?|elefant|\bfil\b/i };
  function beastsInText(root) {
    const out = {};
    for (const tr of $$("tr", root)) {
      const tx = clean((tr.textContent || "") + " " + $$("img", tr).map((i) => (i.getAttribute("alt") || "") + " " + (i.getAttribute("title") || "")).join(" ")).replace(/\s+/g, " ");
      for (const k in BEASTN) if (BEASTN[k].test(tx)) { const m = clean(tr.textContent || "").match(/\d[\d.,]*/); const n = m ? num(m[0]) : 1; if (n > 0) out[k] = (out[k] || 0) + n; break; }
    }
    return out;
  }
  const beastText = (animals) => Object.keys(animals || {}).map((k) => animals[k] + " " + (BEAST[k] ? BEAST[k][2] : "?")).join(", ") || "boş";
  // Kabul edilen kayıp yüzdesine göre gereken asker
  function needTroops(animals, u) {
    const st = ustat(u);
    if (!st || !st.a) return Object.keys(animals || {}).length ? null : Math.max(1, cfg().orEmpty);
    const D = beastDef(animals, st.inf);
    if (!D) return Math.max(1, cfg().orEmpty);
    const loss = Math.max(1, Math.min(40, cfg().orMaxLoss)) / 100;
    const ratio = Math.pow(2 * loss, 2 / 3); // yağmada kayıp ≈ (D/A)^1.5 / 2
    return Math.max(cfg().orEmpty, Math.ceil((D / ratio) * 1.1 / st.a));
  }
  // Av: tüm hayvanları öldürmek için normal saldırı. Beklenen kayıp, heybeye gelecek ganimetin en fazla %X'i olsun.
  function huntPlan(animals, u) {
    const st = ustat(u), cost = uCost(u); if (!st || !st.a || !cost) return null;
    const D = beastDef(animals, st.inf); if (!D) return null;
    const B = bounty(animals), c = cost[0] + cost[1] + cost[2] + cost[3];
    const r = Math.max(5, Math.min(100, cfg().huntRatio)) / 100;
    // saldırıda kazanan kaybı ≈ (D/A)^1.5 → n asker için kayıp ≈ n^-0.5 · (D/a)^1.5
    const k = Math.pow(D / st.a, 1.5);
    const nLoss = Math.ceil(Math.pow((c * k) / (r * B), 2));
    const n = Math.max(cfg().orEmpty, nLoss, Math.ceil((D * 1.25) / st.a));
    const lost = Math.min(n, n * Math.pow(D / (n * st.a), 1.5));
    return { n, bounty: B, lost: Math.round(lost * 10) / 10 };
  }
  // 7.12.3: piyade yakına, atlı uzağa. Birlik hızları (kare/saat), sunucu hızı x2+ ise askerler 2 kat hızlı
  const USPD = { 1: [6, 5, 7, 16, 14, 10], 2: [7, 7, 6, 9, 10, 9], 3: [7, 6, 17, 19, 16, 13] };
  const TSPD = SPEED >= 10 ? 4 : SPEED >= 2 ? 2 : 1;
  const tsWay = (d, did) => { const v = did && DB.villages[did], L = v && d > 20 ? lvOf(villageState(v), 14) : 0; return L ? 20 + (d - 20) / (1 + 0.2 * L) : d; }; // 7.44: Turnuva Alanı 20 kareden sonrasını hızlandırır
  const travelMin = (u, d, did) => { const sp = (USPD[tribe()] || USPD[3])[u - 1] || 7; return (tsWay(d, did) / (sp * TSPD)) * 60; };
  const homeN = (v, u) => { const T = ((v.troopsMax || {})[tribe()]) || {}, H = (v.troops || {}); return H[tribe() + ":" + u] || (now() - (v.troopsAt || 0) < 4 * MIN ? 0 : T[u] || 0); };
  // 7.15: yakına (infR kareye kadar) kılıçlı gibi saldırı piyadesi, ötesine sadece atlı. Savunma piyadesi (Falanks) yağmaya gitmez
  const raidOk = (u, only) => { const st = ustat(u); return !!(st && st.a && st.p && (only ? u === only : st.a >= (st.inf ? 40 : 60))); };
  const unitForDist = (v, d) => {
    if (+(v.raidU || cfg().orUnit)) return { u: +(v.raidU || cfg().orUnit), far: false };
    let inf = 0, ni = -1, cav = 0, nc = -1;
    for (let u = 1; u <= 6; u++) { const st = ustat(u); if (!raidOk(u)) continue; const n = homeN(v, u); if (n < cfg().orMin) continue; if (st.inf) { if (n > ni) { ni = n; inf = u; } } else if (n > nc) { nc = n; cav = u; } }
    const near = d <= cfg().infR;
    if (inf && near) return { u: inf, far: false };
    if (cav) return { u: cav, far: !near };
    return { u: 0, far: true }; // sadece piyade var ve hedef uzak: gönderme
  };
  const raidUnit = (v) => {
    const c = +(v.raidU || cfg().orUnit); if (c) return c;
    const T = ((v.troopsMax || {})[tribe()]) || {}, H = (v.troops || {});
    let best = 0, bn = -1;
    for (let u = 1; u <= 6; u++) { if (!raidOk(u)) continue; const n = H[tribe() + ":" + u] || T[u] || 0; if (n > bn) { bn = n; best = u; } }
    return bn > 0 ? best : 0;
  };

  // --- Vaha taraması (arka planda, sayfa değiştirmeden)
  function scanDue() {
    if (!cfg().orOn) return Infinity;
    if (!Object.values(DB.villages).some((v) => v.raidOn && v.x != null)) return Infinity;
    if (OAS.job) return now();
    return (OAS.at || 0) + cfg().orScanH * 60 * MIN;
  }
  // 7.11.12: tarama parça parça (her turda en çok 12 istek), Betty'yi bekletmez; mümkünse büyük harita parçası (zoom 3) kullanır
  async function scanRun() {
    const vs = Object.keys(DB.villages).filter((d) => DB.villages[d].raidOn && DB.villages[d].x != null && hasRP(d)).map((d) => DB.villages[d]);
    const R = orR();
    if (!OAS.job) {
      const found = {}; let z = 1, step = 0; const pts = [];
      for (const v of vs) {
        let t0 = null;
        if (!step) { try { const t3 = await mapArea(v.x, v.y, 3); if (t3.some((t) => tileInfo(t))) { t0 = t3; z = 3; } } catch (e) { /* yok */ } }
        if (!t0) t0 = await mapArea(v.x, v.y, z);
        for (const t of t0) { const o = tileInfo(t); if (o) found[o.x + "|" + o.y] = o; }
        if (!step) { const xs = t0.map((t) => wrapD(+(t.position ? t.position.x : t.x), v.x)); step = Math.max(3, Math.max.apply(null, xs) - Math.min.apply(null, xs)); }
        for (let dx = -R; dx <= R + step / 2; dx += step) for (let dy = -R; dy <= R + step / 2; dy += step) if (Math.abs(dx) > step / 2 || Math.abs(dy) > step / 2) pts.push([v.x + dx, v.y + dy]);
        await sleep(rnd(300, 700));
      }
      // iki köyün ortak alanı bir kez okunsun: başka köyün noktasına çok yakın olan atlanır
      const uq = []; for (const q of pts) if (!uq.some((w) => Math.abs(w[0] - q[0]) <= step * 0.25 && Math.abs(w[1] - q[1]) <= step * 0.25)) uq.push(q);
      OAS.job = { pts: uq, found, i: 0, z, t: now() }; saveOas();
    }
    const J = OAS.job; let n = 0;
    while (J.i < J.pts.length && n < 24) {
      const G = J.pts.slice(J.i, J.i + 3), one = async ([x, y]) => { const f = () => mapArea(((x + 200 + WORLD * 2) % WORLD) - 200, ((y + 200 + WORLD * 2) % WORLD) - 200, J.z); try { return await f(); } catch (e) { await sleep(1500); return f(); } };
      const R3 = await Promise.all(G.map((q) => one(q).catch(() => null)));
      for (const ts of R3) if (ts) for (const t of ts) { const o = tileInfo(t); if (o) J.found[o.x + "|" + o.y] = o; }
      J.bad = (J.bad || 0) + R3.filter((x) => !x).length; J.i += G.length; n += G.length; if (J.bad > 6) { log("warn", "Vaha taraması: harita okunamıyor, bulunanlarla devam"); J.i = J.pts.length; break; }
      await sleep(rnd(200, 450));
    }
    if (J.i < J.pts.length && now() - J.t < 30 * MIN) { saveOas(); lastSay = "🗺️ Vaha taraması %" + Math.round(J.i * 100 / J.pts.length); return; }
    const found = J.found; delete OAS.job;
    const list = {};
    for (const k in found) {
      const o = found[k];
      if (!vs.some((v) => dist(o, v) <= R)) continue;
      const old = OAS.list[k] || {};
      list[k] = Object.assign({}, old, o, { seen: now() }); if (!hasBeast(o) && /^hayvan/.test(old.note || "")) { list[k].pause = 0; list[k].note = ""; }
    }
    for (const k in OAS.list) if (OAS.list[k].kind === "inact" && !list[k]) list[k] = OAS.list[k];
    OAS = { list, at: now(), defs: OAS.defs, guard: OAS.guard, scout: OAS.scout, chk: OAS.chk, chkF: OAS.chkF }; saveOas(); /* 7.45.2: saatlik yağma kontrolünün sayacı taramada silinmesin */
    vsetAll((o) => { o.raidNext = 0; }); // yeni vahalar bulundu: beklemeden yağmaya bak
    const free = Object.values(list).filter((o) => o.free).length;
    log("ok", "🗺️ Vaha taraması bitti: " + Object.keys(list).length + " vaha (" + free + " boşta), yarıçap " + R);
  }
  addTask({ id: "oscan", name: "Vaha taraması", navigates: false, enabled: () => cfg().orOn, due: scanDue, run: scanRun });

  // --- Vaha yağması (kendi listemiz)
  // 7.21: ATEŞKES. Oyunun bilgi kutusundaki duyurudan okunur ("At 24.12.26, 11:00 there will be truce … until 26.12.26, 15:00").
  // O sırada varan asker savaşmaz, kaynak getirmez: varışı ateşkese denk gelen hiçbir yağma yollanmaz.
  const TRX = /truce|cease-?fire|waffenruhe|waffenstillstand|ateşkes|trêve|tregua|trégua|rozejm|перемири/i;
  const TREND = /ateşkes[^.!]{0,12}\d[^!]{0,40}?(bitmiş|bitti|sona er(di|miş))|(truce|cease-?fire)[^!]{0,60}?(has ended|ended|is over|has expired)|(waffenruhe|waffenstillstand)[^!]{0,60}?(beendet|geendet|vorbei|abgelaufen)|troops will fight|birlikler savaşacak/i;
  const truce = () => { const t = DB.run.truce; return t && t.to > now() ? t : null; };
  const truceHit = (at) => { const t = truce(); return !!t && at > t.from - 3 * MIN && at < t.to + 2 * MIN; };
  // 7.48.2: oyun ateşkeste asker göndermeye izin veriyor (26.12 gerçek oyunda bakıldı), sadece ateşkes içinde VARAN savaşmıyor. O yüzden oyuncu köyüne varışı bitişten en az 1 dk sonraya denk gelen sefer önceden çıkar:
  // depolar doluyken ilk biz varırız. En hızlı birlikle hesaplanır (yavaşı zaten daha geç varır). Vahaya gidilmez: hayvanlar ateşkes bitince yeniden sayılmalı. 40 dakikadan uzak yol sonraya kalır
  // 7.48.3: her birlik KENDİ hızıyla: kılıçlı erken, atlı geç çıkar, ikisi de bitişten 1 dk sonra varmaya başlar
  const truceU = (u, d, did) => !truceHit(now()) || now() + travelMin(u, d, did) * MIN >= truce().to + MIN; // bu birlik şimdi çıkarsa ateşkes içinde varmaz
  // 7.48.4 (kullanıcı 26.12): ateşkeste depolar doldu: her oyuncu köyüne ateşkesten sonraki İLK sefer en az 5 atlı ya da 8 kılıçlı. O köye bir kere gidilince (ya da bitişten 2 saat sonra) kendiliğinden eski kurala döner
  const truceMin = (o, u) => { const W = DB.run.truceW, st = ustat(u); return o.kind === "inact" && W && st && now() >= W.from && now() < W.to + 120 * MIN && Math.max(0, ...Object.values(o.last || {})) < W.from ? (st.inf ? 8 : 5) : 0; };
  const truceEarly = (d, did) => { const t = truce(); if (!t || now() < t.from) return false; return [1, 2, 3, 4, 5, 6].some((u) => { if (!raidOk(u)) return false; const f = ustat(u).inf, w = travelMin(u, d, did); return w <= (f ? 80 : 40) && !(f && d > cfg().infR) && truceU(u, d, did); }); };
  const dm = (t) => { const d = new Date(t); return two(d.getDate()) + "." + two(d.getMonth() + 1) + " " + clock(t); };
  let truceAt = 0;
  function truceRead() {
    if (now() - truceAt < 20000) return; truceAt = now();
    const t0 = DB.run.truce;
    if (t0 && t0.to <= now()) { mutate((d) => { d.run.truce = null; d.run.glBad = 0; d.run.bgRaidBad = 0; d.run.glNext = 0; d.run.otherAt = now(); for (const k in d.villages) d.villages[k].raidNext = 0; }); if (cfg().running && !job()) scanAsk(); log("ok", "🕊️ Ateşkes bitti: önce vahalar yeniden taranıyor, sonra yağma başlıyor"); return; }
    const E = $$("li, p, .infobox, .infoboxContent").filter((e) => !panel.contains(e)).map((e) => clean(e.textContent || "").replace(/\s+/g, " ").trim()).filter((x) => x.length < 700 && TRX.test(x) && /\d{1,2}:\d{2}/.test(x)).sort((a, b) => a.length - b.length)[0]; if (!E) return;
    if (TREND.test(E)) { // 7.49.2: "Ateşkes 26.12.26, 15:00 tarihinde bitmiştir ... 27.12.26, 15:00 tarihine kadar" (ikinci tarih sadece açlık koruması): bu BİTTİ duyurusudur, ateşkes diye okunmaz. Yanlış okunan kayıt da silinir
      if (t0 && t0.to > now()) { mutate((d) => { d.run.truce = null; d.run.truceW = { from: now() - 48 * 60 * MIN, to: Math.min(t0.from, now()) }; d.run.glBad = 0; d.run.bgRaidBad = 0; d.run.glNext = 0; d.run.otherAt = now(); for (const k in d.villages) d.villages[k].raidNext = 0; }); if (cfg().running && !job()) scanAsk(); log("ok", "🕊️ Duyuru: ateşkes BİTMİŞ. Yağma hemen başlıyor"); }
      return;
    }
    const st = clean(($("#servertime, .stime, #stime, #serverTime") || document.body || {}).textContent || "").match(/UTC\s*([+-]\s*\d{1,2})?/), off = st && st[1] ? +st[1].replace(/\s/g, "") : 0;
    const T = [...E.matchAll(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})\D{1,12}?(\d{1,2}):(\d{2})/g)].map((m) => Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], +m[4] - off, +m[5]));
    if (!T.length) return;
    const to = Math.max(...T), from = T.length > 1 ? Math.min(...T) : t0 ? t0.from : now();
    if (!(to > now()) || to - from > 12 * 1440 * MIN || from - now() > 30 * 1440 * MIN || (t0 && t0.to === to && (T.length < 2 || t0.from === from))) return;
    mutate((d) => { d.run.truce = { from, to }; d.run.truceW = { from, to }; });
    log("warn", "🕊️ Ateşkes duyurusu okundu: " + dm(from) + " – " + dm(to) + ". O sırada yağma getirmez: Betty yağmayı kendisi durdurup kendisi başlatacak, inşaat ve asker sürecek");
  }
  // --- 7.50.0 (kullanıcı 26.12): OYUN DUYURULARI. Oyunun sol taraftaki "Bilgi Kutusu"na gelen her yeni yazı bir kere günlüğe yazılır, telefona bildirim gider, "📢 Oyun duyuruları" ekranında Türkçesi, Betty'nin ne yaptığı ve oyundaki yeri durur
  const newsItems = () => {
    let A = $$("#sidebarBoxInfobox li, [id*='nfobox'] li, [class*='nfobox'] li").filter((e) => !panel.contains(e));
    if (!A.length) { // kutu adı değişirse başlığından bul
      const H = $$("div, h2, h3, span").filter((e) => !panel.contains(e) && !e.children.length && /^(bilgi kutusu|info ?box|information|infobox)$/i.test(clean(e.textContent || "").trim()))[0];
      for (let p = H, i = 0; p && i < 6 && !A.length; i++) { p = p.parentElement; if (p) A = [...p.querySelectorAll("li")]; }
    }
    return A.map((e) => { const c = e.cloneNode(true); for (const x of c.querySelectorAll("a, button, svg, script, style")) { if (/^(del|x|×|)$/i.test(clean(x.textContent || "").trim())) x.remove(); } return { e, x: clean(c.textContent || "").replace(/\s+/g, " ").trim() }; }).filter((o) => o.x.length > 8 && o.x.length < 900);
  };
  const srvOff = () => { const m = clean(($("#servertime, .stime, #stime, #serverTime") || document.body || {}).textContent || "").match(/UTC\s*([+-]\s*\d{1,2})?/); return m && m[1] ? +m[1].replace(/\s/g, "") : 0; };
  const newsDates = (x, off) => [...x.matchAll(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})\D{1,12}?(\d{1,2}):(\d{2})/g)].map((m) => Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], +m[4] - off, +m[5]));
  // [tanıma, Türkçesi, Betty ne yapıyor]
  const NEWST = [
    [(x) => TRX.test(x) && TREND.test(x), "Ateşkes BİTTİ. Saldırılar yine savaşır. Yazıdaki ikinci tarih sadece açlık koruması: o saate kadar tahıl bitse de asker ölmez.", "Yağmaya devam ediyor."],
    [(x) => TRX.test(x), "ATEŞKES var ya da geliyor. O sırada varan asker savaşmaz, kaynak getirmez.", "Ateşkese denk gelen yağmayı yollamaz, bitince kendisi başlatır."],
    [(x) => /artefa[ck]t|artifact|artefakt|kutsal (emanet|eşya)|hazine odas/i.test(x), "ARTEFAKTLAR (özel güç veren eşyalar) hakkında duyuru.", "Kendi başına bir şey yapmaz. Bu yazıyı Claude'a at, planı beraber yapın."],
    [(x) => /wonder of the world|world wonder|weltwunder|dünya harika|construction plan|yapı plan|inşaat plan|bauplan/i.test(x), "DÜNYA HARİKASI ya da yapı planları hakkında duyuru.", "Kendi başına bir şey yapmaz. Bu yazıyı Claude'a at."],
    [(x) => /beginner|newbie|protection|koruma|anfängerschutz/i.test(x), "KORUMA hakkında duyuru: kimse sana saldıramaz ya da korumanın bitiş zamanı.", "Bir şey yapmaz."],
    [(x) => /maintenance|restart|downtime|update|bakım|güncelleme|yeniden başlat|wartung/i.test(x), "BAKIM ya da güncelleme: oyun kısa süre kapanabilir.", "Oyun kapanırsa bekler, açılınca devam eder."],
    [(x) => /account sitter|deputy|vekil|dual/i.test(x), "HESAP VEKİLİ hakkında duyuru.", "Bir şey yapmaz, kendin bak."],
    [(x) => /(increase|boost|raise).{0,40}production|üretim.{0,60}(artır|yükselt)|watching a video|video izle/i.test(x), "OYUNUN REKLAMI: bütün köylerin üretimini altınla %25, video izleyerek %15 artırabilirsin.", "Bir şey yapmaz, altın harcamaz.", 1],
    [(x) => /plus|gold club|production bonus|\+25|altın kulüb|üretim bonus/i.test(x) && /expire|end|run out|bit|sona|auslauf|abl/i.test(x), "PLUS, Gold Club ya da üretim bonusunun süresi bitiyor.", "Kendisi uzatmaz, karar senin."],
    [(x) => /gold|altın|offer|sale|discount|indirim|kampanya|teklif|bonus|angebot/i.test(x), "ALTIN, indirim ya da kampanya duyurusu.", "Altın satın almaz.", 1],
    [(x) => /email|e-mail|e-posta|password|şifre|verify|doğrula/i.test(x), "HESAP ya da e-posta hakkında duyuru.", "Dokunmaz. Şifreni kimseye verme."],
    [(x) => /tournament|event|etkinlik|turnuva|special|christmas|noel|new year|yılbaşı|easter|halloween/i.test(x), "ÖZEL ETKİNLİK duyurusu.", "Bir şey yapmaz, istersen Claude'a at."],
    [(x) => /server|round|game ?world|sunucu|oyun dünya|spielwelt/i.test(x), "OYUN DÜNYASI (sunucu) hakkında duyuru.", "Bir şey yapmaz."],
  ];
  const newsTr = (x) => { const h = NEWST.find((r) => r[0](x)); return h ? { m: h[1], b: h[2], ok: 1, ad: h[3] || 0 } : { m: "Bu yazıyı tanımadım.", b: "Bir şey yapmadım. Yazıyı Claude'a at, Türkçesini söylesin ve bana öğretsin.", ok: 0 }; };
  const newsKey = (x) => x.replace(/\d+:\d{2}:\d{2}/g, "#").toLowerCase(); // geri sayım her saniye değişir
  const newsWhen = (x, off) => newsDates(x, off).map((t) => stamp(t)).join(" ve ");
  let newsAt = 0; const NEWSM = {};
  function newsRead() {
    if (now() - newsAt < 15000) return; newsAt = now();
    const A = newsItems(); if (!A.length) return;
    const off = srvOff();
    for (const { e, x } of A) {
      const k = newsKey(x); let o = (DB.run.news || []).find((n) => n.k === k);
      if (!o) {
        const r = newsTr(x), w = newsWhen(x, off), q = r.m + "|" + w + (r.ok ? "" : "|" + k); o = { k, x, t: now(), w };
        // 7.50.2: aynı konu günde bir kere haber verilir (kullanıcı 26.12: altın reklamı 10 kere bildirim attı). Reklamlar telefona hiç bildirilmez. Kayıt ayrı yerde de durur, ana kayıt yazılamasa bile tekrarlamaz
        let G = {}; try { G = JSON.parse(localStorage.getItem("betty7news:" + HOST) || "{}") || {}; } catch (e2) { G = {}; }
        const seen = Math.max(G[q] || 0, NEWSM[q] || 0), fresh = now() - seen > 24 * 60 * MIN; NEWSM[q] = now();
        if (fresh) { for (const z in G) if (now() - G[z] > 48 * 60 * MIN) delete G[z]; G[q] = now(); try { localStorage.setItem("betty7news:" + HOST, JSON.stringify(G)); } catch (e2) { /* depolama dolu: bildirim atılmaz */ r.ad = 1; } }
        mutate((d) => { d.run.news = (d.run.news || []).filter((n) => n.k !== k).concat([o]).slice(-25); });
        if (fresh) {
          log(r.ad ? "info" : r.ok ? "ok" : "warn", "📢 " + (r.ad ? "Oyun reklamı: " : "YENİ OYUN DUYURUSU: ") + r.m + (w ? " Senin saatinle: " + w + "." : "") + " Betty: " + r.b + " | Oyundaki yazı: “" + x + "”");
          if (!r.ad) tell("📢 Oyun duyurusu", r.m + (w ? " (" + w + ")" : "") + " · " + r.b, "betty-news");
        }
      }
      if (now() - o.t < 60 * MIN && !newsTr(x).ad) { e.style.outline = "3px solid #facc15"; e.style.outlineOffset = "2px"; } // ilk 1 saat yazının yeri sarı çerçeveli
    }
  }
  function viewNews(b) {
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Günlük"), () => { ui.view = "log"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "📢 Oyun duyuruları"));
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Yeri: oyun ekranının SOL tarafında, “Bilgi Kutusu” (İngilizcede “Info box”). Yeni gelen yazı orada 1 saat sarı çerçeveli durur."));
    const L = (DB.run.news || []).slice().reverse(), on = newsItems().map((o) => newsKey(o.x));
    if (!L.length) b.appendChild(el("div", "font-size:13px;color:#94a3b8", "Henüz duyuru okunmadı."));
    for (const n of L) {
      const r = newsTr(n.x), c = el("div", C.card), p = (h, t, s) => { const q = el("div", "font-size:13px;margin-top:6px;" + (s || "")); q.appendChild(el("div", "font-size:11px;color:#94a3b8;font-weight:700", h)); q.appendChild(el("div", "", t)); c.appendChild(q); };
      c.appendChild(el("div", "font-size:12px;font-weight:800;color:" + (on.indexOf(n.k) >= 0 ? "#86efac" : "#94a3b8"), "Görüldü: " + stamp(n.t) + (on.indexOf(n.k) >= 0 ? " · şu an oyunda duruyor" : "")));
      p("OYUNDAKİ YAZI", "“" + n.x + "”", "color:#cbd5e1"); p("TÜRKÇESİ", r.m, r.ok ? "color:#86efac" : "color:#fcd34d"); if (n.w) p("TARİH (SENİN SAATİNLE)", n.w); p("BETTY NE YAPIYOR", r.b); b.appendChild(c);
    }
    if (L.length) b.appendChild(btn("📋 Duyuruları kopyala (Claude'a atmak için)", "#0369a1", async () => { const tx = "OYUN DUYURULARI " + HOST + " " + VER + "\n" + L.map((n) => stamp(n.t) + " | " + n.x).join("\n"); try { await navigator.clipboard.writeText(tx); alert("Kopyalandı. Sohbete yapıştır."); } catch (e) { const ta = el("textarea", "width:100%;box-sizing:border-box;height:160px;font-size:12px;margin-top:8px"); ta.value = tx; b.appendChild(ta); } }, "margin-top:8px"));
  }
  // Oyuncu köyüne nüfusa göre asker: 100'e kadar 2, 150'ye kadar 3, üstüne 4. Dolu dönen köye rapordan öğrenilen kadar artar
  const popN = (p) => (!p || p <= 100 ? 2 : p <= 150 ? 3 : 4);
  const firstN = (o) => (o.kind === "inact" ? Math.max(cfg().orMin, popN(o.pop)) : cfg().orEmpty);
  const sendN = (o, did) => { let l = (o.nNext || {})[did];
    if (o.kind === "inact" && l && !o.fx && o.hit && !o.hit.m && DB.villages[did] && DB.villages[did].x != null) { const u = (o.su || {})[did] || 4, e = rateLoot(o, travelMin(u, dist(o, DB.villages[did]), did)); l = Math.max(1, Math.min(l * 3, Math.ceil((e * 1.1) / ((ustat(u) || {}).p || 50) - 0.25))); } // 7.43: birikene göre
    if (l && o.kind === "inact" && o.hit && o.hit.m && o.cr && o.cr.loot > 0 && o.cr.left != null && now() - o.cr.t < 24 * 60 * MIN) l = Math.max(l, Math.min(l * 3, Math.ceil(o.cr.left * 0.6 / ((ustat((o.su || {})[did] || 4) || {}).p || 50)))); // gözcü içeride çok mal gördüyse daha hızlı büyür
    // 7.48 (kullanıcı 26.12): gözcünün gördüğü malın 4'te 3'ü kadar asker (başkaları da vuruyor, fazlası boş döner). Gözcüden sonraki ilk seferde eski sayıya bakılmaz
    { const g = o.kind === "inact" ? crLeft(o) : 0; if (g) { const w = Math.min(100, Math.ceil(g * 0.75 / ((ustat((o.su || {})[did] || 4) || {}).p || 50))); l = o.cr.left == null ? w : Math.max(l || 0, w); } }
    if (l && o.capN && (o.capT || 0) > now()) l = Math.min(l, o.capN); // 7.45: bekçi sınırı
    return Math.max(o.wallN || 0, o.kind === "inact" ? firstN(o) : cfg().orMin, (o.fx && l ? Math.min(l, 10) : l) || firstN(o)); };
  // 7.22: boş köyün de savunması var (sur + köşk/saray). Raporda "savaş gücü" olarak yazar. Oyunun formülü: yağmada kayıp = n·x/(1+x), x = (savunma/saldırı)^1,5.
  // Ölü sayısı yarımın altına inince kimse ölmez: n > 4·(savunma/birliğin gücü)^3
  const defOf = (k) => { const q = (OAS.defs || {})[k]; return q && now() - q[2] < 7 * 1440 * MIN ? q : null; };
  // 7.47 (kullanıcı 26.12): gözcü içerideki malı gördüyse asker sayısı o mala göre: 6 saat geçerli
  const crLeft = (o) => (o && o.cr && o.cr.loot > 0 && now() - o.cr.t < 6 * 60 * MIN && (!o.hit || o.hit.at < o.cr.t || o.hit.m) ? (o.cr.left != null ? o.cr.left : o.cr.loot) : 0);
  const safe0 = (k, u) => { const q = defOf(k), a = (ustat(u) || {}).a; const h = !q ? 0 : !a ? Infinity : Math.max(cfg().orMin, Math.ceil(4 * Math.pow((q[0] * 1.08 * (q[1] || 1)) / a, 3))), g = q && q[3] && q[3][u]; return g ? Math.min(h, g) : h; }; // 7.48.1: q[3] = gerçek seferde kayıpsız dönen en az asker (formülden önemli)
  // Surdan 1-2 ölü, gelecek malın yanında küçükse "hiç kayıpsız" sayıyı bekleme (ölenin bedeli malın en çok %30'u)
  const safeN = (k, u) => {
    const b = safe0(k, u), g = b > 12 && isFinite(b) ? crLeft(OAS.list[k]) : 0; if (g < 900) return b;
    const q = defOf(k), st = ustat(u), D = q[0] * 1.08 * (q[1] || 1), c = (uCost(u) || [1000]).reduce((a, x) => a + x, 0);
    for (let n = 10; n < b; n += 2) { const x = Math.pow(D / (n * st.a), 1.5), dead = Math.ceil(n * x / (1 + x)); if (dead * c <= 0.3 * Math.min(g, n * st.p)) return n; } return b;
  };
  const defSet = (k, D, again) => { const o = defOf(k); OAS.defs = OAS.defs || {}; OAS.defs[k] = [D, again && o && o[0] >= D ? Math.min(3, (o[1] || 1) * 1.2) : (o && o[1]) || 1, now()]; const ks = Object.keys(OAS.defs); if (ks.length > 600) ks.sort((a, b) => OAS.defs[a][2] - OAS.defs[b][2]).slice(0, 100).forEach((x) => delete OAS.defs[x]); };
  const needText = (k) => [1, 2, 3, 4, 5, 6].filter((u) => raidOk(u)).map((u) => safeN(k, u) + " " + uName(u)).join(" ya da ");
  // 7.19: vahaya en çok oMaxMin dakikalık yol (yol uzadıkça varana kadar hayvan doğuyor). Kılıçlı yavaş kalıyorsa atlı gider
  // 7.23: evde asker yatıyorsa daha uzak vahalara da gidilir: önce 30 dk, orası kâr ettiği görülünce 40 dk. Bir mesafe zarar ederse 24 saat kapanır
  const oLim = () => {
    let m = cfg().oMaxMin; const idle = Math.max(0, ...Object.keys(DB.villages).filter((d) => DB.villages[d].raidOn).map(idleOf)); if (idle < 40) return m;
    const Z = (BOOK.tm || {})["o20-30"] || [0, 0, 0, 0], shut = (b) => (DB.run["stopB" + b] || 0) > now();
    if (m < 30 && !shut("20-30")) m = 30; if (m >= 30 && m < 40 && Z[0] >= 15 && Z[1] > Z[3] * 1.3 && !shut("30-45")) m = 40; return m;
  };
  const oFast = (u, o) => o.kind === "inact" || (u && travelMin(u, o.d) <= oLim());
  const oReach = () => { let m = 0; const S = USPD[tribe()] || USPD[3]; for (let u = 1; u <= 6; u++) if (raidOk(u)) m = Math.max(m, S[u - 1]); return oLim() / 60 * m * TSPD; };
  // Zarar freni: son yağmalarda ölen askerin bedeli gelen kaynağı geçtiyse o tür 12 saat durur
  const stopped = (inact) => (DB.run[inact ? "stopP" : "stopO"] || 0) > now();
  // 7.18.1: günlük köy listesi bir gün eski olabilir. Oyuncunun birliği, asker gitmeden önce oyunun kendi penceresinden okunur
  const apiOk = () => !((DB.run.tileApiBad || 0) > now());
  const vetOk = (o) => o.gold || !cfg().inNoAlly || (!o.no && (now() - (o.vet || 0) < 24 * 60 * MIN));
  const tileAlly = (tile) => { const a = $$('a[href*="alliance"]', tile).find((x) => clean(x.textContent || "").trim() && !/alliance\/0*$/.test(x.getAttribute("href") || "")); return a ? clean(a.textContent).trim() : ""; };
  const vetList = () => { const vs = Object.values(DB.villages).filter((v) => v.raidOn && v.x != null), out = []; if (!cfg().inOn || !cfg().inNoAlly) return out; for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind !== "inact" || o.gold || now() - (o.vet || 0) < 24 * 60 * MIN || (DB.run.skip || {})[k]) continue; const d = Math.min(...vs.map((v) => dist(o, v))); if (o.manual || d <= inRad()) out.push([d, k]); } return out.sort((a, b) => a[0] - b[0]); };
  const vetDue = () => (cfg().inOn && cfg().inNoAlly && apiOk() && vetList().length ? DB.run.vetNext || 0 : Infinity);
  async function vetRun() {
    const mo = (man() || {}).st === "go" ? man().on || {} : null, V0 = vetList(), V1 = mo ? V0.filter(([, k]) => mo[k]) : [], W = (V1.length ? V1 : V0).slice(0, 36); let n = 0, al = 0;
    for (let i = 0; i < W.length && apiOk(); i += 6) {
      await Promise.all(W.slice(i, i + 6).map(async ([, k]) => { const o = OAS.list[k]; const t = await tileGet(o.x, o.y).catch(() => null); if (!t || !OAS.list[k]) return; const a = $("#village_info", t) || $('a[href*="/profile"]', t) ? tileAlly(t) : null; o.no = a == null ? "köy yok" : a; o.vet = now(); n++; if (o.no) al++; }));
      lastSay = "🔍 Birlikler kontrol ediliyor: " + Math.min(W.length, i + 6) + "/" + W.length; renderBubble(); await sleep(rnd(80, 200));
    }
    saveOas(); const S = DB.run.vetSum || { n: 0, a: 0 }; S.n += n; S.a += al; const left = vetList().length;
    if (!left || !n) { const Q = DB.run.vetLog || { n: 0, a: 0, at: 0 }; Q.n += S.n; Q.a += S.a; const say = Q.n > 0 && now() - Q.at > 30 * MIN; // Günlük dolmasın: yarım saatte bir toplam
      if (say) log("ok", "🔍 " + Q.n + " oyuncu köyünün birliği oyundan kontrol edildi, " + (Q.a ? Q.a + " tanesi birlik üyesi ya da silinmiş çıktı: gidilmeyecek" : "hepsi uygun")); mutate((d) => { d.run.vetLog = say ? { n: 0, a: 0, at: now() } : Q; d.run.vetSum = null; d.run.vetNext = now() + (n ? 0 : 2 * MIN); }); vsetAll((o) => { o.raidNext = 0; }); } else mutate((d) => { d.run.vetSum = S; });
  }
  // 7.25: elle gönderim. DB.run.man = { st: "scan" (aranıyor) | "pick" (oyuncu seçiyor) | "go" (gönderiliyor), on: seçilenler, t }
  const man = () => DB.run.man || null;
  const manPick = () => { const j = DB.run.job, m = DB.run.man; return j && j.type === "glist" && j.man && m ? m.on || {} : null; };
  const manEnd = () => mutate((d) => { d.run.man = null; });
  // 7.43: evde asker boşta kalıyorsa oyuncu köyleri 40, 50, 60 kareye kadar kendiliğinden açılır
  const INMAX = 60, inRad = () => Math.max(cfg().inR, Math.min(INMAX, cfg().inR + (DB.run.inWide || 0)));
  function inWiden(did, left, all) {
    if (!cfg().inOn || truce() || inRad() >= INMAX) return; const W = DB.run.inW || { n: 0, at: 0 }; if (left < 40) { if (W.n) mutate((d) => { d.run.inW = { n: 0, at: W.at }; }); return; }
    const n = W.n + 1; if (n < 3 || now() - W.at < 20 * MIN) { mutate((d) => { d.run.inW = { n, at: W.at }; }); return; }
    mutate((d) => { d.run.inWide = Math.min(INMAX - cfg().inR, (d.run.inWide || 0) + 10); d.run.inW = { n: 0, at: now() }; d.run.inaForce = 1; });
    log("ok", "🏹 " + ((DB.villages[did] || {}).name || did) + ": " + left + " asker üst üste boşta kaldı, oyuncu köyleri artık " + inRad() + " kareye kadar aranıyor");
  }
  function raidTargets(v, every) {
    const pk = manPick();
    const c = cfg(), out = [], idle = v.did ? idleOf(v.did) : 0, pe = idle >= 60 ? Math.min(10, c.gfEvery) : c.gfEvery; // 7.24: asker yatıyorsa oyuncu köyüne 10 dk sonra yine gidilir
    for (const k in OAS.list) {
      const o = OAS.list[k];
      if (o.kind === "inact" && !vetOk(o)) continue; // birliği o anda oyundan doğrulanmamış köye gidilmez
      if (pk && !pk[k]) continue;
      if (!o.free || (!pk && (DB.run.skip || {})[k])) continue; // 7.16.4: işareti kaldırılan hedefe gidilmez
      const ina = o.kind === "inact"; if (o.gold ? !c.gfOn : ina ? !c.inOn : !c.orOn) continue;
      const d = dist(o, v); if (o.gold ? d > 45 : !o.manual && d > (ina ? inRad() : Math.min(orR(), oReach()))) continue;
      if ((!pk && stopped(ina)) || (ina && ((OAS.guard || {})[k] || 0) > now())) continue;
      if (truce() && truceHit(now()) && now() >= truce().from) { if (!ina || !truceEarly(d, v.did)) continue; }
      else if (truce()) { const S = USPD[tribe()] || USPD[3], near = d <= c.infR, sp = Math.min(...[1, 2, 3, 4, 5, 6].filter((u) => raidOk(u) && (near || !ustat(u).inf)).map((u) => S[u - 1]).concat(near ? [S[1]] : [])); const w = d / ((isFinite(sp) ? sp : 7) * TSPD) * 60 * MIN; if (truceHit(now() + w) || truceHit(now() + w + 3 * MIN) || truceHit(now())) continue; }
      const last = Math.max(0, ...Object.values(o.last || {})); // aynı hedefe iki köyden üst üste gidilmez
      if (!pk && ina && inWait(o)) continue;
      if (!pk && now() - last < (ina ? inGap(o, idle, pe) : every || c.orEvery) * MIN) continue; // 7.43: köyün saatlik kazancına göre
      if (!pk && (o.pause || 0) > now()) continue;
      out.push(Object.assign({ k, d }, o));
    }
    // 7.46.0: köyler işi paylaşır: hedefe belirgin daha yakın başka köyümüzde yatan asker varsa o hedef bu köyde sona kalır (yakın köy gider)
    const near = Object.keys(DB.villages).filter((d) => DB.villages[d] !== v && String(d) !== String(v.did) && DB.villages[d].raidOn && DB.villages[d].x != null && idleOf(d) >= 10).map((d) => DB.villages[d]);
    for (const o of out) { o.ef = raidEff(o); if (!pk && near.some((w) => dist(o, w) < o.d - 3)) o.ef *= 0.3; } return out.sort((a, b) => b.ef - a.ef || a.d - b.d); // en kazançlı önce
  }
  // 7.14: köyde yatan yağma askeri: son toplu yağma sayımı ile ana sayfadaki sayımdan hangisi yeniyse
  function idleOf(did) {
    const v = DB.villages[did] || {}, R = v.raidHome; if (R && R.at >= (v.troopsAt || 0)) return R.n;
    const only = +(v.raidU || cfg().orUnit), T = v.troops || {}; let n = 0;
    for (let u = 1; u <= 6; u++) { if (!raidOk(u, only)) continue; n += T[tribe() + ":" + u] || 0; }
    return n;
  }
  const raidEvery = (did) => (idleOf(did) >= 20 ? Math.min(7, cfg().orEvery) : cfg().orEvery);
  // 7.30: Askeri Üs'sü olmayan (yeni) köyden yağma denenmez
  const hasRP = (did) => { const v = DB.villages[did] || {}; return v.slots && Object.keys(v.slots).length ? rawLv(v, 16) > 0 : Object.values(v.troops || {}).some((n) => n > 0); };
  const raidReady = (did) => { const v = DB.villages[did]; return !!(v && !chHold(did) && v.raidOn && v.x != null && hasRP(did) && raidTargets(Object.assign({ did }, v), raidEvery(did)).length); };
  // Hangi köyde asker çoksa önce o köy
  function pickRaidVillage() {
    let best = null, bn = -1;
    for (const did in DB.villages) { if ((DB.villages[did].raidNext || 0) > now() || !raidReady(did)) continue; const n = idleOf(did); if (n > bn) { bn = n; best = did; } }
    return best;
  }
  // 7.16: yollanacak asker ve hedef oldukça SADECE yağma; bitince (ya da 10 dk aralıksız sürünce bir tane) öbür işler
  const raidFirst = () => !man() && Object.keys(DB.villages).some((did) => (DB.villages[did].raidNext || 0) <= now() && idleOf(did) >= 10 && raidReady(did)) && (!glMode() || now() >= (DB.run.glNext || 0)) && now() - (DB.run.otherAt || 0) < 10 * MIN;
  function oraidDue() {
    if (job() && job().type === "oraid") return 0;
    if (man()) return Infinity; // oyuncu seçerken Betty kendisi yollamaz
    if (!(cfg().orOn || cfg().inOn || cfg().gfOn) || !Object.keys(OAS.list).length) return Infinity;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (raidReady(did) && (!glMode() || idleOf(did) >= 10)) s = Math.min(s, v.raidNext || 0); }
    return glMode() ? Math.max(s, DB.run.glNext || 0) : s;
  }
  const homeOf = (inp) => { if (!inp || inp.disabled) return 0; const e = (inp.closest("td") || inp.parentElement || inp).querySelector("a, span.none, .value"); return e ? (num(e.textContent) || 0) : 0; };
  // 7.13.1: TOPLU YAĞMA: evdeki bütün yağma askerleri boş vahalara dağıtılır, sayfa açmadan arka planda peş peşe gönderilir.
  // Her turda en çok 60 sn sürer; aralarda sıradaki kısa işler (inşaat, eğitim, ödül) yapılır, sonra yağmaya devam edilir.
  // 7.39.1: vahalar zarar edince hepsi kapanmaz, çember 30 → 20 → 15 → 10 daralır; 12 saat zararsız geçerse bir basamak geri açılır
  const orBase = () => Math.max(3, Math.min(30, (cfg().orRadius || 15) + (DB.run.orWide || 0)));
  const ORS = [10, 15, 20];
  const orR = () => { const k = DB.run.orCap; return k ? Math.min(orBase(), k.r) : orBase(); };
  function orCapTick() {
    const k = DB.run.orCap; if (!k || now() - k.at < 12 * 60 * MIN) return;
    const n = ORS.find((x) => x > k.r) || 99; mutate((d) => { d.run.orCap = n >= orBase() ? null : { r: n, at: now() }; });
    log("info", "🌳 Vahalar 12 saattir zarar etmiyor: arama " + Math.min(n, orBase()) + " kareye geri açıldı");
  }
  // Vaha penceresi: hayvan var mı, sahibi var mı, son raporda ne getirmiş? n: kaç asker yetiyor
  // 7.13.6: gerçek oyunda vaha penceresi sayfanın içinde gelmiyor, ayrı istekle doluyor. Önce o istek; olmazsa null (haritadan bakılır)
  async function tileGet(x, y) {
    if ((DB.run.tileApiBad || 0) > now()) return null;
    try {
      const d = await gameApi("/api/v1/map/tile-details", { x, y });
      const all = []; const walk = (v, k) => { if (typeof v === "string") { if (v.includes("<")) all.push(v); } else if (v && typeof v === "object" && k < 4) for (const q in v) walk(v[q], k + 1); }; walk(d, 0);
      const html = all.sort((a, b) => b.length - a.length)[0] || "";
      const doc = new DOMParser().parseFromString(html, "text/html"), t = $("#tileDetails", doc) || doc.body;
      if (t && $("#troop_info, #village_info, #map_details, table", t)) { if (DB.run.tileBadN) mutate((q) => { q.run.tileBadN = 0; }); if (!DB.run.tileHow) { mutate((q) => { q.run.tileHow = 1; }); log("info", "🔎 Vaha pencereleri arka planda okunabiliyor"); } return t; }
      throw new Error("içi boş");
    } catch (e) {
      if (/network|fetch|abort|timeout|load failed/i.test(e.message + " " + e.name)) { mutate((q) => { q.run.tileApiBad = now() + 20000; }); return null; } // internet teklemesi: 20 sn sonra yine dene
      const k = (DB.run.tileBadN || 0) + 1; mutate((q) => { q.run.tileBadN = k >= 3 ? 0 : k; if (k >= 3) q.run.tileApiBad = now() + 15 * MIN; });
      if (k >= 3) log("info", "🔎 Vaha penceresi şimdilik okunamıyor (" + e.message + "). Sorun değil: 15 dakika hayvanlara haritadan bakılacak");
      return null;
    }
  }
  // Pencere okunamıyorsa kayıplar saldırı raporları sayfasından öğrenilir (10 dakikada bir)
  async function lossScan() {
    if (now() - (DB.run.lossAt || 0) < 10 * MIN) return; mutate((d) => { d.run.lossAt = now(); });
    try {
      const doc = await fetchDoc("/report/offensive"), seen = DB.run.lossSeen || [], nw = [];
      for (const tr of $$("tr", doc)) {
        const ic = $("img.iReport2, img.iReport3, .iReport2, .iReport3", tr); if (!ic) continue;
        const id = (($$('a[href*="id="]', tr).map((a) => (a.getAttribute("href") || "").match(/[?&]id=(\d+)/)).find(Boolean)) || [])[1]; if (!id || seen.includes(id)) continue; nw.push(id);
        const tx = clean(tr.textContent || "").replace(/\s+/g, " "), m = tx.match(/\(\s*(-?\d+)\s*\|\s*(-?\d+)\s*\)/);
        const k = m ? +m[1] + "|" + +m[2] : Object.keys(OAS.list).find((q) => OAS.list[q].name && OAS.list[q].name.length > 3 && tx.includes(OAS.list[q].name));
        if (k && OAS.list[k] && DB.run.lossSeen) { OAS.list[k].pause = now() + cfg().orLostH * 60 * MIN; log("warn", "🏹 (" + k + ") yağmada asker kaybı, " + cfg().orLostH + " saat bekletiliyor"); }
      }
      mutate((d) => { d.run.lossSeen = nw.concat(seen).slice(0, 100); }); saveOas();
    } catch (e) { /* sonra */ }
  }
  function tileBeasts(tile) {
    const animals = {}, tab = $("#troop_info:not(.rep)", tile);
    if (tab) for (const img of $$("img.unit", tab)) { const uu = ((img.getAttribute("class") || "").match(/\bu(3[1-9]|40)\b/) || [])[1]; const n = num((($(".val", img.closest("tr") || tab) || {}).textContent) || ""); if (uu && n > 0) animals[uu] = (animals[uu] || 0) + n; }
    { const byName = beastsInText(tile); for (const k in byName) animals[k] = Math.max(animals[k] || 0, byName[k]); }
    return animals;
  }
  // Listeye girecek vahalara asker çıkmadan hemen önce tek tek bakılır; penceresi okunamayan vahaya gidilmez
  async function oasLive(did) {
    const v = Object.assign({ did }, DB.villages[did]), W = raidTargets(v, raidEvery(did)).filter((o) => o.kind !== "inact" && !hasBeast(o)), ok = {}; let bad = 0, unk = 0;
    for (let i = 0; i < W.length; i += 6) {
      await Promise.all(W.slice(i, i + 6).map(async (o) => { const t = await tileGet(o.x, o.y).catch(() => null), L = OAS.list[o.k]; if (!L) return; if (!t || !$("#troop_info", t)) { let q = null; try { q = (await mapArea(o.x, o.y)).map(tileInfo).find((x) => x && x.x === o.x && x.y === o.y); } catch (e) { /* okunamadı */ } if (!q) { unk++; return; } L.animals = q.animals || {}; L.free = q.free; L.seen = now(); if (!q.free || hasBeast(q)) { bad++; return; } ok[o.k] = 1; return; } if ($("#village_info", t) || $('a[href*="/profile"], a[href*="spieler.php"]', t)) { L.free = false; bad++; return; } L.animals = tileBeasts(t); L.seen = now(); if (hasBeast(L)) { L.pause = now() + 60 * MIN; L.note = "hayvan var: " + beastText(L.animals); bad++; } else ok[o.k] = 1; }));
      lastSay = "🐾 Vahalara hayvan kontrolü: " + Math.min(W.length, i + 6) + "/" + W.length; renderBubble(); await sleep(rnd(80, 200));
    }
    saveOas(); if (bad || unk) log("info", "🐾 " + (v.name || did) + ": " + W.length + " vahaya son anda bakıldı, " + bad + " tanesinde hayvan ya da sahip çıktı" + (unk ? ", " + unk + " tanesi okunamadı" : "") + ": bunlara gidilmiyor");
    return ok;
  }
  // rapor satırındaki saat (oyun saati, "00:55" ya da "00:55:18") → gerçek an
  function hmAt(t) {
    const m = clean(t || "").match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?m?/i); if (!m) return null; const H = m[4] ? (+m[1] % 12) + (/p/i.test(m[4]) ? 12 : 0) : +m[1], o = gOff(), g = new Date(now() + o); g.setHours(H, +m[2], +(m[3] || 30), 0); let x = g.getTime(); if (x > now() + o + 60000) x -= 86400000; return x - o;
  }
  function tileRows(tile) {
    return $$("table.rep tr", tile).map((tr) => {
      const ic = +((($("img.iReport", tr) || { getAttribute: () => "" }).getAttribute("class") || "").match(/\biReport(\d+)\b/) || [])[1] || 0;
      const a = $$('a[href*="id="]', tr).find((e) => /[?&]id=\d/.test(e.getAttribute("href") || "")); const id = a && (a.getAttribute("href").match(/[?&]id=(\d+)/) || [])[1];
      const im = $("img.reportInfo.carry, .reportInfo.carry", tr); const cm = clean((im && (im.getAttribute("alt") || im.getAttribute("title"))) || "").match(/(\d[\d.,]*)\s*[\/\\]\s*(\d[\d.,]*)/);
      return { ic, id, href: a ? a.getAttribute("href") : "", lost: ic > 1, total: cm ? num(cm[1]) : 0, cap: cm ? num(cm[2]) : null, at: hmAt(a && a.textContent) };
    }).filter((r) => r.id && r.ic >= 1 && r.ic <= 3);
  }
  // Kayıplı raporda savunma tarafında asker var mıydı? 0: yok (kayıp surdan/çitten), sayı: var, null: görünmüyor
  async function reportInfo(href) {
    const u = new URL(href, location.origin + "/report/offensive"), doc = await fetchDoc(u.pathname + u.search), tx = (e) => clean(e.textContent || "").replace(/\s+/g, "").trim(), out = { dead: null, def: null, D: null, k: null, df: [] };
    const T = [], IC = [], N = /^(\d[\d.,]*|\?)$/;
    for (const t of $$("table", doc)) {
      const rows = $$("tr", t).filter((tr) => tr.closest("table") === t).map((tr) => $$("td", tr).filter((e) => e.closest("table") === t).map(tx)); const R = rows.filter((q) => q.length >= 10 && q.every((x) => N.test(x))); if (R.length) { T.push(R); const uc = ((($("img.unit, .unit", t) || { getAttribute: () => "" }).getAttribute("class") || "").match(/\bu(\d+)\b/) || [])[1]; IC.push(uc ? Math.floor((+uc - 1) / 10) + 1 : 0); }
      const S = rows.filter((q) => q.length === 2 && q.every((x) => /^\d[\d.,]*$/.test(x))); if (out.D == null && S.length >= 3) out.D = num(S[0][1]);
    }
    if (T.length) out.dead = T[0][1] ? T[0][1].reduce((a, x) => a + (num(x) || 0), 0) : null;
    if (T.length > 1 && !T.slice(1).some((R) => R[0].includes("?"))) out.def = T.slice(1).reduce((a, R) => a + R[0].reduce((b, x) => b + (num(x) || 0), 0), 0);
    const ids = $$('a[href*="d="]', doc).map((a) => ((a.getAttribute("href") || "").match(/(?:map|karte)[^?]*\?(?:[^#]*&)?d=(\d+)/) || [])[1]).filter(Boolean).map(Number), id = ids[1]; // 1.: benim köyüm, 2.: hedef
    if (id) { const row = Math.floor((id - 1) / WORLD), x = id - row * WORLD - 201, y = 200 - row; out.k = x + "|" + y; }
    if (out.def != null) out.df = T.slice(1).map((R, i) => ({ t: IC[i + 1], r: R[0].map((x) => num(x) || 0) }));
    // 7.39: gözcü raporu "Kaynaklar" satırı: 4 kaynak + sığınağın sakladığı + alınabilecek mal
    for (const tr of $$("tr", doc)) {
      if ($("tr", tr)) continue; const L = $$("td *", tr).filter((e) => !e.children.length).map(tx).filter(Boolean), M = L.length ? L : $$("td", tr).map(tx);
      if (M.length === 6 && M.every((x) => /^\d[\d.,]*$/.test(x))) { const q = M.map((x) => num(x) || 0); out.res = q.slice(0, 4); out.cr = q[4]; out.loot = q[5]; break; }
    }
    out.n = T.length; return out;
  }
  async function reportDef(r) {
    r.dead = null; r.D = null; if (!r || !r.lost || !r.href) return null;
    try { const I = await reportInfo(r.href); r.dead = I.dead || null; r.D = I.D; if (I.D == null && !DB.run.repWarn) { mutate((d) => { d.run.repWarn = 1; }); log("info", "📄 Kayıplı raporun içi okunamadı (" + I.n + " tablo)"); } return I.def; } catch (e) { return null; }
  }
  // Eski kayıplı raporlar bir kere okunur: hangi boş köyün ne kadar savunması var, hangisinde asker var
  async function defScan() {
    mutate((d) => { d.run.defScan = now(); }); const seen = {}; let n = 0, ok = 0, tr = 0;
    for (let p = 1; p <= 6 && n < 45; p++) {
      let doc; try { doc = await fetchDoc("/report/offensive?page=" + p); } catch (e) { break; } let rows = 0;
      for (const row of $$("tr", doc)) {
        const a = $$("a[href]", row).find((e) => /[?&]id=\d+/.test(e.getAttribute("href")) && !/build/.test(e.getAttribute("href"))); if (!a) continue; rows++;
        if (!$("img.iReport2, img.iReport3, .iReport2, .iReport3", row)) continue;
        if (/\(\s*-?\d+\s*\|\s*-?\d+\s*\)/.test(clean(row.textContent || ""))) continue; // vaha
        if (n++ >= 45) break; lastSay = "📄 Eski raporlar okunuyor: " + n; renderBubble();
        const I = await reportInfo(a.getAttribute("href")).catch(() => null); await sleep(rnd(200, 420)); if (!I || !I.k || seen[I.k]) continue; seen[I.k] = 1; const L = OAS.list[I.k];
        if (I.def > 0) { tr++; OAS.guard = OAS.guard || {}; OAS.guard[I.k] = now() + 48 * 60 * MIN; if (L) L.pause = Math.max(L.pause || 0, now() + 48 * 60 * MIN); continue; }
        if (I.def === 0 && I.D > 0) { defSet(I.k, I.D); ok++; if (L) { L.wallN = 0; L.lossN = 0; L.pause = 0; } }
      }
      if (!rows) break;
    }
    saveOas(); if (ok) { const R = BOOK.roll; if (R) R.p = []; BK.dirty = 1; mutate((d) => { d.run.stopP = 0; d.run.glNext = 0; for (const id in d.villages) d.villages[id].raidNext = 0; }); }
    log(ok ? "ok" : "info", "📄 " + n + " eski kayıplı rapor okundu: " + ok + " boş köyün savunma gücü öğrenildi, " + tr + " köyde asker varmış" + (ok ? ". Bundan sonra oralara kimse ölmeyecek kadar kalabalık gidilecek, asker yetmezse hiç gidilmeyecek" : ""));
  }
  if (!DB.run.mig7505) mutate((d) => { d.run.mig7505 = 1; d.run.hprodNext = 0; d.run.hprodTry = 0; if (d.run.hprodSel !== 0) d.run.hprodSel = -1; });
  if (!DB.run.mig7503) mutate((d) => { d.run.mig7503 = 1; if (/^ts20\./.test(HOST)) { d.run.hprodNext = 0; d.run.hprodTry = 0; d.run.hprodSel = -1; } });
  if (!DB.run.mig7492) mutate((d) => { d.run.mig7492 = 1; if (/^ts20\./.test(HOST) && (d.cfg.npcMaxPerDay || 0) < 20) d.cfg.npcMaxPerDay = 20; }); // kullanıcı 26.12: altın sorun değil, takas 10'da takılmasın
  if (!DB.run.mig7486) mutate((d) => { d.run.mig7486 = 1; if (/^ts20\./.test(HOST)) { d.cfg.npcOn = true; d.cfg.npcHub = true; } }); // kullanıcı 26.12 onayladı: 20'de başkentte NPC ile atlı
  if (!DB.run.mig7460) mutate((d) => { d.run.mig7460 = 1; if (/^ts31\./.test(HOST) && (d.cfg.infR || 10) < 15) d.cfg.infR = 15; }); // kullanıcı 26.12: 31'de kılıçlı 15 kareye kadar, ötesi atlı
  if (!DB.run.mig7459) mutate((d) => { d.run.mig7459 = 1; d.run.inaForce = 1; }); // büyüyen birliksiz köyler için tarama bir kere hemen yapılsın
  // Tek rapordan ders: kayıp → beklet, dolu → 2 katı, az → ganimete yetecek kadar. true: hedef bekletildi
  // Bir dahaki sefere kaç asker: dolu döndüyse O RAPORDAKİ askerin 2 katı (yolda daha kalabalık bir sefer olabilir), değilse gelene yetecek kadar
  function nextN(r, u, n, old) {
    const p = Math.max(1, (ustat(u) || {}).p || 50), cap = r.cap || n * p; if (!cap) return cfg().orEmpty;
    if (r.total >= cap * 0.95) { const q = Math.max(1, Math.round(cap / p)); return q * 2; } // KULLANICININ KURALI: dolu dönen köye bir dahaki sefere HER ZAMAN 2 katı (3, 6, 12, 24, 48...). Fazla gelirse bekçi (wasteCheck) azaltır
    return Math.ceil((Math.max(r.total, old > r.total && old < r.total * 3 ? (old + r.total) / 2 : 0) * 1.15) / p);
  }
  // 7.43: SAATLİK KAZANÇ. Köy iki sefer arasında ne kadar biriktiriyor? L.rt: saatte kaynak, L.hit: son varış, L.hit.m: içeride mal kaldı (dolu dönüldü)
  const arrAdd = (o, did, u) => { const v = DB.villages[did]; if (o.kind !== "inact" || !v || v.x == null) return; o.ar = (o.ar || []).concat([Math.round(now() + travelMin(u, dist(o, v), did) * MIN)]).slice(-6); };
  function rateAdd(L, r, u, n) {
    if (L.kind !== "inact" || !r.at) return; const p = (ustat(u) || {}).p || 50, cap = r.cap || n * p, full = !!cap && r.total >= cap * 0.95, o = L.hit, pv = o ? Math.max(o.at, ...(L.ar || []).filter((a) => a < r.at - 90000)) : 0, h = o ? (r.at - pv) / 3600000 : 0; // arada raporu okunmamış sefer varsa onun varışından sayılır
    if (o && h <= 0.02) return;
    // 7.44.9: önceki sefer dolu döndüyse (içeride mal kaldıysa) bu gelen mal ESKİ BİRİKİNTİDİR, köyün hızı sayılmaz. Hız sadece boşaltılmış köyden öğrenilir
    if (o && h < 12) { const x = r.total / h; if (o.m) { if (L.rt != null && (x > L.rt || !full)) L.rt = Math.round(x < L.rt ? x : L.rt + (x - L.rt) * 0.4); } else { L.rt = Math.round(full ? Math.max(L.rt || 0, x * 1.15) : L.rt != null ? (x < L.rt ? L.rt * 0.3 + x * 0.7 : L.rt * 0.5 + x * 0.5) : x); L.rn = (L.rn || 0) + 1; } }
    L.hit = { at: r.at, m: full ? 1 : 0 };
  }
  const rtOf = (o) => (o.rt != null ? o.rt : 200 * SPEED); // hızı daha bilinmeyen, boşaltılmış köy: ortalama küçük bir köy sayılır, az askerle ölçülür
  // Son sefer hakkında daha haber yok (yolda ya da raporu okunmadı): böyle köye üst üste ikinci dalga gitmez
  const inWait = (o) => (!o.hit || o.hit.m || !(o.rn > 0) || (o.cr && o.cr.left == null && crLeft(o) > 0) /* 7.48: gözcüden sonraki ilk sefer dönmeden ikincisi çıkmaz */) && (o.ar || []).some((a) => a > now() - 12 * MIN && a > (o.hit ? o.hit.at + 90000 : 0));
  // Varınca orada ne kadar mal olur (yoldaki seferler de hesaba katılır). null: daha bilinmiyor
  function rateLoot(o, tmin) {
    if (!o.hit) return null; let b = o.hit.at; for (const d in o.last || {}) { const v = DB.villages[d]; if (v && v.x != null) b = Math.max(b, o.last[d] + travelMin((o.su || {})[d] || 4, dist(o, v), d) * MIN); }
    return rtOf(o) * Math.max(0, Math.min(24, (now() + tmin * MIN - b) / 3600000));
  }
  const inFast = () => { const S = USPD[tribe()] || USPD[3]; let b = 0; for (let u = 1; u <= 6; u++) if (raidOk(u) && !ustat(u).inf && (!b || S[u - 1] > S[b - 1])) b = u; return b || 1; };
  // İki sefer arası: en az asker dolu dönecek kadar mal birikince. Zengin köye 5 dakikada bir, boş köye 3 saatte bir (evde asker yatıyorsa saatte bir)
  function inGap(o, idle, pe) {
    if (o.cr && o.cr.left == null && crLeft(o) >= 900) return 5; // 7.48.1: gözcü yeni ve çok mal gördü: bekleme süresi dolmadan gidilir (ilk sefer dönmeden ikincisi çıkmaz)
    if (!o.hit) return o.loot != null && o.loot < 15 ? Math.max(60, pe) : pe; if (o.hit.m) return 5;
    const want = Math.max(2, cfg().orMin) * ((ustat(inFast()) || {}).p || 50) * (idle >= 60 ? 0.5 : 0.9);
    // 7.48.1: surlu köye kalabalık gitmek gerekiyor: o kalabalığın yarısı (evde asker yatıyorsa dörtte biri) dolacak kadar mal birikmeden gidilmez, en çok 6 saat
    const uf = inFast(), k = o.x + "|" + o.y, sn = defOf(k) ? safeN(k, uf) : 0; if (sn > 12 && isFinite(sn)) { const w = sn * ((ustat(uf) || {}).p || 50) * (idle >= 60 ? 0.25 : 0.5); if (w > want) return Math.max(5, Math.min(360, (w / Math.max(1, rtOf(o))) * 60)); }
    return Math.max(5, Math.min(idle >= 60 ? 60 : 180, (want / Math.max(1, rtOf(o))) * 60));
  }
  // Asker başına dakikada kazanç: sıra buna göre. Bilinmeyen hedef yarı dolu sayılır, denenince gerçeği öğrenilir
  function raidEff(o) {
    { const g = o.kind === "inact" ? crLeft(o) : 0, P = (ustat(inFast()) || {}).p || 50; if (g >= 900) return P * (1.5 + Math.min(1, g / 5000)) / (2 * Math.max(1, travelMin(inFast(), o.d))); } // çok mal görülen köy öne
    const u = inFast(), p = (ustat(u) || {}).p || 50, t = Math.max(1, travelMin(u, o.d)), e = o.kind === "inact" ? rateLoot(o, t) : o.loot != null ? Math.max(o.loot, 20) : null; if (e == null || (o.hit && o.hit.m)) return (p * (o.hit && o.hit.m ? ((o.rich || 0) > now() ? 1.4 : 1) : 0.5)) / (2 * t);
    const n = Math.max(cfg().orMin, Math.ceil(e / p), o.wallN || 0, defOf(o.k) ? safeN(o.k, u) : 0); return Math.min(e, n * p) / (n * 2 * t);
  }
  // 7.45: BEKÇİ. Hesap nerede yanılırsa yanılsın: çok asker az malla dönerse o köye hemen sınır konur, köy dolu dönünce sınır kalkar. Saatte bir genel kontrol Günlük'e yazılır
  function wasteCheck(k, L, r, u, n) {
    if (L.kind !== "inact" || !n) return; const p = (ustat(u) || {}).p || 50, cap = r.cap || n * p, q = r.total / Math.max(1, cap), C = OAS.chk = OAS.chk && OAS.chk.at && now() - (OAS.chk.l || OAS.chk.at) < 90 * MIN ? OAS.chk : { at: now(), k: 0, got: 0, cap: 0, w: 0 }; C.l = now(); /* 7.50.1: yağma uzun durduysa (ateşkes, gece) eski yarım sayım atılır */
    C.k++; C.got += r.total; C.cap += cap;
    if (n >= 10 && q < 0.25) { C.w++; L.bad = (L.bad || 0) + 1; L.capN = Math.max(2, Math.ceil((r.total * 1.3) / p) + 1); L.capT = now() + (L.bad >= 2 ? 12 : 3) * 60 * MIN; if (L.bad === 2) log("info", "🔍 (" + k + ") " + n + " asker yine az malla döndü (" + fmtN(r.total) + "/" + fmtN(cap) + "): buraya 12 saat en çok " + L.capN + " asker"); }
    else if (q >= 0.95) { L.bad = 0; delete L.capN; delete L.capT; }
    if (now() - C.at > 60 * MIN) {
      if (C.k >= 20) { const f = Math.round((100 * C.got) / Math.max(1, C.cap)); log(f < 20 ? "warn" : "ok", "🔍 Yağma kontrolü: " + C.k + " rapor, " + fmtN(C.got) + " kaynak, asker %" + f + " dolu döndü" + (C.w ? ", " + C.w + " fazla askerli sefer yakalanıp azaltıldı" : ", boşa giden büyük sefer yok") + (OAS.chkF ? ", " + OAS.chkF + " zengin köyde asker artırıldı" : "") + (f < 20 ? ". Bu az, Claude'a göster" : "")); if (f < 20) tell("Betty: yağmada terslik olabilir", "Askerler sadece %" + f + " dolu dönüyor. Günlük resmini Claude'a at", "betty-yagma"); }
      OAS.chk = { at: now(), l: now(), k: 0, got: 0, cap: 0, w: 0 }; OAS.chkF = 0;
    }
  }
  // 7.45.7: İKİNCİ BEKÇİ. Köy üst üste dolu dönüyor ama giden asker artmıyorsa içeride mal kalıyor demektir: sayı yükseltilir, köy sırada öne alınır, Günlük'e yazılır
  function fullCheck(k, L, did, full, n) {
    const F = (L.fk = L.fk || {}), q = F[did]; if (!full || !n) { delete F[did]; if (!Object.keys(F).length) delete L.fk; if (!full) delete L.rich; return; }
    if (!q) { F[did] = { c: 1, a: n, b: n }; return; }
    q.c++; if (n >= q.b * 1.2) { q.c = 1; q.a = n; } q.b = Math.max(q.b, n); if (q.c < 3) return; // son 3 seferdir artmadı
    const old = L.nNext[did] || 0, to = Math.min(cfg().orMaxSend, Math.max(old, q.b * 2)); L.nNext[did] = to; L.rich = now() + 12 * 60 * MIN; delete L.capN; delete L.capT;
    if (now() - (q.s || 0) > 3 * 60 * MIN) { q.s = now(); OAS.chkF = (OAS.chkF || 0) + 1; log("info", "📈 (" + k + ") " + (L.name || "") + ": " + q.c + " sefer dolu döndü ama asker artmadı (" + q.a + " → " + n + "). İçeride mal kalıyor: sırada öne alındı, bir dahaki sefere " + to + " asker"); }
  }
  function learnRow(k, L, did, r, u0) {
    const c = cfg(), u = (L.su || {})[did] || u0 || 4, n = (L.sent || {})[did] || 0; for (const q of ["rep", "nNext"]) L[q] = L[q] || {};
    { const v = DB.villages[did] || {}, tw = DB.run.truceW || DB.run.truce, at = ((L.last || {})[did] || 0) + (v.x != null ? travelMin(u, dist(L, v), did) : 0) * MIN; if (tw && at > tw.from && at < tw.to) { L.rep[did] = r.id; return false; } } // ateşkeste boş dönen yağmadan ders çıkarılmaz
    { // 7.45: seferin varış anı Betty'nin KENDİ gönderim kaydından bilinir (saniyesine kadar), rapordaki yazıya ve dile bağlı değildir. Yazı sadece bambaşka (eski) bir raporu ayırmak için
      const v = DB.villages[did] || {}, t0 = (L.last || {})[did], ex = t0 && v.x != null ? t0 + travelMin(u, dist(L, v), did) * MIN : null;
      if (ex && ex < now() + 60000 && (!r.at || Math.abs(r.at - ex) < 10 * MIN)) r.at = Math.min(ex, now());
    }
    L.rep[did] = r.id; bookAdd(k, L, did, r, u, n);
    if (r.ic === 3 && L.kind === "inact" && ((L.lastEv || {})[did] || 4) === 3) { L.allLost = now(); if (OAS.scout && OAS.scout[k]) delete OAS.scout[k]; L.pause = now() + c.scH * 60 * MIN; log("warn", "🕵️ (" + k + ") temizlik saldırısı kaybedildi, " + c.scH + " saat sonra gözcü yeniden bakacak"); OAS.scout = OAS.scout || {}; OAS.scout[k] = { st: "want", next: L.pause }; return true; }
    if (r.lost && ((L.lastEv || {})[did] || 4) === 4) {
      const wait = (h, t) => { L.pause = now() + h * 60 * MIN; log("warn", "🏹 (" + k + ") " + t); return true; };
      if (L.kind !== "inact") return wait(24, "vahada hayvan çıkmış, asker kaybı: 24 saat gidilmeyecek");
      if (r.def > 0) { L.allLost = now(); return scReady() ? wait(c.scH, "köyde " + r.def + " savunma askeri var, asker gitmeden önce gözcü bakacak") : wait(48, "köyde " + r.def + " savunma askeri var, 2 gün gidilmeyecek"); }
      if (r.D > 0) { const old = defOf(k); if (old) old[3] = null; const re = !!old && n >= safeN(k, u); defSet(k, r.D, re); L.wallN = 0; L.lossN = 0; L.loot = r.total; delete L.nNext[did]; log("info", "🧱 (" + k + ") " + (r.def === 0 ? "köyde asker yok, " : "") + "sur/köşk savunması " + r.D + ": " + n + " gidenden " + (r.dead || "birkaç") + " öldü. Kayıpsız gitmek için " + needText(k) + " lazım, bir dahaki sefere o kadar gidecek"); return false; }
      L.lossN = (L.lossN || 0) + 1; L.wallN = Math.max(L.wallN || 0, Math.max(n, firstN(L)) * 2);
      if (r.ic === 3) L.allLost = now();
      if (r.ic === 3 && scReady()) return wait(c.scH, "gidenlerin hepsi öldü: asker gitmeden önce gözcü bakacak");
      if (r.ic === 3) return L.lossN >= 2 ? wait(72, "gidenlerin hepsi yine öldü, 3 gün gidilmeyecek") : wait(c.orLostH, "gidenlerin hepsi öldü. " + c.orLostH + " saat sonra " + L.wallN + " askerle bir kere daha denenecek");
      if (L.wallN > 20) return wait(72, "10'dan çok askerle bile kayıp var, 3 gün gidilmeyecek");
      log("info", "🧱 (" + k + ") " + (r.def === 0 ? "köyde asker yok ama " : "") + n + " askerden ölen oldu (sur ya da çit olabilir): bir dahaki sefere " + L.wallN + " asker"); L.loot = r.total; return false;
    }
    if (L.kind === "inact" && r.ic === 1 && r.cap && defOf(k)) { // 7.48.1: surlu köyden kayıpsız dönüldüyse o sayı artık yeterli sayılır
      const q = defOf(k), m = Math.round(r.cap / Math.max(1, (ustat(u) || {}).p || 50)), b = safe0(k, u);
      if (m >= c.orMin && m < b) { q[3] = Object.assign({}, q[3], { [u]: m }); log("ok", "🧱 (" + k + ") " + m + " " + uName(u) + " kayıpsız döndü: buraya artık " + b + " değil " + m + " yetiyor"); }
    }
    if (L.wallN && n >= L.wallN && L.lossN) { L.lossN = 0; log("ok", "🧱 (" + k + ") " + n + " askerle kayıp yok: buraya artık en az " + L.wallN + " asker gidecek"); }
    { // 7.45.6: asker azken istenenden az gidip yine DOLU dönen sefer sayıyı geri düşürmez: 56 istenip 7 gittiyse sıradaki yine 56 (eskiden 7 → 14 → 28 diye baştan başlıyordu)
      const pq = Math.max(1, (ustat(u) || {}).p || 50), cp = r.cap || n * pq, W0 = L.nNext[did] || 0, full = !!cp && r.total >= cp * 0.95;
      // 7.48 (kullanıcı 26.12): malı gözcüyle görülmüş köyde (6 saat) dolu dönen AYNI sayıyla gider, mal düştüyse sayı da düşer. Gözcü görmemiş köyde 2 katı kuralı aynen sürer
      const sc = L.kind === "inact" && !!L.cr && L.cr.loot > 0 && now() - L.cr.t < 6 * 60 * MIN && (!r.at || r.at > L.cr.t), same = Math.max(1, Math.round(cp / pq)), W = sc && L.cr.left == null ? 0 : W0, x = !sc ? nextN(r, u, n, L.loot) : full ? same : Math.min(same, nextN(r, u, n, 0));
      if (L.cr && L.cr.loot > 0 && (!r.at || r.at > L.cr.t)) L.cr.left = Math.max(0, (L.cr.left != null ? L.cr.left : L.cr.loot) - r.total);
      L.nNext[did] = Math.max(c.orMin, Math.min(c.orMaxSend, full && L.kind === "inact" && cp / pq < W * 0.9 ? Math.max(x, W) : x));
      if (L.kind === "inact" && !(sc && full)) fullCheck(k, L, did, full, Math.round(cp / pq)); }
    L.loot = r.total; delete L.fx; rateAdd(L, r, u, n); wasteCheck(k, L, r, u, n); return false;
  }
  // ================================================================== 7.18: BETTY'NİN DEFTERİ (ileride öğrenmek için kayıt)
  const BKEY = "betty7book:" + HOST;
  let BOOK = (() => { try { return JSON.parse(localStorage.getItem(BKEY)) || null; } catch (e) { return null; } })() || { v: 1, since: Date.now(), h: {}, d: {}, t: {}, u: {}, atk: [] };
  const saveBook = () => { try { localStorage.setItem(BKEY, JSON.stringify(BOOK)); } catch (e) { const ks = Object.keys(BOOK.t).sort((a, b) => (BOOK.t[a].at || 0) - (BOOK.t[b].at || 0)); for (const k of ks.slice(0, Math.ceil(ks.length / 2))) delete BOOK.t[k]; try { localStorage.setItem(BKEY, JSON.stringify(BOOK)); } catch (e2) { /* yer yok */ } } };
  const dkey = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const bday = (t) => { const k = dkey(t); return (BOOK.d[k] = BOOK.d[k] || { n: 0, l: 0, s: 0, x: 0, f: 0, on: 0, ol: 0, os: 0, pn: 0, pl: 0, ps: 0, is: 0, ic: 0 }); };
  // r: rapor, n: giden asker. Varış saatine yazılır, çünkü köyün ne zaman dolu olduğunu varış saati gösterir
  function bookAdd(k, L, did, r, u, n) {
    if (!n) return; const v = DB.villages[did] || {}, d = v.x != null ? dist(L, v) : 0, at = Math.min(now(), ((L.last || {})[did] || now()) + travelMin(u, d, did) * MIN), hr = new Date(at).getHours(), pl = L.kind === "inact", l = r.total || 0, full = r.cap && l >= r.cap * 0.95 ? 1 : 0;
    const cost = r.lost ? Math.min(n, r.dead || (r.ic === 3 ? n : 1)) * (uCost(u) || [0]).reduce((a, x) => a + x, 0) : 0;
    if (pl || d <= orR() + 0.5) { const q = pl ? "p" : "o", R = BOOK.roll = BOOK.roll || { o: [], p: [] }; R[q] = [[l, pl && !defOf(k) ? Math.round(cost / 2) : cost]].concat(R[q] || []).slice(0, 40); /* ilk tanışma kaybı yarım sayılır: o köyün savunması bir kere öğreniliyor */ const sl = R[q].reduce((a, x) => a + x[0], 0), sc = R[q].reduce((a, x) => a + x[1], 0);
      if (!pl && R[q].length >= 12 && sc > sl && sc >= 3000) { R[q] = []; const c0 = orR(), n = ORS.slice().reverse().find((x) => x < c0); mutate((d) => { d.run.orCap = { r: n || Math.min(10, c0), at: now() }; });
        log("warn", "🌳 Vahalarda ölen askerin bedeli (" + fmtN(sc) + ") gelen kaynağı (" + fmtN(sl) + ") geçti: " + (n ? "arama " + c0 + " kareden " + n + " kareye daraltıldı, yakın vahalara devam" : "arama zaten en dar halinde (" + c0 + " kare), yakın vahalara devam")); }
      if (pl && R[q].length >= 20 && sc > sl && sc >= 6000) { R[q] = []; mutate((d) => { d.run[pl ? "stopP" : "stopO"] = now() + (pl ? 3 : 6) * 60 * MIN; }); log("err", "🛑 ZARAR FRENİ: " + (pl ? "oyuncu köylerinde" : "vahalarda") + " ölen askerin bedeli (" + fmtN(sc) + ") gelen kaynağı (" + fmtN(sl) + ") geçti. " + (pl ? "Oyunculara" : "Vahalara") + (pl ? " 3" : " 6") + " saat asker gitmeyecek, sonra yeniden denenecek"); }
      const tb = travelMin(u, d), tk = (pl ? "p" : "o") + (tb < 10 ? "0-10" : tb < 20 ? "10-20" : tb < 30 ? "20-30" : tb < 45 ? "30-45" : "45+"), M = BOOK.tm = BOOK.tm || {}, Z = M[tk] = M[tk] || [0, 0, 0, 0]; Z[0]++; Z[1] += l; Z[2] += r.lost ? 1 : 0; Z[3] += cost;
      if (tk === "o20-30" || tk === "o30-45") { const B = BOOK.rb = BOOK.rb || {}, A = B[tk] = [[l, cost]].concat(B[tk] || []).slice(0, 15), al = A.reduce((a, x) => a + x[0], 0), ac = A.reduce((a, x) => a + x[1], 0); if (A.length >= 6 && ac > al && ac >= 2000) { B[tk] = []; const b = tk.slice(1); mutate((d) => { d.run["stopB" + b] = now() + 24 * 60 * MIN; }); log("warn", "🌳 " + b + " dakika uzaktaki vahalar zarar etti (ölen " + fmtN(ac) + ", gelen " + fmtN(al) + "): 24 saat oralara gidilmeyecek, yakınlara devam"); } } }
    const add = (o) => { o.c = (o.c || 0) + cost; o.n = (o.n || 0) + 1; o.l = (o.l || 0) + l; o.s = (o.s || 0) + n; o.x = (o.x || 0) + (r.lost ? 1 : 0); o.f = (o.f || 0) + full; return o; };
    add(BOOK.h[hr] = BOOK.h[hr] || {}); add(BOOK.u[u] = BOOK.u[u] || {});
    const D = add(bday(at)); if (pl) { D.pn++; D.pl += l; D.ps += n; } else { D.on++; D.ol += l; D.os += n; }
    const T = add(BOOK.t[k] = BOOK.t[k] || { h: {} }); T.at = at; T.p = pl ? 1 : 0; T.d = Math.round(d * 10) / 10; T.nm = L.name || ""; T.pop = L.pop || 0; const H = T.h[hr] = T.h[hr] || [0, 0]; H[0]++; H[1] += l; BK.dirty = 1;
  }
  const BK = { dirty: 0 };
  // Askerin vardığı ama raporu okunmamış hedefler
  function bookWait() {
    const out = []; for (const k in OAS.list) { const o = OAS.list[k]; let did = null, t = 0; for (const q in o.last || {}) if (o.last[q] > t) { t = o.last[q]; did = q; } const v = DB.villages[did]; if (!v || v.x == null || !((o.sent || {})[did])) continue; const ar = t + travelMin((o.su || {})[did] || 4, dist(o, v)) * MIN + 45000; if (now() > ar && now() - ar < 8 * 60 * MIN && (o.readAt || 0) < ar) out.push({ k, did, ar }); }
    return out.sort((a, b) => a.ar - b.ar);
  }
  const bookDue = () => (!DB.run.defScan && cfg().inOn ? 0 : !Object.keys(OAS.list).length ? Infinity : Math.min((DB.run.bookIdle || 0) + 10 * MIN, (DB.run.tileApiBad || 0) > now() ? Infinity : bookWait().length || fxList().length ? DB.run.bookNext || 0 : Infinity));
  // 7.41.1: yanlış "dolu döndü" yüzünden şişen asker sayıları gerçek raporlardan bir kere yeniden hesaplanır
  const fxList = () => Object.keys(OAS.list).filter((k) => OAS.list[k].fx);
  async function fxRun() {
    let n = 0; const c = cfg();
    for (const k of fxList().slice(0, 12)) {
      const L = OAS.list[k], tile = await tileGet(L.x, L.y).catch(() => null); if (!tile) break; const R = tileRows(tile), a = R[0]; delete L.fx; n++;
      for (const did in L.nNext || {}) { if (!(L.nNext[did] >= 8)) continue; const u = (L.su || {})[did] || 4; if (!a) { delete L.nNext[did]; continue; } L.nNext[did] = Math.max(c.orMin, Math.min(c.orMaxSend, nextN(a, u, 0, (R[1] || {}).total))); L.loot = a.total; L.rep = L.rep || {}; L.rep[did] = a.id; }
      await sleep(rnd(200, 400));
    }
    saveOas(); const left = fxList().length; mutate((d) => { d.run.fxN = (d.run.fxN || 0) + n; d.run.bookNext = now() + 3000; });
    if (!left && n) log("ok", "🏹 " + DB.run.fxN + " hedefin asker sayısı gerçek raporlardan yeniden hesaplandı");
  }
  async function bookRun() {
    if (!DB.run.defScan && cfg().inOn) { await defScan(); return; }
    if (!((DB.run.tileApiBad || 0) > now()) && fxList().length) { await fxRun(); return; }
    if (now() - (DB.run.bookIdle || 0) >= 10 * MIN) { // 10 dakikada bir: evde kaç asker yatıyor, saldırı var mı, dünün özeti
      const D = bday(now()); D.ic++; for (const did in DB.villages) if (DB.villages[did].raidOn) D.is += idleOf(did);
      for (const did in DB.run.attacks || {}) { const A = DB.run.attacks[did], m = Math.round((A.arrive || now()) / 60000); if (!BOOK.atk.some((q) => q[1] === did && Math.abs(q[0] - m) < 5)) BOOK.atk = [[m, did]].concat(BOOK.atk).slice(0, 100); }
      const y = dkey(now() - 86400000), Y = BOOK.d[y]; if (Y && Y.n && BOOK.sum !== y) { BOOK.sum = y; log("ok", "☀️ Dünün özeti: " + Y.n + " sefer, " + fmtN(Y.l) + " kaynak · asker başına " + (Y.l / Math.max(1, Y.s)).toFixed(0) + " · " + Y.x + " kayıplı sefer · evde ortalama " + Math.round(Y.is / Math.max(1, Y.ic)) + " asker yattı"); }
      for (const k of Object.keys(BOOK.d).sort().slice(0, -60)) delete BOOK.d[k]; BK.dirty = 1; mutate((d) => { d.run.bookIdle = now(); });
    }
    const W = (DB.run.tileApiBad || 0) > now() ? [] : bookWait().slice(0, 10); let n = 0, sum = 0, full = 0, lost = 0;
    for (const w of W) {
      const L = OAS.list[w.k]; if (!L) continue; const tile = await tileGet(L.x, L.y).catch(() => null); if (!tile) break;
      const rows = tileRows(tile); L.readAt = now(); try { rstAdd(w.k, L.kind || "oasis", rows); } catch (e) { /* rapor */ }
      const r = rows[0]; if (r && r.id !== (L.rep || {})[w.did]) { if (r.lost) r.def = await reportDef(r); learnRow(w.k, L, w.did, r); n++; sum += r.total || 0; if (r.lost) lost++; if (r.cap && r.total >= r.cap * 0.95) full++; }
      await sleep(rnd(250, 550));
    }
    if (n) { saveOas(); const B = DB.run.bookSum || { n: 0, l: 0, f: 0, x: 0, t: now() }; B.n += n; B.l += sum; B.f += full; B.x += lost; if (now() - B.t > 10 * MIN || B.n >= 60) { log("info", "📓 " + B.n + " yağma raporu deftere yazıldı: " + fmtN(B.l) + " kaynak, " + B.f + " dolu dönen, " + B.x + " kayıplı"); mutate((d) => { d.run.bookSum = null; }); } else mutate((d) => { d.run.bookSum = B; }); }
    mutate((d) => { d.run.bookNext = now() + (W.length >= 10 ? 4000 : 60000); }); if (BK.dirty) { saveBook(); BK.dirty = 0; }
  }
  // Defterden çıkarılanlar: tahmin değil, sadece yeterli kayıt varsa konuşur
  function bookLearn() {
    const out = [], per = (o) => (o.s ? o.l / o.s : 0), all = Object.values(BOOK.d).reduce((a, D) => { for (const k in D) a[k] = (a[k] || 0) + D[k]; return a; }, {});
    if ((all.on || 0) >= 20 && (all.pn || 0) >= 20) { const o = all.ol / Math.max(1, all.os), q = all.pl / Math.max(1, all.ps); out.push((o > q ? "Vahalar" : "Oyuncu köyleri") + " daha kazançlı: vahada asker başına " + Math.round(o) + ", oyuncuda " + Math.round(q) + " kaynak."); }
    const H = Object.keys(BOOK.h).filter((h) => BOOK.h[h].n >= 15).sort((a, b) => per(BOOK.h[b]) - per(BOOK.h[a])); if (H.length >= 6) out.push("En iyi varış saatleri: " + H.slice(0, 3).map((h) => h + ":00 (" + Math.round(per(BOOK.h[h])) + ")").join(", ") + ". En zayıfı " + H[H.length - 1] + ":00 (" + Math.round(per(BOOK.h[H[H.length - 1]])) + ").");
    const T = Object.values(BOOK.t), z = T.filter((t) => t.n >= 4 && per(t) < 4).length; if (z) out.push(z + " hedef 4 seferdir neredeyse boş, bırakılabilir.");
    if ((all.n || 0) >= 50 && all.x) out.push("Seferlerin %" + (100 * all.x / all.n).toFixed(1) + " kadarı kayıplı.");
    if (all.ic >= 30) out.push("Evde ortalama " + Math.round(all.is / all.ic) + " yağma askeri yatıyor.");
    return { out, all, per };
  }
  const TILES = {};
  async function raidPeek(o, did, u) {
    const L = OAS.list[o.k], c = cfg(); if (!L) return null;
    let tile = await tileGet(o.x, o.y);
    if (tile && o.kind !== "inact" && !$("#troop_info", tile)) tile = null; // asker bölümü yoksa güvenme, haritaya bak
    if (!tile) {
      if (o.kind !== "inact") {
        let t = TILES[o.k]; if (!t || now() - t.at > 90000) { const at = now(); for (const q of (await mapArea(o.x, o.y)).map(tileInfo)) if (q) TILES[q.x + "|" + q.y] = Object.assign(q, { at }); t = TILES[o.k]; if (t && now() - t.at > 90000) t = null; } if (!t) throw new Error("vaha haritada okunamadı");
        L.animals = t.animals; L.seen = now(); if (!t.free) { L.free = false; return null; }
        if (Object.keys(t.animals).length) { L.pause = now() + 60 * MIN; L.note = "hayvan var: " + beastText(t.animals); return null; }
      }
      return sendN(L, did);
    }
    if (o.kind === "inact" && !o.gold && cfg().inNoAlly) { L.vet = now(); L.no = tileAlly(tile); if (L.no) return null; }
    if (o.kind !== "inact" && ($("#village_info", tile) || $('a[href*="/profile"], a[href*="spieler.php"]', tile))) { L.free = false; return null; }
    const animals = tileBeasts(tile);
    L.animals = animals; L.seen = now();
    if (o.kind !== "inact" && Object.keys(animals).length) { L.pause = now() + 60 * MIN; L.note = "hayvan var: " + beastText(animals); return null; }
    const rows = tileRows(tile);
    try { rstAdd(o.x + "|" + o.y, o.kind || "oasis", rows); } catch (e) { /* rapor */ }
    for (const k of ["rep", "nNext", "sent", "lastEv"]) L[k] = L[k] || {};
    const last = rows[0];
    if (last && last.lost && last.id !== L.rep[did]) last.def = await reportDef(last);
    if (last && last.id !== L.rep[did] && learnRow(o.x + "|" + o.y, L, did, last, u)) return null;
    return sendN(L, did);
  }
  // 7.29.1: köyde hiç asker kalmayınca oyun asker formunu göstermez. Bu hata değil, "0 asker" demek.
  function sendFormOf(doc, did) {
    const f = $("#troopSendForm", doc) || ($('input[name="troop[t1]"]', doc) || { closest: () => null }).closest("form"); if (f) return f;
    const b = $("#build", doc), rally = !!b && / gid16 /.test(" " + (b.getAttribute("class") || "") + " ");
    if (rally) return null;
    throw new Error("asker formu yok, sayfa: " + clean((b || doc.body || {}).textContent || "").replace(/\s+/g, " ").trim().slice(0, 80));
  }
  // true: iş bitti · false: arka planda olmadı, eski usul (sayfa açarak) denensin
  async function raidBurst(did, v) {
    const c = cfg(), t0 = now(), back = DB.activeDid, only = +(v.raidU || c.orUnit);
    const getForm = async () => {
      const doc = await fetchDoc("/build.php?gid=16&tt=2" + (did !== "tek" ? "&newdid=" + did : "")); const a = readVillageList(doc).active;
      if (a && did !== "tek" && a !== did) throw new Error("köy açılamadı");
      const f = sendFormOf(doc, did); if (!f) return { f: null, home: {} };
      const home = {}; for (let u = 1; u <= 6; u++) { if (!raidOk(u, only)) continue; const h = homeOf($('input[name="troop[t' + u + ']"]', f)); if (h > 0) home[u] = h; }
      { const g = (OAS.gather || {})[did]; if (g && g.k && now() < g.until + MIN && glMode()) delete home[g.u]; } // liste için toplanan asker
      return { f, home };
    };
    const isNet = (m) => /network|fetch|abort|timeout|load failed|cevap yok/i.test(String(m)); let netN = 0;
    let F, sent = 0, plN = 0, men = 0, bad = 0, err = ""; const used = {}, by = {};
    try { try { F = await getForm(); } catch (e) { if (!isNet(e.message + " " + e.name)) throw e; await sleep(2500); F = await getForm(); } } catch (e) { if (isNet(e.message + " " + e.name)) { vset(did, (o) => { o.raidNext = now() + 20000; o.raidNote = "İnternet zayıf, 20 sn sonra tekrar"; }); return true; } const k = (DB.villages[did].burstBad || 0) + 1; vset(did, (o) => { o.burstBad = k % 4; o.raidNext = now() + 2 * MIN; }); if (k < 4) return true; // sadece bu köy bekler, öbürleri yağmaya devam eder
      mutate((d) => { d.run.bgRaidBad = now() + 10 * MIN; }); log("warn", "🏹 " + (v.name || did) + ": toplu yağma 4 kere açılamadı (" + e.message + "), eski usul devam"); return false; }
    if (v.burstBad) vset(did, (o) => { delete o.burstBad; });
    const H = F.home, left = () => Object.keys(H).reduce((a, u) => a + (H[u] >= c.orMin ? H[u] : 0), 0);
    let every = c.orEvery; const list = () => raidTargets(v, every).filter((o) => !used[o.k] && !(o.kind !== "inact" && Object.keys(o.animals || {}).length && now() - (o.seen || 0) < 60 * MIN));
    // hedefe hangi birlik: yakına piyade, uzağa atlı; atlı kalmadıysa boştaki piyade biraz daha uzağa
    const unitFor = (d, any, o) => { const u = unitFor1(d, any, o); if (!truceHit(now())) return u; return +(Object.keys(H).map(Number).filter((x) => H[x] >= c.orMin && (d <= c.infR || !ustat(x).inf) && truceU(x, d, did)).sort((a, b) => travelMin(a, d, did) - travelMin(b, d, did))[0] || 0); };
    const unitFor1 = (d, any, o) => { const u = unitFor0(d, any); if (!o || oFast(u, o)) return u; let cav = 0; for (const k in H) if (H[k] >= c.orMin && !ustat(+k).inf && (!cav || H[k] > H[cav])) cav = +k; return cav && oFast(cav, o) ? cav : 0; };
    const unitFor0 = (d, any) => {
      let inf = 0, cav = 0; for (const k in H) { const u = +k; if (H[u] < c.orMin) continue; if (only) return u; if (ustat(u).inf) { if (!inf || H[u] > H[inf]) inf = u; } else if (!cav || H[u] > H[cav]) cav = u; }
      if (d <= c.infR) return inf || cav; // yakın: önce kılıçlı, kılıçlı yoksa hemen atlı
      return cav;
    };
    if ((DB.run.tileApiBad || 0) > now()) await lossScan();
    let stopped = false; const h0 = left(); let gone = true;
    try {
      while (now() - t0 < 60000 && bad < 2) {
        if (!cfg().running || atkHold() || (EV() && !EV().done && EV().first - now() < 5 * MIN)) { stopped = true; break; }
        const T = list(); let o = null, u = 0;
        for (const any of [false, true]) { for (const x of T) { u = unitFor(x.d, any, x); if (u) { o = x; break; } } if (o) break; }
        if (!o) { if (left() >= 20 && every > 7) { every = 7; continue; } break; } // asker yatıyorsa aynı vahaya 7 dk sonra da gidilir
        used[o.k] = 1; lastSay = "🏹 Toplu yağma: " + sent + " sefer çıktı, köyde " + left() + " asker var"; renderBubble();
        let need = null; try { need = await raidPeek(o, did, u); } catch (e) { err = e.message; if (isNet(e.message + " " + e.name) && netN++ < 6) { delete used[o.k]; await sleep(2000); continue; } bad++; continue; }
        if (need == null) { await sleep(rnd(250, 600)); continue; }
        // 7.13.2: vaha başına az asker: ilk sefer 3 (ayardaki sayı), sonra rapora göre; dolu dönerse artar, boş dönerse azalır
        if (o.kind === "inact" && defOf(o.k)) { const w = safeN(o.k, u); if (H[u] < w || w > c.orMaxSend) continue; need = Math.max(need, w); }
        need = Math.max(need, truceMin(o, u));
        const n = Math.min(H[u], c.orMaxSend, need);
        const P = await atkPrepare({ x: o.x, y: o.y, waves: [{ tr: { [u]: n }, ev: 4 }] }, F.f).catch((e) => ({ error: e.message }));
        const L = OAS.list[o.k];
        if (P.error && /no village|kein dorf|köy yok|bulunmuyor/i.test(P.error)) { delete OAS.list[o.k]; saveOas(); continue; }
        if (P.error && o.kind === "inact" && /oyun:/.test(P.error)) { if (L) { L.pause = truce() ? truce().to + MIN : now() + 12 * 60 * MIN; L.note = P.error; saveOas(); } continue; } // başlangıç koruması vb.: o köy 12 saat bekler, yağma sürer
        if (P.error && isNet(P.error) && netN++ < 6) { delete used[o.k]; await sleep(2000); continue; }
        if (P.error) { bad++; if (L) { L.pause = now() + 15 * MIN; L.note = P.error; } err = P.error; try { F = await getForm(); for (const q in H) delete H[q]; Object.assign(H, F.home); } catch (e) { break; } continue; }
        await sleep(rnd(250, 600));
        const R = await postDoc(P.waves[0].action, P.waves[0].body).catch(() => null); actMark();
        if (!R || !R.ok || $('#troopSendForm, #build input[name^="troop[t"]', R.doc)) { bad++; err = R ? gameErr(R.doc).slice(0, 100) || "oyun kabul etmedi" : "cevap yok"; if (L) { L.last = L.last || {}; L.last[did] = now(); } try { F = await getForm(); for (const q in H) delete H[q]; Object.assign(H, F.home); } catch (e) { break; } continue; }
        bad = 0; sent++; if (o.kind === "inact") plN++; men += n; by[u] = (by[u] || 0) + n; H[u] -= n;
        if (L) { L.last = L.last || {}; L.last[did] = now(); L.raids = (L.raids || 0) + 1; L.sent = L.sent || {}; L.sent[did] = n; L.su = L.su || {}; L.su[did] = u; L.lastEv = L.lastEv || {}; L.lastEv[did] = 4; arrAdd(L, did, u); }
        saveOas();
        mutate((d) => { d.run.raidLog = [{ t: now(), did, x: o.x, y: o.y, n, u, a: "boş" }].concat(d.run.raidLog || []).slice(0, 200); });
        await sleep(rnd(250, 700));
      }
      // gerçekten gitti mi? evdeki asker azalmış olmalı
      if (sent && !stopped) { try { const G = await getForm(); const h1 = Object.values(G.home).reduce((a, x) => a + x, 0); gone = h1 < h0; if (gone) { for (const q in H) delete H[q]; Object.assign(H, G.home); } } catch (e) { /* sonraki turda görülür */ } }
    } finally {
      saveOas();
      if (back && back !== did && back !== "tek") { try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ } }
    }
    const rest = left(), T = list(), can = T.some((x) => unitFor(x.d, true, x)), name = v.name || did;
    if (!gone) { mutate((d) => { d.run.bgRaidBad = now() + 60 * MIN; }); log("warn", "🏹 Toplu yağma gitmemiş görünüyor (köydeki asker azalmadı), eski usul devam"); return false; }
    if (bad >= 2 && !sent && isNet(err)) { vset(did, (o) => { o.raidNext = now() + 30000; o.raidNote = "İnternet zayıf, 30 sn sonra tekrar"; }); return true; }
    if (bad >= 2 && !sent) { mutate((d) => { d.run.bgRaidBad = now() + 10 * MIN; }); log("warn", "🏹 Toplu yağma olmadı" + (err ? " (" + err + ")" : "") + ", 10 dakika tek tek gönderilecek"); return false; }
    if (sent) log("ok", "🏹 " + name + ": " + sent + " sefer çıktı" + (plN ? " (" + (sent - plN) + " vaha, " + plN + " oyuncu köyü)" : "") + ", " + men + " asker (" + Object.keys(by).map((u) => by[u] + " " + uName(+u)).join(", ") + ")" + (rest ? " · köyde " + rest + " asker kaldı" : " · köyde yağma askeri kalmadı"));
    let wait = rnd(1000, 2500), note = "Yağma sürüyor";
    if (stopped) wait = MIN;
    else if (rest < c.orMin) { wait = rnd(90, 150) * 1000; note = "Bütün askerler yağmada, dönenler tekrar çıkacak"; }
    else if (!can) {
      wait = (rest >= 20 ? rnd(40, 70) : rnd(90, 150)) * 1000; note = "Köyde " + rest + " asker var, uygun boş vaha kalmadı";
      if (rest >= 20 && orBase() < 30 && !DB.run.orCap) { mutate((d) => { d.run.orWide = 30 - (cfg().orRadius || 15); }); OAS.at = 0; saveOas(); log("info", "🏹 " + name + ": " + rest + " asker boşta, arama 30 kareye genişletildi"); }
      if (rest >= 20 && OAS.at && !OAS.job && now() - (DB.run.orWhyAt || 0) > 15 * MIN) {
        const A = Object.values(OAS.list).filter((o) => o.kind !== "inact" && dist(o, v) <= orR()), own = A.filter((o) => !o.free).length, an = A.filter((o) => o.free && Object.keys(o.animals || {}).length).length, ps = A.filter((o) => o.free && !Object.keys(o.animals || {}).length && (o.pause || 0) > now()).length, rc = A.filter((o) => o.free && !Object.keys(o.animals || {}).length && !((o.pause || 0) > now()) && now() - ((o.last || {})[did] || 0) < every * MIN).length;
        mutate((d) => { d.run.orWhyAt = now(); });
        log("info", "🏹 " + name + ": " + rest + " asker niye köyde? " + orR() + " karede " + A.length + " vaha var: " + an + " hayvanlı, " + own + " sahipli, " + rc + " yeni yağmalandı, " + ps + " bekletiliyor, " + Math.max(0, A.length - an - own - rc - ps) + " boş ama kılıçlıya uzak (" + c.infR + " kareden öte) · oyuncu köyü " + Object.values(OAS.list).filter((o) => o.kind === "inact").length + " · köydekiler: " + Object.keys(H).map((u) => H[u] + " " + uName(+u)).join(", "));
      }
    }
    vset(did, (o) => { o.raidHome = { n: rest, at: now() }; o.raidNext = now() + wait; o.raidNote = note + (sent ? " · son tur " + sent + " sefer" : ""); o.raidCount = (o.raidCount || 0) + sent; });
    return true;
  }
  // 7.16: GOLD CLUB TURU: her turda tara → Betty'nin eski listelerini sil → boş vahalar ve oyuncu köylerinden yeni liste yap → başlat.
  // Oyuncunun kendi listelerine dokunulmaz: sadece adı "Betty vaha ..." / "Betty oyuncu ..." olanlar silinir.
  const GLRE = /^Betty (vaha|oyuncu) /;
  const glMode = () => cfg().glOn && !cfg().orHunt && !((DB.run.glBad || 0) > now());
  const ctext = (e) => clean((e && e.textContent) || "").replace(/\s+/g, " ").trim();
  const glNames = () => $$("#build *, #content *").filter((e) => !e.firstElementChild && !/^(OPTION|INPUT|SCRIPT|STYLE)$/i.test(e.tagName) && !(panel && panel.contains(e)) && GLRE.test(ctext(e)) && !e.closest("table"));
  const glHead = (e) => { let p = e.parentElement; while (p && !$("button", p)) p = p.parentElement; return p && $$("button", p).length <= 2 ? p : null; };
  const glWrap = (e) => { const h = glHead(e); if (!h) return null; return h.closest(".farmListWrapper") || ($("table", h) ? h : h.parentElement); };
  const glCount = (e) => { const m = ctext(glHead(e)).replace(/\(\d+\)/g, "").match(/(\d+)\s*\/\s*(\d+)/); return m ? { on: +m[1], all: +m[2] } : { on: 0, all: 0 }; };
  const tapEl = (e) => { for (const t of ["mousedown", "mouseup", "click"]) e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })); };
  const until = async (fn, ms) => { const t = now(); for (;;) { let r = null; try { r = fn(); } catch (e) { /* yok */ } if (r) return r; if (now() - t > ms) return null; await sleep(250); } };
  // Listedeki "son yağma"dan öğren: dolu döndüyse 2 katı, değilse gelen ganimete yetecek kadar; kayıp varsa beklet
  // 7.41.1: "1300" ganimet ile yanındaki "Σ 0" yapışık okunup 13000 sanılıyordu (hep "dolu döndü" → hep 2 katı). Her kutu ayrı okunur
  const lootNums = (cell, link) => $$("*", cell).filter((x) => !x.firstElementChild && !link.contains(x)).map((x) => clean(x.textContent || "").trim()).filter((t) => /^\d[\d.,\s]*$/.test(t)).map(num);
  const lootCap = (cell) => { for (const x of [cell].concat($$("*", cell))) for (const a of Array.from(x.attributes || [])) if (/maximumCapacity/.test(a.value)) { const d = new DOMParser().parseFromString(a.value, "text/html"), m = clean((($(".maximumCapacity", d) || {}).textContent) || "").match(/(\d[\d.,]*)\s*$/); if (m) return num(m[1]); } return null; };
  function glLearn(e) {
    const w = glWrap(e), c = cfg(), did = ((DB.run.glL || {})[ctext(e)] || {}).did; if (!w || !did) return;
    for (const tr of $$("tr", w)) {
      const a = $('a[href*="x="]', tr), r = $('a[href*="report?id="], a[href*="berichte"]', tr); if (!a || !r) continue;
      const m = (a.getAttribute("href") || "").match(/[?&]x=(-?\d+)&(?:amp;)?y=(-?\d+)/), id = ((r.getAttribute("href") || "").match(/[?&]id=([^&]+)/) || [])[1]; if (!m || !id) continue;
      const L = OAS.list[+m[1] + "|" + +m[2]]; if (!L) continue; for (const k of ["rep", "nNext", "sent", "su"]) L[k] = L[k] || {};
      const rid = id.split("|")[0]; if (String(L.rep[did] || "").split("|")[0] === rid) continue;
      const cell = r.closest("td") || tr, nums = lootNums(cell, r), lost = /attack_(lost|won_withLosses)|iReport[23]\b/.test(cell.innerHTML); if (!nums.length && !lost) continue;
      if (lost) continue; // kayıplı olanın ayrıntısı pencereden okunur
      const row = { id: rid, total: nums[0] || 0, cap: lootCap(cell) || (L.sent[did] || 0) * ((ustat(L.su[did]) || {}).p || 0) || null, lost, at: hmAt(ctext(r)) };
      try { rstAdd(+m[1] + "|" + +m[2], L.kind || "oasis", [row]); } catch (x) { /* rapor */ } learnRow(+m[1] + "|" + +m[2], L, did, row); L.readAt = now();
    }
  }
  async function glDelete(name) {
    const e = glNames().find((x) => ctext(x) === name); if (!e || !GLRE.test(name)) return true;
    const near = e.nextElementSibling || (e.parentElement && $("svg, img, i, a", e.parentElement)); if (!near) throw new Error("liste kalemi bulunamadı");
    tapEl($("svg", near) || near);
    const inp = await until(() => $$("input").find((x) => !panel.contains(x) && clean(x.value).trim() === name), 5000); if (!inp) throw new Error("liste penceresi açılmadı");
    let dlg = inp.parentElement; while (dlg && $$("button", dlg).length < 3) dlg = dlg.parentElement; if (!dlg || dlg === document.body) throw new Error("liste penceresi tanınmadı");
    const bs = $$("button", dlg), trash = bs.filter((x) => !ctext(x) && $("svg, img, i", x)), words = bs.map(ctext).filter(Boolean); if (trash.length !== 1 || !words.length) throw new Error("çöp kutusu düğmesi bulunamadı");
    await sleep(rnd(300, 600)); if (clean(inp.value).trim() !== name) throw new Error("pencerede başka liste var");
    const before = new Set($$("button")); tapEl(trash[0]);
    const ok = await until(() => { const q = $$("button").filter((x) => !before.has(x) && !panel.contains(x) && ctext(x) && words.indexOf(ctext(x)) < 0); return q.length === 1 ? q[0] : null; }, 4000); if (!ok) throw new Error("silme onayı gelmedi");
    await sleep(rnd(300, 600)); tapEl(ok);
    if (!(await until(() => !glNames().some((x) => ctext(x) === name), 7000))) throw new Error("eski liste silinmedi");
    await sleep(rnd(400, 800)); return true;
  }
  async function glHome(did) {
    const f0 = async () => { const doc = await fetchDoc("/build.php?gid=16&tt=2&newdid=" + did), a = readVillageList(doc).active; if (a && a !== did) throw new Error("köy açılamadı"); const f = sendFormOf(doc, did); if (!f) return {}; const H = {}, only = +((DB.villages[did] || {}).raidU || cfg().orUnit); for (let u = 1; u <= 6; u++) { if (!raidOk(u, only)) continue; const h = homeOf($('input[name="troop[t' + u + ']"]', f)); if (h > 0) H[u] = h; } return H; };
    try { return await f0(); } catch (e) { await sleep(2500); return f0(); }
  }
  // Hedefleri eldeki askere göre paylaştır: 10 kareye kadar kılıçlı, ötesine atlı; atlı artarsa yakına da
  function glPlan(did, H0, taken, live) {
    const c = cfg(), H = Object.assign({}, H0), v = Object.assign({ did }, DB.villages[did]), only = +(v.raidU || c.orUnit), out = [];
    const ban = DB.run.glBan || {}, T = raidTargets(v, raidEvery(did)).filter((o) => !(ban[o.x + "|" + o.y] > now()) && (o.kind === "inact" || (!hasBeast(o) && (!live || live[o.k]))));
    // 7.47: çok mallı köye az az değil, istenen sayı toplanınca gidilir (en çok 12 dk dönenler bekletilir, bir köy için)
    const G = OAS.gather = OAS.gather || {}, gu = only || inFast();
    if (raidOk(gu, only) && !ustat(gu).inf) {
      const top = Math.max(12, Math.floor(unitCount(v, gu) * 0.3)); let hold = 0;
      const rich = T.filter((o) => o.kind === "inact" && !(taken && taken[o.k]) && truceU(gu, o.d, did) && (crLeft(o) >= 900 || (o.hit && o.hit.m && ((o.nNext || {})[did] || 0) >= 12 && !(o.cr && o.cr.left != null && o.cr.left < 900 && now() - o.cr.t < 6 * 60 * MIN))));
      const cur = G[did]; if (cur && cur.k && !rich.some((o) => o.k === cur.k)) delete G[did]; if (cur && cur.k) rich.sort((a, b) => (b.k === cur.k) - (a.k === cur.k));
      for (const o of rich) {
        const sf = safeN(o.k, gu), n = Math.min(c.orMaxSend, Math.max(sf, Math.min(top, sendN(o, did)))), g = G[did]; if (n < 12 || sf > top) continue;
        let go = 0; if ((H[gu] || 0) >= n) go = n; else if (g && g.k === o.k && now() > g.until) { if (H[gu] >= Math.max(sf, 12, n * 0.4)) go = H[gu]; else { G[did] = { off: now() + 10 * MIN }; break; } }
        else if (!g || (!g.k && now() > g.off)) { G[did] = { k: o.k, u: gu, n, until: now() + 12 * MIN }; log("info", "🧺 (" + o.k + ") " + (o.name || "") + ": mal çok, " + n + " " + uName(gu) + " toplanıyor (şu an " + (H[gu] || 0) + "), tamamlanınca gidecek"); hold = 1; break; }
        else { hold = g.k ? 1 : 0; break; }
        if (go) { H[gu] -= go; if (taken) taken[o.k] = 1; if (g && g.k === o.k) delete G[did]; const units = {}; for (let i = 1; i <= 10; i++) units["t" + i] = i === gu ? go : 0; out.push({ k: o.k, x: o.x, y: o.y, u: gu, n: go, units, pl: true }); }
      }
      if (hold) H[gu] = 0; saveOas();
    }
    const best = (inf) => { let b = 0; for (const u in H) if (H[u] >= c.orMin && !!ustat(+u).inf === inf && (!b || H[u] > H[b])) b = +u; return b; };
    const done = {}; for (const q of out) done[q.k] = 1;
    const hard = T.filter((o) => o.kind === "inact" && defOf(o.k)); // savunması bilinen köyler en sona: kalabalık gidilir
    for (const o of T) {
      if (done[o.k] || out.length >= 400 || (taken && taken[o.k]) || hard.includes(o)) continue;
      let u = only ? (H[only] >= c.orMin ? only : 0) : o.d <= c.infR ? (oFast(best(true), o) && best(true)) || best(false) : best(false); if (truceHit(now())) u = +(Object.keys(H).map(Number).filter((x) => !(only && x !== only) && H[x] >= c.orMin && (o.d <= c.infR || !ustat(x).inf) && truceU(x, o.d, did)).sort((a, b) => travelMin(a, o.d, did) - travelMin(b, o.d, did))[0] || 0); if (!u || !oFast(u, o)) continue; // yakın: kılıçlı, yoksa hemen atlı
      const n = Math.min(H[u], c.orMaxSend, Math.max(truceMin(o, u), sendN(o, did))); H[u] -= n; done[o.k] = 1; if (taken) taken[o.k] = 1;
      const units = {}; for (let i = 1; i <= 10; i++) units["t" + i] = i === u ? n : 0;
      out.push({ k: o.k, x: o.x, y: o.y, u, n, units, pl: o.kind === "inact", nw: o.kind === "inact" && !(o.nNext || {})[did] });
    }
    // 7.43: kılıçlı boşta kalıyorsa 30 kareye kadar oyuncu köyüne o da gider (yavaş ama evde yatmasından iyi)
    if (!only && !truceHit(now())) for (const o of T.slice().sort((a, b) => a.d - b.d)) {
      const u = best(true); if (!u) break; if (done[o.k] || out.length >= 400 || o.kind !== "inact" || o.d > 30 || (taken && taken[o.k]) || hard.includes(o)) continue;
      const n = Math.min(H[u], c.orMaxSend, Math.max(2, Math.ceil(sendN(o, did) * ((ustat(best(false) || 4) || {}).p || 75) / ((ustat(u) || {}).p || 45)))); H[u] -= n; done[o.k] = 1; if (taken) taken[o.k] = 1;
      const units = {}; for (let i = 1; i <= 10; i++) units["t" + i] = i === u ? n : 0; out.push({ k: o.k, x: o.x, y: o.y, u, n, units, pl: true });
    }
    // Evde boş asker kalıyorsa yeni oyuncu köyüne ilk seferde daha kalabalık gidilir: az asker surda ölüyor, çok asker ölmüyor
    for (const q of out) { if (!q.nw) continue; const w = ustat(q.u).inf ? 20 : 10, add = Math.min(w - q.n, H[q.u] - 30); if (add > 0) { H[q.u] -= add; q.n += add; q.units["t" + q.u] = q.n; } }
    const want = (o) => Math.min(...Object.keys(H).filter((u) => !(only && +u !== only) && (o.d <= c.infR || !ustat(+u).inf)).map((u) => safeN(o.k, +u)));
    for (const o of hard.sort((a, b) => want(a) - want(b))) {
      if (done[o.k] || (taken && taken[o.k]) || out.length >= 400) continue;
      const u = Object.keys(H).map(Number).filter((x) => !(only && x !== only) && (o.d <= c.infR || !ustat(x).inf) && H[x] >= Math.max(safeN(o.k, x), sendN(o, did)) && truceU(x, o.d, did)).sort((a, b) => safeN(o.k, a) - safeN(o.k, b))[0]; if (!u) continue;
      const n = Math.max(safeN(o.k, u), sendN(o, did)); if (n > c.orMaxSend) continue; H[u] -= n; done[o.k] = 1; if (taken) taken[o.k] = 1;
      const units = {}; for (let i = 1; i <= 10; i++) units["t" + i] = i === u ? n : 0; out.push({ k: o.k, x: o.x, y: o.y, u, n, units, pl: true });
    }
    return { out, left: Object.values(H).reduce((a, x) => a + x, 0), all: T.length };
  }
  const glBadSet = (why, ms) => { mutate((d) => { d.run.glBad = now() + ms; if ((d.run.job || {}).man) d.run.man = null; d.run.job = null; for (const id in d.villages) d.villages[id].raidNext = 0; }); log("warn", "📜 Gold listesi olmadı (" + why + "). " + dur(ms) + " boyunca tek tek toplu yağmayla devam"); };
  async function glRun() {
    let j = job(); if (!j || j.type !== "glist") return;
    mutate((d) => { d.run.job.c = (d.run.job.c || 0) + 1; d.run.job.t = now(); });
    if ((j.c || 0) > 12) { glBadSet("iş uzadı, adım: " + j.step, 60 * MIN); return; }
    if (pageKind() !== "build" || new URL(location.href).searchParams.get("tt") !== "99") { await sleep(rnd(500, 1000)); const rp = hasRP(DB.activeDid) ? DB.activeDid : Object.keys(DB.villages).find(hasRP); nav("/build.php?gid=16&tt=99" + (/^\d+$/.test(String(rp)) ? "&newdid=" + rp : "")); return; }
    try {
      if (!(await until(() => $$("#build button, #content button").some((x) => ctext(x) && !panel.contains(x)), 9000))) throw new Error("liste sayfası yüklenmedi");
      await sleep(rnd(700, 1200));
      if (j.step === "del") {
        { const mineL = DB.run.glMine || Object.keys(DB.run.glL || {}), nm = new Date().getHours() * 60 + new Date().getMinutes(), yab = glNames().map(ctext).filter((x) => { if (mineL.includes(x)) return false; const m = x.match(/ (\d\d)(\d\d)/); if (!m) return false; const a = (nm - (+m[1] * 60 + +m[2]) + 1440) % 1440; return a <= 15; });
          if (yab.length) { const say = now() - (DB.run.twoAt || 0) > 20 * MIN; mutate((d) => { d.run.twoAt = now(); }); if (say) log("err", "⚠️ Bu hesapta başka bir cihazda da Betty çalışıyor (onun listesi: " + yab[0] + "). İkisi birbirinin işini bozar: birini durdur"); } }
        const t0 = now(); for (const e of glNames()) try { glLearn(e); } catch (x) { /* yok */ } saveOas();
        for (;;) { const e = glNames()[0] || (await until(() => glNames()[0], 2000)); if (!e) break; if (now() - t0 > 45000) return; lastSay = "📜 Eski liste siliniyor"; renderBubble(); await glDelete(ctext(e)); }
        mutate((d) => { d.run.job.step = "make"; d.run.job.c = 0; d.run.glL = {}; }); j = job();
      }
      if (j.step === "make") {
        const back = DB.activeDid, dids = Object.keys(DB.villages).filter(raidReady).sort((a, b) => idleOf(b) - idleOf(a)), L = {}, note = {}, taken = {};
        for (const did of dids) {
          const v = DB.villages[did], H = await glHome(did), h0 = Object.values(H).reduce((a, x) => a + x, 0); await sleep(rnd(300, 700));
          vset(did, (o) => { o.raidHome = { n: h0, at: now() }; });
          const P = h0 >= cfg().orMin ? glPlan(did, H, taken, await oasLive(did)) : { out: [], left: h0, all: 0 }; note[did] = { h0, left: P.left, all: P.all }; if (!j.man) inWiden(did, P.left, P.all);
          for (const [pl, tag] of [[false, "vaha"], [true, "oyuncu"]]) {
            const T = P.out.filter((o) => o.pl === pl);
            for (let q = 0, no = 1; q < T.length; q += 100, no++) {
              const C = T.slice(q, q + 100), hm = new Date().toTimeString().slice(0, 5).replace(":", ""), name = ("Betty " + tag + " " + hm + (no > 1 ? "-" + no : "") + " " + (v.name || did)).slice(0, 30).trim(); // saat adın içinde: eski liste kalmış olsa da isim çakışmaz
              lastSay = "📜 Yeni liste: " + name + " (" + C.length + " hedef)"; renderBubble(); mutate((d) => { if (d.run.job) d.run.job.t = now(); });
              let nm = name; mutate((d) => { d.run.glMine = (d.run.glMine || []).concat([nm]).slice(-40); }); /* liste oluşurken sayfa kapanırsa kendi listesini yabancı sanmasın */ const r = await makeFarmList(did, nm, C[0].u, C[0].n, C).catch((e) => { if (!/unique|already exists/i.test(e.message)) throw e; nm = name.slice(0, 27) + " b" + rnd(1, 9).toString().slice(0, 1); mutate((d) => { d.run.glMine = (d.run.glMine || []).concat([nm]).slice(-40); }); return makeFarmList(did, nm, C[0].u, C[0].n, C); }); if (!r.added) { log("warn", "📜 " + name + ": oyun hiçbir hedefi kabul etmedi" + (r.err ? " (" + r.err + ")" : "")); if (!pl) throw new Error("vahalar listeye eklenemedi: " + r.err); continue; }
              if (!truce() && r.failed && r.failed <= 15 && r.added > r.failed) mutate((d) => { const B = d.run.glBan = d.run.glBan || {}; for (const k in B) if (B[k] < now()) delete B[k]; for (const k of r.bad) B[k] = now() + 24 * 60 * MIN; }); // bir daha denenmez, Günlük'e yazılmaz
              else if (r.failed) log("info", "📜 " + name + ": " + r.failed + " hedefi oyun kabul etmedi (" + r.err + ")");
              L[nm] = { did, T: C.map((o) => [o.k, o.u, o.n]), pl, bad: r.bad || [] };
            }
          }
        }
        if (back) try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ }
        if (!Object.keys(L).length) { if (j.man) log("warn", "✋ Seçtiklerinden şu an gidilebilen çıkmadı: " + (truceHit(now()) ? "ateşkes var" : "vahada hayvan çıkmış, köy fazla uzak ya da asker yetmiyor olabilir")); mutate((d) => { d.run.job = null; if (j.man) d.run.man = null; d.run.glNext = now() + rnd(2, 3) * MIN; }); vsetAll((o) => { o.raidNext = now() + 2 * MIN; }); lastSay = "📜 Yollanacak asker ya da hedef yok"; goHome(); return; }
        mutate((d) => { d.run.glL = L; d.run.glMine = Object.keys(L); d.run.glNote = note; d.run.job.step = "start"; d.run.job.c = 0; }); await sleep(rnd(500, 900)); { const rp = hasRP(DB.activeDid) ? DB.activeDid : Object.keys(DB.villages).find(hasRP); nav("/build.php?gid=16&tt=99&r=" + (now() % 1e6) + (/^\d+$/.test(String(rp)) ? "&newdid=" + rp : "")); } return;
      }
      if (j.step === "start") {
        const L = DB.run.glL || {}, note = DB.run.glNote || {}, went = {}; let any = 0;
        const press = (n) => ((DB.run.job || {}).pressed || {})[n]; // sayfa yenilense de aynı liste iki kez başlatılmaz
        for (const name in L) {
          if (press(name)) { const q = await until(() => glNames().find((x) => ctext(x) === name), 6000), on = q ? glCount(q).on : 0, w = went[L[name].did] = went[L[name].did] || { v: 0, p: 0 }; any += on; if (L[name].pl) w.p += on; else w.v += on; continue; }
          const e = await until(() => glNames().find((x) => ctext(x) === name), 6000); if (!e) { log("warn", "📜 " + name + " sayfada görünmüyor"); continue; }
          const bt = await until(() => { const b = $$("button", glHead(e)).find((x) => /\d/.test(ctext(x)) && !x.disabled && !/disabled/.test(x.className)); return b || null; }, 5000); if (!bt) { log("warn", "📜 " + name + ": başlat düğmesi basılamıyor"); continue; }
          const o0 = glCount(e).on; await sleep(rnd(300, 700)); mutate((d) => { if (d.run.job) { d.run.job.pressed = Object.assign(d.run.job.pressed || {}, { [name]: 1 }); d.run.job.c = 0; } }); tapEl(bt); actMark();
          await until(() => { const q = glNames().find((x) => ctext(x) === name); return q && glCount(q).on > o0; }, 9000);
          const q = glNames().find((x) => ctext(x) === name), on = q ? glCount(q).on - o0 : 0; any += on; const w = went[L[name].did] = went[L[name].did] || { v: 0, p: 0, n: 0, un: {} };
          if (L[name].pl) w.p += on; else w.v += on; await sleep(rnd(500, 900));
        }
        const back = DB.activeDid, bads = new Set(); let total = 0;
        for (const did of new Set(Object.values(L).map((x) => x.did))) {
          const H1 = await glHome(did), h1 = Object.values(H1).reduce((a, x) => a + x, 0), h0 = (note[did] || {}).h0 || 0, sent = Math.max(0, h0 - h1), w = went[did] || { v: 0, p: 0 }; total += sent;
          if (sent > 0) {
            for (const name in L) if (L[name].did === did) for (const [k, u, n] of L[name].T) { const o = OAS.list[k]; if (!o || L[name].bad.indexOf(k) >= 0) continue; for (const f of ["last", "sent", "su", "lastEv"]) o[f] = o[f] || {}; o.last[did] = now(); o.sent[did] = n; o.su[did] = u; o.lastEv[did] = 4; o.raids = (o.raids || 0) + 1; arrAdd(o, did, u); }
            const T = [].concat(...Object.keys(L).filter((x) => L[x].did === did).map((x) => L[x].T)).slice(0, 200).map(([k, u, n]) => ({ t: now(), did, x: +k.split("|")[0], y: +k.split("|")[1], n, u, a: "boş" }));
            mutate((d) => { d.run.raidLog = T.concat(d.run.raidLog || []).slice(0, 400); });
            log("ok", "📜🏹 " + (DB.villages[did].name || did) + ": Gold listesiyle " + (w.v + w.p ? w.v + " vaha, " + w.p + " oyuncu köyü" : "liste") + " · " + sent + " asker gitti" + (truceHit(now()) ? " (ateşkes biter bitmez varacaklar)" : "") + " · köyde " + h1 + " kaldı" + (h1 >= 20 ? " (gidilebilecek " + (note[did] || {}).all + " hedef vardı)" : ""));
          }
          vset(did, (o) => { o.raidHome = { n: h1, at: now() }; });
        }
        saveOas(); if (back) try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ }
        if (!total) { glBadSet("başlat'a basıldı ama asker çıkmadı", 60 * MIN); goHome(); return; }
        const nx = now() + Math.round((truceHit(now()) ? Math.min(2, cfg().glEvery) : cfg().glEvery) * MIN * (0.85 + Math.random() * 0.4)); // ateşkes sonunda sıradaki köyler dakikası gelince çıksın
        if (j.man) log("ok", "✋ Seçtiklerine gönderildi. Bundan sonra Betty kendi sırasıyla devam ediyor (ilk tur en erken " + clock(nx) + ")");
        mutate((d) => { d.run.job = null; d.run.glNext = nx; d.run.glNote = null; if (j.man) d.run.man = null; }); vsetAll((o) => { o.raidNext = 0; o.raidNote = "Gold listesi gitti, sonraki tur " + clock(nx); }); await sleep(rnd(400, 800)); goHome();
      }
    } catch (e) {
      const net = /network|fetch|abort|timeout|load failed|cevap yok/i.test(e.message + " " + e.name);
      if (net && (j.net || 0) < 4) { mutate((d) => { if (d.run.job) { d.run.job.net = (d.run.job.net || 0) + 1; if (d.run.job.step === "make") d.run.job.step = "del"; } }); await sleep(3000); location.reload(); return; }
      glBadSet(e.message, (/ 40[13]\b/.test(e.message) ? 6 * 60 : 15) * MIN); goHome();
    }
  }
  addTask({ id: "vet", name: "Birlik kontrolü", navigates: false, enabled: () => cfg().inOn && cfg().inNoAlly, due: vetDue, run: vetRun });
  addTask({ id: "book", name: "Defter (raporları okuma)", navigates: false, enabled: () => true, due: bookDue, run: bookRun });
  addTask({ id: "man", name: "Elle gönderim", navigates: false, enabled: () => true, due: () => { const m = man(); return !m || m.st !== "go" || job() ? Infinity : now() - m.t < 40000 && vetDue() <= now() && vetList().some(([, k]) => (m.on || {})[k]) ? Infinity : 0; }, run: async () => { mutate((d) => { d.run.glBad = 0; }); setJob({ type: "glist", step: "del", man: 1, t: now(), c: 0 }); } });
  addTask({ id: "glist", name: "Gold listesiyle yağma", navigates: true, enabled: () => true, due: () => (job() && job().type === "glist" ? 0 : Infinity), run: glRun });
  async function oraidRun() {
    let j = job();
    if (!j && glMode()) {
      // her tur: önce taze tarama (hayvanlananlar düşer, boşalanlar girer), sonra yeni liste
      if (cfg().orOn && (now() - (OAS.at || 0) > 4 * MIN || OAS.job)) { if (!OAS.job) { OAS.at = 0; saveOas(); } mutate((d) => { d.run.scanReq = now(); }); return; }
      setJob({ type: "glist", step: "del", t: now(), c: 0 }); return;
    }
    if (!j) {
      const did = pickRaidVillage(); if (!did) return;
      const v = Object.assign({ did }, DB.villages[did]);
      const tg = raidTargets(v, raidEvery(did));
      if (!tg.length) { vset(did, (o) => { o.raidNext = now() + 2 * MIN; }); return; }
      if (!cfg().orHunt && !((DB.run.bgRaidBad || 0) > now()) && (await raidBurst(did, v))) return;
      const u = raidUnit(v);
      if (!u) {
        if ((DB.activeDid !== did || pageKind() !== "fields") && now() - (DB.villages[did].troopsAt || 0) > 10 * MIN) { await sleep(rnd(1200, 2500)); nav("/dorf1.php?newdid=" + did); return; }
        vset(did, (o) => { o.raidNext = now() + 3 * MIN; o.raidNote = "Köyde yağmaya uygun asker yok"; }); return;
      }
      // en yakın 4 hedefi taze bilgiyle kontrol et, gönderilebilecek ilkini seç
      let pick = null;
      for (const o of tg.slice(0, 6)) {
        let fresh = o;
        const UF = unitForDist(v, o.d); if (!UF.u || !oFast(UF.u, o) || !truceU(UF.u, o.d, did)) continue; const u = UF.u;
        if (o.kind !== "inact") try { const t = (await mapArea(o.x, o.y)).map(tileInfo).find((x) => x && x.x === o.x && x.y === o.y); if (t) { fresh = Object.assign({}, o, t); OAS.list[o.k] = Object.assign(OAS.list[o.k], t, { seen: now() }); } } catch (e) { /* eski bilgiyle devam */ }
        if (!fresh.free) { OAS.list[o.k].free = false; continue; }
        if (o.kind !== "inact" && Object.keys(fresh.animals || {}).length) { OAS.list[o.k].pause = now() + 60 * MIN; OAS.list[o.k].note = "hayvan var: " + beastText(fresh.animals); continue; } // 7.11.23: sadece tamamen boş vahaya
        const hp = cfg().orHunt && Object.keys(fresh.animals || {}).length ? huntPlan(fresh.animals, u) : null;
        const n = hp ? hp.n : needTroops(fresh.animals, u);
        if (n == null) continue;
        if (n > cfg().orMaxSend) { OAS.list[o.k].pause = now() + 2 * 60 * MIN; OAS.list[o.k].note = "çok güçlü: " + beastText(fresh.animals); continue; }
        pick = { o: fresh, n, ev: hp ? 3 : 4, hp, u, far: UF.far }; break;
        // await sleep yok: döngü en fazla 4 istek
      }
      saveOas();
      if (!pick) { vset(did, (o) => { o.raidNext = now() + rnd(2, 4) * MIN; o.raidNote = unitForDist(v, tg[0].d).u ? "Uygun vaha yok (hepsi yakın zamanda yağmalandı ya da çok güçlü)" : "Askerler dışarıda, dönüş bekleniyor"; }); return; }
      j = { type: "oraid", did, u: pick.u, far: pick.far, x: pick.o.x, y: pick.o.y, k: pick.o.k, n: pick.n, ev: pick.ev, hp: pick.hp, animals: pick.o.animals, step: "tile", t: now(), c: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    if (j.c > 14) {
      // 7.12.1: nerede takıldığını yaz (gerçek oyunda sebebi görmek için)
      const ins = $$("input[name]").map((e) => e.getAttribute("name")).filter((n) => /troop|^x$|^y$|eventType/i.test(n)).slice(0, 8).join(",");
      const fm = $$("form").map((f) => (f.id || "") + ":" + (f.getAttribute("name") || "") + ":" + String(f.getAttribute("action") || "").slice(0, 40)).slice(0, 4).join(" | ");
      vset(j.did, (o) => { o.raidNext = now() + 2 * MIN; }); if (OAS.list[j.k]) { OAS.list[j.k].pause = now() + 30 * MIN; saveOas(); }
      setJob(null); log("warn", "Yağma işi uzadı, bırakıldı · adım: " + j.step + " · köy " + ((DB.villages[j.did] || {}).name || j.did) + " · açık köy " + ((DB.villages[DB.activeDid] || {}).name || DB.activeDid) + " · sayfa " + location.pathname + location.search.slice(0, 40) + " · formlar: " + (fm || "yok") + " · kutular: " + (ins || "yok") + " · tileDetails: " + (!!$("#tileDetails")) + " · onay: " + (!!$("#confirmSendTroops, button.rallyPointConfirm"))); return;
    }
    const v = DB.villages[j.did] || {};
    const fail = (why, wait) => { vset(j.did, (o) => { o.raidNext = now() + (wait || 10 * MIN); o.raidNote = why; }); setJob(null); };
    if (j.step === "verify") {
      if ($("#confirmSendTroops, button.rallyPointConfirm") && now() - j.t < 9000) return;
      if ($("#troopSendForm") || $('#build input[name^="troop[t"]')) {
        const err = clean(($("#build .error, #build .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100);
        fail("Gönderilemedi" + (err ? ": " + err : ""), 10 * MIN); log("warn", "🏹 (" + j.x + "|" + j.y + ") gönderilemedi" + (err ? ": " + err : "")); return;
      }
      const o = OAS.list[j.k]; if (o) { o.last = o.last || {}; o.last[j.did] = now(); o.raids = (o.raids || 0) + 1; o.sent = o.sent || {}; o.sent[j.did] = j.n; o.lastEv = o.lastEv || {}; o.lastEv[j.did] = j.ev || 4; saveOas(); }
      vset(j.did, (x) => { x.raidNext = now() + rnd(1000, 2500); x.raidNote = "Son: " + j.n + " " + uName(j.u) + " → (" + j.x + "|" + j.y + ")"; x.raidCount = (x.raidCount || 0) + 1; });
      mutate((d) => { d.run.raidLog = [{ t: now(), did: j.did, x: j.x, y: j.y, n: j.n, u: j.u, a: beastText(j.animals) }].concat(d.run.raidLog || []).slice(0, 200); });
      setJob(null); log("ok", (j.pull ? "🧲 Çekme: " : j.ev === 3 ? "🗡️ Av: " : "🏹 ") + (v.name || j.did) + ": " + j.n + " " + uName(j.u) + (j.hero ? " + kahraman" : "") + (j.pull ? " → kendi köyün (" : (OAS.list[j.k] || {}).kind === "inact" ? " → inaktif (" : " → vaha (") + j.x + "|" + j.y + ") · " + beastText(j.animals) + (j.hp ? " · heybeye ~" + fmtN(j.hp.bounty) + " kaynak, tahmini kayıp ~" + j.hp.lost : "")); if (j.hp) mutate((d) => { d.run.huntSum = (d.run.huntSum || 0) + j.hp.bounty; }); return;
    }
    if (DB.activeDid !== j.did && j.did !== "tek") { await sleep(rnd(1200, 2500)); nav("/dorf1.php?newdid=" + j.did); return; }
    if (j.step === "tile") {
      // Haritadaki kare: hayvanlar + bu vahaya giden son yağmaların raporları
      // 7.12.2: vaha penceresini sayfa açmadan arka planda oku (her yağma bir sayfa kısalır); olmazsa eskisi gibi sayfayı aç
      let tile = $("#tileDetails");
      if (!tile) {
        tile = await tileGet(j.x, j.y); if (tile && !$("#troop_info, #village_info", tile)) tile = null;
      }
      if (!tile) { // hayvanlar seçerken haritadan yeni okundu: pencereyi beklemeden doğrudan gönder
        const o1 = OAS.list[j.k] || {}, n1 = Math.max(cfg().orMin, (o1.nNext || {})[j.did] || (o1.gold ? cfg().orMin : cfg().orEmpty));
        mutate((d) => { Object.assign(d.run.job, { n: n1, ev: 4, animals: {}, step: "go", t: now() }); });
        await sleep(rnd(400, 900)); nav("/build.php?gid=16&tt=2&x=" + j.x + "&y=" + j.y); return;
      }
      await sleep(rnd(600, 1200));
      const o = OAS.list[j.k] || {};
      if (o.kind !== "inact" && ($("#village_info", tile) || $('a[href*="/profile"], a[href*="spieler.php"]', tile))) { if (OAS.list[j.k]) OAS.list[j.k].free = false; saveOas(); fail("Vaha artık bir oyuncunun", 2 * MIN); goHome(); return; }
      const tab = $("#troop_info:not(.rep)", tile); const animals = {};
      if (tab) for (const img of $$("img.unit", tab)) { const uu = ((img.getAttribute("class") || "").match(/\bu(3[1-9]|40)\b/) || [])[1]; const n = num((($(".val", img.closest("tr") || tab) || {}).textContent) || ""); if (uu && n > 0) animals[uu] = (animals[uu] || 0) + n; }
      { const byName = beastsInText(tile); for (const k in byName) animals[k] = Math.max(animals[k] || 0, byName[k]); }
      if (o.kind !== "inact" && Object.keys(animals).length) {
        if (OAS.list[j.k]) { OAS.list[j.k] = Object.assign(OAS.list[j.k], { animals, seen: now(), pause: now() + 60 * MIN, note: "hayvan var: " + beastText(animals) }); saveOas(); }
        fail("(" + j.x + "|" + j.y + ") vahada hayvan var (" + beastText(animals) + "), gönderilmedi", 1 * MIN); log("info", "🏹 (" + j.x + "|" + j.y + ") vahada " + beastText(animals) + " var, asker gönderilmedi"); goHome(); return;
      }
      const rows = $$("table.rep tr", tile).map((tr) => {
        const ic = +((($("img.iReport", tr) || { getAttribute: () => "" }).getAttribute("class") || "").match(/\biReport(\d+)\b/) || [])[1] || 0;
        const a = $$('a[href*="id="]', tr).find((e) => /[?&]id=\d/.test(e.getAttribute("href") || "")); const id = a && (a.getAttribute("href").match(/[?&]id=(\d+)/) || [])[1];
        const im = $("img.reportInfo.carry, .reportInfo.carry", tr); const cm = clean((im && (im.getAttribute("alt") || im.getAttribute("title"))) || "").match(/(\d[\d.,]*)\s*[\/\\]\s*(\d[\d.,]*)/);
        return { ic, id, href: a ? a.getAttribute("href") : "", lost: ic > 1, total: cm ? num(cm[1]) : 0, cap: cm ? num(cm[2]) : null };
      }).filter((r) => r.id && r.ic >= 1 && r.ic <= 3);
      try { rstAdd(j.x + "|" + j.y, o.kind || "oasis", rows); } catch (e) { /* rapor */ }
      const st = ustat(j.u) || { p: 50 }; const c = cfg();
      o.rep = o.rep || {}; o.nNext = o.nNext || {}; o.sent = o.sent || {}; o.lastEv = o.lastEv || {};
      const last = rows[0];
      if (last && last.id !== o.rep[j.did]) {
        o.rep[j.did] = last.id;
        if (last.lost && (o.lastEv[j.did] || 4) === 4) { o.pause = now() + c.orLostH * 60 * MIN; saveOas(); fail("(" + j.x + "|" + j.y + ") son yağmada kayıp: " + c.orLostH + " saat bekletiliyor", 1 * MIN); log("warn", "🏹 (" + j.x + "|" + j.y + ") son yağmada asker kaybı, " + c.orLostH + " saat bekletiliyor"); goHome(); return; }
        const prev = o.sent[j.did] || c.orEmpty; const cap1 = Math.max(1, st.p || 50);
        let nn = last.cap && last.total >= last.cap * 0.95 ? prev * 2 : Math.ceil((last.total * 1.15) / cap1);
        nn = Math.max(c.orMin, Math.min(c.orMaxSend, nn));
        if (nn !== prev) { const full = last.cap && last.total >= last.cap * 0.95; log("info", "🏹 (" + j.x + "|" + j.y + ") rapor okundu: " + fmtN(last.total) + " kaynak getirdi" + (last.cap ? " (taşıyabileceği " + fmtN(last.cap) + ")" : "") + (full ? ", askerler dolu döndü → bir dahaki sefere 2 katı, " + nn + " asker" : ", dolu dönmedi → bir dahaki sefere ganimete yetecek kadar, " + nn + " asker")); }
        o.nNext[j.did] = nn;
      }
      if (OAS.list[j.k]) { OAS.list[j.k] = Object.assign(OAS.list[j.k], o, { animals, seen: now() }); saveOas(); }
      const hasA = Object.keys(animals).length;
      let n, ev, hp = null;
      if (hasA && c.orHunt) { hp = huntPlan(animals, j.u); if (!hp || hp.n > c.orMaxSend) { if (OAS.list[j.k]) { OAS.list[j.k].pause = now() + 2 * 60 * MIN; saveOas(); } fail("Vaha çok güçlü: " + beastText(animals), 1 * MIN); goHome(); return; } n = hp.n; ev = 3; }
      else if (hasA) { n = needTroops(animals, j.u); ev = 4; if (n == null || n > c.orMaxSend) { fail("Vaha çok güçlü", 1 * MIN); goHome(); return; } }
      else { n = o.nNext[j.did] || c.orEmpty; ev = 4; }
      mutate((d) => { Object.assign(d.run.job, { n, ev, hp, animals, step: "go", t: now() }); });
      await sleep(rnd(800, 1600)); nav("/build.php?gid=16&tt=2&x=" + j.x + "&y=" + j.y); return;
    }
    if (j.step === "go" || j.step === "form") {
      // 7.12.2: asker kutularını daha geniş ara (oyun adlarını değiştirirse de bulsun)
      const tIn = (u, root) => $('input[name="troop[t' + u + ']"], input[name="troops[0][t' + u + ']"], input[name$="[t' + u + ']"]', root || document);
      const form = $("#troopSendForm") || (tIn(1) || tIn(4) || { closest: () => null }).closest("form");
      const confirmBt = $("#confirmSendTroops, #troopSendForm button.rallyPointConfirm, button.rallyPointConfirm");
      if (!confirmBt && j.step === "form" && pageKind() === "build" && now() - j.t > 4000) {
        const err = clean(($("#build .error, #build .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100);
        if (/no village|kein dorf/i.test(err)) { delete OAS.list[j.k]; saveOas(); fail("Köy artık yok, listeden silindi", 5000); goHome(); return; }
        fail("Oyun kabul etmedi" + (err ? ": " + err : ""), 15 * MIN); log("warn", "🏹 (" + j.x + "|" + j.y + "): oyun kabul etmedi" + (err ? ": " + err : "")); goHome(); return;
      }
      if (confirmBt) {
        // Onay sayfası: koordinat ve asker sayısı bizim istediğimiz mi?
        const val = (k) => { const e = $$('input[name="' + k + '"]').pop(); return e ? e.value : null; };
        const ok = +val("x") === j.x && +val("y") === j.y && (+val("troops[0][t" + j.u + "]") || 0) === j.n && val("eventType") === String(j.ev || 4);
        if (!ok) { fail("Onay sayfası beklenenle uyuşmuyor, gönderilmedi"); log("warn", "🏹 Onay sayfası uyuşmadı, gönderilmedi"); goHome(); return; }
        await sleep(rnd(900, 1800));
        mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now() }); });
        actMark(); confirmBt.click(); return;
      }
      if (!form || pageKind() !== "build") {
        if (pageKind() === "build" && !j.diag && new URL(location.href).searchParams.get("tt") === "2") { mutate((d) => { if (d.run.job) d.run.job.diag = 1; }); log("warn", "🏹 Gönderme sayfasında asker formu bulunamadı · sayfa " + location.pathname + location.search.slice(0, 40) + " · kutular: " + ($$("input[name]").map((e) => e.getAttribute("name")).slice(0, 10).join(",") || "yok")); }
        await sleep(rnd(1200, 2500)); nav("/build.php?gid=16&tt=2&x=" + j.x + "&y=" + j.y); return;
      }
      await sleep(rnd(900, 1800));
      let inp = tIn(j.u, form);
      let home = homeOf(inp);
      if (home < j.n && j.ev !== 3 && !Object.keys(j.animals || {}).length && home >= cfg().orMin) { j.n = home; mutate((d) => { d.run.job.n = home; }); }
      if (home < j.n && !+((DB.villages[j.did] || {}).raidU || cfg().orUnit)) {
        // OTO birlik: formda gerçekten evde olanlara bak, bu hedefe yetecek olanı seç
        for (let u = 1; u <= 6; u++) {
          const st = ustat(u); if (st && !raidOk(u)) continue;
          if (st && st.inf && dist({ x: j.x, y: j.y }, DB.villages[j.did] || {}) > cfg().infR) continue; // 7.12.3: piyade uzağa gitmez
          const e = tIn(u, form), h = homeOf(e), hp2 = j.ev === 3 ? huntPlan(j.animals, u) : null, need = hp2 ? hp2.n : needTroops(j.animals, u);
          if (need != null && h >= need && (u === j.u || h > home)) { inp = e; home = h; mutate((d) => { Object.assign(d.run.job, { u, n: need }); }); j.u = u; j.n = need; }
        }
      }
      if (inp && home < j.n && j.ev !== 3 && home >= cfg().orMin) { j.n = home; mutate((d) => { d.run.job.n = home; }); }
      if (inp && j.ev !== 3 && home >= cfg().orMin && cfg().orFillAll === true && false) { const fill = Math.min(home, Math.max(1, cfg().orMaxSend || 9999)); if (fill > j.n) { j.n = fill; mutate((d) => { d.run.job.n = fill; }); } } // evdeki tüm yağma birliği
      if (!inp || home < j.n) { fail("Evde yeterli " + uName(j.u) + " yok (" + home + "/" + j.n + ")", rnd(3, 6) * MIN); goHome(); return; }
      for (const e of $$('input[name^="troop[t"], input[name^="troops[0][t"]', form)) if (e !== inp && e.value) setVal(e, "");
      setVal(inp, j.n);
      if (j.ev === 3 && heroHuntOk()) { const hi = $('input[name="troop[t11]"]', form); if (hi && homeOf(hi) >= 1) { setVal(hi, 1); mutate((d) => { d.run.job.hero = 1; }); j.hero = 1; } }
      const xi = $('input[name="x"]', form), yi = $('input[name="y"]', form);
      if (!xi || !yi) { fail("Koordinat kutusu bulunamadı"); return; }
      setVal(xi, j.x); setVal(yi, j.y);
      const r4 = $('input[name="eventType"][value="' + (j.ev || 4) + '"]', form);
      if (!r4) { fail("Yağma seçeneği bulunamadı"); return; }
      r4.click();
      await sleep(rnd(700, 1400));
      const send = ($('button[type="submit"]#ok, button#btn_ok, button[type="submit"][name="ok"], button[type="submit"]:not([name="back"])', form) || formBtn(form));
      if (!send) { fail("Gönder düğmesi bulunamadı"); return; }
      mutate((d) => { Object.assign(d.run.job, { step: "form", t: now() }); });
      send.click(); return;
    }
  }
  addTask({ id: "oraid", name: "Vaha yağması", navigates: true, enabled: () => cfg().orOn || cfg().inOn || cfg().gfOn, due: oraidDue, run: oraidRun });

  // --- GOLD CLUB yağma listeleri
  const LOSS = /attack_(lost|won_withLosses)/;
  function gfDue() {
    if (job() && job().type === "gfarm") return 0;
    return cfg().gfOn ? (DB.run.gfNext || 0) : Infinity;
  }
  const gfLists = () => $$(".farmListWrapper").map((w) => ({ w, id: String(($("[data-list]", w) || { dataset: {} }).dataset.list || ($("input[data-farm-list-id]", w) || { dataset: {} }).dataset.farmListId || ""), name: clean(($(".farmListName .name", w) || {}).textContent || "?").trim(), bt: $("button.startFarmList", w) }));
  const digitsIn = (t) => { const m = clean(t || "").match(/(\d+)/); return m ? +m[1] : null; };
  // 7.13.5: oyundaki Gold Club yağma listelerindeki köyler Betty'nin listesine alınır; asker hangi köyde yatıyorsa toplu yağma oradan yollar
  async function gfRun() {
    let j = job();
    if (!j) { j = { type: "gfarm", step: "go", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const done = (why, w) => { mutate((d) => { d.run.gfNext = now() + w; d.run.gfNote = why; }); setJob(null); };
    if (j.c > 6) { done("Liste sayfası açılamadı", 60 * MIN); return; }
    if (pageKind() !== "build" || new URL(location.href).searchParams.get("tt") !== "99") { await sleep(rnd(1200, 2500)); nav("/build.php?gid=16&tt=99"); return; }
    const read = () => { const out = {}; for (const a of $$('#build a[href*="x="], .farmListWrapper a[href*="x="], #content a[href*="x="]')) { const tr = a.closest("tr"); if (!tr || /disabled|inactive/.test(tr.className) || glNames().some((e) => (glWrap(e) || a).contains(a) && glWrap(e))) continue; const m = (a.getAttribute("href") || "").match(/[?&]x=(-?\d+)&(?:amp;)?y=(-?\d+)/); if (m) out[+m[1] + "|" + +m[2]] = { x: +m[1], y: +m[2], name: clean(a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40) }; } return out; };
    let L = {}, prev = -1;
    for (let i = 0; i < 20; i++) { await sleep(500); L = read(); const n = Object.keys(L).length; if (n && n === prev) break; prev = n; } // liste sayfaya sonradan geliyor: sayı durulana kadar bekle
    const ks = Object.keys(L), own = new Set(Object.values(DB.villages).map((v) => v.x + "|" + v.y));
    if (!ks.length) { done("Gold listesi bulunamadı", 12 * 60 * MIN); log("info", "📜 Gold Club listesi bulunamadı ya da boş, 12 saat sonra tekrar bakılacak"); goHome(); return; }
    let add = 0;
    const closed = $$(".farmListWrapper, #build .farmList").some((w) => !$("table a", w) && /[1-9]\d*\s*\/\s*[1-9]/.test(ctext(w)));
    if (!closed) for (const k of Object.keys(OAS.list)) if (OAS.list[k].gold && !L[k]) delete OAS.list[k]; // oyunda listeden silineni Betty de bırakır
    for (const k of ks) { if (own.has(k)) continue; const o = OAS.list[k]; if (!o) add++; if (!o || o.kind === "inact" || o.gold) OAS.list[k] = Object.assign({ animals: {} }, o || {}, { x: L[k].x, y: L[k].y, name: L[k].name, free: true, kind: "inact", gold: 1, manual: true }); }
    saveOas();
    done(ks.length + " köy listede", 12 * 60 * MIN);
    log("ok", "📜 Gold listelerinden " + ks.length + " köy okundu (" + add + " yeni). Asker olan köyden toplu yağmayla gidilecek");
    vsetAll((o) => { o.raidNext = 0; }); await sleep(rnd(800, 1500)); goHome();
  }
  const vsetAll = (fn) => mutate((d) => { for (const id in d.villages) fn(d.villages[id]); });
  addTask({ id: "gfarm", name: "Gold Club listeleri", navigates: true, enabled: () => cfg().gfOn, due: gfDue, run: gfRun });

  // ================================================================== AŞAMA 4: GENİŞLEME
  // --- Kültür puanı: binalardan günlük üretim (tahmini) ve oyunda görünen toplam (varsa)
  function cpDaily(v) {
    const S = villageState(v); let s = 0;
    for (const id in S.slot) s += cpAt(S.slot[id].gid, S.slot[id].lv);
    return s;
  }
  const cpDailyAll = () => Object.values(DB.villages).reduce((a, v) => a + cpDaily(v), 0);
  // 7.27: köy listesindeki bar. Gerçek oyunda sayı yok: "2/3" (köy / hak) ve % genişlik var
  function readCPBar() {
    const e = $(".expansionSlotInfo"); if (!e) return null;
    const m = clean((e.querySelector(".slots") || {}).textContent || "").match(/(\d+)\s*\/\s*(\d+)/), b = e.querySelector(".bar"), w = b ? parseFloat((String(b.getAttribute("style") || "").match(/width:\s*([\d.]+)%/) || [])[1]) : NaN;
    if (!m && !(w >= 0)) return null;
    return { have: m ? +m[1] : 0, can: m ? +m[2] : 0, p: w >= 0 ? w : null };
  }
  if (!DB.run.mig7350) mutate((d) => { d.run.cp = null; d.run.cprNext = 0; d.run.mig7350 = 1; });
  function cpBarTick() {
    const b = readCPBar(); if (!b) return; const o = DB.run.cpb || {}, S = o.S || [], L = S[S.length - 1];
    if (o.p === b.p && o.have === b.have && o.can === b.can && L && now() - L[0] < 20 * MIN) return;
    mutate((d) => {
      const n = d.run.cpb = Object.assign({ S: [] }, d.run.cpb, b, { t: now() });
      if (b.p == null) return;
      const l = n.S[n.S.length - 1];
      if (l && (b.p < l[1] - 0.5 || (o.can && o.can !== b.can))) { n.S = []; d.run.cp = null; d.run.cprNext = now() + 24 * 60 * MIN; }
      if (!n.S.length || now() - n.S[n.S.length - 1][0] >= 20 * MIN) n.S.push([now(), b.p]);
      n.S = n.S.filter((x) => now() - x[0] < 24 * 60 * MIN).slice(-80);
    });
  }
  // Kültür puanının dolmasına kalan süre (ms). null: henüz bilinmiyor
  function cpLeft() {
    const b = DB.run.cpb, c = DB.run.cp;
    if (b && b.can > b.have && b.have > 0) return 0;
    if (c && c.need && now() - (c.t || 0) < 24 * 60 * MIN) { if (c.now >= c.need) return 0; const day = Math.max(c.day || 0, cpDailyAll()) + Object.values(DB.villages).reduce((a, v) => a + ((v.celEnds || 0) > now() && v.celInfo ? v.celInfo.cp * 86400000 / v.celInfo.ms : 0), 0); if (day) return Math.max(0, (c.need - c.now) / day * 86400000 - (now() - c.t)); }
    if (b && b.p != null) { if (b.p >= 100) return 0; const f = (b.S || [])[0]; if (f && now() - f[0] > 90 * MIN && b.p - f[1] > 0.05) return (100 - b.p) / ((b.p - f[1]) / (b.t - f[0])); }
    return null;
  }
  // Köşk/Saray → Kültür puanı sekmesinden gerçek sayılar (6 saatte bir)
  const prepHouse = () => Object.keys(DB.villages).find((d) => DB.villages[d].x != null && (rawLv(DB.villages[d], 25) || rawLv(DB.villages[d], 26)));
  function cprDue() {
    if (job() && job().type === "cpr") return 0;
    const b = DB.run.cpb; if (!cfg().prepOn || DB.run.prep || (b && b.can > b.have) || !prepHouse()) return Infinity;
    return DB.run.cprNext || 0;
  }
  async function cprRun() {
    let j = job(); if (!j) { const did = prepHouse(); if (!did) return; j = { type: "cpr", did, t: now(), n: 0 }; setJob(j); }
    mutate((d) => { d.run.job.n = (d.run.job.n || 0) + 1; });
    const end = (h) => { const l = cpLeft(), w = l != null && l > prepLead() + 24 * 60 * MIN ? Math.min(20 * 60 * MIN, l - prepLead() - 12 * 60 * MIN) : Math.max(h, 12) * 60 * MIN; mutate((d) => { d.run.cprNext = now() + w; }); setJob(null); goHome(); };
    if (j.n > 6) return end(3);
    await sleep(rnd(1000, 2000));
    if (!jobStep("cpr", j.did, "/build.php?gid=" + (rawLv(DB.villages[j.did], 26) ? 26 : 25))) return;
    const T = $$(".contentNavi a.tabItem, .contentNavi a, .tabNavi a"), a = T.find((x) => /cultur|kultur|kültür/i.test(x.textContent || "")) || T.find((x) => /[?&]s=2\b/.test(x.getAttribute("href") || ""));
    if (a && !j.tab) { mutate((d) => { d.run.job.tab = 1; }); a.click(); await sleep(2500); if (now() - PAGE_AT > 60000) return; }
    const txt = clean(($("#build") || {}).textContent || "").replace(/\s+/g, " ");
    const N = (txt.match(/\d[\d.,']*\d|\d/g) || []).map((x) => num(x.replace(/[\s\u00a0']/g, ""))).filter((x) => x >= 0), p = (DB.run.cpb || {}).p;
    let best = null, day2 = 0;
    // 7.35: dilden bağımsız: "üretilen, gereken, kalan" üç satırı (gereken − üretilen = kalan) ve günlük toplam satırı (son satır = üsttekilerin toplamı)
    for (const t of $$("#build table")) {
      const L = $$("tr", t).map((x) => { const c = $$("td", x), m = c.length ? clean(c[c.length - 1].textContent || "").replace(/\s+/g, " ").trim().match(/^\d[\d.,']*/) : null; return m ? num(m[0]) : null; }).filter((x) => x != null);
      for (let i = 0; i + 2 < L.length && !best; i++) if (L[i + 1] >= 200 && (L[i + 1] - L[i] === L[i + 2] || (L[i] >= L[i + 1] && L[i + 2] === 0))) best = [L[i], L[i + 1]];
      if (L.length >= 3 && L[L.length - 1] > 0 && L.slice(0, -1).reduce((a, x) => a + x, 0) === L[L.length - 1]) day2 = L[L.length - 1];
    }
    const pr = best ? [] : txt.match(/(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)/g) || [];
    for (const q of pr) { const k = q.split("/").map((x) => num(x)); if (k[1] >= 200 && k[0] >= 0 && (p == null || Math.abs(100 * k[0] / k[1] - p) < 1.5 || k[0] >= k[1])) best = k; }
    if (!best && p != null) for (const x of N) for (const y of N) if (y >= 200 && x < y && Math.abs(100 * x / y - p) < 0.6 && (!best || y > best[1])) best = [x, y];
    const day = Math.max.apply(null, [day2].concat((txt.match(/\d[\d.,]*(?=[^\d]{0,40}(?:per day|pro tag|günlük|günde|\/ ?gün))/gi) || []).map((x) => num(x) || 0)));
    if (best) { mutate((d) => { d.run.cp = { now: best[0], need: best[1], day, t: now() }; }); const l = cpLeft(); log("info", "🏛️ Kültür puanı okundu: " + fmtN(best[0]) + " / " + fmtN(best[1]) + (l != null ? ", dolmasına ~" + dur(l) : "")); return end(6); }
    log("info", "🏛️ Kültür puanı sekmesi okunamadı, bardan hesaplanacak. Sayfa: " + txt.slice(0, 220)); end(6);
  }
  addTask({ id: "cpr", name: "Kültür puanı okuma", navigates: true, enabled: () => cfg().prepOn, due: cprDue, run: cprRun });

  // --- 7.27: YENİ KÖY HAZIRLIĞI. Puanın dolmasına 1 gün kala bir köyde inşaat ve asker durur, sadece Köşk/Saray 10 + 3 yerleşimci. Yağma sürer.
  // DB.run.prep = { did, gid, L, st: "b" (bina) | "s" (yerleşimci) | "ok", n: o andaki köy sayısı, t }
  function rawLv(v, g) { let m = 0; for (const id in (v || {}).slots || {}) { const s = v.slots[id]; if (s && s.gid === g) m = Math.max(m, s.lv || 0); } return m; }
  function prepOf(v) { const P = DB.run.prep, V = P && DB.villages[P.did]; return V && v && (V === v || (v.x != null && V.x === v.x && V.y === v.y)) ? P : null; }
  // 7.42.1: 3 yerleşimcinin parası ödendiyse köy boşuna durmaz: inşaat ve asker devam eder. Yerleşimciler çıkınca köy kurma bedeli (her kaynaktan 750) kenara ayrılır
  const prepPaid = (v) => { const P = prepOf(v); return !!P && P.st === "s" && goals(v).some((g) => g.u === 10 && (g.done || 0) >= 3); };
  const settleShort = (v) => { try { return !!v.settleTo && settlersHome(v) >= 3 && cpLeft() === 0 && !!(v.stock && v.stock.res) && v.stock.res.some((x) => x != null && x < 800); } catch (e) { return false; } };
  function prepBusy(v) { const P = prepOf(v); return !!P && (P.st === "ok" ? settleShort(v) : !prepPaid(v)); }
  const prepVils = () => Object.keys(DB.villages).filter((d) => d !== "tek" && DB.villages[d].x != null).sort((a, b) => +a - +b);
  // 7.27.1: kural tek: her zaman en son alınan köy. İçinde Saray varsa Köşk kurulamaz, o zaman Saray 10
  function prepPick() {
    const d = prepVils().pop(), v = DB.villages[d]; if (!v || !v.slots || planOf(v) === "kapali") return null;
    const pal = rawLv(v, 26), lv = pal || rawLv(v, 25), full = v.prepFull && lv >= v.prepFull;
    const L = (pal ? [10, 15, 20] : [10, 20]).find((x) => !full || x > lv); if (!L) return null;
    return { did: d, gid: pal ? 26 : 25, L, lv };
  }
  function prepStart() {
    const c = prepPick(); if (!c) return false;
    mutate((d) => {
      d.run.prep = { did: c.did, gid: c.gid, L: c.L, st: "b", n: prepVils().length, t: now() }; d.run.prepOff = 0;
      const o = d.villages[c.did]; o.buildNext = 0; o.trainNext = 0; o.prepTry = 0;
    });
    log("ok", "🏘️ Yeni köy hazırlığı başladı: " + (DB.villages[c.did].name || c.did) + ". Bu köyde sadece " + bname(c.gid) + " " + c.L + " ve 3 yerleşimci yapılacak, yağma devam eder");
    return true;
  }
  function prepTargets(v) {
    const P = prepOf(v), S = villageState(v), cap = !!v.capital; let t = null;
    const wh = v.stock ? v.stock.wh : 1e9, gr = v.stock ? v.stock.gr : 1e9, C = (UNITS[10] || {}).c;
    if (P.st === "b") t = guard(S, v, needFor(S, P.gid, P.L, cap, 0), "", cap);
    if (!t && C) t = Math.max(C[0], C[1], C[2]) > wh ? needFor(S, 10, lvOf(S, 10) + 1, cap, 0) : C[3] > gr ? needFor(S, 11, lvOf(S, 11) + 1, cap, 0) : null;
    if (!t || ((v.skip || {})[t.slot] || 0) > now()) return [];
    const full = (x, w) => Object.assign(x, { cost: costOf(x.gid, x.to), secs: buildSecs(x.gid, x.to, lvOf(S, 15) || 1), cp: cpGain(x.gid, x.to), why: x.why || w }), out = [full(t, "yeni köy hazırlığı")];
    // 7.50.6 (kullanıcı 26.12): başkentin Ahır sırası doluyken mal buraya akar. Kültür puanının dolmasına Köşk + yerleşimci süresinden 10 saat fazla varsa önce tarlalar: köyün kendi üretimi artsın
    try { const l = cpLeft(), N = prepNeed(); if (!cap && P.st === "b" && hubFull() && l != null && N && N.m != null && l / 3600000 - N.m * 1.3 > 10) { const f = guard(S, v, fieldNeed(S, v, 10, undefined, cap), "", cap); if (f && ((v.skip || {})[f.slot] || 0) <= now()) out.unshift(full(f, "tarla: hazırlığa daha vakit var")); } } catch (e) { /* eski sıra */ }
    return out;
  }
  // 7.35: hazırlık ne kadar sürer? Köşk/Saray seviyeleri + gerekirse depo + 3 yerleşimci; kaynak gelişi ve yapım süresi sırayla hesaplanır
  const SETSEC = { 1: 26900, 2: 31000, 3: 22700, 6: 24800, 7: 28950, 8: 26900 };
  let needMemo = null;
  function prepNeed() {
    if (needMemo && now() - needMemo.t < 60000) return needMemo.r;
    let R = null;
    try {
      const c = prepPick(), v = c && DB.villages[c.did], s = v && v.stock, C = (UNITS[10] || {}).c;
      if (s && s.prod && C) {
        const S = villageState(v), mb = lvOf(S, 15) || 1, hub = c.did === cfg().hubDid, lv = Math.max(c.lv, lvOf(S, c.gid));
        const rate = s.prod.map((p) => Math.max(0, p || 0));
        for (const d in DB.villages) { const o = DB.villages[d]; if (d === c.did || !cfg().shipOn || o.shipOff || (o.shipTo && o.shipTo !== c.did && o.shipTo !== cfg().hubDid) || !o.stock || !o.stock.prod || o.x == null || lvOf(villageState(o), 17) < 1) continue; for (let i = 0; i < 4; i++) rate[i] += Math.max(0, o.stock.prod[i] || 0) * (d === cfg().hubDid ? 0.1 : 0.4); }
        let wh = s.wh || 800, gr = s.gr || 800, lw = lvOf(S, 10), lg = lvOf(S, 11), t = 0, tm = 0; const cum = [0, 0, 0, 0], tot = rate.reduce((a, b) => a + b, 0);
        const step = (cost, secs) => { tm += secs; cost.forEach((x, i) => { cum[i] += x; }); const h = hub && cfg().npcOn ? cum.reduce((a, b) => a + b, 0) / Math.max(1, tot) : Math.max(...cum.map((x, i) => x / Math.max(1, rate[i]))); t = Math.max(t, h * 3600) + secs; };
        const room = (k, f) => { while (Math.max(k[0], k[1], k[2]) > wh * f && lw < 20) { lw++; step(costOf(10, lw), buildSecs(10, lw, mb)); wh = STORE(lw); } while (k[3] > gr * f && lg < 20) { lg++; step(costOf(11, lg), buildSecs(11, lg, mb)); gr = STORE(lg); } };
        for (let to = lv + 1; to <= c.L; to++) { const k = costOf(c.gid, to); room(k, 0.95); step(k, buildSecs(c.gid, to, mb)); }
        room(C, 1); const b = t, one = (SETSEC[tribe()] || 27000) * Math.pow(0.9, c.L - 1) / SPEED; for (let i = 0; i < 3; i++) step(C, one);
        R = { did: c.did, gid: c.gid, lv, L: c.L, b: b * 1000, s: (t - b) * 1000, h: t / 3600, m: tm / 3600 };
      }
    } catch (e) { R = null; }
    needMemo = { t: now(), r: R }; return R;
  }
  // Puanın dolmasına ne kadar kala başlanacak (ms): hesabın 1,5 katı + 3 saat, en az 8 saat, en çok 5 gün
  function prepLead() { const c = cfg(); if (!c.prepAuto) return c.prepH * 60 * MIN; const N = prepNeed(); return N ? Math.max(8, Math.min(120, N.h * 1.5 + 3)) * 60 * MIN : Math.max(24, c.prepH) * 60 * MIN; }
  // Yeni köyün yeri: son köyden 1 gün sonra hatırlatılır, seçilen yer kapılırsa haber verilir
  function siteWanted() {
    const c = cfg(), V = prepVils(), n = V.length; if (!c.prepOn || !c.settleOn || !n || DB.run.prepOff === n) return false;
    if (Object.values(DB.villages).some((v) => v.settleTo || (v.settleSent && now() - v.settleSent.t < 48 * 60 * MIN))) return false;
    const nv = DB.villages[V[n - 1]]; return !!DB.run.prep || now() - (nv.newAt || 0) > 24 * 60 * MIN;
  }
  const tell = (title, body, tag) => { try { if (window.Notification && Notification.permission === "granted") new Notification(title, { body, tag }); } catch (e) { /* yok */ } };
  let siteBusy = false;
  function siteTick() {
    if (!cfg().running || !DB.run.setupDone) return; const hr = new Date().getHours();
    if (siteWanted() && hr >= 9 && hr < 23 && now() - (DB.run.siteAsk || 0) > (DB.run.prep ? 6 : 24) * 60 * MIN) {
      const l = cpLeft(); mutate((d) => { d.run.siteAsk = now(); });
      log("warn", "📍 Yeni köyün yeri daha seçilmedi" + (l != null ? " (kültür puanı " + (l ? "~" + dur(l) + " sonra doluyor" : "yetiyor") + ")" : "") + ": Köylerim → 'YENİ KÖYÜN YERİNİ SEÇ'"); tell("Betty: yeni köyün yerini seç", "Köylerim ekranındaki yeşil düğmeye bas", "betty-yer"); beep(2);
    }
    const d0 = Object.keys(DB.villages).find((d) => DB.villages[d].settleTo), T = d0 && DB.villages[d0].settleTo;
    if (!T || siteBusy || now() - (DB.run.siteChk || 0) < (DB.run.prep && DB.run.prep.st === "ok" ? 60 : 6 * 60) * MIN) return;
    siteBusy = true; mutate((d) => { d.run.siteChk = now(); });
    mapArea(T.x, T.y).then((ts) => {
      const t = (ts || []).find((q) => q && q.position && +q.position.x === T.x && +q.position.y === T.y); if (!t) return;
      if (valleyOf(t)) { if (DB.run.siteBad) mutate((d) => { d.run.siteBad = 0; }); return; }
      const k = (DB.run.siteBad || 0) + 1; mutate((d) => { d.run.siteBad = k >= 2 ? 0 : k; if (k < 2) d.run.siteChk = now() - (6 * 60 - 3) * MIN; }); if (k < 2) return; // 3 dk sonra bir kere daha bak
      mutate((d) => { for (const q in d.villages) { const o = d.villages[q]; if (o.settleTo && o.settleTo.x === T.x && o.settleTo.y === T.y) o.settleTo = null; } d.run.siteAsk = now(); });
      log("err", "📍 Seçtiğin yeri (" + T.x + "|" + T.y + ") başkası kapmış: yeni köy için başka yer seç"); tell("Betty: seçtiğin yer kapıldı", "(" + T.x + "|" + T.y + ") dolmuş, başka yer seç", "betty-yer"); beep(3);
    }).catch(() => { /* sonra yine bakılır */ }).finally(() => { siteBusy = false; });
  }
  function forgetSettle() {
    let k = 0; mutate((d) => { d.run.prep = null; for (const id in d.villages) { const o = d.villages[id]; if ((o.goals || []).some((g) => g.u === 10)) { o.goals = o.goals.filter((g) => g.u !== 10); k++; } o.settleTo = null; o.settleNote = ""; delete o.prepFull; delete o.prepTry; } d.run.cprNext = now() + 24 * 60 * MIN; });
    return k;
  }
  function prepTick() {
    const n = prepVils().length, P = DB.run.prep;
    if (n && DB.run.nVil && n > DB.run.nVil) { forgetSettle(); mutate((d) => { d.run.nVil = n; }); log("ok", "🏘️ Yeni köy kuruldu: yerleşimci ve Köşk işi bitti, normal işlere dönüldü"); return; }
    if (n && DB.run.nVil !== n) mutate((d) => { d.run.nVil = n; });
    if (n > 1 && !DB.run.mig7300s) { const l = cpLeft(), busy = P || Object.keys(DB.villages).some((d) => settlersHome(DB.villages[d]) > 0); mutate((d) => { d.run.mig7300s = 1; }); if (!busy && (l == null || l > 24 * 60 * MIN) && forgetSettle()) log("info", "🏘️ Eski yerleşimci hedefi silindi, Köşk'e boşuna girilmeyecek"); }
    if (P && (!cfg().prepOn || !DB.villages[P.did] || n > P.n)) { mutate((d) => { d.run.prep = null; }); if (n > P.n) log("ok", "🏘️ Yeni köy kuruldu, hazırlık kapandı. Köyler normal planına döndü"); return; }
    if (!P) {
      if (!cfg().prepOn || !cfg().running || !n || DB.run.prepOff === n) return;
      const l = cpLeft(); if (l == null || l > prepLead()) return;
      if ((DB.run.prepTry || 0) > now()) return;
      if (!prepStart()) { const nv = DB.villages[prepVils().pop()]; mutate((d) => { d.run.prepTry = now() + (nv && !nv.slots ? 15000 : 10 * MIN); }); } // köyün içi daha okunmadıysa hemen tekrar bak
      return;
    }
    const v = DB.villages[P.did], home = settlersHome(v);
    if (P.st !== "ok" && home >= 3) {
      mutate((d) => { d.run.prep.st = "ok"; d.run.prep.okAt = now(); const o = d.villages[P.did]; o.buildNext = 0; o.trainNext = 0; for (const g of o.goals || []) if (g.u === 10) g.done = Math.max(g.done || 0, g.n || 0); });
      const m = (v.name || P.did) + ": " + bname(P.gid) + " " + Math.max(rawLv(v, P.gid), P.L) + " seviye, 3 yerleşimci hazır. " + (v.settleTo ? "Betty (" + v.settleTo.x + "|" + v.settleTo.y + ") için yola çıkarıyor" : "Yeni köyün yerini seç!");
      log("ok", "🏘️ " + m); try { if (window.Notification && Notification.permission === "granted") new Notification("Betty: yerleşimciler hazır!", { body: m, tag: "betty-prep" }); } catch (e) { /* yok */ }
      beep(3); return;
    }
    if (P.st === "b" && rawLv(v, P.gid) >= P.L) {
      mutate((d) => { d.run.prep.st = "s"; d.run.prep.sAt = now(); const o = d.villages[P.did]; o.goals = (o.goals || []).filter((g) => g.u !== 10).concat([{ u: 10, n: 3, done: Math.min(2, home) }]); o.trainNext = 0; });
      log("ok", "🏘️ " + (v.name || P.did) + ": " + bname(P.gid) + " " + P.L + " oldu, sıra 3 yerleşimcide");
    } else if (P.st === "s") {
      const g = goals(v).find((x) => x.u === 10);
      if (!g || ((g.done || 0) >= 3 && now() - (P.sAt || 0) > 12 * 60 * MIN)) mutate((d) => { const o = d.villages[P.did]; o.goals = (o.goals || []).filter((x) => x.u !== 10).concat([{ u: 10, n: 3, done: Math.min(2, home) }]); d.run.prep.sAt = now(); });
    }
  }
  // 7.29: yeni telefona kurulunca ya da yeni köy gelince plan, başkent ve asker hedefi kendiliğinden kurulur (seçilmiş olana dokunmaz)
  const unread = (d) => Object.keys((DB.villages[d] || {}).fields || {}).length < 15;
  const allRead = () => prepVils().every((d) => !unread(d) || (DB.villages[d].newAt && now() - DB.villages[d].newAt > 10 * MIN)); // okunamayan köy öbürlerini en çok 10 dk bekletir
  const newVil = () => prepVils().some((d) => unread(d) && planOf(DB.villages[d]) !== "kapali" && (DB.villages[d].buildNext || 0) <= now() && !(DB.villages[d].newAt && now() - DB.villages[d].newAt > 10 * MIN));
  function autoSetup() {
    const ds = prepVils(); if (!ds.length) return;
    const fresh = ds.filter((d) => DB.villages[d].plan === undefined);
    if (fresh.length) { mutate((d) => { for (const k of fresh) { const o = d.villages[k]; o.plan = "oto"; o.buildNext = 0; o.newAt = now(); if (o.goals === undefined) o.goalAuto = 1; } }); log("ok", "🏁 " + fresh.map((k) => DB.villages[k].name || k).join(", ") + ": \"Baştan sona\" planı kendiliğinden seçildi"); }
    if (!allRead()) return;
    const crop = (d) => Object.values(DB.villages[d].fields).filter((f) => f && f.gid === 4).length;
    if (ds.length > 1 && !DB.villages[cfg().hubDid] && !DB.run.hubAuto) { const h = ds.find((d) => crop(d) === 15); mutate((d) => { d.run.hubAuto = 1; if (h) d.cfg.hubDid = h; }); if (h) log("ok", "👑 " + (DB.villages[h].name || h) + " 15'lik köy: başkent (merkez) olarak seçildi"); }
    if (tribe() !== 3) return;
    const G = { kultur: [[4, 60]], baskent: [[2, 0], [4, 0]], besle: [], yenikoy: [[1, 500], [5, 500]] };
    for (const k of ds) {
      const v = DB.villages[k]; if (!v.goalAuto || v.plan !== "oto") continue;
      if (stageOf(v) === "yenikoy" && Object.values(v.fields || {}).some((f) => f && f.lv < 5)) continue; // yeni köy: önce tarlalar 5, asker sonra
      if (cfg().prepOn && ds.length > 1 && k === ds[ds.length - 1] && DB.run.prepOff !== ds.length) continue; // 7.35: en yeni köy önce sıradaki köyü hazırlar, asker ondan sonra
      const L = (G[stageOf(v)] || []).map((x) => ({ u: x[0], n: x[1], done: 0 }));
      vset(k, (o) => { delete o.goalAuto; if (!(o.goals || []).length) o.goals = L; o.trainNext = 0; });
      log("ok", "⚔️ " + (v.name || k) + ": " + (L.length ? "asker hedefi kuruldu: " + L.map((g) => uName(g.u) + (g.n ? " " + g.n : " (sürekli)")).join(", ") : "besleme köyü, asker hedefi yok"));
    }
  }
  // Ana ekrandaki kutu
  function prepCard(b) {
    if (!cfg().prepOn) return; const P = DB.run.prep, B = DB.run.cpb, l = cpLeft();
    const ok = P && P.st === "ok", c = el("div", C.card + ";border:1px solid " + (ok ? "#22c55e" : "#4c1d95") + ";font-size:13px;line-height:1.5");
    const pt = "Kültür puanı: " + (l === 0 ? "yetiyor ✔" : (B && B.p != null ? "%" + Math.floor(B.p) + " dolu, " : "") + (l != null ? "~" + dur(l) + " kaldı" : "kalan süre hesaplanıyor"));
    c.appendChild(el("div", "font-weight:800;font-size:14px;color:" + (ok ? "#86efac" : "#ddd6fe"), "🏘️ Yeni köy hazırlığı"));
    const bt = (t, bg, fn) => tap(el("div", "display:inline-block;padding:7px 12px;margin:8px 8px 0 0;border-radius:10px;font-weight:700;font-size:12px;background:" + bg, t), fn);
    if (!P) {
      c.appendChild(el("div", "color:#cbd5e1", pt + " · " + (DB.run.prepOff === prepVils().length ? "sen durdurdun" : "dolmasına ~" + dur(prepLead()) + " kala Betty başlar")));
      { const N = prepNeed(); if (cfg().prepAuto && N) c.appendChild(el("div", "color:#a5b4fc;font-size:12px", "🧮 Hesap: " + bname(N.gid) + " " + N.lv + " → " + N.L + " ~" + dur(N.b) + ", 3 yerleşimci ~" + dur(N.s) + ". Pay bırakılıp puanla aynı ana denk getiriliyor")); }
      c.appendChild(bt("Şimdi başla", "#6d28d9", () => { const k = prepPick(); if (!k) { alert("En son köy henüz okunmadı ya da inşaatı kapalı. O köyün inşaatını aç, birkaç dakika sonra tekrar bas."); return; } if (confirm((DB.villages[k.did].name || k.did) + " köyünde inşaat ve asker duracak, sadece " + bname(k.gid) + " " + k.L + " ve 3 yerleşimci yapılacak. Yağma devam eder. Başlasın mı?")) { prepStart(); render(); } }));
    } else {
      const v = DB.villages[P.did] || {}, nm = v.name || P.did, g = goals(v).find((x) => x.u === 10) || {};
      if (ok) c.appendChild(el("div", "font-weight:800;color:#86efac", settlersHome(v) >= 3 ? nm + ": " + bname(P.gid) + " " + Math.max(rawLv(v, P.gid), P.L) + " seviye, 3 yerleşimci hazır. YENİ KÖYÜ KUR!" : nm + ": yerleşimciler köyden çıktı"));
      else c.appendChild(el("div", "color:#e2e8f0", nm + ": " + (P.st === "b" ? bname(P.gid) + " " + rawLv(v, P.gid) + " → " + P.L + ", sonra 3 yerleşimci" : bname(P.gid) + " tamam, yerleşimci " + Math.max(g.done || 0, settlersHome(v)) + "/3") + (prepPaid(v) ? " eğitimde. Parası ödendi, inşaat ve asker devam ediyor." : ". Diğer inşaat ve asker durdu, yağma devam.")));
      c.appendChild(el("div", "color:#cbd5e1", pt + (v.settleTo ? " · hedef (" + v.settleTo.x + "|" + v.settleTo.y + "), puan yetince Betty gönderir" : "")));
      
      if (!ok) c.appendChild(bt("Hazırlığı durdur", "#7f1d1d", () => { if (!confirm("Hazırlık dursun mu? Köy normal planına döner.")) return; mutate((d) => { d.run.prep = null; d.run.prepOff = prepVils().length; const o = d.villages[P.did]; if (o) { o.goals = (o.goals || []).filter((x) => x.u !== 10); o.buildNext = 0; o.trainNext = 0; } }); log("info", "🏘️ Yeni köy hazırlığını sen durdurdun"); render(); }));
    }
    { const T = settleOf(prepVils()[0]).settleTo; if (T && !P) c.appendChild(el("div", "color:#86efac", "Yeni köyün yeri: (" + T.x + "|" + T.y + ")")); c.appendChild(bt(T ? "🌾 Yeri değiştir" : siteWanted() ? "📍 YENİ KÖYÜN YERİNİ SEÇ" : "🌾 Boş köy yeri bul", "#15803d", () => { ui.vdid = null; ui.view = "find"; render(); })); }
    { const Q = newPlace(), W = DB.run.newName; if (Q) c.appendChild(bt(W && W.name ? "🏷️ Adı: " + W.name : "🏷️ Köyün adını yaz", "#6d28d9", () => askName(Q.x, Q.y))); }
    b.appendChild(c);
  }
  function readCP() {
    for (const e of $$('#sidebarBoxVillagelist [class*="xpansion"], #sidebarBoxVillagelist [class*="ulture"], #sidebarBoxVillagelist [class*="slot"], #sidebarBoxVillageList [class*="xpansion"], #sidebarBoxVillageList [class*="ulture"], #sidebarBoxVillageList [class*="slot"], [class*="culturePoints"]')) {
      const t = clean((e.getAttribute("title") || "") + " " + e.textContent);
      const m = t.match(/(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)/);
      if (m && t.length < 300) { const a = num(m[1]), b = num(m[2]); if (b > a * 0.2 && b > 50) return { now: a, need: b }; }
    }
    return null;
  }

  // --- Vadi bulucu: 15'lik / 9'luk boş vadiler + çevresindeki tahıl vahaları
  const FIND = { busy: false, msg: "", list: (() => { try { return JSON.parse(localStorage.getItem("betty7find:" + HOST)) || []; } catch (e) { return []; } })() };
  const FTYPE = { 1: [3, 3, 3, 9], 2: [3, 4, 5, 6], 3: [4, 4, 4, 6], 4: [4, 5, 3, 6], 5: [5, 3, 4, 6], 6: [1, 1, 1, 15], 7: [4, 4, 3, 7], 8: [3, 4, 4, 7], 9: [4, 3, 4, 7], 10: [3, 5, 4, 6], 11: [4, 3, 5, 6], 12: [5, 4, 3, 6] };
  function valleyOf(t) {
    const s = (t.title || "") + " " + (t.text || "");
    const m = s.match(/\{k\.f(\d+)\}/); if (!m) return null;
    if (+t.did > 0 || +t.uid > 0) return null; // köy var
    const T = FTYPE[+m[1]]; if (!T) return null; // odun-kil-demir-tahıl
    return { x: +(t.position ? t.position.x : t.x), y: +(t.position ? t.position.y : t.y), crop: T[3], f: +m[1] };
  }
  // 7.28.1: arama sekme hafızasında tutulur; sayfa yenilense de kaldığı kareden sürer
  const FKEY = "betty7findrun:" + HOST;
  const findSaved = () => { try { const F = JSON.parse(sessionStorage.getItem(FKEY) || "null"); return F && now() - F.t < 10 * MIN ? F : null; } catch (e) { return null; } };
  const findSave = (F) => { try { if (F) { F.t = now(); sessionStorage.setItem(FKEY, JSON.stringify(F)); } else sessionStorage.removeItem(FKEY); } catch (e) { /* yok */ } };
  async function findValleys(v, R, old) {
    if (FIND.busy) return; FIND.busy = true; FIND.msg = old ? "Arama kaldığı yerden sürüyor…" : "Taranıyor…"; render();
    const F = old || { did: Object.keys(DB.villages).find((d) => DB.villages[d] === v), x: v.x, y: v.y, name: v.name || "", R, i: 0, step: 0, V: {}, O: {}, bad: 0 };
    v = { x: F.x, y: F.y, name: F.name }; R = F.R; const valleys = F.V, oases = F.O; findSave(F);
    try {
      let t0 = null;
      if (!F.step) { t0 = await mapArea(v.x, v.y); const xs = t0.map((t) => wrapD(+(t.position ? t.position.x : t.x), v.x)); F.step = Math.max(3, Math.max.apply(null, xs) - Math.min.apply(null, xs)); }
      const step = F.step, pts = [[v.x, v.y]];
      for (let dx = -R - 3; dx <= R + 3 + step / 2; dx += step) for (let dy = -R - 3; dy <= R + 3 + step / 2; dy += step) if (Math.abs(dx) > step / 2 || Math.abs(dy) > step / 2) pts.push([v.x + dx, v.y + dy]);
      while (F.i < pts.length) {
        const [x, y] = pts[F.i]; let tiles;
        try { tiles = F.i === 0 && t0 ? t0 : await mapArea(((x + 200 + WORLD * 2) % WORLD) - 200, ((y + 200 + WORLD * 2) % WORLD) - 200); }
        catch (e) { if (leavingAt || ++F.bad > 8) throw e; await sleep(3000); continue; }
        for (const t of tiles) { const a = valleyOf(t); if (a) valleys[a.x + "|" + a.y] = a; const o = tileInfo(t); if (o && o.crop) oases[o.x + "|" + o.y] = { x: o.x, y: o.y, crop: o.crop, free: o.free }; }
        F.i++; findSave(F);
        FIND.msg = "Taranıyor… %" + Math.round(100 * F.i / pts.length); if (ui.open && (ui.view === "exp" || ui.view === "find")) render();
        await sleep(rnd(400, 800));
      }
    } catch (e) { FIND.busy = false; if (leavingAt) return; FIND.msg = "Hata: " + e.message + ". TARA'ya tekrar bas"; findSave(null); render(); return; }
    findSave(null);
    const out = [];
    for (const k in valleys) {
      const a = valleys[k]; const d = dist(a, v); if (d > R) continue;
      // köyün 7x7 çevresindeki (±3) tahıl vahaları: en iyi 3 tanesi
      const near = Object.values(oases).filter((o) => Math.abs(wrapD(o.x, a.x)) <= 3 && Math.abs(wrapD(o.y, a.y)) <= 3).sort((p, q) => q.crop - p.crop);
      const best = near.slice(0, 3);
      out.push(Object.assign({ d: Math.round(d * 10) / 10, bonus: best.reduce((s, o) => s + o.crop, 0), free: best.filter((o) => o.free).length, oases: best.map((o) => o.crop + "%" + (o.free ? "" : "*")) }, a));
    }
    out.sort((p, q) => (q.crop - p.crop) || (q.bonus - p.bonus) || (p.d - q.d));
    const big = out.filter((x) => x.crop >= 9), sm = out.filter((x) => x.crop < 9).sort((p, q) => p.d - q.d);
    FIND.list = big.concat(sm.slice(0, 600)); FIND.from = v.name || ""; ui.fn = 0;
    try { localStorage.setItem("betty7find:" + HOST, JSON.stringify(FIND.list)); } catch (e) {}
    FIND.busy = false; FIND.msg = Object.keys(valleys).length + " boş yer bulundu, " + out.length + " tanesi " + R + " kare içinde (" + (v.name || "") + " köyüne göre)";
    log("ok", "🌾 Vadi taraması: " + out.filter((x) => x.crop === 15).length + " tane 15'lik, " + out.filter((x) => x.crop === 9).length + " tane 9'luk, " + sm.length + " diğer (yarıçap " + R + ")");
    render();
  }

  // --- Yerleşimci gönderme: 3 yerleşimci evde olunca hedefe yollar (oyun izin vermezse bekler)
  const settlersHome = (v) => ((v.troops || {})[tribe() + ":10"]) || 0;
  function settleDue() {
    if (job() && job().type === "settle") return 0;
    if (!cfg().settleOn) return Infinity;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (v.settleTo && settlersHome(v) >= 3) s = Math.min(s, v.settleNext || 0); }
    return s;
  }
  async function settleRun() {
    let j = job();
    if (!j) {
      const did = pickVillage("settleNext", (v) => v.settleTo && settlersHome(v) >= 3); if (!did) return;
      const T = DB.villages[did].settleTo;
      j = { type: "settle", did, x: T.x, y: T.y, step: "tile", t: now(), c: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const fail = (why, w) => { vset(j.did, (o) => { o.settleNext = now() + (w || 15 * MIN); o.settleNote = why; }); setJob(null); };
    if (j.c > 8) { fail("İş uzadı"); log("warn", "🏘️ Yerleşimci işi uzadı (adım " + j.step + ", sayfa " + location.pathname + "): " + ctext($("#build button, #build .error, #build h1") || document.createElement("i")).slice(0, 60) + ". 15 dakika sonra yine denenecek"); goHome(); return; }
    if (DB.activeDid !== j.did && j.did !== "tek") { await sleep(rnd(1200, 2500)); nav("/dorf1.php?newdid=" + j.did); return; }
    // 7.44.7: son sayfadaki düğme önce YERİNDEN bulunur (içerikteki tek yeşil düğme), adı hangi dilde olursa olsun; adı sadece yardımcı
    const plain = pageKind() === "build" && !$("#troopSendForm, #confirmSendTroops, button.rallyPointConfirm") && !$('input[name="troop[t10]"]'), byPlace = plain && (j.step === "form" || j.step === "verify") ? $$("#build button, #build input[type=submit]").filter((x) => !(panel && panel.contains(x)) && !costsGold(x) && !/gold|purple|video|back|cancel|close/i.test(x.className) && /green|submit/i.test(x.className + " " + (x.type || "")) && (x.offsetParent !== null || x.getBoundingClientRect().width > 0)) : [];
    const goBt = byPlace && byPlace.length === 1 ? byPlace[0] : pageKind() === "build" && (j.step === "form" || j.step === "verify") ? $$("#build button, #build input[type=submit]").filter((x) => !(panel && panel.contains(x)) && !costsGold(x) && !/gold|purple|video|back|cancel/i.test(x.className)).find((x) => /göç et|göç|yerleş|settle|found|siedeln|gründen|köy kur/i.test(ctext(x) + " " + (x.value || ""))) : null;
    if (j.step === "verify") {
      if (goBt && now() - j.t < 9000) return;
      if (goBt) { const err = ctext($("#build .error, .errorMessage, .error, .alert") || document.createElement("i")).slice(0, 100); fail("Göç et düğmesi işlemedi" + (err ? ": " + err : ""), 5 * MIN); log("warn", "🏘️ Göç et düğmesine basıldı ama yerleşimciler çıkmadı" + (err ? ": " + err : "") + ". 5 dakika sonra yine denenecek"); goHome(); return; }
      if ($("#confirmSendTroops, button.rallyPointConfirm") && now() - j.t < 9000) return;
      if ($("#troopSendForm")) { const err = clean(($("#build .error, .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100); fail("Oyun kabul etmedi" + (err ? ": " + err : ""), 20 * MIN); log("warn", "🏘️ Yerleşimci gönderilemedi" + (err ? ": " + err : "")); return; }
      vset(j.did, (o) => { o.settleNote = "Yerleşimciler yolda → (" + j.x + "|" + j.y + ")"; o.settleSent = { x: j.x, y: j.y, t: now() }; o.settleTo = null; });
      setJob(null); log("ok", "🏘️ " + (DB.villages[j.did].name || j.did) + ": 3 yerleşimci (" + j.x + "|" + j.y + ") için yola çıktı!"); try { if (window.Notification && Notification.permission === "granted") new Notification("Betty: yerleşimciler yola çıktı!", { body: "Yeni köyün yeri (" + j.x + "|" + j.y + ")", tag: "betty-settle" }); } catch (e) { /* yok */ } return;
    }
    if (goBt) {
      const C = (clean($("#build").textContent || "").match(/-?\d+\s*\|\s*-?\d+/g) || []).filter((q) => { const [x, y] = q.split("|").map(Number); return !Object.values(DB.villages).some((v) => v.x === x && v.y === y); }); // sayfada (kendi köylerimiz dışında) koordinat yazıyorsa bizimki olmalı
      if (C.length && !C.some((q) => { const [x, y] = q.split("|").map(Number); return x === j.x && y === j.y; })) { fail("Sayfa başka bir yeri gösteriyor, gönderilmedi"); log("warn", "🏘️ Göç sayfası başka bir yeri gösteriyor (" + C[0] + "), gönderilmedi"); goHome(); return; }
      if (goBt.disabled || /disabled/.test(goBt.className)) { const w = ctext($("#build .error, .errorMessage, .error, .alert") || document.createElement("i")).slice(0, 100); fail("Göç et düğmesi kapalı" + (w ? ": " + w : ""), 5 * MIN); log("warn", "🏘️ Göç et düğmesi kapalı" + (w ? ": " + w : " (kaynak ya da kültür puanı eksik olabilir)") + ". 5 dakika sonra yine denenecek"); goHome(); return; }
      await sleep(rnd(900, 1800));
      mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now() }); });
      actMark(); goBt.click(); return;
    }
    const confirmBt = $("#confirmSendTroops, #troopSendForm button.rallyPointConfirm, button.rallyPointConfirm");
    if (confirmBt) {
      const val = (k) => { const e = $$('input[name="' + k + '"]').pop(); return e ? e.value : null; };
      if ((val("x") != null && val("x") !== "" && +val("x") !== j.x) || (val("y") != null && val("y") !== "" && +val("y") !== j.y)) { fail("Onay sayfası başka bir yeri gösteriyor, gönderilmedi"); goHome(); return; }
      await sleep(rnd(900, 1800));
      mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now() }); });
      actMark(); confirmBt.click(); return;
    }
    const sendForm = $("#troopSendForm") || ($('input[name="troop[t10]"]') || { closest: () => null }).closest("form");
    if (sendForm && pageKind() === "build") {
      await sleep(rnd(900, 1800));
      const inp = $('input[name="troop[t10]"]', sendForm);
      if (inp && homeOf(inp) > 0 && homeOf(inp) < 3) { fail("Evde 3 yerleşimci yok", 10 * MIN); goHome(); return; }
      if (inp && (+inp.value || 0) < 3) setVal(inp, 3);
      const xi = $('input[name="x"]', sendForm), yi = $('input[name="y"]', sendForm);
      if (xi && !xi.value) setVal(xi, j.x); if (yi && !yi.value) setVal(yi, j.y);
      const send = ($('button[type="submit"]#ok, button#btn_ok, button[type="submit"][name="ok"], button[type="submit"]:not([name="back"])', sendForm) || formBtn(sendForm));
      if (!send) { fail("Gönder düğmesi bulunamadı"); return; }
      if (j.step === "form" && now() - j.t > 4000) { const err = clean(($("#build .error, .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100); fail("Oyun kabul etmedi" + (err ? ": " + err : ""), 20 * MIN); log("warn", "🏘️ Yerleşimci: oyun kabul etmedi" + (err ? ": " + err : "")); goHome(); return; }
      mutate((d) => { Object.assign(d.run.job, { step: "form", t: now() }); });
      send.click(); return;
    }
    // Haritadaki kare: "Yeni köy kur" bağlantısı. 7.44.5: gerçek oyunda bu pencere sayfanın içinde hazır gelmez, ayrı istekle okunur
    const S = readStock(document, true); // köy kurmak 750'şer kaynak ister
    if (S && S.res.some((x) => x < 750)) { const e = etaMs([750, 750, 750, 750], Object.assign({}, DB.villages[j.did], { stock: S, stockAt: now() })), i = S.res.indexOf(Math.min.apply(null, S.res)); fail("750'şer kaynak bekleniyor (" + ["odun", "kil", "demir", "tahıl"][i] + " " + fmtN(S.res[i]) + ")", Math.max(MIN, Math.min(5 * MIN, e))); setJob(null); goHome(); return; }
    const isFound = (a) => /eventType=10\b|[?&]tt=2\b|found|settle|yeni köy|köy kur|gründen|fonder|fundar/i.test((a.getAttribute("href") || "") + " " + ctext(a)), pick = (R) => (R ? $$("a[href], a, button", R).filter((a) => !(panel && panel.contains(a))).find(isFound) : null);
    const inPage = () => $("#tileDetails") || $$(".dialog, .dialogWrapper, #dialogContent, [role=dialog]").find((x) => pick(x));
    let T = j.step === "map" ? await until(inPage, 7000) : await tileGet(j.x, j.y), a = pick(T);
    const off = (x) => !x || /disabled|inactive/.test(x.className) || (x.tagName === "A" && !x.getAttribute("href"));
    if (off(a) && j.step !== "map") { mutate((d) => { Object.assign(d.run.job, { step: "map", t: now() }); }); nav("/position_details.php?x=" + j.x + "&y=" + j.y); return; } // arka planda bulunamadı: haritadaki pencereden dene
    if (off(a)) {
      const why = (T ? ctext($(".option, .options, .detailImage", T) || T) : "pencere açılmadı").trim().slice(0, 90);
      fail("Kurulamıyor: " + why, 10 * MIN); log("warn", "🏘️ (" + j.x + "|" + j.y + ") için 'Yeni köy kur' açık değil: " + why); goHome(); return;
    }
    mutate((d) => { Object.assign(d.run.job, { step: "form", t: now() }); });
    const h = a.getAttribute("href") || ""; if (/^(https?:|\/)/.test(h)) nav(h); else a.click();
  }
  addTask({ id: "settle", name: "Yerleşimci gönderme", navigates: true, enabled: () => cfg().settleOn, due: settleDue, run: settleRun });

  // --- Kaynak gönderme: fazlasını başka köye (pazar yeri)
  // 7.45.5: mal vardığında karşı köyde ne olacak: şimdiki stok + yol boyunca kendi üretimi + yoldaki diğer mallar
  const wayH = (a, b) => (a && b && a.x != null && b.x != null ? dist(a, b) / ((({ 1: 16, 2: 12, 3: 24, 6: 16, 7: 20, 8: 14 })[tribe()] || 16) * SPEED) : 0.5); // tüccarın yolu (saat)
  function landStock(T, from) {
    const s = T.stock, way = wayH(from, T);
    const h = Math.min(4, Math.max(0, now() - (T.stockAt || now())) / (60 * MIN)) + way, cap = [s.wh, s.wh, s.wh, s.gr], inc = (T.incoming || []).filter((x) => x.at > now()).reduce((a, x) => a.map((n, i) => n + (x.res[i] || 0)), [0, 0, 0, 0]);
    return s.res.map((x, i) => Math.max(0, Math.min(cap[i], x + (((s.prod || [])[i]) || 0) * h) + inc[i]));
  }
  // Yeni köy hazırlığında kalan toplam ihtiyaç: Köşk/Saray seviyeleri + basılacak yerleşimciler + köy kurma bedeli (750'şer). Bundan fazlası yollanmaz
  function prepRest(T) {
    const P = prepOf(T), C = (UNITS[10] || {}).c; if (!P || P.st === "ok" || !C) return null;
    const lv = Math.max(rawLv(T, 26), rawLv(T, 25)), done = (goals(T).find((g) => g.u === 10) || {}).done || 0, n = [750, 750, 750, 750];
    for (let to = lv + 1; to <= (P.L || 10); to++) costOf(P.gid || 25, to).forEach((x, i) => { n[i] += x; });
    return n.map((x, i) => Math.ceil((x + C[i] * Math.max(0, 3 - done)) * 1.05));
  }
  function shipPlan(v, did) {
    const c = cfg(); const T = DB.villages[arguments[2] || shipTarget(v, did)];
    if (!T || !v.stock) return null;
    const s = v.stock, keep = !v.shipTo && did !== c.hubDid && youngV(v) ? 0.55 : Math.max(0, Math.min(95, hmFirst() === T && v !== T ? 3 : DB.run.prep && DB.run.prep.st !== "ok" && DB.villages[DB.run.prep.did] === T && (did !== c.hubDid || hubFull()) /* 7.50.6 (kullanıcı 26.12): başkentin Ahır sırası doluysa malı boşta yatmaz, hazırlanan ya da büyüyen köye gider */ ? Math.min(10, c.shipKeep) : (did !== c.hubDid || hubFull()) && youngV(T) ? Math.min(15, c.shipKeep) : c.shipKeep)) / 100;
    const cap = [s.wh, s.wh, s.wh, s.gr];
    const cr = celCan(v) && (v.celNext || 0) < now() + 2 * 60 * MIN && (v.celEnds || 0) < now() + 2 * 60 * MIN ? CELC[celOf(v)] : null; // sıradaki kutlamanın kaynağı yollanmaz
    let send = s.res.map((r, i) => Math.max(0, Math.floor(r - Math.max(keep * cap[i], cr ? cr[i] : 0))));
    if (T.stock) { const tc = [T.stock.wh, T.stock.wh, T.stock.wh, T.stock.gr], L = landStock(T, v), N = prepRest(T); send = send.map((n, i) => Math.max(0, Math.min(n, Math.floor(tc[i] * (!N && T !== DB.villages[c.hubDid] && youngV(T) ? 0.7 : 0.95) - L[i]), N ? N[i] - L[i] : Infinity))); }
    const pr = !!prepRest(T), have = s.res.map((x) => Math.floor(x / 100) * 100);
    send = send.map((n, i) => pr ? Math.min(have[i], Math.ceil(n / 100) * 100) : Math.floor(n / 100) * 100);
    return send.reduce((a, b) => a + b, 0) >= (pr ? 200 : c.shipMin) ? send : null; // hazırlıkta az eksik de tamamlanır
  }
  function shipDue() {
    if (job() && job().type === "ship") return 0;
    if (!cfg().shipOn) return Infinity;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (shipTarget(v, did) && lvOf(villageState(v), 17) >= 1 && shipPlan(v, did)) s = Math.min(s, v.shipNext || 0); }
    return s;
  }
  const resBoxes = () => {
    const root = $("#build") || document; const vis = (e) => !!e && e.offsetParent !== null;
    for (const set of [["lumber", "clay", "iron", "crop"].map((n) => 'input[name="' + n + '"]'), [1, 2, 3, 4].map((i) => 'input[name="r' + i + '"]'), [1, 2, 3, 4].map((i) => "input#r" + i)]) { const e = set.map((q) => $(q, root)); if (e.every(vis)) return e; }
    return null;
  };
  // "8 tüccar gerekiyor, 6 boşta" gibi hatadan taşınabilecek oranı çıkarır
  const merchShort = (er) => { if (!/merchant|händler|tüccar|marchand|mercad|mercant/i.test(er)) return 0; const n = (er.match(/\d+/g) || []).map(Number); if (n.length < 2) return 0; const hi = Math.max(n[0], n[1]), lo = Math.min(n[0], n[1]); return lo > 0 && lo < hi ? (lo / hi) * 0.97 : 0; };
  const pageErr = () => clean(($("#build .error, #build .errorMessage") || {}).textContent || "").trim().slice(0, 100);
  async function shipRun() {
    let j = job();
    if (!j) {
      const did = pickVillage("shipNext", (v, d) => shipTarget(v, d) && lvOf(villageState(v), 17) >= 1 && !!shipPlan(v, d)); if (!did) return;
      j = { type: "ship", did, to: shipTarget(DB.villages[did], did), step: "go", t: now(), c: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const v = DB.villages[j.did] || {}, T = DB.villages[j.to] || {};
    const fail = (why, w) => { vset(j.did, (o) => { o.shipNext = now() + (w || 20 * MIN); o.shipNote = why; }); setJob(null); };
    if (j.c > 6) { fail("İş uzadı"); return; }
    if (j.step === "sent") {
      // 7.32.3: mal gittikten sonra kutular dolu kaldığı için oyun KALAN tüccara bakıp "yetmiyor" yazıyor. Yazıya değil depoya bak: mal eksildiyse gitmiştir.
      const s1 = readStock(document, true), sum = (a) => a.reduce((x, n) => x + n, 0);
      const gone = !!(j.s0 && s1 && sum(j.s0) - sum(s1.res) >= sum(j.res) * 0.5);
      { let er = pageKind() === "build" ? clean(($("#build .error, #build .errorMessage") || {}).textContent || "").trim().slice(0, 100) : "";
        if (gone) er = "";
        else if (er && !j.chk && j.s0) { mutate((d) => { Object.assign(d.run.job, { chk: 1, er, c: 0, t: now() }); }); await sleep(rnd(1200, 2200)); nav("/build.php?gid=17&t=5"); return; }
        else if (j.chk) er = j.er || er;
        const mr = merchShort(er);
        if (mr && !j.scaled) { const res = j.res.map((n) => Math.floor(n * mr / 100) * 100); if (res.reduce((a, c) => a + c, 0) >= 100) { setJob({ type: "ship", did: j.did, to: j.to, step: "go", t: now(), c: 0, fixed: res, scaled: 1, route: j.route }); log("info", "🐫 Tüccar yetmedi (" + er + "): eldeki tüccarla taşınabilen kadarı yollanıyor"); return; } }
        if (/merchant|händler|tüccar|marchand|mercad|mercant/i.test(er) && (er.match(/\d+/g) || []).some((x) => +x === 0)) { fail("Tüccarların hepsi yolda, dönünce gönderilecek", 12 * MIN); log("info", "🐫 " + (v.name || j.did) + ": tüccarların hepsi yolda, 12 dk sonra tekrar bakılacak"); goHome(); return; }
        if (er) { fail("Oyun kabul etmedi: " + er); log("warn", "🐫 Gönderilemedi: " + er); goHome(); return; } }
      vset(j.did, (o) => { if (j.route != null && o.routes && o.routes[j.route]) o.routes[j.route].note = clock(now()) + ": " + j.res.map(fmtN).join("/") + " gönderildi"; else { o.shipNext = now() + (youngV(T) || (DB.run.prep && DB.run.prep.did === j.to) ? Math.min(5, cfg().shipEvery) : cfg().shipEvery) * MIN; o.shipNote = "Gönderildi: " + j.res.map(fmtN).join("/") + " → " + (T.name || j.to); } });
      vset(j.to, (o) => { o.incoming = (o.incoming || []).filter((x) => x.at > now()).concat([{ res: j.res, at: now() + Math.min(60, 5 + 120 * wayH(v, T)) * MIN }]); });
      setJob(null); log("ok", "🐫 " + (v.name || j.did) + " → " + (T.name || j.to) + ": " + j.res.map(fmtN).join(" / ")); goHome(); return;
    }
    if (DB.activeDid !== j.did && j.did !== "tek") { await sleep(rnd(1200, 2500)); nav("/dorf1.php?newdid=" + j.did); return; }
    const u = new URL(location.href);
    if (pageKind() !== "build" || (buildPageInfo() || {}).gid !== 17 || u.searchParams.get("t") !== "5") { await sleep(rnd(1200, 2500)); nav("/build.php?gid=17&t=5" + (T.x != null ? "&x=" + T.x + "&y=" + T.y : "")); return; }
    await sleep(rnd(1200, 2200));
    let plan = shipPlan(Object.assign({}, v, { stock: readStock(document, true) || v.stock }), j.did, j.to);
    if (j.fixed) { const s0 = readStock(document, true) || v.stock; plan = j.fixed.map((n, i) => Math.floor(Math.min(n, s0 ? s0.res[i] : n) / 100) * 100); if (plan.reduce((a, c) => a + c, 0) < 100) plan = null; }
    { const mf = merchantsFree(), k = Math.max(0, Math.min(90, cfg().merchKeep)); if (plan && mf && mf.total && mf.free <= Math.floor(mf.total * k / 100)) { fail("Tüccarların %" + k + "'i evde kalsın (" + mf.free + "/" + mf.total + " boşta)", 30 * MIN); goHome(); return; } }
    if (!plan) { fail("Gönderilecek fazla yok", cfg().shipEvery * MIN); goHome(); return; }
    const boxes = resBoxes(); if (!boxes) { fail("Pazar yeri kutuları bulunamadı", tryW("ship" + j.did, 20 * MIN)); log("warn", "🐫 Pazar yeri kutuları bulunamadı"); goHome(); return; }
    // hedef: önce oyunun köy arama kutusu, olmazsa X/Y
    const root = $("#build") || document;
    const search = $(".targetSelection label.search input, .targetSelection input:not([name])", root);
    let ok = false;
    // oyunun resmi bağlantısı koordinatı zaten doldurdu mu?
    { const xi = $('input[name="x"]', root), yi = $('input[name="y"]', root); if (xi && yi && +xi.value === T.x && +yi.value === T.y && String(xi.value).trim() !== "") ok = true; }
    if (!ok && search && T.name) {
      setVal(search, T.name); search.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      for (let i = 0; i < 10 && !ok; i++) {
        await sleep(400);
        const hit = $$(".autoCompleteResult", root).find((r) => { const m = clean(($(".coordinates", r) || {}).textContent || "").match(/(-?\d+)\s*\|\s*(-?\d+)/); return m && +m[1] === T.x && +m[2] === T.y; });
        if (hit) { for (const ty of ["mousedown", "mouseup", "click"]) hit.dispatchEvent(new MouseEvent(ty, { bubbles: true })); ok = true; }
      }
    }
    if (!ok) {
      const xi = $('input[name="x"]', root), yi = $('input[name="y"]', root);
      if (!xi || !yi || T.x == null) { fail("Hedef köy seçilemedi"); log("warn", "🐫 Hedef köy seçilemedi"); goHome(); return; }
      setVal(xi, T.x); setVal(yi, T.y); for (const e of [xi, yi]) e.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    }
    await sleep(rnd(800, 1500));
    for (let i = 0; i < 4; i++) { setVal(boxes[i], plan[i] || ""); await sleep(rnd(200, 500)); }
    await sleep(rnd(800, 1500));
    let send = $("#enabledButton:not(.gold), button.send:not(.gold)", root) || $$('button[type="submit"]:not(.gold), button.green:not(.gold)', boxes[0].closest("form") || root).find((b) => !b.disabled && !costsGold(b));
    if (!send || send.disabled) {
      // tüccar yetmiyor olabilir: miktarı yarıya indir, bir kez dene
      const half = plan.map((n) => Math.floor(n / 200) * 100);
      for (let i = 0; i < 4; i++) setVal(boxes[i], half[i] || "");
      await sleep(rnd(800, 1500));
      send = $("#enabledButton:not(.gold), button.send:not(.gold)", root);
      if (!send || send.disabled) { fail("Gönder düğmesi kapalı (tüccar yok ya da hedef seçilmedi)"); log("warn", "🐫 Gönder düğmesi kapalı"); goHome(); return; }
      plan.splice(0, 4, ...half);
    }
    mutate((d) => { Object.assign(d.run.job, { step: "sent", t: now(), res: plan.slice(), s0: (readStock(document, true) || {}).res || null, chk: 0 }); });
    actMark(); send.click();
    for (let i = 0; i < 8; i++) { await sleep(400); const b = $(".dialogWrapper button.green, #dialogContent button.green, .modal button.green"); if (b && !b.disabled && !costsGold(b)) { await sleep(rnd(500, 1000)); b.click(); break; } }
  }
  addTask({ id: "ship", name: "Kaynak gönderme", navigates: true, enabled: () => cfg().shipOn, due: shipDue, run: shipRun });

  // --- Görünüm: köyün GENİŞLE ekranı
  function viewExp(b) {
    const did = ui.vdid; const v = DB.villages[did];
    if (!v) { ui.view = "vil"; return viewVillages(b); }
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Geri"), () => { ui.view = "vil"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "🏘️ " + (v.name || did) + (v.x != null ? " (" + v.x + "|" + v.y + ")" : "")));
    const cpv = cpDaily(v), cpa = cpDailyAll(), cp = DB.run.cp;
    b.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin:0 4px 10px", "Kültür puanı: bu köy ~" + cpv + "/gün, hepsi ~" + cpa + "/gün (binalardan tahmini)" + (cp ? " · oyunda " + fmtN(cp.now) + " / " + fmtN(cp.need) : "")));
    const box = (title) => { b.appendChild(sec(title)); const d = el("div", "padding:10px;margin-bottom:8px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f;font-size:12px;color:#cbd5e1"); b.appendChild(d); return d; };
    const chip = (txt, bg, fn) => tap(el("div", "display:inline-block;padding:7px 11px;margin:6px 6px 0 0;border-radius:10px;font-weight:700;font-size:12px;background:" + bg, txt), fn);
    // kaynak gönderme
    const s1 = box("🐫 FAZLASINI BAŞKA KÖYE GÖNDER");
    const others = (DB.order || Object.keys(DB.villages)).filter((d) => d !== did && DB.villages[d]);
    s1.appendChild(el("div", "white-space:pre-line", "Hedef: " + (v.shipTo && DB.villages[v.shipTo] ? DB.villages[v.shipTo].name : "yok") + " · Depoda %" + cfg().shipKeep + " kalsın, en az " + fmtN(cfg().shipMin) + " olunca gönder" + (lvOf(villageState(v), 17) ? "" : "\n⚠ Bu köyde Pazar Yeri yok") + (v.shipNote ? "\n" + v.shipNote : "") + (cfg().shipOn ? "" : "\n⚠ Ayarlar → Genişleme → Kaynak gönderme kapalı")));
    s1.appendChild(chip("Yok", v.shipTo ? "#334155" : "#0369a1", () => { vset(did, (o) => { o.shipTo = null; }); render(); }));
    for (const d of others) s1.appendChild(chip(DB.villages[d].name || d, v.shipTo === d ? "#0369a1" : "#334155", () => { vset(did, (o) => { o.shipTo = d; o.shipNext = 0; }); log("info", (v.name || did) + ": fazlası " + (DB.villages[d].name || d) + " köyüne gidecek"); render(); }));
    // yerleşimci
    const s2 = box("🏘️ YERLEŞİMCİ");
    const sh = settlersHome(v);
    s2.appendChild(el("div", "white-space:pre-line", "Hedef: " + (v.settleTo ? "(" + v.settleTo.x + "|" + v.settleTo.y + ")" : "yok") + " · evde " + sh + "/3 yerleşimci" + (v.settleNote ? "\n" + v.settleNote : "") + (cfg().settleOn ? "" : "\n⚠ Ayarlar → Genişleme → Yerleşimci gönderme kapalı") + "\n3 yerleşimci evde olunca hedefe gönderir. Kültür puanı yetmiyorsa oyun izin vermez, Betty 15 dk sonra tekrar dener."));
    s2.appendChild(chip("Koordinat yaz", "#334155", () => { const a = prompt("Yeni köyün yeri (x|y)", v.settleTo ? v.settleTo.x + "|" + v.settleTo.y : ""); const m = a && clean(a).match(/(-?\d+)\D+(-?\d+)/); if (m) { setSettle(did, +m[1], +m[2]); askName(+m[1], +m[2]); render(); } }));
    { const Q = newPlace(), W = DB.run.newName; if (Q) s2.appendChild(chip("🏷️ " + (W && W.name ? W.name : "Köyün adını yaz"), "#6d28d9", () => askName(Q.x, Q.y))); }
    if (v.settleTo) s2.appendChild(chip("Hedefi sil", "#7f1d1d", () => { vset(did, (o) => { o.settleTo = null; }); render(); }));
    // 7.10: merkez köy, baskınla çekme, bitir-yık, turnuva alanı
    const s7 = box("🏛️ MERKEZ KÖY");
    const hub = cfg().hubDid && DB.villages[cfg().hubDid] ? cfg().hubDid : "";
    s7.appendChild(el("div", "white-space:pre-line", hub === did ? "Bu köy MERKEZ. Gönderim hedefi seçilmemiş bütün köyler fazlasını buraya yollar (Kaynak gönderme açıksa). Tüccarların %" + cfg().merchKeep + "'i evde kalır." : "Merkez: " + (hub ? DB.villages[hub].name || hub : "yok")));
    s7.appendChild(chip(hub === did ? "Merkezi kaldır" : "Bu köyü merkez yap", hub === did ? "#7f1d1d" : "#0369a1", () => { setCfg("hubDid", hub === did ? "" : did); log("info", hub === did ? "Merkez köy kaldırıldı" : (v.name || did) + " merkez köy oldu"); render(); }));
    const s8 = box("🧲 BASKINLA KAYNAK ÇEKME");
    s8.appendChild(el("div", "white-space:pre-line", "Bu köyün kaynağını hangi köy baskınla çeksin? Depo %" + cfg().pullFill + " dolunca, en az " + fmtN(cfg().pullMin) + " alınabilecek kaynak varsa gönderir. Bu köydeki askerler kaçar, kaynak eğitime yatırılmaz." + (v.pullNote ? "\n" + v.pullNote : "") + (cfg().pullOn ? "" : "\n⚠ Ayarlar → Genişleme → Baskınla kaynak çekme kapalı") + (cfg().evOn ? "" : "\n⚠ Ayarlar → Kaçış → Askerleri kaçır da açık olmalı")));
    s8.appendChild(chip("Yok (tüccar)", v.pullBy ? "#334155" : "#0369a1", () => { vset(did, (o) => { o.pullBy = null; }); render(); }));
    for (const d of others) s8.appendChild(chip(DB.villages[d].name || d, v.pullBy === d ? "#0369a1" : "#334155", () => { vset(did, (o) => { o.pullBy = d; o.pullNext = 0; }); log("info", (v.name || did) + ": kaynağını " + (DB.villages[d].name || d) + " baskınla çekecek"); render(); }));
    const s9 = box("🏚️ BİTİR VE YIK");
    const fdU = goals(v).filter((g) => UNITS[g.u] && g.u <= 8);
    s9.appendChild(el("div", "white-space:pre-line", "Asker hedeflerindeki bütün birlikler araştırılır, demircide 20'ye çıkarılır. Sonra Ana Bina'dan (en az 10) önce Demirci, sonra Akademi yıkılır; yerine " + (v.fdBuild === "wh" ? "Depo" : "Ambar") + " kurulur. Kışla, Ahır, Atölye ve Turnuva Alanı asla yıkılmaz.\nBirlikler: " + (fdU.length ? fdU.map((g) => uName(g.u) + " " + ((v.smithLv || {})[g.u] || 0) + "/20" + ((v.resOk || {})[g.u] || UNITS[g.u].noRes ? "" : " (araştırma?)")).join(", ") : "hedef yok") + (v.fdNote ? "\n" + v.fdNote : "") + (v.fdDone && v.fdDone[13] ? "\n✓ Demirci yıkıldı" : "") + (v.fdDone && v.fdDone[22] ? "\n✓ Akademi yıkıldı" : "") + (cfg().fdOn ? "" : "\n⚠ Ayarlar → Genişleme → Bitir ve yık kapalı")));
    s9.appendChild(chip(v.fdOn ? "Bu köyde AÇIK" : "Bu köyde kapalı", v.fdOn ? "#16a34a" : "#475569", () => { if (!v.fdOn && !confirm((v.name || did) + ": iş bitince Demirci ve Akademi YIKILACAK. Emin misin?")) return; vset(did, (o) => { o.fdOn = !o.fdOn; o.fdNext = 0; }); render(); }));
    s9.appendChild(chip("Yerine: Ambar", v.fdBuild !== "wh" ? "#0369a1" : "#334155", () => { vset(did, (o) => { o.fdBuild = "gr"; }); render(); }));
    s9.appendChild(chip("Yerine: Depo", v.fdBuild === "wh" ? "#0369a1" : "#334155", () => { vset(did, (o) => { o.fdBuild = "wh"; }); render(); }));
    routeBox(b, did, v, box, chip);
    const s10 = box("🏇 ORDU BİNALARI");
    { const S9 = villageState(v), q = Math.max(0, ((v.qEnd || {})[20] || 0) - now()); s10.appendChild(el("div", "white-space:pre-line", "Yağması açık köylerde sırayla: Toplanma Noktası 20 · Ahır 20 · sonra Kışla 20 · 20 kareden uzağa yağma varsa Turnuva Alanı.\nŞu an: Toplanma Noktası " + lvOf(S9, 16) + ", Ahır " + lvOf(S9, 20) + ", Kışla " + lvOf(S9, 19) + ", Turnuva Alanı " + lvOf(S9, 14) + (q ? "\nAhır sırası: " + dur(q) : "") + (v.raidOn ? "" : "\n⚠ Bu köyde yağma kapalı"))); }
    // kutlama
    const s4 = box("🎉 KUTLAMA (Belediye)");
    const thl = lvOf(villageState(v), 24);
    s4.appendChild(el("div", "white-space:pre-line", "Belediye seviyesi: " + (thl || "yok") + " · küçük kutlama 1. seviyeden, büyük 10. seviyeden" + (v.celNote ? "\n" + v.celNote : "")));
    for (const [k, t] of [["auto", "🤖 Otomatik"], [null, "Kapalı"], ["small", "Küçük, sürekli"], ["great", "Büyük, sürekli"]]) s4.appendChild(chip(t, (v.cel === undefined ? "auto" : v.cel) === k ? "#0369a1" : "#334155", () => { vset(did, (o) => { o.cel = k; o.celNext = 0; }); log("info", (v.name || did) + ": kutlama " + t.toLowerCase()); render(); }));
    // vadi bulucu (7.28: kendi ekranı)
    const s3 = box("🌾 BOŞ KÖY YERİ BUL");
    s3.appendChild(el("div", "", "15'lik, 9'luk, 7'lik, 4-4-4-6: çevredeki bütün boş yerler, vaha tahıl bonusuyla."));
    s3.appendChild(chip("Aç", "#15803d", () => { ui.view = "find"; render(); }));
  }
  function viewFind(b) {
    const ds = prepVils(), did = DB.villages[ui.vdid] ? ui.vdid : ds[ds.length - 1], v = DB.villages[did]; if (!v) { ui.view = "home"; return viewHome(b); }
    const chip = (txt, on, fn, bg) => tap(el("div", "display:inline-block;padding:8px 12px;margin:6px 6px 0 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (bg || (on ? "#0369a1" : "#334155")), txt), fn);
    b.appendChild(chip("‹ Geri", 0, () => { ui.view = "home"; ui.vdid = null; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:10px 4px 2px", "🌾 Boş köy yeri bul"));
    if (ds.length > 1) { const w = el("div", ""); w.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 4px 0", "Hangi köyün çevresi?")); for (const d of ds) w.appendChild(chip(DB.villages[d].name || d, d === did, () => { ui.vdid = d; render(); })); b.appendChild(w); }
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:10px 4px 0", "Kaç kare uzağa kadar?"));
    const w1 = el("div", ""); for (const R of [10, 20, 30, 40]) w1.appendChild(chip(String(R), cfg().findR === R, () => { setCfg("findR", R); render(); })); b.appendChild(w1);
    b.appendChild(FIND.busy ? el("div", "margin:10px 4px;font-weight:700;color:#fbbf24", FIND.msg) : btn("🔍 TARA", "#15803d", () => { if (v.x != null) findValleys(v, Math.min(40, cfg().findR)); }, "margin-top:10px"));
    if (!FIND.busy && FIND.msg) b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:8px 4px 0", FIND.msg));
    if (!FIND.list.length) return;
    const F = [["all", "Hepsi", () => true], ["15", "15'lik", (a) => a.crop === 15], ["9", "9'luk", (a) => a.crop === 9], ["7", "7'lik", (a) => a.crop === 7], ["446", "4-4-4-6", (a) => a.f === 3], ["6", "Diğer 6'lık", (a) => a.crop === 6 && a.f !== 3]];
    const w2 = el("div", "margin-top:8px"); for (const [k, t, fn] of F) w2.appendChild(chip(t + " (" + FIND.list.filter(fn).length + ")", (ui.ff || "all") === k, () => { ui.ff = k; ui.fn = 0; render(); })); b.appendChild(w2);
    const w3 = el("div", ""); w3.appendChild(chip("Önce bonusu yüksek", !ui.fd, () => { ui.fd = 0; render(); })); w3.appendChild(chip("Önce yakın", !!ui.fd, () => { ui.fd = 1; render(); })); b.appendChild(w3);
    const L = FIND.list.filter((F.find((x) => x[0] === (ui.ff || "all")) || F[0])[2]).sort((p, q) => ui.fd ? p.d - q.d : (q.crop - p.crop) || (q.bonus - p.bonus) || (p.d - q.d)), n = 30 + (ui.fn || 0), T = settleOf(did).settleTo;
    for (const a of L.slice(0, n)) {
      const on = T && T.x === a.x && T.y === a.y, r = el("div", "display:flex;align-items:center;gap:8px;padding:9px 10px;margin-top:6px;border-radius:10px;background:#0b1220;border:1px solid " + (on ? "#22c55e" : "#1e3a5f")), t = el("div", "flex:1;min-width:0;font-size:13px;line-height:1.45");
      t.appendChild(el("div", "font-weight:800;color:" + (a.crop === 15 ? "#fde68a" : a.crop === 9 ? "#86efac" : "#e2e8f0"), (a.crop >= 9 ? "🌾 " + a.crop + (a.crop === 15 ? "'lik" : "'luk") : (FTYPE[a.f] || [a.crop]).join("-")) + "  (" + a.x + "|" + a.y + ")"));
      t.appendChild(el("div", "color:#94a3b8;font-size:12px", a.d + " kare" + (a.bonus ? " · tahıl +%" + a.bonus + " [" + a.oases.join(" ") + "]" : " · tahıl vahası yok")));
      r.appendChild(t);
      r.appendChild(tap(el("div", "flex:none;padding:8px 11px;border-radius:8px;font-weight:700;font-size:12px;background:" + (on ? "#15803d" : "#334155"), on ? "✔ HEDEF" : "HEDEF"), () => { if (on || confirm("Yeni köy (" + a.x + "|" + a.y + ") yerine kurulsun mu?\n\n3 yerleşimci hazır ve kültür puanı yetince Betty yollar.")) { if (on) vset(settleDid(did), (o) => { o.settleTo = null; }); else { setSettle(did, a.x, a.y); askName(a.x, a.y); } render(); } }));
      b.appendChild(r);
    }
    if (L.length > n) b.appendChild(chip("Daha göster (" + (L.length - n) + ")", 0, () => { ui.fn = (ui.fn || 0) + 30; render(); }));
    b.appendChild(el("div", "font-size:12px;color:#64748b;margin:10px 4px", "Tahıl bonusu: çevresindeki (±3 kare) en iyi 3 tahıl vahası. * = vaha başkasında."));
  }
  // 7.28: hedef, yerleşimciyi hazırlayan köye yazılır (hazırlık köyü ya da en son köy). Hedef seçmek tek başına asker/inşaat başlatmaz
  const settleDid = (did) => { const P = DB.run.prep, d = P && DB.villages[P.did] ? P.did : prepVils().pop(); return !cfg().prepOn || !d || settlersHome(DB.villages[did] || {}) >= 3 ? did : d; };
  const settleOf = (did) => DB.villages[settleDid(did)] || {};
  // 7.44.8: YENİ KÖYÜN ADI. Yer seçilirken sorulur, köy kurulunca Betty adını oyunda kendisi değiştirir
  const newPlace = () => { for (const d in DB.villages) { const v = DB.villages[d]; if (v.settleTo) return v.settleTo; if (v.settleSent && now() - v.settleSent.t < 48 * 60 * MIN) return v.settleSent; } return null; };
  function askName(x, y) {
    const W = DB.run.newName, old = W && W.x === x && W.y === y ? W.name : "", a = prompt("Yeni köyün adı ne olsun? (" + x + "|" + y + ")\nBoş bırakırsan oyunun verdiği ad kalır.", old); if (a == null) return;
    const nm = clean(a).replace(/[<>"&]/g, "").replace(/\s+/g, " ").trim().slice(0, 20); mutate((d) => { d.run.newName = nm ? { x, y, name: nm, n: 0, next: 0 } : null; }); if (nm) log("info", "🏷️ (" + x + "|" + y + ") kurulunca adı " + nm + " olacak"); render();
  }
  const nameVil = () => { const W = DB.run.newName; return W ? Object.keys(DB.villages).find((d) => d !== "tek" && DB.villages[d].x === W.x && DB.villages[d].y === W.y) : null; };
  function nameDue() {
    // yeni köy kuruldu mu? (haber)
    for (const d in DB.villages) { const q = DB.villages[d].settleSent; if (!q || q.ok) continue; const nd = Object.keys(DB.villages).find((k) => k !== "tek" && DB.villages[k].x === q.x && DB.villages[k].y === q.y); if (!nd) continue;
      vset(d, (o) => { o.settleSent.ok = now(); }); log("ok", "🎉 Yeni köy kuruldu: (" + q.x + "|" + q.y + ")"); try { if (window.Notification && Notification.permission === "granted") new Notification("Betty: yeni köy kuruldu! 🎉", { body: "(" + q.x + "|" + q.y + ")", tag: "betty-newvil" }); } catch (e) { /* yok */ } beep(3); }
    const W = DB.run.newName; if (!W) return Infinity; const did = nameVil(); if (!did) return Infinity;
    if ((DB.villages[did].name || "") === W.name) { mutate((d) => { d.run.newName = null; }); if (W.n) log("ok", "🏷️ Köyün adı değişti: " + W.name + " (" + W.x + "|" + W.y + ")"); return Infinity; }
    if (W.n >= 5) { mutate((d) => { d.run.newName = null; }); log("warn", "🏷️ Köyün adı değiştirilemedi: " + W.name + ". Oyunda köy adının yanındaki kalemden elle yazabilirsin"); return Infinity; }
    return W.next || 0;
  }
  async function nameRun() {
    const W = DB.run.newName, did = nameVil(); if (!W || !did || job()) return;
    if (DB.activeDid !== did || now() - PAGE_AT > 2 * MIN) { if ((W.go || 0) >= 4) { mutate((d) => { d.run.newName.go = 0; d.run.newName.n = (W.n || 0) + 1; d.run.newName.next = now() + 5 * MIN; }); return; } mutate((d) => { d.run.newName.go = (W.go || 0) + 1; }); await sleep(rnd(800, 1600)); nav("/dorf1.php?newdid=" + did); return; }
    await sleep(rnd(1000, 1800));
    const cur = (DB.villages[did].name || "").toLowerCase(), norm = (e) => clean(e.value || "").replace(/\s+/g, " ").trim().toLowerCase();
    const inp = $("#sidebarBoxActiveVillage input, #villageName input, input.villageInput") || $$("input").find((e) => !(panel && panel.contains(e)) && (!e.type || e.type === "text") && cur && norm(e) === cur && !e.closest("#content, .contentContainer, #build"));
    mutate((d) => { const w = d.run.newName; w.n = (w.n || 0) + 1; w.go = 0; w.next = now() + 25000; });
    if (!inp || norm(inp) !== cur) { mutate((d) => { d.run.newName.next = now() + 3 * MIN; }); return; } // kutu bu köyün adını göstermiyorsa dokunma
    inp.click(); inp.focus(); await sleep(400); setVal(inp, W.name.slice(0, inp.maxLength > 0 ? inp.maxLength : 20)); await sleep(rnd(500, 900));
    const box = inp.closest("form") || inp.parentElement, bt = box && $$("button, input[type=submit]", box).find((x) => !x.disabled && !costsGold(x) && !/gold|cancel|close/i.test(x.className) && (x.offsetParent !== null || x.getBoundingClientRect().width > 0));
    if (bt) bt.click();
    else { for (const t of ["keydown", "keypress", "keyup"]) inp.dispatchEvent(new KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true })); await sleep(500); inp.blur(); }
    actMark(); await sleep(2500); goHome("fields");
  }
  addTask({ id: "vname", name: "Yeni köyün adı", navigates: true, enabled: () => true, due: () => (job() ? Infinity : nameDue()), run: nameRun });
  function setSettle(did0, x, y) {
    const did = settleDid(did0);
    vset(did, (o) => {
      o.settleTo = { x, y }; o.settleNext = 0; o.settleNote = "";
      o.goals = o.goals || [];
      if (!cfg().prepOn && !o.goals.some((g) => g.u === 10 && (!g.n || (g.done || 0) < g.n))) o.goals.push({ u: 10, n: 3, done: 0 });
    });
    log("info", "🏘️ Yeni köyün yeri seçildi: (" + x + "|" + y + "). Yerleşimcileri " + (DB.villages[did].name || did) + " yollayacak");
  }

  // ================================================================== AŞAMA 5: KAHRAMAN, KUTLAMA, SALDIRI UYARISI
  // --- Kahraman: üst çubuktan durum
  let HUD = null, hudAt = 0;
  async function heroPoll() {
    if (now() - hudAt < 3 * MIN) return; hudAt = now();
    try { const r = await fetch("/api/v1/hero/dataForHUD", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }); const d = r.ok ? await r.json() : null; if (d && typeof d.health === "number") HUD = { health: Math.round(d.health), dead: !!d.healthStatus && !/alive/i.test(d.healthStatus), home: /heroHome/i.test(d.statusInlineIcon || ""), icon: !!d.statusInlineIcon, level: +d.level || undefined, lvUp: !!d.levelUp }; } catch (e) { /* sonra */ }
  }
  function readHero() {
    const h = readHeroBar(); if (!HUD) return h;
    const o = h || { adv: 0, at: now() }; o.health = HUD.health; o.dead = HUD.dead || !!(h && h.dead); if (HUD.icon) o.home = HUD.home && !(h && h.home === false); if (HUD.level) o.level = HUD.level; o.lvUp = o.lvUp || HUD.lvUp;
    if (!(o.adv > 0)) { const a = $$('a[href*="/hero/adventures"]').map((x) => num(x.textContent)).find((n) => n > 0); if (a) o.adv = a; }
    return o;
  }
  function readHeroBar() {
    const r = $("#topBarHero"); if (!r) return null;
    const h = { home: null, health: null, adv: null, dead: !!$(".heroStatus .heroDead, [class*='heroDead']", r), at: now() };
    if ($('.heroHome, [class*="heroHome"]', r)) h.home = true;
    else if ($('[class*="heroRunning"], [class*="heroDead"], [class*="heroReviv"], [class*="heroRegenerat"]', r)) h.home = false;
    const hp = $('.health, [class*="health"]', r);
    if (hp) { const bar = $('[style*="width"]', hp); const v = bar ? parseFloat(bar.style.width) : num(hp.getAttribute("title") || hp.textContent); if (v != null && !isNaN(v) && v >= 0 && v <= 100) h.health = Math.round(v); }
    const a = $("a.adventure, .adventure", r);
    if (a) h.adv = num((($('.content, [class*="speechBubble"], [class*="count"]', a) || {}).textContent) || "") || 0;
    h.lvUp = !!$("i.levelUp.show", r);
    const lv = $('.level, [class*="level"]', r); if (lv) { const n = num(lv.textContent); if (n > 0 && n < 200) h.level = n; }
    return h;
  }

  // 7.38: macerada gerçekte ne kadar can gittiğini öğrenir; zırhsız, zayıf kahraman ölmeyeceği kadar canı yoksa evde bekler
  function advNeed(h) {
    const mn = cfg().advMinHp || 40, L = DB.run.advLoss || [];
    return L.length ? Math.max(mn, Math.min(90, Math.ceil(Math.max(...L) * 1.5) + 10)) : Math.max(mn, (h && h.level != null ? h.level : 0) < 5 ? 60 : mn);
  }
  function advWatch() {
    const h = DB.run.hero, A = DB.run.advHp; if (!A || !h) return;
    if (h.dead) { mutate((d) => { d.run.advHp = null; d.run.advLoss = [A.hp].concat(d.run.advLoss || []).slice(0, 5); }); return; }
    if (h.home === false && !A.out) { mutate((d) => { d.run.advHp.out = 1; }); return; }
    if (now() - A.t > 6 * 60 * MIN) { mutate((d) => { d.run.advHp = null; }); return; }
    if (!A.out || h.home !== true || h.health == null || now() - A.t < 4 * MIN) return;
    const l = Math.max(0, A.hp - h.health), b = advNeed(h); mutate((d) => { d.run.advHp = null; d.run.advLoss = [l].concat(d.run.advLoss || []).slice(0, 5); });
    const n = advNeed(h); log("info", "🧭 Kahraman maceradan döndü: can %" + Math.round(A.hp) + " → %" + Math.round(h.health) + (n !== b ? ". Bundan sonra maceraya en az %" + n + " canla çıkacak" : ""));
  }
  // 7.38: puanları oyuncu kendi dağıtır; Betty sadece haber verir
  let ptwBusy = false;
  function ptsWatch() {
    const h = DB.run.hero; if (cfg().ptsMode !== "yok") { if (DB.run.ptsFree) mutate((d) => { d.run.ptsFree = 0; }); return; }
    if (!h || h.level == null || h.dead || ptwBusy || !DB.run.setupDone) return;
    const up = DB.run.ptsLvl != null && h.level > DB.run.ptsLvl;
    if (!up && now() - (DB.run.ptsAt || 0) < (DB.run.ptsFree || h.lvUp ? 5 : 60) * MIN) return;
    ptwBusy = true; mutate((d) => { d.run.ptsAt = now(); });
    heroScreen().then((H) => {
      const n = H.free, old = DB.run.ptsFree || 0, hr = new Date().getHours(), again = n > 0 && now() - (DB.run.ptsAsk || 0) > 6 * 60 * MIN && hr >= 9 && hr < 23;
      mutate((d) => { d.run.ptsFree = n; d.run.ptsLvl = h.level; if (n > old || again) d.run.ptsAsk = now(); });
      if (n > old || again) { log("warn", "⭐ " + (up ? "Kahraman seviye atladı (" + h.level + ". seviye): " : "Kahramanın ") + n + " puan" + (up ? " seni bekliyor" : "ı dağıtılmayı bekliyor") + ". Oyunda kahraman resmine bas → Özellikler, puanı elinle ver"); tell("Betty: kahraman puanı", n + " puan seni bekliyor, oyuna girip elinle dağıt", "betty-puan"); beep(1); }
      else if (old && !n) log("ok", "⭐ Kahraman puanları dağıtılmış");
    }).catch(() => { /* sonra */ }).finally(() => { ptwBusy = false; });
  }

  // 7.39.2: kahraman çantasına yeni eşya gelince haber verir. Betty takmaz: hangisini takacağına oyuncu karar verir
  const SLOTN = { helmet: "kask", leftHand: "sol el", rightHand: "silah", body: "zırh", horse: "at", shoes: "ayakkabı" };
  let itBusy = false;
  function itemWatch() {
    const h = DB.run.hero; if (!h || itBusy || !DB.run.setupDone || now() - (DB.run.itAt || 0) < (h.home === true && !DB.run.itHome ? 10 : 60) * MIN) return;
    itBusy = true; const home = h.home === true; mutate((d) => { d.run.itAt = now(); d.run.itHome = home; });
    fetch("/api/v1/hero/v2/screen/inventory", { credentials: "same-origin", headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" } }).then((q) => q.json()).then((J) => {
      const tx = (x) => clean(new DOMParser().parseFromString(String(x || ""), "text/html").body.textContent || "").trim(), at = (o) => tx(((o.attributes || [])[0] || {}).description);
      if (!Array.isArray(J.itemsInventory)) return; const on = {}; for (const o of J.itemsEquipped || []) on[o.slot] = o;
      const seen = DB.run.itSeen, S = {}, N = [];
      for (const o of J.itemsInventory) { const g = !!SLOTN[o.slot], k = g ? "i" + o.id : o.slot === "bag" ? "t" + o.typeId : ""; if (!k) continue; S[k] = 1; if ((seen && !seen[k]) || (!seen && g && !on[o.slot])) N.push([o, g]); }
      mutate((d) => { d.run.itSeen = S; });
      for (const [o, g] of N.slice(0, 5)) {
        const w = on[o.slot], t = g ? "Kahramana yeni eşya: " + tx(o.name) + " (" + SLOTN[o.slot] + ", " + at(o) + "). " + (w ? "Takılı olan: " + tx(w.name) + " (" + at(w) + ")" : "Bu yeri boş, takabilirsin") : "Çantaya yeni geldi: " + (o.amount > 1 ? o.amount + " " : "") + tx(o.name) + " (" + at(o) + ")";
        log(g ? "warn" : "info", "🎁 " + t); if (g) tell("Betty: yeni eşya", t, "betty-esya");
      }
    }).catch(() => { /* sonra */ }).finally(() => { itBusy = false; });
  }

  // --- Maceralar
  function advDue() {
    if (job() && job().type === "adv") return 0;
    const c = cfg(), h = DB.run.hero; if (!c.advOn || !h) return Infinity;
    if (h.home !== true || !(h.adv > 0) || h.dead || h.health == null || h.health < advNeed(h)) return Infinity; // 7.12.9: sağlık bilinmiyorsa gönderme
    return DB.run.advNext || 0;
  }
  async function advRun() {
    let j = job(); if (!j) { j = { type: "adv", step: "go", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const later = (w, why) => { mutate((d) => { d.run.advNext = now() + w; d.run.advNote = why; }); setJob(null); };
    if (j.c > 6) { later(30 * MIN, "İş uzadı"); return; }
    // 7.12.9: göndermeden hemen önce sağlığı tekrar kontrol et (bayat bilgiyle yarı ölü kahraman maceraya gitmesin)
    { const H = readHero() || DB.run.hero || {}; const mn = advNeed(H);
      if (H.dead || H.health == null || H.health < mn || now() - (H.at || 0) > 2 * MIN) { later(10 * MIN, "Kahraman sağlığı " + (H.health == null ? "okunamadı" : "%" + Math.round(H.health)) + ", macera bekliyor"); if (H.health != null && H.health < mn) log("info", "🧭 Kahraman sağlığı %" + Math.round(H.health) + " (en az %" + mn + " lazım), maceraya gönderilmedi"); return; } }
    if (location.pathname === "/start_adventure.php") {
      await sleep(rnd(1200, 2400));
      const b = $("button#start, #start, .adventureSendButton button");
      if (b && !b.disabled && !costsGold(b)) { actMark(); later(rnd(3, 6) * MIN, "Kahraman macerada"); mutate((d) => { d.run.advHp = { hp: ((d.run.hero || {}).health) || 100, t: now() }; }); log("ok", "🧭 Kahraman maceraya gönderildi"); b.click(); }
      else { later(tryW("adv", 30 * MIN), "Macera başlat düğmesi yok"); goHome(); }
      return;
    }
    if (!location.pathname.startsWith("/hero/adventures")) { await sleep(rnd(1200, 2500)); nav("/hero/adventures"); return; }
    let btn = null;
    const advBtn = () => $$("#content table tbody tr button, #build table tbody tr button, table tbody tr button").find((x) => !x.disabled && !/disabled|purple|gold|videoFeature/i.test(x.className) && !costsGold(x) && !$("[class*='video']", x)) || null;
    for (let i = 0; i < 24 && !btn; i++) {
      await sleep(500); if (i > 3 && (btn = advBtn())) break;
      for (const r of $$("#heroAdventure tbody tr, table.adventureList tbody tr, .adventureList tr, [class*='adventure'] tbody tr")) {
        const a = $("a.gotoAdventure", r); if (a) { btn = a; break; }
        const b = $$("button", r).find((x) => /green/.test(x.className) && !x.disabled && !/disabled|purple|gold|videoFeature/.test(x.className) && !costsGold(x)); if (b) { btn = b; break; }
      }
    }
    if (!btn) btn = $$("#content table tbody tr button, #build table tbody tr button, table tbody tr button").find((x) => !x.disabled && !/disabled|purple|gold|videoFeature/i.test(x.className) && !costsGold(x) && !$("[class*='video']", x)) || null;
    if (!btn) { hudAt = 0; await heroPoll(); const nb = $$("table tbody tr button").length;
      if (HUD && HUD.icon && !HUD.home) later(10 * MIN, "Kahraman köyde değil, dönünce gidecek");
      else { later(15 * MIN, nb ? "Macera düğmeleri kapalı" : "Macera listesi boş"); log("info", "🧭 Macera şu an başlatılamıyor (" + (nb ? "oyun düğmeleri kapalı gösteriyor" : "listede macera yok") + "), 15 dakika sonra tekrar"); }
      goHome(); return; }
    actMark();
    if (btn.tagName === "A") { btn.click(); return; }
    btn.click();
    for (let i = 0; i < 6; i++) { await sleep(300); const c = $(".dialogWrapper button.green, #dialogContent button.green, .modal button.green"); if (c && !costsGold(c) && !/purple|videoFeature/.test(c.className)) { c.click(); break; } }
    later(rnd(3, 6) * MIN, "Kahraman macerada"); mutate((d) => { d.run.advHp = { hp: ((d.run.hero || {}).health) || 100, t: now() }; }); log("ok", "🧭 Kahraman maceraya gönderildi");
    await sleep(rnd(2500, 4000)); goHome();
  }
  addTask({ id: "adv", name: "Kahraman macerası", navigates: true, enabled: () => cfg().advOn, due: advDue, run: advRun });

  // --- 7.37: Kahraman avı: kahraman TEK BAŞINA az hayvanlı vahaya gider, hayvanları keser (tecrübe + heybeye kaynak). Önce macera, sonra av.
  // Normal saldırıda kazananın kaybı ≈ (savunma / güç)^1.5. İlk avda çok küçük vaha seçilir; dönüşte gerçek can kaybı ölçülür, hesap ona göre düzeltilir.
  const huntXp = (an) => Object.keys(an || {}).reduce((a, k) => a + (BUPK[k] || 1) * an[k], 0);
  function huntLoss(an, power) {
    let D = 10; for (const k in an) D += (BEAST[k] ? Math.max(BEAST[k][0], BEAST[k][1]) : 600) * an[k];
    return 100 * Math.pow(D / Math.max(1, power), 1.5) * Math.max(1, DB.run.huntCal || 1);
  }
  const huntCap = (hp) => Math.min(DB.run.huntCal ? cfg().heroHuntLoss : 8, (hp - 35) / 2); // en kötü ihtimalde bile can %35'in altına inmez
  async function heroScreen() {
    const q = await fetch("/api/v1/hero/v2/screen/attributes", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }); if (!q.ok) throw new Error("kahraman sayfası " + q.status);
    const d = await q.json(), H = d.hero || {}, S = (d.heroState || {}).status || {}, pw = ((H.attributes || {}).power || {}).value;
    if (typeof H.health !== "number" || !(pw > 0)) throw new Error("kahraman gücü okunamadı");
    return { hp: H.health, free: +H.freePoints || 0, power: +pw, xp: +H.experience || 0, speed: +H.speed || 14, did: S.inVillage && S.inVillage.id && !(d.heroState || {}).isRegenerating && !d.revive ? String(S.inVillage.id) : null };
  }
  function huntDue() {
    if (job() && job().type === "hunt") return 0;
    const c = cfg(), h = DB.run.hero; if (!c.heroHunt || !h || h.home !== true || h.dead || h.health == null) return Infinity;
    if (DB.run.hunt) return DB.run.hunt.t + 4 * MIN;
    if (h.health < c.heroHuntHp || truceHit(now() + 5 * MIN)) return Infinity;
    if (c.advOn && h.adv > 0 && h.health >= advNeed(h) && (DB.run.advNext || 0) < now() + 4 * MIN) return Infinity; // önce macera
    return DB.run.huntNext || 0;
  }
  async function huntTile(x, y) {
    const t = (await mapArea(x, y)).map(tileInfo).find((q) => q && q.x === x && q.y === y); if (!t || !t.free) return null;
    const an = Object.assign({}, t.animals), w = await tileGet(x, y);
    if (w) { if ($("#village_info", w) || $('a[href*="/profile"], a[href*="spieler.php"]', w)) return null; const b = beastsInText(w); for (const k in b) an[k] = Math.max(an[k] || 0, b[k]); }
    return an;
  }
  async function huntRun() {
    const later = (w, why) => { mutate((d) => { d.run.huntNext = now() + w; d.run.huntNote = why; }); if (job() && job().type === "hunt") setJob(null); };
    let j = job(); const c = cfg();
    if (!j) {
      let H; try { H = await heroScreen(); } catch (e) { later(20 * MIN, e.message); return; }
      const L = DB.run.hunt;
      if (L) { // avdan döndü mü? gerçek kaybı ölç
        if (!H.did) { mutate((d) => { d.run.hunt.t = now(); }); return; }
        const lost = Math.max(0, L.hp - H.hp), got = Math.max(0, H.xp - L.xp), k = got > 0 ? Math.max(1, Math.min(5, (lost + 1) / Math.max(1, L.raw))) : 1;
        mutate((d) => { d.run.hunt = null; if (got > 0) { d.run.huntCal = Math.round((d.run.huntCal ? Math.max(k, d.run.huntCal * 0.7) : k) * 100) / 100; d.run.huntN = (d.run.huntN || 0) + 1; } });
        log("ok", "🗡️ Kahraman avdan döndü (" + L.x + "|" + L.y + "): +" + got + " tecrübe, can %" + Math.round(L.hp) + " → %" + Math.round(H.hp));
        later(20000, "Avdan döndü"); return;
      }
      if (!H.did || !DB.villages[H.did]) { later(10 * MIN, "Kahraman köyde değil"); return; }
      if (H.hp < c.heroHuntHp) { later(20 * MIN, "Can %" + Math.round(H.hp) + ", en az %" + c.heroHuntHp + " lazım"); return; }
      const v = DB.villages[H.did], cap = huntCap(H.hp), P = [];
      for (const k in OAS.list) { const o = OAS.list[k]; if (!o.free || o.kind === "inact" || !hasBeast(o) || (o.huntNo || 0) > now()) continue; const D = dist(o, v); if (D > c.heroHuntR) continue; const l = huntLoss(o.animals, H.power); if (l > cap) continue; P.push({ o, D, s: huntXp(o.animals) / ((2 * D) / H.speed + l / 2.5) }); } // tecrübe / (yol + canın geri dolma süresi)
      P.sort((a, b) => b.s - a.s);
      for (const p of P.slice(0, 5)) {
        let an = null; try { an = await huntTile(p.o.x, p.o.y); } catch (e) { continue; }
        if (an) { const o = OAS.list[p.o.x + "|" + p.o.y] || p.o; o.animals = an; o.seen = now(); saveOas(); }
        const l = an && huntXp(an) ? huntLoss(an, H.power) : 0; if (!l || l > cap) { p.o.huntNo = now() + 30 * MIN; continue; }
        const w1 = (p.D / H.speed) * 60 * MIN; if (truceHit(now() + w1) || truceHit(now() + w1 / 2)) continue;
        j = { type: "hunt", did: H.did, x: p.o.x, y: p.o.y, an, loss: l, power: H.power, hp: H.hp, xp: H.xp, step: "go", t: now(), c: 0 }; break;
      }
      saveOas();
      if (!j) { later(rnd(25, 40) * MIN, P.length ? "Seçilen vahalar değişmiş" : "Yakında canına uygun az hayvanlı vaha yok"); return; }
      setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const bad = (why, w) => { const o = OAS.list[j.x + "|" + j.y]; if (o) { o.huntNo = now() + 60 * MIN; saveOas(); } later(w || 10 * MIN, why); log("info", "🗡️ Kahraman avı (" + j.x + "|" + j.y + ") yapılmadı: " + why); goHome(); };
    if (j.c > 9) { bad("iş uzadı", 30 * MIN); return; }
    const cf = $("#confirmSendTroops, button.rallyPointConfirm"), err = () => clean(($("#build .error, #build .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100);
    if (j.step === "verify") {
      if (cf && now() - j.t < 9000) return;
      if (cf || $("#troopSendForm") || $('#build input[name^="troop[t"]')) { const m = err(); if (m || cf || now() - j.t > 9000) { bad(m || "gönderilemedi", 20 * MIN); return; } }
      const o = OAS.list[j.x + "|" + j.y]; if (o) { o.huntNo = now() + 3 * 60 * MIN; saveOas(); }
      mutate((d) => { d.run.hunt = { t: now(), x: j.x, y: j.y, hp: j.hp, xp: j.xp, raw: j.loss / Math.max(1, d.run.huntCal || 1) }; if (d.run.hero) d.run.hero.home = false; }); hudAt = 0;
      later(10 * MIN, "Kahraman avda");
      log("ok", "🗡️ Kahraman tek başına ava gitti: (" + j.x + "|" + j.y + ") · " + beastText(j.an) + " · tahmini can kaybı %" + Math.max(1, Math.round(j.loss)) + ", heybeye ~" + fmtN(bounty(j.an)) + " kaynak"); goHome(); return;
    }
    if (cf) {
      const val = (k) => { const e = $$('input[name="' + k + '"]').pop(); return e ? e.value : null; };
      const oth = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((u) => (+val("troops[0][t" + u + "]") || 0) > 0);
      if (oth || +val("x") !== j.x || +val("y") !== j.y || (+val("troops[0][t11]") || 0) !== 1 || !/^[34]$/.test(val("eventType") || "")) { bad("onay sayfası uyuşmadı (hedef " + val("x") + "|" + val("y") + ", kahraman " + val("troops[0][t11]") + ", tür " + val("eventType") + ")"); return; } // oyun, vahaya saldırıyı kendisi yağmaya (4) çevirir
      let an = null; try { an = await huntTile(j.x, j.y); } catch (e) { /* okunamadı */ } // son anda bir daha say
      if (!an || !huntXp(an) || huntLoss(an, j.power) > huntCap(j.hp)) { bad(an ? "hayvanlar değişmiş (" + beastText(an) + ")" : "vaha son anda okunamadı"); return; }
      mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now(), an, loss: huntLoss(an, j.power) }); });
      actMark(); cf.click(); return;
    }
    const form = $("#troopSendForm") || ($('input[name="troop[t11]"]') || { closest: () => null }).closest("form");
    if (!form || pageKind() !== "build" || DB.activeDid !== j.did) { if (j.step === "form" && now() - j.t > 4000 && pageKind() === "build" && err()) { bad(err()); return; } await sleep(rnd(1200, 2500)); nav("/build.php?newdid=" + j.did + "&gid=16&tt=2&x=" + j.x + "&y=" + j.y); return; }
    if (j.step === "form" && now() - j.t > 4000) { bad(err() || "oyun kabul etmedi"); return; }
    const hi = $('input[name="troop[t11]"], input[name="troops[0][t11]"], input[name$="[t11]"]', form), xi = $('input[name="x"]', form), yi = $('input[name="y"]', form), r3 = $('input[name="eventType"][value="3"]', form);
    if (!hi || hi.disabled || !xi || !yi || !r3) { bad(!hi || hi.disabled ? "kahraman bu köyde değil" : "gönderme formu okunamadı", 15 * MIN); return; }
    await sleep(rnd(900, 1800));
    for (const e of $$('input[name^="troop[t"], input[name^="troops[0][t"]', form)) if (e !== hi && e.value) setVal(e, "");
    setVal(hi, 1); setVal(xi, j.x); setVal(yi, j.y); r3.click(); await sleep(rnd(700, 1400));
    const send = $('button[type="submit"]#ok, button#btn_ok, button[type="submit"][name="ok"], button[type="submit"]:not([name="back"])', form) || formBtn(form);
    if (!send) { bad("Gönder düğmesi bulunamadı"); return; }
    mutate((d) => { Object.assign(d.run.job, { step: "form", t: now() }); }); send.click();
  }
  addTask({ id: "hunt", name: "Kahraman avı", navigates: true, enabled: () => cfg().heroHunt, due: huntDue, run: huntRun });

  // --- Kahramanı kaynakla diriltme
  function huntDead() { const h = DB.run.hero; if (!DB.run.hunt || !h || !h.dead) return; mutate((d) => { d.run.hunt = null; d.cfg.heroHunt = false; }); log("err", "🗡️ Kahraman avda öldü: av kapatıldı, Claude'a söyle"); tell("Betty: kahraman avda öldü", "Av kapatıldı", "betty-av"); }
  function reviveDue() {
    huntDead();
    if (job() && job().type === "revive") return 0;
    const h = DB.run.hero; return cfg().reviveOn && h && h.dead ? (DB.run.reviveNext || 0) : Infinity;
  }
  async function reviveRun() {
    let j = job(); if (!j) { j = { type: "revive", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const later = (w, why) => { mutate((d) => { d.run.reviveNext = now() + w; d.run.reviveNote = why; }); setJob(null); };
    if (j.c > 6) { later(30 * MIN, "İş uzadı"); return; }
    if (cfg().bucketOn && !j.bucketTried) {
      const r = await tryBucket();
      if (r === null) return;
      mutate((d) => { if (d.run.job) d.run.job.bucketTried = 1; });
      if (r) { later(10 * MIN, "Su kovasıyla diriltildi"); await sleep(rnd(1500, 2500)); goHome(); return; }
    }
    if (!/^\/hero(\/attributes)?\/?$/.test(location.pathname)) { await sleep(rnd(1200, 2500)); nav("/hero/attributes"); return; }
    let box = null; for (let i = 0; i < 10 && !box; i++) { await sleep(500); box = $(".attributeBox.heroDead"); }
    const b = box && ($("button.reviveWithResources", box) || formBtn(box));
    if (!b) { later(tryW("revive", 30 * MIN), "Diriltme düğmesi bulunamadı"); log("warn", "🦸 Kahraman ölü ama diriltme düğmesi bulunamadı"); goHome(); return; }
    if (b.disabled || /disabled/.test(b.className) || costsGold(b)) { later(20 * MIN, "Diriltmek için kaynak bekleniyor"); goHome(); return; }
    actMark(); later(30 * MIN, "Diriltme başladı"); log("ok", "🦸 Kahraman kaynakla diriltiliyor"); b.click();
    await sleep(rnd(2500, 4000)); goHome();
  }
  addTask({ id: "revive", name: "Kahraman diriltme", navigates: true, enabled: () => cfg().reviveOn, due: reviveDue, run: reviveRun });

  // --- Kahraman puanları (videodaki kural: 7. seviyeye kadar güç, sonra kaynak)
  function ptsDue() {
    if (job() && job().type === "pts") return 0;
    const c = cfg(); if (c.ptsMode === "yok") return Infinity;
    const h = DB.run.hero || {};
    return h.lvUp ? Math.min(DB.run.ptsNext || 0, (DB.run.ptsTried || 0) + 10 * MIN) : (DB.run.ptsNext || 0);
  }
  async function ptsRun() {
    let j = job(); if (!j) { j = { type: "pts", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const later = (w, why) => { mutate((d) => { d.run.ptsNext = now() + w; d.run.ptsNote = why; }); setJob(null); };
    if (j.c > 4) { later(3 * 60 * MIN, "İş uzadı"); return; }
    if (!/^\/hero(\/attributes)?\/?$/.test(location.pathname)) { await sleep(rnd(1200, 2500)); nav("/hero/attributes"); return; }
    await sleep(rnd(1500, 2500));
    mutate((d) => { d.run.ptsTried = now(); });
    let root = null; for (let i = 0; i < 10 && !root; i++) { root = $("#heroV2 .heroAttributes"); if (!root) await sleep(500); }
    root = root || $("#heroV2, #content, #heroAttributes") || document.body;
    // boş puan
    let free = null;
    const fe = $('.pointsAvailable, [class*="vailablePoint"], [class*="freePoint"], .availablePoints', root);
    if (fe) free = num(fe.textContent);
    if (free == null) { const m = clean(root.textContent).match(/(?:available|free|serbest|kullanılabilir|boş)\D{0,30}(\d+)|(\d+)\D{0,20}(?:points? available|puan)/i); if (m) free = +(m[1] || m[2]); }
    if (!free) { later(3 * 60 * MIN, "Dağıtılacak puan yok"); goHome(); return; }
    const lvl = (DB.run.hero || {}).level || 0;
    const mode = cfg().ptsMode;
    const target = mode === "guc" || (mode === "video" && lvl > 0 && lvl < 7) ? "guc" : "kaynak";
    // Oyunun gerçek kutuları: power (savaş gücü), offBonus, defBonus, productionPoints (kaynak)
    const exact = $('input[name="' + (target === "guc" ? "power" : "productionPoints") + '"]', root);
    if (exact && !exact.disabled) {
      setVal(exact, (+exact.value || 0) + free);
      await sleep(rnd(800, 1500));
      const sv = $("button#savePoints", root) || $("button#savePoints");
      if (sv && !sv.disabled) { actMark(); sv.click(); }
      later(3 * 60 * MIN, free + " puan → " + (target === "guc" ? "savaş gücü" : "kaynak"));
      log("ok", "🦸 Kahraman: " + free + " puan " + (target === "guc" ? "savaş gücüne" : "kaynağa") + " verildi");
      await sleep(rnd(2000, 3500)); goHome(); return;
    }
    const LBL = target === "guc" ? /fighting strength|strength|savaş gücü|güç|kampfkraft/i : /resource|kaynak|production|üretim|rohstoff/i;
    const rows = $$('tr, li, .attribute, [class*="attribute"]', root).filter((r) => LBL.test(r.textContent || "") && (r.textContent || "").length < 400);
    let done = false;
    for (const r of rows) {
      const inp = $('input[type="number"], input[type="text"]', r);
      if (inp && !inp.disabled) { setVal(inp, (+inp.value || 0) + free); done = true; break; }
      const plus = $$("button, a, .plus, [class*='plus'], [class*='increase']", r).find((b) => /\+|plus|increase/i.test((b.textContent || "") + " " + (b.className || "")) && !b.disabled && !costsGold(b));
      if (plus) { for (let i = 0; i < free; i++) { plus.click(); await sleep(rnd(150, 350)); } done = true; break; }
    }
    if (!done) { later(tryW("pts", 24 * 60 * MIN), "Puan satırı bulunamadı"); log("warn", "🦸 Kahraman puanı: " + (target === "guc" ? "Savaş gücü" : "Kaynak") + " satırı bulunamadı"); goHome(); return; }
    await sleep(rnd(800, 1500));
    const save = saveBtn(root);
    if (save) { actMark(); save.click(); }
    later(3 * 60 * MIN, free + " puan → " + (target === "guc" ? "savaş gücü" : "kaynak"));
    log("ok", "🦸 Kahraman: " + free + " puan " + (target === "guc" ? "savaş gücüne" : "kaynağa") + " verildi");
    await sleep(rnd(2000, 3500)); goHome();
  }
  addTask({ id: "pts", name: "Kahraman puanları", navigates: true, enabled: () => cfg().ptsMode !== "yok", due: ptsDue, run: ptsRun });

  // --- Kutlamalar (Belediye)
  // 7.36: seçim yapılmamış köyde kaynak yettikçe küçük kutlama: 20 bin kaynağa yüzlerce kültür puanı
  const CELC = { small: [6400, 6650, 5940, 1340], great: [29700, 33250, 32000, 6700] };
  function celOf(v) { return v.cel === null ? null : v.cel && v.cel !== "auto" ? v.cel : cfg().celAuto ? "small" : null; }
  // 7.36.1: yerleşimci hazırlığı sürerken, köy hakkına yetişmeyecek kutlama yapılmaz: mal yerleşimciye gider
  const celWait = (v) => { const P = DB.run.prep; if (!P || P.st === "ok" || v.cel === "small" || v.cel === "great") return false; const l = cpLeft(); return l == null || l < ((v.celInfo && v.celInfo.ms) || 24 * 60 * MIN); };
  const celCan = (v) => !!celOf(v) && !celWait(v) && !prepBusy(v) && !hmRush(v) && lvOf(villageState(v), 24) >= (celOf(v) === "great" ? 10 : 1);
  function celDue() {
    if (job() && job().type === "cel") return 0;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (celCan(v)) s = Math.min(s, v.celNext || 0); }
    return s;
  }
  async function celRun() {
    let j = job();
    if (!j) { const did = pickVillage("celNext", celCan); if (!did) return; j = { type: "cel", did, step: "go", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const v = DB.villages[j.did] || {};
    const later = (w, why) => { vset(j.did, (o) => { o.celNext = now() + w; o.celNote = why; }); setJob(null); };
    if (j.c > 6) { later(20 * MIN, "İş uzadı"); return; }
    if (!jobStep("cel", j.did, "/build.php?gid=24")) return;
    await sleep(rnd(1200, 2200));
    const tm = $("#build table.under_progress .timer, #build .under_progress .timer");
    if (tm) { const sec = parseInt(tm.getAttribute("value") || "", 10) || 3600; vset(j.did, (o) => { if (sec > 0) { o.celEnds = now() + sec * 1000; o.celHold = 0; o.trainNext = Math.min(o.trainNext || 0, now()); } }); /* 7.46.1: elle başlatılan kutlama da bilinsin, asker ve inşaat boşuna beklemesin */ later(sec * 1000 + rnd(20000, 60000), "Kutlama sürüyor"); goHome(); return; }
    const kind = celOf(v); if (!kind) { later(60 * MIN, "Kapalı"); goHome(); return; }
    let R0 = $$("#build .research");
    if (!R0.length) { // satır sınıfı değiştiyse: yükseltme düğmesi olmayan, süresi ve puanı yazan kutular
      for (const b of $$("#build button.green")) {
        if (/gold|purple|videoFeature/.test(b.className) || b.closest(".upgradeBuilding, .upgradeButtonsContainer")) continue;
        let x = b.parentElement; while (x && x.id !== "build" && !(/\d{1,3}:\d\d:\d\d/.test(x.textContent || "") && /\([^()]*\d[^()]*\)/.test(x.textContent || ""))) x = x.parentElement;
        if (x && x.id !== "build" && R0.indexOf(x) < 0) R0.push(x);
      }
    }
    const rows = R0.map((row, i) => {
      const b = $$("button.green", row).find((x) => !/gold|purple|videoFeature/.test(x.className) && !costsGold(x));
      const ln = ((b && (b.getAttribute("onclick") || "")) || "") + " " + (($("a[href*='a=']", row) || { getAttribute: () => "" }).getAttribute("href") || "");
      const a = (ln.match(/[?&]a=(\d)\b/) || [])[1];
      const rt = clean(row.textContent || ""), cp = +((rt.match(/\((?:[^()\d]*)(\d[\d.,]*)[^()]*\)/) || [])[1] || "0").replace(/[.,]/g, ""), dm2 = rt.match(/(\d{1,3}):(\d\d):(\d\d)/);
      return { cp, ms: dm2 ? ((+dm2[1] * 60 + +dm2[2]) * 60 + +dm2[3]) * 1000 : 0, kind: a === "2" ? "great" : a === "1" ? "small" : i === 0 ? "small" : "great", b: b && !b.disabled && !/disabled/.test(b.className) ? b : null };
    });
    const row = rows.find((r) => r.kind === kind);
    if (!row) { later(60 * MIN, "Belediye bu kutlamayı sunmuyor"); goHome(); return; }
    if (!row.b) {
      if ((v.celEnds || 0) > now()) { later(Math.min(v.celEnds - now() + 60000, 6 * 60 * MIN), "Kutlama sürüyor"); goHome(); return; }
      if (npcWanted(Object.assign({}, v, { did: j.did, stock: readStock(document, true) || v.stock }), CELC[kind])) { later(90 * 1000, "Kutlama için kaynak dengeleniyor (NPC)"); vset(j.did, (o) => { o.trainNext = Math.max(o.trainNext || 0, now() + 6 * MIN); o.buildNext = Math.max(o.buildNext || 0, now() + 6 * MIN); }); setJob({ type: "npc", did: j.did, cost: CELC[kind].slice(), step: "go", t: now(), n: 0 }); return; }
      { const t = celSave(j.did, readStock(document, true) || v.stock, CELC[kind]); later(t ? Math.max(2 * MIN, Math.min(8 * MIN, t + 30000)) : rnd(10, 20) * MIN, "Kutlama için kaynak bekleniyor" + (t ? " (~" + dur(t) + ")" : "")); } goHome(); return;
    }
    if ((v.celEnds || 0) > now() && (v.celTry || 0) >= 2) { later(v.celEnds - now() + 60000, "Kutlama sürüyor"); goHome(); return; } // iki kere basıldıysa üst üste basma
    actMark(); later(3 * MIN, "Kutlama başladı" + (row.cp ? ": +" + row.cp + " kültür puanı" : ""));
    vset(j.did, (o) => { o.celTry = (o.celEnds || 0) > now() ? (o.celTry || 0) + 1 : 1; o.celEnds = now() + (row.ms || 12 * 60 * MIN); if (row.cp) o.celInfo = { cp: row.cp, ms: row.ms || 12 * 60 * MIN }; }); mutate((d) => { d.run.cprNext = Math.min(d.run.cprNext || 0, now() + (row.ms || 12 * 60 * MIN) + 5 * MIN); });
    log("ok", "🎉 " + (v.name || j.did) + ": " + (kind === "great" ? "büyük" : "küçük") + " kutlama başladı" + (row.cp ? ", bitince +" + fmtN(row.cp) + " kültür puanı" + (row.ms ? " (" + dur(row.ms) + ")" : "") : ""));
    row.b.click(); await sleep(rnd(2500, 4000)); goHome();
  }
  addTask({ id: "cel", name: "Kutlama", navigates: true, enabled: () => true, due: celDue, run: celRun });

  // --- Saldırı uyarısı (sayfa değiştirmez, her turda bakar)
  let audioCtx = null;
  function beep(times) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      for (let i = 0; i < times; i++) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = "square"; o.frequency.value = i % 2 ? 660 : 880; g.gain.value = 0.15;
        o.connect(g); g.connect(audioCtx.destination);
        const t = audioCtx.currentTime + i * 0.45; o.start(t); o.stop(t + 0.3);
      }
    } catch (e) { /* ses yok */ }
  }
  document.addEventListener("click", () => { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {} }, { once: true, capture: true });
  function readAttacks(doc, at, act) {
    doc = doc || document; at = at || PAGE_AT;
    act = act || readVillageList(doc).active || DB.activeDid;
    const out = {};
    const box = $("#sidebarBoxVillagelist, #sidebarBoxVillageList, .villageList", doc);
    const ents = box ? $$(".listEntry, [class*='listEntry'], li", box).filter((e) => $("[data-did], a[href*='newdid=']", e) || e.hasAttribute("data-did")) : [];
    const hit = (e) => /attack|angriff|raid/i.test(e.className || "") || $$("*", e).some((x) => /attack|angriff|raid/i.test(((x.getAttribute && (x.getAttribute("class") || "")) + " " + (x.getAttribute && (x.getAttribute("alt") || x.getAttribute("title") || "")))));
    for (const e of ents) {
      if (!hit(e)) continue;
      const a = (e.hasAttribute("data-did") ? e : null) || $("[data-did]", e) || $("a[href*='newdid']", e);
      const did = a ? (a.getAttribute("data-did") || ((a.getAttribute("href") || "").match(/newdid=(\d+)/) || [])[1]) : null;
      if (did && !out[did]) { const m = /attack|angriff|raid/i.test(e.className || "") ? e : $$("*", e).find((x) => /attack|angriff|raid/i.test(((x.getAttribute("class") || "")) + " " + (x.getAttribute("alt") || x.getAttribute("title") || ""))); out[did] = { did, name: clean(($(".name", e) || {}).textContent || "").trim(), sbHtml: m ? (m.outerHTML || "").replace(/\s+/g, " ").slice(0, 160) : "" }; }
    }
    // Toplanma Noktası "Genel bakış": gelen saldırı/yağma satırları (açık köy)
    if (act) {
      const isRally = doc === document && /build/.test(location.pathname) && new URLSearchParams(location.search).get("tt") === "1" && (/[?&](gid|id)=(16|39)\b/.test(location.search) || /rally|toplanma|versammlung/i.test((($("h1", doc) || {}).textContent) || ""));
      const ts = isRally ? incomingWaves(doc, at) : [];
      if (ts.length) out[act] = Object.assign(out[act] || { did: act, name: (DB.villages[act] || {}).name }, { n: ts.length, arrive: isFinite(ts[0]) ? ts[0] : null, src: "rally" });
    }
    // köy merkezindeki hareketler: gelen saldırı ve kalan süre
    const mv = $$("#movements tr", doc).filter((tr) => $("img.att1, .att1, span.a1", tr));
    if (mv.length && act) {
      const t = $(".timer", mv[0]); const sec = t ? parseInt(t.getAttribute("value") || "", 10) : NaN;
      const cnt = num((($(".mov .a1, span.a1", mv[0]) || {}).textContent) || "") || 1;
      const arr = isNaN(sec) ? null : (doc === document && t ? timerEnd(t, sec) : at + sec * 1000);
      if (!(out[act] && out[act].src === "rally")) out[act] = Object.assign(out[act] || { did: act, name: (DB.villages[act] || {}).name }, { n: cnt, arrive: arr, src: "mov" });
    }
    if (act && out[act] && out[act].src && box) {
      const e = ents.find((x) => (x.getAttribute("data-did") || ($("[data-did]", x) || { getAttribute: () => "" }).getAttribute("data-did") || ((($("a[href*='newdid=']", x) || { getAttribute: () => "" }).getAttribute("href") || "").match(/newdid=(\d+)/) || [])[1]) == act);
      if (e && hit(e)) { if (!DB.run.sbOk) mutate((d) => { d.run.sbOk = 1; }); }
      else if (e && !DB.run.sbDiag) { const h = e.outerHTML.replace(/\s+/g, " ").slice(0, 400); mutate((d) => { d.run.sbDiag = h; }); log("warn", "Teşhis (köy listesi saldırı işareti): " + h); }
    }
    return out;
  }
  function attackCheck(doc, at) {
    const c0 = cfg(); if (!c0.atkOn && !c0.evOn && !c0.evRes) return;
    const P = readAttacks(doc, at, arguments[2]); const old = DB.run.attacks || {};
    // 7.11.8: köy listesi işareti tek başına saldırı sayılmaz (yanlış alarm veriyordu); sadece o köye hemen bakılması için ipucu
    for (const d in P) if (!P[d].src) {
      if (!DB.run.sbHitDiag && P[d].sbHtml) { mutate((x) => { x.run.sbHitDiag = P[d].sbHtml; }); log("info", "Teşhis (köy listesindeki işaret): " + P[d].sbHtml); }
      if (!old[d] && now() - (DB.run.cycleAt || 0) > 20000) mutate((x) => { x.run.cycleAt = 0; x.run.watchAt = 0; });
      delete P[d];
    }
    // Görmediği sayfa saldırıyı silemez: saldırı ancak varış saati geçince (ya da 15 dk görülmezse) düşer
    const A = {};
    for (const d in old) { const o = old[d]; if (o.arrive ? o.arrive + 60000 > now() : now() - (o.seen || 0) < 15 * MIN) A[d] = o; }
    for (const d in P) A[d] = Object.assign({}, A[d] || {}, P[d], { seen: now(), f0: A[d] && A[d].f0 && A[d].arrive && P[d].arrive && Math.abs(A[d].arrive - P[d].arrive) < 4000 ? A[d].f0 : now(), arrive: P[d].arrive || (A[d] || {}).arrive || null });
    for (const d in A) if (A[d].arrive) chNote(d, [A[d].arrive], A[d].f0);
    if (Object.keys(P).some((d) => evNo(d) && P[d].arrive > now())) mutate((x) => { for (const d in P) if (P[d].arrive > now() && x.run.evNo) delete x.run.evNo[d]; });
    const fresh = Object.keys(P).filter((d) => !old[d]);
    for (const d in P) { const o = old[d]; if (o && o.arrive && P[d].arrive && P[d].arrive < o.arrive - 60000) log("err", "⚠️ YENİ DALGA: " + (P[d].name || (DB.villages[d] || {}).name || d) + " · daha erken varış " + clock(P[d].arrive)); }
    if (Object.keys(P).length || fresh.length || Object.keys(old).length !== Object.keys(A).length || fresh.some((d) => A[d].arrive !== (old[d] || {}).arrive)) mutate((d) => { d.run.attacks = A; d.run.attacksAt = now(); });
    for (const d of fresh) {
      const a = A[d]; const name = a.name || (DB.villages[d] || {}).name || d;
      if (DB.run.pull && DB.run.pull.to === d && DB.run.pull.until > now()) { log("info", "🧲 " + name + ": gelen saldırı bizim kaynak çekme baskınımız, alarm çalınmadı"); continue; }
      log("err", "⚠️ SALDIRI GELİYOR: " + name + (a.arrive ? " · varış " + clock(a.arrive) : ""));
      if (!cfg().atkOn) continue;
      if (cfg().atkSound) beep(6);
      try { navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 800]); } catch (e) {}
      try { if (window.Notification && Notification.permission === "granted") new Notification("Travian: saldırı geliyor!", { body: name + (a.arrive ? " · varış " + clock(a.arrive) : ""), tag: "betty-atk-" + d }); } catch (e) {}
    }
  }

  // ================================================================== 7.9: ÖDÜLLER, KAÇIŞ, KAHRAMAN EŞYALARI, ROI
  // --- Ödül işaretleri (sayfa değiştirmeden her turda okunur)
  // 7.11.23: telefonun gördüğü sayfayı Günlük'e yaz (günlük görev düğmesi nerede?)
  function diagDaily(why) {
    try {
      const k = "betty7diag:" + location.pathname.split("/")[1]; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1");
      const vp = ($('meta[name="viewport"]') || {}).content || "-";
      const els = $$("[class*='daily' i], [id*='daily' i], a[accesskey]").slice(0, 6).map((e) => "<" + e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + " class='" + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className).slice(0, 60) + "'" + (e.getAttribute("accesskey") ? " ak=" + e.getAttribute("accesskey") : "") + (e.getAttribute("href") ? " href=" + e.getAttribute("href").slice(0, 30) : "") + ">");
      log("warn", "Teşhis (" + why + "): ekran " + innerWidth + "px, cihaz " + screen.width + "x" + screen.height + ", viewport " + vp + " · " + (els.join(" ") || "daily öğesi yok"));
    } catch (e) { /* yok */ }
  }
  // 7.12: günlük görev düğmesi ve "!" işareti (telefonda da bulunsun)
  function dailyBtn() {
    return $("#navigation a[accesskey='7']") || $("a.dailyQuests, .dailyQuests a, a[class*='dailyQuest'], button[class*='dailyQuest'], [class*='dailyQuests'] a, [class*='dailyQuests'] button") ||
      $$("a, button").find((a) => /daily/i.test(String(a.className && a.className.baseVal != null ? a.className.baseVal : a.className) + " " + (a.id || "") + " " + (a.getAttribute("data-tooltip") || "") + " " + (a.title || "") + " " + (a.getAttribute("aria-label") || ""))) ||
      (() => { const m = $("a[href='/messages'], a[href$='/messages'], a[href*='messages.php']"), P = m && m.parentElement; if (!P) return null; const L = $$("a", P.querySelectorAll("a").length > 3 ? P : (P.parentElement || P)).filter((a) => a.getAttribute("href") === "#"); return L.length === 1 ? L[0] : null; })();
  }
  function dailyReady(b) {
    if ($("#navigation .dailyQuests .indicator:not(.hidden), [class*='dailyQuests'] .indicator:not(.hidden), [class*='dailyQuest'] [class*='indicator']:not(.hidden)")) return true;
    return !!b && /!/.test(clean(b.textContent || "")) && b.offsetParent !== null;
  }
  function txtBtn(re) { return $$("button, a.button, div[role='button']").find((x) => !x.disabled && x.offsetParent !== null && !/gold|purple|videoFeature|disabled/.test(String(x.className)) && !costsGold(x) && re.test(clean(x.textContent || "").replace(/\s+/g, " ").trim())) || null; }
  function readRewardFlags() {
    const bang = (root) => !!root && $$("*", root).some((x) => !x.children.length && (x.textContent || "").trim() === "!" && x.offsetParent !== null);
    const qa = $$("#navigation a[href*='task'], #navigation a[href*='quest'], a.questMaster, #questmasterButton, [id*='questmaster' i], [class*='questMaster']");
    return {
      task: !!$("#questmasterButton .newQuestSpeechBubble, #questmasterButton [class*='claimable'], #navigation a[href*='/tasks'] [class*='claim'], #navigation a[href*='/tasks'] .indicator:not(.hidden), [class*='speechBubble']:not(.hidden)") || qa.some(bang),
      daily: dailyReady(dailyBtn()),
    };
  }
  function rewDue() {
    if (job() && job().type === "rew") return 0;
    if (!cfg().rewOn) return Infinity;
    const f = DB.run.rewFlags || {};
    if (f.task || f.daily) return DB.run.rewNext || 0;
    return Math.max(DB.run.rewNext || 0, (DB.run.rewScan || 0) + 20 * MIN); // 7.11.8: işaret görünmese de 30 dakikada bir bak
  }
  // Görev metninden "X'i Y. seviyeye" çıkar (görev binaları için)
  function parseQuestBuildings(root) {
    const out = [];
    const names = Object.keys(QNAME).sort((a, b) => b.length - a.length);
    for (const t of $$(".task, .taskOverview .task, [class*='task']", root)) {
      const tx = clean(t.textContent || "").replace(/\s+/g, " ");
      if (tx.length > 260) continue;
      const m = tx.match(/(?:level|seviye|stufe)\s*(\d+)|(\d+)\.\s*seviye/i); if (!m) continue;
      const lv = +(m[1] || m[2]); if (!(lv > 0 && lv <= 20)) continue;
      const low = tx.toLowerCase();
      const nm = names.find((n) => low.includes(n.toLowerCase())); if (!nm) continue;
      out.push({ gid: QNAME[nm], lv });
    }
    return out.filter((x, i, a) => a.findIndex((y) => y.gid === x.gid && y.lv === x.lv) === i).slice(0, 8);
  }
  // Kaydet düğmesi: kimliği, sınıfı ya da sayfadaki yazılı son yeşil düğme (dile bakmaz)
  function saveBtn(root) { const L = $$("button", root || document).filter((b) => okBtn(b) && !/^[\d\s.,+-]+$/.test(ctext(b))); return $("button#savePoints") || L.find((b) => /save/i.test(b.className + " " + b.id)) || L.filter((b) => /green/i.test(b.className)).pop() || null; }
  // Formun asıl düğmesi: altın, mor (reklam), iptal ve kapat hariç son yeşil düğme
  function formBtn(root) { const L = $$("button, input[type=submit]", root).filter((b) => b.offsetParent !== null && !b.disabled && !/disabled|gold|purple|video|close|cancel|back/i.test(b.className + " " + (b.name || "")) && !costsGold(b)); return L.filter((b) => /green/i.test(b.className)).pop() || (L.length === 1 ? L[0] : null); }
  const okBtn = (b) => !!b && b.offsetParent !== null && !b.disabled && !/disabled|gold|purple|video|close|cancel/i.test(b.className) && !!ctext(b) && !costsGold(b);
  const panelessBtns = () => $$("button").filter((b) => !(panel && panel.contains(b)));
  // Günlük görev penceresi: 25, 50, 75 ve 100 basamaklarının hepsini içeren en küçük kutu, sonra içinde düğme olana kadar bir iki üstü
  function dailyWin() {
    const L = {}; for (const e of $$("div, span, text, p, font, b")) { if (e.firstElementChild || (panel && panel.contains(e))) continue; const t = ctext(e); if (/^(25|50|75|100)$/.test(t) && (e.offsetParent !== null || e.getBoundingClientRect().width > 0)) (L[t] = L[t] || []).push(e); }
    if (!["25", "50", "75", "100"].every((k) => L[k])) return null;
    for (const a of L["25"]) { let p = a.parentElement; for (let i = 0; i < 8 && p && p !== document.body; i++, p = p.parentElement) if (["50", "75", "100"].every((k) => L[k].some((e) => p.contains(e)))) { let w = p; for (let q = 0; q < 5 && w.parentElement && w.parentElement !== document.body && !$("h1, h2", w); q++) w = w.parentElement; return w; } }
    return null;
  }
  const dailyBtns = (W) => $$("button", W).filter(okBtn);
  async function rewRun() {
    let j = job(); if (!j) { j = { type: "rew", step: "tasks", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const done = (w) => { mutate((d) => { d.run.rewNext = now() + w; d.run.rewScan = now(); }); setJob(null); };
    if (j.c > 10) { done(30 * MIN); goHome(); return; }
    if (j.step === "tasks") {
      if (!location.pathname.startsWith("/tasks")) { await sleep(rnd(1200, 2500)); nav("/tasks"); return; }
      await sleep(rnd(1500, 2500));
      let got = 0;
      const tabs = $$(".contentNavi.subNavi a.tabItem, .contentNavi a.tabItem");
      for (let pass = 0; pass < Math.max(1, tabs.length); pass++) {
        if (pass > 0) { const tb = $$(".contentNavi.subNavi a.tabItem, .contentNavi a.tabItem")[pass]; if (!tb) break; tb.click(); await sleep(rnd(1500, 2500)); }
        // görev binaları: bu köyün görevlerinde istenen bina seviyeleri
        if (pass === 0 && DB.activeDid) { const qb = parseQuestBuildings($("#tasks") || document); vset(DB.activeDid, (o) => { o.questBld = qb; o.questAt = now(); }); }
        for (let i = 0; i < 25; i++) {
          const b = $$("div.taskOverview button.collect, #tasks button.collect").find((x) => !x.disabled && !/disabled|gold|purple|videoFeature/.test(x.className) && !costsGold(x));
          if (!b) break;
          actMark(); b.click(); got++; await sleep(rnd(1200, 2200));
          const c = $(".dialogWrapper button.green, #dialogContent button.green"); if (c && !costsGold(c) && !/purple|videoFeature/.test(c.className)) { c.click(); await sleep(rnd(600, 1200)); }
        }
      }
      if (got) { log("ok", "🎁 " + got + " görev ödülü toplandı (kaynaklar heybeye)"); mutate((d) => { d.run.rewTotal = (d.run.rewTotal || 0) + got; }); }
      else if ((DB.run.rewFlags || {}).task && !DB.run.rewDiag) { const b = $$("#tasks button, div.taskOverview button").map((x) => x.className + ":" + clean(x.textContent || "").trim().slice(0, 20)).slice(0, 6).join(" | "); mutate((d) => { d.run.rewDiag = 1; }); log("warn", "Teşhis (görev ödülü düğmesi bulunamadı): " + (b || "sayfada düğme yok")); }
      mutate((d) => { d.run.job.step = "daily"; d.run.job.t = now(); });
      j = job();
    }
    if (j.step === "daily") {
      const btn = dailyBtn();
      if (!btn) diagDaily("düğme yok");
      if (!btn || !dailyReady(btn)) { done(rnd(15, 25) * MIN); goHome(); return; }
      await sleep(rnd(800, 1500));
      btn.click();
      // 7.31.1: dile bakmadan: pencere 25-50-75-100 basamaklarından tanınır, içindeki düğme yazısından değil kendisinden bulunur
      let W = null; for (let i = 0; i < 20 && !W; i++) { await sleep(500); W = dailyWin(); }
      let got = 0, seen = "";
      for (let k = 0; k < 5 && W; k++) {
        let cr = null; for (let i = 0; i < 6 && !cr; i++) { cr = dailyBtns(W)[0] || null; if (!cr) await sleep(400); }
        if (!cr) break;
        seen = ctext(cr); const old = new Set(panelessBtns()), sig = W.textContent; actMark(); tapEl(cr);
        // ikinci ekran: yeni çıkan düğme (Collect / Topla / Al ...)
        let cl = null; for (let i = 0; i < 12 && !cl; i++) { await sleep(400); const N = panelessBtns().filter((b) => !old.has(b) && okBtn(b)); cl = N.find((b) => /collect|reward/i.test(b.className)) || N.find((b) => /green/i.test(b.className)) || N[0] || null; if (!cl && !W.isConnected) break; }
        if (cl) { seen += " → " + ctext(cl); actMark(); tapEl(cl); await sleep(rnd(1500, 2500)); got++; }
        else if (W.isConnected && W.textContent !== sig && !dailyBtns(W).length) { got++; break; } // tek basışta alındı
        else break;
        W = dailyWin(); if (!W) { await sleep(800); W = dailyWin(); }
      }
      if (got) log("ok", "🎁 " + got + " günlük görev sandığı toplandı");
      else if (!W && !seen) log("warn", "🎁 Günlük görev penceresi okunamadı, sonra tekrar bakılacak");
      else if (seen) log("warn", "🎁 Günlük ödül düğmesine basıldı (" + seen + ") ama ödül alınamadı. Bu satırın fotoğrafını Claude'a gönder");
      else log("info", "🎁 Günlük görevlere bakıldı, alınmayı bekleyen ödül yok");
      done(rnd(15, 25) * MIN); await sleep(rnd(1000, 2000)); goHome(); return;
    }
  }
  addTask({ id: "rew", name: "Görev ödülleri", navigates: true, enabled: () => cfg().rewOn, due: rewDue, run: rewRun });

  // Görev binaları: plana 2. sıradan, ucuzsa eklenir
  function questNeeds(v, S, capital) {
    if (!cfg().questOn) return [];
    const out = [];
    for (const q of v.questBld || []) {
      if (lvOf(S, q.gid) >= q.lv) continue;
      const t = needFor(S, q.gid, Math.min(q.lv, lvOf(S, q.gid) + 1), capital, 0); if (!t) continue;
      const c = costOf(t.gid, t.to); const sum = c[0] + c[1] + c[2] + c[3];
      if (sum <= cfg().questMax) out.push(Object.assign(t, { why: "görev" }));
    }
    return out.slice(0, 2);
  }

  // --- ROI: kendini en kısa sürede geri ödeyen yatırım (tarlalar + kaynak binaları)
  const RESB = { 5: 1, 6: 2, 7: 3, 8: 4, 9: 4 };
  function roiNeed(S, v, capital) {
    const bonus = [0, 0, 0, 0];
    for (const g in RESB) bonus[RESB[g] - 1] += 0.05 * lvOf(S, +g);
    const base = [0, 0, 0, 0];
    for (let id = 1; id <= 18; id++) { const s = S.slot[id]; if (s) base[s.gid - 1] += fieldProd(s.lv); }
    const cands = [];
    for (let id = 1; id <= 18; id++) {
      const s = S.slot[id]; if (!s || s.lv >= maxLv(s.gid, capital)) continue;
      const c = costOf(s.gid, s.lv + 1); const gain = (fieldProd(s.lv + 1) - fieldProd(s.lv)) * (1 + bonus[s.gid - 1]);
      cands.push({ slot: id, gid: s.gid, to: s.lv + 1, roi: (c[0] + c[1] + c[2] + c[3]) / Math.max(1, gain) });
    }
    for (const g in RESB) {
      const L = lvOf(S, +g); if (L >= 5) continue;
      const t = needFor(S, +g, L + 1, capital, 0); if (!t || t.gid !== +g) continue; // ön koşul eksikse önce o (ayrı değerlendirilmez)
      const c = costOf(+g, L + 1); const gain = base[RESB[g] - 1] * 0.05;
      cands.push(Object.assign(t, { roi: (c[0] + c[1] + c[2] + c[3]) / Math.max(1, gain) }));
    }
    cands.sort((a, b) => a.roi - b.roi);
    const b = cands[0]; if (!b) return null;
    b.why = "ROI ~" + Math.round(b.roi) + " saat";
    return b;
  }

  // --- Kahraman heybesi: merhem ve su kovası
  async function openInventory() {
    if (!location.pathname.startsWith("/hero/inventory")) { await sleep(rnd(1200, 2500)); nav("/hero/inventory"); return false; }
    for (let i = 0; i < 16; i++) { const w = $("#heroV2 .inventoryPageWrapper"); if (w && !w.classList.contains("loading") && $("div.heroItems div.heroItem", w)) return true; await sleep(400); }
    return !!$("div.heroItems div.heroItem");
  }
  const itemSlot = (id) => $("div.heroItems div.heroItem:not(.empty) .item" + id) ? $("div.heroItems div.heroItem:not(.empty) .item" + id).closest(".heroItem") : null;
  const itemCount = (slot) => { const c = slot && $(".count", slot); return c ? (num(c.textContent) || 1) : slot ? 1 : 0; };
  async function useItem(id, amount, label) {
    const slot = itemSlot(id); if (!slot) return 0;
    const have = itemCount(slot); const n = Math.max(1, Math.min(have, amount || 1));
    slot.click();
    let dlg = null; for (let i = 0; i < 12 && !dlg; i++) { await sleep(400); dlg = $(".dialogWrapper, #dialogContent"); }
    if (!dlg) return 0;
    await sleep(rnd(600, 1200));
    const inp = $('input[type="number"], input[type="text"]', dlg); if (inp) setVal(inp, n);
    await sleep(rnd(500, 900));
    const bts = $$("button", dlg).filter((b) => !b.disabled && !/disabled|gold|purple|videoFeature|cancel|grey/.test(b.className) && !costsGold(b) && !/cancel|iptal|abbrechen|close|kapat/i.test(b.textContent || ""));
    const ok = bts[bts.length - 1]; if (!ok) return 0;
    if (label) log("ok", label(n));
    actMark(); ok.click(); await sleep(rnd(1500, 2500));
    return n;
  }
  // Heybedeki kaynağı açık köye aktar: pencerede sırayla odun, kil, demir, tahıl kutuları var, en sağdaki tuş "aktar". Yazıya bakılmaz. Olduysa "" döner
  async function bagGive(want) {
    const f = want.findIndex((m) => m > 0), slot = f >= 0 && itemSlot(145 + f); if (!slot) return "heybede kaynak kutusu bulunamadı";
    const Q = 'input[type="text"], input[type="number"], input:not([type])', all = () => $$(Q).filter((x) => !panel.contains(x)), old = new Set(all());
    const box = () => { const N = all().filter((x) => !old.has(x)); if (N.length !== 4) return null; let e = N[0]; while (e && !(N.every((x) => e.contains(x)) && $$("button", e).filter((q) => q.offsetWidth > 60).length >= 2)) e = e.parentElement; return e && e !== document.body && e !== document.documentElement ? e : null; }; // tıklayınca açılan 4 kutulu pencere, adına bakılmaz
    slot.click(); let D = null; for (let i = 0; i < 14 && !D; i++) { await sleep(400); D = box(); } if (!D) return "aktarma penceresi açılmadı";
    await sleep(rnd(600, 1200)); const I = $$(Q, D);
    for (let i = 0; i < 4; i++) if (want[i] > 0) { setVal(I[i], want[i]); await sleep(rnd(250, 500)); }
    await sleep(rnd(600, 1000)); if (I.some((x, i) => (num(x.value) || 0) !== (want[i] || 0))) return "miktar yazılamadı";
    const B = $$("button", D).filter((b) => b.offsetWidth > 60 && !/gold|purple|videoFeature/.test(b.className) && !costsGold(b)), ok = B[B.length - 1];
    if (B.length < 2 || !ok || ok.disabled || /disabled/.test(ok.className)) return "aktar tuşu açılmadı";
    actMark(); ok.click(); await sleep(rnd(1800, 2800)); return "";
  }
  function ointDue() {
    if (job() && job().type === "oint") return 0;
    const c = cfg(), h = DB.run.hero; if (!c.ointOn || !c.advOn || !h || h.dead || h.home !== true || !(h.adv > 0)) return Infinity;
    if (h.health == null || h.health >= c.advMinHp || (DB.run.noOintUntil || 0) > now()) return Infinity;
    return 0;
  }
  async function ointRun() {
    let j = job(); if (!j) { j = { type: "oint", t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    if (j.c > 4) { setJob(null); return; }
    if (!(await openInventory())) return;
    const h = DB.run.hero || {}; const need = Math.max(1, Math.min(100, cfg().advMinHp + 30) - (h.health || 0));
    mutate((d) => { d.run.advNext = 0; });
    const n = await useItem(106, need, (k) => "🧴 Kahramana " + k + " merhem sürüldü, maceraya devam");
    setJob(null);
    if (n) { /* günlüğe tıklamadan önce yazıldı */ }
    else { mutate((d) => { d.run.noOintUntil = now() + 3 * 60 * MIN; }); log("info", "🧴 Heybede merhem yok, 3 saat bakılmayacak"); }
    await sleep(rnd(1000, 2000)); goHome();
  }
  addTask({ id: "oint", name: "Merhem", navigates: true, enabled: () => cfg().ointOn, due: ointDue, run: ointRun });
  // Diriltmeden önce su kovası
  async function tryBucket() {
    if ((DB.run.noBucketUntil || 0) > now()) return false;
    if (!(await openInventory())) return null; // sayfa değişiyor
    const n = await useItem(108, 1, () => "🪣 Kahraman su kovasıyla diriltiliyor");
    if (n) return true;
    mutate((d) => { d.run.noBucketUntil = now() + 6 * 60 * MIN; }); return false;
  }

  // --- SALDIRIDA KAÇIŞ: askerleri kendi köyüne takviye gönder, dalgalar geçince iptal et; kaynağı eğitime yatır, sonra iptal
  const EV = () => DB.run.evade || null;
  const setEV = (x) => mutate((d) => { d.run.evade = x; });
  function evadeTarget(did) {
    const me = DB.villages[did]; const others = (DB.order || Object.keys(DB.villages)).filter((d) => d !== did && DB.villages[d] && DB.villages[d].x != null);
    if (!others.length || !me || me.x == null) return null;
    others.sort((a, b) => dist(DB.villages[a], me) - dist(DB.villages[b], me));
    return others[0];
  }
  // Yeni saldırı görülünce: o köyün Toplanma Noktası'ndan dalgaları oku
  function evNo(d) { return ((DB.run.evNo || {})[d] || 0) > now(); } // Toplanma Noktası'nda saldırı görülmedi: bir süre yok say
  function evadePick() {
    // 7.13: iki köye birden saldırı gelince plan köyler arasında gidip gelmesin: başlamış kaçış bozulmaz, en erken varan önce
    const A = DB.run.attacks || {}, E = EV(), act = E && !E.done && now() < E.until; let best = null;
    for (const did in A) {
      const v = DB.villages[did]; if (!v || v.evadeOff || evNo(did)) continue; const arr = A[did].arrive || 0;
      if (act) {
        if (E.step !== "wait") continue;
        const left = E.first - now();
        if (E.did === did) {
          if (!E.fresh && left < 5 * MIN && left > 150000) return did; // varıştan ~5 dk önce dalgaları yeniden oku (sonradan gelen dalga kaçmasın)
          if (arr > now() && arr < E.first - 20000) return did;
          continue;
        }
        if (arr ? arr > now() + 3000 && arr < E.first - 20000 : left > 4 * MIN) return did;
        continue;
      }
      if (E && E.did === did && now() <= E.until) continue; // yeni bitti
      if (!best || (arr || Infinity) < best.arr) best = { did, arr: arr || Infinity };
    }
    return best ? best.did : null;
  }
  function atkHold() {
    const c = cfg(); if (!c.running || (!c.evOn && !c.evRes)) return null;
    const A = DB.run.attacks || {}, E = EV(); let arrive = 0, any = false;
    for (const d in A) { const v = DB.villages[d]; if (!v || v.evadeOff || evNo(d)) continue; any = true; if (A[d].arrive && (!arrive || A[d].arrive < arrive)) arrive = A[d].arrive; }
    if (E && !E.done && now() < E.until) { any = true; arrive = arrive || E.first; }
    // 7.12.10: saldırıya çok varken (10 dk'dan fazla) işler durmasın: inşaat/asker kaynağı harcar, yağma sürer. Son 10 dakikada her şey durur, kaçış ve kurtarma çalışır
    if (any && arrive && arrive - now() > 10 * MIN) return null;
    return any ? { arrive } : null;
  }
  function evadePlanDue() {
    const c = cfg(); if (!c.evOn && !c.evRes) return Infinity;
    return evadePick() ? 0 : Infinity;
  }
  // 7.11.9: gerçek Toplanma Noktası'na göre: saldırı tablosu başlığı "<oyuncu> <köy> raids|attacks <bizim köy>", varış "in 0:01:14 hrs."
  function incomingWaves(root, at) {
    root = root || document; at = at || PAGE_AT;
    const own = new Set(Object.keys(DB.villages).map((d) => clean((DB.villages[d] || {}).name || "").replace(/\s+/g, " ").trim().toLowerCase()).filter(Boolean));
    const out = [];
    for (const t of $$("table", root)) {
      if (t.parentElement && t.parentElement.closest("table")) continue;
      const cls = t.className || "";
      if (/\b(out|inReturn|inSupply|inReinforce)/i.test(cls) && !/\bin(Attack|Raid)\b/.test(cls)) continue;
      const r0 = (t.tHead && t.tHead.rows[0]) || (t.rows && t.rows[0]); if (!r0) continue;
      const head = clean(r0.textContent || "").replace(/\s+/g, " ").trim();
      let atk = /\bin(Attack|Raid)\b/.test(cls);
      if (!atk) {
        const m = head.match(/^(.*?)\s+(?:raids|attacks|plündert|greift|yağmal[a-zığüşöç]*|saldır[a-zığüşöç]*)\s+(?:an\s+)?(.+?)$/i);
        if (m && own.has(m[2].trim().toLowerCase()) && !/^(return|rückkehr|dönüş)/i.test(head)) atk = true;
        if (!atk && $$("img", r0).some((i) => /mark attack|attack/i.test((i.getAttribute("alt") || "") + " " + (i.getAttribute("title") || ""))) && !/^(return|rückkehr|dönüş)/i.test(head) && [...own].some((n) => head.toLowerCase().endsWith(n))) atk = true;
      }
      if (!atk) continue;
      let sec = NaN; const tm = $(".timer[value], [class*='timer'][value]", t); if (tm) sec = parseInt(tm.getAttribute("value") || "", 10);
      if (isNaN(sec)) { const m2 = clean(t.textContent || "").match(/(?:in|in\s+)\s*(\d+):(\d{2}):(\d{2})/i) || clean(t.textContent || "").match(/(\d+):(\d{2}):(\d{2})/); if (m2) sec = (+m2[1]) * 3600 + (+m2[2]) * 60 + (+m2[3]); }
      out.push(!isNaN(sec) && sec > 0 ? (tm && root === document ? timerEnd(tm, sec) : at + sec * 1000) : Infinity);
    }
    return out.sort((a, b) => a - b);
  }
  function readIncoming() { return incomingWaves(document, PAGE_AT).filter(isFinite); }
  // 7.13: kaçış sayfaları hep saldırıya uğrayan köyde açılır (yarım kalan iş başka köydeyse karışmasın) ve internet denemesiyle vakit kaybedilmez
  function evNav(u, did) {
    if (navigator.onLine === false) return;
    if (/^\d+$/.test(String(did)) && !/newdid=/.test(u)) u += (u.includes("?") ? "&" : "?") + "newdid=" + did;
    try { sessionStorage.setItem("betty7nav", JSON.stringify({ did: String(did), t: Date.now() })); } catch (e) { /* yok */ }
    leavingAt = now(); location.href = u;
  }
  // Zaman çizelgesi: tüccar → kalan kaynağı eğitime yatır → asker formunu hazırla → tam saniyede kaçır → dalgalar geçince geri çağır
  function evPlan(did, waves, old) {
    const first = waves[0], grp = waves.filter((t) => t - first <= 70000), last = grp[grp.length - 1], left = first - now();
    const lead = Math.max(8, Math.min(40, cfg().evLead)) * 1000, V0 = DB.villages[did] || {};
    const P = { did, noRes: !!(DB.run.pull && DB.run.pull.to === did && DB.run.pull.until > now()), to: evadeTarget(did), first, last, n: grp.length, total: waves.length, rest: waves.filter((t) => t > last), sendAt: first - lead, cancelAt: last + 4000, step: "wait", until: last + 120000, done: false, fresh: left < 5 * MIN };
    if (P.cancelAt - P.sendAt > 86000) P.sendAt = P.cancelAt - 86000; // geri çağırma en çok 90 sn
    if (P.sendAt > first - 4000 || left < 6000) P.noTroops = true;
    P.prepAt = P.sendAt - 40000;
    const base = P.noTroops || !P.to || !cfg().evOn ? first - 15000 : P.prepAt;
    P.resAt = base - 30000;
    if (cfg().evRes && !P.noRes && P.to && lvOf(villageState(V0), 17) >= 1) P.shipAt = base - 65000;
    if (old && old.did === did && !old.done) for (const k of ["shipDone", "shipN", "shipFix", "resDone", "resAt2", "resN"]) if (old[k] != null) P[k] = old[k];
    return P;
  }
  const evBase = (E) => (E.noTroops || !E.to || !cfg().evOn ? E.first - 15000 : E.prepAt || E.sendAt - 40000);
  function evFinish() {
    const E = EV(); if (!E) return;
    const rest = (E.rest || []).filter((t) => t > now() + 5000);
    mutate((d) => { const a = (d.run.attacks || {})[E.did]; if (a) { if (rest.length) { a.arrive = rest[0]; a.seen = now(); } else if (!a.arrive || a.arrive <= E.last + 2000) delete d.run.attacks[E.did]; } });
    if (rest.length) { const P = evPlan(E.did, rest); setEV(P); log("err", "🛡️ Sıradaki dalga " + clock(P.first) + ", yeniden kaçış hazırlanıyor"); return; }
    setEV(Object.assign({}, E, { done: true, until: now() + 5000 }));
  }
  // 7.41: Toplanma Noktası'nın ana sayfası sadece ilk 10 satırı gösteriyor (80 yağma dönerken saldırı görünmüyordu). Süzgeçle: sadece saldırılar / sadece bizim takviyeler
  const RP_IN = "/build.php?gid=16&tt=1&filter=1&subfilters=1", RP_OUT = "/build.php?gid=16&tt=1&filter=2&subfilters=5";
  async function evadeScanRun() {
    const did = evadePick();
    if (!did) return;
    const nm = (DB.villages[did] || {}).name || did;
    if (DB.activeDid !== did && did !== "tek") { evNav("/dorf1.php?newdid=" + did, did); return; }
    const u = new URL(location.href);
    if (pageKind() !== "build" || u.searchParams.get("tt") !== "1" || u.searchParams.get("filter") !== "1" || now() - PAGE_AT > 60000) { evNav(RP_IN, did); return; }
    await sleep(800);
    const cur = EV(), act = cur && !cur.done && now() < cur.until;
    let waves = readIncoming().filter((t) => t > now() + 1000);
    { const A0 = (DB.run.attacks || {})[did];
      if (!waves.length && A0 && A0.src === "mov" && A0.arrive && A0.arrive > now() + 3000) { waves = [A0.arrive]; log("warn", "🛡️ Toplanma Noktası okunamadı, ana sayfadaki varış saati (" + clock(A0.arrive) + ") kullanılıyor"); } }
    if (!waves.length) {
      mutate((d) => { d.run.evNo = d.run.evNo || {}; d.run.evNo[did] = now() + 10 * MIN; if (d.run.attacks) delete d.run.attacks[did]; if (act && cur.did === did) Object.assign(d.run.evade, { done: true, until: now() }); });
      log("info", "🛡️ " + nm + ": Toplanma Noktası'nda gelen saldırı yok, alarm kapatıldı");
      goHome(); return;
    }
    mutate((d) => { d.run.attacks = d.run.attacks || {}; d.run.attacks[did] = Object.assign({ did, name: nm }, d.run.attacks[did] || {}, { arrive: waves[0], n: waves.length, seen: now() }); });
    if (act && cur.did !== did && waves[0] >= cur.first - 20000) { // önce öbür köy: bu köy sırada
      log("warn", "🛡️ " + nm + " köyüne de saldırı var (" + clock(waves[0]) + "), sıraya alındı" + (waves[0] < cur.cancelAt + 60000 ? ". İki saldırı çok yakın: Betty ikisine birden yetişemeyebilir, bu köyün askerini elle kaçır" : "")); if (waves[0] < cur.cancelAt + 60000 && cfg().atkSound) beep(6);
      goHome(); return;
    }
    const P = evPlan(did, waves, cur); chNote(did, waves);
    if (!P.to && cfg().evOn) log("warn", "🛡️ Askerleri kaçıracak ikinci köy yok, sadece kaynak kurtarılacak");
    setEV(P);
    log("err", "🛡️ " + nm + ": " + P.n + " dalga " + clock(P.first) + "–" + clock(P.last) + (P.noTroops ? " · askerleri kaçırmaya vakit yok, kaynak kurtarılıyor" : P.to && cfg().evOn ? " · askerler " + clock(P.sendAt) + "'de kaçacak, " + clock(P.cancelAt) + "'de dönecek" : "") + (P.rest.length ? " (sonraki " + P.rest.length + " dalga ayrıca)" : ""));
    if (evBase(P) - now() > 90000) goHome(); else evadeArm();
  }
  // Tam saniyede iş yapan ayrı döngü (Betty'nin normal turundan bağımsız)
  let evTimer = null, evVerT = null, evWork = false;
  const evOutRows = (doc) => $$(".troop_details", doc).filter((r) => /\bout/.test(r.className));
  // Bizim takviye satırı: hedef köyün adı başlıkta yazar. Dışarıdaki yağmalar karışmasın
  const evOurRow = (rows, T) => rows.filter((r) => T.name && clean(r.textContent || "").replace(/\s+/g, " ").toLowerCase().includes(String(T.name).toLowerCase()));
  async function evadeVerify() {
    evVerT = null; let E = EV(); if (!E || E.done) return;
    try {
      if (E.sentAt && !E.vOk && !E.vFail) {
        const out = evOurRow(evOutRows(await fetchDoc(RP_OUT + (E.did !== "tek" ? "&newdid=" + E.did : ""))), DB.villages[E.to] || {});
        E = EV(); if (!E || E.done || !E.sentAt) return;
        if (out.length) { mutate((d) => { d.run.evade.vOk = true; }); log("ok", "🛡️ ✓ Doğrulandı: askerler yolda"); }
        else if (now() < E.first - 6000 && (E.retry || 0) < 2) { mutate((d) => { Object.assign(d.run.evade, { step: "wait", sentPrev: E.sentAt, sentAt: null, retry: (E.retry || 0) + 1 }); }); log("warn", "🛡️ Askerler yola çıkmamış görünüyor, tekrar bakılıyor (" + ((E.retry || 0) + 1) + "/2)"); return evadeArm(); }
        else { mutate((d) => { d.run.evade.vFail = true; }); log("err", "🛡️ ❌ Askerlerin gittiği doğrulanamadı! Elle kontrol et"); if (cfg().atkSound) beep(6); }
      }
    } catch (e) { log("warn", "🛡️ Doğrulama yapılamadı: " + e.message); }
  }
  // 7.41: kaçıştan sonra eve giren birlikler (dönen yağma, dönen ordu) saldırıya yakalanmasın: girer girmez arkadan yeniden çıkarılır
  let lateT = null, lateBusy = false;
  const lateOn = (E) => !!(E && !E.done && E.step === "sent" && cfg().evOn && E.to && now() < E.last + 1500);
  const lateNext = (E) => (E.late || []).filter((t) => t > now() - 300 && t < E.last + 1000).sort((a, b) => a - b)[0];
  const lateSoon = () => { const E = EV(); if (!lateOn(E)) return false; const t = lateNext(E); return lateBusy || (t != null && t - now() < 5000); };
  function lateArm() {
    const E = EV(); if (lateT || lateBusy || !lateOn(E)) return;
    const t = E.late ? lateNext(E) : Math.max(now(), (E.sentAt || 0) + 1500); if (t == null) return;
    lateT = setTimeout(() => { lateT = null; lateRun(E.late ? t : 0).catch((e) => log("warn", "🛡️ Eve dönenlere bakılamadı: " + e.message)).finally(() => { lateBusy = false; lateArm(); }); }, Math.max(50, (E.late ? t - 250 : t) - now()));
  }
  async function lateSend(E) {
    const T = DB.villages[E.to] || {}, doc = await fetchDoc("/build.php?gid=16&tt=2" + (E.did !== "tek" ? "&newdid=" + E.did : ""));
    const form = $("#troopSendForm", doc) || ($('input[name="troop[t1]"]', doc) || { closest: () => null }).closest("form"); if (!form) return 0;
    const w = { tr: {}, hero: false, ev: 5 }; let n = 0;
    for (let u = 1; u <= (cfg().evHero ? 11 : 10); u++) { const h = homeOf($('input[name="troop[t' + u + ']"]', form)); if (!(h > 0)) continue; n += h; if (u === 11) w.hero = true; else w.tr[u] = h; }
    if (!n) return 0;
    const q = await atkPrepare({ x: T.x, y: T.y, waves: [w] }, form); if (q.error) throw new Error(q.error);
    if (now() > E.last + 1500) return 0;
    const x = await postDoc(q.waves[0].action, q.waves[0].body); return x.ok ? n : 0;
  }
  async function lateRun(t) {
    let E = EV(); if (!lateOn(E) || !haveLock() || (DB.villages[E.to] || {}).x == null) return; lateBusy = true;
    const mark = (n) => { mutate((d) => { const e = d.run.evade; if (!e.sentAt) { e.sentAt = now(); e.vOk = true; } e.lateN = (e.lateN || 0) + n; }); };
    if (!t) {
      const n = await lateSend(E); if (n) { mark(n); log("ok", "🛡️ Kaçıştan sonra köyde görünen " + n + " asker de çıkarıldı"); }
      const L = [];
      for (let g = 1; g <= 5; g++) { // gelenler en erken varandan başlayıp 10'ar sayfalanıyor
        const t0 = now(), doc = await fetchDoc("/build.php?gid=16&tt=1&filter=1&subfilters=1,2,3&page=" + g + (E.did !== "tek" ? "&newdid=" + E.did : "")), at = (t0 + now()) / 2, B = $$(".troop_details, table.incomingTroops", doc); let far = false;
        for (const b of B) {
        const hd = clean(((b.rows && b.rows[0]) || b).textContent || ""); if (!/\binReturn/.test(b.className) && !/return from|rückkehr|dönüş|geri dön/i.test(hd)) continue;
        const m = $(".timer[value], [class*='timer'][value]", b), tx = clean(b.textContent || "").match(/(\d+):(\d{2}):(\d{2})/), sec = m ? parseInt(m.getAttribute("value"), 10) : tx ? +tx[1] * 3600 + +tx[2] * 60 + +tx[3] : NaN; if (sec >= 0) { L.push(at + sec * 1000); if (at + sec * 1000 > E.last + 2000) far = true; }
      }
        if (far || B.length < 10) break;
      }
      const late = [...new Set(L.map((x) => Math.round(x / 1000) * 1000))].filter((x) => x < E.last + 1000);
      mutate((d) => { d.run.evade.late = late; });
      if (late.length) log("warn", "🛡️ Saldırı anında eve dönen birlik var (" + late.slice(0, 4).map(clock).join(", ") + "), girer girmez yeniden çıkarılacak");
      return;
    }
    for (let i = 0; i < 26 && now() < Math.min(E.last + 1500, t + 3000); i++) {
      const n = await lateSend(E); if (n) { mark(n); log("ok", "🛡️ Eve yeni dönen " + n + " asker hemen geri çıkarıldı (" + clock(now()) + ")"); if (now() > t + 2400) break; E = EV(); }
      await sleep(60);
    }
    mutate((d) => { d.run.evade.late = (d.run.evade.late || []).filter((x) => x > t); });
  }
  function evadeArm() {
    let E = EV(); if (!E || E.done) return; lateArm();
    if (!evVerT && E.sentAt && !E.vOk && !E.vFail) evVerT = setTimeout(evadeVerify, 2000);
    if (now() > E.until) { evFinish(); E = EV(); if (!E || E.done) return; }
    clearTimeout(evTimer);
    const res = cfg().evRes && !E.noRes, base = evBase(E);
    const next = E.step === "wait" ? (res && E.shipAt && !E.shipDone ? Math.min(E.shipAt, base) : res && !E.resDone && now() < base - 10000 ? Math.min(E.resAt, base) : base) : E.step === "armed" ? E.sendAt : E.cancelAt;
    evTimer = setTimeout(evadeStep, Math.max(50, Math.min(2e9, (E.step === "sent" && res && !E.resDone && now() < E.last ? now() : next) - now())));
  }
  function evRadio(form) {
    const rs = $$('input[name="eventType"]', form);
    const lbl = (r) => { const l = r.closest("label") || (r.id && $('label[for="' + r.id + '"]')); if (l) return l.textContent || ""; let n = r.nextSibling, t = ""; for (let i = 0; i < 3 && n && n.nodeName !== "INPUT" && !(n.querySelector && n.querySelector("input")); i++, n = n.nextSibling) t += n.textContent || ""; return t; };
    return rs.find((r) => /reinforce|takviye|destek|unterst/i.test(lbl(r))) || rs.find((r) => r.value === "5") || null;
  }
  async function evadeStep() {
    const again = (ms) => { clearTimeout(evTimer); evTimer = setTimeout(evadeStep, ms); };
    const E0 = EV(); if (!E0 || E0.done) return;
    if (evWork) return again(500);
    if (leavingAt && now() - leavingAt < 8000) return again(700); // sayfa yükleniyor
    if (lateSoon()) return again(400); // eve dönen birlik çıkarılırken sayfa değişmesin
    if (busy && E0.first - now() > 25000) return again(700); // yarım tıklama bitsin
    if (!cfg().running || !haveLock()) return again(5000);
    evWork = true;
    try { await evadeDo(); } catch (e) { log("err", "🛡️ Kaçış: " + e.message); again(1500); } finally { evWork = false; }
  }
  // Kaynağı kışlada 1. birliğe yatır
  async function evTrain(E) {
    const skip = () => { mutate((d) => { d.run.evade.resDone = true; }); evadeArm(); };
    if (lvOf(villageState(DB.villages[E.did] || {}), 19) < 1) return skip();
    if (pageKind() !== "build" || (buildPageInfo() || {}).gid !== 19 || DB.activeDid !== E.did) { if ((E.resTry || 0) >= 3) return skip(); mutate((d) => { d.run.evade.resTry = (E.resTry || 0) + 1; }); evNav("/build.php?gid=19", E.did); return; }
    await sleep(400);
    const inp = $('input[name="t1"]'), mx = inp ? pageMax(inp) : 0;
    if (!(inp && mx > 0)) return skip();
    setVal(inp, mx); await sleep(300);
    const bt = trainButton(inp); if (!bt) return skip();
    mutate((d) => { Object.assign(d.run.evade, { resDone: true, resAt2: now(), resN: mx }); });
    log("ok", "🛡️ Kaynak " + mx + " " + uName(1) + " eğitimine yatırıldı"); actMark(); bt.click(); setTimeout(evadeArm, 1500);
  }
  async function evadeDo() {
    let E = EV(); if (!E || E.done) return;
    const T = DB.villages[E.to] || {}, res = cfg().evRes && !E.noRes, base = evBase(E), troops = !!(cfg().evOn && E.to && !E.noTroops);
    const here = E.did === "tek" || DB.activeDid === E.did;
    if (E.step === "wait") {
      // 1) kaynakları tüccarla öbür köye
      if (res && E.shipAt && E.shipDone && E.shipN && !E.shipFix && here && now() < base - 14000 && pageKind() === "build" && (buildPageInfo() || {}).gid === 17) {
        const mr = merchShort(pageErr());
        if (mr) { mutate((d) => { Object.assign(d.run.evade, { shipDone: false, shipFix: mr, shipTry: 0 }); }); log("warn", "🛡️ 🐫 Tüccar yetmedi, taşınabilen kadarı yollanıyor"); return evadeArm(); }
      }
      if (res && E.shipAt && !E.shipDone && now() < base) {
        const shipDone = (msg, lv) => { mutate((d) => { d.run.evade.shipDone = true; }); if (msg) log(lv || "warn", msg); return evadeArm(); };
        if (now() > base - 14000) return shipDone("🛡️ Tüccara vakit yok, önce askerler");
        if (now() < E.shipAt - 2000) return evadeArm();
        const u = new URL(location.href);
        if (!here || pageKind() !== "build" || (buildPageInfo() || {}).gid !== 17 || u.searchParams.get("t") !== "5") { if ((E.shipTry || 0) >= 3) return shipDone("🛡️ Pazar yeri açılamadı"); mutate((d) => { d.run.evade.shipTry = (E.shipTry || 0) + 1; }); evNav("/build.php?gid=17&t=5" + (T.x != null ? "&x=" + T.x + "&y=" + T.y : ""), E.did); return; }
        await sleep(900);
        const st = readStock(document, true); const have = st ? st.res.map((r) => Math.floor(Math.max(0, r || 0) / 100) * 100) : [0, 0, 0, 0];
        if (have.reduce((a, b) => a + b, 0) < 500) return shipDone("", "info");
        const boxes = resBoxes(); if (!boxes) return shipDone("🛡️ Pazar yeri kutuları bulunamadı, kaynak gönderilemedi");
        const root = $("#build") || document;
        const xi = $('input[name="x"]', root), yi = $('input[name="y"]', root);
        if (xi && yi && T.x != null && !(+xi.value === T.x && +yi.value === T.y && String(xi.value).trim() !== "")) { setVal(xi, T.x); setVal(yi, T.y); for (const e of [xi, yi]) e.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); await sleep(600); }
        let part = E.shipFix || 1, amts = have.slice(), send = null;
        for (let k = 0; k < 7; k++) {
          amts = have.map((x) => Math.floor((x * part) / 100) * 100);
          for (let i = 0; i < 4; i++) setVal(boxes[i], amts[i] > 0 ? amts[i] : "");
          await sleep(600);
          send = $("#enabledButton:not(.gold), button.send:not(.gold)", root) || $$('button[type="submit"]:not(.gold), button.green:not(.gold)', boxes[0].closest("form") || root).find((b) => !b.disabled && !costsGold(b));
          if (send && !send.disabled) break;
          part = part * 0.6; if (amts.reduce((a, b) => a + b, 0) < 400) break;
        }
        if (!send || send.disabled) return shipDone("🛡️ Tüccar yok ya da gönder düğmesi kapalı, kaynaklar eğitime yatırılacak");
        mutate((d) => { d.run.evade.shipDone = true; d.run.evade.shipN = amts.reduce((a, b) => a + b, 0); });
        log("ok", "🛡️ 🐫 Tüccarlar " + (T.name || "öbür köy") + " köyüne kaynak götürüyor (yağmalanmasın diye): " + amts.map((x, i) => fmtN(x) + " " + RES_TR[i].toLowerCase()).join(", ") + (part < 1 ? " · tüccar hepsini taşıyamadı, kalanı eğitime yatırılacak" : ""));
        actMark(); send.click();
        for (let i = 0; i < 6; i++) { await sleep(400); const b = $(".dialogWrapper button.green, #dialogContent button.green, .modal button.green"); if (b && !b.disabled && !costsGold(b)) { b.click(); break; } }
        await sleep(1000); return evadeArm();
      }
      // 2) kalan kaynağı eğitime (askerler çıkmadan önce; vakit yoksa asker önce gider, bu sonra yapılır)
      if (res && !E.resDone && now() >= E.resAt - 2000 && now() < base - (troops ? 10000 : 0)) return evTrain(E);
      if (!troops) { if (now() < base - 500) return evadeArm(); mutate((d) => { d.run.evade.step = "sent"; }); return evadeArm(); }
      if (now() < base - 500) return evadeArm();
      // 3) gönderme formu → onay sayfası
      if (now() > E.first - 2500) { mutate((d) => { Object.assign(d.run.evade, { step: "sent", noTroops: !E.sentPrev, sentAt: E.sentPrev || null, vFail: true }); }); if (!E.sentPrev) { log("err", "🛡️ ❌ Askerler vaktinde çıkarılamadı"); if (cfg().atkSound) beep(6); } return evadeArm(); }
      if (here && $("#confirmSendTroops, button.rallyPointConfirm")) { mutate((d) => { d.run.evade.step = "armed"; }); return evadeArm(); }
      const form = here ? $("#troopSendForm") || ($('input[name="troop[t1]"], input[name="troops[0][t1]"]') || { closest: () => null }).closest("form") : null;
      if (!form || pageKind() !== "build") { evNav("/build.php?gid=16&tt=2&x=" + T.x + "&y=" + T.y, E.did); return; }
      let any = 0;
      for (let u = 1; u <= (cfg().evHero ? 11 : 10); u++) { const e = $('input[name="troop[t' + u + ']"], input[name="troops[0][t' + u + ']"]', form); const h = homeOf(e); if (h > 0) { setVal(e, h); any += h; } }
      if (!any) {
        if (E.sentPrev) { mutate((d) => { Object.assign(d.run.evade, { step: "sent", sentAt: E.sentPrev, vOk: true }); }); log("ok", "🛡️ ✓ Köyde asker kalmamış: kaçış başarılı"); }
        else { mutate((d) => { Object.assign(d.run.evade, { step: "sent", noTroops: true }); }); log("info", "🛡️ Köyde kaçırılacak asker yok"); }
        return evadeArm();
      }
      const xi = $('input[name="x"]', form), yi = $('input[name="y"]', form); if (xi && yi) { setVal(xi, T.x); setVal(yi, T.y); }
      const r = evRadio(form);
      const send = ($('button[type="submit"]#ok, button#btn_ok, button[type="submit"][name="ok"], button[type="submit"]:not([name="back"])', form) || formBtn(form));
      if (!r || !send || (E.formTry || 0) >= 4) { mutate((d) => { Object.assign(d.run.evade, { step: "sent", noTroops: true }); }); const er = clean(($("#build .error, .errorMessage, .error") || {}).textContent || "").trim().slice(0, 100); log("err", "🛡️ ❌ Askerler gönderilemiyor (" + (!r ? "takviye seçeneği yok" : !send ? "gönder düğmesi yok" : "oyun kabul etmedi" + (er ? ": " + er : "")) + "). Elle kaçır!"); if (cfg().atkSound) beep(6); return evadeArm(); }
      r.click();
      mutate((d) => { Object.assign(d.run.evade, { count: any, formTry: (E.formTry || 0) + 1 }); });
      send.click(); setTimeout(evadeArm, 4000); return;
    }
    if (E.step === "armed") {
      const cb = here ? $("#confirmSendTroops, #troopSendForm button.rallyPointConfirm, button.rallyPointConfirm") : null;
      if (!cb) { mutate((d) => { d.run.evade.step = "wait"; }); return evadeArm(); }
      // onay sayfası gerçekten kendi köyümüze TAKVİYE mi? (yanlışlıkla saldırı ya da başka yer olmasın)
      const val = (k) => { const e = $$('input[name="' + k + '"]').pop(); return e ? e.value : null; };
      const ev = val("eventType"), cx = val("x"), cy = val("y");
      if ((ev != null && ev !== "5" && /^[34]$/.test(ev)) || (cx != null && cx !== "" && +cx !== T.x) || (cy != null && cy !== "" && +cy !== T.y)) { log("err", "🛡️ Onay sayfası takviye göstermiyor, form yeniden hazırlanıyor"); mutate((d) => { d.run.evade.step = "wait"; }); evNav("/build.php?gid=16&tt=2&x=" + T.x + "&y=" + T.y, E.did); return; }
      if (now() < E.sendAt - 300) return evadeArm();
      mutate((d) => { Object.assign(d.run.evade, { step: "sent", sentAt: now() }); });
      log("ok", "🛡️ " + (E.count || "") + " asker " + (T.name || "") + " köyüne kaçırıldı (" + clock(now()) + ")");
      actMark(); cb.click(); setTimeout(evadeArm, 3000); return;
    }
    // --- askerler yolda (ya da gönderilecek asker yok)
    if (res && !E.resDone && now() < E.last - 1000) return evTrain(E);
    if (now() < E.cancelAt) return evadeArm();
    if (E.sentAt && !E.troopsBack) {
      if (now() - E.sentAt < 88000) {
        const u = new URL(location.href);
        if (!here || pageKind() !== "build" || u.searchParams.get("tt") !== "1" || u.searchParams.get("filter") !== "2" || PAGE_AT < E.sentAt) { evNav(RP_OUT, E.did); return; }
        await sleep(400);
        const rows = evOutRows(document).filter((r) => $(".abort", r)), ours = evOurRow(rows, T), row = ours[0] || (rows.length === 1 ? rows[0] : null), more = ours.length > 1 && (E.backN || 0) < 6;
        const ab = row && ($(".abort a", row) || $(".abort button", row) || $(".abort img", row) || $(".abort", row));
        if (!ab && (E.backTry || 0) < 2) { mutate((d) => { d.run.evade.backTry = (E.backTry || 0) + 1; }); await sleep(800); evNav(RP_OUT, E.did); return; }
        mutate((d) => { if (more) d.run.evade.backN = (E.backN || 0) + 1; else d.run.evade.troopsBack = true; });
        if (ab) { log("ok", "🛡️ Askerler geri çağrıldı, saldırı boşa düştü"); actMark(); ab.click(); await sleep(400); const c = $(".dialogWrapper button.green, #dialogContent button.green"); if (c && !costsGold(c)) c.click(); }
        else log("warn", "🛡️ İptal düğmesi bulunamadı, askerler " + (T.name || "öbür köy") + " köyüne takviye olarak varacak");
        await sleep(1200); if (more) { evNav(RP_OUT, E.did); return; }
      } else { mutate((d) => { d.run.evade.troopsBack = true; }); log("warn", "🛡️ 90 sn geçti, askerler takviye olarak varacak"); }
    }
    // eğitimi iptal et, kaynak geri (oyun izin vermiyorsa bir kere dener, bir daha uğraşmaz)
    E = EV();
    if (E.resAt2 && !E.resBack && !DB.run.noTrainCancel) {
      if (DB.activeDid !== E.did || pageKind() !== "build" || (buildPageInfo() || {}).gid !== 19) { if (!E.cxTry) { mutate((d) => { d.run.evade.cxTry = 1; }); evNav("/build.php?gid=19", E.did); return; } }
      else {
        await sleep(400);
        const ab = $$("table.under_progress tbody tr, .under_progress tr, .trainingQueue tr").map((r) => $(".abort a", r) || $(".abort button", r) || $("a.abort", r) || $("button.abort", r) || $(".del", r) || $("button.cancel", r) || $("[class*='abort']", r)).filter(Boolean).pop();
        mutate((d) => { d.run.evade.resBack = true; if (!ab) d.run.noTrainCancel = 1; });
        if (ab) { log("ok", "🛡️ Eğitim iptal edildi, kaynak geri geldi"); actMark(); ab.click(); await sleep(400); const c = $(".dialogWrapper button.green, #dialogContent button.green"); if (c && !costsGold(c)) c.click(); await sleep(1200); }
        else log("info", "🛡️ Oyun eğitimi iptal ettirmiyor: kaynak asker olarak kaldı");
      }
    }
    evFinish();
    E = EV(); if (E && !E.done) return evadeArm();
    goHome();
  }
  addTask({ id: "evscan", name: "Saldırı planı", navigates: true, enabled: () => false, due: evadePlanDue, run: evadeScanRun }); // 7.11.1: tick içinde, molalardan bağımsız

  // ================================================================== 7.42: DÖNEN ORDU. Bize saldıran ordunun evine gireceği saniye hesaplanır, 2 saniye arkasından vurulur
  const CHSP = { 1: [6, 5, 7, 16, 14, 10, 4, 3], 2: [7, 7, 6, 9, 10, 9, 4, 3], 3: [7, 6, 17, 19, 16, 13, 4, 3], 6: [7, 6, 7, 16, 15, 10, 4, 3], 7: [6, 6, 19, 16, 15, 14, 4, 3], 8: [6, 9, 8, 6, 16, 9, 4, 3], 9: [7, 7, 5, 9, 12, 9, 4, 3] };
  const chWay = (sp, d) => Math.round((d / (sp * TSPD)) * 3600) * 1000; // oyun yolu tam saniyeye yuvarlıyor
  const chAll = () => DB.run.chase || [];
  const chSet = (id, f) => mutate((d) => { const c = (d.run.chase || []).find((x) => x.id === id); if (c) f(c); });
  const chHold = (did) => chAll().some((c) => c.own === did && (c.st === "scout" || c.st === "wait" || c.st === "plan") && now() < c.fire + 60000);
  function chNote(did, ts, f0) {
    if (!cfg().chOn) return; const Q = DB.run.chT || [], add = ts.filter((t) => isFinite(t) && t > now() - 2000 && !Q.some((q) => q.did === did && Math.abs(q.t - t) < 4000)); if (!add.length) return;
    mutate((d) => { d.run.chT = (d.run.chT || []).concat(add.map((t) => ({ did, t, f0: f0 || now() }))).slice(-60); });
  }
  const gNow = () => now() + gOff();
  // Savunma raporu: kim, nereden, hangi askerle, tam saniyesi
  function chParse(doc) {
    const tx = (e) => clean(e.textContent || "").replace(/\s+/g, "").trim(), N = /^\d[\d.,]*$/, T = [];
    for (const t of $$("table", doc)) { const R = $$("tr", t).filter((tr) => tr.closest("table") === t).map((tr) => $$("td", tr).filter((e) => e.closest("table") === t).map(tx)).filter((q) => q.length >= 10 && q.every((x) => N.test(x))).map((q) => q.map((x) => num(x) || 0)); if (R.length) T.push({ R, u: +((((($("img.unit, .unit", t) || { getAttribute: () => "" }).getAttribute("class")) || "").match(/\bu(\d+)\b/) || [])[1] || 0) }); }
    const xy = (e) => { const id = +(e.getAttribute("href").match(/[?&]d=(\d+)/) || [])[1], row = Math.floor((id - 1) / WORLD); return { x: id - row * WORLD - 201, y: 200 - row }; }, L = $$('a[href*="d="]', doc).filter((a) => /(?:map|karte)[^?]*\?(?:[^#]*&)?d=\d+/.test(a.getAttribute("href") || "")), a = L[0]; if (!a || !T.length) return null;
    const p = xy(a), B = a.parentElement, al = $$('a[href*="alliance"]', B).find((x) => clean(x.textContent || "").trim() && !/alliance\/0*$/.test(x.getAttribute("href") || "")), pl = $('a[href*="profile"]', B);
    const m = clean((($("#build, #content, .contentContainer", doc) || doc.body || doc).textContent) || "").match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})\D{1,6}(\d{1,2}):(\d{2}):(\d{2})/); if (!m) return null;
    const at = new Date((+m[3] < 100 ? 2000 : 0) + +m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]).getTime(); // oyun saati
    const S = T[0].R[0], D = T[0].R[1] || [], X = T[0].R[2] || [];
    return { x: p.x, y: p.y, us: L[1] ? xy(L[1]) : null, vn: clean(a.textContent || "").trim(), pl: pl ? clean(pl.textContent || "").trim() : "", al: al ? clean(al.textContent || "").trim() : "", tr: T[0].u ? Math.floor((T[0].u - 1) / 10) + 1 : 0, at, sent: S, left: S.map((n, i) => Math.max(0, n - (D[i] || 0))), odd: X.some((n) => n > 0) };
  }
  const chArmy = (tr, L) => { const nm = (TRIBES[tr] || {}).u || []; return L.map((n, i) => (n ? fmtN(n) + " " + (i === 10 ? "kahraman" : (nm[i] || {}).n || i + 1 + ". asker") : "")).filter(Boolean).join(", "); };
  const chSay = (c, t, lv) => { log(lv || "warn", "🔁 " + (c.pl || "?") + " (" + c.x + "|" + c.y + "): " + t); };
  function chRing(t) { try { if (window.Notification && Notification.permission === "granted") new Notification("Travian: dönen ordu", { body: t, tag: "betty-ch" }); } catch (e) { /* yok */ } }
  async function chReports(kind) {
    const doc = await fetchDoc("/report/" + kind), out = [];
    for (const a of $$('a[href*="id="]', doc)) { const h = (a.getAttribute("href") || "").replace(/&amp;/g, "&"), m = h.match(/^(?:\/report)?\/?\?id=([^&]+)/), t = clean(a.textContent || "").replace(/\s+/g, " ").trim(); if (!m || !t) continue; const id = decodeURIComponent(m[1]).split("|")[0]; if (!out.some((o) => o.id === id)) out.push({ id, t, href: "/report?id=" + m[1] }); }
    return out;
  }
  async function chLook() { // yeni savunma raporları
    const seen = DB.run.chSeen || [], L = (await chReports("defensive")).slice(0, 8).filter((r) => !seen.includes(r.id)); let n = 0;
    for (const r of L) {
      const q = chParse(await fetchDoc(r.href)); await sleep(rnd(200, 500)); mutate((d) => { d.run.chSeen = (d.run.chSeen || []).concat([r.id]).slice(-80); }); if (!q || gNow() - q.at > 10 * MIN || Object.values(DB.villages).some((v) => v.x === q.x && v.y === q.y)) continue;
      n++; await chJudge(Object.assign(q, { id: r.id })).catch((e) => log("warn", "🔁 Dönen ordu hesaplanamadı: " + e.message));
    }
    return n;
  }
  async function chJudge(c) {
    const army = chArmy(c.tr, c.left), sp = CHSP[c.tr], v0 = Object.values(DB.villages).filter((v) => v.x != null); if (!c.left.some((n) => n > 0)) return;
    // hangi köyümüze geldi: raporun saniyesi, beklenen varışla eşleşir
    const Q = (DB.run.chT || []).filter((q) => Math.abs(q.t + gOff() - c.at) < 5000), our = c.us && Object.keys(DB.villages).find((k) => DB.villages[k].x === c.us.x && DB.villages[k].y === c.us.y), q = Q.find((z) => z.did === our) || (our ? {} : Q[0]), to = DB.villages[our || (q && q.did)]; const no = (why) => { chSay(c, army + " · vurulmayacak: " + why, "info"); };
    if (!to || to.x == null) return no("hangi köyümüze geldiği anlaşılmadı");
    const d = dist(c, to), slow = sp ? Math.min(...c.left.slice(0, 8).map((n, i) => (n > 0 ? sp[i] : Infinity))) : 0;
    if (!sp || c.left[8] || c.left[9] || !isFinite(slow)) return no("askerlerinin hızı kesin bilinmiyor");
    const way = chWay(slow, d), home = c.at + way, left = home - gNow();
    chSay(c, army + " evine dönüyor, varışı " + gclock(home - gOff()) + " (oyun saati)" + (c.left[10] || d > 20 ? " civarı" : ""), "info");
    if (c.left[10]) return no("yanında kahraman var, harita takılıysa daha erken döner");
    if (c.odd) return no("raporda tuzak satırı var, dönen sayı kesin değil");
    if (d > 20) return no("20 kareden uzak, Turnuva Alanı yolunu kısaltıyor olabilir");
    if (q.f0 && q.t - q.f0 > way + 5000) return no("gelişi hesaptan uzun sürmüş, dönüş saniyesi kesin değil");
    if (c.al && !cfg().chAlly) { chRing(c.pl + " ordusu " + gclock(home - gOff()) + "'de evinde (oyun saati). Birliği var, vurulmadı."); return no("[" + c.al + "] birliğinin üyesi, arkadaşlarıyla geri gelebilir"); }
    if (truceHit(home - gOff())) return no("ateşkes var");
    // hangi köyden, hangi askerle yetişilir
    const back = DB.activeDid, O = []; let sc = null; const su = scU();
    try {
      for (const did in DB.villages) {
        const v = DB.villages[did]; if (v.x == null || !hasRP(did)) continue; const dv = dist(c, v), f = sendFormOf(await fetchDoc("/build.php?gid=16&tt=2" + (did !== "tek" ? "&newdid=" + did : "")), did); await sleep(rnd(200, 400)); if (!f) continue;
        const sh = homeOf($('input[name="troop[t' + su + ']"]', f)), st = now() + travelMin(su, dv) * MIN; if (sh > 0 && (!sc || st < sc.t)) sc = { did, n: Math.min(5, sh), t: st };
        for (let u = 1; u <= 6; u++) { if (!raidOk(u)) continue; const w = travelMin(u, dv) * MIN, fire = home + 2000 - gOff() - w; let n = homeOf($('input[name="troop[t' + u + ']"]', f)); for (const g of DB.run.raidLog || []) if (g.did === did && g.u === u && now() - g.t < 2.2 * travelMin(u, dist(g, v)) * MIN) n += g.n; O.push({ did, u, w, fire, n, pw: n * ustat(u).a }); }
      }
    } finally { if (back && back !== "tek") try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ } }
    const need0 = scPower([{ t: c.tr, r: c.left }]), ok = O.filter((o) => o.fire - now() > 100000).sort((a, b) => b.pw - a.pw)[0];
    if (!ok) return no("askerlerimiz o saniyeye yetişemiyor (onlar da hızlı)");
    if (ok.pw < 2 * need0) return no("güvenli vurmak için en az " + fmtN(Math.ceil((2 * need0) / ustat(ok.u).a)) + " " + uName(ok.u) + " lazım, o kadar yok");
    if (!sc) return no("evde gözcü yok, köyünde kaç asker beklediği bilinmiyor");
    if (sc.t + 40000 > ok.fire - 100000) return no("gözcü yetişemiyor, köyünde kaç asker beklediği bilinmiyor");
    const rec = { id: c.id, x: c.x, y: c.y, pl: c.pl, vn: c.vn, tr: c.tr, left: c.left, home, own: ok.did, u: ok.u, w: ok.w, est: ok.n, fire: ok.fire, sc, st: "scout", next: sc.t + 20000, cr: now() };
    const f = sendFormOf(await fetchDoc("/build.php?gid=16&tt=2" + (sc.did !== "tek" ? "&newdid=" + sc.did : "")), sc.did), P = f ? await atkPrepare({ x: c.x, y: c.y, waves: [{ tr: { [su]: sc.n }, ev: 3 }] }, f) : { error: "asker formu yok" }, X = P.error ? null : await postDoc(P.waves[0].action, P.waves[0].body);
    if (back && back !== "tek") try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ }
    if (!X || !X.ok) return no("gözcü gönderilemedi" + (P.error ? " (" + P.error + ")" : ""));
    if (P.travels[0]) { rec.sc.t = now() + P.travels[0]; rec.next = rec.sc.t + 20000; }
    mutate((d2) => { d2.run.chase = (d2.run.chase || []).filter((x) => now() - x.cr < 86400000).concat([rec]).slice(-20); });
    chSay(c, sc.n + " gözcü köyüne bakmaya gitti. Uygunsa " + gclock(home + 2000 - gOff()) + "'de, ordu girdikten 2 saniye sonra vurulacak. " + ((DB.villages[ok.did] || {}).name || ok.did) + " askerleri o zamana kadar yağmaya çıkmıyor", "ok");
  }
  async function chScout(c) {
    const stop = (why) => { chSet(c.id, (x) => { x.st = "off"; }); chSay(c, "vurulmayacak: " + why); };
    const L = (await chReports("scouting")).slice(0, 5); let I = null;
    for (const r of L) { const q = await reportInfo(r.href); if (q.k === c.x + "|" + c.y) { I = q; break; } await sleep(300); }
    if (!I) { if (now() < c.sc.t + 60000 && c.fire - now() > 150000) { chSet(c.id, (x) => { x.next = now() + 15000; }); return; } return stop("gözcü raporu gelmedi"); }
    if (I.def == null) return stop("gözcüler köyün askerini göremedi");
    const need = scPower((I.df || []).concat([{ t: c.tr, r: c.left }])), nm = Math.ceil((2 * need) / ustat(c.u).a);
    chSet(c.id, (x) => { x.st = "wait"; x.nm = nm; x.def = I.def; x.next = Math.max(now(), c.fire - 170000); });
    if (nm > (c.est || 0)) return stop("köyünde " + fmtN(I.def) + " asker bekliyor, güvenli vurmak için " + fmtN(nm) + " " + uName(c.u) + " lazım, bizde ~" + fmtN(c.est || 0) + " var");
    if ((DB.run.chOk || 0) < 3 && nm > 150) { chRing(c.pl + " ordusu " + gclock(c.home - gOff()) + "'de evinde, " + nm + " asker lazım. İlk denemeler küçük tutuluyor"); return stop("ilk 3 deneme en çok 150 askerle, bu iş " + fmtN(nm) + " istiyor"); }
    chSay(c, "köyünde şu an " + fmtN(I.def) + " asker var. Ordusu da girince güvenli vurmak için en az " + fmtN(nm) + " " + uName(c.u) + " lazım", "info");
  }
  async function chPlan(c) {
    const stop = (why) => { chSet(c.id, (x) => { x.st = "off"; }); chSay(c, "vurulmayacak: " + why); };
    const back = DB.activeDid, f = sendFormOf(await fetchDoc("/build.php?gid=16&tt=2" + (c.own !== "tek" ? "&newdid=" + c.own : "")), c.own), have = f ? homeOf($('input[name="troop[t' + c.u + ']"]', f)) : 0;
    if (back && back !== "tek" && back !== c.own) try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ }
    if (have < c.nm) return stop("evde " + fmtN(have) + " " + uName(c.u) + " var, " + fmtN(c.nm) + " lazım");
    if ((DB.run.chOk || 0) < 3 && c.nm > 150) { chRing("Dönen ordu için " + c.nm + " asker lazım, ilk denemeler küçük tutuluyor"); return stop("ilk 3 deneme en çok 150 askerle, bu iş " + fmtN(c.nm) + " istiyor"); }
    const n = Math.min(have, Math.ceil(c.nm * 1.5), (DB.run.chOk || 0) < 3 ? 150 : Infinity), tg = c.home + 2000, id = "c" + now();
    mutate((d) => { d.run.atk = (d.run.atk || []).concat([{ id, chase: 1, did: c.own, x: c.x, y: c.y, mode: "land", tg, time: gclock(tg - gOff()), tgOff: gOff(), travel: c.w, waves: [{ tr: { [c.u]: n }, hero: false, c1: "", c2: "", ev: 3 }], status: "new", created: now(), note: "Dönen orduya" }]); });
    chSet(c.id, (x) => { x.st = "plan"; x.plan = id; x.n = n; x.next = tg - gOff() + 12000; });
    chSay(c, n + " " + uName(c.u) + " hazır, " + gclock(tg - gOff()) + "'de vuracak (ordu " + gclock(c.home - gOff()) + "'de evinde)", "ok");
  }
  async function chEnd(c) {
    const p = atkPlans().find((x) => x.id === c.plan); chSet(c.id, (x) => { x.st = "done"; });
    if (!p || p.status !== "sent") return chSay(c, "saldırı çıkmadı" + (p && p.note ? " (" + p.note + ")" : ""));
    const r = tileRows((await tileGet(c.x, c.y)) || document.createElement("div"))[0]; if (!p.miss) mutate((d) => { d.run.chOk = (d.run.chOk || 0) + 1; });
    chSay(c, !r ? "vuruldu, rapor okunamadı" : (r.ic === 1 ? "✅ kayıpsız vuruldu" : r.ic === 2 ? "✅ vuruldu, kaybımız var" : "❌ kaybettik") + (r.total ? " · " + fmtN(r.total) + " kaynak geldi" : ""), r && r.ic === 3 ? "err" : "ok"); chRing("Dönen orduya vuruldu, sonucu Günlük'te");
  }
  const chLive = () => chAll().filter((c) => c.st === "scout" || c.st === "wait" || c.st === "plan");
  function chDue() {
    if (!cfg().chOn) return Infinity; let s = Infinity;
    for (const q of DB.run.chT || []) if (!q.ok) s = Math.min(s, q.t + 4000 + (q.c || 0) * 8000); for (const c of chLive()) s = Math.min(s, c.next); return s;
  }
  async function chRun() {
    const c = chLive().filter((x) => x.next <= now()).sort((a, b) => a.fire - b.fire)[0]; // başlamış iş önce: saniyesi var
    if (c) { chSet(c.id, (x) => { x.next = now() + 20000; }); if (c.st === "scout") await chScout(c); else if (c.st === "wait") await chPlan(c); else await chEnd(c); return; }
    const T = (DB.run.chT || []).filter((q) => !q.ok && now() >= q.t + 4000 + (q.c || 0) * 8000); if (!T.length) return;
    const n = await chLook().catch((e) => { log("warn", "🔁 Savunma raporları okunamadı: " + e.message); return 0; }); mutate((d) => { for (const q of d.run.chT || []) if (T.some((t) => t.did === q.did && t.t === q.t)) { q.c = (q.c || 0) + 1; if (n || q.c >= 3) q.ok = 1; } d.run.chT = (d.run.chT || []).filter((q) => !q.ok || now() - q.t < 15 * MIN); });
  }

  // ================================================================== ALTIN (isteğe bağlı, varsayılan kapalı)
  function gday() {
    const t = new Date().toDateString();
    if (!DB.run.gday || DB.run.gday.day !== t) mutate((d) => { d.run.gday = { day: t, inst: 0, npc: 0 }; });
    return DB.run.gday;
  }
  const gcount = (k) => { gday(); mutate((d) => { d.run.gday[k] = (d.run.gday[k] || 0) + 1; }); };

  // --- İnşaatı altınla hemen bitir
  // 7.48.8 (kullanıcı 26.12 onayladı): 20'de Kahraman Kışlası 9-15 sıraya girince altınla hemen bitirilir (altın ayarı kapalı olsa da, toplam en çok 10 kez)
  const hmFin = () => { const d = cfg().hubDid, v = DB.villages[d]; if (!v || !/^ts20\./.test(HOST) || (DB.run.hmFinN || 0) >= 10 || (v.instNext || 0) > now()) return null; const raw = rawLv(v, 37); return raw >= 1 && raw < HMGOAL && lvOf(villageState(v), 37) >= 9 && lvOf(villageState(v), 37) > raw && (v.queue || []).some((x) => x.ends && x.ends > now() + MIN) ? d : null; };
  function instCandidate() {
    { const h = hmFin(); if (h) return h; }
    if (!cfg().instOn || gday().inst >= cfg().instMaxPerDay) return null;
    for (const did of DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)) {
      const v = DB.villages[did]; if (!v || (v.instNext || 0) > now()) continue;
      const q = (v.queue || []).filter((x) => x.ends && x.ends > now());
      if (q.length && Math.max.apply(null, q.map((x) => x.ends - now())) >= cfg().instMinMin * MIN) return did;
    }
    return null;
  }
  function instDue() { if (job() && job().type === "inst") return 0; return instCandidate() ? 0 : Infinity; }
  async function instRun() {
    let j = job();
    if (!j) { const did = instCandidate(); if (!did) return; j = { type: "inst", did, step: "go", t: now(), n: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });
    if (j.n > 6) { setJob(null); return; }
    if (j.step === "verify") {
      if (pageKind() !== "fields" && pageKind() !== "village") { goHome(); return; }
      const v = DB.villages[j.did] || {};
      const q = (v.queue || []).filter((x) => x.ends && x.ends > now());
      if (q.length < j.qn) { log("ok", "🪙 " + (v.name || j.did) + ": inşaat altınla bitirildi (" + gday().inst + "/" + cfg().instMaxPerDay + " bugün)"); }
      else { vset(j.did, (o) => { o.instNext = now() + 60 * MIN; }); log("warn", "Altınla bitirme işe yaramadı, 1 saat denenmeyecek"); }
      setJob(null); return;
    }
    if (DB.activeDid !== j.did && j.did !== "tek") { await sleep(rnd(1200, 2500)); nav("/dorf1.php?newdid=" + j.did); return; }
    if (pageKind() !== "fields" && pageKind() !== "village") { goHome(); return; }
    await sleep(rnd(1000, 2000));
    const b = $(".buildingList .finishNow button, .buildingList button.finishNow");
    if (!b) { vset(j.did, (o) => { o.instNext = now() + 20 * MIN; }); setJob(null); return; }
    const qn = Math.max(1, ((DB.villages[j.did] || {}).queue || []).filter((x) => x.ends && x.ends > now()).length); /* 7.49.2: düğme varsa en az 1 iş vardır */
    b.click();
    let ok = null;
    for (let i = 0; i < 16 && !ok; i++) {
      await sleep(500);
      ok = $$("#finishNowDialog button, .dialog button").find((x) => !x.disabled && !/cancel|close|iptal|abbrechen|videoFeature/i.test((x.textContent || "") + " " + x.className) && /gold|green|ok|confirm|finish|bitir/i.test((x.textContent || "") + " " + x.className));
    }
    if (!ok) { vset(j.did, (o) => { o.instNext = now() + 30 * MIN; }); setJob(null); log("warn", "Altınla bitir: onay düğmesi bulunamadı"); return; }
    await sleep(rnd(800, 1600));
    if (hmFin() === j.did) mutate((d) => { d.run.hmFinN = (d.run.hmFinN || 0) + 1; });
    gcount("inst"); actMark();
    mutate((d) => { Object.assign(d.run.job, { step: "verify", t: now(), qn }); });
    ok.click();
    await sleep(rnd(3000, 5000));
    goHome();
  }
  addTask({ id: "inst", name: "Altınla bitirme", navigates: true, enabled: () => cfg().instOn || !!hmFin() || !!(job() && job().type === "inst"), due: instDue, run: instRun });

  // --- NPC takası (inşaat beyni çağırır)
  // 7.20: takas penceresi Pazar olmadan da açılır: Kışla, Ahır ya da Atölye sayfasındaki "kaynak takası" düğmesi
  const npcPlaces = (v) => [17, 19, 20, 21].filter((g) => lvOf(villageState(v), g) >= 1);
  function npcOpener() {
    const root = $("#build") || document;
    return $$("button, a, .button-container", root).find((b) => b.offsetParent !== null && !b.disabled && !/disabled/.test(b.className) && !b.closest("#npc, .exchangeResources") &&
      /exchange|npc|tausch|takas|dengele|échang|intercambi/i.test([b.id, b.className, b.getAttribute("onclick") || "", b.getAttribute("value") || "", b.getAttribute("title") || "", b.textContent || ""].join(" "))) || null;
  }
  function npcWanted(v, cost) {
    const c = cfg();
    if (!c.npcOn || gday().npc >= c.npcMaxPerDay || !v.stock || (v.npcNext || 0) > now()) return false;
    if (c.npcHub && !(v.did && v.did === c.hubDid) && !Object.keys(DB.villages).some((d) => d === c.hubDid && DB.villages[d] === v)) return false;
    if (!npcPlaces(v).length) return false;
    const s = v.stock, tot = s.res.reduce((a, b) => a + b, 0), need = cost.reduce((a, b) => a + b, 0);
    if (tot < need + 50) return false;
    if (Math.max(cost[0], cost[1], cost[2]) > s.wh || cost[3] > s.gr) return false;
    return etaMs(cost, v) >= c.npcMinWait * MIN;
  }
  function npcDue() { return job() && job().type === "npc" ? 0 : Infinity; }
  async function npcRun() {
    const j = job(); if (!j) return;
    mutate((d) => { if (d.run.job) d.run.job.n = (d.run.job.n || 0) + 1; });
    const fail = (why) => { vset(j.did, (o) => { o.npcNext = now() + 30 * MIN; o.buildNext = now() + rnd(1, 2) * MIN; }); setJob(null); log("warn", "NPC: " + why); goHome(); };
    if (j.n > 9) return fail("iş uzadı");
    await sleep(rnd(1200, 2500));
    const pl = npcPlaces(DB.villages[j.did] || {}), gid = pl[j.pi || 0];
    if (!gid) return fail(j.seen ? "takas düğmesi bulunamadı (" + j.seen + ")" : "takas yapılacak bina yok (Pazar, Kışla ya da Ahır)");
    if (!jobStep("npc", j.did, gid === 17 ? "/build.php?gid=17&t=0" : "/build.php?gid=" + gid)) return;
    await sleep(rnd(800, 1600));
    const next = () => { const seen = (j.seen ? j.seen + "; " : "") + (BNAME[gid] || gid) + ": " + ($$("#build button.gold, #build .gold").map((x) => clean(x.textContent || x.getAttribute("value") || x.className).trim().slice(0, 25)).filter(Boolean).slice(0, 3).join(", ") || "altın düğme yok"); mutate((d) => { if (d.run.job) Object.assign(d.run.job, { pi: (j.pi || 0) + 1, tab: 0, seen: seen.slice(0, 200) }); }); };
    if (gid !== 17) {
      const o = npcOpener(); if (!o) { next(); return; }
      o.click();
    } else {
    let b = $(".npcMerchant button.gold, .npcMerchant button");
    if (!b) { const tabs = $$(".contentNavi a.tabItem"); if (tabs[0] && !j.tab) { mutate((d) => { d.run.job.tab = 1; }); tabs[0].click(); await sleep(2500); b = $(".npcMerchant button.gold, .npcMerchant button"); } }
    if (!b) { next(); return; }
    b.click();
    }
    let box = null; for (let i = 0; i < 16 && !box; i++) { await sleep(500); box = $(".exchangeResources #npc, #npc") || $$(".dialog, .dialogWrapper, #dialogContent, .exchangeResources").find((x) => x.offsetParent !== null && $$("table input", x).length === 4) || null; }
    if (!box) { next(); return; }
    await sleep(rnd(800, 1400));
    let inputs = $$("tbody td.sel input, td.sel input", box); if (inputs.length !== 4) inputs = $$("table input", box);
    const sumEl = document.getElementById("sum");
    const st0 = readStock(document, true); const sum = (sumEl ? num(sumEl.textContent) : 0) || (st0 ? Math.floor(st0.res.reduce((a, x) => a + x, 0)) : 0);
    if (inputs.length !== 4 || !sum) return fail("kutular okunamadı");
    const s = readStock(document, true); const capOf = (i) => (i < 3 ? s.wh : s.gr);
    const v = j.cost.slice(); let rest = sum - v.reduce((a, c) => a + c, 0);
    if (rest < 0) return fail("toplam kaynak yetmiyor");
    for (let pass = 0; pass < 4 && rest > 0; pass++) {
      const open = [0, 1, 2, 3].filter((i) => v[i] < capOf(i)); if (!open.length) break;
      const share = Math.floor(rest / open.length) || rest;
      for (const i of open) { const add = Math.min(share, capOf(i) - v[i], rest); v[i] += add; rest -= add; if (rest <= 0) break; }
    }
    for (let i = 0; i < 4; i++) { setVal(inputs[i], v[i]); await sleep(rnd(250, 600)); }
    await sleep(rnd(800, 1400));
    const dist = $("#submitText button.gold, p#submitText button"); if (dist && !dist.disabled) { dist.click(); await sleep(rnd(1000, 1800)); }
    const go = document.getElementById("npc_market_button") || $$("button", box.closest(".dialog, .dialogWrapper, .exchangeResources") || box).filter((x) => !x.closest("#submitText") && /gold/.test(x.className) && x.offsetParent !== null)[0];
    if (!go || go.disabled || /disabled/.test(go.className)) return fail("takas düğmesi kapalı");
    gcount("npc"); actMark();
    vset(j.did, (o) => { if (j.of) { o.trainNext = 0; o.buildNext = Math.max(o.buildNext || 0, now() + 75000); } else { o.buildNext = now() + rnd(4000, 9000); if (hmRush(DB.villages[j.did])) o.trainNext = Math.max(o.trainNext || 0, now() + 4 * MIN); } }); /* takas edilen mal önce binaya */
    setJob(null);
    log("ok", "🪙 " + (DB.villages[j.did].name || j.did) + ": NPC takası " + v.map(fmtN).join("/") + " (" + gday().npc + "/" + cfg().npcMaxPerDay + " bugün)");
    go.click();
    await sleep(rnd(2500, 4000)); goHome();
  }
  addTask({ id: "npc", name: "NPC takası", navigates: true, enabled: () => cfg().npcOn, due: npcDue, run: npcRun });

  // ------------------------------------------------------------------ BEKÇİ ve ANA DÖNGÜ
  let busy = false;
  let lastSay = "";
  function status() {
    const c = cfg();
    if (!haveLockCached) return { code: "other", text: "Başka bir sekme çalışıyor" };
    if (!c.running) return { code: "stop", text: "Duruyor" };
    if (document.visibilityState !== "visible") return { code: "wait", text: "Sayfa görünmüyor (ekran kapalı ya da sekme arkada)" };
    if (!inWorkHours()) return { code: "wait", text: "Çalışma saati dışında (" + c.workFrom + "–" + c.workTo + ")" };
    const b = breakState();
    if (b.rest) return { code: "wait", text: "Mola, " + dur(b.until - now()) + " kaldı" };
    if (userBusy()) return { code: "wait", text: "Sen oynuyorsun, bekliyorum" };
    if (!c.observer && !actOk()) return { code: "wait", text: "Saatlik işlem sınırı doldu (" + c.actPerHour + "/saat), " + clock(actFreeAt()) + " civarı devam" };
    return { code: "run", text: c.observer ? "Gözlem modunda çalışıyor" : "Çalışıyor" };
  }
  let haveLockCached = false;
  let limLog = 0;

  // ================================================================== 7.10: BÜYÜK ORDU, İNAKTİF AVCISI, BASKINLA ÇEKME, BİTİR-YIK
  // --- İnaktif avcısı: günlük map.sql, nüfusu büyümeyen yakın köyler
  const IKEY = "betty7inact:" + HOST;
  let INA = (() => { try { return JSON.parse(localStorage.getItem(IKEY)) || { day: "", hist: {} }; } catch (e) { return { day: "", hist: {} }; } })();
  if (!INA.sig && INA.hist) { for (const k in INA.hist) { const h = INA.hist[k]; h.p = (h.p || []).slice(-1); h.kick = 0; } INA.tot = {}; } // eski kayıtlar güvenilmez olabilir: son sayımdan yeniden başla
  const saveIna = () => { try { localStorage.setItem(IKEY, JSON.stringify(INA)); } catch (e) {} };
  function parseMapSql(text) {
    const rows = [];
    for (const m of text.matchAll(/\((\d+),\s*(-?\d+),\s*(-?\d+),\s*(\d+),\s*(\d+),\s*'((?:[^'\\]|\\.)*)',\s*(\d+),\s*'((?:[^'\\]|\\.)*)',\s*(\d+),\s*'((?:[^'\\]|\\.)*)',\s*(\d+)/g)) {
      rows.push({ x: +m[2], y: +m[3], tribe: +m[4], did: +m[5], vname: m[6], uid: +m[7], player: m[8], aid: +m[9], ally: m[10], pop: +m[11] });
    }
    return rows;
  }
  function inaDue() {
    const c = cfg(); if (!c.inOn) return Infinity;
    if (DB.run.inaForce) return 0;
    return Math.max(DB.run.inaNext || 0, (INA.at || 0) + 3 * 60 * MIN); // günlük dosya yenilendi mi diye 3 saatte bir bakılır
  }
  async function inaRun() {
    const c = cfg();
    mutate((d) => { d.run.inaNext = now() + 30 * MIN; d.run.inaForce = 0; });
    let text = "";
    try { const r = await fetch("/map.sql", { credentials: "same-origin" }); if (!r.ok) throw new Error("HTTP " + r.status); text = await r.text(); }
    catch (e) { log("warn", "🕵️ map.sql okunamadı: " + e.message); return; }
    const rows = parseMapSql(text); if (!rows.length) { log("warn", "🕵️ map.sql boş ya da biçimi değişmiş"); return; }
    const myDids = new Set(Object.keys(DB.villages).map(Number));
    const me = rows.find((r) => myDids.has(r.did)); const myUid = me ? me.uid : -1, myAid = me ? me.aid : -1;
    const mine = Object.values(DB.villages).filter((v) => v.x != null);
    const today = new Date().toDateString(), cnt = {};
    // 7.16.8: gün saatten değil dosyanın kendisinden anlaşılır: dosya aynıysa yeni gün sayılmaz (yoksa herkes büyümüyor görünür)
    let sg = rows.length; for (const r of rows) sg = (sg * 31 + r.did * 7 + r.pop) % 2147483647; const same = !INA.sig || INA.sig === sg;
    const tot = {}; for (const r of rows) { cnt[r.uid] = (cnt[r.uid] || 0) + 1; tot[r.uid] = (tot[r.uid] || 0) + r.pop; }
    const hist = {};
    for (const r of rows) {
      if (r.uid === myUid || r.tribe === 5 || r.uid <= 1 || (myAid > 0 && r.aid === myAid)) continue;
      if (!mine.some((v) => dist(r, v) <= INMAX)) continue; // büyüme geçmişi hep 60 kare için tutulur: genişleyince hazır olsun
      const k = r.x + "|" + r.y; const h = (INA.hist[k] || { p: [] });
      h.p = (same && h.p.length ? h.p.slice(0, -1) : h.p).concat([r.pop]).slice(-6); h.solo = !r.aid && cnt[r.uid] === 1 ? 1 : 0; if (h.al && !r.aid) h.kick = today; h.al = r.aid ? 1 : 0; h.uid = r.uid; h.no = c.inNoAlly && r.aid ? 1 : 0; // birlik üyesine gidilmez; birlikten yeni atılan büyük ihtimalle inaktif
      h.n = r.vname; h.pl = r.player; h.did = r.did;
      hist[k] = h;
    }
    // oyuncunun BÜTÜN köylerinin toplam nüfusu: bir köyü bile büyüyorsa oyuncu aktiftir, unutulmuş köyüne de gidilmez
    const tots = {}, old = INA.tot || {}; for (const k in hist) { const u = hist[k].uid, q = old[u] || []; tots[u] = (same && q.length ? q.slice(0, -1) : q).concat([tot[u]]).slice(-6); }
    INA = { day: today, at: now(), sig: sg, hist, tot: tots }; saveIna();
    for (const r of rows) { const o = OAS.list[r.x + "|" + r.y]; if (o && o.kind === "inact") { o.pop = r.pop; o.player = r.player; } } // Gold listesindeki köylerin nüfusu da bilinsin
    // inaktif: son N günde nüfus hiç artmamış, nüfus sınırın altında
    let found = 0, probe = 0, ally = 0, big = 0, kicked = 0; const maybe = [], grow = [];
    const put = (k, pr) => { const [x, y] = k.split("|").map(Number), h = hist[k]; OAS.list[k] = Object.assign(OAS.list[k] || {}, { x, y, free: true, kind: "inact", name: h.n, player: h.pl, pop: h.p[h.p.length - 1], animals: {}, probe: pr }); };
    for (const k in OAS.list) if (OAS.list[k].kind === "inact" && !OAS.list[k].manual && !hist[k]) delete OAS.list[k];
    const RD = inRad(), far = (k) => { const [x, y] = k.split("|").map(Number); return !mine.some((v) => dist({ x, y }, v) <= RD); }; let inside = 0;
    for (const k in hist) {
      if (far(k)) { if (OAS.list[k] && OAS.list[k].kind === "inact" && !OAS.list[k].manual && !OAS.list[k].site) delete OAS.list[k]; continue; } inside++;
      const p = hist[k].p, N = Math.max(2, c.inDays + 1), pop = p[p.length - 1], flat = p.slice(-N).every((x, i, a) => i === 0 || x <= a[i - 1]);
      if (hist[k].no) { ally++; if (OAS.list[k] && OAS.list[k].kind === "inact" && !OAS.list[k].manual) delete OAS.list[k]; continue; }
      const tq = tots[hist[k].uid] || [], act = tq.length > 1 && tq[tq.length - 1] > tq[Math.max(0, tq.length - N)], okPop = pop > 0 && (!c.inMaxPop || pop <= c.inMaxPop);
      { // 7.45.9: büyüyen ama ittifaksız, tek köylü, küçük oyuncu: önce GÖZCÜ bakar, köy boşsa yağma listesine girer (kullanıcı 26.12: "belli, birliksiz, direkt yağma")
        const o = OAS.list[k], dm = Math.min(...mine.map((v) => dist({ x: +k.split("|")[0], y: +k.split("|")[1] }, v)));
        if (act && c.scOn && hist[k].solo && okPop && pop >= 40 && pop <= 250 && dm <= 25) { if (o && o.act) { put(k, 0); big++; continue; } if (!o) grow.push([dm, k]); }
      }
      if (act) { big++; if (OAS.list[k] && OAS.list[k].kind === "inact" && !OAS.list[k].manual) delete OAS.list[k]; continue; }
      if (hist[k].kick && okPop && flat) { put(k, 0); found++; kicked++; continue; }
      if (OAS.list[k] && OAS.list[k].site && flat && okPop) { put(k, 0); found++; continue; } // siteden eklenen: büyüdüğü görülene kadar kalır
      if (flat && p.length >= N && okPop) { put(k, 0); found++; continue; }
      // büyüme bilgisi henüz yoksa: ittifaksız, tek köylü, küçük oyuncular az askerle denenir; büyüdüğü görülen ertesi gün çıkar
      if (flat && p.length < N && hist[k].solo && pop > 0 && pop <= 200 && okPop) { const [x, y] = k.split("|").map(Number); maybe.push([Math.min(...mine.map((v) => dist({ x, y }, v))), k]); continue; }
      if (OAS.list[k] && OAS.list[k].kind === "inact" && !OAS.list[k].manual) delete OAS.list[k];
    }
    const G = grow.sort((a, b) => a[0] - b[0]).slice(0, 30); OAS.scout = OAS.scout || {};
    for (const [, k] of G) { put(k, 0); const o = OAS.list[k]; o.act = 1; o.pause = now() + 30 * 24 * 60 * MIN; OAS.scout[k] = { st: "want", next: now(), why: "act" }; }
    if (G.length) log("info", "🕵️ Büyüyen ama birliksiz, tek köylü " + G.length + " küçük köy bulundu: önce gözcü bakacak, askeri olmayana yağma başlayacak");
    maybe.sort((a, b) => a[0] - b[0]).forEach(([, k], i) => { if (i < 100) { put(k, 1); probe++; } else if (OAS.list[k] && OAS.list[k].kind === "inact" && !OAS.list[k].manual) delete OAS.list[k]; });
    saveOas(); vsetAll((o) => { o.raidNext = 0; });
    log("ok", "🕵️ Oyuncu taraması: " + RD + " karede " + inside + " köy var. " + (ally || big ? ally + " birlik üyesi ve " + big + " aktif oyuncu köyü elendi. " : "") + found + " tanesi büyümüyor (inaktif)" + (kicked ? ", " + kicked + " tanesi birlikten atılmış" : "") + (probe ? ", " + probe + " tanesi inaktif olabilir (ittifaksız, tek köylü, küçük): az askerle deneniyor, yarın büyüyenler listeden çıkar" : ""));
  }
  // 7.15: ARA VE YOLLA: vahaları ve oyuncu köylerini baştan tarar, bitince yağma hemen başlar
  function scanAsk() { delete OAS.job; OAS.at = 0; saveOas(); mutate((d) => { d.run.glNext = 0; d.run.inaForce = 1; d.run.scanReq = now(); }); }
  let scanBusy = false;
  async function scanDirect() { // Betty dururken: sadece arar, asker yollamaz
    if (scanBusy || busy) return; scanBusy = busy = true; render();
    try { let n = 0; do { await scanRun(); renderBubble(); render(); } while (OAS.job && ++n < 60); await inaRun(); } catch (e) { log("warn", "🔎 Arama yarım kaldı: " + e.message); }
    finally { scanBusy = busy = false; mutate((d) => { d.run.scanReq = 0; }); render(); }
  }
  function manOpen() { // arama bitti: seçim ekranı. Şu an gidilebilecekler işaretli gelir
    const on = {}; for (const did in DB.villages) { const v = DB.villages[did]; if (v.raidOn && v.x != null) for (const o of raidTargets(Object.assign({ did }, v), raidEvery(did))) if (o.kind === "inact" || !hasBeast(o)) on[o.k] = 1; }
    mutate((d) => { d.run.man = { st: "pick", on, t: now() }; }); ui.open = true; ui.back = "home"; ui.view = "lists"; ui.lt = "oas"; render();
  }
  function manStart() {
    if (!Object.values(DB.villages).some((x) => x.raidOn && x.x != null)) { alert("Önce en az bir köyde yağmayı aç."); return; }
    if (truceHit(now())) { alert("🕊️ Şu an ateşkes var, asker gitse de bir şey getirmez.\nBitiş: " + dm(truce().to)); return; }
    if (scanBusy) { alert("Arama zaten sürüyor, bitince tekrar bas."); return; }
    mutate((d) => { d.run.man = { st: "scan", on: {}, t: now() }; });
    if (cfg().running && scanLeft()) { render(); return; } // arama zaten sürüyor: bitince seçim ekranı açılır
    if (OAS.at && now() - OAS.at < 3 * MIN && !OAS.job) { manOpen(); return; }
    if (cfg().running) { scanAsk(); render(); } else scanDirect().then(() => { if (man() && man().st === "scan") manOpen(); });
  }
  function manGo() {
    const m = man(); if (!m || !Object.keys(m.on || {}).length) return;
    if (!cfg().running) {
      if (!confirm("Betty şu an duruyor.\n\nSeçtiklerine göndersin, sonra çalışmaya devam etsin mi?")) return;
      SCAN1 = true; try { sessionStorage.setItem("betty7scan", "1"); } catch (e) { /* yok */ }
      setCfg("running", true); takeLock(); haveLockCached = true; log("ok", "Betty başlatıldı (elle gönderim)");
    }
    mutate((d) => { d.run.man = { st: "go", on: m.on, t: now() }; d.run.round = {}; d.run.tf = {}; }); ui.view = "home"; log("info", "✋ " + Object.keys(m.on).length + " hedef seçildi, gönderiliyor"); render();
  }
  const scanLeft = () => !!(OAS.job || (cfg().orOn && !OAS.at) || (cfg().inOn && DB.run.inaForce) || vetDue() <= now());
  // 7.44: İLK 10 TAKİBİ. Haftanın yağmacıları tablosu yarım saatte bir okunur (sadece bakar)
  function topRead(doc) {
    const rows = (t) => $$("tr", t).map((tr) => { const a = $('a[href*="/profile/"]', tr), c = $$("td", tr); if (!a || c.length < 3) return null; return { rk: num(ctext(c[0])), uid: (a.getAttribute("href").match(/profile\/(\d+)/) || [])[1], nm: ctext(a), v: num(ctext(c[c.length - 1])) }; }).filter((x) => x && x.rk > 0 && x.v != null);
    const T = $$("table", doc).map((t) => ({ t, R: rows(t) })).filter((x) => x.R.length >= 10); if (!T.length) return null;
    const head = (t) => { let e = t; for (let i = 0; e && i < 3; i++) { let p = e.previousElementSibling; while (p) { if (/^H\d$/.test(p.tagName)) return ctext(p); p = p.previousElementSibling; } e = e.parentElement; } return ""; };
    const X = T.find((x) => /raider|robber/i.test(x.t.id + " " + head(x.t))) || T[T.length - 1], own = (T.find((x) => x.R.length > 10) || { R: [] }).R[10], nm = ctext($(".playerName", doc) || $(".playerName") || document.createElement("i"));
    const me = X.R[10] || X.R.find((q) => (own && q.uid === own.uid) || (nm && q.nm === nm)); return me ? { me, t10: X.R[9], t1: X.R[0] } : null;
  }
  async function topRun() {
    mutate((d) => { d.run.topNext = now() + 30 * MIN; }); let r = null; const U = "/statistics/player/top10";
    try { const q = await fetch(U, { credentials: "same-origin", cache: "no-store" }); if (q.ok) r = topRead(new DOMParser().parseFromString(await q.text(), "text/html")); } catch (e) { /* aşağıda çerçeveyle denenir */ }
    if (!r) { const f = el("iframe", "position:fixed;left:-3000px;top:0;width:900px;height:900px"); f.src = U; (document.body || document.documentElement).appendChild(f); for (let i = 0; i < 24 && !r; i++) { await sleep(500); try { r = topRead(f.contentDocument); } catch (e) { break; } } f.remove(); }
    if (!r) { mutate((d) => { d.run.topBad = (d.run.topBad || 0) + 1; }); if (DB.run.topBad === 3) log("warn", "🏆 Haftanın yağmacıları tablosu okunamadı"); return; }
    const o = DB.run.top, drop = o && r.me.v < o.me, at = now(); let was = o && !drop ? o.best || o.rk : 1e9;
    mutate((d) => { const h = drop || !o ? [] : (o.h || []).slice(-95); h.push([at, r.me.v, r.t10.v]); d.run.topBad = 0; d.run.top = { at, rk: r.me.rk, me: r.me.v, t10: r.t10.v, n10: r.t10.nm, t1: r.t1.v, n1: r.t1.nm, h, best: Math.min(was, r.me.rk), wk: drop ? at : (o || {}).wk || 0 }; });
    if (drop) log("ok", "🏆 Yeni hafta başladı, geçen hafta " + o.rk + ". sırada bitti (" + fmtN(o.me) + " kaynak)");
    else if (!o) log("ok", "🏆 Haftanın yağmacıları: " + r.me.rk + ". sıradayız, " + fmtN(r.me.v) + " kaynak. 10. sıradaki: " + fmtN(r.t10.v));
    else for (const m of [10, 25, 50, 75, 100]) if (r.me.rk <= m && was > m) { log("ok", "🏆 İlk " + m + "'e girdik: " + r.me.rk + ". sıra!"); if (m === 10) beep(3); break; }
  }
  addTask({ id: "top", name: "İlk 10 takibi", navigates: false, enabled: () => cfg().inOn || cfg().orOn, due: () => (job() ? Infinity : DB.run.topNext || 0), run: topRun });
  // Son 6 saatin hızı: [biz, 10. sıra] saatte
  function topPace() { const T = DB.run.top; if (!T || !T.h || T.h.length < 2) return null; const z = T.h[T.h.length - 1], a = T.h.find((x) => z[0] - x[0] <= 6 * 3600000), h = (z[0] - a[0]) / 3600000; return h >= 0.9 ? [(z[1] - a[1]) / h, (z[2] - a[2]) / h] : null; }
  function topText() {
    const T = DB.run.top; if (!T) return null; const M = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " M" : n >= 1e4 ? Math.round(n / 1000) + " bin" : fmtN(Math.round(n))), p = topPace(), gap = T.t10 - T.me, out = ["🏆 Haftanın yağmacıları: " + T.rk + ". sıra · bizde " + M(T.me) + (T.rk > 10 ? " · 10. sıra " + M(T.t10) : "")];
    if (p) out.push("Saatte biz " + M(p[0]) + ", 10. sıra " + M(p[1]) + (T.rk <= 10 ? "" : p[0] > p[1] * 1.02 && gap / (p[0] - p[1]) > 72 ? " · ondan hızlıyız ama fark büyük, asıl şans yeni haftada" : p[0] > p[1] * 1.02 ? " · bu hızla " + dur((gap / (p[0] - p[1])) * 3600000) + " sonra yakalarız" : " · ilk 10 için saatte " + M(p[1]) + " üstü lazım")); else out.push("Hız bir saat sonra belli olur");
    return out;
  }
  addTask({ id: "ina", name: "İnaktif taraması", navigates: false, enabled: () => cfg().inOn, due: inaDue, run: inaRun });

  // --- Oranlı asker hedefi ve açlık koruması yardımcıları
  const ratioOk = (v, g) => !g.ratio || unitCount(v, g.u) < Math.floor(unitCount(v, g.ratio.of) / Math.max(1, g.ratio.per));
  const starving = (v) => cfg().starveGuard && v.stock && v.stock.free != null && v.stock.free < 0;
  function starveCheck() {
    if (!cfg().starveGuard) return;
    for (const did in DB.villages) { const v = DB.villages[did]; if (!starving(v)) continue; if (now() - (v.starveLog || 0) < 60 * MIN) continue; vset(did, (o) => { o.starveLog = now(); o.trainNote = "Tahıl eksiye düştü: eğitim durdu, tahıl tarlaları öne alındı"; }); log("warn", "🌾 " + (v.name || did) + ": tahıl üretimi eksi (" + v.stock.free + "/sa). Eğitim durdu, tahıl tarlaları öne alındı"); }
  }
  function heroHuntOk() {
    const c = cfg(), h = DB.run.hero || {}; if (!c.heroHunt || h.dead || h.home === false) return false;
    if ((h.health || 0) < c.heroHuntHp) return false;
    return c.ptsMode === "guc" || (c.ptsMode === "video" && (h.level || 0) < 7);
  }

  // --- Taşma koruması: depo dolmak üzereyse inşaatı/eğitimi/gönderimi hemen dene
  // 7.12.5: konuştuğumuz plan: başkent sürekli asker basar (Galyalı: Kılıçlı + Toytat). Hedefi boşsa kendiliğinden koy (bir kere; silersen geri koymaz)
  function autoGoals() {
    const AG = { 1: [3, 6], 2: [1, 6], 3: [2, 4] }[tribe()]; if (!AG) return;
    // 7.31: başkentte hem Kışla hem Ahır çalışsın: eski seçimde biri eksikse bir kere tamamla (sonradan silersen geri koymaz)
    for (const did in DB.villages) {
      const v = DB.villages[did], G = v.goals || []; if (v.autoPair || !G.length || !(did === cfg().hubDid || planOf(v) === "baskent")) continue;
      const add = AG.filter((u) => !G.some((g) => g.u !== 10 && UNITS[g.u] && UNITS[g.u].b === UNITS[u].b && goalOn(v, g)));
      vset(did, (o) => { o.autoPair = 1; for (const u of add) o.goals = o.goals.filter((g) => g.u !== u).concat([{ u, n: 0, done: 0 }]); if (add.length) o.trainNext = 0; });
      if (add.length) log("ok", "⚔️ " + (v.name || did) + ": " + add.map(uName).join(", ") + " de sürekli basılacak, Kışla ve Ahır beraber çalışacak");
    }
    for (const did in DB.villages) {
      const v = DB.villages[did]; if (v.autoGoal || (v.goals || []).length) continue;
      if (!(did === cfg().hubDid || planOf(v) === "baskent")) continue;
      vset(did, (o) => { o.goals = AG.map((u) => ({ u, n: 0, done: 0 })); o.autoGoal = 1; o.trainNext = 0; });
      log("ok", "⚔️ " + (v.name || did) + " (başkent): sürekli asker hedefi kondu: " + AG.map(uName).join(" + "));
    }
  }
  function overflowCheck() {
    try { autoGoals(); } catch (e) { /* yok */ }
    if (!cfg().ofOn) return;
    for (const did in DB.villages) {
      const v = DB.villages[did]; const s = v.stock; if (!s) continue;
      const age = now() - (v.stockAt || 0); if (age > 60 * MIN) continue;
      const f = Math.max(s.res[0], s.res[1], s.res[2]) / (s.wh || 1), fc = s.res[3] / (s.gr || 1);
      if (Math.max(f, fc) < cfg().ofFill / 100) { if (v.ofAt) vset(did, (o) => { o.ofAt = 0; }); continue; }
      if (v.ofAt && now() - v.ofAt < 20 * MIN) continue;
      vset(did, (o) => { o.ofAt = now(); o.buildNext = Math.min(o.buildNext || 0, now()); o.trainNext = Math.min(o.trainNext || 0, now()); o.shipNext = Math.min(o.shipNext || 0, now()); o.turn = "asker"; });
      log("info", "📦 " + (v.name || did) + ": depo %" + Math.round(Math.max(f, fc) * 100) + " dolu, kaynak harcanıyor");
    }
  }

  // --- Merkez köy: hedefi seçilmemiş köyler fazlasını merkeze yollar
  // 7.55.2 (26.12): ts20 YAHUDA 02'nin iki inşaat yeri doluyken 17 bin mal boşta yatıyordu, başkent ise %1'deydi. Odun, tuğla, demirden en az ikisi %75'i geçince fazlası yollanır, %55'i köyde kalır
  const youngOver = (v) => { const s = v && v.stock; return !!s && !!s.wh && s.res.slice(0, 3).filter((x) => x > s.wh * 0.75).length >= 2; };
  const youngV = (v) => !!v && v.plan === "oto" && stageOf(v) === "yenikoy" && Object.values(v.fields || {}).some((f) => f && f.lv < 8); // 7.36: tarlaları 8 olana kadar "büyüyen köy"
  // 7.44.1: başkentin Ahır sırası 3 saatten uzunsa besleme köyü malını oraya yığmaz, kendi boş Ahır'ında Toytat basar
  const hubFull = () => { const h = DB.villages[cfg().hubDid]; return !!h && ((h.qEnd || {})[20] || 0) - now() > qMaxOf(h); };
  const selfArmy = (v) => v.feedArmy && hubFull() && !v.trainOff && goals(v).some((g) => g.u === 4 && goalOn(v, g)) && ((v.qEnd || {})[20] || 0) - now() < QMAX;
  function feedArmy() {
    if (tribe() !== 3 || !cfg().trainOn || !cfg().running || !hubFull()) return;
    for (const d in DB.villages) {
      const v = DB.villages[d]; if (d === cfg().hubDid || v.x == null || v.feedArmy || v.trainOff || !v.raidOn || youngV(v) || prepBusy(v) || lvOf(villageState(v), 20) < 5 || goals(v).some((g) => g.u === 4 && !g.n)) continue;
      vset(d, (o) => { o.feedArmy = 1; o.goals = (o.goals || []).filter((g) => g.u !== 4).concat([{ u: 4, n: 0, done: 0 }]); o.trainNext = 0; });
      log("ok", "⚔️ " + (v.name || d) + ": başkentin Ahır sırası " + dur(DB.villages[cfg().hubDid].qEnd[20] - now()) + " dolu. Bu köy artık kendi Ahır'ında Toytat basıyor");
    }
  }
  function shipTarget(v, did) {
    if (v.shipOff || prepBusy(v)) return null;
    if (!v.shipTo && youngV(v)) { const R = cfg().hubDid; return R && R !== did && DB.villages[R] && !hubFull() && youngOver(v) && shipPlan(v, did, R) ? R : null; } // büyüyen yeni köy kaynağını kendine harcar; 7.55.2: deposu taşıyorsa fazlası başkente
    if (hmRush(v)) return null; { const R = cfg().hubDid; if (hmFirst() && R !== did) return shipPlan(v, did, R) ? R : null; } // 7.48.7: vaha için Kahraman Kışlası bitene kadar bütün köyler başkente
    if (v.shipTo && v.shipTo !== cfg().hubDid) return v.shipTo;
    { const P = DB.run.prep; if (P && P.st !== "ok" && P.did !== did && DB.villages[P.did] && shipPlan(v, did, P.did)) return P.did; } // 7.35: hazırlık sürerken önce o köye
    { const Y = Object.keys(DB.villages).filter((d) => d !== did && youngV(DB.villages[d])).sort((a, b) => +b - +a).find((d) => shipPlan(v, did, d)); if (Y) return Y; } // 7.36: malı olan her köy önce büyüyen yeni köyü doyurur, artan başkente gider
    if (selfArmy(v)) return null;
    if (v.shipTo) return v.shipTo;
    const hub = cfg().hubDid && cfg().hubDid !== did && DB.villages[cfg().hubDid] ? cfg().hubDid : null;
    if (hub && shipPlan(v, did, hub)) return hub;
    return (hub && Object.keys(DB.villages).find((d) => d !== did && d !== hub && youngV(DB.villages[d]) && shipPlan(v, did, d))) || hub;
  }
  function merchantsFree() {
    for (const e of $$('.merchantsInformation .available, .merchantsAvailable, #merchantsAvailable, .traderCount, [class*="merchantsAvailable"], [class*="merchant"]')) {
      const m = clean(e.textContent || "").match(/(\d+)\s*[/\\]\s*(\d+)/); if (m && (e.textContent || "").length < 200) return { free: +m[1], total: +m[2] };
    }
    return null;
  }

  // --- Baskınla kaynak çekme: kendi zengin köyüne hızlı askerle yağma
  const CRANNY = (lv) => (lv > 0 ? Math.round(200 * Math.pow(1.2, lv - 1) / 10) * 10 : 0);
  function pullPlan(T, tdid) {
    if (selfArmy(T)) return null;
    const S = villageState(T); const s = T.stock; if (!s) return null;
    let hide = 0; for (const id in S.slot) if (S.slot[id].gid === 23) hide += CRANNY(S.slot[id].lv);
    hide *= tribe() === 3 ? 1.5 : 1;
    const loot = s.res.reduce((a, r) => a + Math.max(0, r - hide), 0);
    return loot;
  }
  function pullDue() {
    if (!cfg().pullOn || truceHit(now() + 10 * MIN) || truceHit(now())) return Infinity;
    for (const did in DB.villages) {
      const T = DB.villages[did]; if (!T.pullBy || !DB.villages[T.pullBy] || !T.stock) continue;
      const fill = (T.stock.res[0] + T.stock.res[1] + T.stock.res[2]) / (3 * (T.stock.wh || 1));
      if (fill * 100 >= cfg().pullFill && (T.pullNext || 0) <= now() && pullPlan(T, did) >= cfg().pullMin) return 0;
    }
    return Infinity;
  }
  async function pullRun() {
    const tdid = Object.keys(DB.villages).find((d) => { const T = DB.villages[d]; if (!T.pullBy || !T.stock || (T.pullNext || 0) > now()) return false; const fill = (T.stock.res[0] + T.stock.res[1] + T.stock.res[2]) / (3 * (T.stock.wh || 1)); return fill * 100 >= cfg().pullFill && pullPlan(T, d) >= cfg().pullMin; });
    if (!tdid) return;
    const T = DB.villages[tdid], from = T.pullBy, V = DB.villages[from];
    const u = raidUnit(V) || 0; const st = u ? ustat(u) : null;
    if (!st || !st.p) { vset(tdid, (o) => { o.pullNext = now() + 30 * MIN; o.pullNote = "Çeken köyde yağma askeri yok"; }); return; }
    const loot = pullPlan(T, tdid); const n = Math.max(cfg().orMin, Math.ceil(loot / st.p));
    vset(tdid, (o) => { o.pullNext = now() + cfg().pullEvery * MIN; o.pullNote = clock(now()) + ": " + (V.name || from) + " köyünden ~" + n + " " + uName(u) + " yola çıkıyor (~" + fmtN(loot) + " kaynak)"; });
    mutate((d) => { d.run.pull = { to: tdid, from, until: now() + 6 * 60 * MIN }; });
    setJob({ type: "oraid", did: from, u, x: T.x, y: T.y, k: null, n, ev: 4, animals: {}, step: "go", t: now(), c: 0, pull: 1 });
    log("ok", "🧲 " + (T.name || tdid) + " köyünden kaynak çekiliyor: " + n + " " + uName(u) + " (" + (V.name || from) + " köyünden), oradaki askerler kaçacak");
  }
  addTask({ id: "pull", name: "Baskınla kaynak çekme", navigates: true, enabled: () => cfg().pullOn && cfg().evOn, due: pullDue, run: pullRun });

  // --- Turnuva Alanı ve bitir-yık planlayıcı ihtiyaçları
  // 7.44: ORDU BİNALARI (yağma köyleri): Toplanma Noktası 20, Ahır 20, sonra Kışla 20, uzağa yağma varsa Turnuva Alanı. Ucuz seviye önce.
  // Ahır'ın sırası 45 dakikadan uzunsa bizi tutan kaynak değil Ahır'ın hızıdır: o zaman Ahır en öne geçer
  const farRaids = (v) => { let n = 0; if (v.x == null) return false; for (const k in OAS.list) { const o = OAS.list[k]; for (const d in o.last || {}) if (DB.villages[d] === v && now() - o.last[d] < 24 * 60 * MIN && dist(o, v) > 20 && ++n >= 5) return true; } return false; };
  const armySlow = (v, b) => ((v.qEnd || {})[b] || 0) - now() > 45 * MIN; // asker sırası uzun: binanın hızı bizi tutuyor
  function armyNeeds(v, S, capital) {
    if (!v.raidOn || v.trainOff || youngV(v) || !lvOf(S, 20)) return [];
    const at = (g, L, why, w) => { const lv = lvOf(S, g); if (lv >= L) return null; const t = needFor(S, g, lv + 1, capital, 0); return t ? Object.assign(t, { why, w: costOf(t.gid, t.to).reduce((a, b) => a + b, 0) * (w || 1) }) : null; }, stab = lvOf(S, 20), slow = armySlow(v, 20), kl = lvOf(S, 19);
    const A = [at(16, 20, "Toplanma Noktası 20"), at(20, 20, "atlılar daha hızlı bassın", slow ? 0.01 : 1), kl && (stab >= 20 || (armySlow(v, 19) && kl < (/^ts31\./.test(HOST) ? 10 : Math.floor(stab / 2) + 5)) /* 2 ahır, 1 kışla: 12/11, 14/12, 16/13, 18/14, 20/15, sonra kışla 20'ye. KULLANICI 26.12: sadece International 31'de önce Ahır 20, Kışla o zamana kadar bekler (uzağa atlı lazım) */) ? at(19, 20, "yayalar daha hızlı bassın", armySlow(v, 19) ? 0.001 : 1) : null, cfg().tsOn && lvOf(S, 16) >= 15 && farRaids(v) ? at(14, Math.min(cfg().tsMax, inRad() >= 50 ? 20 : 10), "20 kareden uzağa hızlı yağma") : null];
    return A.filter(Boolean).sort((a, b) => a.w - b.w);
  }
  function fdPlanNeeds(v, S, capital) {
    if (!cfg().fdOn || !v.fdOn) return [];
    const out = [];
    const units = goals(v).map((g) => g.u).filter((u) => u <= 8 && UNITS[u]);
    if (!lvOf(S, 13) && !fdGone(v, 13) && units.length) { const t = needFor(S, 13, 1, capital, 0); if (t) out.push(t); }
    if (lvOf(S, 13) && lvOf(S, 13) < 20 && !fdGone(v, 13)) { const t = needFor(S, 13, lvOf(S, 13) + 1, capital, 0); if (t) out.push(Object.assign(t, { why: "demirci 20 (bitir-yık)" })); }
    if (v.fdStore && v.fdStore.count) {
      const g = v.fdStore.gid; const t = multiNeed(S, g, 1, v.fdStore.count); if (t) out.push(Object.assign(t, { why: "yıkılan binanın yerine" }));
    }
    return out;
  }
  // Bitir-yık: demirci/akademi işi bitti mi?
  function fdReady(v, g) {
    const units = goals(v).map((x) => x.u).filter((u) => u <= 8 && UNITS[u]); if (!units.length) return false;
    const resAll = units.every((u) => UNITS[u].noRes || (v.resOk || {})[u]) && !Object.keys(v.resWait || {}).some((u) => v.resWait[u] > now());
    if (g === 13) return (v.fdGo || {})[13] ? true : lvOf(villageState(v), 13) >= 20 && units.every((u) => ((v.smithLv || {})[u] || 0) >= 20);
    if (g === 22) return resAll && (!lvOf(villageState(v), 13) || !!(v.fdDone || {})[13]);
    return false;
  }
  function fdDue() {
    if (job() && job().type === "fd") return 0;
    if (!cfg().fdOn) return Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (!v.fdOn || lvOf(villageState(v), 15) < 10 || (v.fdNext || 0) > now()) continue; for (const g of [13, 22]) if (lvOf(villageState(v), g) > 0 && fdReady(v, g)) return 0; }
    return Infinity;
  }
  async function fdRun() {
    let j = job();
    if (!j) {
      let pick = null;
      for (const did in DB.villages) { const v = DB.villages[did]; if (!v.fdOn || lvOf(villageState(v), 15) < 10 || (v.fdNext || 0) > now()) continue; for (const g of [13, 22]) if (!pick && lvOf(villageState(v), g) > 0 && fdReady(v, g)) pick = { did, g }; }
      if (!pick) return;
      const S = villageState(DB.villages[pick.did]); const slot = +Object.keys(S.slot).find((id) => S.slot[id].gid === pick.g);
      j = { type: "fd", did: pick.did, g: pick.g, slot, t: now(), c: 0 }; setJob(j);
    }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const v = DB.villages[j.did] || {};
    const later = (w, why) => { vset(j.did, (o) => { o.fdNext = now() + w; o.fdNote = why; }); setJob(null); };
    if (j.c > 5) { later(30 * MIN, "İş uzadı"); return; }
    if (!jobStep("fd", j.did, "/build.php?gid=15")) return;
    await sleep(rnd(1200, 2200));
    const sels = $$("#build select");
    const sel = sels.find((s) => $$("option", s).some((o) => +o.value === j.slot));
    const SG = v.fdBuild === "wh" ? 10 : 11, SS = villageState(v);
    const finish = () => vset(j.did, (o) => { o.fdGo = o.fdGo || {}; o.fdGo[j.g] = 1; o.fdDone = o.fdDone || {}; o.fdDone[j.g] = now(); if (o.slots && o.slots[j.slot]) o.slots[j.slot] = { gid: 0, lv: 0 }; o.fdStore = { gid: SG, count: Math.max((o.fdStore || {}).count || 0, Object.keys(SS.slot).filter((id) => SS.slot[id].gid === SG).length) + 1 }; o.fdNote = bname(j.g) + " yıkıldı, yerine " + (SG === 10 ? "Depo" : "Ambar") + " kurulacak"; o.buildNext = 0; });
    if (!sel) {
      if (sels.length) { finish(); setJob(null); log("ok", "🏚️ " + (v.name || j.did) + ": " + bname(j.g) + " tamamen yıkıldı, yerine " + (SG === 10 ? "Depo" : "Ambar") + " kurulacak"); goHome(); return; }
      later(tryW("fd" + j.did, 60 * MIN), "Ana Bina'da yıkım bölümü bulunamadı"); log("warn", "🏚️ Ana Bina'da yıkım bölümü bulunamadı"); goHome(); return;
    }
    if ($("#build .demolish .timer, #build .demolishingBuilding, #build [class*='demolish'] .timer")) { later(20 * MIN, "Yıkım sürüyor"); goHome(); return; }
    const opt = $$("option", sel).find((o) => +o.value === j.slot);
    const lvNow = +((clean(opt.textContent || "").match(/(\d+)\s*$/) || [])[1]) || lvOf(SS, j.g);
    sel.value = String(j.slot); sel.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(rnd(700, 1400));
    const form = sel.closest("form") || $("#build");
    const bt = $$("button, input[type=submit]", form).find((b) => !b.disabled && !costsGold(b) && !/gold|purple|videoFeature/.test(b.className) && /demolish|yık|abreiß|abriss|green/i.test((b.textContent || b.value || "") + " " + b.className));
    if (!bt) { later(tryW("fdb" + j.did, 60 * MIN), "Yık düğmesi bulunamadı"); goHome(); return; }
    actMark();
    const left = lvNow - 1;
    if (left <= 0) finish();
    else vset(j.did, (o) => { o.fdGo = o.fdGo || {}; o.fdGo[j.g] = 1; o.fdNext = now() + rnd(3, 6) * MIN; o.fdNote = bname(j.g) + " yıkılıyor (" + lvNow + " → " + left + ")"; if (o.slots && o.slots[j.slot]) o.slots[j.slot].lv = left; });
    setJob(null); log("ok", "🏚️ " + (v.name || j.did) + ": " + bname(j.g) + " " + lvNow + " → " + left + (left <= 0 ? ", yerine " + (SG === 10 ? "Depo" : "Ambar") + " kurulacak" : ""));
    bt.click();
  }
  addTask({ id: "fd", name: "Bitir ve yık", navigates: true, enabled: () => cfg().fdOn, due: fdDue, run: fdRun });

  // --- Hastane: yaralıları iyileştir
  function healDue() {
    if (job() && job().type === "heal") return 0;
    if (!cfg().healOn) return Infinity;
    let s = Infinity; for (const did in DB.villages) { const v = DB.villages[did]; if (lvOf(villageState(v), 46) >= 1) s = Math.min(s, v.healNext || 0); }
    return s;
  }
  async function healRun() {
    let j = job();
    if (!j) { const did = pickVillage("healNext", (v) => lvOf(villageState(v), 46) >= 1); if (!did) return; j = { type: "heal", did, t: now(), c: 0 }; setJob(j); }
    mutate((d) => { if (d.run.job) d.run.job.c = (d.run.job.c || 0) + 1; });
    const later = (w, why) => { vset(j.did, (o) => { o.healNext = now() + w; o.healNote = why; }); setJob(null); };
    if (j.c > 4) { later(30 * MIN, "İş uzadı"); return; }
    if (!jobStep("heal", j.did, "/build.php?gid=46")) return;
    await sleep(rnd(1200, 2200));
    let any = 0;
    for (const inp of $$('#build input[name^="t"]')) { const mx = pageMax(inp); if (mx > 0) { setVal(inp, mx); any += mx; } }
    if (!any) { later(rnd(30, 50) * MIN, "Yaralı yok ya da kaynak yetmiyor"); goHome(); return; }
    const bt = trainButton($$('#build input[name^="t"]')[0]);
    if (!bt) { later(tryW("heal" + j.did, 60 * MIN), "İyileştir düğmesi yok"); goHome(); return; }
    actMark(); later(rnd(30, 50) * MIN, any + " yaralı iyileştiriliyor"); log("ok", "🏥 " + (DB.villages[j.did].name || j.did) + ": " + any + " yaralı asker iyileştiriliyor");
    bt.click();
  }
  addTask({ id: "heal", name: "Hastane", navigates: true, enabled: () => cfg().healOn, due: healDue, run: healRun });

  // --- Kahramanın ürettiği kaynak: en çok eksik olana
  function hprodDue() { return cfg().heroProd && !(job() && job().type !== "hprod") ? (DB.run.hprodNext || 0) : Infinity; }
  async function hprodRun() {
    const onHero = /^\/hero(\/attributes)?\/?$/.test(location.pathname), tr = (DB.run.hprodTry || 0) + 1;
    mutate((d) => { d.run.hprodTry = onHero || tr > 3 ? 0 : tr; if (onHero || tr > 3) d.run.hprodNext = now() + 12 * 60 * MIN; });
    if (!onHero && tr > 3) return;
    if (!onHero) { await sleep(rnd(1200, 2500)); nav("/hero/attributes"); return; }
    await sleep(rnd(1200, 2200));
    let radios = [], btns = [];
    const five = () => { for (const b of $$("#heroV2 button, #content button")) { let g = b.parentElement; for (let u = 0; u < 4 && g; u++, g = g.parentElement) { const L = $$("button", g); if (L.length === 5 && /^[\d\s.,]+$/.test(clean(g.textContent || "").trim()) && (clean(g.textContent).match(/\d/g) || []).length >= 5) return L; if (L.length > 5) break; } } return []; };
    for (let i = 0; i < 20; i++) { radios = $$('#heroV2 input[type="radio"]').filter((r) => /resource|production|produkt/i.test((r.name || "") + " " + (r.closest("[class]") || {}).className)); btns = five(); if (radios.length >= 4 || btns.length === 5) break; await sleep(500); }
    if (radios.length < 4 && btns.length !== 5) { goHome(); return; } // kahraman ölü ya da sayfa farklı: 12 saat sonra yine bakılır
    // en çok eksik: tüm köylerde depo doluluğu en düşük kaynak
    const tot = [0, 0, 0, 0], cap = [0, 0, 0, 0];
    for (const d in DB.villages) { const s = DB.villages[d].stock; if (!s) continue; for (let i = 0; i < 4; i++) { tot[i] += s.res[i]; cap[i] += i < 3 ? s.wh : s.gr; } }
    const fr = tot.map((t, i) => t / (cap[i] || 1)); const want = cfg().npcOn ? 0 : fr.indexOf(Math.min.apply(null, fr)) + 1; /* 7.50.5 (kullanıcı 26.12): NPC açıksa iki oyunda da hep karışık: 4 kaynak toplamı tekten %20 fazla, denge zaten NPC ile */
    if (btns.length === 5) {
      if (DB.run.hprodSel !== want) {
        const b = btns[want];
        if (b && !b.disabled && !costsGold(b)) { b.click(); await sleep(rnd(700, 1300)); const sv = saveBtn($("#heroV2") || $("#content")); if (sv && !sv.disabled && !costsGold(sv)) { actMark(); sv.click(); await sleep(900); } }
        mutate((d) => { d.run.hprodSel = want; }); log("ok", want ? "🦸 Kahraman artık " + ["", "odun", "kil", "demir", "tahıl"][want] + " üretiyor (en eksik kaynak)" : "🦸 Kahraman artık 4 kaynağı birden üretiyor (toplamı tek kaynaktan %20 fazla)");
      }
      await sleep(rnd(1200, 2000)); goHome(); return;
    }
    const r = radios.find((x) => +x.value === want) || radios[want] || null;
    if (r && !r.checked) { r.click(); await sleep(rnd(600, 1200)); const sv = $("#heroV2 button#savePoints, #heroV2 button.green"); if (sv && !costsGold(sv)) { actMark(); sv.click(); } log("ok", want ? "🦸 Kahraman artık " + ["", "odun", "kil", "demir", "tahıl"][want] + " üretiyor (en eksik kaynak)" : "🦸 Kahraman artık 4 kaynağı birden üretiyor (toplamı tek kaynaktan %20 fazla)"); }
    await sleep(rnd(1500, 2500)); goHome();
  }
  addTask({ id: "hprod", name: "Kahraman üretimi", navigates: true, enabled: () => cfg().heroProd, due: hprodDue, run: hprodRun });

  // --- Kurulum ekranı (ilk açılış)
  const SETUP = [
    ["orOn", "🏹 Vaha yağması"], ["gfOn", "📜 Gold Club listeleri (Gold Club gerekir)"], ["inOn", "🕵️ İnaktif avcısı"],
    ["routeOn", "🐫 Ticaret rotaları"], ["pullOn", "🧲 Baskınla kaynak çekme"], ["fdOn", "🏚️ Bitir ve yık"], ["tsOn", "🏟️ Turnuva Alanı"],
    ["instOn", "🪙 Altınla hemen bitir"], ["npcOn", "🪙 NPC takası"],
  ];
  function viewSetup(b) {
    const c = cfg();
    b.appendChild(el("div", "font-weight:800;font-size:16px;margin:0 4px 6px", "👋 Betty'ye hoş geldin"));
    b.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin:0 4px 10px", "Temel işler ve korumalar zaten AÇIK geliyor: inşaat, asker eğitimi, görev ödülleri, kahraman maceraları, saldırı uyarısı, saldırıda asker kaçırma ve kaynak kurtarma, taşma ve açlık koruması. Aşağıda sadece ekstralar var, istediklerini aç ve BİTİR'e bas. Betty, sen BAŞLAT'a basana kadar hiçbir şey yapmaz. Hepsini sonra Ayarlar'dan değiştirebilirsin."));
    const tr = el("div", "display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px");
    for (const [v, t] of [[0, "Irk: OTO"], [1, "Romalı"], [2, "Cermen"], [3, "Galya"], [6, "Mısırlı"], [7, "Hun"], [8, "Spartalı"]]) tr.appendChild(tap(el("div", "padding:7px 10px;border-radius:10px;font-weight:700;font-size:12px;background:" + ((+c.tribe || 0) === v ? "#0369a1" : "#334155"), t), () => { setCfg("tribe", v); render(); }));
    b.appendChild(tr);
    for (const [k, t] of SETUP) {
      const r = el("div", "display:flex;align-items:center;gap:8px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
      r.appendChild(el("div", "flex:1;font-size:13px", t));
      r.appendChild(tap(el("div", "flex:none;padding:7px 12px;border-radius:10px;font-weight:700;font-size:12px;background:" + (c[k] ? "#16a34a" : "#475569"), c[k] ? "AÇIK" : "KAPALI"), () => { setCfg(k, !c[k]); render(); }));
      b.appendChild(r);
    }
    b.appendChild(tap(el("div", "margin-top:10px;padding:12px;border-radius:14px;text-align:center;font-weight:800;background:#16a34a", "BİTİR"), () => { mutate((d) => { d.run.setupDone = true; }); ui.view = "home"; log("info", "Kurulum tamamlandı"); render(); }));
  }

  // ================================================================== 7.11: SALDIRI PLANLAYICI, YAĞMA RAPORU, HARİTA LİSTESİ, TOPLU TUR, TİCARET ROTALARI
  // --- Oyun saati: (oyun − bu cihaz) farkı, onay sayfasındaki varış saatinden ölçülür
  // 7.40: oyunun her sayfada yazdığı saniyeli saatten sürekli daraltılan aralık: fark kesin olarak [lo, hi] içindedir
  const ckOk = () => { const k = DB.run.ck; return k && now() - k.at < 6 * 60 * MIN ? k : null; };
  const gOff = () => { const k = ckOk(); return k ? Math.round((k.lo + k.hi) / 2) : DB.run.gameOff || 0; };
  const ckWidth = () => { const k = ckOk(); return k ? k.hi - k.lo + (now() - k.at) / MIN * 12 : Infinity; };
  function ckRead(doc) {
    const e = $("#servertime, .stime, #stime, #serverTime", doc); let m = e && clean(e.textContent || "").match(/(\d{1,2}):(\d{2}):(\d{2})/);
    if (!m) m = clean((doc.body || {}).textContent || "").match(/(\d{1,2}):(\d{2}):(\d{2})\s*\(UTC/);
    return m && +m[1] < 24 ? (+m[1] * 60 + +m[2]) * 60 + +m[3] : null;
  }
  // t0: istek çıktı, t1: cevabın başı geldi. Oyun sayfayı ikisinin arasında yazdı
  function ckAdd(doc, t0, t1) {
    const sec = ckRead(doc); if (sec == null || !(t1 >= t0) || t1 - t0 > 5000) return false;
    const g = new Date(t1); g.setHours(0, 0, 0, 0); let w = g.getTime() + sec * 1000; while (w - t1 > 43200000) w -= 86400000; while (t1 - w > 43200000) w += 86400000;
    let lo = w - t1, hi = w + 1000 - t0, n = 1, rtt = t1 - t0; const k = ckOk();
    if (k) {
      const e = (now() - k.at) / MIN * 6, a = Math.max(lo, k.lo - e), b = Math.min(hi, k.hi + e);
      if (a <= b) { lo = a; hi = b; n = (k.n || 1) + 1; rtt = Math.min(rtt, (k.rtt || rtt) + 5); }
      else if (a - b < 200) { const c = (a + b) / 2; lo = c - 120; hi = c + 120; n = (k.n || 1) + 1; }
    }
    mutate((d) => { d.run.ck = { lo: Math.round(lo), hi: Math.round(hi), at: now(), n, rtt: Math.round(rtt) }; }); return true;
  }
  // Gönderimden hemen önce: isteği tam saniye dönerken yollayıp aralığı her seferinde yarıya indirir
  async function ckSharp(until) {
    for (let i = 0; i < 7 && now() < until - 3000; i++) {
      const k = ckOk(); if (k && ckWidth() < 260) break;
      if (k) { const off = gOff(), h = (k.rtt || 200) / 2, t = now() + 60; await sleep(60 + (1000 - (((t + h + off) % 1000) + 1000) % 1000)); }
      const t0 = now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
      try { const r = await fetch("/dorf1.php", { credentials: "same-origin", cache: "no-store", signal: ctl.signal }), t1 = now(); ckAdd(new DOMParser().parseFromString(await r.text(), "text/html"), t0, t1); } catch (e) { /* sonraki */ } finally { clearTimeout(tm); }
    }
    return ckWidth();
  }
  // Saniyenin ortasına nişan: yarım yol gecikmesi düşülür. Son 2,5 saniye zamanlayıcıya bırakılmaz (arka planda 1 sn kayabiliyor)
  const ckAim = () => { const k = ckOk(); return k ? Math.max(0, 450 - (k.rtt || 200) / 2) : 0; };
  const hop = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  async function waitExact(t) { while (t - now() > 2500) await sleep(Math.min(20000, Math.max(20, t - now() - 2400))); while (now() < t) await hop(); }
  const gclock = (ms) => { const d = new Date(ms + gOff()); const p = (n) => String(n).padStart(2, "0"); return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); };
  function gParse(t) {
    const m = String(t || "").trim().match(/^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/); if (!m || +m[1] > 23 || +m[2] > 59) return null;
    const g = new Date(now() + gOff()); g.setHours(+m[1], +m[2], +(m[3] || 0), 0);
    let ms = g.getTime(); if (ms <= now() + gOff()) ms += 86400000;
    return ms; // oyun saatiyle mutlak zaman
  }
  function formPairs(form) {
    const out = [];
    for (const e of form.querySelectorAll("input[name], select[name], textarea[name]")) {
      if (e.disabled) continue;
      const ty = (e.getAttribute("type") || "text").toLowerCase();
      if (["submit", "button", "image", "reset", "file"].indexOf(ty) >= 0) continue;
      if ((ty === "radio" || ty === "checkbox") && !e.checked) continue;
      out.push([e.name, e.value]);
    }
    return out;
  }
  async function postDoc(action, pairs) {
    const r = await fetch(action, { method: "POST", credentials: "same-origin", body: new URLSearchParams(pairs) });
    return { ok: r.ok, doc: new DOMParser().parseFromString(await r.text(), "text/html") };
  }
  const gameErr = (doc) => $$("#build .error, #build .errorMessage, #build .alert, .error, .errorMessage", doc).map((e) => clean(e.textContent || "").trim()).find(Boolean) || "";
  const atkPlans = () => DB.run.atk || [];
  const atkSet = (id, f) => mutate((d) => { const p = (d.run.atk || []).find((x) => x.id === id); if (p) f(p); });
  const waveNeed = (p) => { const need = {}; for (const w of p.waves) { for (const u in w.tr || {}) if (+w.tr[u] > 0) need[u] = (need[u] || 0) + Math.floor(+w.tr[u]); if (w.hero) need[11] = (need[11] || 0) + 1; } return need; };
  const waveText = (w) => Object.keys(w.tr || {}).filter((u) => +w.tr[u] > 0).map((u) => fmtN(+w.tr[u]) + " " + uName(+u)).join(", ") + (w.hero ? (Object.keys(w.tr || {}).some((u) => +w.tr[u] > 0) ? " + " : "") + "kahraman" : "");
  function fireAtOf(p) {
    if (p.mode === "now") return p.created || now();
    if (p.mode === "send") return p.tg - gOff() + ckAim();
    return p.travel != null ? p.tg - p.travel - gOff() + ckAim() : null;
  }
  // Her dalga için gönder formunu oyuna yollar, onay sayfalarını saklar. Henüz hiçbir şey gönderilmez.
  async function atkPrepare(p, form) {
    const need = waveNeed(p);
    for (const u in need) {
      const h = homeOf($('input[name="troop[t' + u + ']"]', form));
      if (h < need[u]) return { error: "Bütün dalgalar için " + fmtN(need[u]) + " " + (+u === 11 ? "kahraman" : uName(+u)) + " lazım, evde " + fmtN(h), wait: true };
    }
    const button = $('button[type="submit"][name]:not([name="back"]), input[type="submit"][name]', form);
    const fixAct = (a) => { if (!a) return "/build.php?gid=16&tt=2"; try { const u = new URL(a, location.origin + "/build.php?gid=16&tt=2"); return u.pathname + u.search; } catch (e) { return "/build.php?gid=16&tt=2"; } };
    const action = fixAct(form.getAttribute("action"));
    const pairs = formPairs(form); const fixed = /^(troop\[t\d+\]|x|y|eventType|villagename|redeployHero)$/;
    const waves = []; let off = null; const travels = [];
    for (let i = 0; i < p.waves.length; i++) {
      const w = p.waves[i]; const ev = String(w.ev || 3);
      const body = pairs.filter((x) => !fixed.test(x[0]));
      for (let u = 1; u <= 11; u++) { const n = u === 11 ? (w.hero ? 1 : 0) : Math.floor(+(w.tr || {})[u] || 0); body.push(["troop[t" + u + "]", n > 0 ? String(n) : ""]); }
      body.push(["villagename", ""], ["x", String(p.x)], ["y", String(p.y)], ["eventType", ev]);
      if (button && button.name) body.push([button.name, button.value || ""]);
      const { doc } = await postDoc(action, body);
      const cb = $("#confirmSendTroops, button.rallyPointConfirm, #troopSendForm button.rallyPointConfirm", doc);
      if (!cb) { const e = gameErr(doc); return { error: (i + 1) + ". dalga: " + (e ? "oyun: " + e.slice(0, 140) : "onay sayfası gelmedi [" + action.slice(0, 40) + " · " + $$("button", $("#build", doc) || doc).map((b) => (b.id || b.className || "").slice(0, 18)).slice(0, 5).join(",") + "]"), wait: !e }; }
      const cf = cb.closest("form") || $("#troopSendForm", doc) || $("#build form", doc); if (!cf) return { error: "onay formu bulunamadı" }; const cp = formPairs(cf);
      const val = (k) => { const a = cp.filter((x) => x[0] === k).pop(); return a ? a[1] : null; };
      if (+val("x") !== p.x || +val("y") !== p.y) return { error: (i + 1) + ". dalga: onay başka koordinat gösteriyor" };
      if (val("eventType") !== ev) return { error: (i + 1) + ". dalga: onay başka saldırı türü gösteriyor" };
      for (let u = 1; u <= 11; u++) { const want = u === 11 ? (w.hero ? 1 : 0) : Math.floor(+(w.tr || {})[u] || 0); if ((+val("troops[0][t" + u + "]") || 0) !== want) return { error: (i + 1) + ". dalga: onayda başka askerler var" }; }
      const cs = (String(cb.getAttribute("onclick") || "").match(/checksum[^]*?\.value\s*=\s*['"]([^'"]*)['"]/) || [])[1];
      const cv = ($('input[name="checksum"]', cf) || {}).value || "";
      if (cs == null && !cv && $('input[name="checksum"]', cf)) return { error: (i + 1) + ". dalga: onay kodu okunamadı" };
      const opts = {}; for (const k of ["1", "2"]) opts[k] = $$('select[name="troops[0][catapultTarget' + k + ']"] option', cf).map((o) => o.value);
      const cbody = [], done = {};
      for (const [k, v] of cp) {
        if (k === "checksum") continue;
        const m = k.match(/^troops\[0\]\[catapultTarget([12])\]$/);
        if (!m) { cbody.push([k, v]); continue; }
        if (done[k]) continue; done[k] = 1;
        const want = w["c" + m[1]] ? String(w["c" + m[1]]) : "";
        const last = cp.filter((x) => x[0] === k).pop()[1];
        cbody.push([k, want && opts[m[1]].indexOf(want) >= 0 ? want : last]);
      }
      { const sp = $$('input[type="radio"][name*="scoutTarget"], input[type="radio"][name*="spy"]', cf); if (sp.length && !cbody.some((x) => x[0] === sp[0].name)) cbody.push([sp[0].name, sp[0].value]); }
      if (cs != null || cv) cbody.push(["checksum", cs != null ? cs : cv]);
      const tm = (clean((($("#troopSendForm #in, #troopSendForm .in", doc) || {}).textContent) || "").match(/(\d+):(\d{2}):(\d{2})/));
      const tr = tm ? ((+tm[1] * 60 + +tm[2]) * 60 + +tm[3]) * 1000 : null; travels.push(tr);
      const at = +((($("#troopSendForm #at", doc) || { getAttribute: () => 0 }).getAttribute("value")) || 0);
      if (at && tr != null && off == null) off = at * 1000 - tr - now();
      waves.push({ action: cf.getAttribute("action") ? fixAct(cf.getAttribute("action")) : action, body: cbody });
    }
    return { waves, off, travels };
  }

  // ================================================================== 7.33: GÖZCÜ. Askerin hepsi ölen köye önce gözcü bakar, sonra karar verilir
  const SCU = { 1: 4, 2: 4, 3: 3, 6: 4, 7: 3, 8: 2 }, SCS = { 1: 16, 2: 9, 3: 17, 6: 16, 7: 19, 8: 9 };
  function scU() { return SCU[tribe()] || 3; }
  function scHome(did) { const v = DB.villages[did] || {}; if (v.scN && v.scN.at >= (v.troopsAt || 0)) return v.scN.n; return (v.troops || {})[tribe() + ":" + scU()] || 0; }
  function scReady() { return cfg().scOn && Object.keys(DB.villages).some((d) => scHome(d) > 0); }
  const scOut = () => Object.values(OAS.scout || {}).filter((q) => q.st === "out").reduce((a, q) => a + (q.n || 0), 0);
  // Başkentte gözcü azsa asker sırasının arasına en çok 3 tane girer (2 saatte bir)
  function scWant(did, v) {
    const c = cfg(); if (!c.scOn || !(c.scKeep > 0) || !c.inOn || prepBusy(v) || prepSoon(v)) return false;
    if (did !== c.hubDid && Object.keys(DB.villages).length > 1) return false;
    return now() - (v.scAt || 0) > 2 * 60 * MIN && scHome(did) + scOut() < c.scKeep && (v.troopsAt || 0) > 0 && trainable(v, { u: scU() });
  }
  // [piyadeye karşı, atlıya karşı] savunma; bilinmeyen ırkta hepsi 70 sayılır
  const DEFP = {
    1: [[35, 50], [65, 35], [40, 25], [20, 10], [65, 50], [80, 105], [30, 75], [60, 10], [40, 30], [80, 80]],
    2: [[20, 5], [35, 60], [30, 30], [10, 5], [100, 40], [50, 75], [30, 80], [60, 10], [60, 40], [80, 80]],
    3: [[40, 50], [35, 20], [20, 10], [25, 40], [115, 55], [60, 165], [30, 105], [45, 10], [50, 50], [80, 80]],
  };
  const scPower = (df) => Math.ceil((10 + df.reduce((a, x) => a + x.r.slice(0, 10).reduce((b, n, i) => b + n * (DEFP[x.t] ? Math.max(...DEFP[x.t][i]) : 70), 0), 0) * 1.15) * 1.25);
  let scSweepAt = 0;
  function scSweep() {
    if (now() - scSweepAt < 60000) return; scSweepAt = now(); OAS.scout = OAS.scout || {}; let n = 0; const S = OAS.scout, sk = DB.run.skip || {}, vs = Object.values(DB.villages).filter((v) => v.raidOn && v.x != null);
    if (!DB.run.mig7330) { for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind === "inact" && (o.pause || 0) > now() && o.lossN > 0) o.allLost = now(); } mutate((d) => { d.run.mig7330 = 1; }); }
    for (const k in S) if (!OAS.list[k] || sk[k]) { delete S[k]; n++; }
    // üst üste 3 kere boş dönen köye 1 gözcü: sığınak yüzünden mi boş?
    for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind !== "inact" || o.gold || o.loot == null) continue; if (o.loot >= 15) { if (o.low) o.low = 0; continue; } if (o.readAt && o.readAt !== o.lowR) { o.lowR = o.readAt; o.low = (o.low || 0) + 1; }
      if (o.low >= 3 && !S[k] && !sk[k] && !((o.pause || 0) > now()) && !(o.cr && now() - o.cr.t < 3 * 24 * 60 * MIN) && vetOk(o) && vs.some((v) => dist(o, v) <= inRad())) { S[k] = { st: "want", next: now(), why: "bos" }; o.low = 0; n++; } }
    for (const k in OAS.list) {
      const o = OAS.list[k]; if (S[k] || o.kind !== "inact" || o.gold || sk[k] || !(o.allLost || ((OAS.guard || {})[k] || 0) > now()) || !vetOk(o) || !vs.some((v) => dist(o, v) <= inRad())) continue;
      S[k] = { st: "want", next: now() }; n++;
    }
    // 7.47: nüfusu 200+ olan ya da surunda asker ölen köye asker gitmeden 2 gözcü: içeride ne var?
    if (scReady()) { let w = Object.values(S).filter((q) => q.why === "buyuk").length;
      const A = Object.keys(OAS.list).filter((k) => { const o = OAS.list[k]; return o.kind === "inact" && !o.gold && !o.act && !S[k] && !sk[k] && !((o.pause || 0) > now()) && now() - (o.scT || 0) > 24 * 60 * MIN && ((o.pop || 0) >= 200 || safe0(k, 4) > 30) && vetOk(o) && vs.some((v) => dist(o, v) <= inRad()); }).map((k) => [Math.min(...vs.map((v) => dist(OAS.list[k], v))), k]).sort((a, b) => a[0] - b[0]);
      for (const [, k] of A) { if (w >= 8) break; const o = OAS.list[k]; S[k] = { st: "want", next: now(), why: "buyuk" }; if (!(o.hit && o.hit.m)) o.pause = now() + 45 * MIN; w++; n++; } }
    if (n) saveOas();
  }
  function scoutDue() {
    const c = cfg(); if (!c.scOn || !c.inOn || truce() || man() || (DB.run.tileApiBad || 0) > now() + 5 * MIN) return Infinity;
    scSweep(); if (!DB.run.mig7390) return DB.run.scNext || 0; let s = Infinity; const rd = scReady();
    for (const k in OAS.scout || {}) { const q = OAS.scout[k]; if (q.st === "want" && !rd) continue; s = Math.min(s, q.st === "out" || q.st === "hit" ? q.arr + 45000 : q.next || 0); }
    return s === Infinity ? s : Math.max(s, DB.run.scNext || 0);
  }
  const scRepList = async () => { const doc = await fetchDoc("/report/scouting"), out = []; for (const a of $$("a[href]", doc)) { const h = a.getAttribute("href") || "", m = h.match(/[?&]id=(\d+)/); if (m && !/build|combatSim/.test(h) && !out.some((x) => x.id === m[1])) out.push({ id: m[1], href: new URL(h, location.origin + "/report/scouting").href }); } return out; };
  async function scSend(did, k, tr, ev) {
    const doc = await fetchDoc("/build.php?gid=16&tt=2" + (did !== "tek" ? "&newdid=" + did : "")), a = readVillageList(doc).active; if (a && did !== "tek" && a !== did) return { error: "köy açılamadı" };
    const f = sendFormOf(doc, did), L = OAS.list[k]; if (!f) return { error: "köyde asker yok" };
    const T = typeof tr === "function" ? tr(f) : tr; if (!T) return { few: 1 };
    const P = await atkPrepare({ x: L.x, y: L.y, waves: [{ tr: T, ev }] }, f); if (P.error) return P;
    return { P, T, ms: P.travels[0] };
  }
  const scFire = async (P) => { const r = await postDoc(P.waves[0].action, P.waves[0].body); actMark(); return r.ok && !$('#troopSendForm, #build input[name^="troop[t"]', r.doc) ? "" : gameErr(r.doc).slice(0, 100) || "oyun kabul etmedi"; };
  // 7.39: gelecek mal yoksa boşuna gidilmez. Mal sığınağın altında ve depo zaten doluysa hiç gelmez; dolmadıysa 2 gün sonra yine bakılır
  function scCranny(k, I) {
    const L = OAS.list[k], S = OAS.scout || {}, c = cfg(); if (!L || !I || !I.res) return false;
    L.cr = { c: I.cr, res: I.res, loot: I.loot, t: now() }; L.low = 0; if (I.loot >= c.scLoot) return false;
    const W = I.res.slice(0, 3), mx = Math.max(...I.res), full = W[0] === W[1] && W[1] === W[2] && mx > 0 && mx <= I.cr, d = full ? 14 : 2;
    delete S[k]; if (OAS.guard) delete OAS.guard[k]; L.allLost = 0; L.scZ = 0; L.loot = I.loot; L.pause = Math.max(L.pause || 0, now() + d * 24 * 60 * MIN); L.note = "sığınak " + I.cr + " saklıyor, alınacak mal " + I.loot; if (!full) S[k] = { st: "want", next: L.pause - 30 * MIN, why: "bos" };
    log("info", "🕳️ (" + k + ") sığınak hesabı: en çok " + fmtN(mx) + " mal var, sığınak " + fmtN(I.cr) + " saklıyor, alınabilecek " + fmtN(I.loot) + ". " + (full ? "Deposu dolmuş, buradan mal gelmez: 14 gün gidilmeyecek" : "Şimdilik değmez: 2 gün sonra gözcüyle yine bakılacak")); return true;
  }
  function scJudge(k, I) {
    const S = OAS.scout, q = S[k], L = OAS.list[k], c = cfg(); if (!q || !L) return; const later = () => { q.tn = (q.tn || 0) + 1; q.st = "want"; q.next = now() + (q.tn >= 5 ? Math.max(24, c.scH) : c.scH) * 60 * MIN; L.pause = Math.max(L.pause || 0, q.next + 60 * MIN); };
    if (q.why === "buyuk" && (!I || I.def == null)) { delete S[k]; L.pause = 0; log("info", "🕵️ (" + k + ") gözcü köyün içini göremedi, az askerle denenecek"); return; }
    if (!I || I.def == null) { later(); log("info", "🕵️ (" + k + ") gözcü köyün içini göremedi, " + c.scH + " saat sonra yeniden bakacak"); return; }
    if (scCranny(k, I)) return;
    const hero = I.df.some((x) => x.r[10] > 0), n = I.def, mal = I.res ? ", alınabilecek mal " + fmtN(I.loot) : ""; if (I.res) L.loot = I.loot;
    if (!n) {
      delete S[k]; if (OAS.guard) delete OAS.guard[k]; L.allLost = 0; L.scZ = (L.scZ || 0) + 1;
      if (L.scZ >= 3) { L.scZ = 0; L.pause = now() + 72 * 60 * MIN; log("warn", "🕵️ (" + k + ") köyde asker yok ama giden hep ölüyor (sur): 3 gün gidilmeyecek"); return; }
      L.pause = 0; log("ok", "🕵️ (" + k + ") gözcü baktı: köyde asker yok" + mal + ", yağma devam ediyor" + (L.wallN ? " (en az " + L.wallN + " askerle)" : "")); return;
    }
    if (L.act) { q.st = "want"; q.next = now() + 24 * 60 * MIN; L.pause = q.next + 60 * MIN; log("info", "🕵️ (" + k + ") büyüyen köyde " + n + " asker" + (hero ? " ve kahraman" : "") + " var: gidilmiyor, yarın gözcü yine bakacak"); return; }
    if (n <= c.scMax && !hero) { Object.assign(q, { st: "atk", D: scPower(I.df), def: n, next: now(), until: now() + 3 * 60 * MIN }); L.pause = Math.max(L.pause || 0, q.until); log("info", "🕵️ (" + k + ") gözcü baktı: köyde " + n + " asker var" + mal + ", yetecek kadar askerle saldırılacak"); return; }
    later(); log("info", "🕵️ (" + k + ") gözcü baktı: köyde " + n + " asker" + (hero ? " ve kahraman" : "") + " var, saldırı yok. " + Math.round((q.next - now()) / 3600000) + " saat sonra gözcü yine bakacak");
  }
  // Evdeki yağma askerinden gücü yetecek kadarını seç: önce atlı. Hedef 4 kat güç (kayıp ~%12), en az 2,5 kat
  const scPick = (D) => (f) => {
    const U = [1, 2, 3, 4, 5, 6].filter((u) => raidOk(u)).map((u) => ({ u, a: ustat(u).a, inf: ustat(u).inf, h: homeOf($('input[name="troop[t' + u + ']"]', f)) })).filter((x) => x.h > 0).sort((a, b) => a.inf - b.inf || b.a - a.a);
    if (U.reduce((a, x) => a + x.a * x.h, 0) < D * 2.5) return null; const T = {}; let left = D * 4;
    for (const x of U) { if (left <= 0) break; const m = Math.min(x.h, Math.ceil(left / x.a)); T[x.u] = m; left -= m * x.a; } return T;
  };
  async function scoutRun() {
    const S = OAS.scout || {}, back = DB.activeDid, near = (k, ok) => Object.keys(DB.villages).filter((d) => { const v = DB.villages[d]; return v.x != null && v.raidOn && hasRP(d) && ok(d); }).sort((a, b) => dist(OAS.list[k], DB.villages[a]) - dist(OAS.list[k], DB.villages[b])); let went = 0, moved = 0;
    try {
      if (!DB.run.mig7390) { // eski gözcü raporlarına sığınak gözüyle bir kere daha bak
        mutate((d) => { d.run.mig7390 = 1; }); const R0 = await scRepList().catch(() => []);
        for (const x of R0.slice(0, 10)) { const I = await reportInfo(x.href).catch(() => null); if (I && I.k && I.res && OAS.list[I.k] && !(OAS.list[I.k].cr)) scCranny(I.k, I); await sleep(rnd(250, 600)); } saveOas();
      }
      // 1. dönen raporları oku
      const W = Object.keys(S).filter((k) => S[k].st === "out" && now() > S[k].arr + 30000);
      if (W.length || !DB.run.scSeen) {
        const R = await scRepList().catch(() => null);
        if (R) {
          const seen = DB.run.scSeen; const nw = seen ? R.filter((x) => !seen.includes(x.id)).slice(0, 15) : [];
          for (const x of nw.reverse()) { const I = await reportInfo(x.href).catch(() => null); if (I && I.k && S[I.k] && S[I.k].st === "out") scJudge(I.k, I); await sleep(rnd(250, 600)); }
          mutate((d) => { d.run.scSeen = R.map((x) => x.id).concat(seen || []).filter((x, i, a) => a.indexOf(x) === i).slice(0, 80); });
          for (const k of W) if (S[k] && S[k].st === "out" && now() > S[k].arr + 12 * MIN) scJudge(k, null);
        }
      }
      for (const k in S) if (S[k].st === "hit" && now() > S[k].arr + 45000) { delete S[k]; const L = OAS.list[k]; if (L) { L.allLost = 0; L.pause = now() + 4 * MIN; if (OAS.guard) delete OAS.guard[k]; } }
      saveOas();
      // 2. az askerli köye yetecek kadar askerle saldır
      for (const k of Object.keys(S).filter((q) => S[q].st === "atk" && (S[q].next || 0) <= now()).slice(0, 2)) {
        const q = S[k], L = OAS.list[k]; q.next = now() + 4 * MIN; if (now() > q.until) { q.st = "want"; q.next = now() + cfg().scH * 60 * MIN; L.pause = Math.max(L.pause || 0, q.next); log("info", "🕵️ (" + k + ") saldırı için evde yetecek asker toplanamadı, " + cfg().scH + " saat sonra gözcüyle yeniden bakılacak"); continue; }
        for (const did of near(k, (d) => idleOf(d) > 0).slice(0, 3)) {
          moved = 1; const X = await scSend(did, k, scPick(q.D), 3); if (X.few || X.error) { await sleep(rnd(500, 1000)); continue; }
          const tr = X.ms || travelMin(2, dist(L, DB.villages[did])) * MIN; if (truceHit(now() + tr)) break;
          const n = Object.values(X.T).reduce((a, b) => a + b, 0), u = +Object.keys(X.T).sort((a, b) => X.T[b] - X.T[a])[0];
          Object.assign(q, { st: "hit", arr: now() + tr }); for (const z of ["last", "sent", "su", "lastEv"]) L[z] = L[z] || {}; L.last[did] = now(); L.sent[did] = n; L.su[did] = u; L.lastEv[did] = 3; L.pause = q.arr + 5 * MIN; saveOas();
          const bad = await scFire(X.P); if (bad) { Object.assign(q, { st: "atk", next: now() + 10 * MIN }); } else log("ok", "⚔️ " + (DB.villages[did].name || did) + " → (" + k + "): köyde " + q.def + " asker vardı, " + Object.keys(X.T).map((x) => X.T[x] + " " + uName(+x)).join(" + ") + " saldırıya gitti");
          vset(did, (o) => { o.raidHome = null; }); break;
        }
        await sleep(rnd(600, 1400));
      }
      // 3. gözcü yolla (bir turda en çok 4)
      for (const k of Object.keys(S).filter((q) => S[q].st === "want" && (S[q].next || 0) <= now() && OAS.list[q]).sort((a, b) => (S[a].why && S[a].why !== "buyuk" ? 1 : 0) - (S[b].why && S[b].why !== "buyuk" ? 1 : 0) || (S[a].next || 0) - (S[b].next || 0))) {
        if (went >= 4) break; const did = near(k, (d) => scHome(d) > 0)[0]; if (!did) break; const q = S[k], L = OAS.list[k], u = scU(); let hm = 0;
        if (!vetOk(L) && L.act) { const t = await tileGet(L.x, L.y).catch(() => null); if (t) { const a = $("#village_info", t) || $('a[href*="/profile"]', t) ? tileAlly(t) : null; L.no = a == null ? "köy yok" : a; L.vet = now(); } if (L.no) { delete S[k]; delete OAS.list[k]; continue; } }
        if (!vetOk(L)) { q.next = now() + 30 * MIN; continue; }
        moved = 1; const X = await scSend(did, k, (f) => { hm = homeOf($('input[name="troop[t' + u + ']"]', f)); return hm > 0 ? { [u]: Math.min(q.why === "buyuk" ? 2 : q.why ? 1 : 3, hm) } : null; }, 4);
        if (X.few) { vset(did, (o) => { o.scN = { n: 0, at: now() }; }); continue; }
        if (X.error) { q.next = now() + 60 * MIN; q.bad = (q.bad || 0) + 1; if (q.bad >= 3) q.next = now() + 24 * 60 * MIN; continue; }
        const n = X.T[u]; Object.assign(q, { st: "out", did, n, arr: now() + (X.ms || dist(L, DB.villages[did]) / ((SCS[tribe()] || 9) * TSPD) * 60 * MIN) }); L.scT = now(); if (!(q.why === "buyuk" && L.hit && L.hit.m)) L.pause = Math.max(L.pause || 0, q.arr + 15 * MIN); saveOas();
        const bad = await scFire(X.P); if (bad) { q.st = "want"; q.next = now() + 60 * MIN; q.bad = (q.bad || 0) + 1; } else { went++; vset(did, (o) => { o.scN = { n: Math.max(0, hm - n), at: now() }; }); }
        await sleep(rnd(700, 1500));
      }
      if (went) log("ok", "🕵️ " + went + " köye gözcü gitti (askeri ölen ya da hep boş dönen köyler), rapora göre karar verilecek");
    } catch (e) { mutate((d) => { d.run.scErr = String(e && e.message).slice(0, 120); }); }
    saveOas(); mutate((d) => { d.run.scNext = now() + rnd(90, 150) * 1000; });
    if (moved && back && back !== "tek") { try { await fetch("/dorf1.php?newdid=" + back, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ } }
  }
  addTask({ id: "scout", name: "Gözcü", navigates: false, enabled: () => cfg().scOn && cfg().inOn, due: scoutDue, run: scoutRun });

  let ATKP = null, atkWorking = false;
  // Giden hareketlerin varış saatleri (günün saniyesi). Hedefin bağlantısı varsa sadece o hedef
  // Oyunun "giden askerler" sayfasında bu hedefe giden satırlar: varış saati (günün saniyesi). hit: asker sayısı da aynı olan
  const tileId = (x, y) => (200 - y) * 401 + x + 201;
  function outArr(doc, p) {
    const id = String(tileId(p.x, p.y)), w = p.waves && p.waves[0], want = w ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((u) => +(w.tr || {})[u] || 0).join() : "", out = [];
    for (const t of $$("table.troop_details, table.outRaid, table.outAttack, .troop_details", doc)) {
      const hd = (t.rows && t.rows[0]) || t; if (/\bin(Attack|Raid|Return)/.test(t.className || "") || /return from|rückkehr|dönüş/i.test(clean(hd.textContent || ""))) continue;
      const aim = $$("a[href]", hd).some((a) => { const h = (a.getAttribute("href") || "").replace(/&amp;/g, "&"); return (h.match(/[?&]d=(\d+)/) || [])[1] === id || (new RegExp("[?&]x=" + p.x + "(&|$)").test(h) && new RegExp("[?&]y=" + p.y + "(&|$)").test(h)); }); if (!aim) continue;
      const m = clean(($(".at", t) || t).textContent || "").match($(".at", t) ? /(\d{1,2}):(\d{2}):(\d{2})/ : /(?:at|um|saat)\s*(\d{1,2}):(\d{2}):(\d{2})/i); if (!m) continue;
      const nums = Array.from(t.rows || []).map((r) => Array.from(r.cells).slice(1).map((c) => num(c.textContent))).find((r) => r.length >= 10 && r.every((n) => n != null && !isNaN(n)));
      out.push({ s: (+m[1] * 60 + +m[2]) * 60 + +m[3], same: !!(nums && want && nums.slice(0, 10).join() === want) });
    }
    return out;
  }
  // Giden askerler en erken varandan başlayıp 10'ar 10'ar sayfalanıyor: hedefin saatine gelene kadar en çok 12 sayfa
  async function outFind(p, wantS) {
    let A = [];
    for (let g = 1; g <= 12; g++) {
      const doc = await fetchDoc("/build.php?gid=16&tt=1&filter=2&subfilters=4,5&page=" + g + (p.did !== "tek" ? "&newdid=" + p.did : ""));
      A = A.concat(outArr(doc, p)); if (A.some((a) => a.same)) break;
      const all = $$(".troop_details", doc).map((t) => clean(($(".at", t) || t).textContent || "").match(/(\d{1,2}):(\d{2}):(\d{2})(?![^]*\d{1,2}:\d{2}:\d{2})/)).filter(Boolean).map((m) => (+m[1] * 60 + +m[2]) * 60 + +m[3]); if (all.length < 10) break;
      const d = ((all[all.length - 1] - wantS + 129600) % 86400) - 43200; if (d > 60) break;
      await sleep(250);
    }
    return A;
  }
  async function atkFire(id) {
    if (!ATKP || ATKP.id !== id || ATKP.fired) return;
    ATKP.fired = true;
    const p = atkPlans().find((x) => x.id === id); if (!p) { ATKP = null; return; }
    atkSet(id, (x) => { x.status = "sent"; x.sentAt = now(); }); // önce "gönderildi": sayfa yenilense de iki kere gitmez
    const fa = ATKP.fa, t0 = now();
    const posts = ATKP.waves.map((w) => postDoc(w.action, w.body)); // beklemeden, sırayla: hepsi milisaniyeler içinde çıkar
    const res = await Promise.allSettled(posts);
    const bad = [];
    res.forEach((r, i) => { const d = r.status === "fulfilled" ? r.value.doc : null; if (!d || !r.value.ok || $('#troopSendForm, #build input[name^="troop[t"]', d)) bad.push((i + 1) + ". dalga: " + (d ? gameErr(d).slice(0, 100) || "oyun kabul etmedi" : "cevap yok")); });
    actMark();
    const late = t0 - fa, n = ATKP.waves.length, ok = n - bad.length;
    const tr = Math.max.apply(null, (p.travels || [0]).map((x) => x || 0));
    // 7.40: oyunun yazdığı gerçek varış saati istenenle karşılaştırılır
    let hit = "", miss = null;
    if (ok && p.mode === "land") {
      try {
        const g = new Date(p.tg), want = (g.getHours() * 60 + g.getMinutes()) * 60 + g.getSeconds(), A = await outFind(p, want), S = A.filter((a) => a.same);
        const D = (S.length ? S : A).map((a) => ((a.s - want + 129600) % 86400) - 43200).filter((d) => Math.abs(d) < 90).sort((a, b) => Math.abs(a) - Math.abs(b));
        if (D.length) { miss = D[0]; hit = miss === 0 ? " · 🎯 oyun da aynı saniyeyi yazıyor" : " · ⚠️ oyuna göre " + Math.abs(miss) + " sn " + (miss > 0 ? "geç" : "erken") + " varacak"; } else hit = " · oyundaki varış saati okunamadı";
      } catch (e) { /* karşılaştırma yapılamadı */ }
      atkSet(id, (x) => { x.miss = miss; });
    }
    const txt = ok + "/" + n + " dalga (" + p.x + "|" + p.y + ") hedefine aynı saniyede gönderildi" + (late > 1000 ? " (" + Math.round(late / 1000) + " sn geç)" : "") + (tr ? " · varış " + (p.mode === "land" ? gclock(p.tg - gOff()) : gclock(t0 + tr)) : "") + hit + (bad.length ? " · " + bad.join("; ") : "");
    atkSet(id, (x) => { x.status = ok ? "sent" : "failed"; x.note = txt; });
    log(bad.length ? (ok ? "warn" : "err") : "ok", "⚔️ " + txt);
    ATKP = null;
    await sleep(rnd(2000, 4000)); nav("/build.php?gid=16&tt=1");
  }
  // Her turda çağrılır. true: saldırı hazırlanıyor/bekletiliyor, başka iş yapılmasın.
  async function atkTick() {
    if (!cfg().running || !haveLockCached) return false;
    const P = atkPlans().filter((p) => p.status === "new" || p.status === "wait");
    if (!P.length) return !!ATKP;
    for (const p of P) { if (p.mode === "now" && now() - (p.created || 0) > 10 * MIN && !(ATKP && ATKP.id === p.id)) { atkSet(p.id, (x) => { x.status = "failed"; x.note = "10 dakikada gönderilemedi: " + (x.note || ""); }); continue; } const fa = fireAtOf(p); if (fa != null && p.mode !== "now" && now() > fa + 4000 && !(ATKP && ATKP.id === p.id)) { atkSet(p.id, (x) => { x.status = "missed"; x.note = "Gönderim saati kaçtı (" + gclock(fa) + ")"; }); log("err", "⚔️ Saldırı planı (" + p.x + "|" + p.y + ") kaçtı: " + (p.note || "")); } }
    if (ATKP) return true;
    let pick = null, why = "";
    for (const p of atkPlans().filter((x) => x.status === "new" || x.status === "wait")) {
      if ((p.retryAt || 0) > now()) continue;
      const fa = fireAtOf(p);
      if (p.status === "new" && p.mode !== "now") { pick = p; why = "probe"; break; }
      if (fa != null && fa - now() < 75000) { pick = p; why = "arm"; break; }
    }
    if (!pick) return atkPlans().some((p) => (p.status === "wait") && fireAtOf(p) != null && fireAtOf(p) - now() < 4 * MIN);
    const p = pick;
    if (DB.activeDid !== p.did && p.did !== "tek") { nav("/dorf1.php?newdid=" + p.did); return true; }
    const form = $("#troopSendForm") || ($('input[name="troop[t1]"]') || { closest: () => null }).closest("form");
    const u = new URL(location.href);
    if (!form || pageKind() !== "build" || u.searchParams.get("tt") !== "2" || $("#confirmSendTroops")) { evNav("/build.php?gid=16&tt=2", p.did); return true; }
    if (atkWorking) return true;
    atkWorking = true;
    try {
      const r = await atkPrepare(p, form);
      if (r.error) {
        if (r.wait) atkSet(p.id, (x) => { x.retryAt = now() + (why === "arm" ? 15000 : 2 * MIN); x.note = r.error; });
        else { atkSet(p.id, (x) => { x.status = "failed"; x.note = r.error; }); log("err", "⚔️ Saldırı planı (" + p.x + "|" + p.y + "): " + r.error); }
        return why === "arm";
      }
      if (r.off != null) {
        mutate((d) => { d.run.gameOff = Math.round(r.off / 1000) * 1000; d.run.gameOffAt = now(); });
        // saat, oyun saati bilinmeden yazıldıysa şimdi doğru farkla yeniden hesapla
        for (const q of atkPlans()) if ((q.status === "new" || q.status === "wait") && q.time && Math.abs((q.tgOff || 0) - gOff()) > 1500) { const tg = gParse(q.time); atkSet(q.id, (x) => { x.tg = tg; x.tgOff = gOff(); }); }
      }
      const tr = Math.max.apply(null, r.travels.map((x) => x || 0));
      const diff = r.travels.some((x) => x !== r.travels[0]);
      atkSet(p.id, (x) => { x.travels = r.travels; x.travel = tr; x.status = "wait"; x.retryAt = 0; x.note = diff ? "⚠ Dalgaların hızı farklı, aynı saniyede varmazlar: " + r.travels.map((t) => dur(t || 0)).join(" / ") : "Yol " + dur(tr); });
      const q = atkPlans().find((x) => x.id === p.id); const fa = q.mode === "now" ? now() + 300 : fireAtOf(q);
      if (why === "probe" && fa - now() > 75000) { log("info", "⚔️ Plan hazır: (" + p.x + "|" + p.y + ") · " + p.waves.length + " dalga · yol " + dur(tr) + " · gönderim " + gclock(fa) + " · varış " + gclock(fa + tr) + " (oyun saati)" + (diff ? " · ⚠ dalgalar farklı hızda" : "")); return false; }
      if (fa < now() - 4000) { atkSet(p.id, (x) => { x.status = "missed"; x.note = "Hazırlık gecikti, saat kaçtı"; }); return false; }
      ATKP = { id: p.id, waves: r.waves, fa };
      log("info", "⚔️ " + p.waves.length + " dalga hazır, " + gclock(fa) + " (oyun saati) gönderilecek");
      if (q.mode === "now") setTimeout(() => { atkFire(p.id); }, Math.max(0, fa - now()));
      else (async () => { // 7.40: saati keskinleştir, sonra tam saniyenin içinde gönder
        const w = await ckSharp(fa - 6000), f2 = fireAtOf(atkPlans().find((x) => x.id === p.id) || q); if (!ATKP || ATKP.id !== p.id) return;
        if (f2 != null) ATKP.fa = f2; log("info", "⏱️ Oyun saati ölçüldü: yanılma en çok " + (isFinite(w) ? (Math.round(w / 2) / 1000).toFixed(2).replace(".", ",") + " sn" : "bilinmiyor"));
        await waitExact(ATKP.fa); atkFire(p.id);
      })();
    } catch (e) { atkSet(p.id, (x) => { x.retryAt = now() + 30000; x.note = "Hata: " + e.message; }); }
    finally { atkWorking = false; }
    return true;
  }

  // --- Yağma raporu (Betty'nin kendi yağmaları: vahalar ve inaktifler)
  const SKEY = "betty7stats:" + HOST;
  let RST = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || { t: {}, log: [] }; } catch (e) { return { t: {}, log: [] }; } })();
  const saveRst = () => { try { localStorage.setItem(SKEY, JSON.stringify(RST)); } catch (e) { RST.log = RST.log.slice(-500); try { localStorage.setItem(SKEY, JSON.stringify(RST)); } catch (e2) {} } };
  function rstAdd(key, kind, rows) {
    if (!rows.length) return;
    const t = RST.t[key] || { raids: 0, total: 0, cap: 0, lost: 0, full: 0, kind };
    if (t.lastId === rows[0].id) return;
    const upTo = rows.findIndex((r) => r.id === t.lastId);
    const fresh = (upTo >= 0 ? rows.slice(0, upTo) : rows.slice(0, 1)).reverse();
    for (const r of fresh) {
      t.raids++; t.total += r.total; t.cap += r.cap || 0; t.lost += r.lost ? 1 : 0; t.full += r.cap && r.total >= r.cap * 0.95 ? 1 : 0;
      t.last = { at: now(), total: r.total, cap: r.cap, lost: r.lost ? 1 : 0 };
      RST.log.push({ at: now(), k: key, n: r.total, l: r.lost ? 1 : 0 });
    }
    t.lastId = rows[0].id; t.kind = kind; RST.t[key] = t;
    RST.log = RST.log.filter((e) => e.at > now() - 7 * 86400000).slice(-2000);
    saveRst();
  }
  // 7.12: hedef listeleri: vahalar ve oyuncu köyleri ayrı, oyuncu köyleri silinebilir
  // 7.17.1: inaktif arama sitesinden kopyalanan metin: içindeki koordinatlar ve oyuncu adları oyunun köy listesiyle eşlenir
  function pasteMatch(text, rows, mine, c, myDids) {
    const at = {}, byName = {}, t = clean(text), hit = {}; let ally = 0, far = 0;
    const me = rows.find((r) => myDids.has(r.did)) || { uid: -1 };
    for (const r of rows) { at[r.x + "|" + r.y] = r; (byName[clean(r.player).trim()] = byName[clean(r.player).trim()] || []).push(r); }
    const take = (r) => { if (!r || r.uid === me.uid || r.tribe === 5 || r.uid <= 1) return; const k = r.x + "|" + r.y; if (hit[k] !== undefined) return; if (!mine.some((v) => dist(r, v) <= INMAX)) { hit[k] = 0; far++; return; } if (c.inNoAlly && r.aid) { hit[k] = 0; ally++; return; } hit[k] = r; };
    for (const m of t.matchAll(/\(?\s*(-?\d{1,3})\s*[|\/]\s*(-?\d{1,3})\s*\)?/g)) take(at[+m[1] + "|" + +m[2]]);
    for (const cell of t.split(/[\n\r\t]+/)) { const n = cell.trim(); if (!n || /^[\d.,\s]+$/.test(n)) continue; const q = byName[n] || byName[n.replace(/^\d+\s+[\d.,\s]+?\s+/, "")]; if (q) q.forEach(take); }
    return { list: Object.values(hit).filter(Boolean), ally, far };
  }
  async function pasteAdd(text) {
    const rows = await mapRows(), mine = Object.values(DB.villages).filter((v) => v.x != null), R = pasteMatch(text, rows, mine, cfg(), new Set(Object.keys(DB.villages).map(Number))); let add = 0;
    for (const r of R.list) { const k = r.x + "|" + r.y; if (!OAS.list[k]) add++; OAS.list[k] = Object.assign(OAS.list[k] || { animals: {} }, { x: r.x, y: r.y, free: true, kind: "inact", name: r.vname, player: r.player, pop: r.pop, probe: 0, site: now() }); }
    saveOas(); vsetAll((o) => { o.raidNext = 0; });
    log("ok", "📋 Yapıştırılan listeden " + R.list.length + " inaktif köy alındı (" + add + " yeni)" + (R.ally ? " · " + R.ally + " tanesi birlik üyesi, alınmadı" : "") + (R.far ? " · " + R.far + " tanesi " + cfg().inR + " kareden uzak" : ""));
    return Object.assign(R, { add });
  }
  const hasBeast = (o) => !!o.animals && Object.values(o.animals).some((n) => n > 0);
  const foundCount = () => { let oas = 0, ina = 0; for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind === "inact") { if (!o.no) ina++; } else if (o.free !== false && !hasBeast(o)) oas++; } return { oas, ina }; };
  function viewMan(b) {
    const m = man(), on = m.on || {}, lt = ui.lt || "oas", vs = Object.keys(DB.villages).filter((d) => DB.villages[d].raidOn && DB.villages[d].x != null), c = cfg();
    const set = (fn) => { mutate((d) => { const M = d.run.man; if (!M) return; M.on = M.on || {}; M.t = now(); fn(M.on); }); render(); };
    const chip = (t, x, fn) => tap(el("div", "display:inline-block;padding:9px 12px;margin:0 6px 6px 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (x ? "#0369a1" : "#334155"), t), fn);
    const A = { oas: [], inact: [] };
    for (const k in OAS.list) {
      const o = OAS.list[k], ina = o.kind === "inact"; if (o.gold || o.free === false || (ina ? o.no || !c.inOn || ((OAS.guard || {})[k] || 0) > now() : hasBeast(o) || !c.orOn)) continue;
      let bd = null, dd = 1e9; for (const d of vs) { const q = dist(o, DB.villages[d]); if (q < dd) { dd = q; bd = d; } }
      if (bd == null || dd > (ina ? inRad() : Math.min(orR(), oReach()))) continue; A[ina ? "inact" : "oas"].push(Object.assign({ k, d: Math.round(dd * 10) / 10, did: bd }, o));
    }
    for (const q of ["oas", "inact"]) A[q].sort((x, y) => x.d - y.d);
    const L = A[lt] || [], no = A.oas.filter((o) => on[o.k]).length, np = A.inact.filter((o) => on[o.k]).length;
    b.appendChild(el("div", "font-weight:800;font-size:16px;margin:0 4px 4px", "✋ Kime gidilsin?"));
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Sen seçene kadar Betty asker yollamıyor (en çok 6 dakika). Bu seçim sadece bu gönderim için. Evdeki asker: " + vs.map((d) => (DB.villages[d].name || d) + " " + idleOf(d)).join(", ")));
    const send = () => btn(no + np ? "🚀 ŞİMDİ GÖNDER: " + no + " vaha + " + np + " oyuncu" : "Önce hedef seç", no + np ? "linear-gradient(#22c55e,#15803d)" : "#334155", () => manGo(), "margin-bottom:8px");
    b.appendChild(send());
    const c1 = el("div"); for (const [k, t] of [["oas", "🌳 Vahalar (" + no + "/" + A.oas.length + ")"], ["inact", "🕵️ Oyuncu köyleri (" + np + "/" + A.inact.length + ")"]]) c1.appendChild(chip(t, lt === k, () => { ui.lt = k; render(); })); b.appendChild(c1);
    const c2 = el("div"), near = (n) => () => set((M) => { L.forEach((o, i) => { if (i < n) M[o.k] = 1; else delete M[o.k]; }); });
    for (const [t, n] of [["Hepsi", 1e9], ["Hiçbiri", 0], ["İlk 20", 20], ["İlk 30", 30], ["İlk 40", 40], ["İlk 50", 50]]) c2.appendChild(chip(t, false, near(n))); b.appendChild(c2);
    if (!L.length) b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px", lt === "inact" && !c.inOn ? "Oyuncu yağması kapalı. Ana ekranda \"İkisine de\" seç." : "Burada gidilebilecek hedef yok."));
    for (const o of L.slice(0, 400)) {
      const x = !!on[o.k], r = el("div", "display:flex;gap:8px;align-items:center;padding:10px;margin-bottom:5px;border-radius:10px;font-size:12px;background:" + (x ? "#14532d" : "#111c33") + ";border:1px solid " + (x ? "#22c55e" : "#1e3a5f"));
      r.appendChild(el("div", "flex:none;font-size:18px", x ? "☑" : "☐")); const tx = el("div", "flex:1;min-width:0"), la = Math.max(0, ...Object.values(o.last || {}));
      tx.appendChild(el("div", "font-weight:700", (lt === "oas" ? "Vaha" : o.name || "köy") + " (" + o.k + ") · " + o.d + " kare"));
      tx.appendChild(el("div", "color:#94a3b8", [lt === "inact" ? [o.player, o.pop ? o.pop + " nüfus" : ""].filter(Boolean).join(" · ") : "", lt === "inact" && defOf(o.k) ? "surlu: " + needText(o.k) + " ister" : "en az " + sendN(o, o.did) + " asker", la ? "son sefer " + clock(la) : "henüz gidilmedi", o.loot != null ? "son " + fmtN(o.loot) + " kaynak" : "", o.rt != null && (o.rn || 0) >= 1 ? "saatte ~" + fmtN(o.rt) + ", " + Math.round(inGap(o, idleOf(o.did), cfg().gfEvery)) + " dk'da bir" : "", (o.pause || 0) > now() ? "⚠ kayıptan sonra dinleniyor" : ""].filter(Boolean).join(" · ")));
      r.appendChild(tx); b.appendChild(tap(r, () => set((M) => { if (x) delete M[o.k]; else M[o.k] = 1; })));
    }
    if (L.length > 8) b.appendChild(send());
    b.appendChild(btn("Vazgeç, Betty kendisi göndersin", "#334155", () => { manEnd(); ui.view = "home"; render(); }));
  }
  function viewLists(b) {
    if (man() && man().st === "pick") return viewMan(b);
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Geri"), () => { ui.view = ui.back || "home"; render(); }));
    const chip = (t, on, fn) => tap(el("div", "display:inline-block;padding:8px 12px;margin:0 6px 6px 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (on ? "#0369a1" : "#334155"), t), fn);
    const lt = ui.lt || "oas", F = foundCount(), skip = DB.run.skip || {};
    const setSkip = (ks, off) => mutate((d) => { d.run.skip = d.run.skip || {}; for (const k of ks) { if (off) d.run.skip[k] = 1; else delete d.run.skip[k]; } });
    if (!DB.villages[ui.ld]) ui.ld = DB.villages[DB.activeDid] ? DB.activeDid : Object.keys(DB.villages)[0];
    const V = DB.villages[ui.ld] || {};
    const c1 = el("div"); for (const [k, t] of [["oas", "🌳 Boş vahalar (" + F.oas + ")"], ["inact", "🕵️ İnaktifler (" + F.ina + ")"]]) c1.appendChild(chip(t, lt === k, () => { ui.lt = k; render(); })); b.appendChild(c1);
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 4px", "Uzaklık hangi köye göre? (Liste de bu köye yapılır)"));
    const c2 = el("div"); for (const d of Object.keys(DB.villages).filter((d) => DB.villages[d].x != null)) c2.appendChild(chip(DB.villages[d].name || d, ui.ld === d, () => { ui.ld = d; render(); })); b.appendChild(c2);
    const all = Object.keys(OAS.list).map((k) => Object.assign({ k }, OAS.list[k])), oas = all.filter((o) => o.kind !== "inact");
    let L = lt === "oas" ? oas.filter((o) => o.free !== false && !hasBeast(o)) : all.filter((o) => o.kind === "inact" && !o.no);
    L = L.map((o) => Object.assign(o, { d: V.x != null ? Math.round(dist(o, V) * 10) / 10 : 0 })).sort((x, y) => x.d - y.d);
    const allN = L.length; if (V.x != null) L = L.filter((o) => (o.gold ? o.d <= 45 : o.manual || o.d <= (o.kind === "inact" ? inRad() : Math.min(orR(), oReach())))); // sadece bu köyden gidilebilenler
    if (allN > L.length) b.appendChild(el("div", "font-size:12px;color:#fcd34d;margin:4px 4px 4px", "Burada sadece " + (V.name || "bu köy") + " köyünden gidilecekler var. Uzak olan " + (allN - L.length) + " hedef öbür köyün listesinde ya da yolu fazla uzun."));
    if (lt === "oas") b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 4px 8px", "Bilinen " + oas.length + " vaha: " + F.oas + " boş, " + oas.filter(hasBeast).length + " hayvanlı (atlanır), " + oas.filter((o) => o.free === false).length + " başkasının (atlanır)."));
    else b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 4px 8px", cfg().inOn ? "Betty bunlara az askerle gider. Kayıp verirse o köyü bekletir. \"deneme\": inaktif olabilir, yarın büyürse listeden çıkar." : "Oyuncu köylerine yağma KAPALI (Ayarlar → Yağma)."));
    if (lt === "inact") {
      if (!ui.paste) b.appendChild(btn("📋 Siteden kopyaladığım listeyi ekle", "#0369a1", () => { ui.paste = 1; render(); }, "margin-bottom:8px"));
      else {
        const ta = el("textarea", "width:100%;box-sizing:border-box;height:130px;border-radius:12px;padding:10px;font-size:14px;background:#0f172a;color:#e2e8f0;border:1px solid #38bdf8;margin-bottom:8px"); ta.placeholder = "Buraya yapıştır: sitede sonuç sayfasının tamamını seçip kopyala"; b.appendChild(ta);
        const bt = btn("✔ Köyleri bul ve ekle", "#15803d", async () => { if (!ta.value.trim()) { alert("Kutu boş. Önce kopyaladığını yapıştır."); return; } const v = ta.value; bt.textContent = "Eşleniyor…"; try { const R = await pasteAdd(v); alert(R.list.length ? R.list.length + " köy bulundu, " + R.add + " tanesi yeni eklendi." + (R.ally ? "\n" + R.ally + " tanesi birlik üyesi, alınmadı." : "") + (R.far ? "\n" + R.far + " tanesi çok uzak, alınmadı." : "") : "Hiç köy eşleşmedi. Yanlış yer kopyalanmış olabilir."); if (R.list.length) ui.paste = 0; } catch (e) { alert("Olmadı: " + e.message); } render(); }, "margin-bottom:6px");
        b.appendChild(bt); b.appendChild(btn("Vazgeç", "#334155", () => { ui.paste = 0; render(); }, "margin-bottom:8px"));
      }
    }
    const nSel = L.filter((o) => !skip[o.k]).length;
    b.appendChild(el("div", "font-size:13px;font-weight:700;color:#86efac;margin:0 4px 8px", "☑ işaretli: Betty gider · ☐ işaretsiz: gitmez. Dokunduğun an kaydedilir."));
    const c3 = el("div"); c3.appendChild(chip("Hepsine git", false, () => { setSkip(L.map((o) => o.k), false); render(); })); c3.appendChild(chip("Hiçbirine gitme", false, () => { if (!confirm(L.length + " hedefin hepsi kapatılsın mı? Betty bunların hiçbirine gitmez.")) return; setSkip(L.map((o) => o.k), true); render(); })); b.appendChild(c3);
    b.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin:2px 4px 8px", L.length + " hedef · gidilecek " + nSel + " · elenen " + (L.length - nSel) + (L.length > 400 ? " · ilk 400 gösteriliyor" : "")));
    if (!L.length) b.appendChild(el("div", "font-size:12px;color:#64748b;margin:0 4px", "Liste boş. Ana sayfadan \"Şimdi ara\"ya bas."));
    for (const o of L.slice(0, 400)) {
      const on = !skip[o.k], r = el("div", "display:flex;gap:8px;align-items:center;padding:8px 10px;margin-bottom:5px;border-radius:10px;font-size:12px;background:" + (on ? "#0c4a6e" : "#111c33") + ";border:1px solid " + (on ? "#38bdf8" : "#1e3a5f"));
      r.appendChild(el("div", "flex:none;font-size:16px", on ? "☑" : "☐"));
      const tx = el("div", "flex:1;min-width:0"), lastAt = Math.max(0, ...Object.values(o.last || {}));
      tx.appendChild(el("div", "font-weight:700", (lt === "oas" ? "Vaha" : o.name || "köy") + " (" + o.k + ") · " + o.d + " kare"));
      tx.appendChild(el("div", "color:#94a3b8", [o.player, o.pop ? o.pop + " nüfus" : "", o.gold ? "gold listende" : o.site ? "siteden" : o.probe ? "deneme" : "", lastAt ? "son sefer " + clock(lastAt) : "henüz gidilmedi", (o.pause || 0) > now() ? "bekletiliyor: " + clock(o.pause) : ""].filter(Boolean).join(" · ")));
      r.appendChild(tx); b.appendChild(tap(r, () => { setSkip([o.k], on); render(); }));
    }
    if (nSel) {
      b.appendChild(btn("📜 Elle liste yap, Betty'siz (" + nSel + ")", "#334155", async () => {
        const T = L.filter((o) => !skip[o.k]).map((o) => ({ x: o.x, y: o.y })); if (!T.length) return;
        const name = prompt("Liste adı", (lt === "oas" ? "Vahalar " : "Inaktif ") + (V.name || "")); if (!name) return;
        const u = prompt("Hangi birlik? (numara yaz)\n" + [1, 2, 3, 4, 5, 6].map((q) => q + " = " + uName(q)).join("\n"), String(raidUnit(Object.assign({ did: ui.ld }, V)) || 1)); if (!u || !/^[1-6]$/.test(u)) return;
        const n = prompt("Her hedefe kaç " + uName(+u) + "?", String(cfg().orEmpty)); if (!n || !/^\d+$/.test(n) || +n < 1) return;
        if (!confirm(V.name + " köyünde \"" + name + "\" listesi yapılacak: " + T.length + " hedef, her birine " + n + " " + uName(+u) + ". Devam?")) return;
        try { const r = await makeFarmList(ui.ld, name, +u, +n, T); log("ok", "📜 Yağma listesi \"" + name + "\": " + r.added + " hedef eklendi" + (r.failed ? ", " + r.failed + " hedefi oyun kabul etmedi (" + r.err + ")" : "")); alert(r.added + " hedef eklendi" + (r.failed ? ", " + r.failed + " eklenemedi" : "")); }
        catch (e) { log("err", "📜 Liste yapılamadı: " + e.message); alert("Liste yapılamadı: " + e.message + "\n(Gold Club açık mı?)"); }
        render();
      }, "margin-bottom:8px"));
    }
  }
  function viewBook(b) {
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Geri"), () => { ui.view = ui.back || "home"; render(); }));
    const R = bookLearn(), { out, all, per } = R, line = (c, t, css) => c.appendChild(el("div", "font-size:13px;margin:4px 0;" + (css || ""), t));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "📓 Betty'nin defteri"));
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Başlangıç: " + dkey(BOOK.since) + " · " + fmtN(all.n || 0) + " rapor · " + Object.keys(BOOK.t).length + " hedef · okunmayı bekleyen " + bookWait().length));
    b.appendChild(sec("🧠 BETTY'NİN ÇIKARDIKLARI")); const c0 = el("div", C.card); if (!out.length) line(c0, "Henüz yeterli kayıt yok. Birkaç gün yağma yapsın, burası dolacak.", "color:#94a3b8"); for (const t of out) line(c0, "• " + t); b.appendChild(c0);
    b.appendChild(sec("📅 GÜN GÜN")); const c1 = el("div", C.card), ds = Object.keys(BOOK.d).sort().reverse().slice(0, 7); if (!ds.length) line(c1, "Kayıt yok.", "color:#94a3b8");
    for (const k of ds) { const D = BOOK.d[k]; line(c1, k.slice(8) + "." + k.slice(5, 7) + ": " + fmtN(D.l) + " kaynak · " + D.n + " sefer · asker başına " + Math.round(per(D)) + (D.x ? " · ⚠ " + D.x + " kayıplı (ölen askerin bedeli " + fmtN(D.c || 0) + ")" : "") + (D.ic ? " · evde yatan ⌀ " + Math.round(D.is / D.ic) : "")); } b.appendChild(c1);
    const T = Object.keys(BOOK.t).map((k) => Object.assign({ k }, BOOK.t[k])).filter((t) => t.n >= 2).sort((a, c) => per(c) - per(a)), show = (h, A) => { if (!A.length) return; b.appendChild(sec(h)); const c = el("div", C.card); for (const t of A) line(c, (t.p ? "🕵️ " + (t.nm || "köy") : "🌳 vaha") + " (" + t.k + ") · asker başına " + Math.round(per(t)) + " · " + t.n + " sefer · " + t.d + " kare" + (t.x ? " · ⚠ " + t.x : "")); b.appendChild(c); };
    show("🏆 EN İYİ 10 HEDEF", T.slice(0, 10)); if (T.length > 20) show("👎 EN KÖTÜ 10 HEDEF", T.slice(-10).reverse());
    b.appendChild(btn("📋 Defteri kopyala (Claude'a atmak için)", "#0369a1", async () => {
      const tx = "BETTY DEFTERI " + HOST + " " + VER + "\nGUNLER " + JSON.stringify(BOOK.d) + "\nSAATLER " + JSON.stringify(BOOK.h) + "\nBIRLIK " + JSON.stringify(BOOK.u) + "\nYOLSURESI " + JSON.stringify(BOOK.tm || {}) + "\nSALDIRI " + BOOK.atk.length + "\nHEDEFLER\n" + T.slice(0, 60).concat(T.length > 90 ? T.slice(-30) : T.slice(60)).map((t) => [t.k, t.p ? "oyuncu" : "vaha", t.pop, t.d, t.n, t.l, t.s, t.x].join(",")).join("\n");
      try { await navigator.clipboard.writeText(tx); alert("Kopyalandı. Sohbete yapıştır."); } catch (e) { const ta = el("textarea", "width:100%;box-sizing:border-box;height:160px;font-size:12px;margin-top:8px"); ta.value = tx; b.appendChild(ta); ta.focus(); ta.select(); alert("Alttaki kutuya uzun basıp hepsini kopyala."); }
    }, "margin-top:8px"));
  }
  function viewStats(b) {
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Durum"), () => { ui.view = "home"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 8px", "📊 Yağma raporu"));
    b.appendChild(btn("📓 Betty'nin defteri: neler öğrendi?", "#7c3aed", () => { ui.back = "stats"; ui.view = "book"; render(); }, "margin-bottom:10px"));
    b.appendChild(btn("📋 Hedef listeleri: vahalar ve oyuncu köyleri", "#0369a1", () => { ui.back = "stats"; ui.view = "lists"; render(); }, "margin-bottom:10px"));
    const sum = (ms) => { const L = RST.log.filter((e) => !ms || e.at > now() - ms); const n = L.reduce((a, e) => a + e.n, 0); return { n, k: L.length, l: L.reduce((a, e) => a + e.l, 0), avg: L.length ? Math.round(n / L.length) : 0 }; };
    const card = el("div", C.card);
    for (const [lbl, ms] of [["Son 1 saat", 3600000], ["Son 24 saat", 86400000], ["Son 7 gün", 7 * 86400000]]) { const s = sum(ms); card.appendChild(el("div", "font-size:13px;margin:3px 0", lbl + ": " + fmtN(s.n) + " kaynak · " + s.k + " sefer · ⌀ " + fmtN(s.avg) + (s.l ? " · ⚠ " + s.l + " kayıplı" : ""))); }
    { const all = Object.values(RST.t); const n = all.reduce((a, t) => a + t.total, 0), k = all.reduce((a, t) => a + t.raids, 0); card.appendChild(el("div", "font-size:13px;margin:3px 0;color:#94a3b8", "Toplam: " + fmtN(n) + " kaynak · " + k + " sefer · " + all.length + " hedef")); }
    if (DB.run.huntSum) card.appendChild(el("div", "font-size:13px;margin:3px 0;color:#fde68a", "🗡️ Avlardan heybeye ~" + fmtN(DB.run.huntSum) + " kaynak"));
    b.appendChild(card);
    { // 7.43: saatlik kazanca göre köyler ve Betty'nin seçtiği aralık
      const vs = Object.keys(DB.villages).filter((d) => DB.villages[d].x != null && DB.villages[d].raidOn), A = Object.keys(OAS.list).map((k) => Object.assign({ k }, OAS.list[k])).filter((o) => o.kind === "inact" && o.rt != null && (o.rn || 0) >= 1).sort((x, y) => y.rt - x.rt);
      if (cfg().inOn) {
        b.appendChild(sec("🏆 SAATTE EN ÇOK VEREN KÖYLER")); const c = el("div", C.card);
        c.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:2px 0 6px", inRad() + " kareye kadar aranıyor · " + A.length + " köyün kazancı öğrenildi" + (A.length ? "" : ". Bir köye iki kez gidilince burası dolar")));
        for (const o of A.slice(0, 15)) { const nd = vs.slice().sort((x, y) => dist(o, DB.villages[x]) - dist(o, DB.villages[y]))[0]; c.appendChild(el("div", "font-size:13px;margin:4px 0", (o.name || "köy") + " (" + o.k + ") · saatte ~" + fmtN(o.rt) + " · " + Math.round(inGap(o, nd ? idleOf(nd) : 0, cfg().gfEvery)) + " dk'da bir" + (nd ? " · " + Math.round(dist(o, DB.villages[nd])) + " kare" : ""))); }
        b.appendChild(c);
      }
    }
    b.appendChild(sec("HEDEFLER (en çok getirenden)"));
    const T = Object.keys(RST.t).map((k) => Object.assign({ k }, RST.t[k])).sort((a, c) => c.total - a.total);
    if (!T.length) b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px", "Henüz rapor okunmadı. Betty bir hedefe ikinci kez giderken önceki seferin raporunu okur."));
    for (const t of T.slice(0, 60)) {
      const r = el("div", "padding:8px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f;font-size:12px");
      r.appendChild(el("div", "font-weight:700;font-size:13px", "(" + t.k + ") " + (t.kind === "inact" ? "🕵️ inaktif" : "🌳 vaha") + " · " + fmtN(t.total) + " kaynak"));
      r.appendChild(el("div", "color:#94a3b8", t.raids + " sefer · ⌀ " + fmtN(Math.round(t.total / Math.max(1, t.raids))) + " · dolu dönen %" + Math.round(100 * t.full / Math.max(1, t.raids)) + (t.lost ? " · ⚠ " + t.lost + " kayıplı" : "") + (t.last ? " · son " + fmtN(t.last.total) + (t.last.cap ? "/" + fmtN(t.last.cap) : "") + " (" + clock(t.last.at) + ")" : "")));
      b.appendChild(r);
    }
    if (T.length) b.appendChild(btn("Raporu sıfırla", "#7f1d1d", () => { if (confirm("Yağma raporu silinsin mi?")) { RST = { t: {}, log: [] }; saveRst(); render(); } }, "margin-top:8px"));
  }

  // --- Harita listesi: map.sql'den köyler, seçilenlerden Gold Club listesi ya da Betty listesi
  let MAPC = null;
  async function mapRows() {
    if (MAPC && now() - MAPC.at < 30 * MIN) return MAPC.rows;
    const r = await fetch("/map.sql", { credentials: "same-origin" }); if (!r.ok) throw new Error("map.sql HTTP " + r.status);
    const rows = parseMapSql(await r.text()); if (!rows.length) throw new Error("map.sql okunamadı");
    MAPC = { at: now(), rows }; return rows;
  }
  function gameVersion() { for (const s of document.scripts || []) { const m = (s.textContent || "").match(/Travian\.Game\.version\s*=\s*['"]([^'"]+)['"]/); if (m) return m[1]; } return null; }
  async function gameApi(path, body) {
    const h = { "Content-Type": "application/json; charset=UTF-8", Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
    const gv = gameVersion(); if (gv) h["X-Version"] = gv;
    const r = await fetch(path, { method: "POST", credentials: "same-origin", headers: h, body: JSON.stringify(body) });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error("oyun " + r.status + (d && (d.message || d.error) ? ": " + String(d.message || d.error).slice(0, 150) : ""));
    return d;
  }
  async function makeFarmList(did, name, u, n, targets) {
    const units = {}; for (let i = 1; i <= 10; i++) units["t" + i] = i === u ? n : 0;
    const bad = []; let added = 0, failed = 0, err = "";
    for (let s = 0, part = 1; s < targets.length; s += 100, part++) {
      const ln = part === 1 ? name : name + " " + part;
      const c = await gameApi("/api/v1/farm-list", { villageId: +did, name: ln, defaultUnits: units, useShip: false, onlyLosses: false });
      const id = c && (c.id || (c.data && c.data.id) || (c.farmList && c.farmList.id));
      if (!(id > 0)) throw new Error("oyun yeni liste numarası vermedi");
      const chunk = targets.slice(s, s + 100);
      for (let i = 0; i < chunk.length; i += 20) {
        const slots = chunk.slice(i, i + 20).map((t) => ({ listId: id, x: t.x, y: t.y, units: t.units || units, active: true }));
        await sleep(rnd(200, 450));
        try { await gameApi("/api/v1/farm-list/slot", { slots }); added += slots.length; }
        catch (e) { for (const sl of slots) { await sleep(rnd(300, 600)); try { await gameApi("/api/v1/farm-list/slot", { slots: [sl] }); added++; } catch (e2) { failed++; bad.push(sl.x + "|" + sl.y); err = err || e2.message; } } }
      }
    }
    return { added, failed, err, bad };
  }
  function viewMap(b) {
    const M = ui.map = ui.map || { did: DB.activeDid, r: 20, sort: "pop", sel: {}, rows: null, only: false, min: 0, max: 0 };
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Durum"), () => { ui.view = "home"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "🗺️ Harita listesi"));
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Oyunun günlük köy listesini (map.sql) indirir. Seçtiklerinden Gold Club yağma listesi yaparsın ya da Betty'nin kendi yağma listesine eklersin."));
    const chip = (t, on, fn) => tap(el("div", "display:inline-block;padding:7px 11px;margin:0 6px 6px 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (on ? "#0369a1" : "#334155"), t), fn);
    const c1 = el("div"); for (const d of Object.keys(DB.villages).filter((d) => DB.villages[d].x != null)) c1.appendChild(chip(DB.villages[d].name || d, M.did === d, () => { M.did = d; render(); })); b.appendChild(c1);
    const c2 = el("div");
    c2.appendChild(chip("Yarıçap: " + M.r, false, () => { const a = prompt("Kaç kare?", M.r); if (a && /^\d+$/.test(a)) { M.r = Math.min(100, +a); render(); } }));
    c2.appendChild(chip("Nüfus: " + (M.min || 0) + "–" + (M.max || "∞"), false, () => { const a = prompt("Nüfus aralığı (ör. 0-300)", (M.min || 0) + "-" + (M.max || "")); const m = a && a.match(/(\d+)\D*(\d*)/); if (m) { M.min = +m[1]; M.max = +m[2] || 0; render(); } }));
    c2.appendChild(chip(M.only ? "Sadece büyümeyenler ✓" : "Sadece büyümeyenler", M.only, () => { M.only = !M.only; render(); }));
    b.appendChild(c2);
    const c3 = el("div"); for (const [k, t] of [["pop", "Büyük nüfus"], ["small", "Küçük nüfus"], ["dist", "En yakın"]]) c3.appendChild(chip(t, M.sort === k, () => { M.sort = k; render(); })); b.appendChild(c3);
    b.appendChild(btn(M.loading ? "İndiriliyor…" : M.rows ? "↻ Listeyi yenile" : "⬇ Listeyi indir", "#1d4ed8", async () => { if (M.loading) return; M.loading = true; render(); try { MAPC = null; M.rows = await mapRows(); } catch (e) { M.err = e.message; } M.loading = false; render(); }));
    if (M.err) b.appendChild(el("div", "font-size:12px;color:#fca5a5;margin:6px 4px", M.err));
    if (!M.rows) return;
    const V = DB.villages[M.did] || {}; if (V.x == null) return;
    const myDids = new Set(Object.keys(DB.villages).map(Number)); const me = M.rows.find((r) => myDids.has(r.did));
    const grow = (r) => { const h = INA.hist[r.x + "|" + r.y]; if (!h || h.p.length < 2) return null; return h.p[h.p.length - 1] - h.p[0]; };
    let L = M.rows.filter((r) => !myDids.has(r.did) && r.tribe !== 5 && r.uid > 1 && !(me && (r.uid === me.uid || (me.aid > 0 && r.aid === me.aid)))).map((r) => Object.assign({ d: Math.round(dist(r, V) * 10) / 10, g: grow(r) }, r)).filter((r) => r.d <= M.r && r.pop >= (M.min || 0) && (!M.max || r.pop <= M.max) && (!M.only || r.g === 0));
    L.sort((a, c) => (M.sort === "pop" ? c.pop - a.pop : M.sort === "small" ? a.pop - c.pop : a.d - c.d));
    const nSel = Object.keys(M.sel).filter((k) => M.sel[k]).length;
    b.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin:8px 4px", L.length + " köy · seçili " + nSel + (L.length > 150 ? " · ilk 150 gösteriliyor" : "")));
    const c4 = el("div");
    c4.appendChild(chip("Görünenleri seç", false, () => { for (const r of L.slice(0, 150)) M.sel[r.x + "|" + r.y] = r; render(); }));
    c4.appendChild(chip("Seçimi temizle", false, () => { M.sel = {}; render(); }));
    b.appendChild(c4);
    for (const r of L.slice(0, 150)) {
      const k = r.x + "|" + r.y, on = !!M.sel[k];
      const row1 = el("div", "display:flex;gap:8px;align-items:center;padding:7px 9px;margin-bottom:5px;border-radius:10px;font-size:12px;background:" + (on ? "#0c4a6e" : "#111c33") + ";border:1px solid " + (on ? "#38bdf8" : "#1e3a5f"));
      row1.appendChild(el("div", "flex:none;font-size:16px", on ? "☑" : "☐"));
      const tx = el("div", "flex:1;min-width:0");
      tx.appendChild(el("div", "font-weight:700", r.vname + " (" + k + ") · " + r.pop + " nüfus"));
      tx.appendChild(el("div", "color:#94a3b8", r.player + (r.ally ? " [" + r.ally + "]" : "") + " · " + r.d + " kare" + (r.g === 0 ? " · 💤 büyümüyor" : r.g != null ? " · +" + r.g : "")));
      row1.appendChild(tx);
      b.appendChild(tap(row1, () => { if (on) delete M.sel[k]; else M.sel[k] = r; render(); }));
    }
    if (!nSel) return;
    const T = Object.values(M.sel).filter(Boolean).map((r) => ({ x: r.x, y: r.y, n: r.vname, pl: r.player, pop: r.pop }));
    b.appendChild(btn("📜 Gold Club listesi oluştur (" + nSel + ")", "linear-gradient(#22c55e,#15803d)", async () => {
      const name = prompt("Liste adı", "Betty " + (V.name || "")); if (!name) return;
      const opts = [1, 2, 3, 4, 5, 6].map((u) => u + " = " + uName(u)).join("\n");
      const u = prompt("Hangi birlik? (numara yaz)\n" + opts, String(raidUnit(Object.assign({ did: M.did }, V)) || 1)); if (!u || !/^\d+$/.test(u) || +u < 1 || +u > 10) return;
      const n = prompt("Her hedefe kaç " + uName(+u) + "?", "5"); if (!n || !/^\d+$/.test(n) || +n < 1) return;
      if (!confirm(V.name + " köyünde \"" + name + "\" listesi oluşturulacak: " + T.length + " hedef, her birine " + n + " " + uName(+u) + ". Devam?")) return;
      try { const r = await makeFarmList(M.did, name, +u, +n, T); log("ok", "📜 Gold Club listesi \"" + name + "\": " + r.added + " hedef eklendi" + (r.failed ? ", " + r.failed + " hedefi oyun kabul etmedi (" + r.err + ")" : "")); alert(r.added + " hedef eklendi" + (r.failed ? ", " + r.failed + " eklenemedi" : "")); M.sel = {}; }
      catch (e) { log("err", "📜 Liste oluşturulamadı: " + e.message); alert("Liste oluşturulamadı: " + e.message + "\n(Gold Club açık mı?)"); }
      render();
    }, "margin-top:8px"));
    b.appendChild(btn("🏹 Betty'nin yağma listesine ekle (" + nSel + ")", "#0369a1", () => {
      for (const t of T) { const k = t.x + "|" + t.y; OAS.list[k] = Object.assign(OAS.list[k] || {}, { x: t.x, y: t.y, free: true, kind: "inact", manual: true, name: t.n, player: t.pl, pop: t.pop, animals: {} }); }
      saveOas(); log("ok", "🏹 " + T.length + " köy Betty'nin yağma listesine eklendi" + (cfg().inOn ? "" : " (Ayarlar → Yağma → İnaktif avcısı'nı aç)")); M.sel = {}; render();
    }, "margin-top:8px"));
  }

  // --- Ticaret rotaları: her N dakikada sabit miktar ya da hedefin deposunu % kaça kadar doldur
  function routePlan(v, did, R) {
    const T = DB.villages[R.to]; if (!T || !v.stock) return null;
    const s = v.stock, keep = Math.max(0, Math.min(95, R.keep || 0)) / 100, cap = [s.wh, s.wh, s.wh, s.gr];
    const avail = s.res.map((r, i) => Math.max(0, Math.floor(r - keep * cap[i])));
    let want;
    if (R.mode === "fill") {
      if (!T.stock) return null;
      const tc = [T.stock.wh, T.stock.wh, T.stock.wh, T.stock.gr];
      const inc = (T.incoming || []).filter((x) => x.at > now()).reduce((a, x) => a.map((n, i) => n + x.res[i]), [0, 0, 0, 0]);
      want = tc.map((c, i) => Math.max(0, Math.floor(c * (R.pct || 80) / 100 - T.stock.res[i] - inc[i])));
      if (R.res && R.res.some((x) => x > 0)) want = want.map((n, i) => (R.res[i] > 0 ? Math.min(n, R.res[i]) : n));
    } else want = (R.res || [0, 0, 0, 0]).slice();
    const out = want.map((n, i) => Math.floor(Math.min(n, avail[i]) / 100) * 100);
    return out.reduce((a, c) => a + c, 0) >= 100 ? out : null;
  }
  function routeDue() {
    if (!cfg().routeOn) return Infinity;
    let s = Infinity;
    for (const did in DB.villages) { const v = DB.villages[did]; if (lvOf(villageState(v), 17) < 1) continue; for (const R of v.routes || []) if (DB.villages[R.to]) s = Math.min(s, R.next || 0); }
    return s;
  }
  async function routeRun() {
    for (const did of Object.keys(DB.villages)) {
      const v = DB.villages[did]; if (lvOf(villageState(v), 17) < 1) continue;
      const i = (v.routes || []).findIndex((R) => DB.villages[R.to] && (R.next || 0) <= now()); if (i < 0) continue;
      const R = v.routes[i]; const plan = routePlan(v, did, R);
      if (!plan) { vset(did, (o) => { o.routes[i].next = now() + Math.max(10, R.every || 60) * MIN; o.routes[i].note = clock(now()) + ": gönderilecek bir şey yoktu"; }); return; }
      vset(did, (o) => { o.routes[i].next = now() + Math.max(10, R.every || 60) * MIN; });
      setJob({ type: "ship", did, to: R.to, step: "go", t: now(), c: 0, fixed: plan, route: i });
      return;
    }
  }
  addTask({ id: "route", name: "Ticaret rotaları", navigates: true, enabled: () => cfg().routeOn, due: routeDue, run: routeRun });
  function routeBox(b, did, v, box, chip) {
    const s = box("🐫 TİCARET ROTALARI");
    const others = (DB.order || Object.keys(DB.villages)).filter((d) => d !== did && DB.villages[d]);
    s.appendChild(el("div", "white-space:pre-line", (lvOf(villageState(v), 17) ? "" : "⚠ Bu köyde Pazar Yeri yok\n") + (cfg().routeOn ? "" : "⚠ Ayarlar → Genişleme → Ticaret rotaları kapalı\n") + "SABİT: her seferinde yazdığın miktar. DOLDUR: hedefin deposunu %'ye kadar tamamlar (miktarlar en fazla sınırı, 0 = sınırsız)."));
    (v.routes || []).forEach((R, i) => {
      const T = DB.villages[R.to] || {};
      s.appendChild(el("div", "margin-top:8px;padding:8px;border-radius:10px;background:#0b1424;white-space:pre-line", (i + 1) + ". → " + (T.name || "?") + " · " + (R.mode === "fill" ? "DOLDUR %" + (R.pct || 80) : "SABİT") + " · " + (R.res || [0, 0, 0, 0]).map(fmtN).join("/") + " · her " + (R.every || 60) + " dk · burada %" + (R.keep || 0) + " kalsın" + (R.next ? "\nSonraki: " + clock(R.next) : "") + (R.note ? "\n" + R.note : "")));
      const set = (f) => { vset(did, (o) => { f(o.routes[i]); }); render(); };
      for (const d of others) s.appendChild(chip(DB.villages[d].name || d, R.to === d ? "#0369a1" : "#334155", () => set((x) => { x.to = d; })));
      s.appendChild(chip(R.mode === "fill" ? "Mod: DOLDUR" : "Mod: SABİT", "#475569", () => set((x) => { x.mode = x.mode === "fill" ? "fixed" : "fill"; })));
      s.appendChild(chip("Miktar", "#475569", () => { const a = prompt("Odun/Kil/Demir/Tahıl (ör. 1000/1000/1000/0)", (R.res || [0, 0, 0, 0]).join("/")); const m = a && a.match(/(\d+)\D+(\d+)\D+(\d+)\D+(\d+)/); if (m) set((x) => { x.res = [+m[1], +m[2], +m[3], +m[4]]; }); }));
      if (R.mode === "fill") s.appendChild(chip("%" + (R.pct || 80), "#475569", () => { const a = prompt("Hedef depo % kaça kadar dolsun?", R.pct || 80); if (a && /^\d+$/.test(a)) set((x) => { x.pct = Math.min(100, +a); }); }));
      s.appendChild(chip("Her " + (R.every || 60) + " dk", "#475569", () => { const a = prompt("Kaç dakikada bir?", R.every || 60); if (a && /^\d+$/.test(a)) set((x) => { x.every = Math.max(10, +a); x.next = 0; }); }));
      s.appendChild(chip("Kalsın %" + (R.keep || 0), "#475569", () => { const a = prompt("Bu köyün deposunda % kaç kalsın?", R.keep || 0); if (a && /^\d+$/.test(a)) set((x) => { x.keep = Math.min(95, +a); }); }));
      s.appendChild(chip("Sil", "#7f1d1d", () => { vset(did, (o) => { o.routes.splice(i, 1); }); render(); }));
    });
    if (others.length) s.appendChild(chip("+ Rota ekle", "#16a34a", () => { vset(did, (o) => { o.routes = o.routes || []; o.routes.push({ to: others[0], mode: "fixed", res: [1000, 1000, 1000, 0], pct: 80, every: 60, keep: 20, next: 0 }); }); render(); }));
  }

  // --- Saldırı planları ekranı
  const ATK_CATA = () => [["", "Oyunun seçimi"], ["99", "Rastgele"]].concat(Object.keys(BD).map(Number).filter((g) => g <= 45).map((g) => [String(g), bname(g)]));
  // 7.40: tek tuşla saniye denemesi: en yakın boş vahaya 2 asker, tam yuvarlak bir saniyede varsın
  function secTest() {
    if (truce()) return alert("Ateşkes var, asker çıkamaz. Bitince dene.");
    if (!cfg().running) return alert("Önce Betty'yi başlat.");
    if (atkPlans().some((p) => p.status === "new" || p.status === "wait")) return alert("Zaten bekleyen bir plan var.");
    if (!ckOk() && DB.run.gameOffAt == null) { ckSharp(now() + 9000).then(() => { if (ckOk()) secTest(); else alert("Oyun saati okunamadı, birazdan tekrar dene."); }); return; }
    let B = null;
    for (const d of Object.keys(DB.villages)) {
      const v = DB.villages[d]; if (!v.raidOn || v.x == null) continue; const u = [4, 6, 5, 2, 1].find((x) => raidOk(x) && ((v.troops || {})[tribe() + ":" + x] || 0) >= 2) || 4, idle = idleOf(d);
      for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind === "inact" || o.gold || o.free === false || hasBeast(o) || (o.pause || 0) > now()) continue; const m = dist(o, v), pt = m + (idle >= 2 ? 0 : 6); if (m >= 2 && (!B || pt < B.pt)) B = { d, u, o, m, pt }; }
    }
    if (!B) return alert("Yakında boş vaha bulunamadı.");
    const tr = travelMin(B.u, B.m) * MIN, tg = Math.ceil((now() + gOff() + tr + 270000) / 10000) * 10000, V = DB.villages[B.d];
    mutate((d) => { d.run.atk = (d.run.atk || []).concat([{ id: "s" + now(), test: 1, did: B.d, x: B.o.x, y: B.o.y, mode: "land", tg, time: gclock(tg - gOff()), tgOff: gOff(), travel: tr, waves: [{ tr: { [B.u]: 2 }, hero: false, c1: "", c2: "", ev: 4 }], status: "new", created: now(), note: "Saniye denemesi" }]); });
    log("info", "🎯 Saniye denemesi: " + V.name + " → (" + B.o.x + "|" + B.o.y + ") boş vaha · 2 " + uName(B.u) + " · oyun saatiyle tam " + gclock(tg - gOff()) + " olunca varacak, sonucu buraya yazacağım"); render();
  }
  function viewAtk(b) {
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Durum"), () => { ui.view = "home"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "⚔️ Saldırı planları"));
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Bütün dalgalar aynı saniyede, sırayla çıkar. Betty onayı kendisi yapar. Saatler OYUN saatidir" + (DB.run.gameOffAt ? " (şu an oyun saati " + gclock(now()) + ")" : " (oyun saati ilk hazırlıkta ölçülür)") + (window.BettyApp ? "." : ". Ekran açık ve oyun sekmesi önde kalmalı.")));
    if (!cfg().running) b.appendChild(el("div", "font-size:12px;font-weight:700;color:#fecaca;background:#7f1d1d;border-radius:10px;padding:8px 10px;margin-bottom:8px", "Betty DURUYOR: planlar ancak Betty çalışırken gönderilir."));
    b.appendChild(btn("+ Yeni saldırı planı", "linear-gradient(#ef4444,#b91c1c)", () => { ui.atkDraft = { did: DB.activeDid, x: null, y: null, mode: "land", time: "", waves: [{ tr: {}, hero: false, c1: "", c2: "", ev: 3 }] }; ui.view = "atkedit"; render(); }));
    b.appendChild(btn("🎯 Saniye denemesi (boş vahaya 2 asker)", "#0369a1", () => { secTest(); }, "margin-top:8px"));
    const P = atkPlans().slice().reverse();
    if (!P.length) b.appendChild(el("div", "font-size:12px;color:#64748b;margin:8px 4px", "Plan yok."));
    for (const p of P) {
      const fa = fireAtOf(p);
      const r = el("div", C.card + ";margin-top:8px");
      r.appendChild(el("div", "font-weight:800;font-size:13px", "→ (" + p.x + "|" + p.y + ") · " + p.waves.length + " dalga · " + ((DB.villages[p.did] || {}).name || p.did)));
      r.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin-top:4px", { new: "⏳ Hazırlanacak", wait: "⏳ Bekliyor", sent: "✅ Gönderildi", failed: "❌ Olmadı", missed: "❌ Kaçtı" }[p.status] + " · " + (p.mode === "now" ? "hemen" : p.mode === "send" ? "gönderim " + gclock(p.tg - gOff()) : "varış " + gclock(p.tg - gOff())) + (fa != null && p.mode === "land" && p.status !== "sent" ? " · gönderim " + gclock(fa) : "")));
      p.waves.forEach((w, i) => r.appendChild(el("div", "font-size:12px;color:#94a3b8", (i + 1) + ". " + (w.ev === 4 ? "yağma: " : "") + waveText(w) + (w.c1 ? " · 🎯 " + (ATK_CATA().find((x) => x[0] === w.c1) || ["", w.c1])[1] : "") + (w.c2 ? " + " + (ATK_CATA().find((x) => x[0] === w.c2) || ["", w.c2])[1] : ""))));
      if (p.note) r.appendChild(el("div", "font-size:12px;color:#fde68a;margin-top:4px", p.note));
      const ch = el("div", "margin-top:6px");
      if (p.status === "new" || p.status === "wait") ch.appendChild(tap(el("div", "display:inline-block;padding:6px 10px;border-radius:8px;background:#7f1d1d;font-weight:700;font-size:12px", "İptal et"), () => { if (confirm("Plan iptal edilsin mi?")) { if (ATKP && ATKP.id === p.id) ATKP = null; atkSet(p.id, (x) => { x.status = "failed"; x.note = "Sen iptal ettin"; }); render(); } }));
      else ch.appendChild(tap(el("div", "display:inline-block;padding:6px 10px;border-radius:8px;background:#334155;font-weight:700;font-size:12px", "Sil"), () => { mutate((d) => { d.run.atk = (d.run.atk || []).filter((x) => x.id !== p.id); }); render(); }));
      ch.appendChild(tap(el("div", "display:inline-block;margin-left:6px;padding:6px 10px;border-radius:8px;background:#334155;font-weight:700;font-size:12px", "Kopyala"), () => { ui.atkDraft = JSON.parse(JSON.stringify({ did: p.did, x: p.x, y: p.y, mode: p.mode, time: "", waves: p.waves })); ui.view = "atkedit"; render(); }));
      r.appendChild(ch);
      b.appendChild(r);
    }
  }
  function viewAtkEdit(b) {
    const D = ui.atkDraft; if (!D) { ui.view = "atk"; return viewAtk(b); }
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Planlar"), () => { ui.view = "atk"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 8px", "⚔️ Yeni plan"));
    const chip = (t, on, fn, bg) => tap(el("div", "display:inline-block;padding:7px 11px;margin:0 6px 6px 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (bg || (on ? "#0369a1" : "#334155")), t), fn);
    b.appendChild(sec("GÖNDEREN KÖY"));
    const c1 = el("div"); for (const d of Object.keys(DB.villages)) c1.appendChild(chip(DB.villages[d].name || d, D.did === d, () => { D.did = d; render(); })); b.appendChild(c1);
    b.appendChild(sec("HEDEF"));
    b.appendChild(chip(D.x != null ? "(" + D.x + "|" + D.y + ")" : "Koordinat yaz", D.x != null, () => { const a = prompt("Hedef koordinat (x|y)", D.x != null ? D.x + "|" + D.y : ""); const m = a && clean(a).match(/(-?\d+)\D+?(-?\d+)/); if (m) { D.x = +m[1]; D.y = +m[2]; render(); } }));
    b.appendChild(sec("ZAMAN (oyun saati)"));
    const c3 = el("div");
    for (const [k, t] of [["now", "Hemen gönder"], ["send", "Şu saatte gönder"], ["land", "Şu saatte varsın"]]) c3.appendChild(chip(t, D.mode === k, () => { D.mode = k; render(); }));
    b.appendChild(c3);
    if (D.mode !== "now") b.appendChild(chip(D.time ? "Saat: " + D.time : "Saati yaz", !!D.time, () => { const a = prompt("Oyun saati (SS:DD:ss), ör. 14:30:00", D.time || ""); if (a && gParse(a) != null) { D.time = a.trim(); render(); } else if (a) alert("Saat anlaşılmadı. Örnek: 14:30:00"); }));
    D.waves.forEach((w, i) => {
      b.appendChild(sec((i + 1) + ". DALGA" + (i === 0 ? " (ana saldırı)" : "")));
      const card = el("div", C.card);
      const grid = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px");
      for (let u = 1; u <= 10; u++) {
        const cell = el("label", "display:flex;align-items:center;gap:6px;font-size:12px");
        cell.appendChild(el("span", "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", uName(u)));
        const inp = el("input", "width:72px;padding:6px;border-radius:8px;border:1px solid #334155;background:#0b1424;color:#e2e8f0;font-size:13px");
        inp.type = "number"; inp.min = "0"; inp.value = (w.tr || {})[u] || ""; inp.oninput = () => { w.tr = w.tr || {}; w.tr[u] = Math.max(0, Math.floor(+inp.value || 0)); };
        cell.appendChild(inp); grid.appendChild(cell);
      }
      card.appendChild(grid);
      const c4 = el("div", "margin-top:8px");
      c4.appendChild(chip(w.hero ? "Kahraman ✓" : "Kahraman yok", w.hero, () => { w.hero = !w.hero; render(); }));
      c4.appendChild(chip(w.ev === 4 ? "Tür: yağma" : "Tür: saldırı", false, () => { w.ev = w.ev === 4 ? 3 : 4; render(); }));
      card.appendChild(c4);
      for (const k of ["c1", "c2"]) {
        const lb = el("div", "display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px");
        lb.appendChild(el("span", "flex:none", k === "c1" ? "🎯 Mancınık hedefi" : "🎯 2. hedef"));
        const se = el("select", "flex:1;min-width:0;padding:6px;border-radius:8px;background:#0b1424;color:#e2e8f0;border:1px solid #334155");
        for (const [v1, t1] of ATK_CATA()) { const o = document.createElement("option"); o.value = v1; o.textContent = t1; if (String(w[k] || "") === v1) o.selected = true; se.appendChild(o); }
        se.onchange = () => { w[k] = se.value; };
        lb.appendChild(se); card.appendChild(lb);
      }
      const c5 = el("div", "margin-top:8px");
      c5.appendChild(chip("Bu dalgayı kopyala", false, () => { D.waves.splice(i + 1, 0, JSON.parse(JSON.stringify(w))); render(); }));
      if (i > 0) c5.appendChild(chip("↑", false, () => { D.waves.splice(i - 1, 0, D.waves.splice(i, 1)[0]); render(); }));
      if (D.waves.length > 1) c5.appendChild(chip("Sil", false, () => { D.waves.splice(i, 1); render(); }, "#7f1d1d"));
      card.appendChild(c5);
      b.appendChild(card);
    });
    b.appendChild(btn("+ Boş dalga ekle", "#334155", () => { D.waves.push({ tr: {}, hero: false, c1: "", c2: "", ev: 3 }); render(); }, "margin-top:8px"));
    b.appendChild(btn("💾 PLANI KAYDET", "linear-gradient(#ef4444,#b91c1c)", () => {
      if (D.x == null) return alert("Hedef koordinatı yaz.");
      const tv = DB.villages[D.did] || {}; if (tv.x === D.x && tv.y === D.y) return alert("Hedef, gönderen köyün kendisi olamaz.");
      const W = D.waves.filter((w) => Object.keys(w.tr || {}).some((u) => +w.tr[u] > 0) || w.hero);
      if (!W.length) return alert("Dalgalarda asker yok.");
      if (W.length !== D.waves.length) return alert("Boş dalga var, sil ya da asker yaz.");
      let tg = null; if (D.mode !== "now") { tg = gParse(D.time); if (tg == null) return alert("Saati yaz."); }
      const t = D.mode === "now" ? "HEMEN" : (D.mode === "send" ? "gönderim " : "varış ") + D.time + " (oyun saati)";
      if (!confirm("⚔️ " + (tv.name || D.did) + " → (" + D.x + "|" + D.y + ")\n" + W.length + " dalga, " + t + "\n\n" + W.map((w, i) => (i + 1) + ". " + waveText(w)).join("\n") + "\n\nBetty bu saldırıyı kendisi onaylayıp gönderecek. Emin misin?")) return;
      const id = "a" + now();
      mutate((d) => { d.run.atk = (d.run.atk || []).filter((x) => x.status === "new" || x.status === "wait" || now() - (x.sentAt || x.created || 0) < 3 * 86400000).concat([{ id, did: D.did, x: D.x, y: D.y, mode: D.mode, tg, time: D.mode === "now" ? "" : D.time, tgOff: gOff(), waves: JSON.parse(JSON.stringify(W)), status: "new", created: now() }]); });
      log("info", "⚔️ Saldırı planı kaydedildi: (" + D.x + "|" + D.y + ") · " + W.length + " dalga · " + t);
      ui.atkDraft = null; ui.view = "atk"; render();
    }, "margin-top:10px"));
  }


  // ================================================================== 7.11.1: SALDIRI BEKÇİSİ, İNTERNET KONTROLÜ
  // Sayfa değişmese de (mola, tur arası, saatlik sınır) her ~1 dakikada köy listesini arka planda okur
  let watchBusy = false;
  let netOkAt = 0;
  async function netProbe() {
    if (navigator.onLine === false) return false;
    if (now() - netOkAt < 25000) return true; // az önce vardı: her sayfada yeniden yoklama
    for (let k = 0; k < 3; k++) { // tek bir takılma "internet yok" sayılmaz
      try { const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000); const r = await fetch("/dorf1.php", { method: "HEAD", credentials: "same-origin", cache: "no-store", signal: ctl.signal }); clearTimeout(t); if (r.status > 0) { netOkAt = now(); return true; } } catch (e) { /* tekrar */ }
      await sleep(900);
    }
    return false;
  }
  // 7.16.7: bekçi her baktığında dönen askeri de sayar; yağma turu böylece kendiliğinden başlar
  function troopNote(doc, at, did) {
    try { const v = readVillageList(doc).active || did; if (!v || !DB.villages[v] || (did && v !== did)) return; const T = readTroops(doc); if (T) vset(v, (o) => { o.troops = T.list; o.troopsAt = at; }); } catch (e) { /* sonraki bakışta */ }
  }
  async function atkWatch() {
    const c = cfg(); if (!c.running || !haveLockCached || watchBusy) return;
    if (!(c.atkOn || c.evOn || c.evRes || c.orOn || c.inOn || c.gfOn)) return;
    // 7.12: bekçi aralığı her seferinde rastgele 45–80 sn (makine gibi düzenli olmasın)
    const gap = Object.keys(DB.run.attacks || {}).length ? 30000 : (DB.run.watchGap || 60000);
    if (now() - (DB.run.watchAt || 0) < gap) return; // 7.11.23: sayfa sık değişse de bekçi çalışsın
    watchBusy = true;
    try {
      mutate((d) => { d.run.watchAt = now(); d.run.watchGap = Math.round(rnd(45, 80) * 1000); });
      const t0 = now(); const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
      let r;
      try { r = await fetch("/dorf1.php", { credentials: "same-origin", cache: "no-store", signal: ctl.signal }); r.t1 = now(); } catch (e) { netDown = netDown || now(); return; } finally { clearTimeout(tm); }
      if (!r.ok) return;
      const doc = new DOMParser().parseFromString(await r.text(), "text/html");
      if (!$("#sidebarBoxVillagelist, #sidebarBoxVillageList, .villageList", doc)) { if (!$("#l1, #stockBar", doc)) return; } // oturum düşmüş olabilir
      try { ckAdd(doc, t0, r.t1); } catch (e) { /* saat sonraki bakışta */ }
      attackCheck(doc, t0); troopNote(doc, t0);
      // Köy listesindeki saldırı işareti doğrulanana kadar diğer köylerin sayfasına da bak, sonra açık köye geri dön
      const E = EV(); const cur = readVillageList(doc).active || DB.activeDid;
      // 7.12.1: bir iş (yağma, eğitim, gönderme) yarıdayken köy değiştiren kontrol yapılmaz; köy listesi yine her seferinde okunur
      if (cur && !(E && !E.done) && !ATKP && !(DB.run.job && now() - (DB.run.job.t || 0) < 3 * MIN) && Object.keys(DB.villages).length > 1 && now() - (DB.run.cycleAt || 0) > 45000) {
        mutate((d) => { d.run.cycleAt = now(); });
        try {
          // 7.12: her köyü her seferinde açma. Köy listesinde işareti olan köyler + sırayla 1 yedek köy.
          // Yedek kontrol listede görünmeyen bir saldırı bulursa listeye güvenmeyi bırak, hepsini aç.
          let hinted = {}; try { const H = readAttacks(doc, t0); for (const d in H) if (!H[d].src) hinted[d] = 1; } catch (e) { hinted = {}; }
          const others = Object.keys(DB.villages).filter((d) => d !== cur && d !== "tek").sort();
          const all = !!DB.run.listBad || Object.keys(DB.run.attacks || {}).length > 0;
          const ri = (DB.run.rotIdx || 0) % Math.max(1, others.length);
          const pick = all ? others : others.filter((d, i) => hinted[d] || i === ri);
          mutate((d) => { d.run.rotIdx = ri + 1; });
          for (const did of pick) {
            await sleep(rnd(700, 1500));
            const had = !!(DB.run.attacks || {})[did];
            const t1 = now(); const r2 = await fetch("/dorf1.php?newdid=" + did, { credentials: "same-origin", cache: "no-store" });
            if (r2.ok) { const d2 = new DOMParser().parseFromString(await r2.text(), "text/html"); attackCheck(d2, t1, did); troopNote(d2, t1, did); }
            if (!all && !had && !hinted[did] && (load().run.attacks || {})[did]) { mutate((d) => { d.run.listBad = 1; }); log("warn", "🛡️ Köy listesinde işaret yoktu ama yedek kontrol saldırı buldu: bundan sonra her seferinde bütün köylere bakılıyor"); }
          }
        } finally { await sleep(rnd(500, 1000)); try { await fetch("/dorf1.php?newdid=" + cur, { credentials: "same-origin", cache: "no-store" }); } catch (e) { /* yok */ } }
      }
    } finally { watchBusy = false; }
  }
  // Taşma: tek kaynak dolup diğerleri azsa NPC (altın açıksa) ya da fazlayı başka köye gönder
  function overflowAct() {
    const c = cfg(); if (!c.ofOn || DB.run.job || !c.running || !haveLockCached || atkHold()) return;
    if (c.npcOn && c.npcHub && !(c.hubDid && DB.villages[c.hubDid]) && DB.run.hubAuto && !DB.run.npcHubWarn) { mutate((d) => { d.run.npcHubWarn = 1; }); log("warn", "🪙 NPC takası sadece merkez köyde yapılır ama merkez köy seçilmemiş: köyün Pazar bölümünden 'Bu köy başkent' düğmesini aç"); }
    for (const did in DB.villages) {
      const v = DB.villages[did]; const s = v.stock; if (!s || now() - (v.stockAt || 0) > 30 * MIN) continue;
      if ((v.ofActAt || 0) > now() || hmRush(v)) continue;
      const cap = [s.wh, s.wh, s.wh, s.gr], fr = s.res.map((r, i) => r / (cap[i] || 1));
      const hi = fr.indexOf(Math.max.apply(null, fr));
      const lo = Math.min.apply(null, fr);
      const tot = s.res.reduce((a, b) => a + b, 0);
      const isHub = did === c.hubDid, npcHere = c.npcOn && (!c.npcHub || isHub);
      // 7.12.2: merkezde asker basmayı tek bir kaynak engelliyorsa (ör. kil bitti, tahıl bol) taşmayı beklemeden dengele
      const hubStuck = npcHere && isHub && !queuesFull(v) && activeGoals(v).length > 0 && lo < 0.12 && tot >= Math.min((s.wh * 3 + s.gr) * 0.35, /^ts20\./.test(HOST) && cavFirst(v) && gday().npc < 16 ? 20000 : Infinity); // 7.48.6 (kullanıcı 26.12): 20'de atlı hedefi dolana kadar 20 bin kaynakta takas, günde en çok 6
      if (fr[hi] < c.ofFill / 100 && !hubStuck) continue;
      if (lo > 0.5) continue; // hepsi doluysa normal harcama yeter
      if (npcHere && gday().npc < c.npcMaxPerDay && npcPlaces(v).length && !((v.npcNext || 0) > now())) {
        const g = activeGoals(v).filter((x) => UNITS[x.u] && trainable(v, x)).sort(byQueue(v))[0] || activeGoals(v).find((x) => UNITS[x.u]); const uc = g ? uCost(g.u) : null;
        let cost = [0, 0, 0, 0];
        if (uc) { const k = Math.floor(tot * 0.9 / uc.reduce((a, b) => a + b, 0)); cost = uc.map((x, i) => Math.min(x * k, Math.floor(cap[i] * 0.95))); }
        vset(did, (o) => { o.ofActAt = now() + 30 * MIN; o.trainNext = now() + 2 * MIN; });
        setJob({ type: "npc", did, cost, step: "go", t: now(), n: 0, of: 1 });
        log("info", "📦 " + (v.name || did) + ": " + (hubStuck && fr[hi] < c.ofFill / 100 ? ["odun", "kil", "demir", "tahıl"][fr.indexOf(lo)] + " bitti, asker basılamıyor" : ["odun", "kil", "demir", "tahıl"][hi] + " dolu (%" + Math.round(fr[hi] * 100) + ")") + ", NPC ile dengelenip askere çevrilecek");
        return;
      }
      if (c.ofShip && lvOf(villageState(v), 17) >= 1) {
        const tos = Object.keys(DB.villages).filter((d) => d !== did && DB.villages[d].stock && DB.villages[d].x != null);
        const to = (c.hubDid && tos.indexOf(c.hubDid) >= 0 && c.hubDid) || tos.sort((a, b) => { const A = DB.villages[a].stock, B = DB.villages[b].stock; return (A.res[hi] / ([A.wh, A.wh, A.wh, A.gr][hi] || 1)) - (B.res[hi] / ([B.wh, B.wh, B.wh, B.gr][hi] || 1)); })[0];
        if (!to) { vset(did, (o) => { o.ofActAt = now() + 60 * MIN; }); continue; }
        const T = DB.villages[to].stock, tc = [T.wh, T.wh, T.wh, T.gr][hi];
        const amt = Math.floor(Math.min(s.res[hi] - cap[hi] * 0.6, tc * 0.9 - landStock(DB.villages[to], v)[hi]) / 100) * 100;
        if (amt < 500) { vset(did, (o) => { o.ofActAt = now() + 60 * MIN; }); continue; }
        const plan = [0, 0, 0, 0]; plan[hi] = amt;
        vset(did, (o) => { o.ofActAt = now() + 45 * MIN; });
        setJob({ type: "ship", did, to, step: "go", t: now(), c: 0, fixed: plan });
        log("info", "📦 " + (v.name || did) + ": " + ["odun", "kil", "demir", "tahıl"][hi] + " dolu, " + fmtN(amt) + " " + (DB.villages[to].name || to) + " köyüne gönderilecek");
        return;
      }
      vset(did, (o) => { o.ofActAt = now() + 60 * MIN; });
    }
  }
  // 7.30: sıra: saldırı → yağma (köyde asker bitene kadar) → köy köy: inşaat (iki sıra), asker, kaynak, araştırma → öbür işler
  const HERE = {
    build: (v) => planOf(v) !== "kapali" && bNext(v) <= now(),
    train: (v) => canTrain(v) && !tarlaTurn(v) && (v.trainNext || 0) <= now(),
    ship: (v, d) => cfg().shipOn && (v.shipNext || 0) <= now() && lvOf(villageState(v), 17) >= 1 && !!shipTarget(v, d) && !!shipPlan(v, d),
    res: (v) => (v.resNext || 0) <= now() && resPending(v).length > 0, smith: (v) => (v.smithNext || 0) <= now() && smithPending(v).length > 0,
  };
  const HKEY = ["build", "train", "ship", "res", "smith"];
  function tourOrder(list) {
    const has = (d) => HKEY.filter((k) => list.some((t) => t.id === k) && (() => { try { return HERE[k](DB.villages[d], d); } catch (e) { return false; } })());
    const ds = (DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)).filter((d) => DB.villages[d]), cur = DB.run.stay;
    let at = ds.indexOf(cur), pick = null, ks = [];
    for (let i = 0; i < ds.length; i++) { const d = ds[(Math.max(0, at) + i) % ds.length]; ks = has(d); if (ks.length) { pick = d; break; } }
    if (pick !== (cur || null)) mutate((d) => { d.run.stay = pick; });
    const late = (t) => { try { return now() - t.due() > 5 * MIN; } catch (e) { return false; } };
    const mineT = ks.map((k) => list.find((t) => t.id === k)), rest = list.filter((t) => !mineT.includes(t));
    return rest.filter((t) => HKEY.indexOf(t.id) < 0 && late(t)).slice(0, 1).concat(mineT, rest);
  }
  let SCAN1 = false, panelAt = 0;
  async function tick() {
    haveLockCached = haveLock();
    try { truceRead(); } catch (e) { /* yok */ }
    try { newsRead(); } catch (e) { /* yok */ }
    // Her durumda: açık sayfayı oku (gözlem)
    try { absorb(document, true); } catch (e) { lastSay = "Okuma hatası: " + e.message; }
    await heroPoll();
    try { const h = readHero(); if (h) { const o = DB.run.hero || {}; if (o.home !== h.home || o.health !== h.health || o.adv !== h.adv || o.dead !== h.dead || o.level !== h.level || o.lvUp !== h.lvUp || now() - (o.at || 0) > MIN) mutate((d) => { d.run.hero = h; }); } } catch (e) { /* yok */ }
    if (netDown || navigator.onLine === false) {
      if (await netProbe()) { log("ok", "🌐 İnternet geri geldi" + (netDown ? " (" + dur(now() - netDown) + " yoktu)" : "") + ", devam"); netDown = 0; }
      else {
      if (!netDown) { netDown = now(); log("warn", "🌐 İnternet yok. Betty sayfadan ayrılmadan bekliyor, gelince devam edecek"); }
      lastSay = "🌐 İnternet yok, bekliyorum (" + dur(now() - netDown) + ")"; renderBubble(); if (ui.open && ui.view === "home") render(); return; }
    }
    try { attackCheck(); } catch (e) { /* yok */ }
    try { await atkWatch(); } catch (e) { /* yok */ }
    if (netDown) return;
    try { const f = readRewardFlags(); const o = DB.run.rewFlags || {}; if (o.task !== f.task || o.daily !== f.daily) mutate((d) => { d.run.rewFlags = f; if (f.task || f.daily) d.run.rewNext = Math.min(d.run.rewNext || 0, now() + rnd(1, 3) * MIN); }); } catch (e) { /* yok */ }
    try { evadeArm(); } catch (e) { /* yok */ }
    try { overflowCheck(); starveCheck(); overflowAct(); } catch (e) { /* yok */ }
    const evFirst = !ATKP && cfg().running && evadePlanDue() <= now(); // gelen saldırı, bizim saldırı planından önce
    let atkBusy = false; if (!evFirst) try { atkBusy = await atkTick(); } catch (e) { log("err", "Saldırı planı: " + e.message); }
    if (atkBusy && DB.run.job) mutate((d) => { d.run.job = null; });
    try { const cp = readCP(); if (cp && (!DB.run.cp || DB.run.cp.now !== cp.now || DB.run.cp.need !== cp.need)) mutate((d) => { d.run.cp = Object.assign(cp, { t: now() }); }); } catch (e) { /* yok */ }
    try { autoSetup(); feedArmy(); } catch (e) { /* yok */ }
    try { cpBarTick(); prepTick(); siteTick(); } catch (e) { /* yok */ }
    try { if (!DB.run.mig7380) mutate((d) => { d.run.mig7380 = 1; d.cfg.ptsMode = "yok"; }); advWatch(); if (cfg().running) { ptsWatch(); itemWatch(); } } catch (e) { /* yok */ }
    const st = status();
    lastSay = st.text;
    if (/^Saatlik/.test(st.text) && now() - limLog > 30 * MIN) { limLog = now(); log("warn", "⏸ " + st.text); }
    // Saldırı varsa kaçış planı: mola, tur arası, saatlik sınır ve çalışma saatleri beklenmez
    let evPlanning = false;
    if (!atkBusy && !busy && cfg().running && haveLockCached && !cfg().observer && evadePlanDue() <= now()) {
      evPlanning = true; busy = true; lastSay = "🛡️ Saldırı okunuyor"; renderBubble();
      try { await evadeScanRun(); } catch (e) { log("err", "Kaçış planı: " + e.message); } finally { busy = false; }
    }
    const EVx = DB.run.evade;
    const evBusy = evPlanning || (EVx && !EVx.done && now() > EVx.first - 180000);
    // 7.42: dönen ordu hesabı molaları ve sırayı beklemez (yarım iş varsa en çok 1 dakika bekler)
    try { const cd = chDue(); if (!busy && !evBusy && !atkBusy && cfg().running && haveLockCached && !cfg().observer && !netDown && cd <= now() && (!DB.run.job || now() - cd > MIN)) { busy = true; lastSay = "🔁 Dönen ordu hesaplanıyor"; renderBubble(); try { await chRun(); } finally { busy = false; } } } catch (e) { log("err", "🔁 Dönen ordu: " + e.message); }
    // 7.11.5: saldırı geçene kadar diğer bütün işler bekler, sonra kaldığı yerden devam
    const hold = atkHold();
    if (hold && !DB.run.holdOn) { mutate((d) => { d.run.holdOn = now(); }); log("warn", "⏸ Saldırı geçene kadar diğer işler durduruldu"); }
    if (!hold && DB.run.holdOn) { mutate((d) => { d.run.holdOn = 0; if (d.run.job) d.run.job.t = now(); d.run.round = {}; for (const id in d.villages) { d.villages[id].raidNext = 0; d.villages[id].buildNext = 0; } }); log("ok", "▶️ Saldırı geçti, işlere kaldığı yerden devam"); }
    if (hold) { if (DB.run.job && now() - DB.run.job.t > MIN) mutate((d) => { d.run.job.t = now(); }); if (!busy && !evPlanning) { lastSay = "🛡️ Saldırı bekleniyor" + (hold.arrive ? " (varış " + clock(hold.arrive) + ")" : "") + " · diğer işler durdu"; renderBubble(); } }
    // 7.28.1: yer araması sürerken Betty sayfa değiştirmez (saldırı kaçışı hariç)
    const front = !hold && (FIND.busy ? "Yer araması bitsin diye bekliyor" : "");
    if (front && st.code === "run" && !busy) { if (DB.run.job && now() - DB.run.job.t > 30000) mutate((d) => { d.run.job.t = now(); }); lastSay = "✋ " + front; }
    if (st.code === "run" && !busy && !evBusy && !atkBusy && !hold && !front) {
      const c = cfg();
      // Bekçi: yarım kalmış iş 3 dakikadan eskiyse bırak
      if (DB.run.job && now() - DB.run.job.t > 4 * MIN) { const J = DB.run.job, K = { train: "trainNext", ship: "shipNext", oraid: "raidNext", build: "buildNext", res: "resNext", smith: "smithNext" }[J.type]; mutate((d) => { d.run.job = null; if (K && d.villages[J.did]) d.villages[J.did][K] = now() + 3 * MIN; }); log("warn", "Takılan iş bırakıldı (" + ((TASKS.find((t) => t.id === J.type) || {}).name || J.type) + ")"); }
      const jt = DB.run.job && TASKS.find((t) => t.id === DB.run.job.type);
      let ready = jt ? (c.observer ? [] : [jt]) : TASKS.filter((t) => { try { return t.enabled() && !(c.observer && t.navigates) && !(((DB.run.tf || {})[t.id] || 0) > now()) && t.due() <= now(); } catch (e) { log("err", t.name + " (zaman): " + e.message); return false; } })
        .sort((a, b) => a.due() - b.due());
      // Oyun yeni açıldıysa önce hızlı arama, sonra toplu yağma
      if (!SCAN1) { SCAN1 = true; try { if (!sessionStorage.getItem("betty7scan")) { sessionStorage.setItem("betty7scan", "1"); mutate((d) => { d.run.otherAt = now(); d.run.glNext = 0; for (const id in d.villages) if (d.villages[id].raidOn) { d.villages[id].raidHome = { n: 99, at: now() }; d.villages[id].raidNext = 0; } }); /* her köyün askeri önce sayılıp yollansın */ if (now() - (OAS.at || 0) > 20 * MIN && !OAS.job && (c.orOn || c.inOn)) { scanAsk(); log("info", "🔎 Oyun açıldı: önce boş vahalar ve inaktifler aranıyor, sonra toplu yağma"); return; } } } catch (e) { /* yok */ } }
      if (DB.run.scanReq && (!scanLeft() || now() - DB.run.scanReq > 6 * MIN)) mutate((d) => { d.run.scanReq = 0; });
      { const m = man(); if (m) {
        if (m.st === "scan" && !scanLeft() && !DB.run.scanReq) manOpen();
        else if (now() - m.t > (m.st === "go" ? 12 : m.st === "pick" ? 6 : 10) * MIN && !(DB.run.job && DB.run.job.man)) { manEnd(); log("info", "✋ " + (m.st === "pick" ? "6 dakika seçim yapılmadı" : "Elle gönderim yarım kaldı") + ": Betty kendi sırasıyla devam ediyor"); if (ui.view === "lists") ui.view = "home"; render(); }
        if (man() && !jt) { const m2 = man().st, g = ready.find((t) => t.id === "man"), e = ready.filter((t) => t.id === "evscan"); ready = g ? e.concat(g) : ready.filter((t) => (m2 === "go" ? t.id === "vet" : !t.navigates) || t.id === "evscan"); } } }
      if (!jt && ready.length > 1) {
        const isS = (t) => t.id === "oscan" || t.id === "ina" || t.id === "vet", rd = ready.filter((t) => t.id === "oraid"), sc = ready.filter(isS), ev = ready.filter((t) => t.id === "evscan"), tr = ready.filter((t) => t.id === "train"), ot = ready.filter((t) => t.id !== "oraid" && t.id !== "evscan" && t.id !== "train" && !isS(t));
        // sıra: saldırı var mı → arama → yağma → asker eğitimi → inşaat ve öbür işler
        if (newVil()) ready = ev.concat(ready.filter((t) => t.id === "build"), sc, rd, tr, ot.filter((t) => t.id !== "build")); // 7.29.2: yeni köye hemen gir
        else { const W = tourOrder(tr.concat(ot)); ready = DB.run.scanReq || raidFirst() ? ev.concat(sc, rd, W) : ev.concat(W, sc, rd); }
      }
      // Toplu tur: işler tek tek değil, belli aralıklarla hep birlikte yapılır
      if (c.groupOn && !jt) {
        const RD = DB.run.round || {}; const free = (t) => !t.navigates || t.id === "evscan";
        if (!RD.on) {
          if (now() < (RD.next || 0)) ready = ready.filter(free);
          else if (ready.some((t) => !free(t))) mutate((d) => { d.run.round = { on: true, start: now(), n: (RD.n || 0) + 1 }; });
        } else if (!ready.filter((t) => !free(t)).length || now() - RD.start > c.groupMax * MIN) {
          const nx = now() + Math.round(c.groupEvery * MIN * (0.8 + Math.random() * 0.4));
          mutate((d) => { d.run.round = { on: false, next: nx, last: now(), n: RD.n }; });
          ready = ready.filter(free);
        }
      }
      if (ready.length && ready[0].navigates && !(await netProbe())) { netDown = now(); log("warn", "🌐 İnternet yok. Betty sayfadan ayrılmadan bekliyor, gelince devam edecek"); return; }
      if (ready.length) {
        const t = ready[0];
        if (t.id !== "oraid" && t.id !== "oscan" && t.id !== "ina" && t.id !== "vet" && t.id !== "book") mutate((d) => { d.run.otherAt = now(); });
        busy = true;
        lastSay = "İş: " + t.name;
        renderBubble();
        try { await t.run(); }
        catch (e) { const net = /failed to fetch|networkerror|load failed/i.test(e.message || ""); log(net ? "info" : "err", t.name + ": " + (net ? "internet bir an koptu, birazdan yeniden denenecek" : e.message)); mutate((d) => { d.run.tf = d.run.tf || {}; d.run.tf[t.id] = now() + 3 * MIN; const J = d.run.job; if (J && J.type === t.id) { J.err = (J.err || 0) + 1; if (J.err >= 3) d.run.job = null; } }); }
        finally { busy = false; workedTick = true; }
      }
    }
    renderBubble();
    if (ui.open && ui.view === "home") render();
  }
  // 7.12.2: bir iş yapıldıysa (ya da yarım iş varsa) sonrakine 1–2 sn içinde geç; boşta 9–16 sn bekle
  let workedTick = false, beat = 0;
  async function loop() {
    beat = 0;
    if (leavingAt && now() - leavingAt < 25000) { setTimeout(loop, 1000); return; } // sayfa yükleniyor: bekle, sayma
    leavingAt = 0;
    workedTick = false;
    let hadJob = false;
    // 7.13: turda ne hata olursa olsun döngü ölmez
    try { hadJob = !!DB.run.job; await tick(); } catch (e) { busy = false; try { log("err", "Tur hatası: " + e.message); } catch (e2) { /* yok */ } }
    beat = 0;
    setTimeout(loop, DB.run.job || hadJob || workedTick ? rnd(400, 900) : rnd(3500, 7000));
  }
  // 7.13: emniyet: döngü 6 dakika boyunca hiç dönmezse sayfayı yenile
  try { // sayfa donması kayıtları: hem Betty'nin kendi koruması hem uygulama
    const q = JSON.parse(localStorage.getItem("betty7stall") || "null"); if (q) { localStorage.removeItem("betty7stall"); log("info", "🔄 " + clock(q.t) + ": sayfa yarım yüklenip kalmıştı (" + q.p + "), yeniden açıldı"); }
    const a = window.BettyApp && BettyApp.news ? BettyApp.news() : ""; for (const l of (a || "").split("\n")) if (l) log("info", "🔄 " + l);
  } catch (e) { /* yok */ }
  let ivAt = now();
  setInterval(() => { // 7.36.2: telefon sayfayı uyuttuysa kaç dakika olduğunu yaz
    try { orCapTick(); } catch (e) { /* sonra */ } const g = now() - ivAt; ivAt = now(); if (g < 4 * MIN || !cfg().running) return;
    if (DB.run.job) mutate((d) => { d.run.job.t = now(); });
    log("warn", "😴 Telefon Betty'yi " + dur(g) + " uyutmuş (" + clock(now() - g) + " – " + clock(now()) + "), devam ediyor");
  }, 30000);
  setInterval(() => { if (++beat >= 12 && cfg().running && navigator.onLine !== false) { beat = 0; try { log("warn", "Betty 6 dakikadır dönmüyordu, sayfa yenileniyor"); } catch (e) { /* yok */ } location.reload(); } }, 30000);

  // ------------------------------------------------------------------ ARAYÜZ
  const ui = { open: false, view: "home", stab: "genel" };
  // 7.13.3: arkada sayfa değişince panel kapanmasın: açık ekran, açık kutular ve kaydırma yeri hatırlanır
  const UIK = ["open", "view", "vdid", "stab", "acc", "back", "atkDraft", "scr", "lt", "ld", "ls", "ff", "fn", "fd"];
  try { const o = JSON.parse(sessionStorage.getItem("betty7ui") || "null"); if (o) for (const k of UIK) if (o[k] !== undefined) ui[k] = o[k]; } catch (e) { /* yok */ }
  const uiSave = () => { try { const o = {}; for (const k of UIK) o[k] = ui[k]; sessionStorage.setItem("betty7ui", JSON.stringify(o)); } catch (e) { /* yok */ } };
  try { window.addEventListener("pagehide", () => uiSave()); window.addEventListener("beforeunload", () => uiSave()); } catch (e) { /* yok */ }
  const VV = window.visualViewport;
  const baseScale = () => { const w = VV ? VV.width : innerWidth; return Math.max(0.5, Math.min(6, w / ((window.screen && screen.width) || w))); };
  const scale = () => baseScale() * Math.max(0.6, Math.min(1.8, cfg().zoom || 1));
  // 7.12: tema. Koyu renkler açık temada karşılıklarına çevrilir.
  const LIGHT = { "#0b1220": "#fbf7ef", "#111c33": "#ffffff", "#1e3a5f": "#e3d6bf", "#0f172a": "#efe6d6", "#1e293b": "#efe6d6", "#334155": "#e9dcc5", "#475569": "#a8916f", "#14532d": "#e3f3e1", "#166534": "#9fd19a",
    "#e2e8f0": "#3b2a1a", "#cbd5e1": "#4a3828", "#94a3b8": "#7a6650", "#64748b": "#8a7760", "#7dd3fc": "#8a4b14", "#0f2a44": "#fff7e8", "#38bdf8": "#8a4b14", "#0b1424": "#ffffff",
    "#fde68a": "#92400e", "#c4b5fd": "#6d28d9", "#a7f3d0": "#166534", "#fdba74": "#c2410c", "#a5f3fc": "#0e7490", "#4ade80": "#15803d", "#fbbf24": "#b45309", "#86efac": "#15803d", "#fcd34d": "#b45309", "#fca5a5": "#b91c1c" };
  const CITIES = { "Hamburg": [53.55, 10.0], "Berlin": [52.52, 13.4], "Bremen": [53.08, 8.8], "Köln": [50.94, 6.96], "Düsseldorf": [51.23, 6.78], "Frankfurt": [50.11, 8.68], "Stuttgart": [48.78, 9.18], "München": [48.14, 11.58],
    "İstanbul": [41.01, 28.98], "Ankara": [39.93, 32.86], "İzmir": [38.42, 27.14], "Bursa": [40.19, 29.06], "Antalya": [36.9, 30.7], "Kahramanmaraş": [37.58, 36.94], "Adana": [37.0, 35.32], "Konya": [37.87, 32.48], "Gaziantep": [37.07, 37.38], "Diyarbakır": [37.91, 40.24], "Trabzon": [41.0, 39.72], "Erzurum": [39.9, 41.27],
    "Viyana": [48.21, 16.37], "Amsterdam": [52.37, 4.9], "Brüksel": [50.85, 4.35], "Paris": [48.86, 2.35], "Londra": [51.5, -0.13], "Zürih": [47.37, 8.54] };
  function defaultCity() { let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* yok */ } return { "Europe/Istanbul": "İstanbul", "Europe/Berlin": "Hamburg", "Europe/Vienna": "Viyana", "Europe/Amsterdam": "Amsterdam", "Europe/Brussels": "Brüksel", "Europe/Paris": "Paris", "Europe/London": "Londra", "Europe/Zurich": "Zürih" }[tz] || "Hamburg"; }
  // Güneşin doğuş ve batış saati (internetsiz, standart formül)
  function sunTimes(lat, lon, t) {
    const r = Math.PI / 180, jd = Math.floor(t / 86400000) + 0.5 + 2440587.5, n = Math.round(jd - 2451545.0 + 0.0008);
    const Js = n - lon / 360, M = (357.5291 + 0.98560028 * Js) % 360, Cc = 1.9148 * Math.sin(M * r) + 0.02 * Math.sin(2 * M * r) + 0.0003 * Math.sin(3 * M * r);
    const L = (M + Cc + 180 + 102.9372) % 360, Jt = 2451545.0 + Js + 0.0053 * Math.sin(M * r) - 0.0069 * Math.sin(2 * L * r);
    const sd = Math.sin(L * r) * Math.sin(23.44 * r), cd = Math.cos(Math.asin(sd));
    const cw = (Math.sin(-0.833 * r) - Math.sin(lat * r) * sd) / (Math.cos(lat * r) * cd);
    if (cw > 1) return { rise: Infinity, set: -Infinity }; if (cw < -1) return { rise: -Infinity, set: Infinity };
    const w = Math.acos(cw) / r; const ms = (J) => (J - 2440587.5) * 86400000;
    return { rise: ms(Jt - w / 360), set: ms(Jt + w / 360) };
  }
  let THEME_DARK = true;
  function isDarkNow() {
    const c = cfg(); if (c.theme === "koyu") return true; if (c.theme === "acik") return false;
    const ll = CITIES[c.city] || CITIES[defaultCity()] || CITIES.Hamburg; const t = now(); const st = sunTimes(ll[0], ll[1], t);
    return !(t >= st.rise && t < st.set);
  }
  const themed = (css) => (THEME_DARK || !css ? css : css.replace(/#[0-9a-fA-F]{6}\b/g, (h) => LIGHT[h.toLowerCase()] || h));
  const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = themed(css); if (txt != null) e.textContent = txt; return e; };
  const tap = (e, fn) => { e.addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); fn(ev); }); return e; };

  const FONT = "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;";
  const bub = el("div", FONT + "position:fixed;z-index:2147483600;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:20px;box-shadow:0 3px 10px #0008;touch-action:none;user-select:none;-webkit-user-select:none;transform-origin:left top", "B");
  const panel = el("div", FONT + "position:fixed;z-index:2147483601;display:none;flex-direction:column;background:#0b1220;color:#e2e8f0;border:1px solid #1e3a5f;border-radius:20px;box-shadow:0 10px 30px #000a;overflow:hidden;transform-origin:left top");
  document.documentElement.appendChild(bub);
  document.documentElement.appendChild(panel);
  // 7.51.0 (kullanıcı 26.12): "Kısa yollar" listesi. Solda, ortadan aşağı; başlığa basınca açılır/kapanır. Satır hem bilgi verir hem ilgili sayfayı açar. Arka planda ek sayfa OKUMAZ: gelen yağma yalnız satırına basılınca okunur
  const strip = el("div", FONT + "position:fixed;z-index:2147483590;transform-origin:left top;user-select:none;-webkit-user-select:none");
  document.documentElement.appendChild(strip);
  panelEls = [bub, panel, strip];
  let stripMsg = "";
  function backRows(doc, at) {
    const O = [];
    for (const b of $$(".troop_details, table.incomingTroops", doc)) {
      const hd = clean(((b.rows && b.rows[0]) || b).textContent || ""); if (!/\binReturn/.test(b.className) && !/return from|rückkehr|dönüş|geri dön/i.test(hd)) continue;
      const m = $(".timer[value], [class*='timer'][value]", b), tx = clean(b.textContent || "").match(/(\d+):(\d{2}):(\d{2})/), sec = m ? parseInt(m.getAttribute("value"), 10) : tx ? +tx[1] * 3600 + +tx[2] * 60 + +tx[3] : NaN; if (!(sec >= 0)) continue;
      const tr = $$("tr", b).find((x) => /\d\s*\/\s*\d/.test(clean(x.textContent || ""))); // "150 / 300" yazan Ganimet satırı
      const N = tr ? $$("td *", tr).filter((x) => !x.firstElementChild).map((x) => clean(x.textContent || "").trim()).filter((x) => /^\d[\d.,\s]*$/.test(x)).map((x) => num(x) || 0).slice(0, 4) : [];
      O.push([Math.round(at + sec * 1000)].concat(N.length === 4 ? N : [0, 0, 0, 0]));
    }
    return O;
  }
  async function backRead() {
    if (stripMsg) return; const did = DB.activeDid; stripMsg = "okunuyor…"; renderStrip();
    try {
      for (let i = 0; i < 40 && busy; i++) await sleep(500);
      if (busy) { stripMsg = "Betty meşgul, birazdan bas"; renderStrip(); setTimeout(() => { stripMsg = ""; renderStrip(); }, 4000); return; }
      busy = true; let L = [], more = 0;
      try {
        for (let g = 1; g <= 25; g++) {
          const t0 = now(), doc = await fetchDoc("/build.php?gid=16&tt=1&filter=1&subfilters=1,2,3&page=" + g + (did && did !== "tek" ? "&newdid=" + did : "")), n = $$(".troop_details, table.incomingTroops", doc).length;
          L = L.concat(backRows(doc, (t0 + now()) / 2)); stripMsg = L.length + " birlik…"; renderStrip();
          if (n < 10) { more = 0; break; } more = 1; await sleep(rnd(200, 450));
        }
      } finally { busy = false; }
      vset(did, (o) => { o.back = { t: now(), L, more }; }); stripMsg = "";
    } catch (e) { stripMsg = "okunamadı, yine bas"; setTimeout(() => { stripMsg = ""; renderStrip(); }, 4000); }
    renderStrip();
  }
  // Bütün köylerin toplam askeri (yoldakiler dahil) tek sayfadan
  async function armyRead() {
    const doc = await fetchDoc("/village/statistics/troops/own"), O = {};
    for (const tr of $$("table tr", doc)) { const a = $('a[href*="newdid="]', tr), did = a && (a.getAttribute("href").match(/newdid=(\d+)/) || [])[1]; if (!did || !DB.villages[did]) continue; const N = $$("td", tr).slice(1).map((x) => num(clean(x.textContent || "").trim())); if (N.length >= 10 && N.every((x) => x != null)) O[did] = N; }
    if (Object.keys(O).length) mutate((d) => { for (const k in O) if (d.villages[k]) d.villages[k].own = { t: now(), n: O[k] }; });
  }
  // Kullanıcı ekrana bakıyorken (son 2 dk dokunduysa) eskiyen sayılar kendiliğinden yenilenir; telefon başıboşken hiç okumaz
  let stripBusy = 0;
  async function stripFresh(force) {
    if (cfg().stripOn === false || !stripOpen() || ui.open || document.hidden || stripBusy || stripMsg || (!force && now() - userAt > 2 * MIN)) return;
    const v = DB.villages[DB.activeDid]; if (!v || busy || job()) return; stripBusy = 1;
    try {
      if (now() - ((v.own || {}).t || 0) > 20 * MIN) { busy = true; try { await armyRead(); } catch (e) { /* sonra */ } finally { busy = false; } renderStrip(); }
      if (rawLv(v, 16) && now() - ((v.back || {}).t || 0) > 10 * MIN) await backRead();
    } finally { stripBusy = 0; }
  }
  const stripGo = (u) => { userAt = now(); sessionStorage.setItem("betty7user", String(userAt)); location.href = u; };
  // 7.55.0: simge düğmeleri (köyde olmayan bina gösterilmez)
  function navMake(v) {
    const w = el("div", "flex:none;display:grid;grid-template-columns:repeat(4,1fr);gap:5px;padding:6px 10px;border-top:1px solid #1e3a5f");
    for (const [ic, n, u, g] of [["🚩", "Askeri Üs", "/build.php?gid=16&tt=1", 16], ["🗡️", "Asker yolla", "/build.php?gid=16&tt=2", 16], ["📜", "Yağma listesi", "/build.php?gid=16&tt=99", 16], ["⚖️", "Pazar", "/build.php?gid=17&t=5", 17], ["🔨", "Demirci", "/build.php?gid=13", 13], ["🎓", "Akademi", "/build.php?gid=22", 22], ["🦸", "Kahraman", "/hero", 0], ["🤝", "Birlik raporu", "/alliance/reports", 0]]) {
      if (g && !rawLv(v, g)) continue; const b = tap(el("div", "display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:40px;border-radius:10px;background:#1e3a5f;color:#e2e8f0"), () => stripGo(u)); b.appendChild(el("div", "font-size:17px;line-height:1.2", ic)); b.appendChild(el("div", "font-size:10px;font-weight:600;white-space:nowrap", n)); w.appendChild(b);
    }
    return w;
  }
  // Köyler: basınca o köye geçer; yanında saldırı, Ahır sırası ve süren inşaat
  function vilMake() {
    const w = el("div", "flex:none;padding:3px 10px;border-top:1px solid #1e3a5f"), ids = (DB.order || []).filter((d) => DB.villages[d]); if (ids.length < 2) return null;
    for (const d of ids) {
      const v = DB.villages[d], A = (DB.run.attacks || {})[d], q = ((v.qEnd || {})[20] || 0) - now(), B = (v.queue || []).filter((x) => x.ends && x.ends > now()), act = d === DB.activeDid;
      const r = tap(el("div", "display:flex;align-items:center;gap:8px;min-height:30px;font-size:12.5px;padding:0 6px;border-radius:8px;" + (act ? "background:#1e3a5f" : "")), () => stripGo("/dorf1.php?newdid=" + d));
      r.appendChild(el("div", "flex:1;min-width:0;font-weight:" + (act ? 800 : 600) + ";overflow:hidden;text-overflow:ellipsis;white-space:nowrap", (act ? "● " : "") + (v.name || d)));
      if (A && cfg().atkOn) r.appendChild(el("div", "flex:none;padding:1px 7px;border-radius:7px;background:#dc2626;color:#ffffff;font-weight:800", "⚔️ " + (A.arrive ? clock(A.arrive) : "saldırı")));
      r.appendChild(el("div", "flex:none;color:#94a3b8;white-space:nowrap", [rawLv(v, 20) ? "🐎 " + (q > 0 ? dur(q) : "boş") : "", "🔨 " + (B.length ? clock(Math.min(...B.map((x) => x.ends))) : "yok")].filter(Boolean).join("  "))); w.appendChild(r);
    }
    return w;
  }
  // Kendi bağlantıların: + açık olan sayfayı ekler (vaha, köy, bina, rapor), ✎ silme kipini açar
  let linkEdit = 0;
  function linkName() { const h = clean((($("#content h1, .titleInHeader, h1") || {}).textContent) || document.title || "").replace(/\s+/g, " ").trim(), u = new URL(location.href), xy = u.searchParams.get("x") != null ? "(" + u.searchParams.get("x") + "|" + u.searchParams.get("y") + ")" : ""; return ((h || { fields: "Tarlalar", village: "Köy içi", map: "Harita", build: "Bina" }[pageKind()] || "Sayfa") + (xy && h.indexOf(xy) < 0 ? " " + xy : "")).slice(0, 32); }
  function linkMake() {
    const w = el("div", "flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:7px 10px 12px;border-top:1px solid #1e3a5f"), L = (DB.ui || {}).links || [], css = "min-height:28px;display:flex;align-items:center;padding:0 10px;border-radius:9px;font-size:12px;font-weight:700;";
    L.forEach((x, i) => w.appendChild(tap(el("div", css + (linkEdit ? "background:#7f1d1d;color:#ffffff" : "background:#1e3a5f;color:#e2e8f0"), (linkEdit ? "✕ " : "🔗 ") + x.n), () => { if (linkEdit) { mutate((d) => { d.ui.links = (d.ui.links || []).filter((q, k) => k !== i); }); if (L.length <= 1) linkEdit = 0; renderStrip(); } else stripGo(x.u); })));
    w.appendChild(tap(el("div", css + "background:#14532d;color:#ffffff", "＋ Bu sayfayı ekle"), () => { const u = location.pathname + location.search, n = linkName(); mutate((d) => { d.ui.links = (d.ui.links || []).filter((q) => q.u !== u).concat([{ n, u }]).slice(-12); }); renderStrip(); }));
    if (L.length) w.appendChild(tap(el("div", css + "background:#334155;color:#e2e8f0", linkEdit ? "Bitti" : "✎"), () => { linkEdit = linkEdit ? 0 : 1; renderStrip(); }));
    return w;
  }
  // Dolan çubuklar: her kaynak bir satır; yeşil dolu kısım depo yüzdesi, sağda saatlik üretim. Doldukça sarı, taşmaya yakın kırmızı
  let bars = null;
  function barsMake() {
    const w = tap(el("div", "flex:1 0 auto;display:flex;flex-direction:column;justify-content:center;gap:3px;padding:5px 12px;border-top:1px solid #1e3a5f"), () => stripGo("/dorf1.php")); bars = [];
    for (const ic of ["🪵", "🧱", "⚙️", "🌾"]) {
      const r = el("div", "display:flex;align-items:center;gap:8px;height:21px;font-size:13px;font-weight:700"), t = document.createElement("div"), f = document.createElement("div"), x = document.createElement("div"), p = el("div", "flex:none;width:58px;text-align:right;color:#86efac");
      t.style.cssText = "position:relative;flex:1;height:100%;border-radius:6px;overflow:hidden;background:rgba(148,163,184,.25)"; f.style.cssText = "position:absolute;left:0;top:0;bottom:0"; x.style.cssText = "position:absolute;left:8px;right:4px;top:0;line-height:21px;white-space:nowrap";
      t.appendChild(f); t.appendChild(x); r.appendChild(el("div", "flex:none;width:18px;text-align:center", ic)); r.appendChild(t); r.appendChild(p); w.appendChild(r); bars.push({ f, x, p });
    }
    barsTick(); return w;
  }
  function barsTick() {
    const v = DB.villages[DB.activeDid], S = v && v.stock; if (!bars || !S || !S.res) return;
    bars.forEach((b, i) => {
      const pr = (S.prod || [])[i] || 0, cap = (i < 3 ? S.wh : S.gr) || 0, cur = Math.max(0, Math.min(cap || Infinity, S.res[i] + pr * (now() - (v.stockAt || now())) / (60 * MIN))), pc = cap ? Math.min(100, 100 * cur / cap) : 0, ms = pr > 0 ? (cap - cur) / pr * 60 * MIN : pr < 0 ? cur / -pr * 60 * MIN : null;
      b.f.style.width = pc.toFixed(1) + "%"; b.f.style.background = pc >= 95 || pr < 0 ? "#dc2626" : pc >= 80 ? "#d97706" : "#16a34a";
      const tx = "%" + Math.floor(pc) + "  " + (pr > 0 && cur >= cap ? "DOLU" : ms == null ? "" : (pr < 0 ? "biter " : "") + hms(ms)); if (b.x.textContent !== tx) b.x.textContent = tx; const q = (pr > 0 ? "+" : "") + fmtN(pr); if (b.p.textContent !== q) b.p.textContent = q;
    });
  }
  // Gelen yağmanın özeti: henüz varmayanlar + son dönüşte depoda ne olacak
  function backSum(v) {
    const B = v && v.back; if (!B) return null; const L = B.L.filter((x) => x[0] > now()), res = [1, 2, 3, 4].map((i) => L.reduce((a, x) => a + x[i], 0)), last = L.reduce((a, x) => Math.max(a, x[0]), 0);
    let dep = null; const s = v.stock;
    if (s && last && s.res) { const sa = v.stockAt || now(), cap = [s.wh, s.wh, s.wh, s.gr], h = Math.max(0, last - sa) / (60 * MIN), G = B.L.filter((x) => x[0] > sa); dep = s.res.map((r, i) => Math.floor(Math.min(cap[i] || Infinity, r + ((s.prod || [])[i] || 0) * h + G.reduce((a, x) => a + x[i + 1], 0)))); }
    return { n: L.length, res, sum: res.reduce((a, b) => a + b, 0), last, dep, t: B.t, more: B.more };
  }
  function stripRows() {
    const did = DB.activeDid, v = DB.villages[did]; if (!v) return []; const R = [], go = (u) => () => { userAt = now(); sessionStorage.setItem("betty7user", String(userAt)); /* sayfayı kullanıcı açtı: Betty hemen başka yere gitmesin */ location.href = u; }, day = (t) => (new Date(t).getDate() === new Date().getDate() ? "" : two(new Date(t).getDate()) + "." + two(new Date(t).getMonth() + 1) + " ") + clock(t);
    const A = Object.keys(DB.run.attacks || {}).length; if (A && cfg().atkOn) R.push(["🚨", "Saldırı geliyor!", "", go("/build.php?gid=16&tt=1&filter=1&subfilters=1"), "#dc2626"]);
    const B = backSum(v);
    R.push(["💰", stripMsg ? "Gelen yağma: " + stripMsg : !B ? "Gelen yağma: bas, sayayım" : B.n ? "Gelen yağma: " + fmtN(B.sum) + " · " + B.n + (B.more ? "+" : "") + " sefer" : "Yolda dönen yağma yok", stripMsg || !B ? "" : B.n ? "🪵" + fmtN(B.res[0]) + " 🧱" + fmtN(B.res[1]) + " ⚙️" + fmtN(B.res[2]) + " 🌾" + fmtN(B.res[3]) + (B.dep ? "\n" + clock(B.last) + "'de depo: 🪵" + fmtN(B.dep[0]) + " 🧱" + fmtN(B.dep[1]) + " ⚙️" + fmtN(B.dep[2]) + " 🌾" + fmtN(B.dep[3]) : "") + "\n" + clock(B.t) + "'de sayıldı, yenilemek için bas" : "Yeniden saymak için bas", () => backRead()]);
    { const D = (BOOK.d || {})[dkey(now())]; if (D && D.l > 0) R.push(["📊", "Bugünkü yağma: " + fmtN(D.l), fmtN(D.n) + " sefer · sefer başına " + Math.round(D.l / Math.max(1, D.n)), () => { ui.open = true; openedAt = Date.now(); ui.back = "home"; ui.view = "home"; render(); }]); }
    for (const [g, ic, nm] of [[20, "🐎", "Ahır"], [19, "⚔️", "Kışla"]]) {
      if (!rawLv(v, g)) continue; const q = (v.qEnd || {})[g] || 0, nmU = (u) => uName(u).split(" ")[0], own = v.own ? [1, 2, 3, 4, 5, 6].filter((u) => UNITS[u] && UNITS[u].b === g && v.own.n[u - 1] > 0).sort((a, b) => v.own.n[b - 1] - v.own.n[a - 1]).map((u) => fmtN(v.own.n[u - 1]) + " " + nmU(u)) : [];
      const W = {}; for (const x of (v.qList || {})[g] || []) if (x[0] > now()) W[x[1]] = (W[x[1]] || 0) + x[2]; const w = Object.keys(W).map((u) => fmtN(W[u]) + " " + nmU(+u));
      R.push([ic, nm + ": " + (own.join(", ") || (v.own ? "asker yok" : "")), q > now() ? "Sırada " + (w.length ? w.join(", ") + " · " : "") + dur(q - now()) + " (" + day(q) + ")" : "Sıra boş", go("/build.php?gid=" + g)]);
    }
    const Q = (v.queue || []).filter((x) => x.ends && x.ends > now()); R.push(["🔨", Q.length ? Q.map((x) => bname(qGid(x.name)) + " " + (x.lv || "") + " → " + day(x.ends)).join("\n") : "İnşaat yok", "", go("/dorf2.php")]);
    try { const l = cpLeft(); if (l != null) R.push(["🏠", l > 0 ? "Yeni köy hakkı: " + day(now() + l) : "Yeni köy hakkı hazır", "", () => { ui.open = true; openedAt = Date.now(); ui.back = "home"; ui.view = "home"; render(); }]); } catch (e) { /* bilinmiyor */ }
    return R;
  }
  // 7.51.1 (kullanıcı 26.12): kayan pencere. Başlıktan sürüklenir, dört köşesinden büyür/küçülür; her sayfa türü kendi yerini ve boyunu hatırlar.
  // 7.53.1 (kullanıcı 26.12): sayfa değişince küçülmez; açık/kapalı hali ve boyu bütün sayfalarda aynı kalır. Bina sayfasında altta kalan yer için sayfaya boşluk eklenir, kaydırınca görünür
  let sdr = null, sbox = null, sbody = null;
  const stripWide = () => { const k = pageKind(); return k === "fields" || k === "village"; }, stripOpen = () => (DB.ui || {}).strip !== 0;
  const swGet = () => { const W = (DB.ui || {}).sw || {}; return Object.assign({ x: 0, y: 0.42, w: 1, h: 0.58 }, W[pageKind()] || W._); };
  const swSet = (g) => mutate((d) => { d.ui.sw = d.ui.sw || {}; d.ui.sw[pageKind()] = d.ui.sw._ = g; });
  function stripPlace() {
    const g = (sdr && sdr.g) || swGet(), s = scale(), VW = VV ? VV.width : innerWidth, VH = VV ? VV.height : innerHeight;
    strip.style.transform = "scale(" + s + ")"; strip.style.left = Math.round((VV ? VV.offsetLeft : 0) + g.x * VW) + "px"; strip.style.top = Math.round((VV ? VV.offsetTop : 0) + Math.min(g.y, 0.94) * VH) + "px";
    if (sbox && sbody) { sbox.style.width = Math.floor(g.w * VW / s) + "px"; sbox.style.height = Math.floor(g.h * VH / s) + "px"; sbody.style.zoom = Math.max(0.65, Math.min(1.3, g.w * VW / s / 340)).toFixed(2); }
    if (!stripWide() && document.body) { const pb = sbox && strip.style.display !== "none" && g.y + g.h > 0.9 ? Math.round(g.h * VH) + "px" : ""; if (document.body.style.paddingBottom !== pb) document.body.style.paddingBottom = pb; }
  }
  // h: "m" taşı; "nw","ne","sw","se" köşeden boyutla. Kıpırdamadan bırakılırsa fn çalışır
  function stripGrab(e, h, fn) {
    e.style.touchAction = "none"; const cl = (v, a, b) => Math.max(a, Math.min(b, v)), stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
    e.addEventListener("pointerdown", (ev) => { stop(ev); userAt = now(); sdr = { px: ev.clientX, py: ev.clientY, g0: swGet(), g: null, mv: false }; try { e.setPointerCapture(ev.pointerId); } catch (x) { /* yok */ } });
    e.addEventListener("pointermove", (ev) => {
      if (!sdr) return; stop(ev); const VW = VV ? VV.width : innerWidth, VH = VV ? VV.height : innerHeight, X = ev.clientX - sdr.px, Y = ev.clientY - sdr.py; if (!sdr.mv && Math.hypot(X, Y) < 8 * baseScale()) return; sdr.mv = true;
      const o = sdr.g0, g = Object.assign({}, o), dx = X / VW, dy = Y / VH, r = o.x + o.w, b = o.y + o.h, op = stripOpen();
      if (h === "m") { g.x = cl(o.x + dx, 0, op ? Math.max(0, 1 - o.w) : 0.88); g.y = cl(o.y + dy, 0, op ? Math.max(0, 1 - o.h) : 0.94); }
      else { if (h[1] === "e") g.w = cl(o.w + dx, 0.3, 1 - o.x); else { g.x = cl(o.x + dx, 0, r - 0.3); g.w = r - g.x; } if (h[0] === "s") g.h = cl(o.h + dy, 0.12, 1 - o.y); else { g.y = cl(o.y + dy, 0, b - 0.12); g.h = b - g.y; } }
      sdr.g = g; stripPlace();
    });
    e.addEventListener("pointerup", (ev) => { stop(ev); const d0 = sdr; sdr = null; if (!d0) return; if (d0.mv && d0.g) { const g = d0.g; g.w = Math.min(g.w, 1); g.h = Math.min(g.h, 1); if (stripOpen()) { g.x = Math.min(g.x, 1 - g.w); g.y = Math.min(g.y, 1 - g.h); } swSet(g); } else if (fn) fn(); renderStrip(); });
    e.addEventListener("pointercancel", () => { sdr = null; renderStrip(); }); e.addEventListener("click", stop); return e;
  }
  function renderStrip() {
    try {
      const on = cfg().stripOn !== false; strip.style.display = on && !ui.open ? "block" : "none"; if (!on || ui.open || sdr) return;
      const op = stripOpen(), y0 = sbody ? sbody.scrollTop : +(sessionStorage.getItem("betty7sc") || 0), flip = () => {
        // ☰ sağa/aşağı taşındıysa açılan pencere ekrandan taşmasın
        if (!op) { const g = swGet(); if (g.x + g.w > 1 || g.y + g.h > 1) { g.x = Math.max(0, Math.min(g.x, 1 - g.w)); g.y = Math.max(0, Math.min(g.y, 1 - g.h)); swSet(g); } }
        mutate((d) => { d.ui.strip = op ? 0 : 1; }); renderStrip(); if (!op) stripFresh(true);
      };
      strip.textContent = ""; sbox = sbody = null;
      if (!op) { strip.appendChild(stripGrab(el("div", "background:#0b1220ee;color:#7dd3fc;border:1px solid #1e3a5f;border-radius:12px;box-shadow:0 3px 10px #0008;padding:9px 13px;font-weight:800;font-size:15px", "☰"), "m", flip)); stripPlace(); return; }
      sbox = el("div", "position:relative;box-sizing:border-box;display:flex;flex-direction:column;background:#0b1220ee;color:#e2e8f0;border:1px solid #1e3a5f;border-radius:14px;box-shadow:0 3px 10px #0008;overflow:hidden");
      const hd = el("div", "flex:none;display:flex;align-items:center;height:34px;padding:0 34px"); hd.appendChild(stripGrab(el("div", "flex:1;min-width:0;line-height:34px;text-align:center;font-weight:800;font-size:12px;color:#7dd3fc;white-space:nowrap;overflow:hidden", "KISA YOLLAR"), "m")); hd.appendChild(stripGrab(el("div", "flex:none;line-height:34px;padding:0 8px;font-weight:800;font-size:15px;color:#94a3b8", "✕"), "m", flip)); sbox.appendChild(hd);
      sbody = el("div", "flex:1 1 0;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column");
      if (((DB.villages[DB.activeDid] || {}).stock || {}).res) sbody.appendChild(barsMake());
      { const v0 = DB.villages[DB.activeDid]; if (v0) sbody.appendChild(navMake(v0)); }
      for (const [ic, a, b, fn, bg] of stripRows()) { const r = tap(el("div", "flex:1 0 auto;display:flex;align-items:center;gap:10px;padding:5px 12px;border-top:1px solid #1e3a5f;font-size:13px;" + (bg ? "background:" + bg + ";color:#ffffff" : "")), fn), t = el("div", "min-width:0"); r.appendChild(el("div", "flex:none", ic)); t.appendChild(el("div", "font-weight:700;white-space:pre-line", a)); if (b) t.appendChild(el("div", "font-size:11.5px;color:#94a3b8;white-space:pre-line;margin-top:2px", b)); r.appendChild(t); sbody.appendChild(r); }
      { const V = vilMake(); if (V) sbody.appendChild(V); sbody.appendChild(linkMake()); }
      sbox.appendChild(sbody);
      for (const h of ["nw", "ne", "sw", "se"]) { const T = h[0] === "n" ? "top" : "bottom", L = h[1] === "w" ? "left" : "right", c = el("div", "position:absolute;width:32px;height:32px;" + T + ":0;" + L + ":0"); c.appendChild(el("div", "position:absolute;width:11px;height:11px;" + T + ":5px;" + L + ":5px;border-" + T + ":3px solid #7dd3fc;border-" + L + ":3px solid #7dd3fc;border-" + T + "-" + L + "-radius:9px")); sbox.appendChild(stripGrab(c, h)); }
      strip.appendChild(sbox); stripPlace(); if (y0) sbody.scrollTop = y0; sbody.addEventListener("scroll", () => { try { sessionStorage.setItem("betty7sc", String(Math.round(sbody.scrollTop))); } catch (e) { /* yok */ } }, { passive: true });
    } catch (e) { strip.style.display = "none"; }
  }
  // 7.52.0 (kullanıcı 26.12): üstteki kaynak çubuğunun hemen altında, her kaynağın kendi yerinde: saatlik üretim, dolmasına kalan süre (saniye saniye), yoldaki yağma. Ek sayfa okumaz, oyunun tıklamalarını engellemez
  const under = [1, 2, 3, 4].map(() => { const e = el("div", FONT + "position:absolute;z-index:2147483000;pointer-events:none;text-align:center;white-space:nowrap;border-radius:0 0 6px 6px;background:rgba(11,18,32,.82);color:#fff;font-weight:700;line-height:1.15;display:none"); for (let i = 0; i < 3; i++) e.appendChild(document.createElement("div")); document.documentElement.appendChild(e); return e; });
  const hms = (ms) => { const x = Math.max(0, Math.floor(ms / 1000)); return Math.floor(x / 3600) + ":" + two(Math.floor(x / 60) % 60) + ":" + two(x % 60); };
  function underTick() {
    try {
      const v = DB.villages[DB.activeDid], S = v && v.stock, on = cfg().stripOn !== false && !ui.open && S && S.res && S.prod, B = on ? backSum(v) : null;
      for (let i = 0; i < 4; i++) {
        const e = under[i], t = on && document.getElementById("l" + (i + 1)), box = t && (t.closest("a, .stockBarButton") || t), r = box && box.getBoundingClientRect(); if (!r || !(r.width > 0)) { e.style.display = "none"; continue; }
        const pr = S.prod[i] || 0, cap = i < 3 ? S.wh : S.gr, cur = Math.min(cap || Infinity, S.res[i] + pr * (now() - (v.stockAt || now())) / (60 * MIN)), ms = pr > 0 ? (cap - cur) / pr * 60 * MIN : pr < 0 ? cur / -pr * 60 * MIN : null, full = pr > 0 && cur >= cap;
        const [d1, d2, d3] = e.children, set = (d, x, c) => { if (d.textContent !== x) d.textContent = x; if (d.style.color !== c) d.style.color = c; };
        set(d1, (pr > 0 ? "+" : "") + fmtN(pr), pr < 0 ? "rgb(252, 165, 165)" : "rgb(190, 242, 100)"); set(d2, ms == null ? "" : (full ? "DOLU" : (pr < 0 ? "biter " : "") + hms(ms) + (cap && pr >= 0 && r.width > 9 * (parseFloat(e.style.fontSize) || 10) ? " %" + Math.floor(100 * cur / cap) : "")), full || pr < 0 || ms < 60 * MIN ? "rgb(252, 165, 165)" : "rgb(255, 255, 255)"); set(d3, B && B.res[i] ? "💰" + fmtN(B.res[i]) : "", "rgb(253, 224, 71)");
        e.style.fontSize = Math.max(8, Math.min(13, (parseFloat(getComputedStyle(t).fontSize) || 11) * 0.92)).toFixed(1) + "px"; e.style.left = Math.round(r.left + scrollX) + "px"; e.style.top = Math.round(r.bottom + scrollY) + "px"; e.style.minWidth = Math.round(r.width) + "px"; e.style.display = "block";
      }
    } catch (x) { for (const e of under) e.style.display = "none"; }
  }
  // 7.53.0: bina sayfasında fiyatın altında ne eksik, kaç saatte tamam; NPC ile ve yoldaki yağmayla kaçta olur.
  // Yazı shadow içinde durur: Betty'nin sayfadan okuduğu metne karışmaz
  const needEls = [];
  function costBoxes() {
    const O = []; for (const w of $$("#build .resourceWrapper, #contract .resourceWrapper")) {
      if (w.b7n) { O.push(w); continue; } const par = w.parentElement; if (!par || (par.querySelector('input[name^="t"]') || (par.parentElement && par.parentElement.querySelector('input[name^="t"]') && !w.closest(".upgradeBuilding, #contract")))) continue; // asker satırları değil
      const N = $$("*", w).filter((x) => !x.firstElementChild).map((x) => clean(x.textContent || "").trim()).filter((x) => /^\d[\d.,\s]*$/.test(x)).map((x) => num(x)); if (N.length < 4 || N.slice(0, 4).some((x) => x == null)) continue;
      const h = document.createElement("div"); h.className = "b7eksik"; w.after(h); const root = h.attachShadow({ mode: "open" }), b = document.createElement("div"); b.style.cssText = FONT + "margin:6px 0;padding:6px 8px;border-radius:8px;background:#fff8;font-size:12px;line-height:1.5;font-weight:700;text-align:center;color:#333"; root.appendChild(b); w.b7n = { c: N.slice(0, 4), h, b }; needEls.push(w); O.push(w);
    }
    return O;
  }
  function needTick() {
    try {
      if (pageKind() !== "build") return; const v = DB.villages[DB.activeDid], S = v && v.stock, on = cfg().stripOn !== false && S && S.res && S.prod;
      for (const w of costBoxes()) {
        const q = w.b7n, C = q.c; if (!on) { q.h.style.display = "none"; continue; }
        const cap = [S.wh, S.wh, S.wh, S.gr], T0 = now(), e = (T0 - (v.stockAt || T0)) / (60 * MIN), cur = S.res.map((x, i) => Math.min(cap[i] || Infinity, x + S.prod[i] * e)), miss = C.map((c, i) => Math.ceil(c - cur[i])); if (miss.every((x) => x <= 0)) { q.h.style.display = "none"; continue; }
        const IC = ["🪵", "🧱", "⚙️", "🌾"], small = C.some((c, i) => cap[i] && c > cap[i]), sp = (t, c) => { const x = document.createElement("span"); x.textContent = t; x.style.cssText = "white-space:nowrap;margin:0 5px;color:" + c; return x; }, ln = (t, c) => { const x = document.createElement("div"); x.textContent = t; x.style.color = c || "#333"; return x; };
        q.b.textContent = ""; const l1 = document.createElement("div"); C.forEach((c, i) => l1.appendChild(miss[i] > 0 ? sp(IC[i] + "−" + fmtN(miss[i]) + (S.prod[i] > 0 ? " (" + hms(miss[i] / S.prod[i] * 60 * MIN) + ")" : ""), "#c81e1e") : sp(IC[i] + "+" + fmtN(-miss[i]), "#15803d"))); q.b.appendChild(l1);
        if (small) q.b.appendChild(ln("⚠️ Depo küçük: önce Depo ya da Ambar büyümeli", "#c81e1e"));
        else {
          const sc = C.reduce((a, x) => a + x, 0), su = cur.reduce((a, x) => a + x, 0), sp0 = S.prod.reduce((a, x) => a + x, 0); q.b.appendChild(ln("⇄ Takasla (NPC): " + (su >= sc ? "şimdi yeter" : sp0 > 0 ? hms((sc - su) / sp0 * 60 * MIN) + " sonra" : "yetmez")));
          const B = v.back && T0 - v.back.t < 60 * MIN ? v.back.L.filter((x) => x[0] > T0).sort((a, b) => a[0] - b[0]) : [];
          if (B.length) { const at = C.map((c, i) => { let m = cur[i], t = T0; if (m >= c) return T0; for (const x of B) { const pr = S.prod[i] / (60 * MIN); if (pr > 0 && t + (c - m) / pr <= x[0]) return t + (c - m) / pr; m += pr * (x[0] - t) + x[i + 1]; t = x[0]; if (m >= c) return t; } return S.prod[i] > 0 ? t + (c - m) / S.prod[i] * 60 * MIN : Infinity; }), M = Math.max(...at); if (isFinite(M)) q.b.appendChild(ln("💰 Yoldaki yağmayla: " + clock(M) + "'de tamam", "#a16207")); }
        }
        q.h.style.display = "block";
      }
    } catch (x) { for (const w of needEls) w.b7n.h.style.display = "none"; }
  }
  // 7.55.1 (kullanıcı 26.12): sayfa yenilenince pencere önce küçücük çizilip sonra büyüyordu, çünkü telefon ekran genişliğini açılışta bir an yanlış bildiriyor.
  // Son oturmuş ölçü hatırlanır; ekran o ölçüye gelene kadar (en çok 2,5 sn) hiçbir şey gösterilmez, sonra doğrudan bırakıldığı boyda çıkar
  {
    const K = "betty7vv:" + HOST, all = [strip, bub, panel].concat(under), wh = () => [VV ? VV.width : innerWidth, VV ? VV.height : innerHeight], near = (a, b) => !!a && !!b && Math.abs(a[0] - b[0]) < b[0] * 0.02 && Math.abs(a[1] - b[1]) < b[1] * 0.06, t0 = Date.now();
    let old = null, prev = wh(), since = t0, shown = false; try { old = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { /* yok */ }
    const show = () => { if (shown) return; shown = true; place(); underTick(); for (const e of all) e.style.visibility = ""; };
    const step = () => {
      const c = wh(), T = Date.now(); if (!near(c, prev)) { prev = c; since = T; }
      if (!shown && (old ? near(c, old) || T - t0 > 2500 : T - since > 700)) show(); else if (shown && !sdr) { stripPlace(); underTick(); }
      if (T - t0 < 8000) return; clearInterval(tm); if (!sdr) try { localStorage.setItem(K, JSON.stringify(wh())); } catch (e) { /* yer yok */ }
    };
    for (const e of all) e.style.visibility = "hidden"; const tm = setInterval(step, 60); setTimeout(step, 0);
  }
  setInterval(() => { if (!document.hidden) { underTick(); needTick(); barsTick(); if (!sdr) stripPlace(); } }, 1000);
  setInterval(() => { if (!document.hidden) { renderStrip(); stripFresh(); } }, 15000);
  setTimeout(() => { try { const g = pageKind() === "build" ? +(buildPageInfo() || {}).gid : 0; if ((g === 19 || g === 20) && $("#build")) { queueList(DB.activeDid, g); renderStrip(); } } catch (e) { /* yok */ } stripFresh(); }, 2500);

  function place() {
    const s = scale();
    const ox = VV ? VV.offsetLeft : 0, oy = VV ? VV.offsetTop : 0, vw = VV ? VV.width : innerWidth, vh = VV ? VV.height : innerHeight;
    const u = DB.ui || {};
    const bs = 44 * s;
    const bx = u.bx != null ? u.bx : 0.88, by = u.by != null ? u.by : 0.6;
    bub.style.transform = "scale(" + s + ")";
    bub.style.left = Math.round(Math.max(ox, Math.min(ox + vw - bs, ox + bx * vw - bs / 2))) + "px";
    bub.style.top = Math.round(Math.max(oy, Math.min(oy + vh - bs, oy + by * vh - bs / 2))) + "px";
    panel.style.transform = "scale(" + s + ")";
    panel.style.left = Math.round(ox + 6 * baseScale()) + "px";
    panel.style.top = Math.round(oy + 10 * baseScale()) + "px";
    panel.style.width = Math.floor(vw / s - 12 * baseScale() / s) + "px";
    panel.style.maxHeight = Math.floor((vh - 20 * baseScale()) / s) + "px"; stripPlace();
  }
  function renderBubble() {
    const st = status();
    const col = { run: ["#065f46", "#22c55e"], wait: ["#92400e", "#fbbf24"], stop: ["#334155", "#94a3b8"], other: ["#1e293b", "#475569"] }[st.code] || ["#7f1d1d", "#f87171"];
    const err = (DB.log[DB.log.length - 1] || [])[1] === "err" && now() - (DB.log[DB.log.length - 1] || [0])[0] < 10 * MIN;
    const atk = cfg().atkOn && Object.keys(DB.run.attacks || {}).length;
    bub.style.background = atk ? "#dc2626" : err ? "#7f1d1d" : col[0];
    bub.style.border = "3px solid " + (atk ? "#fde047" : err ? "#f87171" : col[1]);
    bub.textContent = atk ? "!" : "B";
    place(); renderStrip();
  }

  // sürüklenebilir balon
  let drag = null, openedAt = 0;
  // B'ye dokununca gelen "hayalet tık" yeni açılan panelin düğmesine düşmesin
  panel.addEventListener("click", (e) => { if (Date.now() - openedAt < 600) { e.stopPropagation(); e.preventDefault(); } }, true);
  bub.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); drag = { x: e.clientX, y: e.clientY, moved: false }; bub.setPointerCapture && bub.setPointerCapture(e.pointerId); });
  bub.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8 * baseScale()) return;
    drag.moved = true;
    const ox = VV ? VV.offsetLeft : 0, oy = VV ? VV.offsetTop : 0, vw = VV ? VV.width : innerWidth, vh = VV ? VV.height : innerHeight;
    DB.ui.bx = Math.max(0.03, Math.min(0.97, (e.clientX - ox) / vw));
    DB.ui.by = Math.max(0.03, Math.min(0.97, (e.clientY - oy) / vh));
    place();
  });
  bub.addEventListener("pointerup", (e) => {
    e.stopPropagation();
    if (!drag) return;
    const moved = drag.moved; drag = null;
    if (moved) { const bx = DB.ui.bx, by = DB.ui.by; mutate((d) => { d.ui.bx = bx; d.ui.by = by; }); return; }
    ui.open = !ui.open; if (ui.open) openedAt = Date.now(); render();
  });
  bub.addEventListener("click", (e) => e.stopPropagation());

  // --- parçalar
  const C = { card: "background:#111c33;border:1px solid #1e3a5f;border-radius:16px;padding:12px 14px;margin-bottom:10px" };
  function sec(title) { return el("div", "color:#7dd3fc;font-weight:700;font-size:11px;letter-spacing:1.5px;margin:14px 4px 8px", title); }
  function btn(txt, bg, fn, css) { const soft = bg === "#334155" || bg === "#1e293b"; return tap(el("div", "display:flex;align-items:center;justify-content:center;text-align:center;min-height:48px;padding:10px 14px;border-radius:14px;color:" + (soft ? "#e2e8f0" : "#ffffff") + ";font-weight:700;font-size:14px;background:" + bg + ";" + (css || ""), txt), fn); }
  function pill(txt, bg) { return el("span", "display:inline-block;padding:3px 10px;border-radius:999px;font-weight:700;font-size:11px;color:#fff;background:" + bg, txt); }
  function row(label, val, color, fn, hint) {
    const r = el("div", "display:flex;align-items:center;gap:10px;padding:11px 12px;margin-bottom:7px;border-radius:14px;background:#111c33;border:1px solid #1e3a5f");
    const l = el("div", "flex:1;min-width:0");
    l.appendChild(el("div", "font-size:13px;color:#e2e8f0", label));
    if (hint) l.appendChild(el("div", "font-size:11px;color:#64748b;margin-top:2px", hint));
    const v = tap(el("div", "flex:none;min-width:72px;text-align:center;padding:9px 10px;border-radius:12px;font-weight:700;font-size:13px;color:" + (color === "#334155" ? "#e2e8f0" : "#ffffff") + ";background:" + color, val), fn);
    r.appendChild(l); r.appendChild(v);
    return r;
  }
  function bar(val, max, col) {
    const w = el("div", "height:6px;border-radius:4px;background:#1e293b;overflow:hidden;margin-top:3px");
    const p = max ? Math.min(100, Math.round((val / max) * 100)) : 0;
    w.appendChild(el("div", "height:100%;width:" + p + "%;background:" + (p >= 90 ? "#ef4444" : col)));
    return w;
  }

  function render() {
    DB = load();
    try { THEME_DARK = isDarkNow(); } catch (e) { THEME_DARK = true; }
    panel.style.background = THEME_DARK ? "#0b1220" : "#fbf7ef"; panel.style.color = THEME_DARK ? "#e2e8f0" : "#3b2a1a"; panel.style.borderColor = THEME_DARK ? "#1e3a5f" : "#c9b79a";
    panel.style.display = ui.open ? "flex" : "none"; if (ui.open) strip.style.display = "none";
    if (!ui.open) { uiSave(); renderBubble(); return; }
    panel.textContent = "";
    // başlık
    const head = el("div", "display:flex;align-items:center;gap:8px;padding:12px 14px;background:#111c33;border-bottom:1px solid #1e3a5f");
    head.appendChild(el("div", "flex:1;font-weight:800;font-size:16px", "Betty " + VER + (window.BettyApp && BettyApp.version ? " · uygulama " + BettyApp.version() : "")));
    head.appendChild(tap(el("div", "padding:6px 12px;border-radius:10px;background:#7f1d1d;color:#ffffff;font-weight:800", "✕"), () => { ui.open = false; render(); }));
    panel.appendChild(head);
    // sekmeler
    const tabs = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:8px 10px;background:#0f172a");
    for (const [k, ic, t] of [["home", "🏘️", "Köylerim"], ["log", "📜", "Günlük"], ["set", "⚙️", "Ayarlar"]]) {
      const on = ui.view === k || (k === "home" && ["vil", "plan", "troops", "exp", "atk", "atkedit", "stats", "map", "lists", "book"].indexOf(ui.view) >= 0);
      const b = el("div", "text-align:center;padding:7px 2px;border-radius:12px;font-weight:700;font-size:11px;color:" + (on ? "#0b1220" : "#cbd5e1") + ";background:" + (on ? "#38bdf8" : "#1e293b"));
      b.appendChild(el("div", "font-size:17px", ic)); b.appendChild(el("div", null, t));
      tabs.appendChild(tap(b, () => { ui.view = k; if (k === "home") ui.vdid = null; render(); }));
    }
    panel.appendChild(tabs);
    const body = el("div", "flex:1;overflow:auto;padding:10px 12px 14px;min-height:0;-webkit-overflow-scrolling:touch");
    panel.appendChild(body);
    if (!DB.run.setupDone) ui.view = "setup";
    const vk = ui.view + ":" + (ui.vdid || ""), top0 = ui.scr && ui.scr.k === vk ? ui.scr.y : 0;
    ({ setup: viewSetup, atk: viewAtk, atkedit: viewAtkEdit, stats: viewStats, book: viewBook, news: viewNews, map: viewMap, home: viewHome, vil: viewVdet, log: viewLog, set: viewSettings, plan: viewPlan, troops: viewTroops, exp: viewExp, find: viewFind, lists: viewLists }[ui.view] || viewHome)(body);
    body.scrollTop = top0; ui.scr = { k: vk, y: top0 }; body.addEventListener("scroll", () => { ui.scr = { k: vk, y: body.scrollTop }; }, { passive: true });
    uiSave(); renderBubble();
  }

  function viewHome(b) {
    const c = cfg(), st = status();
    const card = el("div", C.card + ";background:linear-gradient(135deg,#0f2a44,#111c33)");
    const top = el("div", "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px");
    top.appendChild(pill({ run: "ÇALIŞIYOR", wait: "BEKLİYOR", stop: "DURUYOR", other: "BAŞKA SEKME" }[st.code] || "?", { run: "#15803d", wait: "#b45309", stop: "#475569", other: "#334155" }[st.code] || "#7f1d1d"));
    if (c.observer) top.appendChild(pill("GÖZLEM MODU", "#6d28d9"));
    if (c.bgScan) top.appendChild(pill("ARKA PLAN OKUMA", "#0369a1"));
    card.appendChild(top);
    card.appendChild(el("div", "font-size:13px;color:#cbd5e1", lastSay || st.text));
    const v = DB.villages[DB.activeDid] || {};
    { const A = DB.run.attacks || {}; const ks = Object.keys(A); if (c.atkOn && ks.length) card.appendChild(el("div", "font-size:13px;font-weight:800;color:#fecaca;background:#7f1d1d;border-radius:10px;padding:8px 10px;margin-top:8px", "⚠️ SALDIRI: " + ks.map((d) => (A[d].name || (DB.villages[d] || {}).name || d) + (A[d].arrive ? " (" + clock(A[d].arrive) + ")" : "")).join(", "))); }
    if (window.Notification && Notification.permission === "default" && c.atkOn) card.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-top:8px", "🔔 Saldırı bildirimine izin ver"), () => { try { Notification.requestPermission().then(() => render()); } catch (e) {} }));
    if (DB.run.ptsFree > 0 && cfg().ptsMode === "yok") card.appendChild(el("div", "font-size:14px;font-weight:700;color:#fde68a;background:#0f2a44;border-radius:10px;padding:8px 10px;margin-top:8px", "⭐ Kahramanda " + DB.run.ptsFree + " boş puan var. Oyunda kahraman resmi → Özellikler, elinle dağıt"));
    { const h = DB.run.hero; if (h) card.appendChild(el("div", "font-size:12px;color:#fde68a;margin-top:6px", "🦸 Kahraman: " + (h.dead ? "ölü" + (DB.run.reviveNote ? " · " + DB.run.reviveNote : "") : h.home ? "evde" : "yolda") + (h.health != null ? " · can %" + h.health : "") + (h.adv ? " · " + h.adv + " macera" : "") + (DB.run.advNote ? " · " + DB.run.advNote : ""))); }
    { const cpa = cpDailyAll(), cp = DB.run.cp; if (cpa) card.appendChild(el("div", "font-size:12px;color:#c4b5fd;margin-top:6px", "🏛️ Kültür puanı ~" + fmtN(Math.max(cpa, (cp && cp.day) || 0)) + "/gün" + (cp ? " · " + fmtN(cp.now) + " / " + fmtN(cp.need) + (cp.need > cp.now ? " (~" + dur(cpLeft() || 0) + ")" : " ✔") : ""))); }
    if (c.gfOn) card.appendChild(el("div", "font-size:12px;color:#a7f3d0;margin-top:6px", "📜 Gold Club: " + (DB.run.gfNote || "bekliyor") + (DB.run.gfNext ? " · sonraki " + clock(DB.run.gfNext) : "")));
    { const tt = topText(); if (tt) card.appendChild(el("div", "font-size:12px;color:#fcd34d;margin-top:6px;white-space:pre-line", tt.join("\n"))); }
    if (c.orOn) { const rl = (DB.run.raidLog || []).filter((x) => x.t > now() - 3600000).length; card.appendChild(el("div", "font-size:12px;color:#a7f3d0;margin-top:6px", "🏹 Son 1 saatte " + rl + " vaha yağması · " + Object.keys(OAS.list).length + " vaha biliniyor" + (DB.run.huntSum ? " · avdan heybeye ~" + fmtN(DB.run.huntSum) + " kaynak" : ""))); }
    if (c.instOn || c.npcOn) { const gd = gday(); card.appendChild(el("div", "font-size:12px;color:#fde68a;margin-top:6px", "🪙 Bugün altın: " + (gd.inst || 0) + "/" + c.instMaxPerDay + " bitirme · " + (gd.npc || 0) + "/" + c.npcMaxPerDay + " NPC")); }
    if (v.name) card.appendChild(el("div", "font-size:12px;color:#94a3b8;margin-top:6px", "Açık köy: " + v.name + (v.x != null ? " (" + v.x + "|" + v.y + ")" : "")));
    if (now() - (DB.run.twoAt || 0) < 20 * MIN) card.insertBefore(el("div", "font-size:13px;font-weight:800;color:#fecaca;background:#7f1d1d;border-radius:10px;padding:9px 11px;margin-bottom:8px", "⚠️ Başka cihazda da bu hesapta Betty çalışıyor. Birini durdur, yoksa birbirlerinin yağma listesini siliyorlar."), card.firstChild);
    b.appendChild(card);
    try { prepCard(b); } catch (e) { /* yok */ }
    b.appendChild(btn(c.running ? "⏸ DURDUR" : "▶ BAŞLAT", c.running ? "linear-gradient(#f59e0b,#b45309)" : "linear-gradient(#22c55e,#15803d)", () => {
      // 7.11.25: kendi kendine başlamasın: başlatmak için onay iste, en güncel durumu oku
      const on = !!(load().cfg || {}).running;
      if (!on && !confirm("Betty başlatılsın mı?\n\nBu cihazda Betty çalışmaya başlayacak.")) return;
      setCfg("running", !on);
      if (!on) { SCAN1 = false; try { sessionStorage.removeItem("betty7scan"); } catch (e) { /* yok */ } takeLock(); mutate((d) => { d.run.round = {}; }); log("ok", "Betty başlatıldı (BAŞLAT düğmesi)"); }
      else log("info", "Betty durduruldu");
      render();
    }));
    if (!haveLockCached) b.appendChild(btn("Bu sekmede çalıştır", "#1d4ed8", () => { takeLock(); haveLockCached = true; render(); }, "margin-top:8px"));
    { const T = foundCount(), S = el("div", C.card + ";margin-top:10px"), going = scanBusy || (c.running && scanLeft());
      S.appendChild(el("div", "font-weight:800;font-size:15px", "🔎 Ara ve yolla"));
      S.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 0 8px", going ? "Aranıyor… " + (OAS.job ? "%" + Math.round(OAS.job.i * 100 / Math.max(1, OAS.job.pts.length)) : "") : OAS.at ? "Son arama " + clock(OAS.at) + " · " + orR() + " kare" : "Henüz arama yapılmadı"));
      if (c.running && glMode()) { const ns = Object.keys(DB.villages).filter((d) => DB.villages[d].raidOn).map((d) => (DB.villages[d].name || d) + " " + idleOf(d)).join(", "), nx = DB.run.glNext || 0;
        S.appendChild(el("div", "font-size:12px;color:#fde68a;margin:0 0 8px", (job() && job().type === "glist" ? "📜 Tur sürüyor: listeler yapılıyor" : nx > now() ? "⏭ Sonraki tur en erken " + clock(nx) : "⏭ Asker dönünce tur hemen başlar") + " · evdeki yağma askeri: " + ns)); }
      const g = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:8px");
      for (const [t, n, k] of [["🌳 Boş vaha", T.oas, "oas"], ["🕵️ İnaktif oyuncu", T.ina, "inact"]]) { const q = el("div", "padding:10px 4px;border-radius:12px;background:#1e293b;text-align:center"); q.appendChild(el("div", "font-size:20px;font-weight:800", String(n))); q.appendChild(el("div", "font-size:12px", t + " ›")); g.appendChild(tap(q, () => { ui.back = "home"; ui.view = "lists"; ui.lt = k; render(); })); }
      S.appendChild(g);
      const kim = c.orOn && c.inOn ? 0 : c.orOn ? 1 : c.inOn ? 2 : -1;
      if (truce()) S.appendChild(el("div", "font-size:12px;font-weight:700;color:#dbeafe;background:#1e3a8a;border-radius:10px;padding:8px 10px;margin:0 0 8px", "🕊️ Ateşkes: " + dm(truce().from) + " – " + dm(truce().to) + (now() < truce().from ? ". O zamana kadar yağma sürüyor, varışı ateşkese kalacak hedefe asker gitmez." : ". Yağma duruyor, inşaat ve asker sürüyor. Bitince Betty kendisi başlar.")));
      for (const [ina, t] of [[false, "Vahalara"], [true, "Oyunculara"]]) if (stopped(ina)) S.appendChild(tap(el("div", "font-size:12px;font-weight:700;color:#fecaca;background:#7f1d1d;border-radius:10px;padding:8px 10px;margin:0 0 8px", "🛑 " + t + " asker gitmiyor: kayıp kazancı geçti. " + clock(DB.run[ina ? "stopP" : "stopO"]) + "'de yeniden açılır. Şimdi açmak için dokun."), () => { if (!confirm(t + " yağma yeniden açılsın mı? Son yağmalarda zarar ediyordu.")) return; mutate((d) => { d.run[ina ? "stopP" : "stopO"] = 0; }); render(); }));
      S.appendChild(el("div", "font-size:12px;color:#cbd5e1;margin:0 0 6px", "Asker kime gitsin?"));
      const g2 = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:8px");
      [["İkisine de", true, true], ["Sadece vaha", true, false], ["Sadece oyuncu", false, true]].forEach(([t, o, i], x) => g2.appendChild(tap(el("div", "padding:10px 2px;border-radius:12px;text-align:center;font-size:12px;font-weight:700;background:" + (kim === x ? "#15803d" : "#1e293b"), (kim === x ? "✓ " : "") + t), () => { if (kim === x) return; setCfg("orOn", o); setCfg("inOn", i); mutate((d) => { d.run.bgRaidBad = 0; if (i) d.run.inaForce = 1; d.run.glNext = 0; for (const id in d.villages) d.villages[id].raidNext = 0; }); log("info", "🎯 Yağma hedefi: " + t); render(); })));
      S.appendChild(g2);
      S.appendChild(btn(going ? "Aranıyor…" : c.running ? "🔎 Şimdi ara, sonra hepsine yolla" : "🔎 Şimdi ara", "#1d4ed8", () => {
        if (going) return; if (!Object.values(DB.villages).some((x) => x.raidOn && x.x != null)) { alert("Önce en az bir köyde yağmayı aç."); return; }
        if (c.running) { scanAsk(); render(); } else scanDirect();
      }));
      { const m = man(), t = m && m.st === "scan" ? "✋ Aranıyor, bitince liste açılacak…" : m && m.st === "pick" ? "✋ Listeye dön (" + Object.keys(m.on || {}).length + " seçili)" : m ? "✋ Seçtiklerine gönderiliyor…" : "✋ Ara, ben seçip göndereyim";
        S.appendChild(btn(t, "#15803d", () => { const q = man(); if (q && q.st === "pick") { ui.back = "home"; ui.view = "lists"; render(); } else if (!q) manStart(); }, "margin-top:8px")); }
      if (!c.running) S.appendChild(el("div", "font-size:11px;color:#64748b;margin-top:6px", "Betty duruyor: sadece arar. Asker yollaması için BAŞLAT'a bas."));
      b.appendChild(S); }
    { const g3 = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px"); const na = atkPlans().filter((p) => p.status === "new" || p.status === "wait").length;
      for (const [t, v1] of [["⚔️ Saldırı" + (na ? " (" + na + ")" : ""), "atk"], ["📊 Yağma raporu", "stats"], ["🗺️ Harita", "map"]]) g3.appendChild(tap(el("div", "padding:10px 4px;border-radius:12px;background:#1e293b;text-align:center;font-size:12px;font-weight:700", t), () => { ui.view = v1; render(); }));
      b.appendChild(g3); }
    if (c.groupOn) { const RD = DB.run.round || {}; b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:8px 4px 0", RD.on ? "🕐 Tur " + (RD.n || 1) + " sürüyor: işler sırayla yapılıyor" : RD.next ? "🕐 Sonraki tur " + clock(RD.next) + " (aradaki işler o zaman birlikte yapılır)" : "🕐 Toplu tur açık")); }
    b.appendChild(sec("KÖYLERİM"));
    const order = (DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)).filter((d) => DB.villages[d]);
    if (!order.length) b.appendChild(el("div", "font-size:12px;color:#64748b;margin:0 4px", "Henüz köy okunmadı. Oyunda köyünü bir kez aç."));
    for (const did of order) b.appendChild(miniCard(did, DB.villages[did]));
    b.appendChild(el("div", "font-size:11px;color:#64748b;text-align:center;margin:-2px 0 10px", "Köyün adına bas → o köyün bütün ayarları"));
    b.appendChild(acc("jobs", "🕐", "Sıradaki işler", "Betty'nin hangi işi ne zaman yapacağı", (box) => {
      const list = TASKS.filter((t) => t.enabled());
      if (!list.length) box.appendChild(el("div", "font-size:12px;color:#64748b", "Açık iş yok."));
      for (const t of list) { const d = t.due(); box.appendChild(el("div", "display:flex;justify-content:space-between;font-size:12px;padding:5px 0;border-bottom:1px solid #1e293b", "")).append(el("span", null, t.name), el("b", null, d === Infinity ? "—" : d <= now() ? "şimdi" : clock(d))); }
    }));
  }

  // 7.12: açılır kutu: kapalıyken altında şu anki durum yazar
  function acc(key, ic, title, summary, fill) {
    ui.acc = ui.acc || {};
    const box = el("div", "background:#111c33;border:1px solid #1e3a5f;border-radius:14px;margin-bottom:10px;overflow:hidden");
    const h = el("div", "display:flex;align-items:center;gap:12px;padding:12px 14px");
    h.appendChild(el("div", "font-size:20px;flex:none", ic));
    const t = el("div", "flex:1;min-width:0"); t.appendChild(el("div", "font-weight:800;font-size:14px", title)); if (summary) t.appendChild(el("div", "font-size:12px;color:#94a3b8;margin-top:2px", summary));
    h.appendChild(t); h.appendChild(el("div", "flex:none;color:#64748b;font-size:18px", ui.acc[key] ? "⌄" : "›"));
    box.appendChild(tap(h, () => { ui.acc[key] = !ui.acc[key]; render(); }));
    if (ui.acc[key]) { const body = el("div", "border-top:1px solid #1e293b;padding:6px 14px 10px"); box.appendChild(body); try { fill(body); } catch (e) { body.appendChild(el("div", "font-size:12px;color:#fca5a5", "Hata: " + e.message)); } }
    return box;
  }
  // 7.12: köy kartı (ana ekran): özet + hızlı aç/kapa
  function miniCard(did, v) {
    const card = el("div", C.card);
    const h = el("div", "display:flex;align-items:center;gap:8px");
    const nm = el("div", "flex:1;min-width:0;font-weight:800;font-size:15px", (did === DB.activeDid ? "▶ " : "") + (v.name || did));
    if (v.x != null) nm.appendChild(el("span", "font-weight:600;color:#94a3b8;font-size:12px", "  (" + v.x + "|" + v.y + ")" + (cfg().hubDid === did ? " · 👑 Başkent" : "")));
    h.appendChild(tap(nm, () => { ui.vdid = did; ui.view = "vil"; render(); }));
    if (did !== DB.activeDid && did !== "tek") h.appendChild(tap(el("div", "flex:none;padding:6px 12px;border-radius:10px;background:#1d4ed8;color:#fff;font-weight:700;font-size:12px", "GİT"), () => { nav("/dorf1.php?newdid=" + did); }));
    card.appendChild(h);
    const q = (v.queue || []).filter((x) => !x.ends || x.ends > now());
    const lines = [];
    lines.push("🏗️ " + (q.length ? q.map((x) => x.name + (x.lv ? " " + x.lv : "") + (x.ends ? " · " + clock(x.ends) + " biter" : "")).join(", ") : planOf(v) === "kapali" ? "inşaat kapalı" : "inşaat sırası boş"));
    const ag = activeGoal(v); if (ag || v.trainNote) lines.push("⚔️ " + (ag ? uName(ag.u) + (ag.n ? " " + (ag.done || 0) + "/" + ag.n : " · sürekli") : "") + (v.trainNote ? (ag ? " · " : "") + v.trainNote : ""));
    if (v.raidOn) { const rl = (DB.run.raidLog || []).filter((x) => x.t > now() - 3600000 && x.did === did).length; lines.push("🏹 Yağma açık" + (rl ? " · son 1 saatte " + rl + " sefer" : "")); }
    card.appendChild(el("div", "font-size:12px;color:#94a3b8;margin-top:4px;white-space:pre-line;line-height:1.45", lines.join("\n")));
    const qs = el("div", "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:10px");
    const T = (ic, t, on, fn) => { const x = el("div", "text-align:center;border-radius:12px;padding:7px 2px;font-size:11px;font-weight:700;" + (on ? "background:#14532d;color:#86efac;border:1px solid #166534" : "background:#1e293b;color:#64748b;border:1px solid #334155")); x.appendChild(el("div", "font-size:17px", ic)); x.appendChild(el("div", null, t)); return tap(x, fn); };
    const bOn = planOf(v) !== "kapali";
    qs.appendChild(T("🏗️", "İnşaat", bOn, () => { if (bOn && !confirm((v.name || did) + ": inşaat kapatılsın mı?")) return; vset(did, (o) => { if (bOn) { o.planPrev = o.plan; o.plan = "kapali"; } else { o.plan = o.planPrev && PLANS[o.planPrev] && o.planPrev !== "kapali" ? o.planPrev : "oto"; } o.buildNext = 0; }); log("info", (v.name || did) + ": inşaat " + (bOn ? "kapatıldı" : "açıldı")); render(); }));
    qs.appendChild(T("🏹", "Yağma", !!v.raidOn, () => { if (v.raidOn && !confirm((v.name || did) + ": yağma kapatılsın mı?")) return; vset(did, (o) => { o.raidOn = !o.raidOn; o.raidNext = 0; }); log("info", (v.name || did) + ": yağma " + (v.raidOn ? "kapatıldı" : "açıldı")); render(); }));
    qs.appendChild(T("⚔️", "Asker", !v.trainOff, () => { if (!v.trainOff && !confirm((v.name || did) + ": asker eğitimi kapatılsın mı?")) return; vset(did, (o) => { o.trainOff = !o.trainOff; o.trainNext = 0; }); log("info", (v.name || did) + ": asker eğitimi " + (v.trainOff ? "açıldı" : "kapatıldı")); render(); }));
    qs.appendChild(T("🛒", "Pazar", !v.shipOff, () => { if (!v.shipOff && !confirm((v.name || did) + ": kaynak gönderme kapatılsın mı?")) return; vset(did, (o) => { o.shipOff = !o.shipOff; o.shipNext = 0; }); log("info", (v.name || did) + ": kaynak gönderme " + (v.shipOff ? "açıldı" : "kapatıldı")); render(); }));
    card.appendChild(qs);
    return card;
  }
  // 7.12: köy sayfası: özet kutusu + konu konu açılır kutular
  function viewVdet(b) {
    const did = ui.vdid; const v = DB.villages[did];
    if (!v) { ui.view = "home"; return viewHome(b); }
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;color:#e2e8f0;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Köylerim"), () => { ui.view = "home"; ui.vdid = null; render(); }));
    b.appendChild(miniCard(did, v));
    const pk = planOf(v);
    b.appendChild(acc("v_b_" + did, "🏗️", "İnşaat", "Plan: " + planName(v), (box) => {
      box.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:4px 0 8px;line-height:1.4", PLANS[pk].desc || ""));
      if (v.buildNote) box.appendChild(el("div", "font-size:12px;color:#fbbf24;margin-bottom:8px", v.buildNote));
      box.appendChild(btn("Planı gör ve değiştir", "#6d28d9", () => { ui.view = "plan"; render(); }));
    }));
    b.appendChild(acc("v_r_" + did, "🏹", "Yağma", v.raidOn ? "Açık · ilk sefer " + cfg().orEmpty + " asker, en az " + cfg().orMin : "Kapalı", (box) => {
      box.appendChild(row("Bu köyden boş vahalara yağma yap", v.raidOn ? "AÇIK" : "KAPALI", v.raidOn ? "#16a34a" : "#475569", () => { vset(did, (o) => { o.raidOn = !o.raidOn; o.raidNext = 0; }); render(); }, "Sadece içinde hayvan olmayan ve kimsenin almadığı vahalara gider."));
      box.appendChild(btn("📋 Hedef listeleri", "#0369a1", () => { ui.back = "vil"; ui.view = "lists"; render(); }));
      box.appendChild(el("div", "font-size:11px;color:#64748b;margin-top:6px", "Asker sayıları bütün köyler için Ayarlar → Yağma'dan."));
    }));
    const ag = activeGoal(v);
    b.appendChild(acc("v_t_" + did, "⚔️", "Asker eğitimi", v.trainOff ? "Bu köyde kapalı" : ag ? "Hedef: " + uName(ag.u) + (ag.n ? " " + (ag.done || 0) + "/" + ag.n : " · sürekli") : "Hedef yok", (box) => {
      box.appendChild(row("Bu köyde asker eğit", v.trainOff ? "KAPALI" : "AÇIK", v.trainOff ? "#475569" : "#16a34a", () => { vset(did, (o) => { o.trainOff = !o.trainOff; o.trainNext = 0; }); render(); }, "Kapalıysa bu köyde hiç asker basılmaz."));
      box.appendChild(btn("Asker hedeflerini gör ve değiştir", "#c2410c", () => { ui.view = "troops"; render(); }));
    }));
    const hub = cfg().hubDid;
    b.appendChild(acc("v_m_" + did, "🛒", "Pazar ve gönderme", hub === did ? "Bu köy başkent: diğer köyler buraya gönderir" : v.shipOff ? "Gönderme kapalı" : (shipTarget(v, did) ? "Fazlası → " + ((DB.villages[shipTarget(v, did)] || {}).name || "?") : "Hedef seçilmedi"), (box) => {
      box.appendChild(row("Bu köy başkent (bütün köyler buna çalışır)", hub === did ? "EVET" : "HAYIR", hub === did ? "#16a34a" : "#475569", () => { setCfg("hubDid", hub === did ? "" : did); log("info", hub === did ? "Başkent seçimi kaldırıldı" : (v.name || did) + " başkent seçildi"); render(); }, "Başkent seçilince diğer köyler fazla kaynağı buraya yollar."));
      box.appendChild(row("Bu köyden fazla kaynağı gönder", v.shipOff ? "KAPALI" : "AÇIK", v.shipOff ? "#475569" : "#16a34a", () => { vset(did, (o) => { o.shipOff = !o.shipOff; o.shipNext = 0; }); render(); }, "Kendi işini yapar, artanı başkente (ya da seçtiğin köye) yollar."));
      box.appendChild(btn("Gönderme, rota ve genişleme ayrıntıları", "#15803d", () => { ui.view = "exp"; render(); }));
    }));
    b.appendChild(acc("v_i_" + did, "ℹ️", "Köy bilgisi", (v.stock ? "Depo " + fmtN(v.stock.wh) + " · Ambar " + fmtN(v.stock.gr) + (v.stock.free != null ? " · boş tahıl " + fmtN(v.stock.free) : "") : "Henüz okunmadı"), (box) => { box.appendChild(villageCard(did, v)); }));
  }

  function villageCard(did, v) {
    const card = el("div", C.card);
    const h = el("div", "display:flex;align-items:center;gap:8px");
    h.appendChild(el("div", "flex:1;font-weight:800;font-size:14px", (did === DB.activeDid ? "▶ " : "") + (v.name || did) + (v.x != null ? " (" + v.x + "|" + v.y + ")" : "")));
    if (did !== DB.activeDid && did !== "tek") h.appendChild(tap(el("div", "padding:6px 12px;border-radius:10px;background:#1d4ed8;font-weight:700;font-size:12px", "GİT"), () => { nav("/dorf1.php?newdid=" + did); }));
    card.appendChild(h);
    const pk = planOf(v);
    const pr = el("div", "display:flex;align-items:center;gap:8px;margin-top:8px");
    pr.appendChild(el("div", "flex:1;min-width:0;font-size:12px;color:#c4b5fd", "📋 " + planName(v) + (v.buildNote && pk !== "kapali" ? "\n" + v.buildNote : "")));
    pr.firstChild.style.whiteSpace = "pre-line";
    pr.appendChild(tap(el("div", "flex:none;padding:6px 12px;border-radius:10px;background:#6d28d9;font-weight:700;font-size:12px", "PLAN"), () => { ui.view = "plan"; ui.vdid = did; render(); }));
    card.appendChild(pr);
    const ag = activeGoal(v);
    const pr2 = el("div", "display:flex;align-items:center;gap:8px;margin-top:6px");
    pr2.appendChild(el("div", "flex:1;min-width:0;font-size:12px;color:#fdba74;white-space:pre-line", "⚔️ " + (ag ? uName(ag.u) + " " + (ag.n ? (ag.done || 0) + "/" + ag.n : (ag.done || 0) + " · sürekli") : "asker hedefi yok") + (v.trainNote ? "\n" + v.trainNote : "")));
    pr2.appendChild(tap(el("div", "flex:none;padding:6px 10px;border-radius:10px;background:#c2410c;font-weight:700;font-size:12px", "ASKER"), () => { ui.view = "troops"; ui.vdid = did; render(); }));
    pr2.appendChild(tap(el("div", "flex:none;padding:6px 10px;border-radius:10px;background:#15803d;font-weight:700;font-size:12px", "GENİŞLE"), () => { ui.view = "exp"; ui.vdid = did; render(); }));
    pr2.appendChild(tap(el("div", "flex:none;padding:6px 10px;border-radius:10px;background:#0f766e;font-weight:700;font-size:12px", "↻"), () => { vset(did, (o) => { o.buildNext = 0; o.trainNext = 0; o.resNext = 0; o.smithNext = 0; o.instNext = 0; o.npcNext = 0; o.skip = {}; }); log("info", (v.name || did) + ": bekleme notları sıfırlandı"); render(); }));
    card.appendChild(pr2);
    if (v.stock) {
      const s = v.stock;
      const g = el("div", "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:8px");
      for (let i = 0; i < 4; i++) {
        const cap = i < 3 ? s.wh : s.gr;
        const c = el("div", "font-size:11px;color:#cbd5e1");
        c.appendChild(el("div", "color:#94a3b8", RES_TR[i]));
        c.appendChild(el("div", "font-weight:700", fmtN(s.res[i])));
        c.appendChild(bar(s.res[i], cap, RES_COL[i]));
        if (s.prod) c.appendChild(el("div", "color:#4ade80;margin-top:2px", "+" + fmtN(s.prod[i]) + "/sa"));
        g.appendChild(c);
      }
      card.appendChild(g);
      card.appendChild(el("div", "font-size:11px;color:#64748b;margin-top:6px", "Depo " + fmtN(s.wh) + " · Ambar " + fmtN(s.gr) + (s.free != null ? " · Boş tahıl " + fmtN(s.free) : "") + " · " + (v.stockAt ? stamp(v.stockAt) : "")));
    } else card.appendChild(el("div", "font-size:12px;color:#64748b;margin-top:6px", "Henüz okunmadı. Bu köyü bir kez aç."));
    const q = (v.queue || []).filter((x) => !x.ends || x.ends > now());
    if (q.length) {
      card.appendChild(el("div", "font-size:12px;color:#fbbf24;margin-top:8px;font-weight:700", "🔨 İnşaat"));
      for (const x of q) card.appendChild(el("div", "font-size:12px;color:#e2e8f0", "• " + x.name + (x.lv ? " → " + x.lv : "") + (x.ends ? "  (" + dur(x.ends - now()) + ", " + clock(x.ends) + ")" : "")));
    }
    if (v.fields) {
      const by = { 1: [], 2: [], 3: [], 4: [] };
      for (const id in v.fields) { const f = v.fields[id]; if (by[f.gid]) by[f.gid].push(f.lv + (f.uc ? "↑" : "")); }
      const t = [1, 2, 3, 4].map((g) => RES_TR[g - 1] + ": " + (by[g].sort((a, b) => parseInt(a) - parseInt(b)).join(" ") || "-")).join(NL);
      card.appendChild(el("div", "font-size:12px;color:#fde68a;margin-top:8px;font-weight:700", "🌾 Tarlalar"));
      card.appendChild(el("div", "font-size:12px;color:#e2e8f0;white-space:pre-line", t));
    }
    if (v.slots) {
      const items = Object.values(v.slots).filter((x) => x.gid).sort((a, b) => b.lv - a.lv).map((x) => bname(x.gid) + " " + x.lv + (x.uc ? "↑" : ""));
      const empty = Object.values(v.slots).filter((x) => !x.gid).length;
      card.appendChild(el("div", "font-size:12px;color:#a5f3fc;margin-top:8px;font-weight:700", "🏛️ Binalar" + (empty ? " · " + empty + " boş yuva" : "")));
      card.appendChild(el("div", "font-size:12px;color:#e2e8f0", items.join(" · ") || "-"));
    }
    return card;
  }
  function viewVillages(b) {
    const order = (DB.order && DB.order.length ? DB.order : Object.keys(DB.villages)).filter((d) => DB.villages[d]);
    if (!order.length) { b.appendChild(el("div", "font-size:13px;color:#94a3b8", "Henüz köy okunmadı.")); return; }
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 10px", order.length + " köy · " + HOST + ". Tarlalar için köyün kaynak sayfasını, binalar için köy merkezini bir kez açman yeter."));
    for (const did of order) b.appendChild(villageCard(did, DB.villages[did]));
  }

  function viewPlan(b) {
    const did = ui.vdid; const v = DB.villages[did];
    if (!v) { ui.view = "vil"; return viewVillages(b); }
    const pk = planOf(v);
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Geri"), () => { ui.view = "vil"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", (v.name || did) + (v.x != null ? " (" + v.x + "|" + v.y + ")" : "")));
    if (v.buildNote) b.appendChild(el("div", "font-size:12px;color:#fbbf24;margin:0 4px 8px", v.buildNote));
    b.appendChild(row("Başkent (tarlalar 20'ye kadar)", v.capital ? "EVET" : "HAYIR", v.capital ? "#16a34a" : "#475569", () => { vset(did, (o) => { o.capital = !o.capital; }); render(); }));
    b.appendChild(sec("PLAN SEÇ"));
    const raw = PLANS[v.plan] ? v.plan : "kapali", old = PLAN_MORE.indexOf(raw) >= 0;
    if (old) b.appendChild(el("div", "font-size:12px;color:#fcd34d;margin:0 4px 8px", "Şu an seçili: " + PLANS[raw].name + (raw === "kapali" ? "" : " (eski planlardan). İstersen Baştan sona'ya geç.")));
    for (const k of PLAN_MAIN.concat(ui.planMore ? PLAN_MORE : [])) {
      if (k === "liste") b.appendChild(sec("DİĞER PLANLAR"));
      const on = raw === k;
      const c = el("div", "padding:11px 13px;margin-bottom:7px;border-radius:14px;background:" + (on ? "#14532d" : "#111c33") + ";border:2px solid " + (on ? "#22c55e" : "#1e3a5f"));
      c.appendChild(el("div", "font-weight:800;font-size:13px", (on ? "✔ " : "") + PLANS[k].name));
      c.appendChild(el("div", "font-size:11px;color:#cbd5e1;margin-top:3px", PLANS[k].desc));
      if (k === "oto") c.appendChild(el("div", "font-size:12px;font-weight:700;color:#fde68a;margin-top:5px", "Bu köy için şu anki aşama: " + STAGE[stageOf(v)]));
      b.appendChild(tap(c, () => { if (!on) { vset(did, (o) => { o.plan = k; o.buildNext = 0; o.buildNote = ""; if (k === "askertarla") { o.turn = "tarla"; o.trainNext = 0; } }); log("info", (v.name || did) + ": plan " + PLANS[k].name); render(); } }));
    }
    b.appendChild(tap(el("div", "text-align:center;font-size:12px;color:#94a3b8;padding:8px;margin-bottom:4px", ui.planMore ? "Diğer planları gizle ▴" : "Diğer planlar (kendi listem, eskiler) ▾"), () => { ui.planMore = !ui.planMore; render(); }));
    if (pk === "liste") {
      b.appendChild(sec("KENDİ LİSTEM"));
      const L = v.list || [];
      const label = (st) => st[0] === "f" ? ({ nc: "Tahıl hariç tarlalar", r: "Tahıl tarlaları" }[st[2]] || "Tüm tarlalar") + " → " + st[1] : st[0] === "bm" ? bname(st[1]) + " ×" + st[3] + " → " + st[2] : st[0] === "kp" ? "En çok kültür puanı" : bname(st[1]) + " → " + st[2];
      L.forEach((st, i) => {
        const r = el("div", "display:flex;align-items:center;gap:6px;padding:8px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f;font-size:13px");
        r.appendChild(el("div", "flex:1", (i + 1) + ". " + label(st)));
        if (i > 0) r.appendChild(tap(el("div", "padding:5px 9px;border-radius:8px;background:#334155", "▲"), () => { vset(did, (o) => { const t = o.list[i]; o.list[i] = o.list[i - 1]; o.list[i - 1] = t; }); render(); }));
        r.appendChild(tap(el("div", "padding:5px 9px;border-radius:8px;background:#7f1d1d", "✕"), () => { vset(did, (o) => { o.list.splice(i, 1); }); render(); }));
        b.appendChild(r);
      });
      const addStep = (st) => { vset(did, (o) => { o.list = o.list || []; o.list.push(st); }); render(); };
      const askLv = (t, d) => { const a = prompt(t + " — hangi seviyeye?", d || "5"); return a != null && /^\d+$/.test(a.trim()) ? +a.trim() : null; };
      const g2 = el("div", "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-top:6px");
      g2.appendChild(btn("+ Tüm tarlalar", "#065f46", () => { const l = askLv("Tüm tarlalar"); if (l) addStep(["f", l]); }));
      g2.appendChild(btn("+ Tahıl hariç", "#065f46", () => { const l = askLv("Tahıl hariç tarlalar"); if (l) addStep(["f", l, "nc"]); }));
      g2.appendChild(btn("+ Tahıl tarlaları", "#065f46", () => { const l = askLv("Tahıl tarlaları"); if (l) addStep(["f", l, "r"]); }));
      g2.appendChild(btn("+ En çok KP", "#6d28d9", () => addStep(["kp"])));
      b.appendChild(g2);
      b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:10px 4px 6px", "Bina ekle (dokun, sonra seviye yaz):"));
      const g3 = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px");
      for (const g of BUILDABLE) g3.appendChild(tap(el("div", "padding:8px 4px;border-radius:10px;background:#1e293b;text-align:center;font-size:11px;font-weight:700;overflow-wrap:anywhere", bname(g)), () => {
        if (BD[g].multi) { const l = askLv(bname(g), "10"); if (!l) return; const a = prompt("Kaç tane? (1 = en büyüğü, 99 = boş yuvaların hepsi)", "1"); if (a != null && /^\d+$/.test(a.trim())) addStep(["bm", g, l, +a.trim()]); }
        else { const l = askLv(bname(g)); if (l) addStep(["b", g, l]); }
      }));
      b.appendChild(g3);
    }
    if (pk !== "kapali") {
      b.appendChild(sec("SIRADAKİ İŞLER (önizleme)"));
      if (!v.fields || !v.slots) b.appendChild(el("div", "font-size:12px;color:#fbbf24;margin:0 4px 8px", "Tam önizleme için bu köyün kaynak sayfasını ve köy merkezini bir kez aç."));
      const pv = previewPlan(v, 8);
      if (!pv.length) b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px", "Yapılacak iş yok."));
      pv.forEach((t, i) => {
        const r = el("div", "padding:8px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
        r.appendChild(el("div", "font-size:13px;font-weight:700", (i + 1) + ". " + tName(t) + (t.why && t.why !== "plan" ? "  · " + t.why : "")));
        r.appendChild(el("div", "font-size:11px;color:#94a3b8;margin-top:2px", t.cost.map(fmtN).join(" / ") + " · " + dur(t.secs * 1000) + (t.cp ? " · +" + t.cp + " KP/gün" : "")));
        b.appendChild(r);
      });
    }
  }

  function viewTroops(b) {
    const did = ui.vdid; const v = DB.villages[did];
    if (!v) { ui.view = "vil"; return viewVillages(b); }
    b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin-bottom:8px", "‹ Geri"), () => { ui.view = "vil"; render(); }));
    b.appendChild(el("div", "font-weight:800;font-size:15px;margin:0 4px 4px", "⚔️ " + (v.name || did)));
    if (v.trainNote) b.appendChild(el("div", "font-size:12px;color:#fbbf24;margin:0 4px 8px", v.trainNote));
    b.appendChild(sec("ASKER HEDEFLERİ (sırayla)"));
    const G = goals(v);
    if (!G.length) b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 8px", "Hedef yok. Aşağıdan birlik seç."));
    G.forEach((g, i) => {
      const miss = UNITS[g.u] ? reqMissing(v, g.u) : [];
      const st = g.n && (g.done || 0) >= g.n ? "BİTTİ" : g.ratio && !goalOn(v, g) ? "oran dolu" : (g.after && unitCount(v, g.after.u) < g.after.n) ? "şart bekleniyor: " + unitCount(v, g.after.u) + " / " + g.after.n + " " + uName(g.after.u) : miss.length ? "bina bekliyor: " + miss.join(", ") : (v.needRes || {})[g.u] ? "araştırma bekliyor" : ((v.resWait || {})[g.u] > now()) ? "araştırılıyor" : "eğitimde";
      const r = el("div", "display:flex;align-items:center;gap:6px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
      const l = el("div", "flex:1;min-width:0");
      l.appendChild(el("div", "font-size:13px;font-weight:700", (i + 1) + ". " + uName(g.u) + " · " + (g.n ? (g.done || 0) + " / " + g.n : (g.done || 0) + " / sürekli")));
      l.appendChild(el("div", "font-size:11px;color:#94a3b8", (g.after ? "Şart: " + g.after.n + " " + uName(g.after.u) + " olunca · " : "") + (g.ratio ? "Oran: her " + g.ratio.per + " " + uName(g.ratio.of) + " için 1 (şu an " + unitCount(v, g.u) + " / " + Math.floor(unitCount(v, g.ratio.of) / g.ratio.per) + ") · " : "") + (starving(v) ? "tahıl eksi, eğitim durdu · " : "") + st));
      r.appendChild(l);
      r.appendChild(tap(el("div", "padding:6px 10px;border-radius:8px;background:#7f1d1d", "✕"), () => { vset(did, (o) => { o.goals.splice(i, 1); }); render(); }));
      b.appendChild(r);
    });
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:8px 4px 6px", tribe() ? "Hedef ekle (" + TRIBES[tribe()].n + "; dokun, sayı yaz; 0 = sürekli). Birden fazla hedef aynı anda açıksa sırayla, dengeli basar." : ""));
    const g3 = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px");
    for (const u of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) g3.appendChild(tap(el("div", "padding:8px 4px;border-radius:10px;background:#1e293b;text-align:center;font-size:11px;font-weight:700;overflow-wrap:anywhere", uName(u)), () => {
      const a = prompt(uName(u) + " — kaç tane? (0 = sürekli)", u === 4 ? "0" : "100");
      if (a == null || !/^\d+$/.test(a.trim())) return;
      const prev = goals(v).filter((x) => x.u !== u).slice(-1)[0];
      let after = null, ratio = null;
      const big = goals(v).filter((x) => x.u !== u && x.u <= 6).sort((a1, b1) => unitCount(v, b1.u) - unitCount(v, a1.u))[0];
      if (big && (u === 7 || u === 8 || prev)) {
        const r = prompt(uName(u) + " oranlı olsun mu?\nHer kaç " + uName(big.u) + " için 1 " + uName(u) + "? (0 = oran yok)", u === 7 ? "15" : u === 8 ? "25" : "0");
        if (r == null) return;
        if (/^\d+$/.test(r.trim()) && +r.trim() > 0) ratio = { of: big.u, per: +r.trim() };
      }
      if (prev && !ratio) {
        const w = prompt(uName(u) + " ne zaman başlasın?\nKöyde kaç " + uName(prev.u) + " olunca? (0 = hemen başlasın)", "0");
        if (w == null) return;
        if (/^\d+$/.test(w.trim()) && +w.trim() > 0) after = { u: prev.u, n: +w.trim() };
      }
      vset(did, (o) => { o.goals = o.goals || []; o.goals.push({ u, n: +a.trim(), done: 0, after, ratio }); o.trainNext = 0; o.buildNext = 0; }); render();
    }));
    b.appendChild(g3);
    b.appendChild(sec("🏹 VAHA YAĞMASI"));
    const rr = el("div", "display:flex;align-items:center;gap:8px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
    const near = v.x != null ? Object.values(OAS.list).filter((o) => o.free && dist(o, v) <= orR()) : [];
    const rl = el("div", "flex:1;min-width:0;font-size:12px;color:#cbd5e1;white-space:pre-line", (v.raidOn ? "Bu köyden yağma AÇIK" : "Bu köyden yağma kapalı") + "\n" + (near.length ? near.length + " boş vaha · " + near.filter((o) => !Object.keys(o.animals || {}).length).length + " hayvansız" : (OAS.at ? "Yarıçapta vaha yok" : "Henüz taranmadı")) + " · birlik: " + (raidUnit(v) ? uName(raidUnit(v)) : "OTO") + (v.raidNote ? "\n" + v.raidNote : "") + (cfg().orOn ? "" : "\n⚠ Ayarlar → Yağma → Vaha yağması kapalı"));
    rr.appendChild(rl);
    rr.appendChild(tap(el("div", "flex:none;padding:8px 12px;border-radius:10px;font-weight:700;font-size:12px;background:" + (v.raidOn ? "#16a34a" : "#475569"), v.raidOn ? "AÇIK" : "KAPALI"), () => { vset(did, (o) => { o.raidOn = !o.raidOn; o.raidNext = 0; }); if (!OAS.at) OAS.at = 0; log("info", (v.name || did) + ": vaha yağması " + (!v.raidOn ? "açık" : "kapalı")); render(); }));
    b.appendChild(rr);
    { const ru = el("div", "margin:0 0 8px"); ru.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 2px 4px", "Yağmaya giden birlik (bu köy):"));
      const cur = +v.raidU || 0;
      const ch = (t, on, fn) => tap(el("div", "display:inline-block;padding:6px 10px;margin:0 6px 6px 0;border-radius:10px;font-weight:700;font-size:12px;background:" + (on ? "#0369a1" : "#334155"), t), fn);
      ru.appendChild(ch("OTO", !cur, () => { vset(did, (o) => { o.raidU = 0; }); render(); }));
      for (let u = 1; u <= 6; u++) { const st = ustat(u); if (!st || !st.p) continue; ru.appendChild(ch(uName(u), cur === u, () => { vset(did, (o) => { o.raidU = u; }); log("info", (v.name || did) + ": yağma birliği " + uName(u)); render(); })); }
      b.appendChild(ru); }
    if (v.raidOn && OAS.at) b.appendChild(tap(el("div", "display:inline-block;padding:6px 12px;border-radius:10px;background:#334155;font-weight:700;font-size:12px;margin:0 0 8px", "🗺️ Vahaları şimdi yeniden tara"), () => { OAS.at = 0; saveOas(); log("info", "Vaha taraması sıraya alındı"); render(); }));
    b.appendChild(sec("🛡️ SALDIRIDA KAÇIŞ"));
    { const r2 = el("div", "display:flex;align-items:center;gap:8px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
      r2.appendChild(el("div", "flex:1;font-size:12px;color:#cbd5e1", v.evadeOff ? "Bu köyde askerler savunmada kalır" : "Saldırıda askerler kaçar, kaynak eğitime yatırılır"));
      r2.appendChild(tap(el("div", "flex:none;padding:8px 12px;border-radius:10px;font-weight:700;font-size:12px;background:" + (v.evadeOff ? "#475569" : "#16a34a"), v.evadeOff ? "KAPALI" : "AÇIK"), () => { vset(did, (o) => { o.evadeOff = !o.evadeOff; }); render(); }));
      b.appendChild(r2); }
    b.appendChild(sec("⚒️ DEMİRCİ GELİŞTİRMELERİ"));
    if (v.smithNote) b.appendChild(el("div", "font-size:12px;color:#fbbf24;margin:0 4px 6px", v.smithNote));
    (v.smithy || []).forEach((x, i) => {
      const r = el("div", "display:flex;align-items:center;gap:6px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111c33;border:1px solid #1e3a5f");
      r.appendChild(el("div", "flex:1;font-size:13px", uName(x.u) + " → " + x.to + (x.lv != null ? "  (şu an " + x.lv + ")" : "")));
      r.appendChild(tap(el("div", "padding:6px 10px;border-radius:8px;background:#7f1d1d", "✕"), () => { vset(did, (o) => { o.smithy.splice(i, 1); }); render(); }));
      b.appendChild(r);
    });
    const g4 = el("div", "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px");
    for (const u of [1, 2, 3, 4, 5, 6]) g4.appendChild(tap(el("div", "padding:8px 4px;border-radius:10px;background:#1e293b;text-align:center;font-size:11px;font-weight:700;overflow-wrap:anywhere", uName(u)), () => {
      const a = prompt(uName(u) + " — Demirci'de hangi seviyeye?", "10");
      if (a == null || !/^\d+$/.test(a.trim())) return;
      vset(did, (o) => { o.smithy = (o.smithy || []).filter((y) => y.u !== u); o.smithy.push({ u, to: +a.trim() }); o.smithNext = 0; }); render();
    }));
    b.appendChild(g4);
  }
  // 7.13.1: SAYFA TESTİ: Betty'nin kullandığı sayfaları arka planda açar (köy değiştirmez, tıklamaz), aradığı her şeyi bulabiliyor mu diye bakar
  async function pageTest() {
    if (ptBusy) return; ptBusy = true;
    const R = []; const ok = (good, txt) => R.push((good ? "✓ " : "✗ ") + txt);
    const get = async (u) => { try { const r = await fetch(u, { credentials: "same-origin", cache: "no-store" }); if (!r.ok) return null; return new DOMParser().parseFromString(await r.text(), "text/html"); } catch (e) { return null; } };
    const cnt = (o) => (o ? Object.keys(o).length : 0);
    log("info", "🔎 Sayfa testi başladı (köy değişmez, hiçbir şeye tıklanmaz)");
    try {
      // Kaynak sayfası
      let d = await get("/dorf1.php");
      if (!d) ok(false, "Kaynak sayfası açılamadı");
      else {
        const VL = readVillageList(d); ok(VL.list.length > 0, "Köy listesi: " + VL.list.length + " köy");
        ok(!!VL.active, "Açık köy: " + (VL.active ? ((DB.villages[VL.active] || {}).name || VL.active) : "bulunamadı"));
        const st = readStock(d, false); ok(!!st, "Depo/kaynaklar: " + (st ? st.res.map((x) => fmtN(Math.round(x || 0))).join(" / ") + " · depo " + fmtN(st.wh || 0) + " · ambar " + fmtN(st.gr || 0) : "okunamadı"));
        ok(cnt(readFields(d)) === 18, "Tarlalar: " + cnt(readFields(d)) + "/18");
        let q = null; try { q = readQueue(d, now()); } catch (e) { q = null; } ok(!!q, "İnşaat sırası: " + (q ? q.length + " iş" : "okunamadı"));
        let tr = null; try { tr = readTroops(d); } catch (e) { tr = null; } ok(!!tr, "Köydeki askerler tablosu: " + (tr ? "bulundu" : "yok"));
        let at = null; try { at = readAttacks(d, now()); } catch (e) { at = null; } ok(!!at, "Saldırı okuma: " + (at ? cnt(at) + " köyde saldırı" : "hata"));
        const hb = $("#topBarHero", d); ok(!!hb, "Kahraman kutusu (üst bar)");
        if (hb) { const hp = $('.health, [class*="health"]', hb); const bar = hp && $('[style*="width"]', hp); ok(!!(bar || (hp && /\d/.test(hp.getAttribute("title") || hp.textContent || ""))), "Kahraman canı: " + (bar ? bar.style.width : hp ? (hp.getAttribute("title") || hp.textContent || "").trim().slice(0, 20) || "boş" : "yok")); }
      }
      // Köy merkezi
      d = await get("/dorf2.php");
      if (!d) ok(false, "Köy merkezi açılamadı"); else ok(cnt(readSlots(d)) > 0, "Bina yuvaları: " + cnt(readSlots(d)) + " yuva okundu");
      // Kışla
      d = await get("/build.php?gid=19");
      if (!d) ok(false, "Kışla sayfası açılamadı");
      else {
        const ins = $$('input[name^="t"]', d).filter((e) => /^t\d+$/.test(e.getAttribute("name") || ""));
        ok(ins.length > 0, "Kışla asker kutuları: " + (ins.map((e) => e.getAttribute("name")).join(",") || "yok"));
        const bt = $$("button", d).find((b) => /train|eğit|egit|ausbilden/i.test(b.textContent || "") || /startTraining/i.test(b.className) || b.type === "submit");
        ok(!!bt, "Kışla eğit düğmesi: " + (bt ? (bt.textContent || "").trim().slice(0, 20) : "yok"));
      }
      // Ahır
      d = await get("/build.php?gid=20");
      if (d) { const ins = $$('input[name^="t"]', d).filter((e) => /^t\d+$/.test(e.getAttribute("name") || "")); ok(ins.length > 0 || !$("#build", d), "Ahır asker kutuları: " + (ins.map((e) => e.getAttribute("name")).join(",") || "yok (ahır yoksa normal)")); }
      // Pazar gönderme
      d = await get("/build.php?gid=17&t=5");
      if (!d) ok(false, "Pazar sayfası açılamadı");
      else {
        const sets = [["lumber", "clay", "iron", "crop"].map((n) => 'input[name="' + n + '"]'), [1, 2, 3, 4].map((i) => 'input[name="r' + i + '"]'), [1, 2, 3, 4].map((i) => "input#r" + i)];
        const found = sets.find((set) => set.every((q) => $(q, d)));
        ok(!!found, "Pazar kaynak kutuları: " + (found ? "bulundu" : "yok (Pazar yoksa normal)"));
        ok(!!($('input[name="x"]', d) && $('input[name="y"]', d)), "Pazar hedef x/y kutuları");
      }
      // Askeri üs gönderme
      d = await get("/build.php?gid=16&tt=2");
      if (!d) ok(false, "Askeri üs sayfası açılamadı");
      else {
        const tin = $$('input[name^="troop[t"], input[name^="troops[0][t"]', d);
        ok(tin.length > 0, "Asker gönderme kutuları: " + tin.length);
        ok(!!($('input[name="x"]', d) && $('input[name="y"]', d)), "Gönderme hedef x/y kutuları");
        ok($$('input[name="eventType"]', d).length >= 2, "Saldırı türü seçenekleri (takviye/normal/yağma): " + $$('input[name="eventType"]', d).length);
        const f = $("#troopSendForm", d) || (tin[0] && tin[0].closest("form"));
        ok(!!(f && $('button[type="submit"]#ok, button#btn_ok, button[type="submit"][name="ok"], button[type="submit"]:not([name="back"])', f)), "Gönder düğmesi");
      }
      // Macera
      d = await get("/hero/adventures");
      if (d) { const rows = $$("#heroAdventure tbody tr, table.adventureList tbody tr, .adventureList tr, [class*='adventure'] tbody tr", d); ok(rows.length > 0, "Macera listesi: " + rows.length + " satır" + (rows.length ? "" : " (sayfa canlı yükleniyor olabilir, maceraya gidildiğinde ayrıca kontrol edilir)")); }
      // Raporlar
      d = await get("/report/offensive");
      if (d) { const rows = $$("table#overview tbody tr, table.row_table_data tbody tr, #reportsForm tbody tr, table tbody tr", d).filter((r) => $("a[href*='id=']", r)); ok(rows.length > 0, "Saldırı raporları listesi: " + rows.length + " rapor"); }
    } catch (e) { ok(false, "Test hatası: " + e.message); }
    const bad = R.filter((x) => x[0] === "✗").length;
    for (const x of R) log(x[0] === "✓" ? "ok" : "warn", "🔎 " + x);
    { const Q = (DB.run.hicLog || []).slice(-6); if (Q.length) log("info", "🔎 Sessizce tekrar denenenler: " + Q.map((x) => clock(x[0]) + " " + x[1].slice(0, 80)).join(" · ")); }
    log(bad ? "warn" : "ok", "🔎 Sayfa testi bitti: " + (R.length - bad) + " tamam, " + bad + " sorun");
    ptBusy = false; render();
  }
  function viewLog(b) {
    b.appendChild(btn("📢 Oyun duyuruları" + ((DB.run.news || []).length ? " (" + DB.run.news.length + ")" : ""), "#b45309", () => { ui.view = "news"; render(); }, "margin-bottom:8px"));
    b.appendChild(btn("📓 Betty'nin defteri: neler öğrendi?", "#7c3aed", () => { ui.back = "log"; ui.view = "book"; render(); }, "margin-bottom:8px"));
    b.appendChild(btn(ptBusy ? "🔎 Sayfa testi sürüyor…" : "🔎 Sayfa testi (Betty neyi okuyabiliyor?)", "#0369a1", () => { pageTest(); render(); }, "margin-bottom:10px"));
    const L = DB.log.slice().reverse();
    if (!L.length) { b.appendChild(el("div", "font-size:13px;color:#94a3b8", "Henüz kayıt yok.")); return; }
    for (const [t, lv, txt, n] of L.slice(0, 200)) {
      const r = el("div", "display:flex;gap:8px;padding:7px 4px;border-bottom:1px solid #1e293b;font-size:12px");
      r.appendChild(el("div", "color:#64748b;flex:none", stamp(t)));
      r.appendChild(el("div", "color:" + ({ err: "#fca5a5", warn: "#fcd34d", ok: "#86efac" }[lv] || "#cbd5e1"), txt + (n > 1 ? "  ×" + n : "")));
      b.appendChild(r);
    }
    b.appendChild(btn("Günlüğü temizle", "#334155", () => { if (confirm("Günlük silinsin mi?")) { mutate((d) => { d.log = []; }); render(); } }, "margin-top:12px"));
  }

  // 7.12: ayarlar tam cümle ve açıklamalı. [anahtar, başlık, tür, açıklama, seçenekler, adım]
  const SGROUPS = [
    ["kacis", "🛡️", "Saldırı bekçisi ve kaçış", [
      ["atkOn", "Gelen saldırıları kontrol et ve uyar", "bool", "45–80 saniyede bir bütün köylere bakar. Molada da çalışır."],
      ["atkSound", "Saldırı gelince ses ve titreşim", "bool"],
      ["chOn", "🔁 Bize saldıran ordu evine dönerken arkasından vur", "bool", "Dönüş saniyesi kesin hesaplanıyorsa ve gözcü köyde az asker gördüyse, ordu eve girdikten 2 saniye sonra vurulur. Emin değilse sadece haber verir. İlk 3 vuruş en çok 150 askerle."],
      ["chAlly", "Saldıran bir birliğin üyesiyse de vur", "bool", "Kapalıysa sadece haber verir: birliği arkadaşlarıyla geri gelebilir."],
      ["evOn", "Saldırıda askerleri diğer köye kaçır", "bool", "Askerler kendi köyüne takviye gider, saldırı geçince geri çağrılır."],
      ["evRes", "Saldırıda kaynakları kurtar", "bool", "Önce 4 kaynak tüccarla diğer köye gider. Sığmayan kısım eğitime yatırılır, saldırı geçince iptal edilir."],
      ["evHero", "Saldırıda kahramanı da kaçır", "bool"],
      ["evLead", "Askerler ilk dalgadan kaç saniye önce yola çıksın", "num", "10 ile 20 arası önerilir.", null, 5],
    ]],
    ["insaat", "🏗️", "İnşaat", [
      ["buildOn", "Köylerde otomatik inşaat yap", "bool", "Her köy kendi planına göre yapar. Plan, köyün sayfasından seçilir."],
      ["queueMax", "Aynı anda kaç inşaat sırası kullanılsın", "pick", "OTO: Travian Plus varsa 2, yoksa 1.", [[0, "OTO"], [1, "1"], [2, "2"]]],
      ["flexible", "Kaynak yetmezse sıradaki işlerden yapılabileni seç", "bool", "Plandaki ilk 3 işten kaynağı yetenini önce yapar."],
      ["fieldMode", "Tarla seçerken neye bakılsın", "pick", "SEVİYE: en düşük tarla. STOK: deposu en az olan kaynak.", [["seviye", "SEVİYE"], ["stok", "STOK"]]],
      ["cropMin", "Boş tahıl en az kaç olsun", "num", "Altına düşerse önce tahıl tarlası yapılır.", null, 5],
      ["whMax", "Bir köyde en fazla kaç Depo olsun", "num", "İkinci Depo, ilki 20 olunca kurulabilir.", null, 1],
      ["granMax", "Bir köyde en fazla kaç Ambar olsun", "num", "Büyük ordu için başkentte artır.", null, 1],
      ["questOn", "Görevlerin istediği binaları öne al", "bool", "Görev ödülü kaynak getirir."],
      ["questMax", "Görev binası en fazla ne kadar tutabilir", "num", "Toplam kaynak. Daha pahalıysa görev beklenir.", null, 500],
      ["fdOn", "Demirci ve Akademi işi bitince yıkılabilsin", "bool", "Yıkım sadece köyün GENİŞLE ekranından açtığın köylerde olur."],
    ]],
    ["asker", "⚔️", "Asker", [
      ["trainOn", "Asker hedeflerini eğit", "bool", "Hedefler köyün ASKER ekranından verilir. Artan kaynak askere gider."],
      ["tribe", "Irk", "pick", "OTO: oyundaki askerlerden kendisi anlar.", [[0, "OTO"], [1, "Romalı"], [2, "Cermen"], [3, "Galya"], [6, "Mısırlı"], [7, "Hun"], [8, "Spartalı"]]],
      ["batchMin", "Bir seferde en az kaç asker basılsın", "num", "Küçük partiler: kaynak birikmesini beklemez.", null, 1],
      ["batchMax", "Bir seferde en fazla kaç asker basılsın", "num", null, null, 10],
      ["trainMin", "İki eğitim arası en az kaç dakika", "num", null, null, 1],
      ["trainMax", "İki eğitim arası en fazla kaç dakika", "num", null, null, 1],
      ["trainKeep", "Askere harcanmayacak depo payı (%)", "num", "İnşaata kaynak kalsın diye. 0 = hepsi askere gidebilir.", null, 5],
      ["resOn", "Akademide gereken araştırmaları yap", "bool"],
      ["smithOn", "Demircide silah geliştirmesi yap", "bool", "Sadece Demirci 10 olduktan sonra başlar."],
      ["smAuto", "Silah geliştirmesini akıllı yap", "bool", "Yeterli asker ve dolu depo varsa."],
      ["smMinTroops", "Silah geliştirmesi kaç askerden sonra başlasın", "num", null, null, 50],
      ["smMinFill", "Silah geliştirmesi için depo en az % kaç dolu olsun", "num", null, null, 5],
      ["starveGuard", "Tahıl eksiye düşerse eğitimi durdur", "bool", "Askerler açlıktan ölmesin diye. Tahıl tarlaları öne alınır."],
      ["healOn", "Hastanedeki yaralıları iyileştir", "bool"],
      ["dq20", "Günde bir kez 20 askerlik parti bas", "bool", "Günlük görev 20 askeri tek seferde istiyor."],
    ]],
    ["yagma", "🏹", "Yağma", [
      ["orOn", "Boş vahalara yağma yap", "bool", "Hangi köyden yağma yapılacağı köyün sayfasından seçilir."],
      ["orEmpty", "Bir vahaya ilk seferde kaç asker gitsin", "num", "Sonra rapora göre: dolu dönerse 2 katı, dolu dönmezse ganimete yetecek kadar.", null, 1],
      ["infR", "Kılıçlı (piyade) en fazla kaç kareye gitsin", "num", "Bundan uzağa sadece atlı gider (ör. Toytat Şimşeği). Falanks yağmaya gitmez, köyü korur.", null, 1],
      ["orMin", "Bir vahaya en az kaç asker gitsin", "num", "Ganimet az gelse bile bunun altına inmez.", null, 1],
      ["orMaxSend", "Bir vahaya en fazla kaç asker gitsin", "num", "9999 = sınır yok.", null, 10],
      ["oMaxMin", "Vahaya en fazla kaç dakikalık yol", "num", "Yol uzadıkça asker varana kadar vahada hayvan doğuyor ve asker ölüyor. 20 dakika Toytat ile yaklaşık 12 kare. Evde 40'tan çok asker yatıyorsa Betty bunu kendisi 30, orası kâr ederse 40 dakikaya çıkarır.", null, 5],
      ["orRadius", "Vahaları köyden en fazla kaç kare uzakta ara", "num", "Daha uzaktaki vahalara asker gitmez.", null, 1],
      ["orUnit", "Yağmaya hangi birlik gitsin", "pick", "OTO: köyde en çok olan.", [[0, "OTO"]].concat([1, 2, 3, 4, 5, 6].map((u) => [u, uName(u)]))],
      ["orEvery", "Aynı vahaya en erken kaç dakika sonra tekrar gidilsin", "num", null, null, 5],
      ["orLostH", "Asker kaybedilen vaha kaç saat beklesin", "num", null, null, 1],
      ["scOn", "🕵️ Askerin hepsi ölen köye önce gözcü yolla", "bool", "Asker yoksa yağma sürer, az asker varsa yetecek kadar askerle saldırılır, çok asker varsa gidilmez."],
      ["scMax", "Köyde en fazla kaç asker varsa saldırılsın", "num", "Bundan çok asker varsa saldırı yok. Kahraman varsa hiç saldırılmaz.", null, 1],
      ["scLoot", "🕳️ Sığınak hesabı: en az kaç mal alınabilecekse gidilsin", "num", "Gözcü raporundan okunur. Daha azsa köye gidilmez.", null, 10],
      ["scH", "Çok asker olan köye kaç saatte bir gözcü baksın", "num", null, null, 1],
      ["scKeep", "Başkentte kaç gözcü bulunsun", "num", "Eksikse Betty arada en çok 3 tane basar. 0 = basmasın.", null, 1],
      ["orScanH", "Vahalar kaç saatte bir yeniden taransın", "num", "Yeni boşalan vahaları bulur.", null, 1],
      ["orHunt", "Hayvanlı vahalara saldırıp hayvanları öldür", "bool", "KAPALI önerilir: asker kaybettirebilir."],
      ["huntRatio", "Hayvan avında kayıp, ganimetin en fazla % kaçı olabilir", "num", null, null, 5],
      ["orMaxLoss", "Hayvanlı vahada kabul edilen kayıp (%)", "num", "Az = daha çok asker gönderir.", null, 1],
      ["heroHunt", "🗡️ Kahraman tek başına az hayvanlı vahaları avlasın", "bool", "Önce macera, macera yoksa av. Ölme ihtimali olan vahaya gitmez. Tecrübe kazanır, heybeye kaynak gelir."],
      ["heroHuntLoss", "Bir avda en çok yüzde kaç can kaybetsin", "num", null, null, 5],
      ["heroHuntR", "Kahraman en çok kaç kare uzağa ava gitsin", "num", null, null, 5],
      ["heroHuntHp", "Kahraman ava çıkarken canı en az % kaç olsun", "num", null, null, 5],
      ["glOn", "Yağmayı Gold Club listesiyle yolla", "bool", "Her turda tarar, Betty'nin eski listelerini siler, boş vahalardan ve oyuncu köylerinden yeni liste yapıp başlatır. Senin listelerine dokunmaz. Olmazsa kendiliğinden tek tek yollar."],
      ["glEvery", "Gold listesi turu en erken kaç dakikada bir", "num", null, null, 1],
      ["gfOn", "Benim Gold listemdeki köyleri de al", "bool", "KAPALI: Betty senin listene hiç bakmaz, sadece kendi bulduğu vaha ve inaktiflere gider."],
      ["gfEvery", "Gold listesindeki köye en erken kaç dakika sonra tekrar gidilsin", "num", null, null, 5],
      ["inOn", "İnaktif oyuncu köylerine de saldır", "bool", "Büyümeyen köylere az askerle gider. Dikkat: oyuncuya saldırı başlangıç korumanı bitirir, karşı saldırı gelebilir."],
      ["inNoAlly", "Birliği olan oyuncuları ele", "bool", "Birliğe üye oyuncunun köyüne gidilmez. Birlikten atılan oyuncu listeye girer."],
      ["inR", "İnaktif köyleri en fazla kaç kare uzakta ara", "num", null, null, 1],
      ["inDays", "Kaç gündür büyümeyen köy inaktif sayılsın", "num", null, null, 1],
      ["inMaxPop", "İnaktif köyün nüfusu en fazla kaç olsun", "num", "0 = sınır yok. Asker sayısı nüfusa göre: 100'e kadar 2, 150'ye kadar 3, üstüne 4.", null, 50],
    ]],
    ["genis", "🛒", "Pazar, gönderme ve genişleme", [
      ["shipOn", "Köylerin fazla kaynağını başkente gönder", "bool", "Başkent, köyün sayfasındaki Pazar kutusundan seçilir."],
      ["shipKeep", "Gönderen köyün deposunda % kaç kalsın", "num", "Kendi inşaatına yetsin diye.", null, 5],
      ["shipMin", "En az kaç kaynak birikince gönderilsin", "num", null, null, 250],
      ["shipEvery", "İki gönderim arası en az kaç dakika", "num", null, null, 5],
      ["merchKeep", "Tüccarların % kaçı evde kalsın", "num", null, null, 5],
      ["routeOn", "Ticaret rotalarını çalıştır", "bool", "Rotalar köyün GENİŞLE ekranından eklenir."],
      ["ofOn", "Depo dolmak üzereyse hemen harca ya da gönder", "bool", "Taşma koruması."],
      ["ofFill", "Taşma koruması depo % kaç dolunca başlasın", "num", null, null, 5],
      ["ofShip", "Taşmada altın yoksa fazlayı diğer köye gönder", "bool"],
      ["pullOn", "Tahıl taşacaksa başkentten kendi köye yağma yapıp kaynak çek", "bool", "Köyün askerleri yağmadan önce başkente geçer."],
      ["pullFill", "Kaynak çekme: hedef deposu % kaç dolunca", "num", null, null, 5],
      ["pullMin", "Kaynak çekme: en az kaç kaynak alınabilecekse", "num", null, null, 500],
      ["pullEvery", "Kaynak çekme: aynı köye en erken kaç dakika sonra", "num", null, null, 10],
      ["prepOn", "Kültür puanı dolmaya yakınken yeni köye hazırlan", "bool", "Bir köyde diğer inşaat ve asker durur. Köşk (ya da Saray) 10 ve 3 yerleşimci yapılır, bitince haber verir. Yağma sürer."],
      ["celAuto", "🎉 Kaynak yettikçe küçük kutlama yap", "bool", "Belediye olan köyde. Kültür puanı daha çabuk dolar, yeni köy daha erken alınır. Belediye yoksa Ana Bina 10 ve Akademi 10 olunca kurulur."],
      ["prepAuto", "Yeni köy hazırlığının ne zaman başlayacağını Betty hesaplasın", "bool", "Köşk/Saray 10 ve 3 yerleşimcinin kaynak ve yapım süresini hesaplar, kültür puanıyla aynı ana denk getirir."],
      ["prepH", "Hesap kapalıysa: puanın dolmasına kaç saat kala başlasın", "num", null, null, 1],
      ["settleOn", "Göçmenleri seçilen yere kendisi gönder", "bool", "Hedef köyün GENİŞLE ekranından seçilir."],
      ["invOn", "İnşaatta eksik kaynağı kahramanın heybesinden tamamla", "bool"],
      ["invMinWait", "Heybe en az kaç dakika bekleme kurtaracaksa kullanılsın", "num", null, null, 5],
    ]],
    ["gorev", "🎁", "Görevler ve ödüller", [
      ["rewOn", "Görev ve günlük görev ödüllerini topla", "bool", "15–25 dakikada bir bakar. Kaynak ödülleri heybeye gelir."],
    ]],
    ["hero", "🦸", "Kahraman", [
      ["advOn", "Kahramanı maceraya gönder", "bool", "En kolay maceradan başlar."],
      ["advMinHp", "Maceraya çıkarken canı en az % kaç olsun", "num", "Betty son maceralarda giden cana bakar, gerekirse bunu kendisi yükseltir. Zayıf kahraman ölmeyecek canı yoksa bekler.", null, 5],
      ["ointOn", "Canı azsa merhem kullan", "bool"],
      ["reviveOn", "Ölünce kaynakla dirilt", "bool"],
      ["bucketOn", "Ölünce önce su kovası kullan", "bool"],
      ["ptsMode", "Kahraman puanları nereye verilsin", "pick", "BEN VERECEĞİM: Betty dokunmaz, puan gelince haber verir. VİDEO: 7. seviyeye kadar savaş gücü, sonra kaynak. HEP GÜÇ / HEP KAYNAK.", [["yok", "BEN VERECEĞİM"], ["video", "VİDEO"], ["guc", "HEP GÜÇ"], ["kaynak", "HEP KAYNAK"]]],
      ["heroProd", "Kahraman en çok eksik olan kaynağı üretsin", "bool", "12 saatte bir bakar."],
    ]],
    ["zaman", "⏰", "Çalışma zamanı ve molalar", [
      ["breaks", "Ara ara mola ver", "bool", "Daha insan gibi görünür. Saldırı bekçisi molada da çalışır."],
      ["workMins", "Çalışma süreleri (dakika, virgülle)", "list"],
      ["restMins", "Mola süreleri (dakika, virgülle)", "list"],
      ["workFrom", "Hangi saatten itibaren çalışsın (SS:DD)", "text"],
      ["workTo", "Hangi saate kadar çalışsın (SS:DD, 24:00 = gece yarısı)", "text"],
      ["groupOn", "İşleri biriktirip toplu turlarla yap", "bool", "İşler belli aralıklarla hep birlikte yapılır."],
      ["groupEvery", "Toplu turlar arası kaç dakika", "num", null, null, 5],
      ["groupMax", "Bir toplu tur en fazla kaç dakika sürsün", "num", null, null, 5],
      ["bgScan", "Diğer köyleri arka planda oku", "bool", "KAPALI önerilir. Oyunda açık köyü değiştirebilir."],
      ["actPerHour", "Saatte en fazla kaç işlem (0 = sınır yok)", "num", null, null, 10],
    ]],
    ["altin", "🪙", "Altın", [
      ["instOn", "Uzun inşaatları altınla hemen bitir", "bool", "KAPALI önerilir: altın harcar."],
      ["instMinMin", "Altınla bitirme: en az kaç dakika kalmışsa", "num", null, null, 5],
      ["instMaxPerDay", "Altınla bitirme: günde en fazla kaç kez", "num", null, null, 1],
      ["npcOn", "NPC takası yap (kaynakları dengele)", "bool", "Altın harcar (takas başına 3 altın). Pazar gerekmez: Pazar yoksa Kışla ya da Ahır sayfasından yapılır."],
      ["npcHub", "NPC takasını sadece merkez köyde yap", "bool", "Diğer köyler fazlasını merkeze gönderir, merkez dengeleyip asker basar."],
      ["npcMaxPerDay", "NPC takası: günde en fazla kaç kez", "num", null, null, 1],
      ["npcMinWait", "NPC takası: en az kaç dakika bekleme kurtaracaksa", "num", null, null, 5],
    ]],
  ];
  function setVal2(k, v, label) { setCfg(k, v); if (label) log("info", label + ": " + (v === true ? "açık" : v === false ? "kapalı" : v)); render(); }
  function setRow(c, k, label, type, hint, opts, step) {
    const r = el("div", "display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #1e293b");
    const l = el("div", "flex:1;min-width:0"); l.appendChild(el("div", "font-size:13px;font-weight:600;color:#e2e8f0;line-height:1.3", label)); if (hint) l.appendChild(el("div", "font-size:11.5px;color:#94a3b8;margin-top:3px;line-height:1.35", hint));
    r.appendChild(l);
    if (type === "bool") { const on = !!c[k]; const t = el("div", "flex:none;width:52px;height:30px;border-radius:99px;position:relative;background:" + (on ? "#16a34a" : "#475569")); t.appendChild(el("div", "position:absolute;top:3px;" + (on ? "right:3px" : "left:3px") + ";width:24px;height:24px;border-radius:50%;background:#ffffff")); r.appendChild(tap(t, () => setVal2(k, !on, label))); }
    else if (type === "num") {
      const st = step || 1; const w = el("div", "flex:none;display:flex;align-items:center;gap:6px");
      const B = (t, d) => tap(el("div", "width:32px;height:32px;border-radius:10px;background:#1e293b;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px", t), () => setVal2(k, Math.max(0, Math.round(((+c[k] || 0) + d) * 100) / 100)));
      w.appendChild(B("−", -st)); w.appendChild(tap(el("div", "min-width:40px;text-align:center;font-weight:800;font-size:15px", String(c[k])), () => { const a = prompt(label, c[k]); if (a != null && a.trim() !== "" && !isNaN(+a)) setVal2(k, +a); })); w.appendChild(B("+", st));
      r.appendChild(w);
    } else if (type === "pick") { const i = opts.findIndex((o) => o[0] === c[k]); r.appendChild(tap(el("div", "flex:none;min-width:72px;text-align:center;padding:8px 10px;border-radius:12px;font-weight:700;font-size:12px;color:#fff;background:#0369a1", String((opts[i] || opts[0])[1])), () => setVal2(k, opts[(Math.max(0, i) + 1) % opts.length][0], label))); }
    else if (type === "list") r.appendChild(tap(el("div", "flex:none;padding:8px 10px;border-radius:12px;font-weight:700;font-size:12px;color:#e2e8f0;background:#334155", c[k].join(",")), () => { const a = prompt(label, c[k].join(",")); if (a != null) { const l2 = a.split(/[ ,]+/).map(Number).filter((x) => x > 0); if (l2.length) setVal2(k, l2); } }));
    else r.appendChild(tap(el("div", "flex:none;padding:8px 10px;border-radius:12px;font-weight:700;font-size:12px;color:#e2e8f0;background:#334155", String(c[k])), () => { const a = prompt(label, c[k]); if (a != null && /^\d{1,2}:\d{2}$/.test(a.trim())) setVal2(k, a.trim()); }));
    return r;
  }
  // ================================================================== 7.34: YEDEK. Eski cihazda öğrenilenleri yenisine taşır, ikisini birleştirir
  function backupMake() {
    const db = JSON.parse(JSON.stringify(load())); db.log = []; const run = {};
    for (const k of ["skip", "lossSeen", "prepOff", "gday", "tribeSeen"]) if (db.run[k] != null) run[k] = db.run[k];
    for (const d in db.villages) for (const k of ["incoming", "starveLog", "ofActAt"]) delete db.villages[d][k];
    const L = JSON.parse(JSON.stringify(OAS)); delete L.job; delete L.scout; saveBook();
    return { betty: 1, host: HOST, ver: VER, at: now(), id: Math.random().toString(36).slice(2, 12), db: { cfg: db.cfg, villages: db.villages, run }, oas: L, book: BOOK, ina: INA };
  }
  const addNum = (a, b) => { if (b == null) return a; if (a == null) return b; if (typeof a === "number" && typeof b === "number") return a + b; if (Array.isArray(a) && Array.isArray(b)) return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => addNum(a[i], b[i])); if (typeof a === "object" && typeof b === "object") { const o = Object.assign({}, a); for (const k in b) o[k] = addNum(o[k], b[k]); return o; } return a; };
  function backupMerge(B) {
    const newer = (a, b, f) => (!a ? b : !b ? a : f(a) >= f(b) ? a : b); const sum = { oas: 0, book: 0, ina: 0 };
    // yağma hedefleri: burada olan bilgi güncel kalır, eskiden öğrenilenler (kaç asker yetiyor, savunması ne) eklenir
    OAS.list = OAS.list || {};
    for (const k in (B.oas || {}).list || {}) {
      const o = B.oas.list[k], c = OAS.list[k]; sum.oas++; if (!c) { OAS.list[k] = o; continue; }
      for (const q of ["last", "sent", "su", "rep", "nNext", "lastEv"]) if (o[q]) { const m = Object.assign({}, o[q], c[q] || {}); if (q === "last") for (const d in o[q]) m[d] = Math.max(o[q][d] || 0, (c[q] || {})[d] || 0); c[q] = m; }
      const rn = (c.raids || 0) + (o.raids || 0);
      for (const q in o) if (c[q] === undefined) c[q] = o[q];
      c.wallN = Math.max(c.wallN || 0, o.wallN || 0) || undefined; c.pause = Math.max(c.pause || 0, o.pause || 0); c.raids = rn; if (o.manual) c.manual = o.manual;
    }
    OAS.at = OAS.at || (B.oas || {}).at || 0;
    OAS.defs = OAS.defs || {}; for (const k in (B.oas || {}).defs || {}) OAS.defs[k] = newer(OAS.defs[k], B.oas.defs[k], (x) => x[2] || 0);
    OAS.guard = OAS.guard || {}; for (const k in (B.oas || {}).guard || {}) OAS.guard[k] = Math.max(OAS.guard[k] || 0, B.oas.guard[k] || 0);
    // defter: iki cihazın sayıları toplanır
    if (B.book) {
      const b = B.book, c = BOOK; sum.book = Object.values(b.d || {}).reduce((a, D) => a + (D.n || 0), 0);
      c.since = Math.min(c.since || now(), b.since || now());
      for (const q of ["h", "u", "d", "tm"]) c[q] = addNum(c[q] || {}, b[q] || {});
      c.t = c.t || {}; for (const k in b.t || {}) { const x = b.t[k], y = c.t[k]; if (!y) { c.t[k] = x; continue; } const last = (y.at || 0) >= (x.at || 0) ? y : x, m = Object.assign({}, last); for (const q of ["c", "n", "l", "s", "x", "f"]) m[q] = (x[q] || 0) + (y[q] || 0); m.h = addNum(x.h || {}, y.h || {}); c.t[k] = m; }
      c.roll = c.roll || { o: [], p: [] }; for (const q of ["o", "p"]) c.roll[q] = (c.roll[q] || []).concat((b.roll || {})[q] || []).slice(0, 40);
      c.rb = c.rb || {}; for (const q in b.rb || {}) c.rb[q] = (c.rb[q] || []).concat(b.rb[q] || []).slice(0, 15);
      c.atk = (c.atk || []).concat(b.atk || []).filter((x, i, a) => a.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i).sort((x, y) => y[0] - x[0]).slice(0, 100);
    }
    // günlük nüfus geçmişi: kim büyümüyor (inaktif)
    if (B.ina && B.ina.hist) {
      const same = B.ina.day === INA.day, J = (o, c) => (same || !c || !c.length ? o || [] : (o || []).concat(c.slice(-1))).slice(-6);
      if (!Object.keys(INA.hist || {}).length) INA = B.ina;
      else { for (const k in B.ina.hist) { const o = B.ina.hist[k], c = INA.hist[k]; if (!c) continue; if ((o.p || []).length >= (c.p || []).length) c.p = J(o.p, c.p); if (o.kick && !c.kick) c.kick = o.kick; }
        INA.tot = INA.tot || {}; for (const u in B.ina.tot || {}) if (INA.tot[u] && (B.ina.tot[u] || []).length >= INA.tot[u].length) INA.tot[u] = J(B.ina.tot[u], INA.tot[u]); }
      sum.ina = Object.keys(B.ina.hist).length;
    }
    // ayarlar ve köylere verdiğin kararlar
    mutate((d) => {
      const own = ["zoom", "vpW", "running", "observer", "userPause"], C = (B.db || {}).cfg || {}; for (const k in C) if (own.indexOf(k) < 0) d.cfg[k] = C[k];
      const PICK = ["plan", "goals", "goalAuto", "autoGoal", "autoPair", "routes", "raidOn", "raidU", "trainOff", "smithy", "shipTo", "shipOff", "evadeOff", "fdOn", "fdDone", "cel"];
      for (const did in (B.db || {}).villages || {}) {
        const o = B.db.villages[did], c = d.villages[did]; if (!c) continue; // artık senin olmayan köy alınmaz
        for (const k of PICK) if (o[k] !== undefined) c[k] = o[k];
        for (const k of ["resOk", "smithLv"]) if (o[k]) c[k] = Object.assign({}, o[k], c[k] || {});
        if (o.troopsMax) { c.troopsMax = c.troopsMax || {}; for (const t in o.troopsMax) { const m = c.troopsMax[t] = c.troopsMax[t] || {}; for (const u in o.troopsMax[t]) m[u] = Math.max(m[u] || 0, o.troopsMax[t][u] || 0); } }
        if (o.settleTo && !c.settleTo) c.settleTo = o.settleTo;
        c.buildNext = 0; c.trainNext = 0; c.raidNext = 0;
      }
      if (d.cfg.hubDid && !d.villages[d.cfg.hubDid]) d.cfg.hubDid = "";
      const R = (B.db || {}).run || {}; d.run.skip = Object.assign({}, R.skip || {}, d.run.skip || {}); d.run.lossSeen = (d.run.lossSeen || []).concat(R.lossSeen || []).slice(0, 100);
      if (R.prepOff != null && d.run.prepOff == null) d.run.prepOff = R.prepOff; if (R.tribeSeen && !d.run.tribeSeen) d.run.tribeSeen = R.tribeSeen;
      if (R.gday && d.run.gday && R.gday.day === d.run.gday.day) for (const q of ["inst", "npc"]) d.run.gday[q] = (d.run.gday[q] || 0) + (R.gday[q] || 0);
      d.run.setupDone = true; d.run.hubAuto = 1; d.run.defScan = d.run.defScan || now(); d.run.bk = (d.run.bk || []).concat([B.id]).slice(-10);
    });
    saveOas(); saveBook(); saveIna();
    return sum;
  }
  const APP = () => window.BettyApp || null, OLDAPP = "Bu tuş uygulamanın yeni sürümünde çalışır. Claude'dan yeni uygulamayı iste.";
  function backupSave() {
    const B = backupMake(), t = JSON.stringify(B), d = new Date(), name = "betty-yedek-" + HOST.split(".")[0] + "-" + two(d.getDate()) + two(d.getMonth() + 1) + "-" + two(d.getHours()) + two(d.getMinutes()) + ".json", A = APP();
    if (A && !A.save) { alert(OLDAPP); return; }
    if (A) { const r = String(A.save(name, t)); if (r !== "ok") { alert("Yedek kaydedilemedi: " + r); return; } }
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "application/json" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000); }
    log("ok", "💾 Yedek alındı: " + name + " (İndirilenler klasöründe)"); render();
    alert("Yedek hazır: " + name + "\n\nİndirilenler (Download) klasöründe duruyor.");
  }
  function backupLoad(t) {
    let B = null; try { B = JSON.parse(t); } catch (e) { /* bozuk */ }
    if (!B || B.betty !== 1 || !B.db) { alert("Bu dosya Betty yedeği değil."); return; }
    if (B.host !== HOST) { alert("Bu yedek başka oyunun: " + B.host + "\nBurada açık olan: " + HOST + "\n\nÖnce üstten doğru oyunu seç."); return; }
    if ((DB.run.bk || []).indexOf(B.id) >= 0) { alert("Bu yedek zaten yüklenmiş."); return; }
    if (!confirm("Yedek yüklensin mi?\n" + dm(B.at) + " tarihli · " + Object.keys((B.oas || {}).list || {}).length + " hedef\n\nBurada öğrenilenler silinmez, ikisi birleştirilir. Ayarlar yedekten alınır.")) return;
    const s = backupMerge(B); log("ok", "📂 Yedek yüklendi: " + s.oas + " hedef, " + fmtN(s.book) + " yağmanın dersi, " + s.ina + " köyün nüfus geçmişi buradakilerle birleştirildi");
    alert("Tamam: yedek yüklendi, ikisi birleştirildi."); location.href = "/dorf1.php";
  }
  window.__bettyImport = backupLoad;
  function backupPick() {
    const A = APP(); if (A) { if (!A.pick) { alert(OLDAPP); return; } A.pick(); return; }
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json,text/plain"; i.style.display = "none"; document.body.appendChild(i);
    i.addEventListener("change", () => { const f = i.files[0]; if (f) f.text().then(backupLoad); i.remove(); }); i.click();
  }
  function viewSettings(b) {
    const c = cfg();
    { const g = el("div", "display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px"); g.appendChild(btn("💾 Yedek al", "#0f766e", backupSave)); g.appendChild(btn("📂 Yedek yükle", "#1d4ed8", backupPick)); b.appendChild(g); b.appendChild(el("div", "font-size:11.5px;color:#94a3b8;margin:0 4px 12px", "Telefon değiştirince Betty'nin öğrendiklerini taşır. Eski cihazda yedek al, yenisinde yükle.")); }
    b.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:0 4px 10px", "Bu ayarlar bütün köyler için geçerli. Köye özel ayarlar köyün sayfasında."));
    for (const [key, ic, title, rows] of SGROUPS) {
      const bools = rows.filter((x) => x[2] === "bool"); const on = bools.filter((x) => c[x[0]]).length;
      const lead = rows[0][2] === "bool" ? (c[rows[0][0]] ? "Açık" : "Kapalı") : "";
      b.appendChild(acc("s_" + key, ic, title, (lead ? lead + " · " : "") + on + "/" + bools.length + " özellik açık", (box) => { for (const x of rows) box.appendChild(setRow(c, x[0], x[1], x[2], x[3], x[4], x[5])); }));
    }
    const thName = { oto: "Otomatik (güneşe göre)", acik: "Açık", koyu: "Koyu" }[c.theme || "oto"];
    b.appendChild(acc("s_ekran", "🖥️", "Ekran", "Tema: " + thName + " · Genişlik: " + (c.vpW == null ? "otomatik" : +c.vpW ? c.vpW : "kapalı"), (box) => {
      box.appendChild(row("Kısa yollar", c.stripOn !== false ? "açık" : "kapalı", c.stripOn !== false ? "#0e7490" : "#334155", () => { mutate((d) => { delete d.ui.sw; delete d.ui.strip; }); setVal2("stripOn", c.stripOn === false); }, "Oyun ekranındaki kayan pencere. Kapatıp açınca eski yerine döner"));
      box.appendChild(el("div", "font-size:13px;font-weight:600;margin:6px 0 4px", "Renk teması"));
      box.appendChild(el("div", "font-size:11.5px;color:#94a3b8;margin-bottom:8px", "Otomatik: güneş batınca koyu, doğunca açık. Şehir: " + (c.city || defaultCity())));
      const g0 = el("div", "display:grid;grid-template-columns:repeat(3,1fr);gap:6px");
      for (const [t, v] of [["Otomatik", "oto"], ["Açık", "acik"], ["Koyu", "koyu"]]) g0.appendChild(btn(t, (c.theme || "oto") === v ? "#0e7490" : "#334155", () => setVal2("theme", v)));
      box.appendChild(g0);
      box.appendChild(row("Şehir (güneşin batış saati için)", c.city || defaultCity(), "#334155", () => { const names = Object.keys(CITIES); const i = names.indexOf(c.city || defaultCity()); setVal2("city", names[(i + 1) % names.length]); }, "Bas: sıradaki şehir. " + Object.keys(CITIES).length + " şehir var."));
      { const ll = CITIES[c.city || defaultCity()] || CITIES.Hamburg; const st = sunTimes(ll[0], ll[1], now()); box.appendChild(el("div", "font-size:11.5px;color:#94a3b8;margin:0 0 10px", "Bugün güneş: doğuş " + clock(st.rise) + " · batış " + clock(st.set))); }
      box.appendChild(el("div", "font-size:13px;font-weight:600;margin:6px 0 4px", "Panel büyüklüğü: %" + Math.round((c.zoom || 1) * 100)));
      const z = el("div", "display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px");
      z.appendChild(btn("A−  Küçült", "#1e3a8a", () => setVal2("zoom", Math.max(0.6, Math.round(((c.zoom || 1) - 0.1) * 10) / 10))));
      z.appendChild(btn("A+  Büyüt", "#1e3a8a", () => setVal2("zoom", Math.min(1.8, Math.round(((c.zoom || 1) + 0.1) * 10) / 10))));
      box.appendChild(z);
      box.appendChild(el("div", "font-size:13px;font-weight:600;margin:6px 0 4px", "Oyun ekran genişliği (sadece bu cihaz)"));
      box.appendChild(el("div", "font-size:11.5px;color:#94a3b8;margin-bottom:8px", "Büyük sayı = oyunun tamamı ekrana sığar, yazılar küçülür. Telefonu yan çevirince en iyi sonuç. Seçince sayfa yenilenir."));
      const g = el("div", "display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px");
      for (const [t, v] of [["600", 600], ["800", 800], ["1000", 1000], ["1200", 1200], ["Otomatik", null], ["Kapalı", 0]]) {
        g.appendChild(btn(t, (c.vpW === v || (v === null && c.vpW == null)) ? "#0e7490" : "#1e3a8a", () => { mutate((d) => { if (v === null) delete d.cfg.vpW; else d.cfg.vpW = v; }); setTimeout(() => location.reload(), 300); }));
      }
      box.appendChild(g);
    }));
    b.appendChild(acc("s_veri", "🗂️", "Veri", "Bu dünya: " + HOST, (box) => {
      box.appendChild(el("div", "font-size:12px;color:#94a3b8;margin:6px 0 10px", "Her oyun dünyasının verisi ayrı tutulur."));
      box.appendChild(btn("Bu dünyanın köy verilerini sıfırla", "#7f1d1d", () => { if (confirm("Köy verileri silinsin mi? (Ayarlar kalır)")) { mutate((d) => { d.villages = {}; d.order = []; }); log("warn", "Köy verileri sıfırlandı"); render(); } }));
      box.appendChild(btn("Tüm ayarları varsayılana döndür", "#334155", () => { if (confirm("Ayarlar varsayılana dönsün mü?")) { mutate((d) => { d.cfg = {}; }); render(); } }, "margin-top:8px"));
    }));
  }

  // ------------------------------------------------------------------ başlat
  if (VV) { VV.addEventListener("resize", place); VV.addEventListener("scroll", place); }
  window.addEventListener("resize", place);
  window.addEventListener("error", (e) => { if (e.filename && /travian/i.test(e.filename)) return; });
  haveLockCached = haveLock();
  try { absorb(document, true); } catch (e) { /* ilk okuma */ }
  // 7.26: zaten bizim planın doğru aşamasında olan köyler "Baştan sona"ya geçer; başka plan seçili köye dokunulmaz
  if (!DB.run.mig7260) { const L = []; for (const did in DB.villages) { const v = DB.villages[did]; if (v.x != null && ["baskent", "besle", "yenikoy", "kultur"].indexOf(v.plan) >= 0 && stageOf(v) === v.plan) L.push(did); } mutate((d) => { for (const k of L) d.villages[k].plan = "oto"; d.run.mig7260 = 1; }); if (L.length) log("info", "🏁 " + L.map((k) => DB.villages[k].name || k).join(", ") + ": plan \"Baştan sona\" oldu, yapılan iş aynı"); }
  if (!DB.run.mig7411) { for (const k in OAS.list) { const o = OAS.list[k]; if (Object.values(o.nNext || {}).some((x) => x >= 8)) o.fx = 1; } saveOas(); BOOK.roll = null; BOOK.tm = {}; BOOK.rb = {}; saveBook(); mutate((d) => { d.run.mig7411 = 1; d.run.bookNext = 0; }); }
  if (!DB.run.mig7449) { for (const k in OAS.list) { const o = OAS.list[k]; if (o.kind === "inact") { delete o.rt; delete o.rn; if (o.hit) o.hit.m = 0; } } saveOas(); mutate((d) => { d.run.mig7449 = 1; }); log("info", "📐 Köylerin saatlik kazancı baştan öğreniliyor: eski birikinti artık köyün hızı sanılmayacak"); }
  if (!DB.run.mig7446) mutate((d) => { d.run.mig7446 = 1; for (const k in d.villages) if (d.villages[k].settleTo) d.villages[k].settleNext = 0; });
  if (!DB.run.mig7440) mutate((d) => { d.run.mig7440 = 1; d.cfg.tsOn = true; for (const k in d.villages) d.villages[k].buildNext = 0; });
  if (!DB.run.mig7430) { // eski toplamlar yanlış okumalı: yedeği alınır, sayım baştan başlar. Yedek alınamazsa hiçbir şey silinmez
    let ok = 0; try { localStorage.setItem("betty7old:" + HOST, JSON.stringify({ at: now(), rst: RST, book: BOOK })); ok = 1; } catch (e) { /* yer yok */ }
    if (ok) { RST = { t: {}, log: [] }; saveRst(); BOOK.d = {}; BOOK.h = {}; BOOK.t = {}; BOOK.u = {}; BOOK.since = now(); saveBook(); log("info", "📊 Yağma raporu baştan başladı: eski toplamlar yanlış okunuyordu. Eskisinin yedeği telefonda duruyor"); }
    mutate((d) => { d.run.mig7430 = 1; d.run.inaForce = 1; });
  }
  if (!DB.run.mig7280) mutate((d) => { d.run.mig7280 = 1; if (d.cfg.findR === 20) d.cfg.findR = 30; });
  if (!DB.run.started) { mutate((d) => { d.run.started = now(); }); log("ok", "Betty " + VER + " kuruldu (" + HOST + ")"); }
  renderBubble(); if (ui.open) try { render(); } catch (e) { ui.open = false; ui.view = "home"; render(); }
  try { evadeArm(); } catch (e) { /* yok */ }
  { const F = findSaved(); if (F) setTimeout(() => findValleys(null, F.R, F), 300); }
  setTimeout(loop, rnd(2000, 4000));
  }
})();
