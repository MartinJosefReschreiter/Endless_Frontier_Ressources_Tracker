/*
 * claude-adapter.js — lets the tracker run outside claude.ai.
 *
 * The tracker talks to the claude.ai artifact runtime only through
 * `window.claude.use(name)`. On claude.ai that object comes from the platform.
 * Everywhere else this file provides a stand-in with the same shape:
 *
 *   use("sample")    → screenshot reading and translation. Only available when the
 *                      visitor has stored their own Anthropic API key (Settings →
 *                      "Screenshot reading"). Without a key it resolves to null and
 *                      the tracker already shows "please enter manually".
 *   use("user")      → null. No login: everybody is a guest.
 *   use("db")        → null. Data stays in this browser's localStorage, exactly
 *                      like guests on claude.ai today.
 *   use("downloads") → saves files through a normal browser download.
 *   anything else    → null.
 *
 * The tracker's own code does not change: every call site already handles null.
 *
 * Load it as a classic <script> before the tracker's scripts (build.py does that).
 * If a real `window.claude` already exists, this file does nothing.
 */
(function () {
  "use strict";
  if (window.claude) return;

  var KEY = "efrt_open_apikey";        // the visitor's Anthropic API key (this browser only)
  var CFG = "efrt_open_ai";            // {model, translate}
  var DEFAULT_MODEL = "claude-opus-5-5";
  // The tracker asks for a "tier". The adapter keeps one model and maps the tier to effort.
  // GUESS: quick→low, default→medium, complex→high is a starting point, not measured.
  var EFFORT = { quick: "low", "default": "medium", complex: "high" };
  var MAX_IMAGES = 20;                 // per request; the tracker splits larger batches
  var MAX_EDGE = 1600;                 // px; larger screenshots are scaled down before sending
  var BASE = document.currentScript && document.currentScript.src || location.href;
  var SDK_URL = new URL("vendor/anthropic-sdk.mjs", BASE).href;
  // Opened from disk (file://), browsers refuse to import a module file. build.py also writes
  // vendor/anthropic-sdk.js, a classic script holding the same SDK source as a string; it is
  // loaded only then, and the module is imported from a blob: URL instead.
  var SDK_CLASSIC = new URL("vendor/anthropic-sdk.js", BASE).href;
  function loadSdk() {
    return import(SDK_URL).catch(function (e) {
      return new Promise(function (ok, no) {
        if (window.__EFRT_SDK_SRC) return ok();
        var s = document.createElement("script");
        s.src = SDK_CLASSIC;
        s.onload = ok;
        s.onerror = function () { no(e); };
        document.head.appendChild(s);
      }).then(function () {
        var u = URL.createObjectURL(new Blob([window.__EFRT_SDK_SRC], { type: "text/javascript" }));
        return import(u);
      });
    });
  }

  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  };
  function cfg() { try { return JSON.parse(ls.get(CFG) || "{}") || {}; } catch (e) { return {}; } }
  function apiKey() { return (ls.get(KEY) || "").trim(); }
  function err(code, message) { return { code: code, message: message }; }
  var de = function () { try { return (ls.get("efrtlang") || document.documentElement.lang || "de").indexOf("de") === 0; } catch (e) { return true; } };
  var L = function (d, e) { return de() ? d : e; };

  /* ---------------- sample: Claude through the visitor's own API key ---------------- */
  var clientP = null, clientKey = null;
  function client() {
    var k = apiKey();
    if (!clientP || clientKey !== k) {
      clientKey = k;
      clientP = loadSdk().then(function (m) {
        return new m.Anthropic({ apiKey: k, dangerouslyAllowBrowser: true, maxRetries: 2 });
      });
    }
    return clientP;
  }

  function blobToB64(b) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(",")[1] || ""); };
      r.onerror = no;
      r.readAsDataURL(b);
    });
  }
  // Scale big screenshots down (keeps requests small, stays under the per-image limit).
  function prepImage(b) {
    return new Promise(function (ok) {
      var u = URL.createObjectURL(b), im = new Image();
      im.onload = function () {
        var k = Math.min(1, MAX_EDGE / Math.max(im.width, im.height, 1));
        var type = /^image\/(png|jpeg|gif|webp)$/.test(b.type) ? b.type : "image/png";
        if (k === 1 && b.size < 4.5e6 && b.type === type) { URL.revokeObjectURL(u); ok(b); return; }
        var cv = document.createElement("canvas");
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(u);
        cv.toBlob(function (x) { ok(x || b); }, "image/jpeg", 0.9);
      };
      im.onerror = function () { URL.revokeObjectURL(u); ok(b); };
      im.src = u;
    });
  }

  function toMessages(input) {
    if (typeof input === "string") return [{ role: "user", content: input }];
    if (Array.isArray(input)) return input.map(function (m) { return { role: m.role, content: String(m.content) }; });
    throw err("invalid_argument", "input must be a string or a message list");
  }

  async function run(input, opts, wantJson) {
    opts = opts || {};
    if (!apiKey()) throw err("not_granted", L("Kein API-Schlüssel hinterlegt.", "No API key stored."));
    var images = opts.images || [];
    if (!images.length && !cfg().translate)
      throw err("not_granted", L("Übersetzen mit eigenem Schlüssel ist ausgeschaltet.", "Translating with your own key is turned off."));
    if (images.length > MAX_IMAGES) throw err("invalid_argument", "too many images");

    var msgs = toMessages(input);
    if (images.length) {
      var blocks = [];
      for (var i = 0; i < images.length; i++) {
        var b = await prepImage(images[i]);
        blocks.push({ type: "image", source: { type: "base64", media_type: b.type || "image/jpeg", data: await blobToB64(b) } });
      }
      var last = msgs[msgs.length - 1];
      last.content = blocks.concat([{ type: "text", text: last.content }]);
    }
    var c = cfg(), model = c.model || DEFAULT_MODEL;
    var req = {
      model: opts.model || model,
      max_tokens: 16000,
      messages: msgs,
      output_config: { effort: opts.effort || EFFORT[opts.modelTier || "default"] || "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default"
    };
    if (wantJson) req.system = "Reply with JSON only, no prose and no code fences.";

    var anthropic = await client(), res;
    try {
      res = await anthropic.beta.messages.create(req, opts.signal ? { signal: opts.signal } : undefined);
    } catch (e) {
      var s = e && e.status;
      if (s === 401 || s === 403) throw err("not_granted", L("API-Schlüssel ungültig oder ohne Berechtigung.", "API key invalid or not allowed."));
      if (s === 429) throw err("rate_limited", L("Zu viele Anfragen – bitte kurz warten.", "Too many requests – please wait a moment."));
      throw err("unavailable", (e && e.message) || "request failed");
    }
    if (res.stop_reason === "refusal") throw err("refused", L("Claude hat die Anfrage abgelehnt.", "Claude declined the request."));
    var text = (res.content || []).filter(function (x) { return x.type === "text"; }).map(function (x) { return x.text; }).join("");
    if (typeof opts.onText === "function") try { opts.onText({ text: text, delta: text }); } catch (e) {}
    if (!wantJson) return { text: text, truncated: res.stop_reason === "max_tokens", modelApplied: res.model };
    return parseJson(text);
  }

  function parseJson(t) {
    t = String(t || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    try { return JSON.parse(t); } catch (e) {}
    var a = t.search(/[\[{]/), z = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (a >= 0 && z > a) try { return JSON.parse(t.slice(a, z + 1)); } catch (e) {}
    throw err("bad_output", L("Antwort war kein gültiges JSON.", "Reply was not valid JSON."));
  }

  function makeSample() {
    var s = function (input, opts) { return run(input, opts, false); };
    s.json = function (input, opts) { return run(input, opts, true); };
    s.limits = function () {
      return Promise.resolve({ images: { maxCount: MAX_IMAGES }, maxInputBytes: 30 * 1024 * 1024 });
    };
    return Object.freeze(s);
  }

  /* ---------------- downloads: plain browser download ---------------- */
  var downloads = Object.freeze({
    save: function (o) {
      return new Promise(function (ok, no) {
        try {
          var data = o && o.data, name = (o && o.filename) || "download";
          var blob = data instanceof Blob ? data : new Blob([data]);
          var u = URL.createObjectURL(blob), a = document.createElement("a");
          a.href = u; a.download = name; a.style.display = "none";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
          ok();
        } catch (e) { no(err("unavailable", String(e && e.message || e))); }
      });
    }
  });

  /* ---------------- the stand-in for window.claude ---------------- */
  var stub = Object.freeze({
    use: function (name) {
      // Like the platform: resolve later, never synchronously.
      return new Promise(function (ok) {
        setTimeout(function () {
          if (name === "sample") return ok(apiKey() ? makeSample() : null);
          if (name === "downloads") return ok(downloads);
          ok(null); // user, db and everything else: not available here
        }, 0);
      });
    }
  });
  Object.defineProperty(window, "claude", { value: stub, writable: true, configurable: true });
  window.__efOpen = true;

  /* ---------------- settings card: own API key ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function card() {
    var tok = document.getElementById("stTok");
    if (!tok) return;
    var host = tok.parentNode;
    host.hidden = true; // "remaining claude.ai tokens" does not apply here
    var box = document.getElementById("efOpenAi");
    if (!box) {
      box = document.createElement("div");
      box.id = "efOpenAi"; box.className = "note"; box.style.margin = "0";
      host.parentNode.insertBefore(box, host);
    }
    var has = !!apiKey(), c = cfg();
    box.innerHTML =
      "<b>🤖 " + esc(L("Screenshots auslesen (optional)", "Screenshot reading (optional)")) + "</b>" +
      "<div style='margin-top:6px'>" + esc(L(
        "Ohne Schlüssel trägst du Werte von Hand ein. Mit deinem eigenen Anthropic-API-Schlüssel liest Claude Screenshots aus. Der Schlüssel bleibt nur in diesem Browser und geht nur an api.anthropic.com. Die Kosten laufen über dein Anthropic-Konto.",
        "Without a key you enter values by hand. With your own Anthropic API key, Claude reads screenshots. The key stays in this browser only and is sent only to api.anthropic.com. Costs go to your Anthropic account.")) + "</div>" +
      "<div style='margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center'>" +
      "<input id='efOpenKey' type='password' autocomplete='off' placeholder='" + esc(has ? L("Schlüssel gespeichert ✔", "Key saved ✔") : "sk-ant-…") + "' style='flex:1;min-width:180px'>" +
      "<button class='btn' id='efOpenSave' style='flex:0 0 auto;width:auto'>" + esc(L("Speichern", "Save")) + "</button>" +
      (has ? "<button class='btn' id='efOpenDel' style='flex:0 0 auto;width:auto'>" + esc(L("Entfernen", "Remove")) + "</button>" : "") +
      "</div>" +
      "<label style='display:block;margin-top:8px'><input type='checkbox' id='efOpenTr'" + (c.translate ? " checked" : "") + "> " +
      esc(L("Auch für Übersetzungen in weitere Sprachen nutzen (kostet mehr)", "Also use for translating into more languages (costs more)")) + "</label>" +
      "<label style='display:block;margin-top:6px'>" + esc(L("Modell", "Model")) + ": <input id='efOpenModel' value='" + esc(c.model || DEFAULT_MODEL) + "' style='width:200px'></label>";
    document.getElementById("efOpenSave").onclick = function () {
      var v = document.getElementById("efOpenKey").value.trim();
      if (v) ls.set(KEY, v);
      saveCfg(); card();
      try { toast(L("Gespeichert ✔", "Saved ✔")); } catch (e) {}
    };
    var del = document.getElementById("efOpenDel");
    if (del) del.onclick = function () { ls.set(KEY, null); card(); };
    document.getElementById("efOpenTr").onchange = saveCfg;
    document.getElementById("efOpenModel").onchange = saveCfg;
  }
  function saveCfg() {
    var m = document.getElementById("efOpenModel"), t = document.getElementById("efOpenTr");
    var c = cfg();
    if (m) c.model = m.value.trim() || DEFAULT_MODEL;
    if (t) c.translate = !!t.checked;
    ls.set(CFG, JSON.stringify(c));
  }
  function initCard() {
    card();
    // Redraw on language change (the tracker rewrites the settings labels then).
    var sel = document.getElementById("stLang");
    if (sel) sel.addEventListener("change", function () { setTimeout(card, 50); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initCard);
  else initCard();
})();
