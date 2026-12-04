import "./style.css";
import { CATEGORIES, COMPONENTS, type ComponentCategory } from "./types";
import { createViewer, type ARState, type Viewer } from "./ar/engine";
import { HotspotLayer } from "./ar/hotspots";
import { MODEL_LAYOUT } from "./ar/config";

const app = document.querySelector<HTMLDivElement>("#app")!;

const GESTURE_SVG = {
  rotate:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3.5-7.1"/><path d="M21 4v5h-5"/></svg>',
  pan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3"/><path d="M12 2v20M2 12h20"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6M11 8v6"/></svg>',
};

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const infoCategoryText = (c: ComponentCategory, label: string): string =>
  c === "motherboard" ? "MOTHERBOARD / SYSTEM PLATFORM" : `${label} / SYSTEM BUS`;

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------

app.innerHTML = `
  <main class="viewport" id="viewport">
    <div class="canvas-container" id="canvas-container"></div>

    <div class="top-bar" id="top-bar">
      <div class="filter-bar" id="comp-nav">
        ${CATEGORIES.map(
          (c) =>
            c.id === "all"
              ? `<button class="filter-btn active" data-comp="all" type="button"><span>${esc(c.label)}</span><small>${c.count}</small></button>`
              : `<button class="filter-btn" data-comp="${c.id}" type="button" style="--pill-color:${MODEL_LAYOUT[c.id].color}"><span>${esc(MODEL_LAYOUT[c.id].label)}</span><small>${c.count}</small></button>`
        ).join("")}
      </div>
      <div class="top-actions">
        <button class="reset-btn" id="btn-reset-view" type="button">Reset View</button>
        <button class="ar-btn" id="btn-start-ar" type="button" disabled>Mulai AR</button>
      </div>
      <div class="mode-badge" id="mode-badge">PRATINJAU 3D · bukan AR terlacak</div>
    </div>

    <div class="gesture-hints" id="gesture-hints">
      <span class="gesture-hint">${GESTURE_SVG.rotate}<strong>PUTAR</strong><small>1 JARI</small></span>
      <span class="gesture-hint">${GESTURE_SVG.pan}<strong>PINDAH</strong><small>2 JARI</small></span>
      <span class="gesture-hint">${GESTURE_SVG.zoom}<strong>ZOOM</strong><small>PINCH</small></span>
    </div>

    <section class="component-flow" id="component-flow" aria-label="Alur urutan komponen">
      <h2>ALUR URUTAN KOMPONEN</h2>
      <div class="component-flow-list" id="alur-chips">
        ${COMPONENTS.map(
          (c, i) => `
        <button class="component-flow-item" type="button" data-category="${c.category}" style="--pill-color:${MODEL_LAYOUT[c.category].color}">
          <span class="component-flow-number">${i + 1}</span><span>${esc(c.label)}</span>
        </button>`
        ).join("")}
      </div>
    </section>

    <div class="ar-status" id="ar-status" hidden></div>

    <section class="info-panel" id="info-panel" aria-label="Informasi komponen">
      <div class="panel-handle"></div>
      <button class="panel-close" id="panel-close" type="button" aria-label="Tutup panel informasi">&times;</button>
      <div class="info-category" id="info-category"></div>
      <h2 class="info-title" id="info-title"></h2>
      <div class="info-body" id="info-body"></div>
    </section>

    <div class="ar-hud" id="ar-hud" hidden>
      <p class="ar-hud-message" id="ar-hud-message" hidden></p>
      <div class="ar-hud-buttons" id="ar-hud-buttons" hidden>
        <button type="button" data-act="replace">Tempatkan ulang</button>
        <button type="button" data-act="reset">Reset</button>
        <button type="button" data-act="exit" class="danger">Keluar AR</button>
      </div>
    </div>

    <div class="loading-indicator" id="loading">Memuat model motherboard…</div>
  </main>
`;

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;
const viewport = $<HTMLElement>("#viewport");
const canvasContainer = $<HTMLElement>("#canvas-container");
const topBar = $<HTMLElement>("#top-bar");
const compNav = $<HTMLElement>("#comp-nav");
const btnResetView = $<HTMLButtonElement>("#btn-reset-view");
const btnStartAR = $<HTMLButtonElement>("#btn-start-ar");
const modeBadge = $<HTMLElement>("#mode-badge");
const gestureHints = $<HTMLElement>("#gesture-hints");
const flow = $<HTMLElement>("#component-flow");
const alurChips = $<HTMLElement>("#alur-chips");
const arStatus = $<HTMLElement>("#ar-status");
const panel = $<HTMLElement>("#info-panel");
const panelClose = $<HTMLButtonElement>("#panel-close");
const infoCategory = $<HTMLElement>("#info-category");
const infoTitle = $<HTMLElement>("#info-title");
const infoBody = $<HTMLElement>("#info-body");
const hud = $<HTMLElement>("#ar-hud");
const hudMessage = $<HTMLElement>("#ar-hud-message");
const hudButtons = $<HTMLElement>("#ar-hud-buttons");
const loading = $<HTMLElement>("#loading");

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let viewer: Viewer | null = null;
let hotspots: HotspotLayer | null = null;
let arState: ARState = "idle";
let arSupported = false;
let activeCategory: ComponentCategory | null = null;
let statusTimer: ReturnType<typeof setTimeout> | null = null;
let disposed = false;
const insets = { top: 0, bottom: 0, left: 0, right: 0 };
const sideSheetQuery = window.matchMedia("(orientation: landscape) and (min-width: 700px)");

// ---------------------------------------------------------------------------
// Status banner (errors / short hints)
// ---------------------------------------------------------------------------

function setStatus(text: string, sticky = true, ms = 2600): void {
  if (statusTimer) clearTimeout(statusTimer);
  arStatus.textContent = "";
  const msg = document.createElement("span");
  msg.textContent = text;
  arStatus.appendChild(msg);
  if (sticky) {
    const close = document.createElement("button");
    close.type = "button";
    close.className = "ar-status-close";
    close.textContent = "Buka viewer 3D";
    close.addEventListener("click", () => {
      arStatus.hidden = true;
    });
    arStatus.appendChild(close);
  } else {
    statusTimer = setTimeout(() => {
      arStatus.hidden = true;
    }, ms);
  }
  arStatus.hidden = false;
}

// ---------------------------------------------------------------------------
// Layout → free region of the 3D view (measured from the real DOM)
// ---------------------------------------------------------------------------

function isShown(el: HTMLElement): boolean {
  return !el.hidden && getComputedStyle(el).display !== "none";
}

/**
 * The models are framed in the band between the top controls and the lowest of
 * (hints, alur panel, open info panel, AR HUD). Values are px from the canvas edges.
 */
/** Distance from the viewport bottom to the top of the ALUR panel (+ gap): the info panel sits above it. */
function panelOffset(): number {
  const rect = viewport.getBoundingClientRect();
  return Math.max(rect.bottom - flow.getBoundingClientRect().top + 8, 0);
}

function measureInsets(): { top: number; bottom: number; left: number; right: number } {
  const rect = canvasContainer.getBoundingClientRect();
  let top = topBar.getBoundingClientRect().bottom;
  if (isShown(modeBadge)) top = Math.max(top, modeBadge.getBoundingClientRect().bottom);
  top = Math.max(top - rect.top + 8, 0);

  let bottomEdge = rect.bottom;
  const consider = (el: HTMLElement, top0?: number) => {
    if (!isShown(el)) return;
    bottomEdge = Math.min(bottomEdge, top0 ?? el.getBoundingClientRect().top);
  };
  consider(flow);
  consider(gestureHints);
  consider(hud);
  let right = 0;
  if (panel.classList.contains("open")) {
    if (sideSheetQuery.matches) right = panel.offsetWidth + 10 + 8; // side sheet: frame the models beside it
    else bottomEdge = Math.min(bottomEdge, rect.bottom - panelOffset() - panel.offsetHeight);
  }
  const bottom = Math.max(rect.bottom - bottomEdge + 8, 0);
  return { top, bottom, left: 0, right };
}

function updateInsets(animate: boolean): void {
  panel.style.setProperty("--panel-bottom", `${panelOffset()}px`);
  // The AR controls must stay reachable: lift them above the info panel while it is open.
  hud.style.bottom = panel.classList.contains("open") && !sideSheetQuery.matches ? `${panelOffset() + panel.offsetHeight + 8}px` : "";
  const next = measureInsets();
  const changed =
    Math.abs(next.top - insets.top) > 1 ||
    Math.abs(next.bottom - insets.bottom) > 1 ||
    Math.abs(next.right - insets.right) > 1;
  Object.assign(insets, next);
  if (changed || !animate) viewer?.setViewInsets(next.top, next.bottom, next.left, next.right, animate);
}

// ---------------------------------------------------------------------------
// Selection / panel / navigation
// ---------------------------------------------------------------------------

function syncUi(): void {
  if (!viewer) return;
  const mode = viewer.getMode();
  const sel = viewer.getSelected();

  compNav.querySelectorAll<HTMLElement>(".filter-btn").forEach((btn) => {
    const comp = btn.dataset.comp!;
    btn.classList.toggle("active", comp === "all" ? mode === "all" : comp === sel);
  });
  alurChips.querySelectorAll<HTMLElement>(".component-flow-item").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.category === activeCategory);
  });
  hotspots?.setSelected(sel);
}

function showComponent(modelId: ComponentCategory): void {
  const component = COMPONENTS.find((c) => c.category === modelId);
  if (!component) return;
  activeCategory = modelId;
  panel.style.setProperty("--panel-accent", MODEL_LAYOUT[modelId].color);
  infoCategory.textContent = infoCategoryText(modelId, component.label);
  infoTitle.textContent = component.label;
  infoBody.innerHTML = component.description; // materi asli Modul 2, tidak diubah
  panel.scrollTop = 0;

  panel.classList.add("open");
  gestureHints.classList.add("hidden");
  syncUi();
  updateInsets(true);
}

function closePanel(): void {
  if (!panel.classList.contains("open")) return;
  panel.classList.remove("open");
  activeCategory = null;
  syncUi();
  updateInsets(true);
}

/** Pilih satu komponen: target manipulasi, sorotan, dan materinya. */
function selectModel(modelId: string): void {
  if (!viewer) return;
  viewer.select(modelId);
  showComponent(modelId as ComponentCategory);
}

/** ALL: group mode, nothing selected, all models fully visible. Transforms are kept. */
function selectAll(): void {
  if (!viewer) return;
  viewer.setMode("all");
  closePanel();
  gestureHints.classList.remove("hidden");
  syncUi();
}

function resetEverything(): void {
  if (!viewer) return;
  viewer.resetView();
  selectAll();
}

compNav.addEventListener("click", (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLElement>("[data-comp]");
  if (!btn) return;
  const comp = btn.dataset.comp!;
  if (comp === "all") selectAll();
  else selectModel(comp);
});

alurChips.addEventListener("click", (event) => {
  const chip = (event.target as HTMLElement).closest<HTMLElement>("[data-category]");
  if (!chip) return;
  selectModel(chip.dataset.category!);
});

panelClose.addEventListener("click", closePanel);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closePanel();
});

btnResetView.addEventListener("click", resetEverything);


// ---------------------------------------------------------------------------
// AR (state, HUD, buttons)
// ---------------------------------------------------------------------------

function handleARState(state: ARState): void {
  arState = state;
  const inAR = state === "placing" || state === "placed";

  if (state === "starting") {
    closePanel();
    selectAll();
  }

  viewport.classList.toggle("ar-active", inAR);
  modeBadge.hidden = inAR || state === "starting";
  hud.hidden = !inAR;
  btnStartAR.hidden = inAR;
  hudButtons.hidden = state !== "placed";

  const isFallback = viewer?.session.isFallbackActive ?? false;
  let message = "";
  if (state === "placing") {
    message = isFallback ? "Memulai AR..." : "Gerakkan HP perlahan sampai susunan komponen muncul.";
  } else if (state === "placed" && isFallback) {
    message = "Mode cadangan (bukan tracking AR): model hanya mengikuti putaran HP.";
  }
  hudMessage.textContent = message;
  hudMessage.hidden = message === "";
  updateInsets(false);
}

async function startPreviewCamera(): Promise<void> {
  if (!viewer) return;
  const ok = await viewer.startPreviewCamera();
  if (disposed) return;
  if (!ok) setStatus("Kamera tidak tersedia / izin ditolak — pratinjau 3D tanpa kamera.");
  else if (!arSupported) {
    setStatus(
      "WebXR: tidak didukung perangkat ini. Mode cadangan (orientasi perangkat) tersedia — tekan Mulai AR.",
      false,
      7000
    );
  }
}

function handleAREnded(error?: string): void {
  if (disposed) return;
  closePanel();
  selectAll();
  void startPreviewCamera().then(() => {
    if (!error || disposed) return;
    const fb = viewer?.session.isFallbackActive ?? false;
    setStatus(
      fb ? `WebXR: ${error}. Mode cadangan aktif (orientasi perangkat).` : `Sesi AR gagal dimulai: ${error}. Pratinjau 3D aktif.`
    );
  });
}

btnStartAR.addEventListener("click", () => {
  if (!viewer || arState !== "idle") return;
  arStatus.hidden = true;
  void viewer.session.start();
});

hud.querySelector('[data-act="replace"]')?.addEventListener("click", () => viewer?.session.replace());
hud.querySelector('[data-act="reset"]')?.addEventListener("click", () => viewer?.resetView());
hud.querySelector('[data-act="exit"]')?.addEventListener("click", () => viewer?.session.end());

// ---------------------------------------------------------------------------
// Viewer
// ---------------------------------------------------------------------------

function start(): void {
  viewer = createViewer(canvasContainer, viewport, {
    onProgress: (done, total) => {
      loading.textContent = `Memuat model 3D… ${done}/${total}`;
    },
    onError: (message) => setStatus(`${message}. Kotak penanda dipakai sementara — bukan model asli.`),
    onReady: () => {
      loading.remove();
      if (!viewer) return;
      hotspots = new HotspotLayer({
        viewport,
        canvas: canvasContainer,
        viewer,
        onSelect: (id) => selectModel(id),
        getBounds: () => ({
          top: insets.top,
          bottom: canvasContainer.clientHeight - insets.bottom,
          left: insets.left,
          right: canvasContainer.clientWidth - insets.right,
        }),
        isActive: () => !(viewer?.sm.arMode && arState !== "placed"),
      });
      updateInsets(false);
      syncUi();
      void startPreviewCamera();
    },
    onModelPick: (id) => selectModel(id),
    // a drag that starts on an unselected model selects it (no panel while dragging)
    onAutoSelect: () => syncUi(),
    onFrame: () => hotspots?.update(),
    onARState: handleARState,
    onAREnded: handleAREnded,
    onARInfo: (info) => console.debug("MODUL2 AR:", info.mode, info.note ?? "", info.reason ?? "", `${info.widthM.toFixed(2)} m`),
  });

  // Development-only inspection hook (removed from production builds by Vite).
  if (import.meta.env.DEV) (window as unknown as { __viewer?: Viewer }).__viewer = viewer;

  void viewer.isARSupported().then((ok) => {
    arSupported = ok;
    btnStartAR.disabled = false;
    btnStartAR.title = ok ? "" : "WebXR tidak didukung — mode cadangan (orientasi perangkat) akan dipakai.";
  });
  syncUi();
  window.addEventListener("resize", () => updateInsets(false));
  window.addEventListener("orientationchange", () => setTimeout(() => updateInsets(false), 250));
}

window.addEventListener("pagehide", () => {
  disposed = true;
  hotspots?.dispose();
  viewer?.dispose();
});

start();
