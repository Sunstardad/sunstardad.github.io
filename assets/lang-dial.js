/* Taebong Labs language dial: KOR 91.6 · ENG 98.0 · JPN 104.4 MHz, turned with a jog shuttle.
   Load in <head> after any <link rel="alternate" hreflang>, not deferred:
     <link rel="stylesheet" href="/assets/lang-dial.css"><script src="/assets/lang-dial.js"></script>
   and put <div id="lang-dial" class="ld"></div> right under the page header
   (data-static="<selector>" on it names what blurs between stations; default <main>).

   Two ways a page can carry languages:
   - Address (the page has <link rel="alternate" hreflang="ko|en|ja">): each language is its own page;
     a tuned station sends the reader to that address.
   - Swap (no hreflang alternates): the Korean text stays in the page and is swapped in place:
       data-en / data-ja        the element's inner HTML in that language (Korean is kept in data-ko)
       data-en-<attr> / data-ja-<attr>   an attribute in that language (href, aria-label, content, alt…)
       data-lang="ko|en|ja"     a block shown only in that language (e.g. a bilingual privacy policy)
       class="ld-nojs"          shown only when this script does not run (e.g. the rule between two blocks)
     A language the page lacks is shown in English, with a short notice under the dial.
   The chosen language is kept in localStorage["taebonglabs.lang"] and followed by every page.
   After each swap the page gets document event "taebonglabs:lang" (detail.lang = shown language). */
(function () {
  "use strict";
  var KEY = "taebonglabs.lang", SOUND_KEY = "taebonglabs.sound";
  var STATIONS = [
    { code: "KOR", lang: "ko", at: 18, name: "한국어" },
    { code: "ENG", lang: "en", at: 50, name: "English" },
    { code: "JPN", lang: "ja", at: 82, name: "日本語" }
  ];
  var NOTICE = {
    ja: "日本語版は準備中です。英語で表示しています。",
    en: "This page is not available in English yet."
  };
  var HINT = [["ko", "다이얼을 돌려 언어를 고르세요"], ["en", "Turn the dial"], ["ja", "ダイヤルを回して言語を選択"]];
  var root = document.documentElement;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode: keep for this page only */ } }
  };
  var byLang = function (l) { return STATIONS.filter(function (s) { return s.lang === l; })[0]; };

  // ── Which language, before anything is drawn ──
  var alts = {};
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(function (l) {
    if (byLang(l.hreflang)) alts[l.hreflang] = new URL(l.href, location.href).pathname;
  });
  var urlMode = Object.keys(alts).length > 0;
  var pageLang = byLang((root.lang || "ko").slice(0, 2)) ? root.lang.slice(0, 2) : "ko";
  var saved = byLang(store.get(KEY)) ? store.get(KEY) : null;
  // Crawlers render with an English browser; keep them on the Korean text of swap pages.
  var bot = /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent);
  var browser = (navigator.language || "en").slice(0, 2).toLowerCase();
  var hash = /^#(ko|en|ja)$/.exec(location.hash);    // e.g. the App Store's English support link …/ezbible/#en
  var want = saved || (urlMode ? pageLang : hash ? hash[1] : bot ? "ko" : byLang(browser) ? browser : "en");

  if (urlMode && saved && saved !== pageLang) {
    var target = alts[saved] || alts.en;            // no page in that language: English
    if (target && target !== location.pathname) { location.replace(target + location.search + location.hash); return; }
  }
  if (!urlMode && want !== "ko") root.classList.add("ld-wait");

  // ── Swap pages ──
  var swapEls = [], attrEls = [], shownLang = null;
  function has(lang) {
    return lang === "ko" || !!document.querySelector("[data-" + lang + '],[data-lang="' + lang + '"]');
  }
  function prepareSwap() {
    swapEls = Array.prototype.slice.call(document.querySelectorAll("[data-en],[data-ja]"));
    swapEls.forEach(function (el) { if (!el.hasAttribute("data-ko")) el.setAttribute("data-ko", el.innerHTML); });
    document.querySelectorAll("*").forEach(function (el) {
      var names = {};
      Array.prototype.forEach.call(el.attributes, function (a) {
        var m = /^data-(?:en|ja)-(.+)$/.exec(a.name);
        if (m) names[m[1]] = true;
      });
      Object.keys(names).forEach(function (n) {
        if (el.hasAttribute(n) && !el.hasAttribute("data-ko-" + n)) el.setAttribute("data-ko-" + n, el.getAttribute(n));
        attrEls.push([el, n]);
      });
    });
  }
  function pick(el, order, suffix) {
    for (var i = 0; i < order.length; i++) {
      var v = el.getAttribute("data-" + order[i] + suffix);
      if (v !== null) return v;
    }
    return null;
  }
  function swap(lang) {
    var shown = has(lang) ? lang : "en";
    if (shown === shownLang) return shown;
    shownLang = shown;
    var order = shown === "ja" ? ["ja", "en", "ko"] : shown === "en" ? ["en", "ko"] : ["ko"];
    root.lang = shown;
    swapEls.forEach(function (el) { var v = pick(el, order, ""); if (v !== null) el.innerHTML = v; });
    attrEls.forEach(function (p) {
      var v = pick(p[0], order, "-" + p[1]);
      if (v === null) p[0].removeAttribute(p[1]); else p[0].setAttribute(p[1], v);
    });
    document.querySelectorAll("[data-lang]").forEach(function (b) { b.classList.toggle("ld-hide", b.getAttribute("data-lang") !== shown); });
    phrase();
    document.dispatchEvent(new CustomEvent("taebonglabs:lang", { detail: { lang: shown } }));
    return shown;
  }
  // Japanese: <wbr> between phrases, so with keep-all lines break 「準備ができたら / 灯します。」, never inside a word.
  // shortcut: a small rule over Intl.Segmenter words, not a real phrase model (BudouX); upgrade if breaks look wrong.
  var KANA = /[぀-ヿ㐀-鿿ｦ-ﾟ]/, HIRA = /[぀-ゟ]$/, CLOSE = /[、。，．！？!?）」』】〕〉》・：…]$/;
  var STARTS = /^[ァ-ヺ㐀-鿿々A-Za-z0-9（「『【〔〈《(]/, OPEN = /[（「『【〔〈《(]$/, LONE = /^[㐀-鿿]$/;
  var PARTICLE = /^(の|は|を|が|に|で|と|も|へ|や|から|まで|より)$/;
  var AFTER_TE = /^(いただ|くださ|おい|おき|おく|しま|ほし|もら|あげ|くれ|みる|みて|みた)/;   // 知って / おいて / いただきたい
  var GLUE = /([A-Za-z0-9.)）]) (?=(でも|には|では|から|まで|の|は|を|が|に|で|と|も|へ|や)(?![぀-ゟ]))/g;  // "HWP を" never breaks at the space
  var NUM = /([0-9]) ?(?=[぀-ヿ㐀-鿿])/g;   // 「1 時間」「1961年」 stay on one line (nbsp, or an invisible word joiner)
  // Only headings and short labels get phrase breaks; body text keeps ordinary Japanese breaking (CSS has the same list).
  var PHRASED = "h1, h2, h3, h4, figcaption, summary, button, dt, strong, footer, nav a, .say, .go, .cta, .link, .mail, .tag, .tally, .hint, .mono";
  function phrase() {
    var seg = window.Intl && Intl.Segmenter && new Intl.Segmenter("ja", { granularity: "word" });
    if (root.lang !== "ja") return;
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
      return KANA.test(n.data) && !n.parentNode.closest("script, style, svg, textarea, .ld") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach(function (n) {
      var parts = [], cur = "", text = n.data.replace(GLUE, "$1 ").replace(NUM, function (m, d) { return d + (m.length > 1 ? "\u00a0" : "\u2060"); });
      if (!seg || !n.parentNode.closest(PHRASED)) { if (text !== n.data) n.data = text; return; }
      var words = Array.from(seg.segment(text), function (x) { return x.segment; });
      words.forEach(function (w, i) {
        var prev = words[i - 1] || "", next = words[i + 1] || "";
        var brk = cur && !OPEN.test(cur) && !/^\s/.test(w) && !/\s$/.test(cur) && !/^[おご]$/.test(prev) &&
          ((CLOSE.test(cur) && !CLOSE.test(w)) ||
           (HIRA.test(cur) && STARTS.test(w) && !(LONE.test(w) && PARTICLE.test(next)) &&   // 折りたたみ式の: a lone kanji before a particle is a suffix
            !(/^[\u3400-\u9fff][\u3040-\u309f]$/.test(prev) && /^[\u3400-\u9fff]/.test(w)) &&  // 取り戻す, 読む箇所 stay whole
            !(/^[\u3040-\u309f]+い$/.test(prev) && /^[\u3400-\u9fff]/.test(w))) ||  // ほしい機能: an adjective stays with its noun
           (/[てで]$/.test(prev) && AFTER_TE.test(w)) ||
           (/^[はをが]$/.test(prev) && !HIRA.test(words[i - 2] || "") && /^[\u3040-\u309f]{2}/.test(w) && !/^な/.test(w)));   // 機能は / ありますか (not では / ない)
        if (brk) { parts.push(cur); cur = ""; }
        cur += w;
      });
      parts.push(cur);
      if (parts.length < 2 && text === n.data) return;
      var frag = document.createDocumentFragment();
      parts.forEach(function (t, i) { if (i) frag.appendChild(document.createElement("wbr")); frag.appendChild(document.createTextNode(t)); });
      n.parentNode.replaceChild(frag, n);
    });
    root.classList.add("ld-phrased");
  }

  // The language actually on screen when `lang` is tuned (address pages fall back to English).
  function shownFor(lang) { return urlMode ? (alts[lang] ? lang : "en") : has(lang) ? lang : "en"; }

  // ── Dial ──
  var MIN = 88, MAX = 108, DEG_PER_UNIT = 7.2;       // scale 0–100 over two turns (720°)
  var LOCK = 1.2;                                     // locked within; at rest the dial is always pulled to a station
  var toMHz = function (v) { return (MIN + (MAX - MIN) * v / 100).toFixed(1); };
  var f, current, heard, user = false, dragging = false, navTimer;
  var host, needle, knob, freq, lamp, hint, bodies = [];

  function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }

  function build() {
    host = document.getElementById("lang-dial");
    // What blurs between stations: <main>, or the selector in data-static when the dial sits inside <main>.
    bodies = document.querySelectorAll((host && host.getAttribute("data-static")) || "main");
    bodies.forEach(function (b) { b.classList.add("ld-static"); });
    var start = byLang(want);
    f = start.at; current = heard = start;
    if (!urlMode) { prepareSwap(); swap(want); } else phrase();
    if (!host) return;

    var nav = el("nav", "ld-sr", host);
    nav.setAttribute("aria-label", "언어 · Language · 言語");
    STATIONS.forEach(function (s) {
      var a = el("a", "", nav);
      a.href = urlMode ? (alts[s.lang] || alts.en) : "#"; a.hreflang = s.lang; a.lang = s.lang; a.textContent = s.name;
      a.addEventListener("click", function (e) { e.preventDefault(); user = true; f = s.at; render(); commit(0); });
      nav.appendChild(document.createTextNode(" "));
    });

    var radio = el("div", "ld-radio", host);
    var dial = el("div", "ld-dial", radio); dial.setAttribute("aria-hidden", "true");
    el("span", "ld-band", dial).textContent = "LANGUAGE · MHz";
    var stations = el("div", "ld-stations", dial), scale = el("div", "ld-scale", dial);
    needle = el("div", "ld-needle", dial);
    for (var i = 0; i <= 100; i++) {
      var t = el("i", "ld-tick" + (i % 10 === 0 ? " big" : i % 5 === 0 ? " mid" : ""), scale);
      t.style.left = i + "%"; t.style.height = (i % 10 === 0 ? 20 : i % 5 === 0 ? 14 : 8) + "px";
      if (i % 10 === 0) { var n = el("span", "ld-num", scale); n.style.left = i + "%"; n.textContent = toMHz(i).replace(".0", ""); }
    }
    STATIONS.forEach(function (s) {
      var b = el("span", "ld-station", stations);   // mouse/touch only: keyboard uses the knob and the hidden links
      b.style.left = s.at + "%"; b.textContent = s.code; b.lang = s.lang;
      b.addEventListener("click", function (e) { e.stopPropagation(); user = true; glideTo(s.at); });
      s.el = b;
    });
    dial.addEventListener("click", function (e) {      // tap the glass: the needle goes to the nearest station
      var r = scale.getBoundingClientRect(), f0;
      f0 = (e.clientX - r.left) / r.width * 100;
      user = true; glideTo(STATIONS.reduce(function (a, s) { return Math.abs(s.at - f0) < Math.abs(a.at - f0) ? s : a; }).at);
    });

    var box = el("div", "ld-knob-box", radio);
    knob = el("div", "ld-knob", box);
    knob.tabIndex = 0; knob.setAttribute("role", "slider");
    knob.setAttribute("aria-label", "언어 다이얼 · Language dial · 言語ダイヤル");
    knob.setAttribute("aria-valuemin", MIN); knob.setAttribute("aria-valuemax", MAX);
    el("div", "ld-cap", knob); el("div", "ld-dot", knob);
    var meta = el("div", "ld-meta", box);
    lamp = el("span", "ld-lamp", meta); freq = el("span", "", meta);
    var mute = el("button", "ld-mute", meta); mute.type = "button";
    var showMute = function () { mute.textContent = muted ? "♪ OFF" : "♪ ON"; mute.setAttribute("aria-pressed", String(muted)); };
    mute.setAttribute("aria-label", "소리 · Sound · サウンド"); showMute();
    mute.addEventListener("click", function () { muted = !muted; store.set(SOUND_KEY, muted ? "off" : "on"); showMute(); render(); });
    hint = el("p", "ld-hint", host);

    // Jog shuttle: drag around, wheel, keys.
    var lastAngle = null;
    var angleAt = function (e) { var r = knob.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
    knob.addEventListener("pointerdown", function (e) { user = true; dragging = true; wheelFrom = null; audio(); cancelAnimationFrame(glide); knob.setPointerCapture(e.pointerId); lastAngle = angleAt(e); });
    knob.addEventListener("pointermove", function (e) {
      if (lastAngle === null) return;
      var a = angleAt(e), delta = a - lastAngle;
      if (delta > 180) delta -= 360; if (delta < -180) delta += 360;
      lastAngle = a; setF(f + delta / DEG_PER_UNIT);
    });
    ["pointerup", "pointercancel"].forEach(function (type) {
      knob.addEventListener(type, function () { lastAngle = null; dragging = false; rest(); });
    });
    knob.addEventListener("wheel", function (e) {
      e.preventDefault(); user = true; audio(); cancelAnimationFrame(glide);
      if (wheelFrom === null) wheelFrom = f;
      var unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;   // Firefox reports lines, not pixels
      setF(f + (e.deltaY + e.deltaX) * unit * 0.03);
    }, { passive: false });
    knob.addEventListener("keydown", function (e) {
      var last = STATIONS.length - 1;
      var next = function () { glideTo((STATIONS.filter(function (s) { return s.at > f + 0.05; })[0] || STATIONS[last]).at); };
      var prev = function () { glideTo((STATIONS.filter(function (s) { return s.at < f - 0.05; }).pop() || STATIONS[0]).at); };
      var map = {
        ArrowRight: next, ArrowUp: next, PageUp: next, ArrowLeft: prev, ArrowDown: prev, PageDown: prev,
        Home: function () { glideTo(STATIONS[0].at); }, End: function () { glideTo(STATIONS[last].at); }
      };
      if (map[e.key]) { e.preventDefault(); user = true; wheelFrom = null; audio(); map[e.key](); }
    });
    render();
  }

  // ── Sound: band-passed white noise + a whistle near a station + a chime on lock (Web Audio only) ──
  var ac, master, noiseGain, whistle, whistleGain, muted = store.get(SOUND_KEY) === "off", motion = 0, stopTimer;
  function audio() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    var buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 3 : 1);   // the odd tick
    var src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    var bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1700; bp.Q.value = 0.6;
    noiseGain = ac.createGain(); noiseGain.gain.value = 0;
    src.connect(bp).connect(noiseGain).connect(master); src.start();
    whistle = ac.createOscillator(); whistle.type = "sine";
    whistleGain = ac.createGain(); whistleGain.gain.value = 0;
    whistle.connect(whistleGain).connect(master); whistle.start();
  }
  function chime() {
    if (!ac || muted) return;
    var t = ac.currentTime;
    [[660, 0], [990, 0.07]].forEach(function (p) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = p[0]; g.gain.setValueAtTime(0, t + p[1]);
      g.gain.linearRampToValueAtTime(0.05, t + p[1] + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + p[1] + 0.45);
      o.connect(g).connect(master); o.start(t + p[1]); o.stop(t + p[1] + 0.5);
    });
  }
  function sound(dist) {
    if (!ac) return;
    var t = ac.currentTime, off = Math.min(dist / 6, 1);
    noiseGain.gain.setTargetAtTime(muted ? 0 : motion * (0.03 + 0.32 * off), t, 0.03);
    var w = dist > 0.6 && dist < 7 ? (1 - dist / 7) * 0.035 : 0;
    whistle.frequency.setTargetAtTime(220 + dist * 140, t, 0.02);
    whistleGain.gain.setTargetAtTime(muted ? 0 : motion * w, t, 0.03);
  }
  function moved() {                                  // sound only while turning; it dies down when the dial stops
    motion = 1; clearTimeout(stopTimer); clearTimeout(navTimer);
    stopTimer = setTimeout(function () { motion = 0; sound(nearest().d); rest(); }, 220);
  }

  // ── State ──
  function nearest() {
    var best = STATIONS[0], d = Infinity;
    STATIONS.forEach(function (s) { var x = Math.abs(f - s.at); if (x < d) { d = x; best = s; } });
    return { s: best, d: d };
  }
  function render() {
    var n = nearest(), s = n.s, d = n.d, on = d < LOCK;
    needle.style.left = "calc(4% + " + f + " * 0.92%)";
    knob.style.transform = "rotate(" + ((f - STATIONS[0].at) * DEG_PER_UNIT) + "deg)";
    freq.textContent = toMHz(f);
    STATIONS.forEach(function (x) { x.el.classList.toggle("on", on && x === s); });
    lamp.classList.toggle("on", on);
    current = on ? s : null;
    if (on && heard !== s) {                            // chime once per station: heard resets only well away from it
      heard = s; chime();
      if (!urlMode) { swap(s.lang); if (user) store.set(KEY, s.lang); }
    }
    if (d > 3) heard = null;
    var notice = on && shownFor(s.lang) !== s.lang ? NOTICE[s.lang] : "";
    if (hint.getAttribute("data-notice") !== notice) {
      hint.setAttribute("data-notice", notice); hint.classList.toggle("notice", !!notice);
      if (notice) hint.textContent = notice;
      else { hint.textContent = ""; HINT.forEach(function (h, i) { if (i) hint.appendChild(document.createTextNode(" · ")); var x = el("span", "", hint); x.lang = h[0]; x.textContent = h[1]; }); }
    }
    var fuzz = on ? 0 : Math.min((d - LOCK) / 8, 1);     // between stations the page crackles too
    bodies.forEach(function (b) {
      b.classList.toggle("ld-fuzz", fuzz > 0);
      b.style.setProperty("--ld-noise", (fuzz * 0.5).toFixed(2));
      b.style.opacity = fuzz > 0 ? (1 - fuzz * 0.45).toFixed(2) : "";
      b.style.filter = fuzz > 0.05 ? "blur(" + (fuzz * 1.2).toFixed(2) + "px)" : "";
    });
    knob.setAttribute("aria-valuenow", toMHz(f));
    knob.setAttribute("aria-valuetext", on ? s.name : toMHz(f) + " MHz");
    sound(d);
  }
  function setF(v) { f = Math.max(0, Math.min(100, v)); moved(); render(); }
  // The dial came to rest: keep the choice, and on address pages go to that language's page.
  // A wheel turn that moved the dial on purpose (WHEEL_STEP) goes on to the next station that way,
  // so slow notch-by-notch turning is not pulled back to where it started.
  var wheelFrom = null, WHEEL_STEP = 0.8;   // about 27px of wheel: a mouse notch is 50–120, a stray trackpad brush less
  function rest() {
    if (!user || dragging) return;
    var n = nearest(), from = wheelFrom;
    wheelFrom = null;
    if (from !== null && Math.abs(f - from) >= WHEEL_STEP) {
      var dir = f > from ? 1 : -1;
      if ((n.s.at - from) * dir < 0.05) {               // nearest is still behind: take the next one ahead (a fast spin keeps the nearest)
        var ahead = STATIONS.filter(function (s) { return (s.at - from) * dir > 0.05; });
        var to = dir > 0 ? ahead[0] : ahead.pop();
        if (to) n = { s: to, d: Math.abs(to.at - f) };
      }
    }
    if (n.d > 0.05) glideTo(n.s.at);                  // never left between stations: pulled to the nearest one
    else commit(350);
  }
  function commit(delay) {
    var lang = current ? current.lang : nearest().s.lang;
    store.set(KEY, lang);
    if (!urlMode) { swap(lang); return; }
    var to = alts[lang] || alts.en;
    clearTimeout(navTimer);
    if (to && to !== location.pathname) navTimer = setTimeout(function () { location.replace(to); }, delay);
  }

  var glide;
  function glideTo(target) {
    audio(); cancelAnimationFrame(glide);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setF(target); return; }
    (function step() {
      var diff = target - f;
      if (Math.abs(diff) < 0.05) { setF(target); return; }
      setF(f + diff * 0.12 + Math.sign(diff) * 0.05);
      glide = requestAnimationFrame(step);
    })();
  }

  function start() {
    try { build(); } finally { root.classList.remove("ld-wait"); root.classList.add("ld-ready"); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
