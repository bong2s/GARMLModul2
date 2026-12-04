import { CATEGORIES, COMPONENTS, type ComponentCategory } from './types.js'

export interface UIOverlayCallbacks {
  onCategorySelect: (category: ComponentCategory | 'all') => void
  onResetView: () => void
  onComponentSelect: (category: ComponentCategory) => void
  onARUnavailable: () => void
}

const GESTURE_SVG = {
  rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3.5-7.1"/><path d="M21 4v5h-5"/></svg>',
  pan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3"/><path d="M12 2v20M2 12h20"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6M11 8v6"/></svg>',
}

export class UIOverlay {
  private container: HTMLElement
  private callbacks: UIOverlayCallbacks
  private filterButtons = new Map<string, HTMLButtonElement>()
  private panel: HTMLElement
  private panelTitle: HTMLElement
  private panelCategory: HTMLElement
  private panelBody: HTMLElement
  private arStatus!: HTMLElement
  private gestureHints!: HTMLElement
  private activeCategory: ComponentCategory | 'all' = 'all'

  constructor(container: HTMLElement, callbacks: UIOverlayCallbacks) {
    this.container = container
    this.callbacks = callbacks
    this.buildTopBar()
    this.buildGestureHints()
    this.buildComponentFlow()
    this.buildARStatus()
    this.panel = this.buildPanel()
    this.panelTitle = this.panel.querySelector('.info-title') as HTMLElement
    this.panelCategory = this.panel.querySelector('.info-category') as HTMLElement
    this.panelBody = this.panel.querySelector('.info-body') as HTMLElement
    this.bindEvents()
  }

  private buildTopBar(): void {
    const topBar = document.createElement('div')
    topBar.className = 'top-bar'

    const bar = document.createElement('div')
    bar.className = 'filter-bar'
    for (const category of CATEGORIES) {
      const button = document.createElement('button')
      button.className = `filter-btn filter-${category.id}`
      button.type = 'button'
      button.dataset.category = category.id
      button.innerHTML = `<span>${category.label}</span><small>${category.count}</small>`
      if (category.id === 'all') button.classList.add('active')
      bar.appendChild(button)
      this.filterButtons.set(category.id, button)
    }
    topBar.appendChild(bar)

    const reset = document.createElement('button')
    reset.className = 'reset-btn'
    reset.type = 'button'
    reset.textContent = 'Reset View'
    reset.addEventListener('click', () => {
      this.setActiveCategory('all')
      this.callbacks.onResetView()
    })
    topBar.appendChild(reset)

    this.container.appendChild(topBar)
  }

  private buildGestureHints(): void {
    const hints = document.createElement('div')
    hints.className = 'gesture-hints'
    hints.innerHTML = `
      <span class="gesture-hint">${GESTURE_SVG.rotate}<strong>PUTAR</strong><small>1 JARI</small></span>
      <span class="gesture-hint">${GESTURE_SVG.pan}<strong>PINDAH</strong><small>2 JARI</small></span>
      <span class="gesture-hint">${GESTURE_SVG.zoom}<strong>ZOOM</strong><small>PINCH</small></span>
    `
    this.container.appendChild(hints)
    this.gestureHints = hints

  }

  private buildComponentFlow(): void {
    const flow = document.createElement('section')
    flow.className = 'component-flow'
    flow.setAttribute('aria-label', 'Alur urutan komponen')
    flow.innerHTML = `
      <h2>ALUR URUTAN KOMPONEN</h2>
      <div class="component-flow-list">
        ${COMPONENTS.map((component, index) => `
          <button class="component-flow-item" type="button" data-category="${component.category}">
            <span class="component-flow-number">${index + 1}</span>
            <span>${component.label}</span>
          </button>
        `).join('')}
      </div>
    `
    flow.querySelectorAll<HTMLButtonElement>('.component-flow-item').forEach((button) => {
      button.addEventListener('click', () => {
        const category = button.dataset.category as ComponentCategory
        this.setActiveCategory(category)
        this.callbacks.onCategorySelect(category)
        this.callbacks.onComponentSelect(category)
      })
    })
    this.container.appendChild(flow)
  }

  private buildARStatus(): void {
    this.arStatus = document.createElement('div')
    this.arStatus.className = 'ar-status'
    this.arStatus.textContent = 'AR unavailable — 3D mode active'
    this.arStatus.hidden = true
    this.container.appendChild(this.arStatus)
  }

  private buildPanel(): HTMLElement {
    const panel = document.createElement('section')
    panel.className = 'info-panel'
    panel.setAttribute('aria-label', 'Component information')
    panel.innerHTML = `
      <div class="panel-handle"></div>
      <button class="panel-close" type="button" aria-label="Close information panel">×</button>
      <div class="info-category">SYSTEM BUS / INTERCONNECTION</div>
      <h2 class="info-title">Computer System Bus</h2>
      <div class="info-body">
        <p>Select a hotspot to explore how the motherboard connects the CPU, memory, and I/O.</p>
      </div>
    `
    this.container.appendChild(panel)
    return panel
  }

  private bindEvents(): void {
    this.filterButtons.forEach((button, id) => {
      button.addEventListener('click', () => {
        const category = id as ComponentCategory | 'all'
        this.setActiveCategory(category)
        this.callbacks.onCategorySelect(category)
        if (category !== 'all') this.callbacks.onComponentSelect(category)
      })
    })

    this.panel.querySelector('.panel-close')?.addEventListener('click', () => {
      this.closePanel()
    })
  }

  setActiveCategory(category: ComponentCategory | 'all'): void {
    this.activeCategory = category
    this.filterButtons.forEach((button, id) => button.classList.toggle('active', id === category))
  }

  showComponent(category: ComponentCategory): void {
    const component = COMPONENTS.find((item) => item.category === category)
    if (!component) return
    this.panelCategory.textContent = category === 'motherboard' ? 'MOTHERBOARD / SYSTEM PLATFORM' : `${component.label} / SYSTEM BUS`
    this.panelTitle.textContent = component.label
    this.panelBody.innerHTML = component.description
    this.panel.classList.add('open')
    this.gestureHints.classList.add('hidden')
    this.panel.scrollTop = 0
  }

  closePanel(): void {
    this.panel.classList.remove('open')
  }

  showARUnavailable(): void {
    this.arStatus.hidden = false
    this.callbacks.onARUnavailable()
  }

  showLoading(show: boolean): void {
    this.container.classList.toggle('is-loading', show)
    if (show) {
      const loading = document.createElement('div')
      loading.className = 'loading-indicator'
      loading.textContent = 'Loading motherboard model…'
      loading.dataset.loading = 'true'
      this.container.appendChild(loading)
    } else {
      this.container.querySelector('[data-loading="true"]')?.remove()
    }
  }

  getSelectedCategory(): ComponentCategory | 'all' {
    return this.activeCategory
  }
}
