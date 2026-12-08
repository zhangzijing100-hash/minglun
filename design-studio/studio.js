/* ============================================================
   栀子花 · 画板
   一个不用构建、双击就能开的拖拽画板：
   左边挑组件，中间拖，右边改数值，导出 JSON / PNG / HTML。
   数据模型刻意做得很小：每个元素 = 位置 + 尺寸 + 一段文字 + 一组样式。
   ============================================================ */
(function () {
  "use strict";

  var CANVAS_W = 390;
  var CANVAS_H = 844;
  var GRID = 4;
  var SNAP = 6;
  var STORE_KEY = "zhizihua-studio-v1";

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("canvas");
  var phone = $("phone");
  var desk = $("desk");
  var inspector = $("inspector");
  var shelfEl = $("shelf");
  var ghost = $("dragGhost");
  var statusCount = $("stCount");
  var statusSel = $("stSel");

  var uid = function () {
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };
  var esc = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };
  var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  var round = function (n) { return Math.round(n); };

  /* ---------- 组件库 ---------- */
  // 默认样式就是 HIG 的那套：中性阶梯 + 单一强调色。
  var KINDS = {
    heading: {
      label: "大标题", hint: "28 / 600", glyph: "A",
      w: 230, h: 40, text: "求解",
      s: { fontSize: 28, fontWeight: 600, color: "#F5F5F7", bg: "none", radius: 0,
           padX: 0, padY: 0, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: -0.6 }
    },
    subheading: {
      label: "小标题", hint: "17 / 600", glyph: "a",
      w: 200, h: 28, text: "分组标题",
      s: { fontSize: 17, fontWeight: 600, color: "#F5F5F7", bg: "none", radius: 0,
           padX: 0, padY: 0, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: -0.2 }
    },
    text: {
      label: "说明文字", hint: "13 / 次要", glyph: "≡",
      w: 280, h: 22, text: "勾选想优化的属性，权重越高越优先。",
      s: { fontSize: 13, fontWeight: 400, color: "#86868B", bg: "none", radius: 0,
           padX: 0, padY: 0, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    card: {
      label: "卡片", hint: "面板底", glyph: "▭",
      w: 350, h: 120, text: "",
      s: { fontSize: 15, fontWeight: 400, color: "#F5F5F7", bg: "#1C1C1E", radius: 18,
           padX: 0, padY: 0, align: "left", opacity: 1, border: 1, borderColor: "#3A3A3C", tracking: 0 }
    },
    groupHead: {
      label: "分组头", hint: "小字 + 计数", glyph: "⊟",
      w: 350, h: 38, text: "基础属性", count: "4 项",
      s: { fontSize: 12.5, fontWeight: 500, color: "#86868B", bg: "#1C1C1E", radius: 0,
           padX: 18, padY: 0, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    row: {
      label: "列表行", hint: "标题 + 副标题", glyph: "☰",
      w: 350, h: 58, text: "包含宿命之轮", sub: "影响求解范围",
      s: { fontSize: 15, fontWeight: 400, color: "#F5F5F7", bg: "#1C1C1E", radius: 0,
           padX: 18, padY: 12, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    field: {
      label: "数值行", hint: "标题 + 数值框", glyph: "0",
      w: 350, h: 54, text: "SSR 命轮自选数量", value: "0",
      s: { fontSize: 15, fontWeight: 400, color: "#F5F5F7", bg: "#1C1C1E", radius: 0,
           padX: 16, padY: 12, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    toggle: {
      label: "开关行", hint: "标题 + 开关", glyph: "◑",
      w: 350, h: 56, text: "包含宿命之轮", on: true,
      s: { fontSize: 15, fontWeight: 400, color: "#F5F5F7", bg: "#1C1C1E", radius: 0,
           padX: 16, padY: 12, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    check: {
      label: "勾选行", hint: "方框 + 标题", glyph: "☑",
      w: 350, h: 56, text: "攻击", on: true,
      s: { fontSize: 15, fontWeight: 400, color: "#F5F5F7", bg: "#1C1C1E", radius: 0,
           padX: 18, padY: 12, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    },
    chip: {
      label: "标签", hint: "胶囊", glyph: "◠",
      w: 78, h: 32, text: "限定SSR",
      s: { fontSize: 13, fontWeight: 400, color: "#86868B", bg: "none", radius: 999,
           padX: 12, padY: 0, align: "center", opacity: 1, border: 1, borderColor: "#3A3A3C", tracking: 0 }
    },
    badge: {
      label: "徽标", hint: "品质标签", glyph: "#",
      w: 44, h: 22, text: "UR",
      s: { fontSize: 11, fontWeight: 500, color: "#86868B", bg: "none", radius: 6,
           padX: 8, padY: 0, align: "center", opacity: 1, border: 1, borderColor: "#3A3A3C", tracking: 0 }
    },
    primary: {
      label: "主按钮", hint: "实心强调色", glyph: "●",
      w: 350, h: 50, text: "求解（0 个目标）",
      s: { fontSize: 17, fontWeight: 600, color: "#FFFFFF", bg: "#0A84FF", radius: 14,
           padX: 0, padY: 0, align: "center", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: -0.2 }
    },
    secondary: {
      label: "次按钮", hint: "灰底 + 发丝线", glyph: "○",
      w: 120, h: 34, text: "全选",
      s: { fontSize: 14, fontWeight: 500, color: "#F5F5F7", bg: "#2C2C2E", radius: 10,
           padX: 14, padY: 0, align: "center", opacity: 1, border: 1, borderColor: "#3A3A3C", tracking: 0 }
    },
    divider: {
      label: "分隔线", hint: "发丝", glyph: "—",
      w: 350, h: 1, text: "",
      s: { fontSize: 1, fontWeight: 400, color: "#86868B", bg: "#2C2C2E", radius: 0,
           padX: 0, padY: 0, align: "left", opacity: 1, border: 0, borderColor: "#3A3A3C", tracking: 0 }
    }
  };

  /* ---------- 文档 ---------- */
  var doc = null;
  var sel = null;
  var ui = { snap: true, preview: false };
  var past = [];
  var future = [];
  var scale = 1;

  function blankDoc() {
    return {
      name: "未命名画板",
      theme: { canvas: "#0A0A0C", accent: "#0A84FF" },
      elements: []
    };
  }

  function makeEl(kind, x, y) {
    var k = KINDS[kind];
    return {
      id: uid(),
      kind: kind,
      x: round(x), y: round(y),
      w: k.w, h: k.h,
      text: k.text || "",
      sub: k.sub || "",
      value: k.value || "",
      count: k.count || "",
      on: !!k.on,
      s: JSON.parse(JSON.stringify(k.s))
    };
  }

  // 首次打开铺一张示例：就是 App「求解」页那几块，方便直接改
  function starterDoc() {
    var d = blankDoc();
    d.name = "求解页 · 示例";
    var add = function (kind, x, y, patch) {
      var e = makeEl(kind, x, y);
      if (patch) Object.keys(patch).forEach(function (k) { e[k] = patch[k]; });
      d.elements.push(e);
    };
    add("heading", 20, 92, { w: 200, text: "求解" });
    add("toggle", 20, 152, { w: 350, text: "包含宿命之轮", on: true });
    add("field", 20, 210, { w: 350, text: "SSR 命轮自选数量", value: "0" });
    add("groupHead", 20, 272, { w: 350, text: "忽略碎片（品质组）", count: "" });
    add("chip", 20, 322, { w: 66, text: "UR" });
    add("chip", 94, 322, { w: 96, text: "限定SSR" });
    add("chip", 198, 322, { w: 104, text: "普通SSR" });
    add("chip", 20, 360, { w: 60, text: "SR" });
    add("chip", 88, 360, { w: 54, text: "R" });
    add("primary", 20, 428, { w: 350, text: "求解（0 个目标）" });
    add("text", 20, 500, { w: 350, text: "结果会出现在按钮下方，可在这里先排好版。" });
    return d;
  }

  /* ---------- 渲染 ---------- */
  function styleText(e) {
    var s = e.s;
    var bits = [
      "left:" + e.x + "px",
      "top:" + e.y + "px",
      "width:" + e.w + "px",
      "min-height:" + e.h + "px",
      "padding:" + s.padY + "px " + s.padX + "px",
      "border-radius:" + s.radius + "px",
      "font-size:" + s.fontSize + "px",
      "font-weight:" + s.fontWeight,
      "color:" + s.color,
      "opacity:" + s.opacity,
      "letter-spacing:" + s.tracking + "px",
      "background:" + (s.bg === "none" ? "transparent" : s.bg),
      "border:" + (s.border > 0 ? s.border + "px solid " + s.borderColor : "0"),
      "justify-content:" + (s.align === "center" ? "center" : s.align === "right" ? "flex-end" : "flex-start"),
      "text-align:" + s.align
    ];
    if (e.kind === "divider") bits.push("padding:0");
    return bits.join(";");
  }

  function innerHTML(e) {
    var t = esc(e.text);
    switch (e.kind) {
      case "row":
        return '<span class="col"><span>' + t + "</span>" +
          (e.sub ? '<span class="sub">' + esc(e.sub) + "</span>" : "") + "</span>";
      case "groupHead":
        return "<span>" + t + "</span>" +
          (e.count ? '<span class="count">' + esc(e.count) + "</span>" : "");
      case "field":
        return "<span>" + t + '</span><span class="val-box">' + esc(e.value) + "</span>";
      case "toggle":
        return "<span>" + t + '</span><span class="track' + (e.on ? " on" : "") + '"></span>';
      case "check":
        return '<span class="box' + (e.on ? " on" : "") + '"></span><span>' + t + "</span>";
      case "card":
      case "divider":
        return "";
      default:
        return "<span>" + t + "</span>";
    }
  }

  function elHTML(e) {
    return '<div class="el' + (sel === e.id ? " selected" : "") + '" data-id="' + e.id +
      '" style="' + styleText(e) + '">' + innerHTML(e) + "</div>";
  }

  function render() {
    var out = doc.elements.map(elHTML).join("");
    out += guideHTML();
    out += handlesHTML();
    canvas.innerHTML = out;
    syncStatus();
  }

  function guideHTML() {
    if (!ui.guideX && !ui.guideY) return "";
    var h = "";
    if (ui.guideX != null) h += '<div class="guide v" style="left:' + ui.guideX + 'px"></div>';
    if (ui.guideY != null) h += '<div class="guide h" style="top:' + ui.guideY + 'px"></div>';
    return h;
  }

  function handlesHTML() {
    var e = getSel();
    if (!e) return "";
    return '<div class="handles" style="left:' + e.x + "px;top:" + e.y + "px;width:" + e.w +
      "px;height:" + e.h + 'px">' +
      '<div class="handle" data-h="se"></div>' +
      '<div class="handle" data-h="s"></div>' +
      "</div>";
  }

  function getSel() {
    for (var i = 0; i < doc.elements.length; i++) if (doc.elements[i].id === sel) return doc.elements[i];
    return null;
  }

  function syncStatus() {
    statusCount.textContent = doc.elements.length + " 个元素" +
      (storageOK ? "" : " · 这个环境不保存，记得导出 JSON");
    var e = getSel();
    statusSel.textContent = e
      ? labelOf(e) + " · x " + e.x + " y " + e.y + " · " + e.w + "×" + e.h
      : "未选中";
    $("snapBtn").classList.toggle("on", ui.snap);
    var u = document.querySelector('[data-act="undo"]');
    var r = document.querySelector('[data-act="redo"]');
    if (u) u.disabled = past.length === 0;
    if (r) r.disabled = future.length === 0;
  }

  function labelOf(e) {
    return (KINDS[e.kind] && KINDS[e.kind].label) || e.kind;
  }

  // 外部导入的元素可能缺字段：补一层默认值，别让 NaN 漏进样式里
  function normalize(list) {
    return (list || []).map(function (e) {
      var base = KINDS[e.kind] || KINDS.text;
      var out = {
        id: e.id || uid(),
        kind: KINDS[e.kind] ? e.kind : "text",
        x: Number(e.x) || 0,
        y: Number(e.y) || 0,
        w: Number(e.w) || base.w,
        h: Number(e.h) || base.h,
        text: e.text == null ? base.text || "" : String(e.text),
        sub: e.sub == null ? "" : String(e.sub),
        value: e.value == null ? "" : String(e.value),
        count: e.count == null ? "" : String(e.count),
        on: !!e.on,
        s: {}
      };
      Object.keys(base.s).forEach(function (k) {
        var v = e.s && e.s[k] != null ? e.s[k] : base.s[k];
        out.s[k] = (typeof base.s[k] === "number") ? Number(v) : v;
      });
      return out;
    });
  }

  /* ---------- 历史 ---------- */
  function snap() {
    return JSON.stringify({ elements: doc.elements, theme: doc.theme, name: doc.name });
  }
  function pushPast() {
    past.push(snap());
    if (past.length > 80) past.shift();
    future.length = 0;
  }
  function applySnap(str) {
    var d = JSON.parse(str);
    doc.elements = normalize(d.elements);
    doc.theme = d.theme;
    doc.name = d.name;
    if (!getSel()) sel = null;
    $("docName").value = doc.name;
    syncThemeInputs();
    render();
    renderInspector();
  }
  function undo() {
    if (!past.length) return;
    future.push(snap());
    applySnap(past.pop());
    save();
  }
  function redo() {
    if (!future.length) return;
    past.push(snap());
    applySnap(future.pop());
    save();
  }

  /* ---------- 存取 ---------- */
  var storageOK = true;
  function save() {
    try {
      localStorage.setItem(STORE_KEY, snap());
      storageOK = true;
    } catch (err) {
      if (storageOK) { storageOK = false; syncStatus(); }
    }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.elements)) return null;
      return { name: d.name || "未命名画板", theme: d.theme || blankDoc().theme, elements: normalize(d.elements) };
    } catch (err) { return null; }
  }

  /* ---------- 主题 ---------- */
  function applyTheme() {
    phone.style.setProperty("--phone-canvas", doc.theme.canvas);
    phone.style.setProperty("--phone-accent", doc.theme.accent);
  }
  function syncThemeInputs() {
    $("thCanvas").value = doc.theme.canvas;
    $("thCanvasHex").value = doc.theme.canvas.toUpperCase();
    $("thAccent").value = doc.theme.accent;
    $("thAccentHex").value = doc.theme.accent.toUpperCase();
    applyTheme();
  }

  /* ---------- 缩放 ---------- */
  function fit() {
    var pad = 76;
    scale = Math.min(1, (desk.clientHeight - pad) / CANVAS_H, (desk.clientWidth - pad) / CANVAS_W);
    scale = Math.max(0.3, scale);
    phone.style.transform = "scale(" + scale + ")";
    var z = $("stZoom");
    if (z) z.textContent = CANVAS_W + " × " + CANVAS_H + " · " + Math.round(scale * 100) + "%";
  }

  function pointOf(ev) {
    var r = phone.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) / scale,
      y: (ev.clientY - r.top) / scale
    };
  }

  /* ---------- 选择 ---------- */
  function select(id) {
    sel = id;
    render();
    renderInspector();
  }

  /* ---------- 加元素 ---------- */
  function addEl(kind, x, y) {
    pushPast();
    var k = KINDS[kind];
    if (x == null) {
      var maxY = 60;
      doc.elements.forEach(function (e) { maxY = Math.max(maxY, e.y + e.h); });
      x = 20;
      y = Math.min(CANVAS_H - k.h - 16, maxY + 12);
    }
    var e = makeEl(kind, clamp(x, 0, CANVAS_W - k.w), clamp(y, 0, CANVAS_H - k.h));
    doc.elements.push(e);
    sel = e.id;
    render();
    renderInspector();
    save();
  }

  /* ---------- 拖动移动 ---------- */
  var drag = null;

  function onCanvasPointerDown(ev) {
    if (ui.preview) return;
    var handleEl = ev.target.closest ? ev.target.closest(".handle") : null;
    var elNode = ev.target.closest ? ev.target.closest(".el") : null;

    if (handleEl) {
      var e0 = getSel();
      if (!e0) return;
      ev.preventDefault();
      drag = {
        mode: "resize",
        dir: handleEl.getAttribute("data-h"),
        startX: ev.clientX, startY: ev.clientY,
        w0: e0.w, h0: e0.h,
        before: snap()
      };
      return;
    }
    if (!elNode) {
      if (sel) select(null);
      return;
    }
    var id = elNode.getAttribute("data-id");
    var e = null;
    for (var i = 0; i < doc.elements.length; i++) if (doc.elements[i].id === id) e = doc.elements[i];
    if (!e) return;
    if (sel !== id) {
      sel = id;
      render();
      renderInspector();
      elNode = canvas.querySelector('[data-id="' + id + '"]');
    }
    ev.preventDefault();
    drag = {
      mode: "move",
      node: elNode,
      startX: ev.clientX, startY: ev.clientY,
      x0: e.x, y0: e.y,
      id: id,
      before: snap(),
      moved: false
    };
  }

  function onPointerMove(ev) {
    if (!drag) return;
    var e = null;
    for (var i = 0; i < doc.elements.length; i++) {
      if (doc.elements[i].id === (drag.mode === "move" ? drag.id : sel)) e = doc.elements[i];
    }
    if (!e) return;

    if (drag.mode === "move") {
      var dx = (ev.clientX - drag.startX) / scale;
      var dy = (ev.clientY - drag.startY) / scale;
      if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
      var snapped = snapPosition(e, drag.x0 + dx, drag.y0 + dy);
      e.x = snapped.x;
      e.y = snapped.y;
      ui.guideX = snapped.gx;
      ui.guideY = snapped.gy;
      var node = drag.node || canvas.querySelector('[data-id="' + e.id + '"]');
      if (node) {
        node.style.left = e.x + "px";
        node.style.top = e.y + "px";
      }
      moveHandles(e);
      drawGuides();
      syncStatus();
      return;
    }

    if (drag.mode === "resize") {
      var ddx = (ev.clientX - drag.startX) / scale;
      var ddy = (ev.clientY - drag.startY) / scale;
      var w = drag.dir === "s" ? e.w : clamp(drag.w0 + ddx, 24, CANVAS_W - e.x);
      var h = clamp(drag.h0 + ddy, e.kind === "divider" ? 1 : 20, CANVAS_H - e.y);
      if (ui.snap) {
        w = Math.round(w / GRID) * GRID;
        h = Math.round(h / GRID) * GRID;
      }
      e.w = round(clamp(w, 24, CANVAS_W - e.x));
      e.h = round(Math.max(e.kind === "divider" ? 1 : 20, h));
      var n2 = canvas.querySelector('[data-id="' + e.id + '"]');
      if (n2) {
        n2.style.width = e.w + "px";
        n2.style.minHeight = e.h + "px";
      }
      moveHandles(e);
      syncStatus();
    }
  }

  function moveHandles(e) {
    var hs = canvas.querySelector(".handles");
    if (!hs) return;
    hs.style.left = e.x + "px";
    hs.style.top = e.y + "px";
    hs.style.width = e.w + "px";
    hs.style.height = e.h + "px";
  }

  function drawGuides() {
    var g = canvas.querySelector(".guide.v");
    var g2 = canvas.querySelector(".guide.h");
    if (ui.guideX != null) {
      if (!g) { g = document.createElement("div"); g.className = "guide v"; canvas.appendChild(g); }
      g.style.left = ui.guideX + "px";
    } else if (g) g.remove();
    if (ui.guideY != null) {
      if (!g2) { g2 = document.createElement("div"); g2.className = "guide h"; canvas.appendChild(g2); }
      g2.style.top = ui.guideY + "px";
    } else if (g2) g2.remove();
  }

  function onPointerUp() {
    if (!drag) return;
    var changed = drag.moved || drag.mode === "resize";
    if (changed) {
      past.push(drag.before);
      if (past.length > 80) past.shift();
      future.length = 0;
      save();
    }
    drag = null;
    ui.guideX = null;
    ui.guideY = null;
    render();
    renderInspector();
  }

  function snapPosition(e, nx, ny) {
    var gx = null, gy = null;
    // 先吸画布中线与两边
    var targets = [
      { v: 0, line: 0 },
      { v: (CANVAS_W - e.w) / 2, line: (CANVAS_W - e.w) / 2 + e.w / 2 },
      { v: CANVAS_W - e.w, line: CANVAS_W - e.w + e.w / 2 }
    ];
    for (var i = 0; i < targets.length; i++) {
      if (Math.abs(nx - targets[i].v) <= SNAP) { nx = targets[i].v; gx = targets[i].line; break; }
    }
    var vt = [0, (CANVAS_H - e.h) / 2, CANVAS_H - e.h];
    for (var j = 0; j < vt.length; j++) {
      if (Math.abs(ny - vt[j]) <= SNAP) { ny = vt[j]; gy = vt[j] + e.h / 2; break; }
    }
    // 再吸其他元素的边
    doc.elements.forEach(function (o) {
      if (o.id === e.id) return;
      [o.x, o.x + o.w / 2 - e.w / 2, o.x + o.w - e.w].forEach(function (v) {
        if (Math.abs(nx - v) <= SNAP) { nx = v; gx = nx + e.w / 2; }
      });
    });
    if (ui.snap) {
      nx = Math.round(nx / GRID) * GRID;
      ny = Math.round(ny / GRID) * GRID;
    }
    nx = clamp(nx, 0, CANVAS_W - e.w);
    ny = clamp(ny, 0, CANVAS_H - e.h);
    return { x: round(nx), y: round(ny), gx: gx, gy: gy };
  }

  /* ---------- 从组件架拖进来 ---------- */
  var shelfDrag = null;

  function shelfPointerDown(ev, kind) {
    if (ui.preview) return;
    ev.preventDefault();
    shelfDrag = { kind: kind, sx: ev.clientX, sy: ev.clientY, active: false };
  }

  function shelfPointerMove(ev) {
    if (!shelfDrag) return;
    var dx = ev.clientX - shelfDrag.sx;
    var dy = ev.clientY - shelfDrag.sy;
    if (!shelfDrag.active && Math.abs(dx) + Math.abs(dy) < 5) return;
    shelfDrag.active = true;
    ghost.classList.add("on");
    ghost.textContent = KINDS[shelfDrag.kind].label;
    ghost.style.left = ev.clientX + "px";
    ghost.style.top = ev.clientY + "px";
  }

  function shelfPointerUp(ev) {
    if (!shelfDrag) return;
    var d = shelfDrag;
    shelfDrag = null;
    ghost.classList.remove("on");
    var r = phone.getBoundingClientRect();
    var inside = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    if (!d.active) {
      addEl(d.kind, null, null);
      return;
    }
    if (!inside) return;
    var p = pointOf(ev);
    var k = KINDS[d.kind];
    addEl(d.kind, p.x - k.w / 2, p.y - k.h / 2);
  }

  /* ---------- 检查器 ---------- */
  function renderInspector() {
    var e = getSel();
    if (!e) {
      inspector.innerHTML =
        '<div class="insp-empty"><strong>没有选中元素</strong>' +
        "在画板上点一个元素，这里会出现它的全部数值；从左边点组件或拖进来可以继续加。</div>";
      return;
    }
    var k = KINDS[e.kind] || KINDS.text;
    var s = e.s;
    var h = [];
    h.push('<div class="group"><h3>' + esc(labelOf(e)) + "</h3>");
    h.push('<div class="field"><label>文字</label><div class="grow">' +
      '<textarea data-prop="text">' + esc(e.text) + "</textarea></div></div>");
    if (e.kind === "row" || e.kind === "toggle" || e.kind === "check") {
      h.push('<div class="field"><label>副标题</label><div class="grow">' +
        '<input type="text" data-prop="sub" value="' + esc(e.sub) + '" /></div></div>');
    }
    if (e.kind === "field") {
      h.push('<div class="field"><label>数值</label><div class="grow">' +
        '<input type="text" data-prop="value" value="' + esc(e.value) + '" /></div></div>');
    }
    if (e.kind === "groupHead") {
      h.push('<div class="field"><label>右侧计数</label><div class="grow">' +
        '<input type="text" data-prop="count" value="' + esc(e.count) + '" /></div></div>');
    }
    if (e.kind === "toggle" || e.kind === "check") {
      h.push('<div class="field"><label>状态</label><div class="seg" data-seg="on">' +
        '<button data-v="on" class="' + (e.on ? "on" : "") + '">开</button>' +
        '<button data-v="off" class="' + (!e.on ? "on" : "") + '">关</button></div></div>');
    }
    h.push("</div>");

    h.push('<div class="group"><h3>位置</h3>');
    h.push('<div class="field"><label>X / Y</label><div class="grow" style="display:flex;gap:6px">' +
      '<input type="number" data-prop="x" value="' + e.x + '" />' +
      '<input type="number" data-prop="y" value="' + e.y + '" /></div></div>');
    h.push('<div class="field"><label>宽 / 高</label><div class="grow" style="display:flex;gap:6px">' +
      '<input type="number" data-prop="w" value="' + e.w + '" />' +
      '<input type="number" data-prop="h" value="' + e.h + '" /></div></div>');
    h.push("</div>");

    h.push('<div class="group"><h3>文字</h3>');
    h.push('<div class="field"><label>字号</label><div class="grow" style="display:flex;gap:6px;align-items:center">' +
      '<input type="number" step="0.5" data-style="fontSize" value="' + s.fontSize + '" />' +
      '<select data-style="fontWeight">' +
      [400, 500, 600, 700].map(function (w) {
        return '<option value="' + w + '"' + (s.fontWeight === w ? " selected" : "") + ">" + w + "</option>";
      }).join("") + "</select></div></div>");
    h.push('<div class="field"><label>颜色</label><div class="grow" style="display:flex;gap:6px;align-items:center">' +
      '<input type="color" data-style="color" value="' + s.color + '" />' +
      '<input type="text" data-style="color" value="' + s.color.toUpperCase() + '" /></div></div>');
    h.push('<div class="field"><label>对齐</label><div class="seg" data-seg="align">' +
      ['left', 'center', 'right'].map(function (a) {
        return '<button data-v="' + a + '" class="' + (s.align === a ? "on" : "") + '">' +
          (a === "left" ? "左" : a === "center" ? "中" : "右") + "</button>";
      }).join("") + "</div></div>");
    h.push('<div class="field"><label>字距</label><div class="grow">' +
      '<input type="number" step="0.1" data-style="tracking" value="' + s.tracking + '" /></div></div>');
    h.push("</div>");

    h.push('<div class="group"><h3>外观</h3>');
    h.push('<div class="field"><label>填充</label><div class="grow" style="display:flex;gap:6px;align-items:center">' +
      '<input type="color" data-style="bg" value="' + (s.bg === "none" ? "#1C1C1E" : s.bg) + '"' +
      (s.bg === "none" ? " disabled" : "") + " />" +
      '<div class="seg" data-seg="bgfill"><button data-v="fill" class="' + (s.bg !== "none" ? "on" : "") + '">有</button>' +
      '<button data-v="none" class="' + (s.bg === "none" ? "on" : "") + '">无</button></div></div></div>');
    h.push('<div class="field"><label>圆角</label><div class="grow">' +
      '<input type="number" min="0" data-style="radius" value="' + s.radius + '" /></div></div>');
    h.push('<div class="field"><label>内边距</label><div class="grow" style="display:flex;gap:6px">' +
      '<input type="number" min="0" data-style="padY" value="' + s.padY + '" title="上下" />' +
      '<input type="number" min="0" data-style="padX" value="' + s.padX + '" title="左右" /></div></div>');
    h.push('<div class="field"><label>描边</label><div class="grow" style="display:flex;gap:6px;align-items:center">' +
      '<input type="number" min="0" data-style="border" value="' + s.border + '" />' +
      '<input type="color" data-style="borderColor" value="' + s.borderColor + '" /></div></div>');
    h.push('<div class="field"><label>不透明</label><div class="grow" style="display:flex;gap:8px;align-items:center">' +
      '<input type="range" min="0" max="1" step="0.02" data-style="opacity" value="' + s.opacity + '" />' +
      '<span style="width:34px;text-align:right;font-variant-numeric:tabular-nums">' +
      Math.round(s.opacity * 100) + "%</span></div></div>");
    h.push("</div>");

    h.push('<div class="group"><div class="row-btns">' +
      '<button class="btn" data-op="front">上移</button>' +
      '<button class="btn" data-op="back">下移</button></div>' +
      '<div class="row-btns" style="margin-top:6px">' +
      '<button class="btn" data-op="dup">复制</button>' +
      '<button class="btn danger" data-op="del">删除</button></div></div>');

    inspector.innerHTML = h.join("");
  }

  function currentFrom(target) {
    var e = getSel();
    if (!e) return null;
    var prop = target.getAttribute("data-prop");
    var style = target.getAttribute("data-style");
    if (!prop && !style) return null;
    return { e: e, prop: prop, style: style };
  }

  function onInspectorInput(ev) {
    var t = ev.target;
    var c = currentFrom(t);
    if (!c) return;
    var e = c.e;
    if (c.prop) {
      var v = t.value;
      if (c.prop === "x" || c.prop === "y" || c.prop === "w" || c.prop === "h") {
        v = Number(v);
        if (!isFinite(v)) return;
      }
      e[c.prop] = v;
    } else {
      var raw = t.value;
      var num = Number(raw);
      e.s[c.style] = (c.style === "fontWeight") ? Number(raw)
        : (c.style === "color" || c.style === "bg" || c.style === "borderColor") ? raw
        : isFinite(num) ? num : raw;
      if (c.style === "bg" && e.s.bg === "none") e.s.bg = "#1C1C1E";
    }
    var node = canvas.querySelector('[data-id="' + e.id + '"]');
    if (node) {
      node.setAttribute("style", styleText(e));
      node.innerHTML = innerHTML(e);
    }
    var hs = canvas.querySelector(".handles");
    if (hs) {
      hs.style.left = e.x + "px"; hs.style.top = e.y + "px";
      hs.style.width = e.w + "px"; hs.style.height = e.h + "px";
    }
    syncStatus();
  }

  var editBefore = null;

  function commitEdit() {
    if (!editBefore) return;
    if (editBefore !== snap()) {
      past.push(editBefore);
      if (past.length > 80) past.shift();
      future.length = 0;
      save();
    }
    editBefore = null;
  }

  function onInspectorChange() {
    commitEdit();
  }

  function onInspectorClick(ev) {
    var btn = ev.target.closest ? ev.target.closest("button") : null;
    if (!btn) return;
    var e = getSel();
    if (!e) return;

    var op = btn.getAttribute("data-op");
    if (op) {
      pushPast();
      if (op === "del") {
        doc.elements = doc.elements.filter(function (x) { return x.id !== e.id; });
        sel = null;
      } else if (op === "dup") {
        var copy = JSON.parse(JSON.stringify(e));
        copy.id = uid();
        copy.x = clamp(e.x + 12, 0, CANVAS_W - e.w);
        copy.y = clamp(e.y + 12, 0, CANVAS_H - e.h);
        doc.elements.push(copy);
        sel = copy.id;
      } else if (op === "front") {
        var i1 = doc.elements.indexOf(e);
        if (i1 < doc.elements.length - 1) {
          doc.elements.splice(i1, 1);
          doc.elements.splice(i1 + 1, 0, e);
        }
      } else if (op === "back") {
        var i2 = doc.elements.indexOf(e);
        if (i2 > 0) {
          doc.elements.splice(i2, 1);
          doc.elements.splice(i2 - 1, 0, e);
        }
      }
      render();
      renderInspector();
      save();
      return;
    }

    var seg = btn.parentElement;
    if (!seg || !seg.classList.contains("seg")) return;
    var v = btn.getAttribute("data-v");
    var which = seg.getAttribute("data-seg");
    pushPast();
    if (which === "align") e.s.align = v;
    else if (which === "on") e.on = v === "on";
    else if (which === "bgfill") e.s.bg = v === "none" ? "none" : (e.s.bg === "none" ? "#1C1C1E" : e.s.bg);
    render();
    renderInspector();
    save();
  }

  /* ---------- 键盘 ---------- */
  function onKey(ev) {
    var t = ev.target;
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    var key = ev.key;

    if (key === "Escape") {
      if (ui.preview) { setPreview(false); return; }
      if (typing) { t.blur(); return; }
      if (sel) { select(null); return; }
      return;
    }
    if (typing) return;

    var meta = ev.ctrlKey || ev.metaKey;
    if (meta && (key === "z" || key === "Z")) {
      ev.preventDefault();
      if (ev.shiftKey) redo(); else undo();
      return;
    }
    if (meta && (key === "y" || key === "Y")) { ev.preventDefault(); redo(); return; }
    if (meta && (key === "d" || key === "D")) {
      ev.preventDefault();
      var e = getSel();
      if (e) {
        pushPast();
        var copy = JSON.parse(JSON.stringify(e));
        copy.id = uid();
        copy.x = clamp(e.x + 12, 0, CANVAS_W - e.w);
        copy.y = clamp(e.y + 12, 0, CANVAS_H - e.h);
        doc.elements.push(copy);
        sel = copy.id;
        render(); renderInspector(); save();
      }
      return;
    }
    if (key === "Delete" || key === "Backspace") {
      var e2 = getSel();
      if (!e2) return;
      ev.preventDefault();
      pushPast();
      doc.elements = doc.elements.filter(function (x) { return x.id !== e2.id; });
      sel = null;
      render(); renderInspector(); save();
      return;
    }
    if (key.indexOf("Arrow") === 0) {
      var e3 = getSel();
      if (!e3) return;
      ev.preventDefault();
      var step = ev.shiftKey ? 10 : 1;
      if (key === "ArrowLeft") e3.x = clamp(e3.x - step, 0, CANVAS_W - e3.w);
      if (key === "ArrowRight") e3.x = clamp(e3.x + step, 0, CANVAS_W - e3.w);
      if (key === "ArrowUp") e3.y = clamp(e3.y - step, 0, CANVAS_H - e3.h);
      if (key === "ArrowDown") e3.y = clamp(e3.y + step, 0, CANVAS_H - e3.h);
      var node = canvas.querySelector('[data-id="' + e3.id + '"]');
      if (node) { node.style.left = e3.x + "px"; node.style.top = e3.y + "px"; }
      var hs = canvas.querySelector(".handles");
      if (hs) { hs.style.left = e3.x + "px"; hs.style.top = e3.y + "px"; }
      syncStatus();
      save();
    }
  }

  /* ---------- 预览 ---------- */
  function setPreview(on) {
    ui.preview = on;
    document.body.classList.toggle("preview", on);
    if (on) { sel = null; render(); renderInspector(); }
    setTimeout(fit, 30);
  }

  /* ---------- 导出 ---------- */
  function pageCSS() {
    return [
      "*{box-sizing:border-box}",
      "html,body{margin:0;padding:0}",
      "body{background:" + doc.theme.canvas + ";font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Inter',system-ui,'PingFang SC','Noto Sans CJK SC',sans-serif;-webkit-font-smoothing:antialiased}",
      ".screen{position:relative;width:" + CANVAS_W + "px;height:" + CANVAS_H + "px;margin:0 auto;overflow:hidden;" +
        "background:" + doc.theme.canvas + ";color:#F5F5F7;font-size:15px;line-height:1.45}",
      ".el{position:absolute;display:flex;align-items:center;white-space:pre-wrap;word-break:break-word;overflow:hidden}",
      ".el .col{display:flex;flex-direction:column;min-width:0}",
      ".el .sub{font-size:12px;color:#86868B;margin-top:2px}",
      ".el .val-box{margin-left:auto;min-width:46px;height:30px;padding:0 10px;display:flex;align-items:center;justify-content:flex-end;background:#2C2C2E;border-radius:9px;font-variant-numeric:tabular-nums}",
      ".el .track{margin-left:auto;width:44px;height:26px;border-radius:13px;background:#3A3A3C;position:relative;flex:none}",
      ".el .track::after{content:'';position:absolute;top:2px;left:2px;width:22px;height:22px;border-radius:50%;background:#fff}",
      ".el .track.on{background:" + doc.theme.accent + "}",
      ".el .track.on::after{left:auto;right:2px}",
      ".el .box{flex:none;width:18px;height:18px;border-radius:5px;border:1.5px solid rgba(255,255,255,.28);position:relative;margin-right:12px}",
      ".el .box.on{background:" + doc.theme.accent + ";border-color:transparent}",
      ".el .box.on::after{content:'';position:absolute;left:5px;top:2px;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}",
      ".el .count{margin-left:auto;color:#86868B;font-size:12px}",
      "button.el{font:inherit;border:0;cursor:pointer;background:none}"
    ].join("\n");
  }

  function exportMarkup() {
    return doc.elements.map(function (e) {
      var tag = (e.kind === "primary" || e.kind === "secondary") ? "button" : "div";
      return '  <' + tag + ' class="el" style="' + styleText(e) + '">' + innerHTML(e) + "</" + tag + ">";
    }).join("\n");
  }

  function exportHTML() {
    return "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"UTF-8\" />\n" +
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n" +
      "<title>" + esc(doc.name) + "</title>\n<style>\n" + pageCSS() + "\n</style>\n" +
      "</head>\n<body>\n<div class=\"screen\">\n" + exportMarkup() +
      "\n</div>\n</body>\n</html>\n";
  }

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function buildPng() {
    // 把整页塞进 SVG 的 foreignObject：样式一起带进去，字和圆角都能还原
    var html = '<div xmlns="http://www.w3.org/1999/xhtml"><style>' + pageCSS() + "</style>" +
      '<div class="screen">' + exportMarkup() + "</div></div>";
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + CANVAS_W + '" height="' + CANVAS_H +
      '" viewBox="0 0 ' + CANVAS_W + " " + CANVAS_H + '"><foreignObject x="0" y="0" width="' +
      CANVAS_W + '" height="' + CANVAS_H + '">' + html + "</foreignObject></svg>";

    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas");
        c.width = CANVAS_W * 2;
        c.height = CANVAS_H * 2;
        var ctx = c.getContext("2d");
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
        try { resolve(c.toDataURL("image/png")); }
        catch (err) { reject(err); }
      };
      img.onerror = function () { reject(new Error("SVG 渲染失败")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }

  function exportPng() {
    buildPng().then(function (url) {
      var a = document.createElement("a");
      a.href = url;
      a.download = (doc.name || "画板") + "@2x.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, function () {
      alert("PNG 导出失败（这个浏览器不允许把 HTML 画进 SVG）。可以先用「导出 HTML」再截图。");
    });
  }

  /* ---------- 顶栏动作 ---------- */
  function act(name) {
    if (name === "undo") return undo();
    if (name === "redo") return redo();
    if (name === "snap") {
      ui.snap = !ui.snap;
      syncStatus();
      return;
    }
    if (name === "preview") return setPreview(!ui.preview);
    if (name === "exportJson") {
      return download((doc.name || "画板") + ".json", JSON.stringify({ format: "zhizihua-studio", version: 1, doc: doc }, null, 2), "application/json");
    }
    if (name === "importJson") {
      $("fileInput").click();
      return;
    }
    if (name === "exportHtml") {
      return download((doc.name || "画板") + ".html", exportHTML(), "text/html;charset=utf-8");
    }
    if (name === "exportPng") return exportPng();
    if (name === "live") return window.open("app.html", "_blank");
  }

  /* ---------- 启动 ---------- */
  function buildShelf() {
    var order = ["heading", "subheading", "text", "card", "groupHead", "row", "field",
      "toggle", "check", "chip", "badge", "divider", "primary", "secondary"];
    shelfEl.innerHTML = order.map(function (kind) {
      var k = KINDS[kind];
      return '<button class="piece" data-kind="' + kind + '">' +
        '<span class="pv">' + k.glyph + "</span>" +
        '<span class="nm"><span>' + k.label + "</span><small>" + k.hint + "</small></span></button>";
    }).join("");

    shelfEl.addEventListener("pointerdown", function (ev) {
      var piece = ev.target.closest ? ev.target.closest(".piece") : null;
      if (!piece) return;
      shelfPointerDown(ev, piece.getAttribute("data-kind"));
    });
  }

  function bind() {
    canvas.addEventListener("pointerdown", onCanvasPointerDown);
    document.addEventListener("pointermove", function (ev) {
      onPointerMove(ev);
      shelfPointerMove(ev);
    });
    document.addEventListener("pointerup", function (ev) {
      onPointerUp();
      shelfPointerUp(ev);
    });
    document.addEventListener("keydown", onKey);

    inspector.addEventListener("input", onInspectorInput);
    inspector.addEventListener("change", onInspectorChange);
    inspector.addEventListener("click", onInspectorClick);
    inspector.addEventListener("focusin", function () { editBefore = snap(); });
    inspector.addEventListener("focusout", commitEdit);

    document.querySelector(".bar-actions").addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button[data-act]") : null;
      if (b) act(b.getAttribute("data-act"));
    });

    $("docName").addEventListener("input", function (ev) {
      doc.name = ev.target.value;
      save();
    });

    $("fileInput").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result));
          var d = parsed && parsed.doc ? parsed.doc : parsed;
          if (!d || !Array.isArray(d.elements)) throw new Error("bad");
          pushPast();
          doc = { name: d.name || "导入的画板", theme: d.theme || blankDoc().theme, elements: normalize(d.elements) };
          sel = null;
          $("docName").value = doc.name;
          syncThemeInputs();
          render();
          renderInspector();
          save();
        } catch (err) {
          alert("这个文件不是画板 JSON。");
        }
      };
      reader.readAsText(f);
      ev.target.value = "";
    });

    var bindTheme = function (colorId, hexId, key) {
      var c = $(colorId), hex = $(hexId);
      c.addEventListener("input", function () {
        doc.theme[key] = c.value;
        hex.value = c.value.toUpperCase();
        applyTheme(); save();
      });
      hex.addEventListener("change", function () {
        var v = hex.value.trim();
        if (!/^#[0-9a-fA-F]{6}$/.test(v)) { hex.value = doc.theme[key].toUpperCase(); return; }
        doc.theme[key] = v;
        c.value = v;
        applyTheme(); save();
      });
    };
    bindTheme("thCanvas", "thCanvasHex", "canvas");
    bindTheme("thAccent", "thAccentHex", "accent");

    window.addEventListener("resize", fit);
  }

  function boot() {
    var stored = load();
    doc = stored || starterDoc();
    $("docName").value = doc.name;
    buildShelf();
    bind();
    syncThemeInputs();
    render();
    renderInspector();
    fit();
    setTimeout(fit, 60);

    // 调试钩子：外部脚本可以拿导出结果自查，正常运行不会用到
    window.__studio = {
      doc: function () { return doc; },
      html: function () { return exportHTML(); },
      png: function () { return buildPng(); }
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
