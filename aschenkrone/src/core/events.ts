type Handler<T> = (payload: T) => void;

/** Small typed event bus. */
export class EventBus<M extends object> {
  private handlers = new Map<keyof M, Handler<unknown>[]>();

  on<K extends keyof M>(key: K, h: Handler<M[K]>): () => void {
    let list = this.handlers.get(key);
    if (!list) {
      list = [];
      this.handlers.set(key, list);
    }
    list.push(h as Handler<unknown>);
    return () => {
      const l = this.handlers.get(key);
      if (!l) return;
      const i = l.indexOf(h as Handler<unknown>);
      if (i >= 0) l.splice(i, 1);
    };
  }

  emit<K extends keyof M>(key: K, payload: M[K]): void {
    const list = this.handlers.get(key);
    if (!list) return;
    for (let i = 0; i < list.length; i++) list[i](payload);
  }

  clear(): void {
    this.handlers.clear();
  }
}
