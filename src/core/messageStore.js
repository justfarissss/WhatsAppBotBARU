export class MessageStore {
  constructor(limit = 1000) {
    this.limit = limit;
    this.items = new Map();
  }

  remember(sent) {
    const id = sent?.key?.id;
    if (!id) return;
    this.items.set(id, sent.message);
    if (this.items.size > this.limit) {
      this.items.delete(this.items.keys().next().value);
    }
  }

  has(id) {
    return this.items.has(id);
  }

  get(id) {
    return this.items.get(id);
  }
}
