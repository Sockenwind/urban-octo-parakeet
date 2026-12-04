export interface DialogOption {
  label: string;
  action: () => void;
  /** keep the dialog open after choosing (e.g. "tell me more") */
  keep?: boolean;
}

export interface DialogContent {
  name: string;
  title?: string;
  text: string;
  options: DialogOption[];
}

/**
 * Conversation box at the bottom of the screen: speaker, one short text, numbered answers.
 * Answers are buttons (mouse, later gamepad focus) and keys 1–4 (handled by the app via `choose`).
 */
export class DialogPanel {
  readonly el: HTMLDivElement;
  open = false;
  private content: DialogContent | null = null;
  onClose: (() => void) | null = null;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'dialog ui-block';
    this.el.style.display = 'none';
  }

  show(c: DialogContent): void {
    this.content = c;
    this.open = true;
    this.el.style.display = 'block';
    const opts = c.options.map((o, i) => `<button class="dlg-opt" data-i="${i}"><b>${i + 1}</b> ${o.label}</button>`).join('');
    this.el.innerHTML = `<div class="dlg-head"><span class="dlg-name">${c.name}</span>${c.title ? `<span class="dlg-title">${c.title}</span>` : ''}</div>
      <p class="dlg-text">${c.text}</p><div class="dlg-opts">${opts}</div>`;
    this.el.querySelectorAll<HTMLButtonElement>('.dlg-opt').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.choose(Number(b.dataset.i));
      }),
    );
  }

  /** Replace only the text (answers stay). */
  say(text: string): void {
    const p = this.el.querySelector('.dlg-text');
    if (p) p.textContent = text;
  }

  choose(i: number): void {
    const o = this.content?.options[i];
    if (!o) return;
    if (!o.keep) this.hide();
    o.action();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.content = null;
    this.el.style.display = 'none';
    this.onClose?.();
  }
}
