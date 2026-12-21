/** A local clock. Never change the speed of the world left behind. */
export class LineClock {
  private rate = 1;
  private stopped = false;
  private pause = document.createElement("button");
  private speed = document.createElement("button");
  constructor(root: HTMLElement) {
    this.pause.className = this.speed.className = "line-tempo";
    this.pause.onclick = () => {
      this.stopped = !this.stopped;
      this.paint();
    };
    this.speed.onclick = () => {
      this.rate = this.rate === 2 ? 0.5 : this.rate * 2;
      this.stopped = false;
      this.paint();
    };
    this.paint();
    root.querySelector(".line-clock-row")!.append(this.pause, this.speed);
  }
  private paint() {
    this.pause.textContent = this.stopped ? "▶" : "Ⅱ";
    this.pause.setAttribute("aria-label", this.stopped ? "Resume" : "Pause");
    this.speed.textContent = this.rate === 0.5 ? "½×" : this.rate + "×";
    this.speed.setAttribute("aria-label", "Speed " + this.rate + "×. Tap to change speed");
    this.speed.title = "Cycle through half, normal and double speed";
    this.pause.setAttribute("aria-pressed", String(this.stopped));
  }
  resume() {
    this.stopped = false;
    this.paint();
  }
  reset() {
    this.stopped = false;
    this.rate = 1;
    this.paint();
  }
  get scale() {
    return this.stopped ? 0 : this.rate;
  }
}

/** Advance only at a year boundary. The worker still simulates every year. */
export function yearPace(card: HTMLElement) {
  let delay = 0,
    paused = false;
  const row = document.createElement("div");
  row.className = "line-year-pace";
  const buttons = ["Pause", "Slow", "Normal", "Fast"].map((word, i) => {
    const b = document.createElement("button");
    b.textContent = word;
    b.onclick = () => {
      if (i === 0) paused = !paused;
      else {
        paused = false;
        delay = [0, 1400, 550, 0][i]!;
      }
      paint();
    };
    row.append(b);
    return b;
  });
  function paint() {
    buttons[0]!.textContent = paused ? "Resume" : "Pause";
    buttons.forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        String(paused ? i === 0 : i > 0 && delay === [0, 1400, 550, 0][i]),
      ),
    );
  }
  paint();
  card.querySelector("p")!.after(row);
  return async (stop: () => boolean) => {
    const start = performance.now();
    while (paused || performance.now() - start < delay) {
      if (!card.isConnected) return false;
      if (stop()) return false;
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    return !stop();
  };
}
