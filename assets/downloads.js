/* Download counter for Pixel Nile Games.
   Reads the public GitHub Releases of this repository (each game file is a release asset)
   and shows how many times each game was downloaded. No server, no tracking. */
(function () {
  var API = "https://api.github.com/repos/eng4d4m/Adam/releases?per_page=100";
  var CACHE_KEY = "pn_downloads_v1";
  var CACHE_MS = 10 * 60 * 1000;
  var MIN_SHOWN = 10;            // below this a count looks empty, so it is hidden

  // "last-shadow-2-v1.1" -> "last-shadow-2", "corner-market-android" -> "corner-market"
  function gameOf(tag) {
    return tag.replace(/-(v[\d.]+|windows|android)$/i, "");
  }

  function fmt(n) {
    return n.toLocaleString("en-US");
  }

  function load(done) {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c && Date.now() - c.t < CACHE_MS) { done(c.d); return; }
    } catch (e) {}
    fetch(API).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); }).then(function (rels) {
      var per = {};
      rels.forEach(function (r) {
        var g = gameOf(r.tag_name);
        r.assets.forEach(function (a) { per[g] = (per[g] || 0) + a.download_count; });
      });
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: per })); } catch (e) {}
      done(per);
    }).catch(function () { /* no counts: the page simply stays as it is */ });
  }

  function badge(n, big) {
    var s = document.createElement("span");
    s.className = "pn-dl" + (big ? " pn-dl-big" : "");
    s.textContent = "⬇ " + fmt(n) + " تحميل";
    return s;
  }

  var css = document.createElement("style");
  css.textContent =
    ".pn-dl{display:inline-flex;align-items:center;gap:4px;font-weight:800;font-size:14px;opacity:.85;direction:rtl}" +
    ".pn-dl-big{font-size:17px;opacity:1}" +
    ".pn-dl-under{display:block;margin-top:10px}";
  document.head.appendChild(css);

  load(function (per) {
    // home page: a badge on every game card, and the total under the title
    var total = 0;
    Object.keys(per).forEach(function (k) { total += per[k]; });
    document.querySelectorAll("a.card[href]").forEach(function (card) {
      var g = card.getAttribute("href").replace(/\/$/, "").split("/").pop();
      var n = per[g] || 0;
      if (n < MIN_SHOWN) return;
      var t = card.querySelector(".t") || card;
      var free = t.querySelector(".free");
      var b = badge(n);
      if (free && free.parentNode) free.parentNode.insertBefore(b, free.nextSibling); else t.appendChild(b);
    });
    var head = document.querySelector("[data-dl-total]");
    if (head && total >= MIN_SHOWN) head.appendChild(badge(total, true));

    // game page: under the first download button of each kind
    var seen = {};
    document.querySelectorAll("a.dl[href*='/releases/download/']").forEach(function (a) {
      var tag = a.getAttribute("href").split("/releases/download/")[1].split("/")[0];
      var g = gameOf(tag);
      if (seen[g]) return;
      seen[g] = true;
      var n = per[g] || 0;
      if (n < MIN_SHOWN) return;
      var b = badge(n, true);
      b.classList.add("pn-dl-under");
      // two buttons side by side (Windows + Android): put the count under the pair
      var host = a.parentNode.querySelectorAll("a.dl").length > 1 ? a.parentNode : a;
      host.parentNode.insertBefore(b, host.nextSibling);
    });
  });
})();
