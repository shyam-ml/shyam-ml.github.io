import {
  type Point, type Target1, type Target2,
  Field2, flow1, flow2, framePosition, inverse, mixtureDensity, noise2, normal, normalCdf,
  pathBlobs, random, sample1, sample2, sortedPaths, targets1, targets2,
} from "./flow-models";
import { Panel, type Rect, type Surface, surface } from "./flow-plot";

type Values = Record<string, string>;
interface Host {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  values(): Values;
  set(name: string, value: string): void;
  redraw(): void;
}
interface Demo { draw(values: Values): string; visible?(): void }

const fixed = (value: number, digits = 2) => {
  const text = (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits);
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
};
const vector = ([x, y]: Point) => `(${fixed(x)}, ${fixed(y)})`;
const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const inset = ({ width, height }: Surface, margin = 4): Rect =>
  ({ left: margin, top: margin, width: width - 2 * margin, height: height - 2 * margin });
// Keep receiving moves while dragging outside the canvas. Capture fails if the pointer is already released.
const capture = (element: Element, event: PointerEvent) => {
  try {
    element.setPointerCapture(event.pointerId);
  } catch {
    // Dragging still works inside the canvas without capture.
  }
};
const range = (lo: number, hi: number, step: number) => {
  const values: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) values.push(Math.round(v * 1e6) / 1e6);
  return values;
};

// Two-dimensional scenes share one cloud of noise and the exact flow computed from it.
const sceneDomain = { x: [-3.3, 3.3] as Point, y: [-2.75, 2.75] as Point };
const cloudSize = 700;
const exactSteps = 64;
let cloud: Float64Array | undefined;
const noiseCloud = () => (cloud ??= noise2(cloudSize, 11));
const exactFlows = new Map<Target2, Float32Array>();

function exactFlow(target: Target2) {
  let frames = exactFlows.get(target);
  if (!frames) exactFlows.set(target, frames = flow2(targets2[target], noiseCloud(), exactSteps, "rk4"));
  return frames;
}

function positionsAt(frames: Float32Array, steps: number, t: number) {
  const size = 2 * cloudSize;
  const f = clamp(t, 0, 1) * steps;
  const s = Math.min(Math.floor(f), steps - 1);
  const a = f - s;
  const out = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    const p = frames[s * size + i]!;
    out[i] = p + a * (frames[(s + 1) * size + i]! - p);
  }
  return out;
}

function path(frames: Float32Array, steps: number, index: number, t = 1): Point[] {
  const size = 2 * cloudSize;
  const last = Math.floor(clamp(t, 0, 1) * steps);
  const points: Point[] = [];
  for (let s = 0; s <= last; s++) points.push([frames[s * size + 2 * index]!, frames[s * size + 2 * index + 1]!]);
  if (last < steps) {
    points.push([framePosition(frames, size, steps, t, 2 * index), framePosition(frames, size, steps, t, 2 * index + 1)]);
  }
  return points;
}

// Pick particles that start a moderate distance from the origin, spread around the circle.
function pickTracers(count: number, offset: number) {
  const points = noiseCloud();
  const chosen: number[] = [];
  for (let k = 0; k < count; k++) {
    const angle = 2 * Math.PI * (k + offset) / count;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < cloudSize; i++) {
      const [x, y] = [points[2 * i]!, points[2 * i + 1]!];
      const r = Math.hypot(x, y);
      if (r < 0.8 || r > 2 || chosen.includes(i)) continue;
      const d = Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - angle), Math.cos(Math.atan2(y, x) - angle)));
      if (d < score) [best, score] = [i, d];
    }
    if (best >= 0) chosen.push(best);
  }
  return chosen;
}

function sceneGrid(panel: Panel) {
  panel.axes({ x: range(panel.domain.x[0], panel.domain.x[1], 1), y: range(panel.domain.y[0], panel.domain.y[1], 1) });
}

function flowDemo(host: Host): Demo {
  const tracers = pickTracers(10, 0.25);
  const button = host.root.querySelector<HTMLButtonElement>("[data-action='play']");
  const duration = 4200;
  let playing = false;
  let current: number | null = null;
  let previous = 0;
  let frame = 0;
  let started = false;

  const label = () => {
    if (!button) return;
    button.textContent = playing ? "Pause" : Number(host.values().t) >= 0.995 ? "Replay" : "Play";
    button.setAttribute("aria-pressed", String(playing));
  };
  const stop = () => {
    playing = false;
    cancelAnimationFrame(frame);
    label();
  };
  const tick = (now: number) => {
    if (!playing) return;
    current = Math.min(1, (current ?? 0) + (now - previous) / duration);
    previous = now;
    host.set("t", String(current));
    host.redraw();
    if (current >= 1) stop();
    else frame = requestAnimationFrame(tick);
  };
  const play = () => {
    if (playing) return stop();
    const t = Number(host.values().t);
    current = t >= 0.995 ? 0 : t;
    playing = true;
    previous = performance.now();
    label();
    frame = requestAnimationFrame(tick);
  };
  button?.addEventListener("click", play);
  host.root.addEventListener("input", event => {
    if (event.target instanceof HTMLInputElement && event.target.name === "t") {
      current = null;
      stop();
    }
  });

  return {
    visible() {
      if (started || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      started = true;
      host.set("t", "0");
      play();
    },
    draw(values) {
      label();
      const t = current ?? Number(values.t);
      const target = values.target as Target2;
      const frames = exactFlow(target);
      const s = surface(host.canvas);
      const panel = new Panel(s, inset(s), sceneDomain, "fill");
      const { teal, red, muted } = s.colors;
      const field = new Field2(targets2[target]).at(t);
      sceneGrid(panel);
      panel.clip(() => {
        // Fade arrows where there is little probability: the field only matters where particles are.
        const spacing = panel.box.width < 420 ? 0.6 : 0.5;
        const grid = range(panel.domain.x[0] + spacing / 2, panel.domain.x[1], spacing)
          .flatMap(x => range(panel.domain.y[0] + spacing / 2, panel.domain.y[1], spacing).map((y): Point => [x, y]));
        const densities = grid.map(([x, y]) => field.density(x, y));
        const peak = Math.max(...densities);
        grid.forEach(([x, y], k) => {
          const [ux, uy] = field.velocity(x, y);
          const length = Math.min(0.1, 0.4 * spacing / Math.max(Math.hypot(ux, uy), 1e-9));
          panel.arrow([x, y], [x + length * ux, y + length * uy], muted,
            { width: 1, head: 4, alpha: 0.18 + 0.67 * Math.sqrt(densities[k]! / peak) });
        });
        panel.dots(positionsAt(frames, exactSteps, t), teal, 2.1, 0.62);
        for (const index of tracers) {
          const trail = path(frames, exactSteps, index, t);
          panel.line(trail, red, { width: 1.6, alpha: 0.9 });
          panel.dot(trail[trail.length - 1]!, red, 3.3, 1.5);
        }
      });
      return "";
    },
  };
}

function probeDemo(host: Host): Demo {
  const { canvas } = host;
  const blobs = targets2.clusters;
  const count = 1500;
  const radius = 0.3;
  const arrowScale = 0.2;
  const x0 = noise2(count, 23);
  const { points: x1, labels } = sample2(blobs, count, 29);
  const xt = new Float64Array(2 * count);
  const positionDomain = { x: [-2.8, 2.8] as Point, y: [-2.1, 2.1] as Point };
  let probe: Point = [0.35, 0.45];
  let panel: Panel | undefined;
  let dragging = false;

  const place = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    const point: Point = [event.clientX - bounds.left, event.clientY - bounds.top];
    if (!panel?.contains(point)) return false;
    const [x, y] = panel.data(point);
    probe = [clamp(x, -2.6, 2.6), clamp(y, -1.9, 1.9)];
    host.redraw();
    return true;
  };
  canvas.addEventListener("pointerdown", event => {
    dragging = place(event);
    if (dragging && event.pointerType !== "touch") capture(canvas, event);
  });
  canvas.addEventListener("pointermove", event => {
    if (dragging && event.buttons) place(event);
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => (dragging = false));
  canvas.addEventListener("keydown", event => {
    const moves: Record<string, Point> = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    probe = [clamp(probe[0] + move[0], -2.6, 2.6), clamp(probe[1] + move[1], -1.9, 1.9)];
    host.redraw();
  });

  return {
    draw(values) {
      const t = Number(values.t);
      const s = surface(canvas);
      const { ink, muted, teal, red, card } = s.colors;
      const stacked = s.width / s.height < 1.3;
      const split = 0.6 * (s.width - 104);
      const [areaA, areaB]: Rect[] = stacked
        ? [{ left: 40, top: 6, width: s.width - 48, height: 0.58 * (s.height - 92) },
          { left: 40, top: 0.58 * (s.height - 92) + 52, width: s.width - 48, height: 0.42 * (s.height - 92) }]
        : [{ left: 40, top: 6, width: split, height: s.height - 44 },
          { left: split + 96, top: 6, width: s.width - 104 - split, height: s.height - 44 }];
      panel = new Panel(s, areaA!, positionDomain, "equal");
      const velocity = new Panel(s, areaB!, { x: [-4.4, 4.4], y: [-3.3, 3.3] }, "equal");

      const near: number[] = [];
      for (let i = 0; i < count; i++) {
        const x = (1 - t) * x0[2 * i]! + t * x1[2 * i]!;
        const y = (1 - t) * x0[2 * i + 1]! + t * x1[2 * i + 1]!;
        xt[2 * i] = x;
        xt[2 * i + 1] = y;
        if (Math.hypot(x - probe[0], y - probe[1]) < radius) near.push(i);
      }
      const target = (i: number): Point => [x1[2 * i]! - x0[2 * i]!, x1[2 * i + 1]! - x0[2 * i + 1]!];
      const average: Point = near.length
        ? [near.reduce((sum, i) => sum + target(i)[0], 0) / near.length, near.reduce((sum, i) => sum + target(i)[1], 0) / near.length]
        : [0, 0];
      const spread = near.length
        ? near.reduce((sum, i) => sum + (target(i)[0] - average[0]) ** 2 + (target(i)[1] - average[1]) ** 2, 0) / near.length
        : 0;
      const exact = new Field2(blobs).at(t).velocity(probe[0], probe[1]);
      const color = (i: number) => (labels[i] === 0 ? teal : red);

      panel.axes({ x: [-2, -1, 0, 1, 2], y: [-2, -1, 0, 1, 2], xLabel: "x₁", yLabel: "x₂" });
      panel.clip(() => {
        panel!.dots(xt, muted, 1.5, 0.4);
        for (const i of near.slice(0, 90)) {
          const from: Point = [xt[2 * i]!, xt[2 * i + 1]!];
          const [vx, vy] = target(i);
          panel!.arrow(from, [from[0] + arrowScale * vx, from[1] + arrowScale * vy], color(i), { width: 1.1, head: 4, alpha: 0.85 });
          panel!.dot(from, color(i), 2);
        }
        panel!.ring(probe, ink, radius * panel!.scale(), 1.5);
        if (near.length) {
          const tip: Point = [probe[0] + arrowScale * average[0], probe[1] + arrowScale * average[1]];
          panel!.arrow(probe, tip, card, { width: 5.5, head: 9 });
          panel!.arrow(probe, tip, ink, { width: 2.6, head: 9 });
        }
        panel!.dot(probe, ink, 3, 1.5);
      });
      panel.title(`Training points at t = ${fixed(t)}`);

      velocity.axes({ x: [-4, -2, 0, 2, 4], y: [-2, 0, 2], xLabel: "v₁", yLabel: "v₂" });
      velocity.clip(() => {
        // Each ray is the error a perfect network still makes on one training target.
        for (const i of near) velocity.line([average, target(i)], muted, { width: 0.8, alpha: 0.4 });
        for (const i of near) velocity.dot(target(i), color(i), 2.6);
        if (near.length) {
          velocity.arrow([0, 0], average, ink, { width: 1.6, head: 6 });
          velocity.dot(average, ink, 4.5, 2);
        }
        velocity.ring(exact, ink, 8, 1.6);
      });
      velocity.title("Their velocity targets");

      if (!near.length) return `No training points near the probe · exact velocity ${vector(exact)}`;
      const right = near.filter(i => labels[i] === 1).length / near.length;
      return `${near.length} ${near.length === 1 ? "target" : "targets"} nearby · ${Math.round(100 * right)}% head right · average ${vector(average)}`
        + ` · exact ${vector(exact)} · conditional variance ≈ ${fixed(spread)}`;
    },
  };
}

interface Model {
  ends: Float64Array;
  flow: (t: number, index: number) => number;
  density: (t: number) => (x: number) => number;
  crossings: number[];
}

function spacetimeDemo(host: Host): Demo {
  const count = 3000;
  const shown = 26;
  const steps = 64;
  const yDomain: Point = [-3.2, 3.2];
  const uniform = random(41);
  const starts = Float64Array.from({ length: count }, (_, i) =>
    (i < shown ? inverse(normalCdf, (i + 0.5) / shown) : normal(uniform)));
  const models = new Map<string, Model>();
  let background: { key: string; image: HTMLCanvasElement } | undefined;
  let panel: Panel | undefined;
  let dragging = false;

  function model(target: Target1, pairing: string) {
    const key = `${target}:${pairing}`;
    let found = models.get(key);
    if (found) return found;
    const blobs = targets1[target];
    let ends: Float64Array;
    let flow: Model["flow"];
    let density: Model["density"];
    if (pairing === "sorted") {
      const sorted = sortedPaths(blobs);
      ends = starts.map(sorted.end);
      flow = (t, i) => (1 - t) * starts[i]! + t * ends[i]!;
      density = sorted.density;
    } else {
      ends = sample1(blobs, count, 43);
      const frames = flow1(blobs, starts, steps);
      flow = (t, i) => framePosition(frames, count, steps, t, i);
      density = t => {
        const path = pathBlobs(blobs, t);
        return x => mixtureDensity(path, x);
      };
    }
    const crossings: number[] = [];
    for (let i = 0; i < shown; i++) {
      for (let j = i + 1; j < shown; j++) {
        const a = starts[i]! - starts[j]!;
        const b = ends[i]! - ends[j]!;
        if (a * b < 0) crossings.push(a / (a - b));
      }
    }
    found = { ends, flow, density, crossings };
    models.set(key, found);
    return found;
  }

  // Shade each time column by its own density so the shape stays visible as it narrows.
  function shading(key: string, density: Model["density"], ink: string) {
    if (background?.key === `${key}:${ink}`) return background.image;
    const columns = 160;
    const rows = 120;
    const image = document.createElement("canvas");
    image.width = columns;
    image.height = rows;
    const context = image.getContext("2d")!;
    context.fillStyle = ink;
    for (let c = 0; c < columns; c++) {
      const p = density((c + 0.5) / columns);
      const column = Array.from({ length: rows }, (_, r) => p(yDomain[1] - (r + 0.5) / rows * (yDomain[1] - yDomain[0])));
      const peak = Math.max(...column);
      column.forEach((value, r) => {
        context.globalAlpha = 0.3 * value / peak;
        context.fillRect(c, r, 1, 1);
      });
    }
    background = { key: `${key}:${ink}`, image };
    return image;
  }

  const seek = (event: PointerEvent) => {
    const bounds = host.canvas.getBoundingClientRect();
    const point: Point = [event.clientX - bounds.left, event.clientY - bounds.top];
    if (!panel?.contains(point)) return false;
    host.set("t", String(clamp(panel.data(point)[0], 0, 1)));
    host.redraw();
    return true;
  };
  host.canvas.addEventListener("pointerdown", event => {
    dragging = seek(event);
    if (dragging && event.pointerType !== "touch") capture(host.canvas, event);
  });
  host.canvas.addEventListener("pointermove", event => {
    if (dragging && event.buttons) seek(event);
  });
  for (const type of ["pointerup", "pointercancel"]) host.canvas.addEventListener(type, () => (dragging = false));

  return {
    draw(values) {
      const t = Number(values.t);
      const key = `${values.target}:${values.pairing}`;
      const { ends, flow, density, crossings } = model(values.target as Target1, values.pairing ?? "random");
      const showLines = values.show !== "flow";
      const showFlow = values.show !== "lines";
      const s = surface(host.canvas);
      const { ink, muted, teal, red } = s.colors;
      const mainWidth = Math.round((s.width - 44) * (s.width < 500 ? 0.68 : 0.75));
      panel = new Panel(s, { left: 40, top: 6, width: mainWidth, height: s.height - 44 }, { x: [0, 1], y: yDomain });
      const side = new Panel(s, { left: 40 + mainWidth + 12, top: 6, width: s.width - mainWidth - 56, height: s.height - 44 },
        { x: [-1.08, 1.08], y: yDomain });

      const main = panel;
      const context = s.context;
      context.imageSmoothingEnabled = true;
      context.drawImage(shading(key, density, ink), main.box.left, main.box.top, main.box.width, main.box.height);
      main.axes({ x: [0, 0.25, 0.5, 0.75, 1], y: [-3, -2, -1, 0, 1, 2, 3], xLabel: "Time t", yLabel: "Position x" });
      const times = Array.from({ length: steps + 1 }, (_, k) => k / steps);
      const sorted = values.pairing === "sorted";
      main.clip(() => {
        for (let i = 0; i < shown; i++) {
          if (showLines && !sorted) main.line([[0, starts[i]!], [1, ends[i]!]], red, { width: 1.3, alpha: 0.8 });
          if (showFlow) main.line(times.map((u): Point => [u, flow(u, i)]), teal, { width: 1.9 });
          if (showLines && sorted) main.line([[0, starts[i]!], [1, ends[i]!]], red, { width: 1.3, dash: [5, 7] });
        }
        main.line([[t, yDomain[0]], [t, yDomain[1]]], ink, { width: 1, alpha: 0.7 });
        for (let i = 0; i < shown; i++) {
          if (showLines) main.dot([t, (1 - t) * starts[i]! + t * ends[i]!], red, 2.6, 1);
          if (showFlow) main.dot([t, flow(t, i)], teal, 3, 1);
        }
      });

      // Back-to-back histograms of every particle at the cursor time, against the exact density.
      const bins = 40;
      const width = (yDomain[1] - yDomain[0]) / bins;
      const lineCounts = new Float64Array(bins);
      const flowCounts = new Float64Array(bins);
      const bin = (x: number) => Math.floor((x - yDomain[0]) / width);
      for (let i = 0; i < count; i++) {
        const a = bin((1 - t) * starts[i]! + t * ends[i]!);
        const b = bin(flow(t, i));
        if (a >= 0 && a < bins) lineCounts[a]! += 1;
        if (b >= 0 && b < bins) flowCounts[b]! += 1;
      }
      const p = density(t);
      const curve = Array.from({ length: 161 }, (_, k) => yDomain[0] + k * (yDomain[1] - yDomain[0]) / 160);
      const exact = curve.map(p);
      const norm = 1 / (count * width);
      const peak = Math.max(...exact, ...[...lineCounts, ...flowCounts].map(n => n * norm));
      side.axes({ x: [0] });
      side.clip(() => {
        for (let k = 0; k < bins; k++) {
          const y = yDomain[0] + k * width;
          const [, top] = side.pixel([0, y + width]);
          const [, bottom] = side.pixel([0, y]);
          const [middle] = side.pixel([0, 0]);
          const half = side.box.width / 2 / 1.08;
          context.globalAlpha = 0.6;
          context.fillStyle = red;
          const left = half * lineCounts[k]! * norm / peak;
          context.fillRect(middle - left, top + 0.5, left, bottom - top - 1);
          context.fillStyle = teal;
          context.fillRect(middle, top + 0.5, half * flowCounts[k]! * norm / peak, bottom - top - 1);
          context.globalAlpha = 1;
        }
        for (const sign of [-1, 1]) {
          side.line(curve.map((y, k): Point => [sign * exact[k]! / peak, y]), ink, { width: 1.4 });
        }
      });
      if (side.box.width >= 96) {
        side.text([-1.08, yDomain[1]], "lines", { color: muted, dx: 4, dy: 9 });
        side.text([1.08, yDomain[1]], "flow", { color: muted, dx: -4, dy: 9, align: "right" });
      }
      side.text([0, yDomain[0]], `t = ${fixed(t)}`, { color: muted, align: "center", baseline: "top", dy: 5 });

      const lineCrossings = crossings.filter(time => time <= t).length;
      let flowCrossings = 0;
      for (let i = 0; i < shown; i++) {
        for (let j = i + 1; j < shown; j++) if (flow(t, i) > flow(t, j)) flowCrossings++;
      }
      return `Crossings so far among the ${shown} drawn paths · training lines: ${lineCrossings} · marginal flow: ${flowCrossings}`;
    },
  };
}

function stepsDemo(host: Host): Demo {
  const tracers = pickTracers(8, 0.6);
  const eulerFlows = new Map<string, Float32Array>();
  const references = new Map<Target2, Float64Array>();
  const offData = (points: ArrayLike<number>, target: Target2) => {
    const blobs = targets2[target];
    let off = 0;
    for (let i = 0; i < cloudSize; i++) {
      const [x, y] = [points[2 * i]!, points[2 * i + 1]!];
      if (blobs.every(blob => Math.hypot(x - blob.x, y - blob.y) > 3 * blob.std)) off++;
    }
    return off / cloudSize;
  };

  return {
    draw(values) {
      const steps = Number(values.steps);
      const target = values.target as Target2;
      const key = `${target}:${steps}`;
      let frames = eulerFlows.get(key);
      if (!frames) eulerFlows.set(key, frames = flow2(targets2[target], noiseCloud(), steps, "euler"));
      let reference = references.get(target);
      if (!reference) references.set(target, reference = sample2(targets2[target], 600, 31).points);
      const exact = exactFlow(target);

      const s = surface(host.canvas);
      const { ink, muted, teal } = s.colors;
      const panel = new Panel(s, inset(s), sceneDomain, "fill");
      sceneGrid(panel);
      const ends = frames.subarray(steps * 2 * cloudSize);
      panel.clip(() => {
        panel.dots(reference, muted, 2, 0.45);
        panel.dots(ends, teal, 2.2, 0.7);
        for (const index of tracers) {
          panel.line(path(exact, exactSteps, index), muted, { width: 1.2, dash: [3, 4] });
          const polygon = path(frames, steps, index);
          panel.line(polygon, ink, { width: 1.4, alpha: 0.85 });
          if (steps <= 16) for (const point of polygon.slice(1, -1)) panel.dot(point, ink, 2);
          panel.dot(polygon[0]!, ink, 2.6);
          panel.ring(polygon[polygon.length - 1]!, ink, 4.5, 1.6);
        }
      });
      const off = Math.round(100 * offData(ends, target));
      const exactOff = Math.round(100 * offData(exact.subarray(exactSteps * 2 * cloudSize), target));
      return `${steps} ${steps === 1 ? "step" : "steps"} = ${steps} network ${steps === 1 ? "evaluation" : "evaluations"}`
        + ` · ${off}% of samples land off the data (exact flow: ${exactOff}%)`;
    },
  };
}

const factories = { flow: flowDemo, probe: probeDemo, spacetime: spacetimeDemo, steps: stepsDemo };
export type FlowDemoKind = keyof typeof factories;

export function startFlowDemos() {
  const roots = document.querySelectorAll<HTMLElement>("[data-flow-demo]");
  if (roots.length === 0) return;
  const redrawAll = () => roots.forEach(root => root.dispatchEvent(new Event("flow-redraw")));
  new MutationObserver(redrawAll).observe(document.documentElement, { attributeFilter: ["data-theme"] });

  for (const root of roots) {
    const canvas = root.querySelector("canvas");
    const output = root.querySelector<HTMLOutputElement>(".flow-readout");
    const controls = root.querySelector<HTMLElement>(".flow-controls");
    const factory = factories[root.dataset.flowDemo as FlowDemoKind];
    if (!canvas?.getContext("2d") || !output || !controls || !factory) continue;
    const inputs = [...controls.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    const read = (input: HTMLInputElement | HTMLSelectElement) => {
      const ticks = input.dataset.ticks?.split(",");
      return ticks ? ticks[Number(input.value)] ?? input.value : input.value;
    };
    const show = (input: HTMLInputElement | HTMLSelectElement) => {
      const value = input.closest("label")?.querySelector(".flow-value");
      if (value) value.textContent = input.dataset.ticks ? read(input) : fixed(Number(input.value));
    };
    root.querySelector<HTMLElement>(".flow-fallback")?.setAttribute("hidden", "");
    canvas.hidden = controls.hidden = false;

    let visible = false;
    let frame = 0;
    const schedule = () => {
      if (frame || !visible) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (canvas.clientWidth < 96 || canvas.clientHeight < 96) return;
        inputs.forEach(show);
        output.textContent = demo.draw(Object.fromEntries(inputs.map(input => [input.name, read(input)])));
        output.hidden = !output.textContent;
      });
    };
    const demo = factory({
      root, canvas, redraw: schedule,
      values: () => Object.fromEntries(inputs.map(input => [input.name, read(input)])),
      set(name, value) {
        const input = inputs.find(candidate => candidate.name === name);
        if (!input) return;
        input.value = value;
        show(input);
      },
    });

    root.addEventListener("input", schedule);
    root.addEventListener("flow-redraw", schedule);
    new ResizeObserver(schedule).observe(canvas);
    void document.fonts.ready.then(schedule);
    // Compute nothing until a figure comes near the viewport, and start animations once it is in view.
    new IntersectionObserver((entries, observer) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      visible = true;
      observer.disconnect();
      schedule();
    }, { rootMargin: "400px 0px" }).observe(root);
    if (demo.visible) {
      new IntersectionObserver((entries, observer) => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        demo.visible?.();
      }, { threshold: 0.6 }).observe(canvas);
    }
  }
}
