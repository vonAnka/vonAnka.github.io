/* Partikelnätverket som visar tjänsterna, och e-postlänken.
   Språkoberoende: all text ligger i HTML. Formerna är polylinjer runt origo inom ±140 × ±110. */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const BLACK = "29,39,51";
  const ACCENT = "#d9622b";

  // ---------- Geometri ----------

  function kuggprofil(z, m, a) {
    const rp = m * z / 2, ra = rp + m, rf = rp - 1.25 * m, s = TAU / z, ut = [];
    for (let i = 0; i < z; i++) {
      const c = a + i * s;
      for (const [r, o] of [[rf, -0.5], [rf, -0.3], [ra, -0.12], [ra, 0.12], [rf, 0.3]]) {
        ut.push([r * Math.cos(c + o * s), r * Math.sin(c + o * s)]);
      }
    }
    ut.push(ut[0].slice());
    return ut;
  }

  function cirkel(r, x = 0, y = 0, n = 40) {
    return Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU)]);
  }

  function rektangel(x0, y0, x1, y1) {
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  }

  const former = {
    kugghjul: () => [kuggprofil(12, 15, 0.13), cirkel(26)],

    krets: () => {
      const p = [rektangel(-70, -70, 70, 70), rektangel(-35, -35, 35, 35)];
      for (let i = 0; i < 5; i++) {
        const o = -48 + i * 24;
        p.push([[o, -70], [o, -100]], [[o, 70], [o, 100]], [[-70, o], [-100, o]], [[70, o], [100, o]]);
      }
      return p;
    },

    matkurva: () => {
      const kurva = [];
      for (let t = 0; t <= 80; t++) {
        kurva.push([-120 + t * 3.1, 10 - 70 * Math.exp(-t / 35) * Math.cos(t * 0.35)]);
      }
      return [[[-130, -100], [-130, 90], [135, 90]], kurva];
    },

    natverk: () => {
      const lager = [[-120, [-70, 0, 70]], [0, [-90, -30, 30, 90]], [120, [-40, 40]]], p = [];
      for (let a = 0; a < lager.length - 1; a++) {
        for (const y1 of lager[a][1]) for (const y2 of lager[a + 1][1]) p.push([[lager[a][0], y1], [lager[a + 1][0], y2]]);
      }
      for (const [x, ys] of lager) for (const y of ys) p.push(cirkel(9, x, y, 10));
      return p;
    },
  };

  function langd(poly) {
    let l = 0;
    for (let i = 1; i < poly.length; i++) l += Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
    return l;
  }

  function punktPa(poly, d) {
    for (let i = 1; i < poly.length; i++) {
      const [ax, ay] = poly[i - 1], [bx, by] = poly[i], l = Math.hypot(bx - ax, by - ay);
      if (d <= l || i === poly.length - 1) {
        const u = l > 0 ? Math.min(1, Math.max(0, d / l)) : 0;
        return [ax + (bx - ax) * u, ay + (by - ay) * u];
      }
      d -= l;
    }
    return poly[0].slice();
  }

  // Fördelar exakt n punkter längs polylinjerna, i proportion till deras längd.
  function sampla(polylinjer, n) {
    const L = polylinjer.map(langd);
    const tot = L.reduce((a, b) => a + b, 0) || 1;
    const minst = n >= 2 * polylinjer.length ? 2 : 1;
    const antal = L.map(l => Math.max(minst, Math.round(n * l / tot)));
    let summa = antal.reduce((a, b) => a + b, 0);
    while (summa > n) {
      let k = -1;
      antal.forEach((c, i) => { if (c > minst && (k < 0 || c > antal[k])) k = i; });
      if (k < 0) break;
      antal[k]--; summa--;
    }
    while (summa < n) {
      let k = 0;
      antal.forEach((c, i) => { if (L[i] / c > L[k] / antal[k]) k = i; });
      antal[k]++; summa++;
    }
    const ut = [];
    polylinjer.forEach((poly, g) => {
      const c = antal[g], forsta = poly[0], sista = poly[poly.length - 1];
      const sluten = poly.length > 2 && Math.hypot(forsta[0] - sista[0], forsta[1] - sista[1]) < 1e-6;
      for (let j = 0; j < c && ut.length < n; j++) {
        const d = c === 1 ? L[g] / 2 : L[g] * j / (sluten ? c : c - 1);
        const [x, y] = punktPa(poly, d);
        ut.push({ x, y, g, sluten });
      }
    });
    return ut;
  }

  // Indexpar som ska bindas ihop till konturen: grannar på samma polylinje,
  // plus sista till första punkten på slutna polylinjer.
  function konturpar(pts) {
    const par = [], forsta = {}, antal = {};
    pts.forEach((p, i) => {
      if (!(p.g in forsta)) forsta[p.g] = i;
      antal[p.g] = (antal[p.g] || 0) + 1;
      if (i > 0 && pts[i - 1].g === p.g) par.push([i - 1, i]);
      const sist = i === pts.length - 1 || pts[i + 1].g !== p.g;
      if (sist && p.sluten && antal[p.g] > 2) par.push([i, forsta[p.g]]);
    });
    return par;
  }

  // ---------- Animation ----------

  function start(canvas, lista, alt = {}) {
    const byteMs = alt.byteMs ?? 4500, pausMs = alt.pausMs ?? 10000;
    const ctx = canvas.getContext("2d");
    const poster = Array.from(lista.querySelectorAll("li.tjanst"));
    const reducerad = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    let w = 1, h = 1, P = [], mal = [], par = [], vald = 0, raf = 0, stoppad = false;
    let mus = null, senastAnvandare = -Infinity, senastByte = 0;
    let synlig = true, korande = false, haller = false;
    const nu = () => performance.now();

    function satMal() {
      const form = former[poster[vald].dataset.form] || former.kugghjul;
      const s = Math.min(w / 300, h / 240), cx = w / 2, cy = h / 2;
      mal = sampla(form(), P.length).map(p => ({ x: cx + p.x * s, y: cy + p.y * s, g: p.g, sluten: p.sluten }));
      par = konturpar(mal);
    }

    function placeraDirekt() {
      P.forEach((p, i) => { p.x = mal[i].x; p.y = mal[i].y; p.vx = p.vy = 0; });
    }

    function storlek() {
      const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      w = Math.max(1, r.width);
      h = Math.max(1, r.height || r.width / 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 500 ? 60 : 110;
      if (P.length !== n) P = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0 }));
      satMal();
      if (reducerad) { placeraDirekt(); rita(); }
    }

    function valj(i) {
      vald = ((i % poster.length) + poster.length) % poster.length;
      poster.forEach((li, k) => li.classList.toggle("aktiv", k === vald));
      satMal();
      senastByte = nu();
      if (reducerad) { placeraDirekt(); rita(); }
    }

    function steg() {
      P.forEach((p, i) => {
        const m = mal[i];
        p.vx = (p.vx + (m.x - p.x) * 0.012) * 0.86;
        p.vy = (p.vy + (m.y - p.y) * 0.012) * 0.86;
        if (mus) {
          const dx = p.x - mus.x, dy = p.y - mus.y, d = Math.hypot(dx, dy);
          if (d < 70 && d > 0) { p.vx += dx / d * 1.6; p.vy += dy / d * 1.6; }
        }
        p.x += p.vx; p.y += p.vy;
      });
    }

    function rita() {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 0.6;
      for (let i = 0; i < P.length; i++) {
        for (let j = i + 1; j < P.length; j++) {
          const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
          if (d < 70) {
            ctx.strokeStyle = `rgba(${BLACK},${0.22 * (1 - d / 70)})`;
            ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.4;
      // Konturen ritas när partiklarna ligger nära sina mål, så att formen växer fram.
      for (const [i, j] of par) {
        const mal_d = Math.hypot(mal[i].x - mal[j].x, mal[i].y - mal[j].y);
        if (Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) < mal_d * 1.6 + 8) {
          ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke();
        }
      }
      ctx.fillStyle = ACCENT;
      P.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, TAU); ctx.fill(); });
    }

    function loop() {
      if (stoppad || !synlig) { korande = false; return; }
      steg(); rita();
      raf = requestAnimationFrame(loop);
    }

    function startaLoop() {
      if (reducerad || stoppad || korande || !synlig) return;
      korande = true;
      raf = requestAnimationFrame(loop);
    }

    // Byter tjänst av sig själv, men inte medan besökaren hovrar eller har fokus i listan,
    // inte när canvasen är utanför bild och inte vid reducerad rörelse.
    const timer = setInterval(() => {
      if (reducerad || !synlig || haller) return;
      const t = nu();
      if (t - senastAnvandare > pausMs && t - senastByte > byteMs) valj(vald + 1);
    }, 100);

    const avlyssnare = [];
    const lyssna = (el, typ, fn) => { el.addEventListener(typ, fn); avlyssnare.push([el, typ, fn]); };
    poster.forEach((li, i) => {
      const anvandare = () => { senastAnvandare = nu(); if (vald !== i) valj(i); };
      lyssna(li, "mouseenter", anvandare);
      lyssna(li, "focusin", anvandare);
      lyssna(li, "click", anvandare);
    });
    lyssna(canvas, "pointermove", e => {
      const r = canvas.getBoundingClientRect();
      mus = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    lyssna(canvas, "pointerleave", () => { mus = null; });
    lyssna(window, "resize", storlek);
    const slapp = () => { haller = false; senastAnvandare = nu(); };
    lyssna(lista, "pointerenter", () => { haller = true; });
    lyssna(lista, "pointerleave", slapp);
    lyssna(lista, "focusin", () => { haller = true; });
    lyssna(lista, "focusout", e => { if (!lista.contains(e.relatedTarget)) slapp(); });

    function synlighet(ar) {
      synlig = ar;
      if (synlig) startaLoop();
      else { cancelAnimationFrame(raf); korande = false; }
    }

    let iakttagare = null;
    if ("IntersectionObserver" in window) {
      iakttagare = new IntersectionObserver(poster => synlighet(poster[poster.length - 1].isIntersecting));
      iakttagare.observe(canvas);
    }

    storlek();
    valj(0);
    startaLoop();

    return {
      valj,
      kor: () => korande,
      synlighet,
      stopp() {
        stoppad = true;
        korande = false;
        cancelAnimationFrame(raf);
        clearInterval(timer);
        if (iakttagare) iakttagare.disconnect();
        avlyssnare.forEach(([el, typ, fn]) => el.removeEventListener(typ, fn));
      },
    };
  }

  // ---------- E-post ----------

  function epost() {
    document.querySelectorAll("a.epost[data-namn][data-doman]").forEach(a => {
      const adress = a.dataset.namn + "@" + a.dataset.doman;
      a.href = "mailto:" + adress;
      if (!a.textContent.trim()) a.textContent = adress;
    });
  }

  function init() {
    epost();
    const canvas = document.getElementById("natverk"), lista = document.getElementById("tjanster-lista");
    if (canvas && lista) start(canvas, lista);
  }

  window.Natverk = { former, sampla, konturpar, start };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
