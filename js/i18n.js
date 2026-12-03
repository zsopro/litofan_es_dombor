/**
 * js/i18n.js
 * Többnyelvű (HU / EN) fordítási rendszer a felülethez, menühöz, alakzatokhoz,
 * 2D előnézetekhez és paraméterpanelekhez.
 */

const STORAGE_KEY = "studio_3d_lang_v1";

const TRANSLATIONS = {
  hu: {
    "app.title": "3D STL Stúdió",
    "ui.language": "Nyelv",
    "ui.profile": "Profil",
    "ui.searchPlaceholder": "Keresés a készletben...",
    "ui.collapseMenu": "Menü összecsukása",
    "ui.menu": "Menü",
    "ui.close": "Bezárás",
    "ui.historyQuota": "Előzmény keret",
    "ui.uploadImage": "Kép feltöltése",
    "ui.activeShape": "Alakzat",
    "ui.noImageLoaded": "Alap minta (nincs kép)",
    "ui.imageLoaded": "{name} ({w}×{h}px)",
    "ui.settings": "Beállítások",
    "ui.touchHint": "1 ujj: forgatás · 2 ujj: nagyítás (pinch zoom)",
    "profile.title": "Profil és előfizetés",
    "profile.activeMode": "Aktív mód",
    "profile.modeLitho": "Litofán",
    "profile.modeEmbossTwoSided": "Dombor (kétoldalas, tükrözött)",
    "profile.frame": "Keret",
    "profile.frameOn": "Külső {outer} mm / Belső {inner} mm",
    "profile.frameOff": "Kikapcsolva",
    "profile.shape": "Alakzat",

    "badge.emboss": "Dombor",
    "badge.lithophane": "Litofán",

    "cat.generators": "Módok / Generátorok",
    "cat.shapes_basic": "Alap alakzatok",
    "cat.shapes_polygons": "Sokszögek",
    "cat.shapes_arcs_symbols": "Ívek és szimbólumok",
    "cat.shapes_3d": "Térbeli formák",

    "tool.emboss": "Dombor (kétoldalas)",
    "tool.lithophane": "Litofán",

    "shape.rect": "Téglalap / Négyzet",
    "shape.rect_rounded": "Lekerekített négyszög",
    "shape.circle": "Kör medál",
    "shape.oval": "Ovális / Ellipszis",
    "shape.triangle": "Háromszög",
    "shape.rhombus": "Rombusz",
    "shape.trapezoid": "Trapéz",
    "shape.pentagon": "Ötszög",
    "shape.hexagon": "Hatszög",
    "shape.heptagon": "Hétszög",
    "shape.octagon": "Nyolcszög",
    "shape.dodecagon": "Tizenkétszög",
    "shape.semicircle": "Félkör",
    "shape.ring": "Körgyűrű",
    "shape.crescent": "Félhold",
    "shape.star_5": "5 ágú csillag",
    "shape.star_multi": "Többágú csillag",
    "shape.heart": "Szív",
    "shape.cross": "Kereszt",
    "shape.arrow": "Nyíl",
    "shape.banner": "Szalag / Banner",
    "shape.cylinder": "Henger",
    "shape.cone": "Kúp",
    "shape.sphere": "Gömb",
    "shape.pyramid": "Gúla / Hasáb",

    "preview2d.title": "2D előnézetek (Eredeti & Maszk)",
    "preview2d.original": "Eredeti kép",
    "preview2d.empty": "Alap minta",
    "preview2d.masked": "Belső margó + alakzat maszk",

    "group.modeSize": "Mód és méretek",
    "param.mode": "Munkamód",
    "modeOpt.emboss": "Dombor (medál / érme)",
    "modeOpt.lithophane": "Litofán (átvilágítós)",
    "param.widthMm": "Szélesség",
    "param.heightMm": "Magasság",
    "param.innerMarginPx": "Belső margó",

    "group.frame": "3D Keret (külső és belső átmérő)",
    "param.frameEnabled": "Keret generálása az alakzat köré",
    "param.frameOuterDia": "Külső átmérő",
    "param.frameInnerDia": "Belső átmérő",

    "group.litho": "Litofán falvastagság",
    "param.minThick": "Legvékonyabb (világos)",
    "param.maxThick": "Legvastagabb (sötét)",
    "param.backlit": "Háttérvilágítás szimuláció",

    "group.emboss": "Dombor vastagság és kétoldalas minta",
    "param.baseThick": "Alaplap vastagság",
    "param.reliefDepth": "Dombormű kiemelkedés",
    "param.twoSided": "Kétoldalas domborítás (mindkét oldal)",
    "param.mirrorBack": "Hátoldali minta vízszintes tükrözése",
    "param.invertRelief": "Világos részek emelkedjenek (alap: sötét kiemelkedő)",
    "param.material": "Anyag / szín",
    "mat.pla_white": "PLA Fehér",
    "mat.silk_white": "Selyem fehér",
    "mat.gold": "Arany",
    "mat.bronze": "Bronz",
    "mat.marble": "Márvány",

    "group.extra": "Képillesztés, eltolás, élsimítás és STL",
    "param.zoomPct": "Nagyítás",
    "param.offsetX": "Kép eltolás X tengelyen",
    "param.offsetY": "Kép eltolás Y tengelyen",
    "param.smoothPct": "Szél- és felületsimítás",
    "param.flipH": "Vízszintes tükrözés",
    "btn.exportStl": "Bináris STL letöltése"
  },

  en: {
    "app.title": "3D STL Studio",
    "ui.language": "Language",
    "ui.profile": "Profile",
    "ui.searchPlaceholder": "Search in catalog...",
    "ui.collapseMenu": "Collapse menu",
    "ui.menu": "Menu",
    "ui.close": "Close",
    "ui.historyQuota": "History quota",
    "ui.uploadImage": "Upload image",
    "ui.activeShape": "Shape",
    "ui.noImageLoaded": "Default sample (no image)",
    "ui.imageLoaded": "{name} ({w}×{h}px)",
    "ui.settings": "Settings",
    "ui.touchHint": "1 finger: rotate · 2 fingers: pinch zoom",
    "profile.title": "Profile & subscription",
    "profile.activeMode": "Active mode",
    "profile.modeLitho": "Lithophane",
    "profile.modeEmbossTwoSided": "Emboss (two-sided, mirrored)",
    "profile.frame": "Frame",
    "profile.frameOn": "Outer {outer} mm / Inner {inner} mm",
    "profile.frameOff": "Disabled",
    "profile.shape": "Shape",

    "badge.emboss": "Emboss",
    "badge.lithophane": "Lithophane",

    "cat.generators": "Modes / Generators",
    "cat.shapes_basic": "Basic shapes",
    "cat.shapes_polygons": "Polygons",
    "cat.shapes_arcs_symbols": "Arcs & symbols",
    "cat.shapes_3d": "3D forms",

    "tool.emboss": "Emboss (two-sided)",
    "tool.lithophane": "Lithophane",

    "shape.rect": "Rectangle / Square",
    "shape.rect_rounded": "Rounded rectangle",
    "shape.circle": "Circle medallion",
    "shape.oval": "Oval / Ellipse",
    "shape.triangle": "Triangle",
    "shape.rhombus": "Rhombus",
    "shape.trapezoid": "Trapezoid",
    "shape.pentagon": "Pentagon",
    "shape.hexagon": "Hexagon",
    "shape.heptagon": "Heptagon",
    "shape.octagon": "Octagon",
    "shape.dodecagon": "Dodecagon",
    "shape.semicircle": "Semicircle",
    "shape.ring": "Ring",
    "shape.crescent": "Crescent",
    "shape.star_5": "5-point star",
    "shape.star_multi": "Multi-point star",
    "shape.heart": "Heart",
    "shape.cross": "Cross",
    "shape.arrow": "Arrow",
    "shape.banner": "Ribbon / Banner",
    "shape.cylinder": "Cylinder",
    "shape.cone": "Cone",
    "shape.sphere": "Sphere",
    "shape.pyramid": "Pyramid / Prism",

    "preview2d.title": "2D previews (Original & Mask)",
    "preview2d.original": "Original image",
    "preview2d.empty": "Default sample",
    "preview2d.masked": "Inner margin + shape mask",

    "group.modeSize": "Mode & dimensions",
    "param.mode": "Work mode",
    "modeOpt.emboss": "Emboss (medallion / coin)",
    "modeOpt.lithophane": "Lithophane (backlit)",
    "param.widthMm": "Width",
    "param.heightMm": "Height",
    "param.innerMarginPx": "Inner margin",

    "group.frame": "3D Frame (outer & inner diameter)",
    "param.frameEnabled": "Generate frame around shape",
    "param.frameOuterDia": "Outer diameter",
    "param.frameInnerDia": "Inner diameter",

    "group.litho": "Lithophane wall thickness",
    "param.minThick": "Thinnest (bright)",
    "param.maxThick": "Thickest (dark)",
    "param.backlit": "Backlight simulation",

    "group.emboss": "Emboss thickness & two-sided relief",
    "param.baseThick": "Base thickness",
    "param.reliefDepth": "Relief depth",
    "param.twoSided": "Two-sided relief (both sides)",
    "param.mirrorBack": "Mirror back side horizontally",
    "param.invertRelief": "Raise bright areas (default: dark raised)",
    "param.material": "Material / color",
    "mat.pla_white": "PLA White",
    "mat.silk_white": "Silk White",
    "mat.gold": "Gold",
    "mat.bronze": "Bronze",
    "mat.marble": "Marble",

    "group.extra": "Image fit, offset, smoothing & STL",
    "param.zoomPct": "Zoom",
    "param.offsetX": "Offset X axis",
    "param.offsetY": "Offset Y axis",
    "param.smoothPct": "Edge & surface smoothing",
    "param.flipH": "Flip horizontally",
    "btn.exportStl": "Download binary STL"
  }
};

let currentLang = "hu";
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && TRANSLATIONS[saved]) {
    currentLang = saved;
  } else if (navigator.language && navigator.language.toLowerCase().startsWith("en")) {
    currentLang = "en";
  }
} catch (_) {}

export function getLanguage() {
  return currentLang;
}

export function setLanguage(lang) {
  if (!TRANSLATIONS[lang]) return currentLang;
  currentLang = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (_) {}
  applyTranslationsToDOM();
  return currentLang;
}

export function t(key, params = {}) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.hu;
  const fallback = TRANSLATIONS.hu;
  let str = dict[key] ?? fallback[key] ?? key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function applyTranslationsToDOM(root = document) {
  document.documentElement.lang = currentLang;

  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });

  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (key) el.setAttribute("placeholder", t(key));
  });

  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (key) el.setAttribute("title", t(key));
  });
}
