const canvas = document.getElementById("canvas");
const inspector = document.getElementById("inspector");
const codeView = document.getElementById("codeView");
const tabs = [...document.querySelectorAll(".tab")];
const previewOverlay = document.getElementById("previewOverlay");
const previewFrame = document.getElementById("previewFrame");

const STORAGE_KEY = "fluxbuilder.project.v1";

const state = {
  elements: [],
  selectedId: null,
  activeTab: "html",
};

let interaction = null;
let saveTimer = null;
let historyTimer = null;
let isApplyingHistory = false;

const history = {
  past: [],
  future: [],
};

const defaults = {
  shape: {
    w: 140,
    h: 90,
    text: "",
    bg: "#7fa8ff",
    color: "#ffffff",
    borderColor: "transparent",
    radius: 16,
    plugin: "none",
    variant: "default",
    src: "",
  },
  button: {
    w: 160,
    h: 48,
    text: "Click me",
    bg: "#1458ea",
    color: "#ffffff",
    borderColor: "transparent",
    radius: 14,
    plugin: "none",
    variant: "default",
    src: "",
  },
  text: {
    w: 220,
    h: 40,
    text: "Headline text",
    bg: "transparent",
    color: "#102a67",
    borderColor: "transparent",
    radius: 0,
    plugin: "none",
    variant: "default",
    src: "",
  },
  widget: {
    w: 230,
    h: 130,
    text: "Widget title",
    bg: "#ffffff",
    color: "#102a67",
    borderColor: "#d9e3ff",
    radius: 16,
    plugin: "none",
    variant: "stats",
    src: "",
  },
  card: {
    w: 240,
    h: 150,
    text: "Card title",
    bg: "#ffffff",
    color: "#102a67",
    borderColor: "#d9e3ff",
    radius: 16,
    plugin: "none",
    variant: "feature",
    src: "",
  },
  input: {
    w: 220,
    h: 42,
    text: "Enter your email",
    bg: "#ffffff",
    color: "#0e245c",
    borderColor: "#cfd8f3",
    radius: 12,
    plugin: "focus",
    variant: "default",
    src: "",
  },
  image: {
    w: 260,
    h: 160,
    text: "Preview image",
    bg: "#ffffff",
    color: "#4f5d86",
    borderColor: "#cfd8f3",
    radius: 14,
    plugin: "none",
    variant: "default",
    src: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
  },
};

const pluginCatalog = {
  shape: ["none", "pulse", "float", "spin"],
  button: ["none", "neon", "pulse", "float", "ripple"],
  text: ["none", "pulse", "float", "counter"],
  widget: ["none", "pulse", "float", "tilt", "counter"],
  card: ["none", "pulse", "float", "tilt", "counter"],
  input: ["none", "focus", "pulse"],
  image: ["none", "pulse", "float", "tilt"],
};

const pluginLabel = {
  none: "None",
  neon: "Neon Hover",
  pulse: "Pulse",
  float: "Float",
  ripple: "Ripple Click",
  tilt: "Tilt Interactive",
  counter: "Click Counter",
  focus: "Focus Glow",
  spin: "Slow Spin",
};

const uid = () => Math.random().toString(36).slice(2, 10);

function addElement(type) {
  const d = defaults[type];
  if (!d) return;
  const item = normalizeElement({ id: uid(), type, x: 40 + state.elements.length * 12, y: 40 + state.elements.length * 12, ...d });
  state.elements.push(item);
  state.selectedId = item.id;
  render();
  commitHistorySnapshot();
}

function normalizeElement(raw) {
  const d = defaults[raw.type] || defaults.shape;
  return {
    id: raw.id || uid(),
    type: raw.type || "shape",
    x: Number(raw.x ?? 40),
    y: Number(raw.y ?? 40),
    w: Math.max(32, Number(raw.w ?? d.w)),
    h: Math.max(32, Number(raw.h ?? d.h)),
    text: String(raw.text ?? d.text),
    bg: String(raw.bg ?? d.bg),
    color: String(raw.color ?? d.color),
    borderColor: String(raw.borderColor ?? d.borderColor),
    radius: Math.max(0, Number(raw.radius ?? d.radius)),
    plugin: String(raw.plugin ?? d.plugin),
    variant: String(raw.variant ?? d.variant),
    src: String(raw.src ?? d.src),
  };
}

function selected() {
  return state.elements.find((e) => e.id === state.selectedId) || null;
}

function snapshotState() {
  return JSON.stringify({ elements: state.elements, selectedId: state.selectedId });
}

function commitHistorySnapshot() {
  if (isApplyingHistory) return;
  const snap = snapshotState();
  if (history.past.at(-1) === snap) return;
  history.past.push(snap);
  if (history.past.length > 120) history.past.shift();
  history.future = [];
}

function scheduleHistoryCommit() {
  clearTimeout(historyTimer);
  historyTimer = setTimeout(() => commitHistorySnapshot(), 220);
}

function resetHistory() {
  history.past = [];
  history.future = [];
  commitHistorySnapshot();
}

function applyHistorySnapshot(snap) {
  try {
    const parsed = JSON.parse(snap);
    isApplyingHistory = true;
    state.elements = Array.isArray(parsed.elements) ? parsed.elements.map(normalizeElement) : [];
    state.selectedId = parsed.selectedId || null;
    render();
  } finally {
    isApplyingHistory = false;
  }
}

function undo() {
  if (history.past.length <= 1) return;
  const current = history.past.pop();
  history.future.push(current);
  applyHistorySnapshot(history.past.at(-1));
}

function redo() {
  if (!history.future.length) return;
  const next = history.future.pop();
  history.past.push(next);
  applyHistorySnapshot(next);
}

function render() {
  renderCanvas();
  renderInspector();
  renderCode();
  scheduleSave();
}

function renderCanvas() {
  canvas.innerHTML = "";
  state.elements.forEach((el) => {
    const node = document.createElement("div");
    node.className = `canvas-item ${state.selectedId === el.id ? "selected" : ""} ${pluginClass(el.plugin)}`;
    node.style.left = `${el.x}px`;
    node.style.top = `${el.y}px`;
    node.style.width = `${el.w}px`;
    node.style.height = `${el.h}px`;
    node.style.borderRadius = `${el.radius}px`;
    node.dataset.id = el.id;

    node.innerHTML = renderElementHtml(el, true);

    node.addEventListener("mousedown", (e) => {
      if (e.target.closest(".resize-handle")) return;
      state.selectedId = el.id;
      interaction = {
        mode: "drag",
        id: el.id,
        startX: e.clientX,
        startY: e.clientY,
        originX: el.x,
        originY: el.y,
        changed: false,
      };
      render();
    });

    if (state.selectedId === el.id) {
      const handle = document.createElement("span");
      handle.className = "resize-handle";
      handle.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        interaction = {
          mode: "resize",
          id: el.id,
          startX: e.clientX,
          startY: e.clientY,
          originW: el.w,
          originH: el.h,
          changed: false,
        };
      });
      node.appendChild(handle);
    }

    bindRuntimePlugins(node, el);
    canvas.appendChild(node);
  });
}

function renderElementHtml(el, forBuilder = false) {
  if (el.type === "shape") {
    return `<div class="el-shape" style="background:${el.bg};border:${borderRule(el)};border-radius:${el.radius}px"></div>`;
  }

  if (el.type === "button") {
    return `<button class="el-button" style="background:${el.bg};color:${el.color};border-radius:${el.radius}px;border:${borderRule(el)}">${escapeHtml(el.text)}</button>`;
  }

  if (el.type === "text") {
    return `<div class="el-text" style="color:${el.color};background:${el.bg};border-radius:${el.radius}px;border:${borderRule(el)}">${escapeHtml(el.text)}</div>`;
  }

  if (el.type === "widget") {
    return widgetMarkup(el);
  }

  if (el.type === "card") {
    return cardMarkup(el);
  }

  if (el.type === "input") {
    const ro = forBuilder ? "readonly" : "";
    return `<input class="el-input" style="background:${el.bg};color:${el.color};border-radius:${el.radius}px;border:${borderRule(el)}" placeholder="${escapeAttr(el.text)}" ${ro} />`;
  }

  if (el.type === "image") {
    if (el.src.trim()) {
      return `<img class="el-image" src="${escapeAttr(el.src)}" alt="${escapeAttr(el.text)}" style="border:${borderRule(el)};border-radius:${el.radius}px"/>`;
    }
    return `<div class="el-image-fallback" style="border:${borderRule(el)};border-radius:${el.radius}px;background:${el.bg};color:${el.color}">Image URL is empty</div>`;
  }

  return "";
}

function widgetMarkup(el) {
  if (el.variant === "pricing") {
    return `<div class="el-widget" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">$29/mo</p></div>`;
  }
  if (el.variant === "profile") {
    return `<div class="el-widget" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">Online now</p></div>`;
  }
  return `<div class="el-widget" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">Stats: 92%</p></div>`;
}

function cardMarkup(el) {
  if (el.variant === "testimonial") {
    return `<div class="el-card" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">\"Great product\"</p></div>`;
  }
  if (el.variant === "team") {
    return `<div class="el-card" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">Design Lead</p></div>`;
  }
  return `<div class="el-card" style="background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">Feature block</p></div>`;
}

function borderRule(el) {
  return el.borderColor && el.borderColor !== "transparent" ? `1px solid ${el.borderColor}` : "1px solid transparent";
}

function renderInspector() {
  const el = selected();
  if (!el) {
    inspector.className = "inspector empty";
    inspector.textContent = "Выберите элемент на холсте";
    return;
  }

  const pluginOptions = (pluginCatalog[el.type] || ["none"])
    .map((p) => `<option value="${p}" ${el.plugin === p ? "selected" : ""}>${pluginLabel[p] || p}</option>`)
    .join("");

  inspector.className = "inspector";
  inspector.innerHTML = `
    ${field(labelByType(el.type), "text", el.text)}
    ${el.type === "image" ? field("Image URL", "src", el.src) : ""}
    ${field("X", "x", el.x, "number")}
    ${field("Y", "y", el.y, "number")}
    ${field("Width", "w", el.w, "number")}
    ${field("Height", "h", el.h, "number")}
    ${field("Border Radius", "radius", el.radius, "number")}
    ${fieldColor("Background", "bg", el.bg)}
    ${fieldColor("Text Color", "color", el.color)}
    ${fieldColor("Border Color", "borderColor", el.borderColor)}
    ${renderVariantField(el)}
    <div class="field">
      <label>Plugin</label>
      <select data-key="plugin">${pluginOptions}</select>
    </div>
    <button id="deleteBtn" class="btn btn-soft small">Delete Element</button>
  `;

  inspector.querySelectorAll("input, select").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.key;
      if (!key) return;
      const target = selected();
      if (!target) return;

      if (["x", "y", "w", "h", "radius"].includes(key)) {
        const value = Number(input.value || 0);
        target[key] = key === "radius" ? Math.max(0, value) : Math.max(0, value);
      } else {
        target[key] = input.value;
      }

      if (key === "plugin") {
        const allowed = pluginCatalog[target.type] || ["none"];
        if (!allowed.includes(target.plugin)) target.plugin = "none";
      }

      render();
      scheduleHistoryCommit();
    });
  });

  document.getElementById("deleteBtn").addEventListener("click", () => {
    state.elements = state.elements.filter((item) => item.id !== el.id);
    state.selectedId = null;
    render();
    commitHistorySnapshot();
  });
}

function renderVariantField(el) {
  if (el.type === "widget") {
    return `<div class="field"><label>Widget Type</label><select data-key="variant"><option value="stats" ${el.variant === "stats" ? "selected" : ""}>Stats</option><option value="profile" ${el.variant === "profile" ? "selected" : ""}>Profile</option><option value="pricing" ${el.variant === "pricing" ? "selected" : ""}>Pricing</option></select></div>`;
  }
  if (el.type === "card") {
    return `<div class="field"><label>Card Type</label><select data-key="variant"><option value="feature" ${el.variant === "feature" ? "selected" : ""}>Feature</option><option value="testimonial" ${el.variant === "testimonial" ? "selected" : ""}>Testimonial</option><option value="team" ${el.variant === "team" ? "selected" : ""}>Team</option></select></div>`;
  }
  return "";
}

function labelByType(type) {
  if (type === "input") return "Placeholder";
  if (type === "image") return "Alt Text";
  return "Text";
}

function field(label, key, value, type = "text") {
  const safeValue = String(value ?? "").replace(/"/g, "&quot;");
  return `<div class="field"><label>${label}</label><input type="${type}" data-key="${key}" value="${safeValue}"/></div>`;
}

function fieldColor(label, key, value) {
  const text = String(value || "");
  const colorValue = toPickerColor(text);
  return `<div class="field color"><label>${label}</label><input type="color" data-key="${key}" value="${colorValue}"/><input type="text" data-key="${key}" value="${escapeAttr(text)}"/></div>`;
}

function toPickerColor(value) {
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
    if (value.length === 4) {
      return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
    }
    return value;
  }
  return "#000000";
}

function pluginClass(plugin) {
  return plugin && plugin !== "none" ? `plugin-${plugin}` : "";
}

function bindRuntimePlugins(node, el) {
  if (el.plugin === "ripple") {
    const btn = node.querySelector(".el-button");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        spawnRipple(btn, e.offsetX, e.offsetY);
      });
    }
  }

  if (el.plugin === "tilt") {
    node.addEventListener("mousemove", (e) => {
      if (interaction?.mode === "resize") return;
      const r = node.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
      node.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    node.addEventListener("mouseleave", () => {
      node.style.transform = "rotateX(0deg) rotateY(0deg)";
    });
  }

  if (el.plugin === "counter") {
    let count = 0;
    node.addEventListener("click", (e) => {
      if (e.target.closest("input")) return;
      count += 1;
      const container = node.querySelector(".el-text,.el-widget p,.el-card .title");
      if (container) container.textContent = `${el.text} ${count}`;
    });
  }
}

function spawnRipple(target, x, y) {
  const dot = document.createElement("span");
  dot.className = "ripple";
  dot.style.left = `${x}px`;
  dot.style.top = `${y}px`;
  target.appendChild(dot);
  setTimeout(() => dot.remove(), 600);
}

function renderCode() {
  const generated = generateCode();
  codeView.textContent = generated[state.activeTab];
}

function generateCode() {
  const usedPlugins = new Set();

  const htmlItems = state.elements
    .map((el, i) => {
      usedPlugins.add(el.plugin);
      const cls = `el-${i + 1} type-${el.type} ${pluginClass(el.plugin)}`.trim();
      return `<div class="${cls}" data-variant="${el.variant || "default"}">${renderElementHtml(el, false)}</div>`;
    })
    .join("\n  ");

  const cssItems = state.elements
    .map((el, i) => {
      const border = el.borderColor && el.borderColor !== "transparent" ? `border:1px solid ${el.borderColor};` : "border:1px solid transparent;";
      const shared = `position:absolute;left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;border-radius:${el.radius}px;${border}`;
      if (el.type === "shape") return `.el-${i + 1}{${shared}}`;
      if (el.type === "text") return `.el-${i + 1}{${shared}background:transparent;}`;
      return `.el-${i + 1}{${shared}}`;
    })
    .join("\n");

  const pluginsCss = pluginCss([...usedPlugins]);
  const pluginsJs = pluginJs([...usedPlugins]);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Generated Landing</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <main class="builder-root">
  ${htmlItems}
  </main>
  <script src="./script.js"></script>
</body>
</html>`;

  const css = `body{margin:0;background:#f7f9ff;font-family:Arial,sans-serif;}
.builder-root{position:relative;min-height:100vh;overflow:hidden;}
.el-shape{width:100%;height:100%;}
.el-button{width:100%;height:100%;border-radius:inherit;font:700 14px Arial,sans-serif;position:relative;overflow:hidden;}
.el-text{width:100%;height:100%;display:flex;align-items:center;font:700 18px Arial,sans-serif;}
.el-widget{width:100%;height:100%;padding:12px;display:flex;flex-direction:column;justify-content:space-between;}
.el-card{width:100%;height:100%;padding:12px;display:flex;flex-direction:column;justify-content:space-between;}
.el-card .meta,.el-widget .small{font-size:12px;opacity:.7;}
.el-input{width:100%;height:100%;padding:0 10px;font:500 14px Arial,sans-serif;}
.el-image{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit;}
.el-image-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font:12px Arial,sans-serif;text-align:center;padding:10px;border-radius:inherit;}
${cssItems}
${pluginsCss}`;

  return { html, css, js: pluginsJs };
}

function pluginCss(plugins) {
  const parts = [];
  if (plugins.includes("neon")) {
    parts.push(`.plugin-neon{transition:box-shadow .25s ease,transform .2s ease;}.plugin-neon:hover{box-shadow:0 0 20px rgba(36,160,255,.62);transform:translateY(-1px);}`);
  }
  if (plugins.includes("pulse")) {
    parts.push(`.plugin-pulse{animation:pluginPulse 1.5s ease-in-out infinite;}@keyframes pluginPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}`);
  }
  if (plugins.includes("float")) {
    parts.push(`.plugin-float{animation:pluginFloat 3s ease-in-out infinite;}@keyframes pluginFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}`);
  }
  if (plugins.includes("ripple")) {
    parts.push(`.ripple{position:absolute;width:14px;height:14px;border-radius:50%;background:rgba(255,255,255,.45);transform:translate(-50%,-50%) scale(0);animation:rippleAnim .55s linear;pointer-events:none;}@keyframes rippleAnim{to{transform:translate(-50%,-50%) scale(16);opacity:0;}}`);
  }
  if (plugins.includes("tilt")) {
    parts.push(`.plugin-tilt{transform-style:preserve-3d;transition:transform .12s ease;}`);
  }
  if (plugins.includes("focus")) {
    parts.push(`.plugin-focus .el-input:focus{outline:0;box-shadow:0 0 0 3px rgba(34,192,255,.3);}`);
  }
  if (plugins.includes("spin")) {
    parts.push(`.plugin-spin{animation:pluginSpin 10s linear infinite;}@keyframes pluginSpin{to{transform:rotate(360deg)}}`);
  }
  if (plugins.includes("counter")) {
    parts.push(`.plugin-counter{cursor:pointer;}`);
  }
  return parts.join("\n");
}

function pluginJs(plugins) {
  const lines = [];

  if (plugins.includes("ripple")) {
    lines.push(`document.querySelectorAll('.plugin-ripple .el-button').forEach((btn)=>{btn.addEventListener('click',(e)=>{const dot=document.createElement('span');dot.className='ripple';dot.style.left=e.offsetX+'px';dot.style.top=e.offsetY+'px';btn.appendChild(dot);setTimeout(()=>dot.remove(),600);});});`);
  }

  if (plugins.includes("tilt")) {
    lines.push(`document.querySelectorAll('.plugin-tilt').forEach((node)=>{node.addEventListener('mousemove',(e)=>{const r=node.getBoundingClientRect();const rx=((e.clientY-r.top)/r.height-.5)*-8;const ry=((e.clientX-r.left)/r.width-.5)*10;node.style.transform='rotateX('+rx+'deg) rotateY('+ry+'deg)';});node.addEventListener('mouseleave',()=>{node.style.transform='rotateX(0deg) rotateY(0deg)';});});`);
  }

  if (plugins.includes("counter")) {
    lines.push(`document.querySelectorAll('.plugin-counter').forEach((node)=>{let n=0;node.addEventListener('click',()=>{n+=1;const t=node.querySelector('.el-text,.el-widget p,.el-card .title');if(t){const base=t.getAttribute('data-base')||t.textContent;t.setAttribute('data-base',base);t.textContent=base+' '+n;}});});`);
  }

  return lines.length ? lines.join("\n") : `console.log('No plugin runtime');`;
}

function buildPreviewDocument() {
  const generated = generateCode();
  const body = state.elements
    .map((el, i) => {
      const cls = `el-${i + 1} type-${el.type} ${pluginClass(el.plugin)}`.trim();
      return `<div class="${cls}" data-variant="${el.variant || "default"}">${renderElementHtml(el, false)}</div>`;
    })
    .join("\n  ");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Preview</title>
<style>${generated.css}</style>
</head>
<body>
<main class="builder-root">${body}</main>
<script>${generated.js.replaceAll("</script>", "<\\/script>")}<\/script>
</body>
</html>`;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveProject(false), 220);
}

function saveProject(showNotice = true) {
  try {
    const payload = JSON.stringify({ elements: state.elements, selectedId: state.selectedId });
    localStorage.setItem(STORAGE_KEY, payload);
    if (showNotice) flashButton("saveBtn", "Saved");
  } catch {
    if (showNotice) alert("Save failed");
  }
}

function loadProject(showNotice = true) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      if (showNotice) alert("Нет сохраненного проекта");
      return false;
    }
    const parsed = JSON.parse(raw);
    state.elements = Array.isArray(parsed.elements) ? parsed.elements.map(normalizeElement) : [];
    state.selectedId = parsed.selectedId || null;
    render();
    resetHistory();
    if (showNotice) flashButton("loadBtn", "Loaded");
    return true;
  } catch {
    if (showNotice) alert("Load failed");
    return false;
  }
}

function flashButton(id, text) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const old = btn.textContent;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = old;
  }, 1000);
}

function escapeHtml(v) {
  return String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function escapeAttr(v) {
  return String(v).replaceAll('"', "&quot;");
}

function deleteSelected() {
  const el = selected();
  if (!el) return;
  state.elements = state.elements.filter((item) => item.id !== el.id);
  state.selectedId = null;
  render();
  commitHistorySnapshot();
}

function nudgeSelected(dx, dy) {
  const el = selected();
  if (!el) return;
  el.x = Math.max(0, el.x + dx);
  el.y = Math.max(0, el.y + dy);
  render();
  commitHistorySnapshot();
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

window.addEventListener("mousemove", (e) => {
  if (!interaction) return;
  const target = state.elements.find((el) => el.id === interaction.id);
  if (!target) return;

  if (interaction.mode === "drag") {
    const nextX = Math.max(0, interaction.originX + (e.clientX - interaction.startX));
    const nextY = Math.max(0, interaction.originY + (e.clientY - interaction.startY));
    interaction.changed = interaction.changed || target.x !== nextX || target.y !== nextY;
    target.x = nextX;
    target.y = nextY;
  }

  if (interaction.mode === "resize") {
    const nextW = Math.max(32, interaction.originW + (e.clientX - interaction.startX));
    const nextH = Math.max(32, interaction.originH + (e.clientY - interaction.startY));
    interaction.changed = interaction.changed || target.w !== nextW || target.h !== nextH;
    target.w = nextW;
    target.h = nextH;
  }

  renderCanvas();
  renderInspector();
  renderCode();
  scheduleSave();
});

window.addEventListener("mouseup", () => {
  if (interaction?.changed) commitHistorySnapshot();
  interaction = null;
});

canvas.addEventListener("click", (e) => {
  if (e.target === canvas) {
    state.selectedId = null;
    render();
  }
});

document.querySelectorAll(".tool").forEach((btn) => {
  btn.addEventListener("click", () => addElement(btn.dataset.type));
});

document.getElementById("clearBtn").addEventListener("click", () => {
  state.elements = [];
  state.selectedId = null;
  render();
  commitHistorySnapshot();
});

document.getElementById("previewBtn").addEventListener("click", () => {
  previewFrame.srcdoc = buildPreviewDocument();
  previewOverlay.classList.remove("hidden");
});

document.getElementById("closePreviewBtn").addEventListener("click", () => {
  previewOverlay.classList.add("hidden");
  previewFrame.srcdoc = "";
});

previewOverlay.addEventListener("click", (e) => {
  if (e.target === previewOverlay) {
    previewOverlay.classList.add("hidden");
    previewFrame.srcdoc = "";
  }
});

document.getElementById("exportBtn").addEventListener("click", renderCode);
document.getElementById("saveBtn").addEventListener("click", () => saveProject(true));
document.getElementById("loadBtn").addEventListener("click", () => loadProject(true));

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.activeTab = tab.dataset.tab;
    tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    renderCode();
  });
});

window.addEventListener("keydown", (e) => {
  if (isTypingTarget(e.target)) return;

  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
    e.preventDefault();
    undo();
    return;
  }
  if ((mod && e.key.toLowerCase() === "y") || (mod && e.shiftKey && e.key.toLowerCase() === "z")) {
    e.preventDefault();
    redo();
    return;
  }

  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    deleteSelected();
    return;
  }

  const step = e.shiftKey ? 10 : 1;
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    nudgeSelected(-step, 0);
  }
  if (e.key === "ArrowRight") {
    e.preventDefault();
    nudgeSelected(step, 0);
  }
  if (e.key === "ArrowUp") {
    e.preventDefault();
    nudgeSelected(0, -step);
  }
  if (e.key === "ArrowDown") {
    e.preventDefault();
    nudgeSelected(0, step);
  }
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeView.textContent || "");
    flashButton("copyBtn", "Copied");
  } catch {
    alert("Clipboard access blocked");
  }
});

if (!loadProject(false)) {
  addElement("widget");
  addElement("button");
  addElement("text");
}

render();
resetHistory();
