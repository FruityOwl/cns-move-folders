// Characters lowered below the Stage's bottom edge
// Cast & Scene limits a character's Y to 0-100 %, so its feet can never go below
// the visible edge. The part beyond 100 % is kept in a field of our own on the
// Scene Preset character and its Stage portrait (Cast & Scene carries unknown
// fields along when it saves, shows or duplicates a character) and applied on
// every client as a CSS offset. It is measured in Stage heights as the GM sees
// them and shrinks with the portraits on narrower screens, so heads the GM
// lined up stay lined up everywhere.

const CNS_ID = "cast-and-scene";

export const DROP_FIELD = "cnsmfDrop";
const MAX_DROP = 3;

export function dropOf(character) {
  return Math.min(MAX_DROP, Math.max(0, Number(character?.[DROP_FIELD]) || 0));
}

function setNumber(element, name, value) {
  const text = String(Math.round(value * 10000) / 10000);
  if ((element.style.getPropertyValue(name) || "0") !== text) element.style.setProperty(name, text);
}

// Height a drop of 1 stands for, as a share of this client's Stage height
// (see --cnsmf-drop-unit in styles/main.css).
export function dropUnitRatio(stage) {
  if (!stage?.classList.contains("cnsmf-composition")) return 1;
  const rect = stage.getBoundingClientRect();
  const aspect = Number.parseFloat(stage.style.getPropertyValue("--cnsmf-design-aspect"));
  if (!rect.width || !rect.height || !(aspect > 0)) return 1;
  return Math.min(1, rect.width / aspect / rect.height);
}

// Names at the base stay on the visible edge; names above the head follow the
// head. Floating names are placed by Cast & Scene from the portrait's real
// position, which already includes the drop.
export function setDrop(wrap, label, drop) {
  setNumber(wrap, "--cnsmf-drop", drop);
  if (!label) return;
  let aboveHead = false;
  try {
    aboveHead = game.settings.get(CNS_ID, "namePosition") === "head";
  } catch (_error) { /* Cast & Scene older than 1.2.0 has no such setting. */ }
  const follows = aboveHead && !label.closest(".fvn-stage__names--floating");
  setNumber(label, "--cnsmf-label-drop", follows ? drop : 0);
}

export function applyDrops(stage) {
  let state = null;
  let library = null;
  try {
    state = game.settings.get(CNS_ID, "stageState");
  } catch (_error) {
    return;
  }
  const portraits = Array.isArray(state?.portraits) ? state.portraits : [];
  for (const wrap of stage.querySelectorAll(".fvn-stage__portrait-wrap")) {
    // Move mode places the character being dragged; leaving ones stay put.
    if (wrap.matches(".cnsmf-dragging, .fvn-stage__portrait-wrap--exiting")) continue;
    let character;
    if (wrap.classList.contains("fvn-stage__portrait-wrap--preview")) {
      library ??= game.settings.get(CNS_ID, "characterLibrary");
      character = Array.isArray(library) ? library.find((entry) => String(entry?.id) === wrap.dataset.characterId) : null;
    } else {
      character = portraits.find((entry) => String(entry?.id) === wrap.dataset.portraitId);
    }
    const label = stage.querySelector(`.fvn-stage__nameplate[data-nameplate-id="${CSS.escape(wrap.dataset.portraitId ?? "")}"]`);
    setDrop(wrap, label, dropOf(character));
  }

  // Camera Focus aims at where Cast & Scene thinks the character stands.
  const world = stage.querySelector(".fvn-stage__camera-world");
  if (!world) return;
  const camera = state?.camera;
  const target = camera?.enabled && camera.targetPortraitId
    ? portraits.find((entry) => String(entry?.id) === String(camera.targetPortraitId))
    : null;
  const zoom = Number.parseFloat(world.style.getPropertyValue("--fvn-camera-zoom")) || 1;
  setNumber(world, "--cnsmf-camera-drop", target ? dropOf(target) * zoom : 0);
}
