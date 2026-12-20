// Hide for me (GM only)
// A Quick Access button next to "Hide all" and "Show names" that hides the
// Cast & Scene Stage on this GM's screen only, so the map and notes underneath
// can be read. Players, other GMs and Streamer clients keep seeing the
// characters: nothing is saved or sent, it is a class on this page's <body>.
// The Stage shows again while Move mode is on or a character is being edited,
// and after a reload.

const MODULE_ID = "cns-move-folders";
const CNS_ID = "cast-and-scene";
const BODY_CLASS = "cnsmf-local-hide";
const BUTTON_CLASS = "cnsmf-palette-local-hide";

const t = (key) => game.i18n.localize(`CNSMF.${key}`);
const isGM = () => Boolean(game.user?.isGM);

const LocalHide = {
  hidden: false,

  set(hidden = !this.hidden) {
    this.hidden = Boolean(hidden) && isGM();
    document.body.classList.toggle(BODY_CLASS, this.hidden);
    this.sync();
    return this.hidden;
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
  // Cast & Scene appends Quick Access to <body> when it first renders.
  new MutationObserver(() => LocalHide.attach()).observe(document.body, { childList: true });
  LocalHide.attach();
  const module = game.modules.get(MODULE_ID);
  if (module) {
    module.api = {
      ...(module.api ?? {}),
      toggleLocalHide: (force = null) => LocalHide.set(force === null ? !LocalHide.hidden : Boolean(force))
    };
  }
});
