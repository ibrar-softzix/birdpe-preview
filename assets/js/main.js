/* BirdPe marketing site — interactions (vanilla JS, no dependencies) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };

  /* ---------- Header + mobile drawer ---------- */
  var header = $(".site-header");
  var onScroll = function () { if (header) header.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  var drawer = $("#mobile-drawer"), toggle = $(".nav-toggle");
  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle("open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    if (toggle) toggle.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
    if (open) { var c = $(".drawer-close", drawer); if (c) c.focus(); } else if (toggle) toggle.focus({ preventScroll: true });
  }
  if (toggle) toggle.addEventListener("click", function () { setDrawer(true); });
  $$("[data-close]", drawer || document).forEach(function (el) { el.addEventListener("click", function () { setDrawer(false); }); });
  $$(".drawer-nav a", drawer || document).forEach(function (a) { a.addEventListener("click", function () { setDrawer(false); }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && drawer && drawer.classList.contains("open")) setDrawer(false); });
  window.BirdPe = { openMenu: function () { setDrawer(true); } };

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add("in"); });

  /* ---------- Generic tab helper ---------- */
  function tabs(tabSel, root, onSelect) {
    var list = $$(tabSel, root);
    list.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return; e.preventDefault();
        var n = list[(i + d + list.length) % list.length]; n.focus(); select(n);
      });
    });
    function select(t) {
      list.forEach(function (x) { x.setAttribute("aria-selected", String(x === t)); x.tabIndex = x === t ? 0 : -1; });
      onSelect(t);
    }
    list.forEach(function (x) { x.tabIndex = x.getAttribute("aria-selected") === "true" ? 0 : -1; });
  }

  /* ---------- Syntax highlighter (tiny, safe: works on textContent) ---------- */
  var esc = function (s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  function highlight(code) {
    var re = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(\d[\d_]*(?:\.\d+)?)\b|\b(import|from|const|let|await|new|require|echo|print|true|false|null|def|return|if|else|function|async)\b|(\$[A-Za-z_]\w*|-[uHdX]\b)|\b([A-Za-z_]\w*)(?=\()/g;
    var out = "", last = 0, m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index));
      var cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : m[4] ? "k" : m[5] ? "p" : "f";
      // a '#' inside URLs or hex is not a comment: only treat '#' as comment at line start or after spaces
      if (m[1] && m[1][0] === "#" && m.index > 0 && !/\s/.test(code[m.index - 1])) { out += esc(m[0]); last = re.lastIndex; continue; }
      if (m[1] && m[1].slice(0, 2) === "//" && code[m.index - 1] === ":") { out += esc(m[0]); last = re.lastIndex; continue; }
      out += '<span class="tk-' + cls + '">' + esc(m[0]) + "</span>";
      last = re.lastIndex;
    }
    return out + esc(code.slice(last));
  }
  $$("pre code, code[data-hl]").forEach(function (c) { c.innerHTML = highlight(c.textContent); });

  /* ---------- Code windows: language tabs + copy ---------- */
  $$("[data-codetabs]").forEach(function (win) {
    tabs(".lang-tab", win, function (t) {
      var lang = t.getAttribute("data-lang");
      $$("pre[data-lang]", win).forEach(function (p) { p.hidden = p.getAttribute("data-lang") !== lang; });
    });
    var btn = $("[data-copy]", win);
    if (btn) btn.addEventListener("click", function () {
      var vis = $$("pre", win).filter(function (p) { return !p.hidden; })[0];
      if (!vis) return;
      var txt = vis.textContent, label = $("span", btn);
      var done = function () { btn.classList.add("done"); label.textContent = "Copied"; setTimeout(function () { btn.classList.remove("done"); label.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
      function fallback() { var ta = document.createElement("textarea"); ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove(); done(); }
    });
  });

  /* ---------- Hero: live routing visualizer ---------- */
  var viz = $("#routing-viz");
  if (viz) {
    var gws = [
      { id: "PG-A", sr: 98.4, lat: 182, share: 46 },
      { id: "PG-B", sr: 97.1, lat: 214, share: 34 },
      { id: "PG-C", sr: 95.8, lat: 241, share: 20 }
    ];
    var down = false, count = 12480, txnN = 20931;
    var payments = [
      { amt: 14990, mode: "UPI", city: "Mumbai" }, { amt: 2499, mode: "Card", city: "Bengaluru" },
      { amt: 8750, mode: "NB", city: "Pune" }, { amt: 46200, mode: "Card", city: "Delhi" },
      { amt: 699, mode: "UPI", city: "Jaipur" }, { amt: 12350, mode: "UPI", city: "Hyderabad" }
    ];
    var pi = 0;
    var els = gws.map(function (g, i) {
      var root = $("#g" + i);
      return { root: root, sr: $("[data-sr]", root), lat: $("[data-lat]", root), bar: $("[data-bar]", root), pct: $("[data-pct]", root), wire: $("#w" + i) };
    });
    var log = $("#viz-log"), btn = $("#btn-failover");
    var reasons = { UPI: "best UPI success for this bank", Card: "best approvals on this network", NB: "healthiest for this bank" };

    function render(active) {
      gws.forEach(function (g, i) {
        var e = els[i], isDown = down && i === 0;
        e.root.classList.toggle("down", isDown);
        e.root.classList.toggle("active", i === active);
        e.sr.textContent = g.sr.toFixed(1) + "%";
        e.sr.className = "pill " + (g.sr >= 95 ? "good" : g.sr >= 90 ? "warn" : "bad");
        e.lat.textContent = g.lat + " ms";
        e.bar.style.width = g.share + "%";
        e.pct.textContent = g.share + "% traffic";
        e.wire.setAttribute("class", isDown ? "down" : i === active ? "active" : "");
      });
      var live = gws.filter(function (g, i) { return !(down && i === 0); });
      var w = live.reduce(function (a, g) { return a + g.share; }, 0) || 1;
      var sr = live.reduce(function (a, g) { return a + g.sr * g.share; }, 0) / w;
      var lat = live.reduce(function (a, g) { return a + g.lat * g.share; }, 0) / w;
      $("#vm-sr").textContent = sr.toFixed(1) + "%";
      $("#vm-lat").textContent = Math.round(lat) + " ms";
      $("#vm-count").textContent = count.toLocaleString("en-IN");
    }
    function jitter(v, d, lo, hi) { return Math.min(hi, Math.max(lo, v + (Math.random() * 2 - 1) * d)); }
    function tick() {
      gws.forEach(function (g, i) {
        if (down && i === 0) { g.sr = jitter(g.sr, 1.5, 58, 66); g.lat = Math.round(jitter(g.lat, 120, 1600, 2400)); return; }
        g.sr = +jitter(g.sr, 0.25, i === 0 ? 97.6 : i === 1 ? 96.4 : 95, i === 0 ? 98.9 : i === 1 ? 97.9 : 96.8).toFixed(1);
        g.lat = Math.round(jitter(g.lat, 12, 150 + i * 25, 205 + i * 30));
      });
      var p = payments[pi++ % payments.length];
      txnN++; count += 1 + Math.floor(Math.random() * 3);
      $("#viz-amt").textContent = inr(p.amt);
      $("#viz-meta").textContent = "Order #BP-" + txnN + " · " + p.city;
      $("#viz-txn").textContent = "txn_" + Math.random().toString(36).slice(2, 6) + "…" + Math.random().toString(36).slice(2, 5);
      $$(".chip", viz).forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-mode") === p.mode); });
      // choose best healthy gateway (score = sr - latency penalty)
      var best = 0, bestScore = -1;
      gws.forEach(function (g, i) { if (down && i === 0) return; var s = g.sr - g.lat / 400 + (p.mode === "Card" && i === 1 ? 0.9 : 0); if (s > bestScore) { bestScore = s; best = i; } });
      $("#viz-decision").textContent = "→ " + gws[best].id;
      log.innerHTML = down
        ? '<span class="err">✕ PG-A out of pool · SR ' + gws[0].sr.toFixed(0) + '%</span><span><b>' + gws[best].id + '</b> chosen · <span class="ok" style="display:inline">✓ ' + gws[best].lat + ' ms</span></span>'
        : '<span><b>' + gws[best].id + '</b> chosen · ' + reasons[p.mode] + '</span><span class="ok">✓ Captured in ' + gws[best].lat + ' ms</span>';
      render(best);
    }
    btn.addEventListener("click", function () {
      down = !down;
      if (down) {
        gws[0].sr = 61.2; gws[0].lat = 1840; gws[0].share = 0; gws[1].share = 68; gws[2].share = 32;
        btn.classList.add("restore"); $("span", btn).textContent = "Restore PG-A";
        log.innerHTML = '<span class="err">✕ PG-A down · SR 61%, timeouts</span><span class="ok">↻ Failover to PG-B in 38 ms · 0 lost</span>';
        $("#viz-decision").textContent = "failover → PG-B";
        render(1);
      } else {
        gws[0].sr = 98.1; gws[0].lat = 186; gws[0].share = 46; gws[1].share = 34; gws[2].share = 20;
        btn.classList.remove("restore"); $("span", btn).textContent = "Simulate Failover";
        log.innerHTML = '<span><b>PG-A</b> healthy · traffic ramping back</span><span class="ok">✓ Success rate normal</span>';
        render(0);
      }
      clearInterval(timer); timer = setInterval(tick, 2600);
    });
    render(0);
    var timer = reduceMotion ? null : setInterval(tick, 2600);
  }

  /* ---------- Home: routing strategy tabs ---------- */
  var STRATS = {
    sr: { title: "Success-Rate Routing", desc: "Each payment goes to the gateway with the best live success rate for its method, bank and card network.", pill: "LIVE",
      share: [62, 28, 10], down: -1, labels: ["98.4% SR", "97.1% SR", "95.8% SR"], sub: "score → route",
      code: '{\n  "strategy": "success_rate",\n  "window": "15m",\n  "dimensions": ["method", "issuer", "network"],\n  "min_sample": 200,\n  "fallback": ["pg_b", "pg_c"]\n}', file: "strategy: success_rate",
      m: [["+4.2<small>%</small>", "success rate uplift"], ["₹0", "extra cost per txn"], ["&lt;5ms", "routing decision"]] },
    cost: { title: "Cost Optimization", desc: "Payments go to the cheapest gateway that still meets your success-rate floor, so you save on MDR without losing conversions.", pill: "SAVING",
      share: [18, 24, 58], down: -1, labels: ["2.0% MDR", "1.9% MDR", "1.7% MDR"], sub: "min cost ≥ SR floor",
      code: '{\n  "strategy": "least_cost",\n  "sr_floor": 96.5,\n  "pricing": {\n    "pg_a": 2.00, "pg_b": 1.90, "pg_c": 1.70\n  },\n  "fallback": ["pg_b"]\n}', file: "strategy: least_cost",
      m: [["−18<small>%</small>", "lower processing cost"], ["96.5%", "success floor kept"], ["₹3.6L", "saved / month on ₹10 Cr"]] },
    failover: { title: "Zero-Downtime Failover", desc: "When a gateway's success rate drops or it starts timing out, BirdPe takes it out of the pool within milliseconds and retries on a healthy one.", pill: "PG-A DOWN",
      share: [0, 70, 30], down: 0, labels: ["61% SR ↓", "97.4% SR", "96.1% SR"], sub: "health check · 1s",
      code: '{\n  "strategy": "failover",\n  "trigger": {\n    "sr_below": 90,\n    "p95_latency_ms_above": 1500\n  },\n  "retry_on": ["timeout", "gateway_error"],\n  "cooldown": "5m"\n}', file: "strategy: failover",
      m: [["38<small>ms</small>", "time to fail over"], ["0", "payments lost"], ["99.99%", "checkout uptime"]] },
    lb: { title: "Traffic Load Balancing", desc: "Split volume across gateways by weight to protect against throttling, keep several PGs warm and meet volume commitments.", pill: "WEIGHTED",
      share: [40, 35, 25], down: -1, labels: ["weight 40", "weight 35", "weight 25"], sub: "weighted split",
      code: '{\n  "strategy": "weighted",\n  "weights": {\n    "pg_a": 40,\n    "pg_b": 35,\n    "pg_c": 25\n  },\n  "sticky_by": "customer_id"\n}', file: "strategy: weighted",
      m: [["3", "gateways kept warm"], ["0", "throttling incidents"], ["±1<small>%</small>", "split accuracy"]] }
  };
  var stPanel = $("#strat-panel");
  if (stPanel) {
    var applyStrat = function (key) {
      var s = STRATS[key];
      $("#st-title").textContent = s.title; $("#st-desc").textContent = s.desc; $("#st-pill").textContent = s.pill;
      $("#st-pill").style.cssText = s.down >= 0 ? "background:rgba(239,68,68,.16);color:#FCA5A5" : "";
      $("#st-code").innerHTML = highlight(s.code); $("#st-file").textContent = s.file; $("#fe-sub").textContent = s.sub;
      s.share.forEach(function (v, i) {
        var w = $("#fw" + i), isDown = s.down === i;
        w.setAttribute("class", "wire " + (isDown ? "off" : v > 0 ? "on" : ""));
        w.setAttribute("stroke-width", isDown ? 2 : (1.5 + v / 9).toFixed(1));
        $("#fp" + i).textContent = isDown ? "0%" : v + "%";
        $("#fp" + i).setAttribute("fill", isDown ? "#FCA5A5" : "#6EE7B7");
        $("#fl" + i).textContent = s.labels[i];
        $("#fn" + i + " rect").setAttribute("class", "node" + (isDown ? " dn" : ""));
      });
      s.m.forEach(function (m, i) { $("#m" + (i + 1) + "v").innerHTML = m[0]; $("#m" + (i + 1) + "k").textContent = m[1]; });
    };
    tabs(".strat-tab", document, function (t) { applyStrat(t.getAttribute("data-strat")); });
    applyStrat("sr");
  }

  /* ---------- Checkout preview ---------- */
  var co = $("#checkout-demo");
  if (co) {
    tabs(".co-tab", co, function (t) {
      var p = t.getAttribute("data-pane");
      $$(".co-pane", co).forEach(function (x) { x.hidden = x.getAttribute("data-pane") !== p; });
      $("#co-pay").textContent = p === "nb" ? "Pay ₹14,990 via HDFC" : p === "card" ? "Pay ₹14,990 securely" : "Pay ₹14,990";
    });
    $$(".bank", co).forEach(function (b) { b.addEventListener("click", function () { $$(".bank", co).forEach(function (x) { x.classList.remove("sel"); }); b.classList.add("sel"); $("#co-pay").textContent = "Pay ₹14,990 via " + b.textContent.slice(1).trim(); }); });
    $("#co-pay").addEventListener("click", function () { var b = this, t = b.textContent; b.textContent = "✓ Payment successful"; b.style.background = "#10B981"; setTimeout(function () { b.textContent = t; b.style.background = ""; }, 1800); });
    // decorative QR pattern (not a real payment code)
    var qr = $("#qr-svg");
    if (qr) {
      var s = "", seed = 7, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      var finder = function (x, y) { s += '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#001D55"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#001D55"/>'; };
      for (var y = 0; y < 29; y++) for (var x = 0; x < 29; x++) {
        var inF = (x < 8 && y < 8) || (x > 20 && y < 8) || (x < 8 && y > 20) || (x > 11 && x < 17 && y > 11 && y < 17);
        if (!inF && rnd() > 0.52) s += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#001D55"/>';
      }
      finder(0, 0); finder(22, 0); finder(0, 22);
      s += '<rect x="12" y="12" width="5" height="5" rx="1" fill="#184EFE"/>';
      qr.innerHTML = s;
    }
    var secs = 299, qt = $("#qr-timer");
    if (qt && !reduceMotion) setInterval(function () { secs = secs > 0 ? secs - 1 : 299; qt.textContent = "0" + Math.floor(secs / 60) + ":" + ("0" + (secs % 60)).slice(-2); }, 1000);
  }

  /* ---------- Routing page: rule builder ---------- */
  var rb = $("#rule-builder");
  if (rb) {
    var rules = [
      { cond: "method = UPI", pri: "PG-A", fb: "PG-B" },
      { cond: "amount > ₹50,000", pri: "PG-B", fb: "PG-C" }
    ];
    var condMap = { "method = UPI": { field: "method", op: "eq", value: "upi" }, "method = Card": { field: "method", op: "eq", value: "card" }, "card_network = RuPay": { field: "card_network", op: "eq", value: "rupay" }, "amount > ₹50,000": { field: "amount", op: "gt", value: 5000000 }, "issuer_bank = HDFC": { field: "issuer_bank", op: "eq", value: "HDFC" }, "method = NetBanking": { field: "method", op: "eq", value: "netbanking" }, "card_type = International": { field: "card_type", op: "eq", value: "international" } };
    var list = $("#rule-list"), json = $("#rule-json");
    var pgId = function (p) { return p.toLowerCase().replace("-", "_"); };
    function draw() {
      list.innerHTML = rules.map(function (r, i) {
        return '<div class="rule-item"><span class="n">' + (i + 1) + '</span><span class="d">If <b>' + esc(r.cond) + '</b> → route to <b>' + r.pri + '</b>, fall back to <b>' + r.fb + '</b></span><button class="x" type="button" aria-label="Remove rule ' + (i + 1) + '" data-i="' + i + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
      }).join("") + '<div class="rule-item default"><span class="n">∗</span><span class="d"><b>Everything else</b> → success-rate routing across all healthy PGs</span><span></span></div>';
      var obj = { name: "checkout-default", version: rules.length + 1, rules: rules.map(function (r, i) { return { priority: i + 1, when: condMap[r.cond], route_to: pgId(r.pri), fallback: [pgId(r.fb)] }; }), default: { strategy: "success_rate", pool: ["pg_a", "pg_b", "pg_c"] } };
      json.innerHTML = highlight(JSON.stringify(obj, null, 2));
      $$(".x", list).forEach(function (b) { b.addEventListener("click", function () { rules.splice(+b.getAttribute("data-i"), 1); draw(); }); });
    }
    var cS = $("#rb-cond"), pS = $("#rb-pri"), fS = $("#rb-fb"), msg = $("#rb-msg");
    function preview() {
      var same = pS.value === fS.value;
      msg.style.cssText = same ? "background:#FEF2F2;border-color:#FECACA;color:#991B1B" : "";
      $("span", msg).textContent = same ? "The fallback must be a different gateway from the priority PG." : "Payments where " + cS.value + " go to " + pS.value + " first. If it fails or slows down, they retry on " + fS.value + " automatically.";
      $("#rb-add").disabled = same;
    }
    [cS, pS, fS].forEach(function (s) { s.addEventListener("change", preview); });
    $("#rb-add").addEventListener("click", function () {
      if (pS.value === fS.value) return;
      rules.push({ cond: cS.value, pri: pS.value, fb: fS.value }); draw();
    });
    $("#rb-reset").addEventListener("click", function () { rules = [{ cond: "method = UPI", pri: "PG-A", fb: "PG-B" }]; draw(); });
    draw(); preview();
  }

  /* ---------- Pricing estimator ---------- */
  var est = $("#estimator");
  if (est) {
    var gmv = $("#gmv"), upl = $("#uplift"), plan = "growth";
    var rates = { starter: 2.0, growth: 1.75 };
    var gmvSteps = [100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
    var fmtL = function (n) { return n >= 1e7 ? "₹" + (n / 1e7).toFixed(n % 1e7 ? 1 : 0) + " Cr" : "₹" + (n / 1e5).toFixed(n % 1e5 ? 1 : 0) + " L"; };
    function calc() {
      var g = gmvSteps[+gmv.value], u = +upl.value / 10;
      gmv.style.setProperty("--p", (gmv.value / (gmvSteps.length - 1)) * 100 + "%");
      upl.style.setProperty("--p", ((upl.value - upl.min) / (upl.max - upl.min)) * 100 + "%");
      $("#gmv-out").textContent = fmtL(g); $("#uplift-out").textContent = "+" + u.toFixed(1) + "%";
      var r = rates[plan], fee = g * r / 100, gst = fee * 0.18;
      var recovered = plan === "starter" ? 0 : g * u / 100;
      $("#o-rate").textContent = r.toFixed(2) + "%";
      $("#o-fee").textContent = inr(fee);
      $("#o-gst").textContent = inr(gst);
      $("#o-rec").textContent = plan === "starter" ? "Not included" : inr(recovered);
      $("#o-net").textContent = plan === "starter" ? inr(fee + gst) : inr(recovered);
      $("#o-net-k").textContent = plan === "starter" ? "Estimated monthly cost (incl. GST)" : "Extra revenue recovered by routing / month";
      $("#o-note").textContent = plan === "starter" ? "Starter does not include multi-PG routing. Switch to Growth to see routing uplift." : "Estimate only. Uplift depends on your payment mix, banks and current gateway setup.";
      upl.disabled = plan === "starter";
    }
    $$(".seg button", est).forEach(function (b) { b.addEventListener("click", function () { plan = b.getAttribute("data-plan"); $$(".seg button", est).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); calc(); }); });
    gmv.addEventListener("input", calc); upl.addEventListener("input", calc); calc();
  }

  /* ---------- FAQ accordion ---------- */
  $$(".faq-item").forEach(function (it) {
    var q = $(".faq-q", it);
    q.addEventListener("click", function () { var o = !it.classList.contains("open"); it.classList.toggle("open", o); q.setAttribute("aria-expanded", String(o)); });
  });

  /* ---------- Developers: webhook explorer ---------- */
  var wh = $("#wh-explorer");
  if (wh) {
    tabs(".wh-btn", wh, function (t) {
      var k = t.getAttribute("data-wh");
      $$("pre[data-wh]", wh).forEach(function (p) { p.hidden = p.getAttribute("data-wh") !== k; });
      $("#wh-name").textContent = k;
    });
  }

  /* ---------- Contact form ---------- */
  var form = $("#demo-form");
  if (form) {
    var rules2 = {
      name: function (v) { return v.trim().length >= 2 || "Please enter your full name."; },
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "Please enter a valid work email."; },
      phone: function (v) { var d = v.replace(/[\s\-()+]/g, ""); return /^(91)?[6-9]\d{9}$/.test(d) || "Please enter a valid 10-digit Indian mobile number."; },
      company: function (v) { return v.trim().length >= 2 || "Please enter your company name."; },
      gmv: function (v) { return !!v || "Please choose your monthly volume."; },
      consent: function (v, el) { return el.checked || "Please agree so we can contact you."; }
    };
    function check(name) {
      var el = form.elements[name], fg = el.closest(".fg"), r = rules2[name](el.value, el);
      if (fg) { fg.classList.toggle("invalid", r !== true); var m = $(".err-msg", fg); if (m && r !== true) m.textContent = r; }
      el.setAttribute("aria-invalid", String(r !== true));
      return r === true;
    }
    Object.keys(rules2).forEach(function (n) {
      var el = form.elements[n];
      el.addEventListener("blur", function () { if (el.value || el.type === "checkbox") check(n); });
      el.addEventListener("input", function () { if (el.closest(".fg") && el.closest(".fg").classList.contains("invalid")) check(n); });
      el.addEventListener("change", function () { check(n); });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = Object.keys(rules2).map(check).every(Boolean);
      if (!ok) { var first = $(".fg.invalid .input, .fg.invalid .select, .fg.invalid input", form); if (first) first.focus(); return; }
      var btn = $("button[type=submit]", form); btn.disabled = true; btn.textContent = "Sending…";
      var data = new FormData(form);
      var ref = "BP-" + Date.now().toString(36).toUpperCase().slice(-6);
      data.append("ref", ref);
      var showDone = function (sent) {
        $("#form-wrap").hidden = true;
        var s = $("#form-success"); s.hidden = false;
        $("#success-ref").textContent = "Reference " + ref;
        $("#success-name").textContent = (form.elements.name.value.trim().split(" ")[0] || "there");
        if (!sent) {
          var body = ["Name: " + data.get("name"), "Email: " + data.get("email"), "Phone: " + data.get("phone"), "Company: " + data.get("company"), "Website: " + (data.get("website") || "-"), "Monthly volume: " + data.get("gmv"), "Interested in: " + data.getAll("interest").join(", "), "", data.get("message") || ""].join("\n");
          $("#success-text").innerHTML = "We couldn't reach our server just now. Please send your details by email and we'll reply within one business day.";
          var a = $("#success-mail"); a.hidden = false; a.href = "mailto:hello@birdpe.com?subject=" + encodeURIComponent("Demo request " + ref + " — " + data.get("company")) + "&body=" + encodeURIComponent(body);
        }
        s.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      };
      fetch(form.getAttribute("action"), { method: "POST", body: data, headers: { "Accept": "application/json" } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (j) { showDone(!!(j && j.ok)); })
        .catch(function () { showDone(false); });
    });
  }
})();
