import type { Point } from "./flow-models";

export interface Colors { ink: string; muted: string; grid: string; card: string; teal: string; red: string }
export interface Surface { context: CanvasRenderingContext2D; width: number; height: number; colors: Colors; font: string }
export interface Rect { left: number; top: number; width: number; height: number }
interface Domain { x: Point; y: Point }
interface Axes { x?: number[]; y?: number[]; xLabel?: string; yLabel?: string }

// Size the canvas for the device and read the theme colors from CSS.
export function surface(canvas: HTMLCanvasElement): Surface {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable");
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.lineCap = "round";
  context.lineJoin = "round";
  const css = getComputedStyle(canvas);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const font = token("--font-mono");
  context.font = `11px ${font}`;
  return {
    context, width, height, font,
    colors: {
      ink: token("--ink"), muted: token("--muted"), grid: token("--line"), card: token("--card"),
      teal: token("--flow-teal"), red: token("--flow-red"),
    },
  };
}

// A rectangle of the canvas with its own data coordinates.
export class Panel {
  readonly context: CanvasRenderingContext2D;
  readonly colors: Colors;
  readonly box: Rect;
  readonly domain: Domain;

  constructor(readonly surface: Surface, area: Rect, domain: Domain, mode: "stretch" | "equal" | "fill" = "stretch") {
    this.context = surface.context;
    this.colors = surface.colors;
    let { x, y } = domain;
    let { left, top, width, height } = area;
    const xRange = x[1] - x[0];
    const yRange = y[1] - y[0];
    if (mode === "fill") {
      // Keep the vertical range and widen the horizontal range to fill the area at equal units.
      const half = (yRange * width / height) / 2;
      const middle = (x[0] + x[1]) / 2;
      x = [middle - Math.max(half, xRange / 2), middle + Math.max(half, xRange / 2)];
      if (half < xRange / 2) y = [(y[0] + y[1]) / 2 - xRange * height / width / 2, (y[0] + y[1]) / 2 + xRange * height / width / 2];
    } else if (mode === "equal") {
      const scale = Math.min(width / xRange, height / yRange);
      left += (width - scale * xRange) / 2;
      top += (height - scale * yRange) / 2;
      width = scale * xRange;
      height = scale * yRange;
    }
    this.box = { left, top, width, height };
    this.domain = { x, y };
  }

  get right() { return this.box.left + this.box.width; }
  get bottom() { return this.box.top + this.box.height; }

  pixel([x, y]: Point): Point {
    const { x: [x0, x1], y: [y0, y1] } = this.domain;
    return [this.box.left + (x - x0) / (x1 - x0) * this.box.width, this.bottom - (y - y0) / (y1 - y0) * this.box.height];
  }

  data([px, py]: Point): Point {
    const { x: [x0, x1], y: [y0, y1] } = this.domain;
    return [x0 + (px - this.box.left) / this.box.width * (x1 - x0), y0 + (this.bottom - py) / this.box.height * (y1 - y0)];
  }

  contains([px, py]: Point) {
    return px >= this.box.left && px <= this.right && py >= this.box.top && py <= this.bottom;
  }

  scale() {
    return this.box.width / (this.domain.x[1] - this.domain.x[0]);
  }

  axes({ x = [], y = [], xLabel, yLabel }: Axes = {}, frame = true) {
    const ctx = this.context;
    const { left, top } = this.box;
    const { right, bottom, colors } = this;
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const tick of x) {
      const px = Math.round(this.pixel([tick, 0])[0]) + 0.5;
      ctx.moveTo(px, top);
      ctx.lineTo(px, bottom);
    }
    for (const tick of y) {
      const py = Math.round(this.pixel([0, tick])[1]) + 0.5;
      ctx.moveTo(left, py);
      ctx.lineTo(right, py);
    }
    ctx.stroke();
    if (frame) ctx.strokeRect(Math.round(left) + 0.5, Math.round(top) + 0.5, Math.round(right - left) - 1, Math.round(bottom - top) - 1);

    ctx.fillStyle = colors.muted;
    if (xLabel !== undefined) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const tick of x) ctx.fillText(format(tick), this.pixel([tick, 0])[0], bottom + 5);
      if (xLabel) ctx.fillText(xLabel, (left + right) / 2, bottom + 21);
    }
    if (yLabel !== undefined) {
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const tick of y) ctx.fillText(format(tick), left - 6, this.pixel([0, tick])[1]);
      if (yLabel) {
        ctx.save();
        ctx.translate(left - 30, (top + bottom) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "center";
        ctx.fillText(yLabel, 0, 0);
        ctx.restore();
      }
    }
  }

  clip(draw: () => void) {
    const ctx = this.context;
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.box.left, this.box.top, this.box.width, this.box.height);
    ctx.clip();
    draw();
    ctx.restore();
  }

  line(points: readonly Point[], color: string, { width = 2, dash = [] as number[], alpha = 1 } = {}) {
    const [first, ...rest] = points;
    if (!first) return;
    const ctx = this.context;
    ctx.beginPath();
    ctx.moveTo(...this.pixel(first));
    for (const point of rest) ctx.lineTo(...this.pixel(point));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  dot(point: Point, color: string, radius = 3, halo = 0) {
    const ctx = this.context;
    const [px, py] = this.pixel(point);
    if (halo) {
      ctx.fillStyle = this.colors.card;
      ctx.beginPath();
      ctx.arc(px, py, radius + halo, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Draw many same-colored dots in one path.
  dots(points: ArrayLike<number>, color: string, radius: number, alpha = 1, count = points.length / 2) {
    const ctx = this.context;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const [px, py] = this.pixel([points[2 * i]!, points[2 * i + 1]!]);
      ctx.moveTo(px + radius, py);
      ctx.arc(px, py, radius, 0, 2 * Math.PI);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ring(point: Point, color: string, radius: number, width = 1.5, dash: number[] = []) {
    const ctx = this.context;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(...this.pixel(point), radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  arrow(from: Point, to: Point, color: string, { width = 1.4, head = 7, alpha = 1 } = {}) {
    const ctx = this.context;
    const [ax, ay] = this.pixel(from);
    const [bx, by] = this.pixel(to);
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 1) return;
    const angle = Math.atan2(by - ay, bx - ax);
    const size = Math.min(head, 0.6 * length);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.moveTo(bx - size * Math.cos(angle - 0.5), by - size * Math.sin(angle - 0.5));
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - size * Math.cos(angle + 0.5), by - size * Math.sin(angle + 0.5));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  text(point: Point, value: string, { color = this.colors.ink, align = "left" as CanvasTextAlign,
    baseline = "middle" as CanvasTextBaseline, dx = 0, dy = 0, weight = 400 } = {}) {
    const ctx = this.context;
    const [px, py] = this.pixel(point);
    ctx.font = `${weight} 11px ${this.surface.font}`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillStyle = color;
    ctx.fillText(value, px + dx, py + dy);
    ctx.font = `11px ${this.surface.font}`;
  }

  // A short title in the top-left corner of the panel.
  title(value: string) {
    const ctx = this.context;
    ctx.font = `600 11px ${this.surface.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const width = ctx.measureText(value).width;
    ctx.fillStyle = this.colors.card;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(this.box.left + 1, this.box.top + 1, width + 12, 20);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.colors.ink;
    ctx.fillText(value, this.box.left + 6, this.box.top + 6);
    ctx.font = `11px ${this.surface.font}`;
  }
}

function format(value: number) {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}
