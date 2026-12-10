// Exact flow matching quantities for straight paths between standard normal noise and a
// Gaussian mixture target, paired independently. Every figure uses these instead of a network.
export type Point = readonly [number, number];
export interface Blob2 { weight: number; x: number; y: number; std: number }
export interface Blob1 { weight: number; mean: number; std: number }

function normalized<T extends { weight: number }>(blobs: T[]): T[] {
  const total = blobs.reduce((sum, blob) => sum + blob.weight, 0);
  return blobs.map(blob => ({ ...blob, weight: blob.weight / total }));
}

function moons(): Blob2[] {
  const count = 18;
  const scale = 1.55;
  const blobs: Blob2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * i / (count - 1);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    blobs.push({ weight: 1, x: scale * (c - 0.5), y: scale * (s - 0.25), std: 0.16 });
    blobs.push({ weight: 1, x: scale * (0.5 - c), y: scale * (0.25 - s), std: 0.16 });
  }
  return normalized(blobs);
}

// The two-cluster target matches the PyTorch example.
export const targets2 = {
  clusters: [{ weight: 0.5, x: -1.8, y: 0, std: 0.45 }, { weight: 0.5, x: 1.8, y: 0, std: 0.45 }],
  ring: Array.from({ length: 8 }, (_, k) => ({
    weight: 1 / 8, x: 2 * Math.cos(Math.PI * k / 4), y: 2 * Math.sin(Math.PI * k / 4), std: 0.2,
  })),
  moons: moons(),
} satisfies Record<string, Blob2[]>;
export type Target2 = keyof typeof targets2;

export const targets1 = {
  two: [{ weight: 0.5, mean: -1.8, std: 0.45 }, { weight: 0.5, mean: 1.8, std: 0.45 }],
  lopsided: [{ weight: 0.7, mean: -1, std: 0.4 }, { weight: 0.3, mean: 2, std: 0.3 }],
  three: [{ weight: 0.25, mean: -2.1, std: 0.3 }, { weight: 0.5, mean: 0, std: 0.3 }, { weight: 0.25, mean: 2.1, std: 0.3 }],
} satisfies Record<string, Blob1[]>;
export type Target1 = keyof typeof targets1;

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function normal(uniform: () => number) {
  return Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
}

function pick<T extends { weight: number }>(blobs: T[], uniform: () => number) {
  let u = uniform();
  for (const blob of blobs) {
    u -= blob.weight;
    if (u < 0) return blob;
  }
  return blobs[blobs.length - 1]!;
}

export function noise2(count: number, seed: number) {
  const uniform = random(seed);
  return Float64Array.from({ length: 2 * count }, () => normal(uniform));
}

export function sample2(blobs: Blob2[], count: number, seed: number) {
  const uniform = random(seed);
  const points = new Float64Array(2 * count);
  const labels = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const blob = pick(blobs, uniform);
    labels[i] = blobs.indexOf(blob);
    points[2 * i] = blob.x + blob.std * normal(uniform);
    points[2 * i + 1] = blob.y + blob.std * normal(uniform);
  }
  return { points, labels };
}

export function sample1(blobs: Blob1[], count: number, seed: number) {
  const uniform = random(seed);
  return Float64Array.from({ length: count }, () => {
    const blob = pick(blobs, uniform);
    return blob.mean + blob.std * normal(uniform);
  });
}

// Given cluster k, x_t is Gaussian with mean t m_k and variance (1 - t)^2 + t^2 s_k^2,
// and the conditional mean velocity is m_k + c_k (x - t m_k). The marginal field
// averages these with posterior weights over k.
class Coefficients {
  readonly logScale: Float64Array;
  readonly precision: Float64Array;
  readonly slope: Float64Array;
  constructor(size: number) {
    this.logScale = new Float64Array(size);
    this.precision = new Float64Array(size);
    this.slope = new Float64Array(size);
  }

  set(t: number, blobs: readonly { weight: number; std: number }[], dimension: number) {
    blobs.forEach(({ weight, std }, k) => {
      const variance = (1 - t) ** 2 + t * t * std * std;
      this.logScale[k] = Math.log(weight) - 0.5 * dimension * Math.log(variance);
      this.precision[k] = 1 / variance;
      this.slope[k] = (t * std * std - (1 - t)) / variance;
    });
  }
}

export class Field2 {
  private readonly c: Coefficients;
  private readonly logs: Float64Array;
  private t = 0;
  constructor(private readonly blobs: Blob2[]) {
    this.c = new Coefficients(blobs.length);
    this.logs = new Float64Array(blobs.length);
  }

  at(t: number) {
    this.t = t;
    this.c.set(t, this.blobs, 2);
    return this;
  }

  velocity(x: number, y: number, out: [number, number] = [0, 0]) {
    const { blobs, logs, t } = this;
    const { logScale, precision, slope } = this.c;
    let best = -Infinity;
    for (let k = 0; k < blobs.length; k++) {
      const dx = x - t * blobs[k]!.x;
      const dy = y - t * blobs[k]!.y;
      logs[k] = logScale[k]! - 0.5 * precision[k]! * (dx * dx + dy * dy);
      if (logs[k]! > best) best = logs[k]!;
    }
    let total = 0;
    let ux = 0;
    let uy = 0;
    for (let k = 0; k < blobs.length; k++) {
      const w = Math.exp(logs[k]! - best);
      const blob = blobs[k]!;
      total += w;
      ux += w * (blob.x + slope[k]! * (x - t * blob.x));
      uy += w * (blob.y + slope[k]! * (y - t * blob.y));
    }
    out[0] = ux / total;
    out[1] = uy / total;
    return out;
  }

  // Density of x_t up to the constant factor 1 / (2π).
  density(x: number, y: number) {
    const { blobs, t } = this;
    const { logScale, precision } = this.c;
    let total = 0;
    for (let k = 0; k < blobs.length; k++) {
      const dx = x - t * blobs[k]!.x;
      const dy = y - t * blobs[k]!.y;
      total += Math.exp(logScale[k]! - 0.5 * precision[k]! * (dx * dx + dy * dy));
    }
    return total;
  }
}

export class Field1 {
  private readonly c: Coefficients;
  private readonly logs: Float64Array;
  private t = 0;
  constructor(private readonly blobs: Blob1[]) {
    this.c = new Coefficients(blobs.length);
    this.logs = new Float64Array(blobs.length);
  }

  at(t: number) {
    this.t = t;
    this.c.set(t, this.blobs, 1);
    return this;
  }

  velocity(x: number) {
    const { blobs, logs, t } = this;
    const { logScale, precision, slope } = this.c;
    let best = -Infinity;
    for (let k = 0; k < blobs.length; k++) {
      const d = x - t * blobs[k]!.mean;
      logs[k] = logScale[k]! - 0.5 * precision[k]! * d * d;
      if (logs[k]! > best) best = logs[k]!;
    }
    let total = 0;
    let u = 0;
    for (let k = 0; k < blobs.length; k++) {
      const w = Math.exp(logs[k]! - best);
      const { mean } = blobs[k]!;
      total += w;
      u += w * (mean + slope[k]! * (x - t * mean));
    }
    return u / total;
  }
}

// Integrate every particle and record each step: frame s holds all positions at t = s / steps.
export function flow2(blobs: Blob2[], starts: Float64Array, steps: number, method: "euler" | "rk4") {
  const size = starts.length;
  const frames = new Float32Array((steps + 1) * size);
  frames.set(starts);
  const field = new Field2(blobs);
  const x = Float64Array.from(starts);
  const h = 1 / steps;
  const u: [number, number] = [0, 0];
  if (method === "euler") {
    for (let s = 0; s < steps; s++) {
      field.at(s * h);
      for (let i = 0; i < size; i += 2) {
        field.velocity(x[i]!, x[i + 1]!, u);
        x[i]! += h * u[0];
        x[i + 1]! += h * u[1];
      }
      frames.set(x, (s + 1) * size);
    }
    return frames;
  }
  const stages = [new Float64Array(size), new Float64Array(size), new Float64Array(size), new Float64Array(size)];
  for (let s = 0; s < steps; s++) {
    const t = s * h;
    stages.forEach((k, stage) => {
      const previous = stages[stage - 1];
      const fraction = stage === 0 ? 0 : stage === 3 ? 1 : 0.5;
      field.at(t + fraction * h);
      for (let i = 0; i < size; i += 2) {
        const px = previous ? x[i]! + fraction * h * previous[i]! : x[i]!;
        const py = previous ? x[i + 1]! + fraction * h * previous[i + 1]! : x[i + 1]!;
        field.velocity(px, py, u);
        k[i] = u[0];
        k[i + 1] = u[1];
      }
    });
    const [k1, k2, k3, k4] = stages as [Float64Array, Float64Array, Float64Array, Float64Array];
    for (let i = 0; i < size; i++) x[i]! += (h / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!);
    frames.set(x, (s + 1) * size);
  }
  return frames;
}

export function flow1(blobs: Blob1[], starts: Float64Array, steps: number) {
  const size = starts.length;
  const frames = new Float32Array((steps + 1) * size);
  frames.set(starts);
  const field = new Field1(blobs);
  const x = Float64Array.from(starts);
  const h = 1 / steps;
  for (let s = 0; s < steps; s++) {
    const t = s * h;
    for (let i = 0; i < size; i++) {
      const k1 = field.at(t).velocity(x[i]!);
      const k2 = field.at(t + h / 2).velocity(x[i]! + (h / 2) * k1);
      const k3 = field.velocity(x[i]! + (h / 2) * k2);
      const k4 = field.at(t + h).velocity(x[i]! + h * k3);
      x[i]! += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    }
    frames.set(x, (s + 1) * size);
  }
  return frames;
}

// Read a position at any time from recorded frames by linear interpolation.
export function framePosition(frames: Float32Array, size: number, steps: number, t: number, index: number) {
  const f = Math.min(Math.max(t, 0), 1) * steps;
  const s = Math.min(Math.floor(f), steps - 1);
  const a = frames[s * size + index]!;
  return a + (f - s) * (frames[(s + 1) * size + index]! - a);
}

const SQRT_2PI = Math.sqrt(2 * Math.PI);

export function normalDensity(x: number) {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

// Abramowitz and Stegun 7.1.26 for erf. Absolute error is below 1e-7.
export function normalCdf(x: number) {
  const z = Math.abs(x) / Math.SQRT2;
  const s = 1 / (1 + 0.3275911 * z);
  const polynomial = ((((1.061405429 * s - 1.453152027) * s + 1.421413741) * s - 0.284496736) * s + 0.254829592) * s;
  const erf = 1 - polynomial * Math.exp(-z * z);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

export function mixtureDensity(blobs: Blob1[], x: number) {
  return blobs.reduce((sum, { weight, mean, std }) => sum + weight * normalDensity((x - mean) / std) / std, 0);
}

export function mixtureCdf(blobs: Blob1[], x: number) {
  return blobs.reduce((sum, { weight, mean, std }) => sum + weight * normalCdf((x - mean) / std), 0);
}

// The marginal of x_t under independent pairing is another Gaussian mixture.
export function pathBlobs(blobs: Blob1[], t: number): Blob1[] {
  return blobs.map(({ weight, mean, std }) => ({
    weight, mean: t * mean, std: Math.sqrt((1 - t) ** 2 + t * t * std * std),
  }));
}

export function inverse(cdf: (x: number) => number, u: number) {
  let lo = -10;
  let hi = 10;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    if (cdf(mid) < u) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Sorted pairing sends the noise quantile u to the target quantile u. Its straight paths never
// cross, so the density of x_t follows from the change of variables along the monotone map.
export function sortedPaths(blobs: Blob1[], resolution = 640) {
  const start = new Float64Array(resolution);
  const end = new Float64Array(resolution);
  const ratio = new Float64Array(resolution);
  const source = new Float64Array(resolution);
  for (let j = 0; j < resolution; j++) {
    const u = (j + 0.5) / resolution;
    start[j] = inverse(normalCdf, u);
    end[j] = inverse(x => mixtureCdf(blobs, x), u);
    source[j] = normalDensity(start[j]!);
    ratio[j] = source[j]! / mixtureDensity(blobs, end[j]!);
  }
  return {
    end: (x0: number) => inverse(x => mixtureCdf(blobs, x), normalCdf(x0)),
    density(t: number) {
      const positions = start.map((x0, j) => (1 - t) * x0 + t * end[j]!);
      const values = source.map((p, j) => p / ((1 - t) + t * ratio[j]!));
      return (x: number) => {
        if (x <= positions[0]! || x >= positions[resolution - 1]!) return 0;
        let lo = 0;
        let hi = resolution - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (positions[mid]! <= x) lo = mid;
          else hi = mid;
        }
        const a = (x - positions[lo]!) / (positions[hi]! - positions[lo]!);
        return values[lo]! + a * (values[hi]! - values[lo]!);
      };
    },
  };
}
