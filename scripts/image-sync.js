// Keep pictures in Scene Presets up to date with the Character Pool (GM only)
// Cast & Scene copies a pool character into a preset, pictures included, and
// never looks back at the original. When a pool character's picture (or one of
// its variants' pictures) changes, the copies and the live Stage follow. A copy
// whose picture was already different from the original is only changed after
// asking, since the GM may have picked that picture for the preset on purpose.

const CNS_ID = "cast-and-scene";
const POOL_KEY = `${CNS_ID}.characterPool`;

const t = (key, data = null) => data ? game.i18n.format(`CNSMF.${key}`, data) : game.i18n.localize(`CNSMF.${key}`);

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
  return (character?.variants ?? []).find((variant) => String(variant?.id) === String(id)) ?? null;
}

function displayImage(character, variantId = character?.activeVariantId) {
  return variantById(character, variantId)?.image || character?.image || "";
}

export const ImageSync = {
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

  // Pictures of pool characters that differ from before: [{ source, slots }],
  // where a slot is the main picture (variantId null) or an existing variant.
  changedPictures(before, after) {
    const changes = [];
    for (const source of after) {
      const old = before.find((entry) => String(entry?.id) === String(source?.id));
      if (!old) continue;
      const slots = [];
      if (source.image && old.image !== source.image) slots.push({ variantId: null, from: old.image, to: source.image });
      for (const variant of source.variants ?? []) {
        const oldVariant = variantById(old, variant?.id);
        if (oldVariant && variant.image && oldVariant.image !== variant.image) {
          slots.push({ variantId: variant.id, from: oldVariant.image, to: variant.image });
        }
      }
      if (slots.length) changes.push({ source, slots });
    }
    return changes;
  },

  async onPoolChanged(before, after) {
    const changes = this.changedPictures(before, after);
    if (!changes.length) return;
    const updated = await this.write(changes);
    if (updated) ui.notifications.info(t("ImagesUpdated", { count: updated }));
    for (const change of changes) {
      const count = this.differing([change]).size;
      if (count) await this.askAndForce(change, count, "ImagesDifferConfirm");
    }
  },

  // From the pool character's context menu: bring all copies up to date.
  async updateCopies(characterId) {
    const source = readList("characterPool").find((entry) => String(entry?.id) === String(characterId));
    if (!source) return;
    const slots = [{ variantId: null, to: source.image }, ...(source.variants ?? []).map((variant) => ({ variantId: variant.id, to: variant.image }))]
      .filter((slot) => slot.to);
    const change = { source, slots };
    const count = this.differing([change]).size;
    if (!count) {
      ui.notifications.info(t("ImagesUpToDate", { name: source.name }));
      return;
    }
    await this.askAndForce(change, count, "ImagesUpdateConfirm");
  },

  async askAndForce(change, count, message) {
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("ImagesUpdate") },
      content: `<p>${t(message, { name: escapeHtml(change.source.name), count })}</p>`,
      rejectClose: false
    });
    if (!confirmed) return;
    const updated = await this.write([change], { force: true });
    if (updated) ui.notifications.info(t("ImagesUpdated", { count: updated }));
  },

  // Calls back for every picture in the presets that belongs to a change.
  eachSlot(library, changes, callback) {
    for (const { source, slots } of changes) {
      for (const copy of library) {
        if (String(copy?.sourceId) !== String(source.id)) continue;
        for (const slot of slots) {
          const holder = slot.variantId === null ? copy : variantById(copy, slot.variantId);
          if (holder) callback(copy, holder, slot);
        }
      }
    }
  },

  differing(changes) {
    const copies = new Set();
    this.eachSlot(readList("characterLibrary"), changes, (copy, holder, slot) => {
      if (holder.image !== slot.to) copies.add(copy.id);
    });
    return copies;
  },

  // Returns the number of preset copies changed.
  async write(changes, { force = false } = {}) {
    const library = readList("characterLibrary");
    const originals = new Map();
    this.eachSlot(library, changes, (copy, holder, slot) => {
      if (holder.image === slot.to || (!force && holder.image !== slot.from)) return;
      if (!originals.has(String(copy.id))) originals.set(String(copy.id), foundry.utils.deepClone(copy));
      holder.image = slot.to;
    });
    if (!originals.size) return 0;
    await game.settings.set(CNS_ID, "characterLibrary", library);

    // Characters on stage right now carry their own copy of the pictures.
    const state = globalThis.CastAndScene.getState();
    for (const portrait of state.portraits) {
      const id = String(portrait.characterId ?? portrait.id);
      const old = originals.get(id);
      if (!old) continue;
      const copy = library.find((entry) => String(entry.id) === id);
      if (portrait.image === displayImage(old, portrait.activeVariantId)) portrait.image = displayImage(copy, portrait.activeVariantId);
      portrait.variants = foundry.utils.deepClone(copy.variants ?? []);
    }
    // Also redraws the Director's list and Quick Access.
    await globalThis.CastAndScene.commitState(state);
    return originals.size;
  }
};
