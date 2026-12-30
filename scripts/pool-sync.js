// Keep Scene Presets up to date with the Character Pool (GM only)
// Cast & Scene copies a pool character into a preset, pictures and variants
// included, and never looks back at the original. Here, copies follow it:
// - A picture that changes in the pool changes in the copies and on the live
//   Stage. A copy that already used another picture is only changed after asking.
// - Variants added in the pool are added to the copies. Variants are only ever
//   added: none is removed, renamed or reordered, and the active one stays.
//   One the GM removed from a copy only comes back through the update commands.

import { enqueue } from "./write-queue.js";

const MODULE_ID = "cns-move-folders";
const CNS_ID = "cast-and-scene";
const POOL_KEY = `${CNS_ID}.characterPool`;
const MAX_QUICK_VARIANTS = 6;
const QUICK_MAIN = "__main__";

const t = (key, data = null) => data ? game.i18n.format(`CNSMF.${key}`, data) : game.i18n.localize(`CNSMF.${key}`);
const same = (a, b) => String(a) === String(b);
const plain = (value) => String(value ?? "").trim().toLowerCase();
const variantsOf = (character) => Array.isArray(character?.variants) ? character.variants.filter(Boolean) : [];

function readList(key) {
  try {
    const value = game.settings.get(CNS_ID, key);
    return Array.isArray(value) ? foundry.utils.deepClone(value) : [];
  } catch (_error) {
    return [];
  }
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = String(value ?? "");
  return node.innerHTML;
}

function variantById(character, id) {
  return variantsOf(character).find((variant) => same(variant.id, id)) ?? null;
}

function displayImage(character, variantId = character?.activeVariantId) {
  return variantById(character, variantId)?.image || character?.image || "";
}

// Cast & Scene 1.1 added six Quick Variant slots per preset character; 1.0 lists
// every variant in Quick Access by itself.
function hasQuickVariants() {
  const [major, minor] = String(game.modules.get(CNS_ID)?.version ?? "").split(".").map(Number);
  return !(major === 1 && minor === 0);
}

// Offer new variants in free Quick Variant slots; chosen ones keep their place.
function offerInQuickAccess(copy, added) {
  if (!hasQuickVariants()) return;
  const slots = (Array.isArray(copy.quickVariantIds) ? copy.quickVariantIds : []).slice(0, MAX_QUICK_VARIANTS).map((id) => id || null);
  // Without the main picture among them, there would be no way back to it.
  const queue = slots.some(Boolean) ? [] : [QUICK_MAIN];
  queue.push(...added.map((variant) => String(variant.id)));
  for (const id of queue) {
    if (slots.some((slot) => slot !== null && same(slot, id))) continue;
    const free = slots.indexOf(null);
    if (free >= 0) slots[free] = id;
    else if (slots.length < MAX_QUICK_VARIANTS) slots.push(id);
  }
  copy.quickVariantIds = slots;
}

// Variants of the pool character a copy does not have. One the GM already added
// to the copy by hand counts as present.
function missingVariants(copy, variants) {
  const present = variantsOf(copy);
  return variants.filter((variant) => variant?.id && variant.name && variant.image && !present.some((entry) =>
    same(entry.id, variant.id) || entry.image === variant.image || plain(entry.name) === plain(variant.name)));
}

export const PoolSync = {
  pool: [],

  activate() {
    this.pool = readList("characterPool");
    const onSetting = (setting, userId) => {
      if (setting?.key !== POOL_KEY) return;
      const before = this.pool;
      this.pool = readList("characterPool");
      // Every GM keeps track, but only the one who made the edit writes.
      if (userId && userId !== game.user.id) return;
      void this.onPoolChanged(before, this.pool);
    };
    Hooks.on("updateSetting", (setting, _changes, _options, userId) => onSetting(setting, userId));
    Hooks.on("createSetting", (setting, _options, userId) => onSetting(setting, userId));
  },

  // What an edit changed: [{ source, slots, variants }]. A slot is a picture that
  // differs from before (variantId null for the main one), variants are new ones.
  changes(before, after) {
    const changes = [];
    for (const source of after) {
      const old = before.find((entry) => entry && same(entry.id, source?.id));
      if (!old) continue;
      const slots = [];
      const variants = [];
      if (source.image && old.image !== source.image) slots.push({ variantId: null, from: old.image, to: source.image });
      for (const variant of variantsOf(source)) {
        const oldVariant = variantById(old, variant.id);
        if (!oldVariant) variants.push(variant);
        else if (variant.image && oldVariant.image !== variant.image) slots.push({ variantId: variant.id, from: oldVariant.image, to: variant.image });
      }
      if (slots.length || variants.length) changes.push({ source, slots, variants });
    }
    return changes;
  },

  async onPoolChanged(before, after) {
    const changes = this.changes(before, after);
    if (!changes.length) return;
    this.report(await this.write(changes));
    for (const change of changes) await this.askAboutPictures(change, "ImagesDifferConfirm");
  },

  report(count) {
    if (count) ui.notifications.info(t("PresetsUpdated", { count }));
  },

  everythingOf(source) {
    const variants = variantsOf(source);
    const slots = [{ variantId: null, to: source.image }, ...variants.map((variant) => ({ variantId: variant.id, to: variant.image }))];
    return { source, variants, slots: slots.filter((slot) => slot.to) };
  },

  // From the pool character's context menu: bring all its copies up to date.
  async updateCopies(characterId) {
    const source = readList("characterPool").find((entry) => entry && same(entry.id, characterId));
    if (!source) return;
    const change = this.everythingOf(source);
    const added = await this.write([{ ...change, slots: [] }]);
    this.report(added);
    const asked = await this.askAboutPictures(change, "ImagesUpdateConfirm");
    if (!added && !asked) ui.notifications.info(t("PresetsUpToDate", { name: source.name }));
  },

  // From the Character Pool's toolbar: add missing variants for every character.
  async addAllMissingVariants() {
    const changes = readList("characterPool").filter(Boolean).map((source) => ({ source, slots: [], variants: variantsOf(source) }));
    const library = readList("characterLibrary");
    const names = new Set();
    let count = 0;
    this.eachCopy(library, changes, (copy, change) => {
      if (!missingVariants(copy, change.variants).length) return;
      names.add(String(change.source.name));
      count++;
    });
    if (!count) {
      ui.notifications.info(t("VariantsUpToDate"));
      return;
    }
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("VariantsAdd") },
      content: `<p>${t("VariantsAddConfirm", { count, names: [...names].map(escapeHtml).join(", ") })}</p>`,
      rejectClose: false
    });
    if (confirmed) this.report(await this.write(changes));
  },

  // Returns whether there was anything to ask about.
  async askAboutPictures(change, message) {
    const copies = new Set();
    this.eachPicture(readList("characterLibrary"), [change], (copy, holder, slot) => {
      if (holder.image !== slot.to) copies.add(copy.id);
    });
    if (!copies.size) return false;
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("PresetsUpdate") },
      content: `<p>${t(message, { name: escapeHtml(change.source.name), count: copies.size })}</p>`,
      rejectClose: false
    });
    if (confirmed) this.report(await this.write([{ ...change, variants: [] }], { force: true }));
    return true;
  },

  eachCopy(library, changes, callback) {
    for (const change of changes) {
      for (const copy of library) if (copy?.sourceId && same(copy.sourceId, change.source.id)) callback(copy, change);
    }
  },

  eachPicture(library, changes, callback) {
    this.eachCopy(library, changes, (copy, { slots }) => {
      for (const slot of slots) {
        const holder = slot.variantId === null ? copy : variantById(copy, slot.variantId);
        if (holder) callback(copy, holder, slot);
      }
    });
  },

  // Applies the changes in one write. Returns the number of copies changed.
  write(changes, { force = false } = {}) {
    return enqueue(async () => {
      const library = readList("characterLibrary");
      const originals = new Map();
      const keepOriginal = (copy) => {
        if (!originals.has(String(copy.id))) originals.set(String(copy.id), foundry.utils.deepClone(copy));
      };
      this.eachPicture(library, changes, (copy, holder, slot) => {
        if (holder.image === slot.to || (!force && holder.image !== slot.from)) return;
        keepOriginal(copy);
        holder.image = slot.to;
      });
      this.eachCopy(library, changes, (copy, { variants }) => {
        const added = missingVariants(copy, variants);
        if (!added.length) return;
        keepOriginal(copy);
        copy.variants = [...variantsOf(copy), ...foundry.utils.deepClone(added)];
        offerInQuickAccess(copy, added);
      });
      if (!originals.size) return 0;
      await game.settings.set(CNS_ID, "characterLibrary", library);

      // Characters on stage right now carry their own copy of all this.
      const state = globalThis.CastAndScene.getState();
      for (const portrait of state.portraits) {
        const id = String(portrait.characterId ?? portrait.id);
        const old = originals.get(id);
        if (!old) continue;
        const copy = library.find((entry) => entry && same(entry.id, id));
        if (portrait.image === displayImage(old, portrait.activeVariantId)) portrait.image = displayImage(copy, portrait.activeVariantId);
        portrait.variants = foundry.utils.deepClone(variantsOf(copy));
        if (copy.quickVariantIds) portrait.quickVariantIds = [...copy.quickVariantIds];
      }
      // Also redraws the Director's list and Quick Access.
      await globalThis.CastAndScene.commitState(state);
      return originals.size;
    }).catch((error) => {
      console.error(`${MODULE_ID} | Could not update the scene presets`, error);
      ui.notifications.error(t("PresetsUpdateFailed"));
      return 0;
    });
  }
};
