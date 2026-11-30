export class CooldownStore {
  constructor() {
    this.until = new Map();
  }

  remaining(key) {
    const expires = this.until.get(key);
    if (!expires) return 0;
    const left = expires - Date.now();
    if (left <= 0) {
      this.until.delete(key);
      return 0;
    }
    return left;
  }

  start(key, seconds) {
    if (seconds > 0) this.until.set(key, Date.now() + seconds * 1000);
  }

  clear(key) {
    this.until.delete(key);
  }
}
