/**
 * Fixed-timestep loop: the simulation always advances in steps of `step` seconds,
 * rendering happens once per animation frame with an interpolation factor.
 */
export class FixedLoop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;

  constructor(
    readonly step: number,
    private readonly update: (dt: number) => void,
    private readonly render: (alpha: number, frameDt: number) => void,
    private readonly maxSteps = 5,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const frameDt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      this.acc += frameDt;
      let steps = 0;
      while (this.acc >= this.step && steps < this.maxSteps) {
        this.update(this.step);
        this.acc -= this.step;
        steps++;
      }
      if (steps >= this.maxSteps) this.acc = 0;
      this.render(this.acc / this.step, frameDt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
