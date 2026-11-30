/**
 * js/catalogMenu.js
 * Kategorizált, kereshető és összecsukható menürendszer a data/catalog.json alapján.
 */
export class CatalogMenu {
  constructor({ sidebarEl, containerEl, searchInputEl, toggleBtnEl, i18n, onSelect }) {
    this.sidebarEl = sidebarEl;
    this.containerEl = containerEl;
    this.searchInputEl = searchInputEl;
    this.toggleBtnEl = toggleBtnEl;
    this.i18n = i18n;
    this.onSelect = onSelect;

    this.catalog = { categories: [] };
    this.openCategories = new Set();
    this.activeToolId = "emboss";
    this.activeShapeId = "rect";
    this.searchQuery = "";

    this.bindEvents();
  }

  async init() {
    const res = await fetch("./data/catalog.json");
    this.catalog = await res.json();
    this.catalog.categories.forEach((cat) => {
      if (cat.defaultOpen) this.openCategories.add(cat.id);
    });
    this.render();
  }

  bindEvents() {
    this.searchInputEl?.addEventListener("input", (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.render();
    });

    this.toggleBtnEl?.addEventListener("click", () => {
      if (window.innerWidth <= 900) {
        this.sidebarEl?.classList.toggle("is-mobile-open");
      } else {
        this.sidebarEl?.classList.toggle("is-collapsed");
      }
    });
  }

  matchesSearch(item) {
    if (!this.searchQuery) return true;
    const label = this.i18n.t(item.labelKey).toLowerCase();
    const tagsMatch = (item.tags || []).some((tag) => tag.toLowerCase().includes(this.searchQuery));
    return label.includes(this.searchQuery) || tagsMatch;
  }

  render() {
    this.containerEl.innerHTML = "";
    let totalMatches = 0;

    this.catalog.categories.forEach((category) => {
      const filteredItems = category.items.filter((item) => this.matchesSearch(item));
      if (filteredItems.length === 0) return;

      totalMatches += filteredItems.length;
      const isOpen = this.searchQuery.length > 0 || this.openCategories.has(category.id);

      const groupEl = document.createElement("div");
      groupEl.className = `menu-category ${isOpen ? "is-open" : ""}`;

      const headerBtn = document.createElement("button");
      headerBtn.type = "button";
      headerBtn.className = "menu-category-header";
      headerBtn.innerHTML = `
        <span>${this.i18n.t(category.labelKey)}</span>
        <span>${isOpen ? "▾" : "▸"}</span>
      `;
      headerBtn.addEventListener("click", () => {
        if (this.openCategories.has(category.id)) {
          this.openCategories.delete(category.id);
        } else {
          this.openCategories.add(category.id);
        }
        this.render();
      });

      const listEl = document.createElement("div");
      listEl.className = "menu-category-items";

      filteredItems.forEach((item) => {
        const isGenerator = category.id === "generators";
        const isActive = isGenerator
          ? this.activeToolId === item.id
          : this.activeShapeId === item.id;

        const itemBtn = document.createElement("button");
        itemBtn.type = "button";
        itemBtn.className = `menu-item ${isActive ? "is-active" : ""}`;
        itemBtn.innerHTML = `
          <span>${this.i18n.t(item.labelKey)}</span>
          ${item.plan === "pro" ? `<span class="badge-pro">${this.i18n.t("ui.proBadge")}</span>` : ""}
        `;

        itemBtn.addEventListener("click", () => {
          if (isGenerator) {
            this.activeToolId = item.id;
          } else {
            this.activeShapeId = item.id;
          }
          if (window.innerWidth <= 900) {
            this.sidebarEl?.classList.remove("is-mobile-open");
            document.getElementById("mobileBackdrop")?.classList.remove("is-visible");
          }
          this.render();
          this.onSelect?.({ categoryId: category.id, item });
        });

        listEl.appendChild(itemBtn);
      });

      groupEl.appendChild(headerBtn);
      groupEl.appendChild(listEl);
      this.containerEl.appendChild(groupEl);
    });

    if (totalMatches === 0) {
      this.containerEl.innerHTML = `<div style="padding:12px;color:var(--text-muted);font-size:0.84rem;">${this.i18n.t("ui.noResults")}</div>`;
    }
  }
}
