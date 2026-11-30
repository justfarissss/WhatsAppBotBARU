export class CooldownStore {
  constructor() {
    this.until = new Map();
    // Satu pesan "masih cooldown" cukup dikirim sekali per user + command,
    // sampai cooldown tersebut berakhir. Mencegah spam balasan.
    this.notified = new Set();
  }

  remaining(key) {
    const expires = this.until.get(key);
    if (!expires) return 0;
    const left = expires - Date.now();
    if (left <= 0) {
      this.until.delete(key);
      this.notified.delete(key);
      return 0;
    }
    return left;
  }

  hasNotice(key) {
    return this.notified.has(key);
  }

  markNotice(key) {
    this.notified.add(key);
  }

  start(key, seconds) {
    this.notified.delete(key);
    if (seconds > 0) this.until.set(key, Date.now() + seconds * 1000);
  }

  clear(key) {
    this.until.delete(key);
    this.notified.delete(key);
  }
}
