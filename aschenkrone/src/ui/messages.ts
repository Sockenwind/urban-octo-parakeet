/** Centre-screen messages: short info lines and big announcements. */
export class Messages {
  readonly el: HTMLDivElement;
  private big: HTMLDivElement;
  private bigT = 0;
  private last = new Map<string, number>();

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'msg-layer';
    this.big = document.createElement('div');
    this.big.className = 'msg-big';
    this.el.appendChild(this.big);
  }

  show(text: string, kind: 'info' | 'warn' | 'big' = 'info', now = performance.now()): void {
    if (kind === 'big') {
      this.big.textContent = text;
      this.big.classList.remove('show');
      void this.big.offsetWidth;
      this.big.classList.add('show');
      this.bigT = 3.2;
      return;
    }
    const prev = this.last.get(text) ?? -1e9;
    if (now - prev < 1500) return;
    this.last.set(text, now);
    const d = document.createElement('div');
    d.className = 'msg ' + kind;
    d.textContent = text;
    this.el.appendChild(d);
    setTimeout(() => d.classList.add('fade'), 1800);
    setTimeout(() => d.remove(), 2600);
    const items = this.el.querySelectorAll('.msg');
    if (items.length > 4) items[0].remove();
  }

  update(dt: number): void {
    if (this.bigT > 0) {
      this.bigT -= dt;
      if (this.bigT <= 0) this.big.classList.remove('show');
    }
  }
}
