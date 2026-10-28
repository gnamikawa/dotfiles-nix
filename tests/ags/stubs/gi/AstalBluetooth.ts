export const fakeBluetooth = {
  powered: true,
  toggles: 0,
  get_is_powered() {
    return this.powered;
  },
  toggle() {
    this.powered = !this.powered;
    this.toggles += 1;
  },
};

export default {
  get_default: () => fakeBluetooth,
};
