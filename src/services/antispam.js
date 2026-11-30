// Mendeteksi user yang mengirim pesan/command terlalu cepat di dalam grup.
// User yang terdeteksi spam tidak mendapat XP sama sekali.
export class SpamGuard {
  constructor({ windowMs = 10000, maxMessages = 4 } = {}) {
    this.windowMs = windowMs;
    this.maxMessages = maxMessages;
    this.hits = new Map();
  }

  mark(chatId, userId) {
    const key = `${chatId}:${userId}`;
    const now = Date.now();
    const recent = (this.hits.get(key) || []).filter((time) => now - time < this.windowMs);
    recent.push(now);
    this.hits.set(key, recent);
    return recent.length > this.maxMessages;
  }

  clear(chatId, userId) {
    this.hits.delete(`${chatId}:${userId}`);
  }
}
