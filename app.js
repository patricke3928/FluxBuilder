const canvas = document.getElementById("canvas");
const inspector = document.getElementById("inspector");
const codeView = document.getElementById("codeView");
const tabs = [...document.querySelectorAll(".tab")];

const state = {
  elements: [],
  selectedId: null,
  activeTab: "html",
};

let drag = null;

const defaults = {
  shape: { w: 140, h: 90, text: "", bg: "#7fa8ff", color: "#ffffff", radius: 16, plugin: "none" },
  button: { w: 160, h: 48, text: "Click me", bg: "#1458ea", color: "#ffffff", radius: 14, plugin: "none" },
  text: { w: 220, h: 40, text: "Headline text", bg: "transparent", color: "#102a67", radius: 0, plugin: "none" },
  widget: { w: 230, h: 130, text: "Widget title", bg: "#ffffff", color: "#102a67", radius: 16, plugin: "none" },
};

const uid = () => Math.random().toString(36).slice(2, 9);

function addElement(type) {
  const d = defaults[type];
  state.elements.push({
    id: uid(),
    type,
    x: 40 + state.elements.length * 12,
    y: 40 + state.elements.length * 12,
    ...d,
  });
  state.selectedId = state.elements.at(-1).id;
  render();
}

function selected() {
  return state.elements.find((e) => e.id === state.selectedId) || null;
}

function render() {
  renderCanvas();
  renderInspector();
  renderCode();
}

function renderCanvas() {
  canvas.innerHTML = "";
  state.elements.forEach((el) => {
    const node = document.createElement("div");
    node.className = `canvas-item ${state.selectedId === el.id ? "selected" : ""}`;
    node.style.left = `${el.x}px`;
    node.style.top = `${el.y}px`;
    node.style.width = `${el.w}px`;
    node.style.height = `${el.h}px`;
    node.style.borderRadius = `${el.radius}px`;
    node.dataset.id = el.id;

    if (el.type === "shape") {
      node.innerHTML = `<div class="el-shape" style="background:${el.bg};border-radius:${el.radius}px"></div>`;
    }
    if (el.type === "button") {
      const cls = el.plugin === "neon" ? "btn-plugin-neon" : "";
      node.innerHTML = `<button class="el-button ${cls}" style="background:${el.bg};color:${el.color};border-radius:${el.radius}px">${escapeHtml(el.text)}</button>`;
    }
    if (el.type === "text") {
      node.innerHTML = `<div class="el-text" style="color:${el.color}">${escapeHtml(el.text)}</div>`;
    }
    if (el.type === "widget") {
      node.innerHTML = `<div class="el-widget" style="background:${el.bg};color:${el.color};border-radius:${el.radius}px">
        <p>${escapeHtml(el.text)}</p><p class="small">Stats: 92%</p></div>`;
    }

    node.addEventListener("mousedown", (e) => {
      state.selectedId = el.id;
      drag = { id: el.id, startX: e.clientX, startY: e.clientY, originX: el.x, originY: el.y };
      render();
    });

    canvas.appendChild(node);
  });
}

function renderInspector() {
  const el = selected();
  if (!el) {
    inspector.className = "inspector empty";
    inspector.textContent = "Выберите элемент на холсте";
    return;
  }

  inspector.className = "inspector";
  inspector.innerHTML = `
    ${field("Text", "text", el.text)}
    ${field("X", "x", el.x, "number")}
    ${field("Y", "y", el.y, "number")}
    ${field("Width", "w", el.w, "number")}
    ${field("Height", "h", el.h, "number")}
    ${field("Border Radius", "radius", el.radius, "number")}
    ${field("Background", "bg", el.bg, "text")}
    ${field("Color", "color", el.color, "text")}
    <div class="field">
      <label>Plugin</label>
      <select data-key="plugin">
        <option value="none" ${el.plugin === "none" ? "selected" : ""}>None</option>
        <option value="neon" ${el.plugin === "neon" ? "selected" : ""}>Neon Hover (buttons)</option>
      </select>
    </div>
    <button id="deleteBtn" class="btn btn-soft small">Delete Element</button>
  `;

  inspector.querySelectorAll("input, select").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.dataset.key;
      const target = selected();
      if (!target) return;
      target[key] = ["x", "y", "w", "h", "radius"].includes(key) ? Number(input.value || 0) : input.value;
      render();
    });
  });

  document.getElementById("deleteBtn").addEventListener("click", () => {
    state.elements = state.elements.filter((item) => item.id !== el.id);
    state.selectedId = null;
    render();
  });
}

function field(label, key, value, type = "text") {
  const safeValue = String(value ?? "").replace(/"/g, "&quot;");
  return `<div class="field"><label>${label}</label><input type="${type}" data-key="${key}" value="${safeValue}"/></div>`;
}

function renderCode() {
  const generated = generateCode();
  codeView.textContent = generated[state.activeTab];
}

function generateCode() {
  const htmlItems = state.elements
    .map((el, i) => {
      const cls = `el-${i + 1} type-${el.type}`;
      if (el.type === "button") return `<button class="${cls}">${escapeHtml(el.text)}</button>`;
      if (el.type === "text") return `<div class="${cls}">${escapeHtml(el.text)}</div>`;
      if (el.type === "widget")
        return `<div class="${cls}"><strong>${escapeHtml(el.text)}</strong><span>Stats: 92%</span></div>`;
      return `<div class="${cls}"></div>`;
    })
    .join("\n  ");

  const cssItems = state.elements
    .map((el, i) => {
      return `.el-${i + 1}{position:absolute;left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;border-radius:${el.radius}px;background:${el.bg};color:${el.color};${
        el.type === "button" ? "border:0;font-weight:700;cursor:pointer;" : ""
      }${el.type === "text" ? "display:flex;align-items:center;font-size:18px;font-weight:700;background:transparent;" : ""}}`;
    })
    .join("\n");

  const neonExists = state.elements.some((e) => e.type === "button" && e.plugin === "neon");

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
.type-widget{display:flex;flex-direction:column;justify-content:space-between;padding:12px;border:1px solid rgba(26,41,83,.12);}
.type-widget span{font-size:12px;opacity:.7;}
${cssItems}
${neonExists ? `.type-button{transition:box-shadow .25s ease;}.type-button:hover{box-shadow:0 0 20px rgba(36,160,255,.6);}` : ""}`;

  const js = `document.querySelectorAll(".type-button").forEach((btn)=>{btn.addEventListener("click",()=>console.log("button clicked"));});`;
  return { html, css, js };
}

function escapeHtml(v) {
  return String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

window.addEventListener("mousemove", (e) => {
  if (!drag) return;
  const target = state.elements.find((el) => el.id === drag.id);
  if (!target) return;
  target.x = Math.max(0, drag.originX + (e.clientX - drag.startX));
  target.y = Math.max(0, drag.originY + (e.clientY - drag.startY));
  renderCanvas();
  renderInspector();
  renderCode();
});

window.addEventListener("mouseup", () => {
  drag = null;
});

document.querySelectorAll(".tool").forEach((btn) => {
  btn.addEventListener("click", () => addElement(btn.dataset.type));
});

document.getElementById("clearBtn").addEventListener("click", () => {
  state.elements = [];
  state.selectedId = null;
  render();
});

document.getElementById("previewBtn").addEventListener("click", () => {
  alert("Preview mode подготовим на следующем этапе: здесь будет live-рендер без grid.");
});

document.getElementById("exportBtn").addEventListener("click", renderCode);

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.activeTab = tab.dataset.tab;
    tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    renderCode();
  });
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeView.textContent || "");
    document.getElementById("copyBtn").textContent = "Copied";
    setTimeout(() => (document.getElementById("copyBtn").textContent = "Copy Active Tab"), 1000);
  } catch {
    alert("Clipboard access blocked");
  }
});

render();
