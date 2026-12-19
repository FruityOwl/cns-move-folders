// Hide all / bring back, for the GM
// One button in Foundry's Token tools, next to Cast & Scene's Director button.
// With characters on stage it hides them all (Cast & Scene's own hideAll) and
// remembers who was there; on an empty stage it brings that cast back exactly
// as it was. The memory belongs to the current scene and is dropped as soon as
// characters are shown by any other means, so a stale cast never reappears.

const MODULE_ID = "cns-move-folders";
const CNS_ID = "cast-and-scene";
const STATE_KEY = `${CNS_ID}.stageState`;
const MEMORY_SETTING = "hiddenCast";
const TOOL_NAME = "cnsmf-hide-cast";
const DIRECTOR_TOOL = "fvn-director";
const ICON_HIDE = "fa-eye-slash";
const ICON_RESTORE = "fa-eye";

const t = (key, data = null) => data ? game.i18n.format(`CNSMF.${key}`, data) : game.i18n.localize(`CNSMF.${key}`);
const isGM = () => Boolean(game.user?.isGM);
const castAndSceneReady = () => Boolean(game.modules?.get(CNS_ID)?.active && globalThis.CastAndScene);
const activeSceneId = () => game.scenes?.active?.id ?? canvas?.scene?.id ?? null;

const HideCast = {
  busy: false,
  restoring: false,
  lastClick: 0,

  stagePortraits() {
    try {
      return globalThis.CastAndScene?.getState?.()?.portraits ?? [];
    } catch (_error) {
      return [];
    }
  },

  // The remembered cast, only if it belongs to the scene now active.
  memory() {
    let stored = null;
    try {
      stored = game.settings.get(MODULE_ID, MEMORY_SETTING);
    } catch (_error) {
      return null;
    }
    if (!Array.isArray(stored?.portraits) || !stored.portraits.length) return null;
    if (stored.sceneId && stored.sceneId !== activeSceneId()) return null;
    return stored;
  },

  mode() {
    if (this.stagePortraits().length) return "hide";
    return this.memory() ? "restore" : "empty";
  },

  tool() {
    const mode = this.mode();
    const restoreCount = mode === "restore" ? this.memory().portraits.length : 0;
    return {
      name: TOOL_NAME,
      title: mode === "restore" ? t("HideCastRestore", { count: restoreCount }) : t("HideCastHide"),
      icon: `fa-solid ${mode === "restore" ? ICON_RESTORE : ICON_HIDE}`,
      button: true,
      visible: true,
      order: 101,
      onChange: (event) => this.onClick(event)
    };
  },

  // Same registration shape Cast & Scene uses for its Director button.
  register(controls) {
    if (!isGM() || !castAndSceneReady()) return;
    const tool = this.tool();
    if (Array.isArray(controls)) {
      const tokenControls = controls.find((control) => control.name === "token");
      if (!tokenControls?.tools) return;
      const tools = tokenControls.tools.filter((entry) => entry.name !== TOOL_NAME);
      const director = tools.findIndex((entry) => entry.name === DIRECTOR_TOOL);
      tools.splice(director >= 0 ? director + 1 : tools.length, 0, tool);
      tokenControls.tools = tools;
      return;
    }
    const tokenControls = controls?.tokens ?? controls?.token;
    if (!tokenControls) return;
    if (Array.isArray(tokenControls.tools)) {
      tokenControls.tools = tokenControls.tools.filter((entry) => entry.name !== TOOL_NAME);
      const director = tokenControls.tools.findIndex((entry) => entry.name === DIRECTOR_TOOL);
      tokenControls.tools.splice(director >= 0 ? director + 1 : tokenControls.tools.length, 0, tool);
    } else {
      tokenControls.tools ??= {};
      const directorOrder = Number(tokenControls.tools[DIRECTOR_TOOL]?.order);
      if (Number.isFinite(directorOrder)) tool.order = directorOrder + 0.5;
      tokenControls.tools[TOOL_NAME] = tool;
    }
  },

  onClick(event = null) {
    // Foundry can report one press through both onChange and the click
    // listener below (Cast & Scene guards its Director button the same way).
    const now = performance.now();
    if (now - this.lastClick < 150) return;
    this.lastClick = now;
    event?.preventDefault?.();
    void this.toggle();
  },

  async toggle() {
    if (!isGM()) return;
    if (!castAndSceneReady()) {
      ui.notifications.warn(t("RequiresCastAndScene"));
      return;
    }
    if (this.busy) return;
    this.busy = true;
    try {
      const mode = this.mode();
      if (mode === "hide") await this.hide();
      else if (mode === "restore") await this.restore();
      else ui.notifications.info(t("HideCastEmpty"));
    } finally {
      this.busy = false;
      this.refreshButton();
    }
  },

  async hide() {
    const state = globalThis.CastAndScene.getState();
    const portraits = foundry.utils.deepClone(state.portraits ?? []);
    if (!portraits.length) return;
    await game.settings.set(MODULE_ID, MEMORY_SETTING, {
      sceneId: activeSceneId(),
      portraits,
      spotlightCharacterId: state.spotlightCharacterId ?? null,
      hiddenAt: Date.now()
    });
    await globalThis.CastAndScene.hideAll();
  },

  async restore() {
    const memory = this.memory();
    if (!memory) return;
    const state = globalThis.CastAndScene.getState();
    state.portraits = foundry.utils.deepClone(memory.portraits);
    const ids = new Set(state.portraits.map((entry) => String(entry.characterId ?? entry.id)));
    state.spotlightCharacterId = ids.has(String(memory.spotlightCharacterId)) ? memory.spotlightCharacterId : null;
    this.restoring = true;
    try {
      const committed = await globalThis.CastAndScene.commitState(state);
      if (committed !== false) await game.settings.set(MODULE_ID, MEMORY_SETTING, {});
    } finally {
      this.restoring = false;
    }
  },

  // Characters shown by any other means make the remembered cast stale.
  onStageChanged(setting) {
    if (setting?.key !== STATE_KEY) return;
    this.refreshButton();
    if (!isGM() || this.restoring || this.busy) return;
    const activeGM = game.users?.activeGM;
    if (activeGM && activeGM.id !== game.user.id) return;
    if (!this.stagePortraits().length) return;
    let stored = null;
    try {
      stored = game.settings.get(MODULE_ID, MEMORY_SETTING);
    } catch (_error) {
      return;
    }
    if (Array.isArray(stored?.portraits) && stored.portraits.length) void game.settings.set(MODULE_ID, MEMORY_SETTING, {});
  },

  // Update the rendered button in place: icon and tooltip follow the stage
  // without re-rendering Foundry's whole toolbar.
  refreshButton() {
    if (!isGM()) return;
    const tool = this.tool();
    const icon = tool.icon.split(" ").pop();
    for (const button of document.querySelectorAll(`[data-tool="${TOOL_NAME}"]`)) {
      const target = button.querySelector("i") ?? button;
      target.classList.remove(ICON_HIDE, ICON_RESTORE);
      target.classList.add(icon);
      button.dataset.tooltip = tool.title;
      button.setAttribute("aria-label", tool.title);
      button.classList.toggle("cnsmf-hide-cast--restore", icon === ICON_RESTORE);
    }
  }
};

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, MEMORY_SETTING, {
    name: "Cast hidden with the Hide all button",
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: () => HideCast.refreshButton()
  });
  game.keybindings.register(MODULE_ID, "toggleHideCast", {
    name: "CNSMF.KeybindingHideCast",
    hint: "CNSMF.KeybindingHideCastHint",
    editable: [],
    restricted: true,
    repeat: false,
    onDown: () => {
      if (!isGM()) return false;
      void HideCast.toggle();
      return true;
    }
  });
});

Hooks.on("getSceneControlButtons", (controls) => HideCast.register(controls));

Hooks.once("ready", () => {
  if (!isGM() || !castAndSceneReady()) return;
  Hooks.on("updateSetting", (setting) => HideCast.onStageChanged(setting));
  Hooks.on("createSetting", (setting) => HideCast.onStageChanged(setting));
  Hooks.on("canvasReady", () => HideCast.refreshButton());
  Hooks.on("renderSceneControls", () => HideCast.refreshButton());
  document.addEventListener("click", (event) => {
    if (event.target.closest?.(`[data-tool="${TOOL_NAME}"]`)) HideCast.onClick(event);
  }, true);
  // Cast & Scene registers its Director button before this add-on loads, so
  // the toolbar may already be drawn without our button.
  if (!document.querySelector(`[data-tool="${TOOL_NAME}"]`)) ui.controls?.render?.({ reset: true });
  HideCast.refreshButton();

  const module = game.modules.get(MODULE_ID);
  if (module) module.api = { ...(module.api ?? {}), toggleHideCast: () => HideCast.toggle() };
});
