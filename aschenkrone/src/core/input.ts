/** Raw mouse/keyboard state. Edge-triggered presses are collected until `endFrame()`. */
export class Input {
  mouseX = 0;
  mouseY = 0;
  left = false;
  right = false;
  leftPressed = false;
  rightPressed = false;
  wheel = 0;
  readonly down = new Set<string>();
  private pressed = new Set<string>();
  /** True when the pointer is over an interactive UI element (inventory, buttons ...). */
  overUi = false;

  constructor(private readonly target: HTMLElement) {
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.overUi = isUiElement(e.target);
    });
    window.addEventListener('mousedown', (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.overUi = isUiElement(e.target);
      if (this.overUi) return;
      if (e.button === 0) {
        this.left = true;
        this.leftPressed = true;
      } else if (e.button === 2) {
        this.right = true;
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.left = false;
      else if (e.button === 2) this.right = false;
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (isUiElement(e.target)) return;
        this.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
    window.addEventListener('keydown', (e) => {
      const k = normKey(e);
      if (['Tab', 'Space', 'AltLeft', 'AltRight', 'KeyQ'].includes(k) || k.startsWith('Digit')) e.preventDefault();
      if (!this.down.has(k)) this.pressed.add(k);
      this.down.add(k);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(normKey(e));
    });
    window.addEventListener('blur', () => {
      this.down.clear();
      this.left = false;
      this.right = false;
    });
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  get shift(): boolean {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  get alt(): boolean {
    return this.down.has('AltLeft') || this.down.has('AltRight');
  }

  endFrame(): void {
    this.pressed.clear();
    this.leftPressed = false;
    this.rightPressed = false;
    this.wheel = 0;
  }

  get element(): HTMLElement {
    return this.target;
  }
}

function normKey(e: KeyboardEvent): string {
  return e.code || e.key;
}

function isUiElement(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return false;
  return !!t.closest('.ui-block');
}
