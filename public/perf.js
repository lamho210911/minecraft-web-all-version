(function () {
  "use strict";
  var perf = (window.__perf = window.__perf || { ctxPatched: 0, ctxDowngraded: 0, rawMoves: 0, movesDispatched: 0, hpMode: false });
  try {
    function classify(raw) {
      var r = String(raw || "");
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(r)) return "software";
      if (/mali|adreno|powervr|videocore/i.test(r)) return "mobile";
      if (/nvidia|geforce|quadro|rtx|\bgtx\b|\bradeon\b|\bamd\b.*\b(pro|rx)\b|intel.*\barc\b|apple m\d/i.test(r)) return "discrete";
      if (/intel.*\b(hd|uhd|iris)\b/i.test(r)) return "igpu";
      return "unknown";
    }

    // ---- GPU probe: only request the discrete adapter when one actually exists ----
    var probe = { renderer: "", tier: "unknown" };
    try {
      var pc = document.createElement("canvas");
      var pattrs = { powerPreference: "high-performance", failIfMajorPerformanceCaveat: false };
      var pgl = null;
      try { pgl = pc.getContext("webgl2", pattrs) || pc.getContext("webgl", pattrs); } catch (e) { pgl = null; }
      if (pgl) {
        try {
          var pext = pgl.getExtension("WEBGL_debug_renderer_info");
          probe.renderer = pext ? String(pgl.getParameter(pext.UNMASKED_RENDERER_WEBGL) || "") : String(pgl.getParameter(pgl.RENDERER) || "");
        } catch (e) {}
        try { var plose = pgl.getExtension("WEBGL_lose_context"); if (plose) plose.loseContext(); } catch (e) {}
      }
    } catch (e) {}
    probe.tier = classify(probe.renderer);
    window.__PERF_PROBE = probe;
    var forceHP = probe.tier === "discrete";
    perf.hpMode = forceHP;
    perf.gpuTier = probe.tier;

    // 1) WebGL context policy:
    //    - discrete GPU present -> always request the high-performance adapter;
    //    - no discrete GPU (iGPU / software) -> keep the browser default (iGPU),
    //      and never force high-performance (avoids driver errors on other machines).
    //    Any forced request falls back to the original attributes if it fails.
    var GL_TYPES = { webgl: 1, "experimental-webgl": 1, webgl2: 1 };
    function patchGetContext(proto) {
      if (!proto || typeof proto.getContext !== "function" || proto.getContext.__eaglerPerfPatched) return;
      var orig = proto.getContext;
      var wrapped = function (type, attrs) {
        var isGL = !!GL_TYPES[String(type).toLowerCase()];
        if (!isGL) return orig.call(this, type, attrs);
        if (forceHP) {
          var next = {};
          if (attrs && typeof attrs === "object") {
            for (var k in attrs) {
              try { next[k] = attrs[k]; } catch (e) {}
            }
          }
          if (next.powerPreference !== "high-performance") {
            next.powerPreference = "high-performance";
            perf.ctxPatched++;
          }
          var ctx = null;
          try { ctx = orig.call(this, type, next); } catch (e) { ctx = null; }
          if (ctx) return ctx;
          try { return orig.call(this, type, attrs); } catch (e2) { return null; }
        }
        // No discrete GPU: neutralise an explicit high-performance hint to the safe default.
        if (attrs && typeof attrs === "object" && attrs.powerPreference === "high-performance") {
          var safe = {};
          for (var k2 in attrs) {
            try { safe[k2] = attrs[k2]; } catch (e) {}
          }
          safe.powerPreference = "default";
          perf.ctxDowngraded++;
          var ctx2 = null;
          try { ctx2 = orig.call(this, type, safe); } catch (e3) { ctx2 = null; }
          if (ctx2) return ctx2;
          try { return orig.call(this, type, attrs); } catch (e4) { return null; }
        }
        return orig.call(this, type, attrs);
      };
      wrapped.__eaglerPerfPatched = true;
      try { proto.getContext = wrapped; } catch (e) {}
    }
    if (typeof HTMLCanvasElement !== "undefined") patchGetContext(HTMLCanvasElement.prototype);
    if (typeof OffscreenCanvas !== "undefined") patchGetContext(OffscreenCanvas.prototype);

    // 2) Cache the canvas rect while pointer-locked: the game reads
    //    canvas.getBoundingClientRect() on every mousemove event.
    var origGBCR = Element.prototype.getBoundingClientRect;
    var cachedRect = null;
    var cachedEl = null;
    function invalidateRect() { cachedRect = null; cachedEl = null; }
    try {
      Element.prototype.getBoundingClientRect = function () {
        if (this instanceof HTMLCanvasElement && document.pointerLockElement) {
          if (cachedEl !== this || !cachedRect) {
            var r = origGBCR.call(this);
            cachedEl = this;
            try {
              cachedRect = new DOMRect(r.x, r.y, r.width, r.height);
            } catch (e) {
              cachedRect = { x: r.x, y: r.y, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
            }
          }
          return cachedRect;
        }
        return origGBCR.call(this);
      };
      window.addEventListener("resize", invalidateRect, true);
      window.addEventListener("scroll", invalidateRect, true);
      document.addEventListener("fullscreenchange", invalidateRect, true);
      document.addEventListener("pointerlockchange", invalidateRect, true);
    } catch (e) {}

    // 3) Coalesce pointer-locked mousemove to exactly one event per animation frame
    //    (sum of movementX/Y). High-polling mice otherwise burst many events per frame,
    //    which causes mouse-look micro-stutter.
    var accX = 0, accY = 0, lastEvt = null, queued = false, syntheticEvt = null;
    function flush() {
      queued = false;
      var el = document.pointerLockElement;
      var dx = accX, dy = accY, src = lastEvt;
      accX = 0; accY = 0; lastEvt = null;
      if (!el || !src || (dx === 0 && dy === 0)) return;
      var ev;
      try {
        ev = new MouseEvent("mousemove", {
          bubbles: true, cancelable: true, view: window, detail: 0,
          screenX: src.screenX, screenY: src.screenY,
          clientX: src.clientX, clientY: src.clientY,
          ctrlKey: src.ctrlKey, shiftKey: src.shiftKey, altKey: src.altKey, metaKey: src.metaKey,
          button: -1, buttons: src.buttons
        });
      } catch (e) {
        return;
      }
      try { Object.defineProperty(ev, "movementX", { value: dx, configurable: true }); } catch (e) {}
      try { Object.defineProperty(ev, "movementY", { value: dy, configurable: true }); } catch (e) {}
      try { Object.defineProperty(ev, "webkitMovementX", { value: dx, configurable: true }); } catch (e) {}
      try { Object.defineProperty(ev, "webkitMovementY", { value: dy, configurable: true }); } catch (e) {}
      perf.movesDispatched++;
      syntheticEvt = ev;
      try { el.dispatchEvent(ev); } catch (e) {} finally { syntheticEvt = null; }
    }
    window.addEventListener("mousemove", function (ev) {
      if (ev === syntheticEvt) return;
      if (!document.pointerLockElement) return;
      perf.rawMoves++;
      accX += (ev.movementX || 0);
      accY += (ev.movementY || 0);
      lastEvt = ev;
      try { ev.stopImmediatePropagation(); } catch (e) {}
      try { ev.preventDefault(); } catch (e) {}
      if (!queued) {
        queued = true;
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(flush);
        else setTimeout(flush, 8);
      }
    }, true);
    document.addEventListener("pointerlockchange", function () { accX = 0; accY = 0; lastEvt = null; }, true);
  } catch (e) {}
})();
