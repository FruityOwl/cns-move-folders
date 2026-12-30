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

// Characters the GM is dragging, or has let go of while the save is still on its
// way: portrait id -> { x, y, drop, scale, headDistance }. Until Cast & Scene's
// saved state catches up, they stay exactly where they were put on this screen.
export const placements = new Map();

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

function setStyle(element, property, value) {
  if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
}

// Same placement Cast & Scene gives a portrait and its name, from a held
// placement instead of the saved state.
export function applyPlacement(stage, wrap, label, placement) {
  const { x, y, drop, scale, headDistance } = placement;
  setStyle(wrap, "left", `${x * 100}%`);
  setStyle(wrap, "top", `${y * 100}%`);
  setStyle(wrap, "--fvn-character-scale", String(scale));
  setDrop(wrap, label, drop);
  if (!label) return;
  if (!label.closest(".fvn-stage__names--floating")) {
    setStyle(label, "left", `${x * 100}%`);
    setStyle(label, "top", headDistance ? `calc(${y * 100}% - ${headDistance * scale}px)` : `${y * 100}%`);
    return;
  }
  const image = wrap.querySelector(".fvn-stage__portrait");
  const stageRect = stage.getBoundingClientRect();
  const imageRect = image?.getBoundingClientRect();
  if (!imageRect?.height || !image.offsetHeight || !stageRect.width) return;
  const halfWidth = Math.min(label.offsetWidth / 2, Math.max(0, stageRect.width / 2 - 4));
  const height = Math.min(label.offsetHeight, Math.max(0, stageRect.height - 12));
  const centerX = imageRect.left + imageRect.width / 2 - stageRect.left;
  const bottom = imageRect.bottom - headDistance * imageRect.height / image.offsetHeight - stageRect.top;
  setStyle(label, "left", `${Math.max(halfWidth + 4, Math.min(stageRect.width - halfWidth - 4, centerX))}px`);
  setStyle(label, "top", `${Math.max(height + 12, Math.min(stageRect.height, bottom))}px`);
}

// How far above the feet Cast & Scene put the name, in unscaled portrait px
// (0 for names at the base).
export function measureHeadDistance(stage, wrap, label, scale) {
  if (!label) return 0;
  try {
    if (game.settings.get(CNS_ID, "namePosition") !== "head") return 0;
  } catch (_error) {
    return 0;
  }
  if (!label.closest(".fvn-stage__names--floating")) {
    return (Number.parseFloat(label.style.top.match(/-\s*([\d.]+)px/)?.[1]) || 0) / scale;
  }
  const image = wrap.querySelector(".fvn-stage__portrait");
  const imageRect = image?.getBoundingClientRect();
  if (!imageRect?.height) return 0;
  const above = imageRect.bottom - stage.getBoundingClientRect().top - (Number.parseFloat(label.style.top) || 0);
  return Math.max(0, above * image.offsetHeight / imageRect.height);
}

export function labelOf(stage, wrap) {
  return stage.querySelector(`.fvn-stage__nameplate[data-nameplate-id="${CSS.escape(wrap.dataset.portraitId ?? "")}"]`);
}

// Cast & Scene redraws every character from the saved state whenever anything on
// stage changes. Put held ones back at once, before that can be seen.
export function holdPlacements(stage) {
  for (const [id, placement] of placements) {
    const wrap = stage.querySelector(`.fvn-stage__portrait-wrap[data-portrait-id="${CSS.escape(id)}"]`);
    if (wrap && !wrap.matches(".fvn-stage__portrait-wrap--exiting, .fvn-stage__portrait-wrap--preview")) {
      applyPlacement(stage, wrap, labelOf(stage, wrap), placement);
    }
  }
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
  holdPlacements(stage);
  for (const wrap of stage.querySelectorAll(".fvn-stage__portrait-wrap")) {
    if (wrap.classList.contains("fvn-stage__portrait-wrap--exiting")) continue;
    const label = labelOf(stage, wrap);
    if (placements.has(wrap.dataset.portraitId)) continue;
    let character;
    if (wrap.classList.contains("fvn-stage__portrait-wrap--preview")) {
      library ??= game.settings.get(CNS_ID, "characterLibrary");
      character = Array.isArray(library) ? library.find((entry) => String(entry?.id) === wrap.dataset.characterId) : null;
    } else {
      character = portraits.find((entry) => String(entry?.id) === wrap.dataset.portraitId);
    }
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
