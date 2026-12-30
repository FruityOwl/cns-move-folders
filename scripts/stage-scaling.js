// Stage scaling for Cast & Scene
// Cast & Scene sizes portraits as a share of the free screen area but draws name
// plates at fixed pixel sizes, so on smaller screens, or with a larger Foundry
// interface scale, the plates outgrow the characters and run into each other.
// This file runs on every client (players included) and only touches the Stage
// through CSS variables, a class and data attributes; Cast & Scene keeps writing
// positions and sizes exactly as before.

import { applyDrops, holdPlacements } from "./stage-drop.js";

const MODULE_ID = "cns-move-folders";
const CNS_ID = "cast-and-scene";

// Stage height Cast & Scene gets on a 1920x1080 screen at Foundry's default
// interface: name plates keep their configured size there (scale 1).
const REFERENCE_HEIGHT = 980;
const DEFAULT_ASPECT = 1.5;
// Cast & Scene's "Character names: text size" choices, in px.
const NAME_SIZES = { small: 18, medium: 24, large: 32 };
// Foundry's default root font size (fontScale 5).
const FOUNDRY_DEFAULT_FONT = 16;
const MAX_SCALE = 2.5;
// Names never get smaller than this, however small the screen.
const MIN_FONT = 12;
// To avoid overlapping, plates first drop Cast & Scene's minimum width, then
// shrink by at most this much, and are stacked into rows beyond that.
const MIN_FIT = 0.8;
const GAP = 6;
const MAX_ROWS = 3;
const ASPECT_SAVE_DELAY = 2000;
const ASPECT_SAVE_THRESHOLD = 0.04;

const key = (name) => `CNSMF.${name}`;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function setting(key, fallback) {
  try {
    return game.settings.get(MODULE_ID, key) ?? fallback;
  } catch (_error) {
    return fallback;
  }
}

function castSetting(key, fallback) {
  try {
    return game.settings.get(CNS_ID, key) ?? fallback;
  } catch (_error) {
    return fallback;
  }
}

// Foundry applies uiConfig as `--ui-scale` on <body> and fontScale as the root
// font size (game.configureUI). Reading the applied values also covers the live
// preview while the Interface Configuration window is open.
function foundryUIScale() {
  const applied = parseFloat(getComputedStyle(document.body).getPropertyValue("--ui-scale"));
  if (Number.isFinite(applied) && applied > 0) return applied;
  try {
    return Number(game.settings.get("core", "uiConfig")?.uiScale) || 1;
  } catch (_error) {
    return 1;
  }
}

function foundryFontFactor() {
  const size = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size / FOUNDRY_DEFAULT_FONT : 1;
}

function isReferenceGM() {
  if (!game.user?.isGM) return false;
  const activeGM = game.users?.activeGM;
  return !activeGM || activeGM.id === game.user.id;
}

// The active GM's Stage shape is the reference composition for everyone.
function designAspect(rect) {
  if (isReferenceGM() && rect?.width > 0 && rect?.height > 0) return rect.width / rect.height;
  const stored = Number(setting("designAspect", 0));
  return stored > 0.2 ? stored : DEFAULT_ASPECT;
}

function setVariable(element, name, value) {
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

const StageScaling = {
  stage: null,
  stageObserver: null,
  resizeObserver: null,
  frame: null,
  lastUIScale: null,
  aspectTimer: null,

  activate() {
    const schedule = () => this.schedule();
    window.addEventListener("resize", schedule, { passive: true });
    this.resizeObserver = new ResizeObserver(schedule);
    this.stageObserver = new MutationObserver(() => {
      if (this.stage) holdPlacements(this.stage);
      this.schedule();
    });

    // Interface scale and font size changes rewrite <body> and <html> styles.
    // Foundry scales its sidebar with a CSS transform, which no ResizeObserver
    // reports, so nudge Cast & Scene to recompute its free screen area too.
    this.lastUIScale = foundryUIScale();
    const interfaceObserver = new MutationObserver(() => {
      const scale = foundryUIScale();
      if (scale !== this.lastUIScale) {
        this.lastUIScale = scale;
        window.dispatchEvent(new Event("resize"));
      }
      this.schedule();
    });
    interfaceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    interfaceObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    // Cast & Scene creates its Stage on <body> on demand.
    new MutationObserver(() => this.attach()).observe(document.body, { childList: true });
    Hooks.on("updateSetting", (changed) => {
      const changedKey = String(changed?.key ?? "");
      if (changedKey.startsWith(`${CNS_ID}.name`) || changedKey === `${CNS_ID}.stageState`) this.schedule();
    });
    this.attach();
  },

  attach() {
    const stage = document.getElementById("fvn-stage");
    if (stage === this.stage) return;
    this.stageObserver.disconnect();
    this.resizeObserver.disconnect();
    this.stage = stage;
    if (!stage) return;
    this.stageObserver.observe(stage, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "hidden", "class"]
    });
    this.resizeObserver.observe(stage);
    this.schedule();
  },

  schedule() {
    if (this.frame !== null) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = null;
      this.update();
    });
  },

  update() {
    const stage = this.stage;
    if (!stage?.isConnected) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    this.applyComposition(stage, rect);
    applyDrops(stage);
    const basePx = NAME_SIZES[castSetting("nameSize", "small")] ?? NAME_SIZES.small;
    const minScale = MIN_FONT / basePx;
    stage.classList.toggle("cnsmf-nameplates", true);
    setVariable(stage, "--cnsmf-name-base", `${basePx}px`);
    this.layoutNameplates(stage, this.baseScale(rect, minScale), minScale);
    this.rememberAspect(rect);

    // Our own writes are not changes to react to.
    this.stageObserver.takeRecords();
  },

  // Keep the GM's composition: on a stage narrower than the GM's, portraits are
  // sized by width instead of height, so their spacing matches what the GM set up.
  applyComposition(stage, rect) {
    const enabled = setting("stageComposition", "gm") === "gm";
    stage.classList.toggle("cnsmf-composition", enabled);
    setVariable(stage, "--cnsmf-design-aspect", designAspect(rect).toFixed(3));
  },

  baseScale(rect, minScale) {
    let scale = 1;
    if (setting("nameplateScaling", true)) {
      // Portraits follow this effective height, so the plates do as well.
      const effectiveHeight = Math.min(rect.height, rect.width / designAspect(rect));
      scale = effectiveHeight / REFERENCE_HEIGHT;
    }
    if (setting("nameplateFollowFoundry", true)) scale *= foundryUIScale() * foundryFontFactor();
    scale *= Number(setting("nameplateScale", 1)) || 1;
    return clamp(scale, minScale, MAX_SCALE);
  },

  layoutNameplates(stage, scale, minScale) {
    const labels = [...stage.querySelectorAll(".fvn-stage__nameplate")];
    for (const label of labels) label.removeAttribute("data-cnsmf-row");
    stage.classList.toggle("cnsmf-compact", false);
    setVariable(stage, "--cnsmf-name-scale", scale.toFixed(4));
    if (!setting("nameplateAvoidOverlap", true)) return;

    const visible = labels.filter((label) => !label.hidden && label.offsetParent !== null && label.textContent.trim());
    if (visible.length < 2) return;
    if (!this.anyCollision(this.measure(visible))) return;

    // 1. Let plates hug their names instead of Cast & Scene's 180 px minimum.
    stage.classList.toggle("cnsmf-compact", true);
    const boxes = this.measure(visible);
    if (!this.anyCollision(boxes)) return;

    // 2. Shrink all plates together until neighbours fit side by side, within
    //    limits that keep the names readable.
    let fit = 1;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (!this.sameLine(a, b)) continue;
        const halfWidths = (a.width + b.width) / 2;
        const distance = Math.abs(a.center - b.center);
        if (distance < halfWidths + GAP) fit = Math.min(fit, (distance - GAP) / halfWidths);
      }
    }
    fit = clamp(fit, Math.max(MIN_FIT, minScale / scale), 1);
    if (fit < 1) setVariable(stage, "--cnsmf-name-scale", (scale * fit).toFixed(4));

    // 3. Whatever still collides (characters standing very close) is stacked upward.
    const placed = [];
    for (const box of this.measure(visible).sort((a, b) => a.center - b.center)) {
      let row = 0;
      while (row < MAX_ROWS && (placed[row] ?? []).some((other) => this.collide(other, box))) row++;
      (placed[row] ??= []).push(box);
      if (row > 0) box.label.dataset.cnsmfRow = String(row);
    }
  },

  measure(labels) {
    return labels.map((label) => {
      const rect = label.getBoundingClientRect();
      return { label, center: rect.left + rect.width / 2, width: rect.width, top: rect.top, bottom: rect.bottom };
    });
  },

  anyCollision(boxes) {
    return boxes.some((a, i) => boxes.slice(i + 1).some((b) => this.collide(a, b)));
  },

  sameLine(a, b) {
    return a.top < b.bottom && b.top < a.bottom;
  },

  collide(a, b) {
    return this.sameLine(a, b) && Math.abs(a.center - b.center) < (a.width + b.width) / 2 + GAP;
  },

  // Store the active GM's Stage shape so other clients can match it.
  rememberAspect(rect) {
    if (!isReferenceGM() || setting("stageComposition", "gm") !== "gm") return;
    const aspect = rect.width / rect.height;
    const stored = Number(setting("designAspect", 0));
    if (stored > 0 && Math.abs(aspect - stored) / stored < ASPECT_SAVE_THRESHOLD) return;
    clearTimeout(this.aspectTimer);
    this.aspectTimer = setTimeout(() => {
      const current = this.stage?.getBoundingClientRect();
      if (!current || current.width < 1 || current.height < 1) return;
      void game.settings.set(MODULE_ID, "designAspect", Number((current.width / current.height).toFixed(3)));
    }, ASPECT_SAVE_DELAY);
  }
};

Hooks.once("init", () => {
  const refresh = () => StageScaling.schedule();
  game.settings.register(MODULE_ID, "nameplateScaling", {
    name: key("SettingNameScaling"),
    hint: key("SettingNameScalingHint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refresh
  });
  game.settings.register(MODULE_ID, "nameplateAvoidOverlap", {
    name: key("SettingNameOverlap"),
    hint: key("SettingNameOverlapHint"),
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refresh
  });
  game.settings.register(MODULE_ID, "stageComposition", {
    name: key("SettingComposition"),
    hint: key("SettingCompositionHint"),
    scope: "world",
    config: true,
    type: String,
    choices: { gm: key("SettingCompositionGM"), off: key("SettingCompositionOff") },
    default: "gm",
    onChange: refresh
  });
  game.settings.register(MODULE_ID, "designAspect", {
    name: "Stage shape of the active GM",
    scope: "world",
    config: false,
    type: Number,
    default: 0,
    onChange: refresh
  });
  game.settings.register(MODULE_ID, "nameplateFollowFoundry", {
    name: key("SettingNameFollowFoundry"),
    hint: key("SettingNameFollowFoundryHint"),
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: refresh
  });
  game.settings.register(MODULE_ID, "nameplateScale", {
    name: key("SettingNameScale"),
    hint: key("SettingNameScaleHint"),
    scope: "client",
    config: true,
    type: Number,
    range: { min: 0.5, max: 2, step: 0.05 },
    default: 1,
    onChange: refresh
  });
});

Hooks.once("ready", () => {
  if (!game.modules?.get(CNS_ID)?.active) return;
  StageScaling.activate();
  const module = game.modules.get(MODULE_ID);
  if (module) module.api = { ...(module.api ?? {}), refreshStageScaling: () => StageScaling.schedule() };
});
