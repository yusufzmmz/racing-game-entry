// Track geometry: a closed Catmull-Rom loop through the track's control
// points, sampled into a dense centreline. Everything the race needs —
// where a car is on the lap, whether it is off the asphalt, how sharp the
// corner ahead is — is answered from that centreline.
export const TRACK_WIDTH = 92;
const SAMPLES_PER_SEGMENT = 32;

/** Catmull-Rom point on the segment p1..p2, t in [0,1]. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled track from a TRACKS definition. */
export function buildTrack(def) {
  const ctrl = def.points;
  const n = ctrl.length;
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = ctrl[(i - 1 + n) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      pts.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = pts.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = cum[count];
  // Tangent angle and curvature at each sample, for steering and braking.
  const angle = new Float64Array(count);
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = pts[(i - 1 + count) % count];
    const b = pts[(i + 1) % count];
    angle[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Second pass: curvature needs the neighbours' angles already filled.
  for (let i = 0; i < count; i += 1) {
    let d = angle[(i + 1) % count] - angle[(i - 1 + count) % count];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curve[i] = d;
  }
  return {
    def, pts, cum, total, angle, curve, count,
    width: TRACK_WIDTH,
    /** Centreline point + tangent at distance `s` along the lap (wraps). */
    pointAt(s) {
      const d = ((s % total) + total) % total;
      let lo = 0;
      let hi = count;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid + 1] < d) lo = mid + 1;
        else hi = mid;
      }
      const i = Math.min(lo, count - 1);
      const seg = cum[i + 1] - cum[i] || 1;
      const t = (d - cum[i]) / seg;
      const a = pts[i];
      const b = pts[(i + 1) % count];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: angle[i], index: i };
    },
    /**
     * Nearest centreline sample to (x, y). With a hint index (the car's last
     * sample) the search stays local, so a car off the road never snaps to
     * a parallel stretch of track. Without a hint it searches the whole loop.
     */
    nearest(x, y, hint = -1) {
      let best = 0;
      let bestDist = Infinity;
      const scan = (i) => {
        const dx = pts[i][0] - x;
        const dy = pts[i][1] - y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      };
      if (hint >= 0) {
        for (let k = -60; k <= 60; k += 1) scan((hint + k + count) % count);
        if (bestDist > 200 * 200) {
          for (let i = 0; i < count; i += 1) scan(i);
        }
      } else {
        for (let i = 0; i < count; i += 1) scan(i);
      }
      const a = pts[best];
      const nx = Math.cos(angle[best] + Math.PI / 2);
      const ny = Math.sin(angle[best] + Math.PI / 2);
      const lateral = (x - a[0]) * nx + (y - a[1]) * ny;
      return { index: best, dist: cum[best], lateral, gap: Math.sqrt(bestDist) };
    },
    /** Sharpest |curvature| in the next `ahead` px from distance `s`. */
    cornerAhead(s, ahead) {
      const start = this.pointAt(s).index;
      const steps = Math.ceil((ahead / total) * count);
      let worst = 0;
      for (let k = 0; k < steps; k += 1) worst = Math.max(worst, Math.abs(curve[(start + k) % count]));
      return worst;
    },
    /** Smallest distance between non-adjacent centreline samples (self-check). */
    minClearance() {
      // Only pairs far apart ALONG the lap can be a real self-crossing:
      // 200 px of lap distance is about 26 samples here.
      const skip = Math.ceil(200 / (total / count));
      let min = Infinity;
      for (let i = 0; i < count; i += 1) {
        for (let j = i + skip; j < count; j += 1) {
          if (count - (j - i) < skip) continue;
          const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
          if (d < min) min = d;
        }
      }
      return min;
    },
  };
}

/** Wrap an angle difference to [-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
