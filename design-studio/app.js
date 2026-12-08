/* ============================================================
   真机预览：iframe 里跑的是构建好的真 App（含求解器），
   右边把 styles.css 的 :root 令牌实时写回 iframe。
   ============================================================ */
(function () {
  "use strict";

  var STORE = "zhizihua-token-overrides-v1";

  var TOKENS = [
    { group: "表面", items: [
      { key: "--canvas", label: "画布", type: "color" },
      { key: "--surf-1", label: "卡片", type: "color" },
      { key: "--surf-2", label: "控件", type: "color" },
      { key: "--surf-3", label: "选中", type: "color" }
    ] },
    { group: "文字", items: [
      { key: "--label", label: "主文字", type: "color" },
      { key: "--label-2", label: "次文字", type: "color" },
      { key: "--accent", label: "强调色", type: "color", derived: true }
    ] },
    { group: "形状", items: [
      { key: "--r-card", label: "卡片圆角", type: "range", min: 4, max: 30, step: 1, unit: "px" },
      { key: "--hair-a", label: "发丝线", type: "range", min: 0, max: 0.3, step: 0.01 },
      { key: "--sh-a", label: "投影", type: "range", min: 0, max: 0.2, step: 0.01 }
    ] },
    { group: "密度", items: [
      { key: "--pad-row-y", label: "行内边距", type: "range", min: 6, max: 22, step: 1, unit: "px" },
      { key: "--pad-screen", label: "页面边距", type: "range", min: 10, max: 32, step: 1, unit: "px" }
    ] },
    { group: "字号", items: [
      { key: "--fs-display", label: "大标题", type: "range", min: 20, max: 40, step: 1, unit: "px" },
      { key: "--fs-body", label: "正文", type: "range", min: 12, max: 19, step: 0.5, unit: "px" }
    ] },
    { group: "玻璃", items: [
      { key: "--glass-blur", label: "模糊", type: "range", min: 0, max: 40, step: 1, unit: "px" },
      { key: "--glass-sat", label: "饱和", type: "range", min: 100, max: 240, step: 5, unit: "%" }
    ] }
  ];

  var SCREENS = [
    { id: "goal", label: "目标" },
    { id: "base", label: "基础" },
    { id: "res", label: "资源" },
    { id: "solve", label: "求解" },
    { id: "history", label: "历史" },
    { id: "settings", label: "设置" }
  ];

  var frame = document.getElementById("app");
  var device = document.getElementById("device");
  var desk = document.getElementById("desk");
  var panel = document.getElementById("panel");
  var screensEl = document.getElementById("screens");
  var toastEl = document.getElementById("toast");

  var defaults = {};       // 来自 App 的初始值
  var overrides = {};      // 用户改过的值
  var scale = 1;
  var activeScreen = "goal";

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("on"); }, 1600);
  }

  function docOf() {
    try { return frame.contentDocument; } catch (e) { return null; }
  }
  function rootOf() {
    var d = docOf();
    return d ? d.documentElement : null;
  }
  function csOf() {
    var d = docOf();
    return d ? d.defaultView.getComputedStyle(d.documentElement) : null;
  }

  /* ---------- 颜色工具 ---------- */
  function hexToRgb(hex) {
    var h = String(hex).replace("#", "").trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (!isFinite(n)) return null;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    if (!c) return "rgba(0,0,0," + a + ")";
    return "rgba(" + c.r + "," + c.g + "," + c.b + "," + a + ")";
  }

  /* ---------- 读写令牌 ---------- */
  function readToken(key) {
    var cs = csOf();
    if (!cs) return "";
    return cs.getPropertyValue(key).trim();
  }
  function numOf(v, fallback) {
    var n = parseFloat(String(v));
    return isFinite(n) ? n : fallback;
  }
  function setToken(key, value) {
    var root = rootOf();
    if (!root) return;
    root.style.setProperty(key, value);
    if (key === "--accent") {
      root.style.setProperty("--accent-weak", rgba(value, 0.16));
      root.style.setProperty("--accent-ring", rgba(value, 0.45));
      root.style.setProperty("--accent-dim", value);
      // 浅色强调上白字会糊，按亮度自动换深色字
      root.style.setProperty("--on-accent", luminance(value) > 0.55 ? "#0A0A0C" : "#FFFFFF");
    }
  }

  function luminance(hex) {
    var c = hexToRgb(hex);
    if (!c) return 0;
    var f = function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function formatFor(key, item, value) {
    if (item.type === "color") return value;
    if (item.unit === "px") return value + "px";
    if (item.unit === "%") return value + "%";
    return String(value);
  }

  function applyAll() {
    Object.keys(overrides).forEach(function (key) {
      setToken(key, overrides[key]);
    });
    syncDirty();
  }

  function syncDirty() {
    var n = Object.keys(overrides).length;
    $("stDirty").textContent = n ? n + " 项已改" : "默认令牌";
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(overrides)); } catch (e) { /* 忽略 */ }
  }
  function loadOverrides() {
    try {
      var raw = localStorage.getItem(STORE);
      var o = raw ? JSON.parse(raw) : {};
      return o && typeof o === "object" ? o : {};
    } catch (e) { return {}; }
  }

  /* ---------- 屏幕切换 ---------- */
  function clickDeep(selector, index) {
    var d = docOf();
    if (!d) return false;
    var list = d.querySelectorAll(selector);
    if (!list || !list[index]) return false;
    list[index].click();
    return true;
  }

  function goScreen(id) {
    var d = docOf();
    if (!d) return;
    if (id === "settings") {
      clickDeep(".topbar .icon-btn", 0);
      activeScreen = "settings";
    } else {
      var idx = SCREENS.map(function (s) { return s.id; }).indexOf(id);
      var hasBar = d.querySelector(".tabbar button");
      if (!hasBar) {
        // 在设置页：先返回
        clickDeep(".page-head .ghost", 0);
        setTimeout(function () { clickDeep(".tabbar button", idx); }, 120);
      } else {
        clickDeep(".tabbar button", idx);
      }
      activeScreen = id;
    }
    paintScreens();
  }

  function paintScreens() {
    Array.prototype.forEach.call(screensEl.children, function (b) {
      b.classList.toggle("on", b.getAttribute("data-screen") === activeScreen);
    });
  }

  function buildScreens() {
    screensEl.innerHTML = SCREENS.map(function (s) {
      return '<button data-screen="' + s.id + '">' + s.label + "</button>";
    }).join("");
    screensEl.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button[data-screen]") : null;
      if (b) goScreen(b.getAttribute("data-screen"));
    });
  }

  /* ---------- 面板 ---------- */
  function buildPanel() {
    var h = [];
    TOKENS.forEach(function (grp) {
      h.push('<div class="sec"><h3>' + grp.group + "</h3>");
      grp.items.forEach(function (it) {
        var raw = defaults[it.key] != null ? defaults[it.key] : readToken(it.key);
        if (it.type === "color") {
          var hex = normalizeHex(raw);
          h.push('<div class="row" data-key="' + it.key + '">' +
            '<span class="nm">' + it.label + "</span>" +
            '<input type="color" value="' + hex + '" data-role="color" />' +
            "<code>" + hex.toUpperCase() + "</code></div>");
        } else {
          var v = numOf(raw, it.min);
          h.push('<div class="row" data-key="' + it.key + '">' +
            '<span class="nm">' + it.label + "</span>" +
            '<input type="range" min="' + it.min + '" max="' + it.max + '" step="' + it.step +
            '" value="' + v + '" data-role="range" />' +
            '<span class="val">' + v + (it.unit || "") + "</span></div>");
        }
      });
      h.push("</div>");
    });
    h.push('<div class="hintbox">改完点右上角<b>导出 CSS</b>，会生成一段 <code>:root{…}</code>，' +
      "贴回 <code>styles.css</code> 就是永久生效。改动只存在这台机器的浏览器里，不影响 App 安装包。</div>");
    panel.innerHTML = h.join("");
  }

  function normalizeHex(v) {
    var s = String(v).trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
    var m = s.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var p = m[1].split(",").map(function (x) { return parseInt(x, 10); });
      if (p.length >= 3 && p.slice(0, 3).every(function (n) { return isFinite(n); })) {
        return "#" + p.slice(0, 3).map(function (n) {
          return ("0" + Math.max(0, Math.min(255, n)).toString(16)).slice(-2);
        }).join("");
      }
    }
    return "#000000";
  }

  function itemOf(key) {
    for (var i = 0; i < TOKENS.length; i++) {
      for (var j = 0; j < TOKENS[i].items.length; j++) {
        if (TOKENS[i].items[j].key === key) return TOKENS[i].items[j];
      }
    }
    return null;
  }

  function onPanelInput(ev) {
    var t = ev.target;
    var role = t.getAttribute("data-role");
    if (!role) return;
    var row = t.closest(".row");
    var key = row.getAttribute("data-key");
    var it = itemOf(key);
    if (!it) return;

    var value;
    if (role === "color") {
      value = t.value;
      var code = row.querySelector("code");
      if (code) code.textContent = value.toUpperCase();
    } else {
      value = t.value;
      var val = row.querySelector(".val");
      if (val) val.textContent = value + (it.unit || "");
    }
    var css = formatFor(key, it, value);
    setToken(key, css);
    overrides[key] = css;
    syncDirty();
    save();
  }

  /* ---------- 缩放 ---------- */
  function fit() {
    var padY = 96;
    var padX = 60;
    scale = Math.min(1, (desk.clientHeight - padY) / 844, (desk.clientWidth - padX) / 390);
    scale = Math.max(0.32, scale);
    device.style.transform = "scale(" + scale + ")";
    // 缩放后仍要占住原尺寸的一半空隙
    device.style.margin = ((844 * (scale - 1)) / 2) + "px " + ((390 * (scale - 1)) / 2) + "px";
    $("stScale").textContent = "390 × 844 · " + Math.round(scale * 100) + "%";
  }

  /* ---------- 导出 ---------- */
  function exportCSS() {
    var keys = Object.keys(overrides);
    var head = ":root {\n";
    var body = keys.map(function (k) { return "  " + k + ": " + overrides[k] + ";"; }).join("\n");
    if (keys.indexOf("--accent") >= 0) {
      var hex = normalizeHex(overrides["--accent"]);
      body += "\n  --accent-weak: " + rgba(hex, 0.16) + ";";
      body += "\n  --accent-ring: " + rgba(hex, 0.45) + ";";
      body += "\n  --on-accent: " + (luminance(hex) > 0.55 ? "#0A0A0C" : "#FFFFFF") + ";";
    }
    var text = keys.length
      ? head + body + "\n}\n"
      : "/* 还没有改动任何令牌 */\n";
    return text;
  }

  function openSheet() {
    var mask = document.createElement("div");
    mask.className = "sheet-mask";
    mask.innerHTML =
      '<div class="sheet"><h2>导出的令牌</h2>' +
      "<p>把这段贴到 <code>minglun-mobile/src/app/styles.css</code> 的 <code>:root</code> 里（同名的直接替换）。</p>" +
      '<textarea readonly></textarea>' +
      '<div class="acts"><button class="btn" data-x="close">关闭</button>' +
      '<button class="btn primary" data-x="copy">复制</button></div></div>';
    document.body.appendChild(mask);
    var ta = mask.querySelector("textarea");
    ta.value = exportCSS();
    ta.select();
    mask.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("[data-x]") : null;
      if (!b && ev.target !== mask) return;
      if (b && b.getAttribute("data-x") === "copy") {
        ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        if (ok) toast("已复制");
        else if (navigator.clipboard) {
          navigator.clipboard.writeText(ta.value).then(function () { toast("已复制"); });
        } else toast("请手动 Ctrl+C");
        return;
      }
      mask.remove();
    });
  }

  /* ---------- 启动 ---------- */
  function bindBar() {
    document.querySelector(".bar-actions").addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button[data-act]") : null;
      if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "reset") {
        overrides = {};
        var root = rootOf();
        if (root) {
          var s = root.getAttribute("style") || "";
          root.setAttribute("style", "");
          void s;
        }
        save();
        buildPanel();
        syncDirty();
        toast("已恢复默认");
      } else if (act === "reload") {
        var help = $("help");
        if (help) help.hidden = true;
        var wrap = document.getElementById("deviceWrap");
        if (wrap) wrap.hidden = false;
        var hint = document.getElementById("deskHint");
        if (hint) hint.hidden = false;
        if (location.protocol === "file:") {
          showHelp("file");
        } else {
          frame.src = "/index.html?t=" + Date.now();
        }
      } else if (act === "export") {
        openSheet();
      }
    });
  }

  function onFrameReady() {
    if (!appReady()) { showHelp(location.protocol === "file:" ? "file" : "missing"); return; }
    defaults = {};
    TOKENS.forEach(function (g) {
      g.items.forEach(function (it) {
        defaults[it.key] = readToken(it.key);
      });
    });
    overrides = loadOverrides();
    applyAll();
    buildPanel();
    paintScreens();
  }

  function appReady() {
    var d = docOf();
    return !!(d && d.querySelector && d.querySelector("#root .app, .app"));
  }

  function showHelp(kind) {
    var wrap = document.getElementById("deviceWrap");
    var hint = document.getElementById("deskHint");
    if (wrap) wrap.hidden = true;
    if (hint) hint.hidden = true;

    var why = kind === "file"
      ? "你是直接双击打开的（<b>file://</b>）。浏览器不允许一个页面读取另一个本地页面，所以手机里装不进 App。"
      : kind === "offline"
        ? "页面连不上本地服务器：手机里是空的。<b>多半是代理把 localhost 也拦了</b>，或者服务器窗口已经关了。"
        : "没有找到构建好的 App：<b>minglun-mobile/dist/index.html</b> 不存在。";

    var help = $("help");
    help.hidden = false;

    var acts = '<div class="acts"><button class="btn" data-help="copy">复制命令</button>';
    if (kind === "offline") {
      var alt = location.href.replace("//localhost", "//127.0.0.1").replace("//[::1]", "//127.0.0.1");
      acts += '<a class="btn" href="' + alt + '">换 127.0.0.1 试试</a>';
      acts += '<button class="btn primary" data-help="retry">重试</button>';
    } else {
      acts += '<a class="btn primary" href="' + location.href.replace(/\/design\/app\.html.*$/, "/design/app.html") + '">已经启动了，重新打开</a>';
    }
    acts += "</div>";

    help.innerHTML =
      "<h2>真机预览要先用本地服务器打开</h2>" +
      "<p>" + why + "</p>" +
      "<ol>" +
      "<li>先构建一次 App：<code>cd minglun-mobile &amp;&amp; npm run build</code></li>" +
      "<li>回到仓库根目录运行：<code>node design-studio/serve.mjs --open</code></li>" +
      "<li>浏览器会自动打开 <code>http://localhost:4180/design/app.html</code></li>" +
      "</ol>" +
      '<p class="alt">懒得敲命令：双击 <code>design-studio/真机预览.bat</code>，它会自己构建、起服务器、开浏览器。</p>' +
      acts;

    panel.innerHTML =
      '<div class="hintbox"><strong>先启动服务器</strong>' +
      "令牌面板要连上真 App 才会出现。按左边的三步走，或者双击 <code>真机预览.bat</code>。" +
      "</div>";

    help.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("[data-help]") : null;
      if (!b) return;
      if (b.getAttribute("data-help") === "retry") {
        location.reload();
        return;
      }
      var text = "node design-studio/serve.mjs --open";
      var ok = false;
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch (e) { ok = false; }
      if (ok) toast("已复制");
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast("已复制"); });
      else toast(text);
    });
  }

  function boot() {
    buildScreens();
    bindBar();
    panel.addEventListener("input", onPanelInput);
    panel.addEventListener("change", onPanelInput);
    frame.addEventListener("load", function () { setTimeout(onFrameReady, 60); });
    window.addEventListener("resize", fit);
    fit();
    setTimeout(fit, 80);

    if (location.protocol === "file:") {
      showHelp("file");
      return;
    }
    frame.src = "/index.html";
    // 连不上本地服务器时 iframe 不会触发 load，兜个底
    setTimeout(function () {
      if (!appReady()) showHelp("offline");
    }, 5000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
