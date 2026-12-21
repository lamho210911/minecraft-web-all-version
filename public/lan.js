(function () {
  "use strict";
  try {
    var isHttp = location.protocol === "http:";
    var relay = isHttp ? "ws://" + location.host + "/relay" : null;
    window.__LAN_RELAY = relay;
    window.__LAN_IS_HTTP = isHttp;

    var params = new URLSearchParams(location.search || "");
    var lanCode = params.get("lan");
    if (lanCode) {
      lanCode = lanCode.trim().toUpperCase();
      window.__LAN_JOIN_CODE = lanCode;
    }

    if (relay) {
      // 26.x clients (Eaglercraft 26.2/26.4) read relay profiles from
      // localStorage key "_eaglercraftX.relay.list.v3" (base64 JSON bytes).
      // Point the client at the LAN relay served by this same web server.
      var profiles = [{
        name: "LAN Relay",
        address: relay,
        "private": false,
        capability: "singleplayer",
        detected: "singleplayer"
      }];
      try {
        localStorage.setItem("_eaglercraftX.relay.list.v3", btoa(JSON.stringify(profiles)));
      } catch (e) {
        // ignore storage errors
      }
    }

    // ---- GPU probe (requests the high-performance / discrete adapter) ----
    function probeGPU() {
      var res = { renderer: "", short: "", tier: "unknown" };
      try {
        var canvas = document.createElement("canvas");
        var attrs = { powerPreference: "high-performance", failIfMajorPerformanceCaveat: false };
        var gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
        if (gl) {
          try {
            var ext = gl.getExtension("WEBGL_debug_renderer_info");
            res.renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "") : String(gl.getParameter(gl.RENDERER) || "");
          } catch (e) {}
          try {
            var lose = gl.getExtension("WEBGL_lose_context");
            if (lose) lose.loseContext();
          } catch (e) {}
        }
      } catch (e) {}
      var r = res.renderer;
      res.short = shortGPUName(r);
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(r)) res.tier = "software";
      else if (/mali|adreno|powervr|videocore/i.test(r)) res.tier = "mobile";
      else if (/nvidia|geforce|quadro|rtx|\bgtx\b|\bradeon\b|\bamd\b.*\b(pro|rx)\b|intel.*\barc\b|apple m\d/i.test(r)) res.tier = "discrete";
      else if (/intel.*\b(hd|uhd|iris)\b/i.test(r)) res.tier = "igpu";
      return res;
    }

    function shortGPUName(raw) {
      var r = String(raw || "");
      if (!r) return "";
      var device = r;
      var m = /^ANGLE \(([^,]+),\s*([^,]+),/.exec(r);
      if (m) device = m[2];
      device = device
        .replace(/\(0x[0-9a-f]+\)/gi, "")
        .replace(/\(R\)/gi, "")
        .replace(/\(TM\)/gi, "")
        .replace(/\b(Direct3D|D3D|vs_\d|ps_\d|OpenGL|OpenGLES|ANGLE)\b.*$/i, "")
        .replace(/\s+/g, " ")
        .trim();
      if (device.length > 44) device = device.slice(0, 44).trim();
      return device || r.slice(0, 44);
    }

    var gpu = probeGPU();
    if (window.__PERF_PROBE && window.__PERF_PROBE.renderer) {
      // perf.js already probed the GPU; reuse the result (one context instead of two).
      gpu.renderer = window.__PERF_PROBE.renderer;
      if (window.__PERF_PROBE.tier && window.__PERF_PROBE.tier !== "unknown") gpu.tier = window.__PERF_PROBE.tier;
      gpu.short = shortGPUName(gpu.renderer);
    }
    window.__GPU_RENDERER = gpu.renderer;
    window.__GPU_SHORT = gpu.short;
    window.__GPU_TIER = gpu.tier;

    // ---- Low-end auto tuning for Eaglercraft 26.2 / 26.4 ----
    // The 26.x single-file clients understand URL flags:
    //   ?device=desktop-low  -> 1 mesh worker, pixel ratio 1, no worker prewarm (26.2: lite client)
    //   ?gpu=weak            -> weak-GPU pixel budget (draws at most ~1366x768 pixels)
    // Only enable them when the renderer really is weak (iGPU / software / mobile)
    // or the machine is low on RAM/CPU. A discrete GPU always runs the full profile.
    // Override with ?lowend=1 / ?lowend=0.
    var is26 = /\/versions\/26\.(2|4)\//.test(location.pathname || "");
    if (is26) {
      var override = params.get("lowend");
      var weak = false;
      var reason = "";
      if (override === "1") {
        weak = true;
        reason = "forced";
      } else if (override === "0") {
        weak = false;
        reason = "disabled";
      } else {
        try {
          var memGb = Number(navigator.deviceMemory) || 0;
          var cores = Number(navigator.hardwareConcurrency) || 0;
          var ua = String(navigator.userAgent || "");
          var lowRam = memGb > 0 && memGb <= 4;
          var lowCpu = cores > 0 && cores <= 4;
          if (gpu.tier === "software" || gpu.tier === "mobile" || gpu.tier === "igpu") {
            weak = true;
            reason = gpu.tier + (gpu.short ? ":" + gpu.short : "");
          } else if (gpu.tier === "discrete") {
            if (lowRam && memGb <= 2) {
              weak = true;
              reason = "ram-" + memGb + "gb";
            } else {
              weak = false;
              reason = "discrete-gpu";
            }
          } else if (lowRam) {
            weak = true;
            reason = "ram-" + memGb + "gb";
          } else if (lowCpu) {
            weak = true;
            reason = "cpu-" + cores;
          } else if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
            weak = true;
            reason = "mobile";
          } else {
            reason = "unknown-gpu";
          }
        } catch (e) {
          // detection failed: keep default profile
        }
      }
      window.__LOWEND = weak;
      window.__LOWEND_REASON = reason;
      if (weak) {
        var mutated = false;
        if (!params.has("device")) {
          params.set("device", "desktop-low");
          mutated = true;
        }
        if (!params.has("gpu")) {
          params.set("gpu", "weak");
          mutated = true;
        }
        if (mutated) {
          try {
            history.replaceState(null, "", location.pathname + "?" + params.toString() + (location.hash || ""));
          } catch (e) {
            // ignore
          }
        }
      }
    }
  } catch (e) {
    // ignore
  }
})();
