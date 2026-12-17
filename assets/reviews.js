/* Ratings & suggestions for Pixel Nile Games.
   Talks to a small Cloudflare Worker (see PUBLISHING.md). Adds a section at the end of every game page,
   and the average rating on the game cards of the home page. */
(function () {
  var API = "";                 // the Worker address, e.g. https://pixelnile-reviews.NAME.workers.dev
  var TURNSTILE_SITEKEY = "";   // optional: Cloudflare Turnstile site key (anti-spam)
  if (!API) return;

  var GAMES = ["arcade-tycoon", "kickflip", "frontline", "naughty-cat", "my-town", "rooftops", "chaos-city", "last-shadow", "last-shadow-2", "alam-alfayoum", "brick-realms", "turbo-rally", "farm", "corner-market"];
  var path = location.pathname.replace(/\/index\.html$/, "").replace(/\/$/, "").split("/");
  var game = path[path.length - 1];

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function stars(n, size) {
    var s = el("span", { class: "rv-stars", style: size ? "font-size:" + size + "px" : "" });
    for (var i = 1; i <= 5; i++) s.appendChild(el("span", { class: i <= Math.round(n) ? "on" : "", text: "★" }));
    return s;
  }
  function ago(ms) {
    var d = Math.floor((Date.now() - ms) / 86400000);
    if (d < 1) return "اليوم";
    if (d === 1) return "أمس";
    if (d < 30) return "منذ " + d + " يومًا";
    return new Date(ms).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
  }

  var css = document.createElement("style");
  css.textContent = [
    ".rv{max-width:980px;margin:40px auto;padding:0 20px;direction:rtl;font-family:inherit;color:inherit}",
    ".rv h2{margin:0 0 18px;font-size:30px}",
    ".rv-box{background:rgba(127,127,127,.10);border:2px solid rgba(127,127,127,.30);border-radius:18px;padding:18px 20px;margin-bottom:16px}",
    ".rv-top{display:flex;gap:26px;align-items:center;flex-wrap:wrap}",
    ".rv-avg{text-align:center;min-width:130px}",
    ".rv-avg b{display:block;font-size:54px;line-height:1.1}",
    ".rv-avg small{opacity:.75;font-weight:700}",
    ".rv-dist{flex:1;min-width:220px}",
    ".rv-row{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700}",
    ".rv-row .bar{flex:1;height:9px;border-radius:6px;background:rgba(127,127,127,.25);overflow:hidden}",
    ".rv-row .bar i{display:block;height:100%;background:#f5b301}",
    ".rv-stars span{color:rgba(127,127,127,.45)}.rv-stars span.on{color:#f5b301}",
    ".rv-tabs{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}",
    ".rv-tab{font:inherit;font-weight:800;padding:7px 16px;border-radius:30px;border:2px solid rgba(127,127,127,.4);background:transparent;color:inherit;cursor:pointer}",
    ".rv-tab.on{background:#f5b301;border-color:#f5b301;color:#1d1608}",
    ".rv-pick{font-size:38px;cursor:pointer;user-select:none;margin-bottom:8px;display:inline-block}",
    ".rv-pick span{color:rgba(127,127,127,.45);padding:0 2px;transition:transform .1s}.rv-pick span.on{color:#f5b301}.rv-pick span:hover{transform:scale(1.15)}",
    ".rv input,.rv textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px 12px;border-radius:12px;border:2px solid rgba(127,127,127,.35);background:rgba(255,255,255,.85);color:#1d1608;margin-bottom:10px}",
    ".rv textarea{min-height:96px;resize:vertical}",
    ".rv-send{font:inherit;font-weight:900;font-size:17px;padding:10px 26px;border-radius:14px;border:0;background:#2f8f4e;color:#fff;cursor:pointer}",
    ".rv-send:disabled{opacity:.55;cursor:default}",
    ".rv-msg{font-weight:800;margin-top:8px}",
    ".rv-item{border-top:1px solid rgba(127,127,127,.25);padding:12px 0}",
    ".rv-item:first-child{border-top:0}",
    ".rv-head{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-weight:800}",
    ".rv-head small{opacity:.65;font-weight:700}",
    ".rv-tag{font-size:12px;font-weight:900;padding:1px 10px;border-radius:20px;background:#3a7bd5;color:#fff}",
    ".rv-body{margin-top:4px;white-space:pre-wrap;word-break:break-word}",
    ".rv-more{font:inherit;font-weight:800;margin-top:10px;padding:8px 18px;border-radius:12px;border:2px solid rgba(127,127,127,.4);background:transparent;color:inherit;cursor:pointer}",
    ".rv-empty{opacity:.75;font-weight:700;padding:8px 0}",
    ".rv-hp{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden;clip:rect(0 0 0 0);opacity:0}",
    ".pn-rate{display:inline-flex;align-items:center;gap:4px;font-weight:800;font-size:14px;direction:rtl}",
    ".pn-rate b{color:#f5b301}"
  ].join("\n");
  document.head.appendChild(css);

  // ---------------------------------------------------------------- home page: average on each card
  if (GAMES.indexOf(game) < 0) {
    var cards = document.querySelectorAll("a.card[href]");
    if (!cards.length) return;
    fetch(API + "/summary").then(function (r) { return r.json(); }).then(function (sum) {
      cards.forEach(function (card) {
        var g = card.getAttribute("href").replace(/\/$/, "").split("/").pop();
        var s = sum[g];
        if (!s || s.reviews < 3) return;      // a couple of votes is not a rating yet
        var t = card.querySelector(".t") || card;
        var free = t.querySelector(".free");
        var b = el("span", { class: "pn-rate" }, [el("b", { text: "★ " + s.avg.toFixed(1) }), " (" + s.reviews + " تقييم)"]);
        if (free && free.parentNode) free.parentNode.insertBefore(b, free.nextSibling); else t.appendChild(b);
      });
    }).catch(function () {});
    return;
  }

  // ---------------------------------------------------------------- game page section
  var sec = el("section", { class: "rv", id: "reviews" });
  var footer = document.querySelector("footer");
  if (footer) footer.parentNode.insertBefore(sec, footer); else document.body.appendChild(sec);

  sec.appendChild(el("h2", { text: "التقييمات والاقتراحات" }));
  var top = el("div", { class: "rv-box rv-top" });
  sec.appendChild(top);

  // ---- form
  var kind = "review", picked = 0, token = "";
  var form = el("div", { class: "rv-box" });
  sec.appendChild(form);
  var tReview = el("button", { class: "rv-tab on", type: "button", text: "★ اكتب تقييمًا" });
  var tIdea = el("button", { class: "rv-tab", type: "button", text: "💡 اقترح فكرة" });
  form.appendChild(el("div", { class: "rv-tabs" }, [tReview, tIdea]));
  var pick = el("div", { class: "rv-pick", role: "radiogroup", "aria-label": "التقييم" });
  for (var i = 1; i <= 5; i++) (function (n) {
    pick.appendChild(el("span", { text: "★", role: "radio", "aria-label": n + " نجوم", tabindex: "0",
      onclick: function () { setPick(n); }, onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") setPick(n); } }));
  })(i);
  function setPick(n) {
    picked = n;
    [].forEach.call(pick.children, function (s, k) { s.className = k < n ? "on" : ""; });
  }
  var name = el("input", { maxlength: "40", placeholder: "اسمك (اختياري)" });
  var body = el("textarea", { maxlength: "800", placeholder: "ما رأيك في اللعبة؟" });
  var hp = el("input", { class: "rv-hp", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  var send = el("button", { class: "rv-send", type: "button", text: "إرسال" });
  var msg = el("div", { class: "rv-msg" });
  var captcha = el("div");
  form.appendChild(pick); form.appendChild(name); form.appendChild(body); form.appendChild(hp);
  form.appendChild(captcha); form.appendChild(send); form.appendChild(msg);
  function setKind(k) {
    kind = k;
    tReview.className = "rv-tab" + (k === "review" ? " on" : "");
    tIdea.className = "rv-tab" + (k === "suggestion" ? " on" : "");
    pick.style.display = k === "review" ? "" : "none";
    body.placeholder = k === "review" ? "ما رأيك في اللعبة؟" : "ما الذي تحب أن نضيفه أو نحسّنه؟";
    msg.textContent = "";
  }
  tReview.addEventListener("click", function () { setKind("review"); });
  tIdea.addEventListener("click", function () { setKind("suggestion"); });

  if (TURNSTILE_SITEKEY) {
    window.pnTurnstile = function (t) { token = t; };
    captcha.innerHTML = '<div class="cf-turnstile" data-sitekey="' + TURNSTILE_SITEKEY + '" data-callback="pnTurnstile" data-language="ar" style="margin-bottom:10px"></div>';
    var ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    ts.async = true;
    document.head.appendChild(ts);
  }

  send.addEventListener("click", function () {
    var text = body.value.trim();
    if (kind === "review" && !picked) { msg.textContent = "اختر عدد النجوم أولًا."; return; }
    if (text.length < 3) { msg.textContent = "اكتب بضع كلمات على الأقل."; return; }
    send.disabled = true;
    msg.textContent = "جارٍ الإرسال…";
    fetch(API + "/reviews", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game: game, kind: kind, stars: picked, name: name.value, body: text, website: hp.value, token: token })
    }).then(function (r) { return r.json().then(function (j) { return [r.status, j]; }); }).then(function (res) {
      if (res[1].ok) {
        msg.textContent = kind === "review" ? "شكرًا على تقييمك! ✓" : "شكرًا على اقتراحك! سنقرؤه. ✓";
        body.value = ""; setPick(0);
        load(true);
      } else {
        msg.textContent = { limit: "وصلت إلى الحد اليومي للمشاركات في هذه اللعبة. شكرًا لك!", captcha: "تعذّر التحقق، حدّث الصفحة وحاول مجددًا." }[res[1].error] || "تعذّر الإرسال، حاول مرة أخرى.";
      }
      if (window.turnstile) try { window.turnstile.reset(); } catch (e) {}
    }).catch(function () { msg.textContent = "تعذّر الاتصال، حاول مرة أخرى."; }).then(function () { send.disabled = false; });
  });

  // ---- list
  var listBox = el("div", { class: "rv-box" });
  sec.appendChild(listBox);
  var filter = "", offset = 0;
  var fAll = el("button", { class: "rv-tab on", type: "button", text: "الكل" });
  var fRev = el("button", { class: "rv-tab", type: "button", text: "التقييمات" });
  var fIdea = el("button", { class: "rv-tab", type: "button", text: "الاقتراحات" });
  var list = el("div");
  var more = el("button", { class: "rv-more", type: "button", text: "عرض المزيد" });
  listBox.appendChild(el("div", { class: "rv-tabs" }, [fAll, fRev, fIdea]));
  listBox.appendChild(list);
  listBox.appendChild(more);
  [[fAll, ""], [fRev, "review"], [fIdea, "suggestion"]].forEach(function (p) {
    p[0].addEventListener("click", function () {
      filter = p[1];
      [fAll, fRev, fIdea].forEach(function (b) { b.className = "rv-tab" + (b === p[0] ? " on" : ""); });
      load(true);
    });
  });
  more.addEventListener("click", function () { load(false); });

  function drawSummary(s) {
    top.innerHTML = "";
    var avg = el("div", { class: "rv-avg" }, [el("b", { text: s.reviews ? s.avg.toFixed(1) : "—" }), stars(s.avg, 24),
      el("small", { text: s.reviews ? s.reviews + " تقييم" : "لا توجد تقييمات بعد" })]);
    var dist = el("div", { class: "rv-dist" });
    var max = Math.max(1, s.reviews);
    for (var n = 5; n >= 1; n--) {
      var fill = el("i"); fill.style.width = (100 * (s.dist[n] || 0) / max) + "%";
      dist.appendChild(el("div", { class: "rv-row" }, [el("span", { text: n + " ★" }), el("div", { class: "bar" }, [fill]), el("span", { text: String(s.dist[n] || 0) })]));
    }
    top.appendChild(avg); top.appendChild(dist);
    if (s.suggestions) top.appendChild(el("div", { class: "rv-avg" }, [el("b", { text: String(s.suggestions) }), el("small", { text: "اقتراح" })]));
  }
  function drawItem(it) {
    var head = el("div", { class: "rv-head" }, [
      el("span", { text: it.name || "زائر" }),
      it.kind === "review" ? stars(it.stars, 16) : el("span", { class: "rv-tag", text: "اقتراح" }),
      el("small", { text: ago(it.created) })]);
    return el("div", { class: "rv-item" }, [head, el("div", { class: "rv-body", text: it.body })]);
  }
  function load(reset) {
    if (reset) { offset = 0; list.innerHTML = ""; }
    more.style.display = "none";
    fetch(API + "/reviews?game=" + game + "&kind=" + filter + "&offset=" + offset).then(function (r) { return r.json(); }).then(function (d) {
      drawSummary(d.summary);
      if (!d.items.length && !offset) {
        list.appendChild(el("div", { class: "rv-empty", text: filter === "suggestion" ? "لا توجد اقتراحات بعد. شاركنا فكرتك!" : "كن أول من يقيّم هذه اللعبة!" }));
      }
      d.items.forEach(function (it) { list.appendChild(drawItem(it)); });
      offset += d.items.length;
      more.style.display = d.more ? "" : "none";
    }).catch(function () {
      if (!offset) sec.style.display = "none";   // service unreachable: hide the section instead of showing errors
    });
  }
  load(true);
})();
