export class AwaitingStore {
  constructor(ttlMs = 60000) {
    this.ttlMs = ttlMs;
    this.items = new Map();
  }

  set(key, { resume, onExpire }) {
    this.clear(key);
    const timer = setTimeout(() => {
      const entry = this.items.get(key);
      if (!entry) return;
      this.items.delete(key);
      Promise.resolve(entry.onExpire?.()).catch(() => {});
    }, this.ttlMs);
    timer.unref?.();
    this.items.set(key, { resume, onExpire, timer });
  }

  has(key) {
    return this.items.has(key);
  }

  take(key) {
    const entry = this.items.get(key);
    if (!entry) return null;
    clearTimeout(entry.timer);
    this.items.delete(key);
    return entry;
  }

  clear(key) {
    const entry = this.items.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.items.delete(key);
  }
}
