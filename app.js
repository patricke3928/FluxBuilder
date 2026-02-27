const canvas = document.getElementById("canvas");
const inspector = document.getElementById("inspector");
const layersList = document.getElementById("layersList");
const codeView = document.getElementById("codeView");
const tabs = [...document.querySelectorAll(".tab")];
const previewOverlay = document.getElementById("previewOverlay");
const previewFrame = document.getElementById("previewFrame");
const viewButtons = [...document.querySelectorAll(".view-btn")];
const themeSelect = document.getElementById("themeSelect");
const uploadImageBtn = document.getElementById("uploadImageBtn");
const imageUploadInput = document.getElementById("imageUploadInput");
const templateButtons = [...document.querySelectorAll("[data-template]")];
const pagesList = document.getElementById("pagesList");
const addPageBtn = document.getElementById("addPageBtn");
const duplicatePageBtn = document.getElementById("duplicatePageBtn");
const deletePageBtn = document.getElementById("deletePageBtn");
const ambientCanvas = document.getElementById("ambientCanvas");

const STORAGE_KEY = "fluxbuilder.project.v3";
const MIN_SIZE = 32;
const SNAP_THRESHOLD = 6;

const state = {
  elements: [],
  pages: [],
  currentPageId: null,
  selectedId: null,
  selectedIds: [],
  activeTab: "html",
  viewport: "desktop",
  theme: "sky",
  inspectorTab: "style",
};

let interaction = null;
let saveTimer = null;
let historyTimer = null;
let isApplyingHistory = false;
let snapGuides = { x: null, y: null };

const history = { past: [], future: [] };

const viewportWidths = { desktop: "100%", tablet: "820px", mobile: "390px" };

const fontCatalog = {
  manrope: { label: "Manrope", css: "'Manrope', sans-serif" },
  grotesk: { label: "Space Grotesk", css: "'Space Grotesk', sans-serif" },
  plex: { label: "IBM Plex Mono", css: "'IBM Plex Mono', monospace" },
  playfair: { label: "Playfair Display", css: "'Playfair Display', serif" },
};

const pluginCatalog = {
  shape: ["none", "pulse", "float", "spin"],
  circle: ["none", "pulse", "float", "spin"],
  triangle: ["none", "pulse", "float", "spin"],
  star: ["none", "pulse", "float", "spin"],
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

const pluginHint = {
  none: "Без эффекта",
  neon: "Свечение при наведении",
  pulse: "Пульсация",
  float: "Плавное парение",
  ripple: "Волна при клике",
  tilt: "Наклон от курсора",
  counter: "Счетчик кликов",
  focus: "Подсветка focus",
  spin: "Вращение",
};

const defaults = {
  shape: { name: "Rectangle", w: 140, h: 90, text: "", bg: "#7fa8ff", color: "#ffffff", borderColor: "transparent", radius: 16, plugin: "none", variant: "default", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  circle: { name: "Circle", w: 120, h: 120, text: "", bg: "#8bc3ff", color: "#ffffff", borderColor: "transparent", radius: 999, plugin: "none", variant: "default", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  triangle: { name: "Triangle", w: 130, h: 110, text: "", bg: "#95a8ff", color: "#ffffff", borderColor: "transparent", radius: 0, plugin: "none", variant: "default", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  star: { name: "Star", w: 130, h: 130, text: "", bg: "#78beff", color: "#ffffff", borderColor: "transparent", radius: 0, plugin: "none", variant: "default", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  button: { name: "Button", w: 160, h: 48, text: "Click me", bg: "#1458ea", color: "#ffffff", borderColor: "transparent", radius: 14, plugin: "none", variant: "default", src: "", font: "grotesk", rotation: 0, hidden: false, locked: false },
  text: { name: "Text", w: 220, h: 40, text: "Headline text", bg: "transparent", color: "#102a67", borderColor: "transparent", radius: 0, plugin: "none", variant: "default", src: "", font: "playfair", rotation: 0, hidden: false, locked: false },
  widget: { name: "Widget", w: 230, h: 130, text: "Widget title", bg: "#ffffff", color: "#102a67", borderColor: "#d9e3ff", radius: 16, plugin: "none", variant: "stats", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  card: { name: "Card", w: 240, h: 150, text: "Card title", bg: "#ffffff", color: "#102a67", borderColor: "#d9e3ff", radius: 16, plugin: "none", variant: "feature", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  input: { name: "Input", w: 220, h: 42, text: "Enter your email", bg: "#ffffff", color: "#0e245c", borderColor: "#cfd8f3", radius: 12, plugin: "focus", variant: "default", src: "", font: "manrope", rotation: 0, hidden: false, locked: false },
  image: { name: "Image", w: 260, h: 160, text: "Preview image", bg: "#ffffff", color: "#4f5d86", borderColor: "#cfd8f3", radius: 14, plugin: "none", variant: "default", src: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80", font: "manrope", rotation: 0, hidden: false, locked: false },
};

const uid = () => Math.random().toString(36).slice(2, 10);

function normalizeElement(raw) {
  const d = defaults[raw.type] || defaults.shape;
  const item = {
    id: raw.id || uid(),
    type: raw.type || "shape",
    name: String(raw.name ?? d.name),
    x: Number(raw.x ?? 40),
    y: Number(raw.y ?? 40),
    w: Math.max(MIN_SIZE, Number(raw.w ?? d.w)),
    h: Math.max(MIN_SIZE, Number(raw.h ?? d.h)),
    text: String(raw.text ?? d.text),
    bg: String(raw.bg ?? d.bg),
    color: String(raw.color ?? d.color),
    borderColor: String(raw.borderColor ?? d.borderColor),
    radius: Math.max(0, Number(raw.radius ?? d.radius)),
    plugin: String(raw.plugin ?? d.plugin),
    variant: String(raw.variant ?? d.variant),
    src: String(raw.src ?? d.src),
    font: String(raw.font ?? d.font),
    rotation: Number(raw.rotation ?? d.rotation ?? 0),
    hidden: Boolean(raw.hidden ?? d.hidden ?? false),
    locked: Boolean(raw.locked ?? d.locked ?? false),
  };
  if (!fontCatalog[item.font]) item.font = "manrope";
  const allowed = pluginCatalog[item.type] || ["none"];
  if (!allowed.includes(item.plugin)) item.plugin = "none";
  return item;
}

function normalizePage(raw, idx = 0) {
  return {
    id: raw?.id || uid(),
    name: String(raw?.name || `Page ${idx + 1}`),
    elements: Array.isArray(raw?.elements) ? raw.elements.map(normalizeElement) : [],
  };
}

function pageById(id) {
  return state.pages.find((p) => p.id === id) || null;
}

function currentPage() {
  return pageById(state.currentPageId) || state.pages[0] || null;
}

function bindCurrentPageElements() {
  const page = currentPage();
  state.elements = page ? page.elements : [];
}

function ensurePagesState() {
  if (!Array.isArray(state.pages) || !state.pages.length) {
    state.pages = [{ id: uid(), name: "Page 1", elements: Array.isArray(state.elements) ? state.elements.map(normalizeElement) : [] }];
  }
  state.pages.forEach((p, i) => {
    if (!p.id) p.id = uid();
    if (!p.name) p.name = `Page ${i + 1}`;
    if (!Array.isArray(p.elements)) p.elements = [];
  });
  if (!pageById(state.currentPageId)) state.currentPageId = state.pages[0].id;
  bindCurrentPageElements();
}

function syncSelection() {
  state.selectedIds = [...new Set(state.selectedIds)].filter((id) => state.elements.some((e) => e.id === id));
  if (state.selectedId && !state.selectedIds.includes(state.selectedId)) state.selectedId = state.selectedIds[0] || null;
  if (!state.selectedId && state.selectedIds.length) state.selectedId = state.selectedIds[0];
}

function setSelection(ids, primary = null) {
  state.selectedIds = [...new Set(ids)];
  state.selectedId = primary ?? state.selectedIds[0] ?? null;
  syncSelection();
}

function selectOnly(id) {
  setSelection(id ? [id] : [], id || null);
}

function toggleSelection(id) {
  if (!id) return;
  if (state.selectedIds.includes(id)) setSelection(state.selectedIds.filter((v) => v !== id), state.selectedId === id ? null : state.selectedId);
  else setSelection([...state.selectedIds, id], id);
}

function selected() {
  return state.elements.find((e) => e.id === state.selectedId) || null;
}

function selectedElements() {
  return state.elements.filter((e) => state.selectedIds.includes(e.id));
}

function snapshotState() {
  return JSON.stringify({
    pages: state.pages,
    currentPageId: state.currentPageId,
    selectedId: state.selectedId,
    selectedIds: state.selectedIds,
  });
}

function commitHistorySnapshot() {
  if (isApplyingHistory) return;
  const snap = snapshotState();
  if (history.past.at(-1) === snap) return;
  history.past.push(snap);
  if (history.past.length > 150) history.past.shift();
  history.future = [];
}

function scheduleHistoryCommit() {
  clearTimeout(historyTimer);
  historyTimer = setTimeout(commitHistorySnapshot, 240);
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
    if (Array.isArray(parsed.pages) && parsed.pages.length) {
      state.pages = parsed.pages.map((p, i) => normalizePage(p, i));
      state.currentPageId = parsed.currentPageId;
    } else {
      state.pages = [{ id: uid(), name: "Page 1", elements: Array.isArray(parsed.elements) ? parsed.elements.map(normalizeElement) : [] }];
      state.currentPageId = state.pages[0].id;
    }
    ensurePagesState();
    state.selectedIds = Array.isArray(parsed.selectedIds) ? parsed.selectedIds : parsed.selectedId ? [parsed.selectedId] : [];
    state.selectedId = parsed.selectedId || state.selectedIds[0] || null;
    syncSelection();
    render();
  } finally {
    isApplyingHistory = false;
  }
}

function undo() {
  if (history.past.length <= 1) return;
  history.future.push(history.past.pop());
  applyHistorySnapshot(history.past.at(-1));
}

function redo() {
  if (!history.future.length) return;
  const next = history.future.pop();
  history.past.push(next);
  applyHistorySnapshot(next);
}

function addElementsBatch(items) {
  const created = items.map((i) => normalizeElement({ id: uid(), ...i }));
  state.elements.push(...created);
  setSelection(created.map((c) => c.id), created.at(-1)?.id);
  render();
  commitHistorySnapshot();
}

function addElement(type, overrides = {}) {
  const d = defaults[type];
  if (!d) return;
  addElementsBatch([{ type, x: 40 + state.elements.length * 14, y: 40 + state.elements.length * 14, ...d, ...overrides }]);
}

function maxCanvasY() {
  if (!state.elements.length) return 20;
  return Math.max(...state.elements.map((e) => e.y + e.h)) + 24;
}

function addTemplate(kind) {
  const width = Math.max(canvas.clientWidth || 980, 600);
  const y0 = maxCanvasY();

  if (kind === "hero") {
    addElementsBatch([
      { ...defaults.shape, type: "shape", name: "Hero BG", x: 20, y: y0, w: width - 40, h: 320, bg: "#102449", radius: 24 },
      { ...defaults.text, type: "text", name: "Hero Title", x: 60, y: y0 + 80, w: width - 120, h: 60, text: "Build your website visually", color: "#ffffff", font: "playfair" },
      { ...defaults.text, type: "text", name: "Hero Sub", x: 60, y: y0 + 150, w: width - 200, h: 40, text: "Drag, customize, export production HTML/CSS/JS", color: "#d7e3ff", font: "manrope" },
      { ...defaults.button, type: "button", name: "Hero CTA", x: 60, y: y0 + 220, w: 190, h: 52, text: "Start Building", plugin: "neon" },
    ]);
    return;
  }

  if (kind === "features") {
    const colW = Math.floor((width - 120) / 3);
    addElementsBatch([
      { ...defaults.text, type: "text", name: "Features Title", x: 40, y: y0, w: 420, h: 50, text: "Features", color: "#102a67", font: "playfair" },
      { ...defaults.card, type: "card", name: "Feature A", x: 40, y: y0 + 70, w: colW, h: 170, text: "Drag & Drop", plugin: "float" },
      { ...defaults.card, type: "card", name: "Feature B", x: 60 + colW, y: y0 + 70, w: colW, h: 170, text: "Plugin Effects", plugin: "tilt" },
      { ...defaults.card, type: "card", name: "Feature C", x: 80 + colW * 2, y: y0 + 70, w: colW, h: 170, text: "Clean Export", plugin: "pulse" },
    ]);
    return;
  }

  if (kind === "footer") {
    addElementsBatch([
      { ...defaults.shape, type: "shape", name: "Footer BG", x: 20, y: y0, w: width - 40, h: 140, bg: "#0f1f3b", radius: 18 },
      { ...defaults.text, type: "text", name: "Footer Text", x: 40, y: y0 + 52, w: 420, h: 40, text: "FluxBuilder - visual site constructor", color: "#ffffff", font: "manrope" },
      { ...defaults.button, type: "button", name: "Footer Button", x: width - 220, y: y0 + 48, w: 170, h: 46, text: "Contact", plugin: "neon" },
    ]);
  }
}

function duplicateSelected() {
  const picked = selectedElements();
  if (!picked.length) return;
  const clones = picked.map((el) => ({ ...el, id: uid(), name: `${el.name} Copy`, x: el.x + 20, y: el.y + 20, locked: false }));
  state.elements.push(...clones.map(normalizeElement));
  setSelection(clones.map((c) => c.id), clones.at(-1).id);
  render();
  commitHistorySnapshot();
}

function deleteSelected() {
  if (!state.selectedIds.length) return;
  state.elements = state.elements.filter((e) => !state.selectedIds.includes(e.id));
  setSelection([], null);
  render();
  commitHistorySnapshot();
}

function nudgeSelected(dx, dy) {
  if (!state.selectedIds.length) return;
  state.elements.forEach((el) => {
    if (!state.selectedIds.includes(el.id) || el.locked) return;
    el.x = Math.max(0, el.x + dx);
    el.y = Math.max(0, el.y + dy);
  });
  render();
  commitHistorySnapshot();
}

function selectAll() {
  const ids = state.elements.map((e) => e.id);
  setSelection(ids, ids.at(-1) || null);
  render();
}

function applyTheme() {
  document.body.dataset.theme = state.theme;
  if (themeSelect) themeSelect.value = state.theme;
}

function applyCanvasViewport() {
  const width = viewportWidths[state.viewport] || viewportWidths.desktop;
  canvas.style.width = width;
  viewButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === state.viewport));
}

function fontCss(fontId) {
  return fontCatalog[fontId]?.css || fontCatalog.manrope.css;
}

function pluginClass(plugin) {
  return plugin && plugin !== "none" ? `plugin-${plugin}` : "plugin-none";
}

function borderRule(el) {
  return el.borderColor && el.borderColor !== "transparent" ? `1px solid ${el.borderColor}` : "1px solid transparent";
}

function shapeInner(el) {
  const base = `background:${el.bg};border:${borderRule(el)};border-radius:${el.radius}px;`;
  if (el.type === "circle") return `<div class="el-shape circle" style="${base}border-radius:50%"></div>`;
  if (el.type === "triangle") return `<div class="el-shape triangle" style="${base}border-radius:0"></div>`;
  if (el.type === "star") return `<div class="el-shape star" style="${base}border-radius:0"></div>`;
  return `<div class="el-shape" style="${base}"></div>`;
}

function widgetMarkup(el) {
  if (el.variant === "pricing") return `<div class="el-widget" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">$29/mo</p></div>`;
  if (el.variant === "profile") return `<div class="el-widget" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">Online now</p></div>`;
  return `<div class="el-widget" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p>${escapeHtml(el.text)}</p><p class="small">Stats: 92%</p></div>`;
}

function cardMarkup(el) {
  if (el.variant === "testimonial") return `<div class="el-card" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">\"Great product\"</p></div>`;
  if (el.variant === "team") return `<div class="el-card" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">Design Lead</p></div>`;
  return `<div class="el-card" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border:${borderRule(el)};border-radius:${el.radius}px"><p class="title">${escapeHtml(el.text)}</p><p class="meta">Feature block</p></div>`;
}

function renderElementContent(el, forBuilder = false) {
  if (["shape", "circle", "triangle", "star"].includes(el.type)) return shapeInner(el);
  if (el.type === "button") return `<button class="el-button" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border-radius:${el.radius}px;border:${borderRule(el)}">${escapeHtml(el.text)}</button>`;
  if (el.type === "text") return `<div class="el-text" style="font-family:${fontCss(el.font)};color:${el.color};background:${el.bg};border-radius:${el.radius}px;border:${borderRule(el)}">${escapeHtml(el.text)}</div>`;
  if (el.type === "widget") return widgetMarkup(el);
  if (el.type === "card") return cardMarkup(el);
  if (el.type === "input") {
    const ro = forBuilder ? "readonly" : "";
    return `<input class="el-input" style="font-family:${fontCss(el.font)};background:${el.bg};color:${el.color};border-radius:${el.radius}px;border:${borderRule(el)}" placeholder="${escapeAttr(el.text)}" ${ro} />`;
  }
  if (el.type === "image") {
    if (el.src.trim()) return `<img class="el-image" src="${escapeAttr(el.src)}" alt="${escapeAttr(el.text)}" style="border:${borderRule(el)};border-radius:${el.radius}px"/>`;
    return `<div class="el-image-fallback" style="border:${borderRule(el)};border-radius:${el.radius}px;background:${el.bg};color:${el.color}">Image URL is empty</div>`;
  }
  return "";
}

function visibleElements(excludedIds = []) {
  return state.elements.filter((e) => !e.hidden && !excludedIds.includes(e.id));
}

function getBBox(elements) {
  if (!elements.length) return null;
  const minX = Math.min(...elements.map((e) => e.x));
  const minY = Math.min(...elements.map((e) => e.y));
  const maxX = Math.max(...elements.map((e) => e.x + e.w));
  const maxY = Math.max(...elements.map((e) => e.y + e.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function snapBox(box, excludedIds = []) {
  const others = visibleElements(excludedIds);
  const xs = [0, canvas.clientWidth / 2, canvas.clientWidth];
  const ys = [0, canvas.clientHeight / 2, canvas.clientHeight];

  others.forEach((e) => {
    xs.push(e.x, e.x + e.w / 2, e.x + e.w);
    ys.push(e.y, e.y + e.h / 2, e.y + e.h);
  });

  const bx = [box.x, box.x + box.w / 2, box.x + box.w];
  const by = [box.y, box.y + box.h / 2, box.y + box.h];

  let bestDx = 0;
  let bestDy = 0;
  let bestX = null;
  let bestY = null;
  let minX = SNAP_THRESHOLD + 1;
  let minY = SNAP_THRESHOLD + 1;

  bx.forEach((p) => {
    xs.forEach((target) => {
      const diff = target - p;
      if (Math.abs(diff) < Math.abs(minX)) {
        minX = diff;
        bestDx = diff;
        bestX = target;
      }
    });
  });

  by.forEach((p) => {
    ys.forEach((target) => {
      const diff = target - p;
      if (Math.abs(diff) < Math.abs(minY)) {
        minY = diff;
        bestDy = diff;
        bestY = target;
      }
    });
  });

  if (Math.abs(minX) <= SNAP_THRESHOLD) box.x += bestDx;
  else bestX = null;

  if (Math.abs(minY) <= SNAP_THRESHOLD) box.y += bestDy;
  else bestY = null;

  return { box, guides: { x: bestX, y: bestY } };
}

function applyBoxResize(box, dir, dx, dy) {
  let { x, y, w, h } = box;
  if (dir.includes("e")) w += dx;
  if (dir.includes("s")) h += dy;
  if (dir.includes("w")) {
    w -= dx;
    x += dx;
  }
  if (dir.includes("n")) {
    h -= dy;
    y += dy;
  }

  if (w < MIN_SIZE) {
    if (dir.includes("w")) x -= MIN_SIZE - w;
    w = MIN_SIZE;
  }
  if (h < MIN_SIZE) {
    if (dir.includes("n")) y -= MIN_SIZE - h;
    h = MIN_SIZE;
  }

  return { x: Math.max(0, x), y: Math.max(0, y), w, h };
}

function renderSnapGuides() {
  canvas.querySelectorAll(".snap-guide").forEach((n) => n.remove());
  if (snapGuides.x != null) {
    const v = document.createElement("div");
    v.className = "snap-guide v";
    v.style.left = `${snapGuides.x}px`;
    canvas.appendChild(v);
  }
  if (snapGuides.y != null) {
    const h = document.createElement("div");
    h.className = "snap-guide h";
    h.style.top = `${snapGuides.y}px`;
    canvas.appendChild(h);
  }
}

function render() {
  applyTheme();
  applyCanvasViewport();
  ensurePagesState();
  syncSelection();
  renderPages();
  renderCanvas();
  renderLayers();
  renderInspector();
  renderCode();
  scheduleSave();
}

function renderCanvas() {
  canvas.innerHTML = "";

  state.elements.forEach((el) => {
    if (el.hidden) return;
    const node = document.createElement("div");
    const selected = state.selectedIds.includes(el.id);
    node.className = `canvas-item ${selected ? "selected" : ""} ${pluginClass(el.plugin)} ${el.locked ? "locked" : ""}`;
    node.style.left = `${el.x}px`;
    node.style.top = `${el.y}px`;
    node.style.width = `${el.w}px`;
    node.style.height = `${el.h}px`;
    node.style.zIndex = `${state.elements.indexOf(el) + 1}`;
    node.style.setProperty("--angle", `${el.rotation}deg`);
    node.dataset.id = el.id;

    node.innerHTML = `<div class="el-rot">${renderElementContent(el, true)}</div>`;

    node.addEventListener("mousedown", (e) => {
      const resizeHandle = e.target.closest(".resize-handle");
      const rotateHandle = e.target.closest(".rotate-handle");

      if (e.shiftKey && !resizeHandle && !rotateHandle) {
        toggleSelection(el.id);
        render();
        return;
      }

      if (!state.selectedIds.includes(el.id)) selectOnly(el.id);
      if (el.locked) {
        render();
        return;
      }

      if (state.selectedIds.length > 1 && !resizeHandle && !rotateHandle) {
        const picks = selectedElements();
        interaction = {
          mode: "drag-group",
          ids: picks.map((p) => p.id),
          startX: e.clientX,
          startY: e.clientY,
          initial: Object.fromEntries(picks.map((p) => [p.id, { x: p.x, y: p.y, w: p.w, h: p.h }])),
          changed: false,
        };
        render();
        return;
      }

      if (resizeHandle) {
        interaction = {
          mode: "resize-single",
          id: el.id,
          dir: resizeHandle.dataset.dir,
          startX: e.clientX,
          startY: e.clientY,
          initial: { x: el.x, y: el.y, w: el.w, h: el.h },
          changed: false,
        };
        return;
      }

      if (rotateHandle) {
        const c = { cx: el.x + el.w / 2, cy: el.y + el.h / 2 };
        interaction = {
          mode: "rotate-single",
          id: el.id,
          startAngle: Math.atan2(e.clientY - c.cy, e.clientX - c.cx) * (180 / Math.PI),
          originRotation: el.rotation,
          changed: false,
        };
        return;
      }

      interaction = {
        mode: "drag-single",
        id: el.id,
        startX: e.clientX,
        startY: e.clientY,
        initial: { x: el.x, y: el.y, w: el.w, h: el.h },
        changed: false,
      };
      render();
    });

    if (state.selectedIds.length === 1 && state.selectedIds[0] === el.id && !el.locked) {
      ["n", "ne", "e", "se", "s", "sw", "w", "nw"].forEach((dir) => {
        const handle = document.createElement("span");
        handle.className = `resize-handle ${dir}`;
        handle.dataset.dir = dir;
        node.appendChild(handle);
      });
      const rotate = document.createElement("span");
      rotate.className = "rotate-handle";
      node.appendChild(rotate);
    }

    bindRuntimePlugins(node, el);
    canvas.appendChild(node);
  });

  if (state.selectedIds.length > 1) renderGroupOverlay();
  renderSnapGuides();
}

function renderGroupOverlay() {
  const picks = selectedElements().filter((e) => !e.hidden);
  const box = getBBox(picks);
  if (!box) return;

  const overlay = document.createElement("div");
  overlay.className = "group-box";
  overlay.style.left = `${box.x}px`;
  overlay.style.top = `${box.y}px`;
  overlay.style.width = `${box.w}px`;
  overlay.style.height = `${box.h}px`;

  overlay.addEventListener("mousedown", (e) => {
    const handle = e.target.closest(".resize-handle");
    if (handle) {
      interaction = {
        mode: "resize-group",
        ids: picks.map((p) => p.id),
        dir: handle.dataset.dir,
        startX: e.clientX,
        startY: e.clientY,
        box,
        initial: Object.fromEntries(picks.map((p) => [p.id, { x: p.x, y: p.y, w: p.w, h: p.h }])),
        changed: false,
      };
      return;
    }

    interaction = {
      mode: "drag-group",
      ids: picks.map((p) => p.id),
      startX: e.clientX,
      startY: e.clientY,
      initial: Object.fromEntries(picks.map((p) => [p.id, { x: p.x, y: p.y, w: p.w, h: p.h }])),
      changed: false,
    };
  });

  ["n", "ne", "e", "se", "s", "sw", "w", "nw"].forEach((dir) => {
    const handle = document.createElement("span");
    handle.className = `resize-handle ${dir}`;
    handle.dataset.dir = dir;
    overlay.appendChild(handle);
  });

  canvas.appendChild(overlay);
}

function renderPages() {
  if (!pagesList) return;
  if (!state.pages.length) {
    pagesList.innerHTML = `<p class="hint">Нет страниц</p>`;
    return;
  }

  pagesList.innerHTML = state.pages
    .map((page) => {
      const count = page.elements.length;
      return `<div class="page-row ${page.id === state.currentPageId ? "active" : ""}" data-page-id="${page.id}">
        <input class="page-name" data-page-name="${page.id}" value="${escapeAttr(page.name)}" />
        <span class="page-meta">${count}</span>
      </div>`;
    })
    .join("");

  pagesList.querySelectorAll("[data-page-id]").forEach((row) => {
    row.addEventListener("click", (e) => {
      if (e.target.matches("[data-page-name]")) return;
      setCurrentPage(row.dataset.pageId);
    });
  });

  pagesList.querySelectorAll("[data-page-name]").forEach((input) => {
    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("input", () => {
      const page = pageById(input.dataset.pageName);
      if (!page) return;
      page.name = input.value || "Untitled";
      scheduleHistoryCommit();
      scheduleSave();
    });
  });

  if (deletePageBtn) deletePageBtn.disabled = state.pages.length <= 1;
}

function setCurrentPage(id) {
  if (!pageById(id)) return;
  state.currentPageId = id;
  setSelection([], null);
  bindCurrentPageElements();
  render();
}

function addPage() {
  const page = normalizePage({ id: uid(), name: `Page ${state.pages.length + 1}`, elements: [] }, state.pages.length);
  state.pages.push(page);
  setCurrentPage(page.id);
  commitHistorySnapshot();
}

function duplicateCurrentPage() {
  const page = currentPage();
  if (!page) return;
  const clone = {
    id: uid(),
    name: `${page.name} Copy`,
    elements: page.elements.map((el) => normalizeElement({ ...el, id: uid(), name: `${el.name}` })),
  };
  state.pages.push(clone);
  setCurrentPage(clone.id);
  commitHistorySnapshot();
}

function deleteCurrentPage() {
  if (state.pages.length <= 1) return;
  const idx = state.pages.findIndex((p) => p.id === state.currentPageId);
  if (idx < 0) return;
  state.pages.splice(idx, 1);
  const next = state.pages[Math.max(0, idx - 1)];
  state.currentPageId = next.id;
  bindCurrentPageElements();
  setSelection([], null);
  render();
  commitHistorySnapshot();
}

function renderLayers() {
  if (!layersList) return;
  if (!state.elements.length) {
    layersList.innerHTML = `<p class="hint">Пока нет слоев</p>`;
    return;
  }

  layersList.innerHTML = [...state.elements]
    .map((el, idx) => ({ el, idx }))
    .reverse()
    .map(({ el, idx }) => `<div class="layer-row ${state.selectedIds.includes(el.id) ? "active" : ""}" data-id="${el.id}">
      <input class="layer-name" data-layer-name="${el.id}" value="${escapeAttr(el.name)}" />
      <div class="layer-actions">
        <button class="icon-btn" data-select="${el.id}" title="Select">◉</button>
        <button class="icon-btn" data-toggle-hide="${el.id}" title="Hide/Show">${el.hidden ? "🙈" : "👁"}</button>
        <button class="icon-btn" data-toggle-lock="${el.id}" title="Lock/Unlock">${el.locked ? "🔒" : "🔓"}</button>
        <button class="icon-btn" data-up="${el.id}" title="Up" ${idx === state.elements.length - 1 ? "disabled" : ""}>↑</button>
        <button class="icon-btn" data-down="${el.id}" title="Down" ${idx === 0 ? "disabled" : ""}>↓</button>
      </div>
    </div>`)
    .join("");

  layersList.querySelectorAll("[data-select]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (e.shiftKey) toggleSelection(btn.dataset.select);
      else selectOnly(btn.dataset.select);
      render();
    });
  });

  layersList.querySelectorAll("[data-toggle-hide]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.elements.find((e) => e.id === btn.dataset.toggleHide);
      if (!target) return;
      target.hidden = !target.hidden;
      if (target.hidden) setSelection(state.selectedIds.filter((id) => id !== target.id), state.selectedId);
      render();
      commitHistorySnapshot();
    });
  });

  layersList.querySelectorAll("[data-toggle-lock]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.elements.find((e) => e.id === btn.dataset.toggleLock);
      if (!target) return;
      target.locked = !target.locked;
      render();
      commitHistorySnapshot();
    });
  });

  layersList.querySelectorAll("[data-up]").forEach((btn) => btn.addEventListener("click", () => moveLayer(btn.dataset.up, +1)));
  layersList.querySelectorAll("[data-down]").forEach((btn) => btn.addEventListener("click", () => moveLayer(btn.dataset.down, -1)));

  layersList.querySelectorAll("[data-layer-name]").forEach((input) => {
    input.addEventListener("input", () => {
      const target = state.elements.find((e) => e.id === input.dataset.layerName);
      if (!target) return;
      target.name = input.value;
      renderLayers();
      scheduleHistoryCommit();
    });
  });
}

function moveLayer(id, dir) {
  const i = state.elements.findIndex((e) => e.id === id);
  if (i < 0) return;
  const t = i + dir;
  if (t < 0 || t >= state.elements.length) return;
  [state.elements[i], state.elements[t]] = [state.elements[t], state.elements[i]];
  render();
  commitHistorySnapshot();
}

function pluginPreviewElement(el) {
  const sample = normalizeElement({
    ...el,
    x: 0,
    y: 0,
    rotation: 0,
    w: 92,
    h: 34,
    hidden: false,
    locked: false,
    plugin: "none",
  });

  if (sample.type === "circle") {
    sample.w = 34;
    sample.h = 34;
  }
  if (sample.type === "star") {
    sample.w = 40;
    sample.h = 40;
  }
  if (sample.type === "text") {
    sample.text = sample.text || "Sample text";
  }
  if (sample.type === "image") {
    sample.w = 92;
    sample.h = 34;
  }

  return `<div class="plugin-demo-el">${renderElementContent(sample, true)}</div>`;
}

function pluginPreviewCard(plugin, el) {
  return `<div class="plugin-item"><div class="plugin-top"><p class="plugin-name">${pluginLabel[plugin]}</p><button class="icon-btn" data-apply-plugin="${plugin}">Use</button></div><div class="plugin-demo ${pluginClass(plugin)}">${pluginPreviewElement(el)}</div><p class="plugin-hint">${pluginHint[plugin] || "Эффект"}</p></div>`;
}

function renderInspector() {
  const picks = selectedElements();
  if (!picks.length) {
    inspector.className = "inspector empty";
    inspector.textContent = "Выберите элемент на холсте";
    return;
  }

  if (picks.length > 1) {
    const box = getBBox(picks);
    inspector.className = "inspector";
    inspector.innerHTML = `
      <div class="inspector-tabs"><button class="inspector-tab active">Group</button></div>
      ${field("Selected", "count", `${picks.length} elements`)}
      ${field("Group X", "gx", Math.round(box.x), "number")}
      ${field("Group Y", "gy", Math.round(box.y), "number")}
      ${field("Group Width", "gw", Math.round(box.w), "number")}
      ${field("Group Height", "gh", Math.round(box.h), "number")}
      <button id="duplicateBtn" class="btn btn-soft small">Duplicate Group</button>
      <button id="deleteBtn" class="btn btn-soft small">Delete Group</button>
    `;

    inspector.querySelectorAll("input[data-key^='g']").forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.key;
        const value = Number(input.value || 0);
        const current = getBBox(selectedElements());
        if (!current) return;

        if (key === "gx" || key === "gy") {
          const dx = key === "gx" ? value - current.x : 0;
          const dy = key === "gy" ? value - current.y : 0;
          selectedElements().forEach((el) => {
            if (el.locked) return;
            el.x += dx;
            el.y += dy;
          });
        }

        if (key === "gw" || key === "gh") {
          const nextBox = { ...current, w: key === "gw" ? Math.max(MIN_SIZE, value) : current.w, h: key === "gh" ? Math.max(MIN_SIZE, value) : current.h };
          const sx = current.w ? nextBox.w / current.w : 1;
          const sy = current.h ? nextBox.h / current.h : 1;
          selectedElements().forEach((el) => {
            if (el.locked) return;
            el.x = nextBox.x + (el.x - current.x) * sx;
            el.y = nextBox.y + (el.y - current.y) * sy;
            el.w = Math.max(MIN_SIZE, el.w * sx);
            el.h = Math.max(MIN_SIZE, el.h * sy);
          });
        }

        render();
        scheduleHistoryCommit();
      });
    });

    document.getElementById("duplicateBtn")?.addEventListener("click", duplicateSelected);
    document.getElementById("deleteBtn")?.addEventListener("click", deleteSelected);
    return;
  }

  const el = picks[0];
  const fontOptions = Object.entries(fontCatalog)
    .map(([id, item]) => `<option value="${id}" ${el.font === id ? "selected" : ""}>${item.label}</option>`)
    .join("");
  const pluginItems = (pluginCatalog[el.type] || ["none"]).map((p) => pluginPreviewCard(p, el)).join("");
  const tabsMarkup = `<div class="inspector-tabs"><button class="inspector-tab ${state.inspectorTab === "style" ? "active" : ""}" data-inspector-tab="style">Style</button><button class="inspector-tab ${state.inspectorTab === "plugins" ? "active" : ""}" data-inspector-tab="plugins">Plugins</button></div>`;

  if (state.inspectorTab === "plugins") {
    inspector.className = "inspector";
    inspector.innerHTML = `${tabsMarkup}<div class="plugin-grid">${pluginItems}</div>`;
    inspector.querySelectorAll("[data-inspector-tab]").forEach((btn) => btn.addEventListener("click", () => {
      state.inspectorTab = btn.dataset.inspectorTab;
      renderInspector();
    }));
    inspector.querySelectorAll("[data-apply-plugin]").forEach((btn) => btn.addEventListener("click", () => {
      const p = btn.dataset.applyPlugin;
      if (!(pluginCatalog[el.type] || []).includes(p)) return;
      el.plugin = p;
      render();
      commitHistorySnapshot();
    }));
    return;
  }

  inspector.className = "inspector";
  inspector.innerHTML = `${tabsMarkup}
    ${field("Layer Name", "name", el.name)}
    ${field(labelByType(el.type), "text", el.text)}
    ${el.type === "image" ? field("Image URL", "src", el.src) : ""}
    ${el.type === "image" ? `<button id="replaceImageBtn" class="btn btn-soft small">Replace Local Image</button>` : ""}
    ${field("X", "x", Math.round(el.x), "number")}
    ${field("Y", "y", Math.round(el.y), "number")}
    ${field("Width", "w", Math.round(el.w), "number")}
    ${field("Height", "h", Math.round(el.h), "number")}
    ${field("Rotation", "rotation", Math.round(el.rotation), "number")}
    ${field("Border Radius", "radius", el.radius, "number")}
    ${fieldColor("Background", "bg", el.bg)}
    ${fieldColor("Text Color", "color", el.color)}
    ${fieldColor("Border Color", "borderColor", el.borderColor)}
    <div class="field"><label>Font</label><select data-key="font">${fontOptions}</select></div>
    ${renderVariantField(el)}
    <button id="duplicateBtn" class="btn btn-soft small">Duplicate</button>
    <button id="deleteBtn" class="btn btn-soft small">Delete</button>
  `;

  inspector.querySelectorAll("[data-inspector-tab]").forEach((btn) => btn.addEventListener("click", () => {
    state.inspectorTab = btn.dataset.inspectorTab;
    renderInspector();
  }));

  inspector.querySelectorAll("input, select").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.key;
      if (!key) return;
      if (["x", "y", "w", "h", "radius", "rotation"].includes(key)) {
        const value = Number(input.value || 0);
        if (key === "w" || key === "h") el[key] = Math.max(MIN_SIZE, value);
        else if (key === "radius") el[key] = Math.max(0, value);
        else el[key] = value;
      } else {
        el[key] = input.value;
      }
      if (key === "font" && !fontCatalog[el.font]) el.font = "manrope";
      render();
      scheduleHistoryCommit();
    });
  });

  document.getElementById("duplicateBtn")?.addEventListener("click", duplicateSelected);
  document.getElementById("deleteBtn")?.addEventListener("click", deleteSelected);
  document.getElementById("replaceImageBtn")?.addEventListener("click", () => {
    imageUploadInput.dataset.mode = "replace";
    imageUploadInput.click();
  });
}

function labelByType(type) {
  if (type === "input") return "Placeholder";
  if (type === "image") return "Alt Text";
  return "Text";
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

function field(label, key, value, type = "text") {
  const safe = String(value ?? "").replace(/"/g, "&quot;");
  return `<div class="field"><label>${label}</label><input type="${type}" data-key="${key}" value="${safe}" ${key === "count" ? "readonly" : ""}/></div>`;
}

function fieldColor(label, key, value) {
  const text = String(value || "");
  return `<div class="field color"><label>${label}</label><input type="color" data-key="${key}" value="${toPickerColor(text)}"/><input type="text" data-key="${key}" value="${escapeAttr(text)}"/></div>`;
}

function toPickerColor(value) {
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
    if (value.length === 4) return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
    return value;
  }
  return "#000000";
}

function bindRuntimePlugins(node, el) {
  if (el.plugin === "ripple") {
    const btn = node.querySelector(".el-button");
    if (btn) btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.left = `${e.offsetX}px`;
      dot.style.top = `${e.offsetY}px`;
      btn.appendChild(dot);
      setTimeout(() => dot.remove(), 600);
    });
  }

  if (el.plugin === "tilt") {
    node.addEventListener("mousemove", (e) => {
      if (interaction?.mode?.includes("resize")) return;
      const r = node.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
      node.style.setProperty("--rx", `${rx}deg`);
      node.style.setProperty("--ry", `${ry}deg`);
    });
    node.addEventListener("mouseleave", () => {
      node.style.setProperty("--rx", "0deg");
      node.style.setProperty("--ry", "0deg");
    });
  }

  if (el.plugin === "counter") {
    let c = 0;
    node.addEventListener("click", (e) => {
      if (e.target.closest("input")) return;
      c += 1;
      const t = node.querySelector(".el-text,.el-widget p,.el-card .title");
      if (t) t.textContent = `${el.text} ${c}`;
    });
  }
}

function generateCode() {
  const usedPlugins = new Set();
  const fontImport = "@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&family=Space+Grotesk:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500;700&family=Playfair+Display:wght@500;700&display=swap');";

  const htmlItems = state.elements
    .map((el, i) => {
      usedPlugins.add(el.plugin);
      return `<div class="el-${i + 1} type-${el.type} ${pluginClass(el.plugin)}" data-variant="${el.variant || "default"}"><div class="el-rot">${renderElementContent(el, false)}</div></div>`;
    })
    .join("\n  ");

  const cssItems = state.elements
    .map((el, i) => {
      const border = el.borderColor && el.borderColor !== "transparent" ? `border:1px solid ${el.borderColor};` : "border:1px solid transparent;";
      const display = el.hidden ? "display:none;" : "";
      return `.el-${i + 1}{position:absolute;left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;border-radius:${el.radius}px;${border}${display}font-family:${fontCss(el.font)};--angle:${el.rotation}deg;}`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Generated Landing</title><link rel="stylesheet" href="./style.css"/></head><body><main class="builder-root">
  ${htmlItems}
</main><script src="./script.js"></script></body></html>`;

  const css = `${fontImport}
body{margin:0;background:#f7f9ff;font-family:${fontCatalog.manrope.css};}
.builder-root{position:relative;min-height:100vh;overflow:hidden;}
.el-rot{width:100%;height:100%;transform:rotate(var(--angle,0deg));transform-origin:center;}
.el-shape{width:100%;height:100%;}
.el-shape.triangle{clip-path:polygon(50% 0%,0% 100%,100% 100%);}
.el-shape.star{clip-path:polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);}
.el-button{width:100%;height:100%;border-radius:inherit;font-weight:700;position:relative;overflow:hidden;}
.el-text{width:100%;height:100%;display:flex;align-items:center;font-size:18px;font-weight:700;}
.el-widget,.el-card{width:100%;height:100%;padding:12px;display:flex;flex-direction:column;justify-content:space-between;}
.el-card .meta,.el-widget .small{font-size:12px;opacity:.7;}
.el-input{width:100%;height:100%;padding:0 10px;font-size:14px;}
.el-image{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit;}
.el-image-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font:12px Arial,sans-serif;text-align:center;padding:10px;border-radius:inherit;}
${cssItems}
${pluginCss([...usedPlugins])}`;

  return { html, css, js: pluginJs([...usedPlugins]) };
}

function pluginCss(plugins) {
  const parts = [`.plugin-tilt .el-rot{transform:rotate(var(--angle,0deg)) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .12s ease;}`];
  if (plugins.includes("neon")) parts.push(`.plugin-neon{transition:box-shadow .25s ease,transform .2s ease;}.plugin-neon:hover{box-shadow:0 0 20px rgba(36,160,255,.62);transform:translateY(-1px);}`);
  if (plugins.includes("pulse")) parts.push(`.plugin-pulse{animation:pluginPulse 1.5s ease-in-out infinite;}@keyframes pluginPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}`);
  if (plugins.includes("float")) parts.push(`.plugin-float{animation:pluginFloat 3s ease-in-out infinite;}@keyframes pluginFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}`);
  if (plugins.includes("ripple")) parts.push(`.ripple{position:absolute;width:14px;height:14px;border-radius:50%;background:rgba(255,255,255,.45);transform:translate(-50%,-50%) scale(0);animation:rippleAnim .55s linear;pointer-events:none;}@keyframes rippleAnim{to{transform:translate(-50%,-50%) scale(16);opacity:0;}}`);
  if (plugins.includes("focus")) parts.push(`.plugin-focus .el-input:focus{outline:0;box-shadow:0 0 0 3px rgba(34,192,255,.3);}`);
  if (plugins.includes("spin")) parts.push(`.plugin-spin{animation:pluginSpin 10s linear infinite;}@keyframes pluginSpin{to{transform:rotate(360deg)}}`);
  if (plugins.includes("counter")) parts.push(`.plugin-counter{cursor:pointer;}`);
  return parts.join("\n");
}

function pluginJs(plugins) {
  const lines = [];
  if (plugins.includes("ripple")) lines.push(`document.querySelectorAll('.plugin-ripple .el-button').forEach((btn)=>{btn.addEventListener('click',(e)=>{const dot=document.createElement('span');dot.className='ripple';dot.style.left=e.offsetX+'px';dot.style.top=e.offsetY+'px';btn.appendChild(dot);setTimeout(()=>dot.remove(),600);});});`);
  if (plugins.includes("tilt")) lines.push(`document.querySelectorAll('.plugin-tilt').forEach((node)=>{node.addEventListener('mousemove',(e)=>{const r=node.getBoundingClientRect();const rx=((e.clientY-r.top)/r.height-.5)*-8;const ry=((e.clientX-r.left)/r.width-.5)*10;node.style.setProperty('--rx',rx+'deg');node.style.setProperty('--ry',ry+'deg');});node.addEventListener('mouseleave',()=>{node.style.setProperty('--rx','0deg');node.style.setProperty('--ry','0deg');});});`);
  if (plugins.includes("counter")) lines.push(`document.querySelectorAll('.plugin-counter').forEach((node)=>{let n=0;node.addEventListener('click',()=>{n+=1;const t=node.querySelector('.el-text,.el-widget p,.el-card .title');if(t){const b=t.getAttribute('data-base')||t.textContent;t.setAttribute('data-base',b);t.textContent=b+' '+n;}});});`);
  return lines.length ? lines.join("\n") : `console.log('No plugin runtime');`;
}

function buildPreviewDocument() {
  const generated = generateCode();
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Preview</title><style>${generated.css}</style></head><body><main class="builder-root">${state.elements
    .map((el, i) => `<div class="el-${i + 1} type-${el.type} ${pluginClass(el.plugin)}" data-variant="${el.variant || "default"}"><div class="el-rot">${renderElementContent(el, false)}</div></div>`)
    .join("\n")}</main><script>${generated.js.replaceAll("</script>", "<\\/script>")}<\/script></body></html>`;
}

function renderCode() {
  const generated = generateCode();
  codeView.textContent = generated[state.activeTab];
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveProject(false), 240);
}

function saveProject(showNotice = true) {
  try {
    ensurePagesState();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        pages: state.pages,
        currentPageId: state.currentPageId,
        selectedId: state.selectedId,
        selectedIds: state.selectedIds,
        viewport: state.viewport,
        theme: state.theme,
        inspectorTab: state.inspectorTab,
      })
    );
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
    if (Array.isArray(parsed.pages) && parsed.pages.length) {
      state.pages = parsed.pages.map((p, i) => normalizePage(p, i));
      state.currentPageId = parsed.currentPageId;
    } else {
      const fallbackElements = Array.isArray(parsed.elements) ? parsed.elements.map(normalizeElement) : [];
      state.pages = [{ id: uid(), name: "Page 1", elements: fallbackElements }];
      state.currentPageId = state.pages[0].id;
    }
    ensurePagesState();
    state.selectedIds = Array.isArray(parsed.selectedIds) ? parsed.selectedIds : parsed.selectedId ? [parsed.selectedId] : [];
    state.selectedId = parsed.selectedId || state.selectedIds[0] || null;
    state.viewport = parsed.viewport && viewportWidths[parsed.viewport] ? parsed.viewport : "desktop";
    state.theme = parsed.theme || "sky";
    state.inspectorTab = parsed.inspectorTab || "style";
    syncSelection();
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
  setTimeout(() => (btn.textContent = old), 900);
}

function escapeHtml(v) {
  return String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function escapeAttr(v) {
  return String(v).replaceAll('"', "&quot;");
}

function isTypingTarget(target) {
  if (!target) return false;
  const t = target.tagName;
  return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || target.isContentEditable;
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

async function handleImageFiles(files, mode = "add") {
  const file = [...files].find((f) => f.type.startsWith("image/"));
  if (!file) return;
  const src = await readImageFile(file);

  if (mode === "replace") {
    const el = selected();
    if (el && el.type === "image") {
      el.src = src;
      el.text = file.name;
      render();
      commitHistorySnapshot();
      return;
    }
  }

  addElement("image", { src, text: file.name, name: file.name.replace(/\.[^/.]+$/, "") });
}

let ambientCtx = null;
let ambientNodes = [];

function colorWithAlpha(hex, alpha) {
  const m = String(hex).trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return `rgba(18,88,243,${alpha})`;
  const c = m[1];
  const r = Number.parseInt(c.slice(0, 2), 16);
  const g = Number.parseInt(c.slice(2, 4), 16);
  const b = Number.parseInt(c.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function ambientPalette() {
  const styles = getComputedStyle(document.body);
  const accent = styles.getPropertyValue("--accent").trim() || "#1258f3";
  const accent2 = styles.getPropertyValue("--accent-2").trim() || "#22c0ff";
  return {
    glowA: colorWithAlpha(accent, 0.14),
    glowB: colorWithAlpha(accent2, 0.12),
    dotA: colorWithAlpha(accent, 0.42),
    dotB: colorWithAlpha(accent2, 0.38),
    line: colorWithAlpha(accent2, 0.16),
  };
}

function ambientResize() {
  if (!ambientCanvas || !ambientCtx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  ambientCanvas.width = Math.floor(w * dpr);
  ambientCanvas.height = Math.floor(h * dpr);
  ambientCanvas.style.width = `${w}px`;
  ambientCanvas.style.height = `${h}px`;
  ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const targetCount = Math.max(16, Math.floor((w * h) / 42000));
  ambientNodes = Array.from({ length: targetCount }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (Math.random() - 0.5) * 0.45,
    r: 1 + Math.random() * 2.2,
  }));
}

function drawAmbientFrame() {
  if (!ambientCanvas || !ambientCtx) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pal = ambientPalette();

  ambientCtx.clearRect(0, 0, w, h);
  ambientCtx.globalCompositeOperation = "source-over";

  ambientNodes.forEach((n) => {
    n.x += n.vx;
    n.y += n.vy;
    if (n.x < -20) n.x = w + 20;
    if (n.x > w + 20) n.x = -20;
    if (n.y < -20) n.y = h + 20;
    if (n.y > h + 20) n.y = -20;
  });

  for (let i = 0; i < ambientNodes.length; i += 1) {
    for (let j = i + 1; j < ambientNodes.length; j += 1) {
      const a = ambientNodes[i];
      const b = ambientNodes[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 130) continue;
      ambientCtx.strokeStyle = pal.line;
      ambientCtx.lineWidth = (1 - d / 130) * 1.2;
      ambientCtx.beginPath();
      ambientCtx.moveTo(a.x, a.y);
      ambientCtx.lineTo(b.x, b.y);
      ambientCtx.stroke();
    }
  }

  ambientNodes.forEach((n, idx) => {
    const g = ambientCtx.createRadialGradient(n.x, n.y, 0, n.x, n.y, 18 + n.r * 2);
    g.addColorStop(0, idx % 2 ? pal.glowA : pal.glowB);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ambientCtx.fillStyle = g;
    ambientCtx.beginPath();
    ambientCtx.arc(n.x, n.y, 18 + n.r * 2, 0, Math.PI * 2);
    ambientCtx.fill();

    ambientCtx.fillStyle = idx % 2 ? pal.dotA : pal.dotB;
    ambientCtx.beginPath();
    ambientCtx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ambientCtx.fill();
  });

  requestAnimationFrame(drawAmbientFrame);
}

function initAmbientBackground() {
  if (!ambientCanvas) return;
  ambientCtx = ambientCanvas.getContext("2d");
  if (!ambientCtx) return;
  ambientResize();
  drawAmbientFrame();
  window.addEventListener("resize", ambientResize);
}

window.addEventListener("mousemove", (e) => {
  if (!interaction) return;

  if (interaction.mode === "drag-single") {
    const el = state.elements.find((x) => x.id === interaction.id);
    if (!el || el.locked) return;
    const box = {
      x: interaction.initial.x + (e.clientX - interaction.startX),
      y: interaction.initial.y + (e.clientY - interaction.startY),
      w: el.w,
      h: el.h,
    };
    const snapped = snapBox(box, [el.id]);
    el.x = Math.max(0, snapped.box.x);
    el.y = Math.max(0, snapped.box.y);
    snapGuides = snapped.guides;
    interaction.changed = true;
  }

  if (interaction.mode === "drag-group") {
    const picks = state.elements.filter((x) => interaction.ids.includes(x.id) && !x.locked);
    if (!picks.length) return;
    const initialElements = interaction.ids.map((id) => ({ id, ...interaction.initial[id] })).filter((v) => v.x != null);
    const b = getBBox(initialElements);
    const candidate = { x: b.x + (e.clientX - interaction.startX), y: b.y + (e.clientY - interaction.startY), w: b.w, h: b.h };
    const snapped = snapBox(candidate, interaction.ids);
    const dx = snapped.box.x - b.x;
    const dy = snapped.box.y - b.y;

    interaction.ids.forEach((id) => {
      const el = state.elements.find((x) => x.id === id);
      if (!el || el.locked) return;
      const init = interaction.initial[id];
      el.x = Math.max(0, init.x + dx);
      el.y = Math.max(0, init.y + dy);
    });
    snapGuides = snapped.guides;
    interaction.changed = true;
  }

  if (interaction.mode === "resize-single") {
    const el = state.elements.find((x) => x.id === interaction.id);
    if (!el || el.locked) return;
    const next = applyBoxResize({ ...interaction.initial }, interaction.dir, e.clientX - interaction.startX, e.clientY - interaction.startY);
    el.x = next.x;
    el.y = next.y;
    el.w = next.w;
    el.h = next.h;
    interaction.changed = true;
    snapGuides = { x: null, y: null };
  }

  if (interaction.mode === "resize-group") {
    const initElements = interaction.ids.map((id) => ({ id, ...interaction.initial[id] })).filter((v) => v.x != null);
    const from = interaction.box;
    const to = applyBoxResize({ ...from }, interaction.dir, e.clientX - interaction.startX, e.clientY - interaction.startY);
    const sx = from.w ? to.w / from.w : 1;
    const sy = from.h ? to.h / from.h : 1;

    initElements.forEach((i) => {
      const el = state.elements.find((x) => x.id === i.id);
      if (!el || el.locked) return;
      el.x = to.x + (i.x - from.x) * sx;
      el.y = to.y + (i.y - from.y) * sy;
      el.w = Math.max(MIN_SIZE, i.w * sx);
      el.h = Math.max(MIN_SIZE, i.h * sy);
    });
    interaction.changed = true;
    snapGuides = { x: null, y: null };
  }

  if (interaction.mode === "rotate-single") {
    const el = state.elements.find((x) => x.id === interaction.id);
    if (!el || el.locked) return;
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    el.rotation = interaction.originRotation + (angle - interaction.startAngle);
    interaction.changed = true;
    snapGuides = { x: null, y: null };
  }

  renderCanvas();
  renderInspector();
  renderCode();
  scheduleSave();
});

window.addEventListener("mouseup", () => {
  if (interaction?.changed) commitHistorySnapshot();
  interaction = null;
  snapGuides = { x: null, y: null };
  renderCanvas();
});

canvas.addEventListener("click", (e) => {
  if (e.target === canvas) {
    selectOnly(null);
    render();
  }
});

canvas.addEventListener("dragover", (e) => {
  e.preventDefault();
  canvas.classList.add("drop-active");
});

canvas.addEventListener("dragleave", () => canvas.classList.remove("drop-active"));

canvas.addEventListener("drop", async (e) => {
  e.preventDefault();
  canvas.classList.remove("drop-active");
  await handleImageFiles(e.dataTransfer?.files || []);
});

document.querySelectorAll(".tool[data-type]").forEach((btn) => btn.addEventListener("click", () => addElement(btn.dataset.type)));
templateButtons.forEach((btn) => btn.addEventListener("click", () => addTemplate(btn.dataset.template)));
addPageBtn?.addEventListener("click", addPage);
duplicatePageBtn?.addEventListener("click", duplicateCurrentPage);
deletePageBtn?.addEventListener("click", deleteCurrentPage);

uploadImageBtn?.addEventListener("click", () => {
  imageUploadInput.dataset.mode = "add";
  imageUploadInput.click();
});

imageUploadInput?.addEventListener("change", async () => {
  const mode = imageUploadInput.dataset.mode || "add";
  await handleImageFiles(imageUploadInput.files || [], mode);
  imageUploadInput.value = "";
});

document.getElementById("clearBtn").addEventListener("click", () => {
  state.elements = [];
  selectOnly(null);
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

viewButtons.forEach((btn) => btn.addEventListener("click", () => {
  state.viewport = btn.dataset.view;
  render();
}));

themeSelect?.addEventListener("change", () => {
  state.theme = themeSelect.value;
  render();
});

window.addEventListener("keydown", (e) => {
  if (isTypingTarget(e.target)) return;
  const mod = e.metaKey || e.ctrlKey;

  if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) return e.preventDefault(), undo();
  if ((mod && e.key.toLowerCase() === "y") || (mod && e.shiftKey && e.key.toLowerCase() === "z")) return e.preventDefault(), redo();
  if (mod && e.key.toLowerCase() === "d") return e.preventDefault(), duplicateSelected();
  if (mod && e.key.toLowerCase() === "a") return e.preventDefault(), selectAll();

  if (e.key === "Delete" || e.key === "Backspace") return e.preventDefault(), deleteSelected();

  const step = e.shiftKey ? 10 : 1;
  if (e.key === "ArrowLeft") return e.preventDefault(), nudgeSelected(-step, 0);
  if (e.key === "ArrowRight") return e.preventDefault(), nudgeSelected(step, 0);
  if (e.key === "ArrowUp") return e.preventDefault(), nudgeSelected(0, -step);
  if (e.key === "ArrowDown") return e.preventDefault(), nudgeSelected(0, step);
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

initAmbientBackground();
render();
resetHistory();
