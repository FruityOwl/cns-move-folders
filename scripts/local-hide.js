// Hide for me (GM only)
// A Quick Access button next to "Hide all" and "Show names" that hides the
// Cast & Scene Stage on this GM's screen only, so the map and notes underneath
// can be read. Players, other GMs and Streamer clients keep seeing the
// characters: nothing is saved or sent. The Stage is hidden with inline styles
// on this page only, so no stylesheet (cached or from another module) can
// override it. It shows again while Move mode is on or a character is being
// edited, and after a reload.

const MODULE_ID = "cns-move-folders";
const CNS_ID = "cast-and-scene";
const BODY_CLASS = "cnsmf-local-hide";
const BUTTON_CLASS = "cnsmf-palette-local-hide";
const HIDDEN_ATTRIBUTE = "data-cnsmf-local-hidden";

const t = (key) => game.i18n.localize(`CNSMF.${key}`);
const isGM = () => Boolean(game.user?.isGM);

const LocalHide = {
  hidden: false,
  stage: null,
  stageObserver: null,

  set(hidden = !this.hidden) {
    this.hidden = Boolean(hidden) && isGM();
    document.body.classList.toggle(BODY_CLASS, this.hidden);
    this.apply();
    this.sync();
    return this.hidden;
  },

  // Cast & Scene only ever writes `display` and CSS variables on the Stage
  // element, so `visibility` and `opacity` here are ours alone.
  apply() {
    const stage = document.getElementById("fvn-stage");
    if (stage !== this.stage) this.watchStage(stage);
    if (!stage) return;
    const editing = stage.classList.contains("cnsmf-moving") || stage.querySelector(".fvn-stage__portrait-wrap--preview");
    const hide = this.hidden && !editing;
    if (hide === stage.hasAttribute(HIDDEN_ATTRIBUTE)) return;
    if (hide) {
      stage.style.setProperty("visibility", "hidden", "important");
      stage.style.setProperty("opacity", "0", "important");
      stage.setAttribute(HIDDEN_ATTRIBUTE, "");
    } else {
      stage.style.removeProperty("visibility");
      stage.style.removeProperty("opacity");
      stage.removeAttribute(HIDDEN_ATTRIBUTE);
    }
  },

  // Follow Move mode and the character editor's preview, and a re-created Stage.
  watchStage(stage) {
    this.stageObserver?.disconnect();
    this.stage = stage;
    if (!stage) return;
    this.stageObserver ??= new MutationObserver(() => this.apply());
    this.stageObserver.observe(stage, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
  },

  // Put the button last in Quick Access' row with "Hide all" and "Show names".
  attach() {
    const row = document.querySelector("#fvn-scene-palette .fvn-scene-palette__utility-row");
    if (!row || row.querySelector(`.${BUTTON_CLASS}`)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = BUTTON_CLASS;
    button.innerHTML = `<i class="fa-solid fa-user-secret"></i><span></span>`;
    button.addEventListener("click", () => this.set());
    row.appendChild(button);
    row.classList.add("cnsmf-utility-row--three");
    this.sync();
  },

  sync() {
    for (const button of document.querySelectorAll(`.${BUTTON_CLASS}`)) {
      button.classList.toggle("is-active", this.hidden);
      button.setAttribute("aria-pressed", String(this.hidden));
      button.title = t(this.hidden ? "LocalHideTooltipOn" : "LocalHideTooltip");
      const label = button.querySelector("span");
      if (label) label.textContent = t(this.hidden ? "LocalHideOn" : "LocalHide");
    }
  }
};

Hooks.once("init", () => {
  game.keybindings.register(MODULE_ID, "toggleLocalHide", {
    name: "CNSMF.KeybindingLocalHide",
    hint: "CNSMF.KeybindingLocalHideHint",
    editable: [],
    restricted: true,
    repeat: false,
    onDown: () => {
      if (!isGM()) return false;
      LocalHide.set();
      return true;
    }
  });
});

Hooks.once("ready", () => {
  if (!isGM() || !game.modules?.get(CNS_ID)?.active) return;
  // Cast & Scene appends Quick Access and the Stage to <body> when they first render.
  new MutationObserver(() => {
    LocalHide.attach();
    LocalHide.apply();
  }).observe(document.body, { childList: true });
  LocalHide.attach();
  LocalHide.apply();
  const module = game.modules.get(MODULE_ID);
  if (module) {
    module.api = {
      ...(module.api ?? {}),
      toggleLocalHide: (force = null) => LocalHide.set(force === null ? !LocalHide.hidden : Boolean(force))
    };
  }
});
