/**
 * js/appShell.js
 * A 3D STL Stúdió fő belépési pontja és állapot-összekötője:
 * - JSON nyelvi rendszer (i18n) és bal oldali kereshető/összecsukható katalógusmenü
 * - Three.js előnézet (kétujjas mobil nagyítással és simított élekkel)
 * - Dombor mód bekötése (és előkészítés a Litofán módhoz)
 */

import { I18nManager } from "./i18n.js";
import { CatalogMenu } from "./catalogMenu.js";
import { ThreeViewport } from "./threeViewport.js";
import { EmbossPanel } from "./embossPanel.js";

class AppShell {
  constructor() {
    this.i18n = new I18nManager("hu", "hu");
    this.viewport = null;
    this.catalogMenu = null;
    this.embossPanel = null;
    this.currentMode = "emboss"; // Alapértelmezett tesztmód a mostani ellenőrzéshez
    this.currentShapeId = "rect";
  }

  async init() {
    await this.i18n.loadLanguage(this.i18n.currentLang);

    const langSelect = document.getElementById("langSelect");
    if (langSelect) {
      langSelect.value = this.i18n.currentLang;
      langSelect.addEventListener("change", async (e) => {
        await this.i18n.loadLanguage(e.target.value);
        this.catalogMenu?.render();
        this.updateActiveLabels();
        if (this.currentMode === "emboss") {
          this.embossPanel?.render();
        }
      });
    }

    const viewportContainer = document.getElementById("threeViewportContainer");
    this.viewport = new ThreeViewport(viewportContainer);

    const inspectorContainer = document.getElementById("modePanelContainer");
    this.embossPanel = new EmbossPanel({
      containerEl: inspectorContainer,
      viewport: this.viewport,
      i18n: this.i18n,
      initialShapeId: this.currentShapeId
    });
    this.embossPanel.render();

    this.catalogMenu = new CatalogMenu({
      sidebarEl: document.getElementById("catalogSidebar"),
      containerEl: document.getElementById("catalogListContainer"),
      searchInputEl: document.getElementById("catalogSearchInput"),
      toggleBtnEl: document.getElementById("menuToggleBtn"),
      i18n: this.i18n,
      onSelect: ({ categoryId, item }) => {
        if (categoryId === "generators") {
          this.currentMode = item.id;
          this.handleModeSwitch(item.id);
        } else {
          this.currentShapeId = item.id;
          this.embossPanel?.setShape(item.id);
          this.updateActiveLabels();
        }
      }
    });
    await this.catalogMenu.init();

    this.bindShellControls();
    this.updateActiveLabels();
  }

  handleModeSwitch(modeId) {
    if (modeId === "emboss") {
      this.embossPanel?.render();
    } else if (modeId === "lithophane") {
      const container = document.getElementById("modePanelContainer");
      if (container) {
        container.innerHTML = `
          <div class="control-group">
            <h4>${this.i18n.t("tool.lithophane")}</h4>
            <p style="margin:0;font-size:0.82rem;color:var(--text-muted);">
              ${this.i18n.t("ui.lithophaneNextStep")}
            </p>
          </div>
        `;
      }
    }
    this.updateActiveLabels();
  }

  updateActiveLabels() {
    const badgeEl = document.getElementById("activeModeBadge");
    if (badgeEl) {
      badgeEl.textContent = this.currentMode === "lithophane"
        ? this.i18n.t("tool.lithophane")
        : this.i18n.t("tool.emboss");
    }

    const shapeLabelEl = document.getElementById("activeShapeLabel");
    if (shapeLabelEl) {
      shapeLabelEl.textContent = this.i18n.t(`shape.${this.currentShapeId}`);
    }
  }

  bindShellControls() {
    const sidebar = document.getElementById("catalogSidebar");
    const backdrop = document.getElementById("mobileBackdrop");
    const collapseBtn = document.getElementById("collapseSidebarBtn");
    const menuToggleBtn = document.getElementById("menuToggleBtn");

    collapseBtn?.addEventListener("click", () => {
      sidebar?.classList.toggle("is-collapsed");
    });

    backdrop?.addEventListener("click", () => {
      sidebar?.classList.remove("is-mobile-open");
      backdrop.classList.remove("is-visible");
    });

    menuToggleBtn?.addEventListener("click", () => {
      if (window.innerWidth <= 900) {
        backdrop?.classList.toggle("is-visible", sidebar?.classList.contains("is-mobile-open"));
      }
    });

    const imageInput = document.getElementById("imageUploadInput");
    imageInput?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          this.embossPanel?.setImage(img);
          const statusEl = document.getElementById("imageStatusText");
          if (statusEl) statusEl.textContent = file.name;
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });

    const toggleInspectorBtn = document.getElementById("toggleInspectorBtn");
    const inspectorPane = document.getElementById("inspectorPane");
    toggleInspectorBtn?.addEventListener("click", () => {
      inspectorPane?.classList.toggle("is-hidden-panel");
    });

    const profileDialog = document.getElementById("profileDialog");
    const profileBtn = document.getElementById("profileBtn");
    const closeProfileBtn = document.getElementById("closeProfileBtn");
    const profileModalBody = document.getElementById("profileModalBody");

    profileBtn?.addEventListener("click", () => {
      if (profileModalBody) {
        profileModalBody.innerHTML = `
          <p><strong>${this.i18n.t("profile.plan")}:</strong> FREE</p>
          <p><strong>${this.i18n.t("ui.historyQuota")}:</strong> 0 / 5</p>
          <p style="color:var(--text-muted);">${this.i18n.t("profile.authInfo")}</p>
        `;
      }
      profileDialog?.showModal();
    });

    closeProfileBtn?.addEventListener("click", () => {
      profileDialog?.close();
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AppShell();
  app.init();
});
