/* ==========================================================================
   inventory.js – the 9-slot hotbar for Creative (infinite blocks) and
                  Survival (blocks must be collected first) modes
   ========================================================================== */
'use strict';

const STACK_SIZE = 64;

class Inventory {
  constructor() {
    this.mode = 'creative';
    this.selected = 0;
    this.creative = CREATIVE_HOTBAR.map((id) => ({ id, count: Infinity }));
    this.survival = new Array(HOTBAR_SIZE).fill(null);
    this.onChange = null;
  }

  get isCreative() { return this.mode === 'creative'; }
  get slots() { return this.isCreative ? this.creative : this.survival; }
  get selectedSlot() { return this.slots[this.selected]; }

  /** Block ID that would be placed, or null if the selected slot is empty. */
  get selectedBlock() {
    const slot = this.selectedSlot;
    return slot && slot.count > 0 ? slot.id : null;
  }

  changed() {
    if (this.onChange) this.onChange();
  }

  setMode(mode) {
    this.mode = mode === 'survival' ? 'survival' : 'creative';
    this.changed();
  }

  select(index) {
    this.selected = ((index % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    this.changed();
  }

  cycle(delta) {
    this.select(this.selected + delta);
  }

  /** Use up one of the selected block (Survival only). */
  consumeSelected() {
    if (this.isCreative) return;
    const slot = this.selectedSlot;
    if (!slot) return;
    slot.count--;
    if (slot.count <= 0) this.survival[this.selected] = null;
    this.changed();
  }

  /** Add a collected block (Survival). Returns false if the hotbar is full. */
  add(id) {
    if (this.isCreative) return true;
    let slot = this.survival.find((s) => s && s.id === id && s.count < STACK_SIZE);
    if (slot) {
      slot.count++;
    } else {
      const empty = this.survival.indexOf(null);
      if (empty < 0) return false;
      this.survival[empty] = { id, count: 1 };
    }
    this.changed();
    return true;
  }

  /** Middle-click "pick block": select it, or put it in the current slot. */
  pick(id) {
    if (!BLOCK_DEFS[id]) return false;
    const index = this.slots.findIndex((s) => s && s.id === id);
    if (index >= 0) {
      this.select(index);
      return true;
    }
    this.creative[this.selected] = { id, count: Infinity };
    if (!this.isCreative) {
      this.survival[this.selected] = { id, count: STACK_SIZE };
    }
    this.changed();
    return true;
  }

  /** Assigns any catalog block ID directly into a specific 9-slot Build Hotbar slot (0..8). */
  setSlotBlock(slotIndex, blockId) {
    if (!BLOCK_DEFS[blockId]) return false;
    const idx = ((slotIndex % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    this.creative[idx] = { id: blockId, count: Infinity };
    if (!this.isCreative) {
      this.survival[idx] = { id: blockId, count: STACK_SIZE };
    }
    this.select(idx);
    return true;
  }

  serialize() {
    return {
      mode: this.mode,
      selected: this.selected,
      creative: this.creative.map((s) => s.id),
      survival: this.survival.map((s) => (s ? [s.id, s.count] : null)),
    };
  }

  deserialize(data) {
    if (!data) return;
    const valid = (id) => !!BLOCK_DEFS[id];
    if (Array.isArray(data.creative) && data.creative.length === HOTBAR_SIZE) {
      this.creative = data.creative.map((id, i) => ({ id: valid(id) ? id : CREATIVE_HOTBAR[i], count: Infinity }));
    }
    if (Array.isArray(data.survival) && data.survival.length === HOTBAR_SIZE) {
      this.survival = data.survival.map((s) => (s && valid(s[0]) && s[1] > 0 ? { id: s[0], count: Math.min(s[1], STACK_SIZE) } : null));
    }
    this.selected = Number.isInteger(data.selected) ? data.selected % HOTBAR_SIZE : 0;
    this.setMode(data.mode);
  }
}
