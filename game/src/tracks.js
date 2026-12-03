// The 6 tracks of Velocity GP. Each track is a closed Catmull-Rom spline through
// hand-placed control points (metres, y down); the spline is sampled, then resampled
// to even 4 m spacing so progress, gates and the AI's racing line are all simple
// lookups on one array of centreline points.

/** Control points per track: [x, y] in metres. */
const CONTROL_POINTS = {
  sunsetOval: [
    [120, 300], [300, 140], [620, 110], [900, 160], [1020, 320],
    [940, 500], [620, 560], [320, 540], [150, 440],
  ],
  harborHairpins: [
    [150, 320], [260, 150], [480, 120], [700, 180], [830, 120],
    [980, 220], [900, 380], [1010, 520], [780, 580], [560, 480],
    [420, 590], [240, 520], [140, 430],
  ],
  alpineSwitchbacks: [
    [140, 260], [300, 130], [520, 170], [640, 90], [830, 140],
    [760, 300], [950, 340], [1010, 480], [820, 560], [640, 470],
    [700, 590], [480, 600], [330, 500], [420, 380], [240, 400], [150, 350],
  ],
  desertDunes: [
    [180, 330], [330, 150], [600, 130], [850, 200], [990, 360],
    [880, 540], [620, 480], [700, 600], [420, 580], [250, 500],
  ],
  neonCity: [
    [140, 220], [280, 130], [470, 190], [620, 110], [800, 170],
    [930, 110], [1010, 260], [880, 340], [980, 470], [820, 580],
    [640, 500], [700, 610], [500, 590], [360, 490], [430, 380],
    [260, 420], [170, 330],
  ],
  rainforestRing: [
    [150, 300], [280, 140], [540, 120], [760, 200], [950, 150],
    [1010, 340], [860, 500], [640, 440], [760, 590], [500, 580],
    [330, 480], [200, 540], [130, 420],
  ],
};

export const TRACK_DEFS = [
  { id: 'sunset-oval', name: 'Sunset Oval', points: CONTROL_POINTS.sunsetOval, difficulty: 1, blurb: 'A fast, flowing oval. Learn the car here.' },
  { id: 'desert-dunes', name: 'Desert Dunes Circuit', points: CONTROL_POINTS.desertDunes, difficulty: 2, blurb: 'Long sweepers and a tight infield.' },
  { id: 'rainforest-ring', name: 'Rainforest Ring', points: CONTROL_POINTS.rainforestRing, difficulty: 2, blurb: 'Rhythm corners under the canopy.' },
  { id: 'harbor-hairpins', name: 'Harbor Hairpins', points: CONTROL_POINTS.harborHairpins, difficulty: 3, blurb: 'Two hairpins punish late braking.' },
  { id: 'alpine-switchbacks', name: 'Alpine Switchbacks', points: CONTROL_POINTS.alpineSwitchbacks, difficulty: 4, blurb: 'Thirteen corners, no rest for the brakes.' },
  { id: 'neon-city', name: 'Neon City GP', points: CONTROL_POINTS.neonCity, difficulty: 5, blurb: 'Fifteen corners between the walls.' },
];

/** One Catmull-Rom point on the segment p1->p2, t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample a closed Catmull-Rom spline densely (24 samples per control segment). */
function sampleSpline(control) {
  const points = [];
  const n = control.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let s = 0; s < 24; s += 1) points.push(catmullRom(p0, p1, p2, p3, s / 24));
  }
  return points;
}

/** Resample a closed polyline to even `spacing` metres; returns points + cumulative distance. */
function resampleEven(points, spacing) {
  const n = points.length;
  const segLen = [];
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(len);
    total += len;
  }
  const count = Math.max(64, Math.round(total / spacing));
  const step = total / count;
  const out = [];
  const dist = [0];
  let seg = 0;
  let segStart = 0;
  for (let i = 1; i <= count; i += 1) {
    const target = i * step;
    while (segStart + segLen[seg] < target) {
      segStart += segLen[seg];
      seg = (seg + 1) % n;
    }
    const f = (target - segStart) / segLen[seg];
    const a = points[seg];
    const b = points[(seg + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    dist.push(target);
  }
  return { points: out, dist, length: total, step };
}

/** Count corners: centreline points where the turn over 24 m exceeds 5 degrees. */
function countCorners(points) {
  const n = points.length;
  let corners = 0;
  let inCorner = false;
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 6 + n) % n];
    const b = points[i];
    const c = points[(i + 6) % n];
    const v1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const v2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let turn = Math.abs(v2 - v1);
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (turn > 0.09 && !inCorner) {
      corners += 1;
      inCorner = true;
    } else if (turn <= 0.06) inCorner = false;
  }
  return corners;
}

/** Build a race-ready track: even centreline, curvature, gates, bounds and length. */
export function buildTrack(def) {
  // Scale the hand-placed control points up: real circuits are 3-5 km, not 2 km.
  const scaled = def.points.map(([x, y]) => [x * 1.5, y * 1.5]);
  const dense = sampleSpline(scaled);
  const { points, dist, length, step } = resampleEven(dense, 4);
  const n = points.length;
  // Curvature at each point (1/m), from the heading change over a 24 m window.
  const curvature = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 3 + n) % n];
    const b = points[(i + 3) % n];
    const headingA = Math.atan2(points[i][1] - a[1], points[i][0] - a[0]);
    const headingB = Math.atan2(b[1] - points[i][1], b[0] - points[i][0]);
    let dh = headingB - headingA;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    curvature[i] = Math.abs(dh) / 24;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return {
    ...def,
    points,
    dist,
    length,
    step,
    count: n,
    curvature,
    corners: countCorners(points),
    bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
    lengthKm: length / 1000,
  };
}

export const TRACKS = TRACK_DEFS.map(buildTrack);

/** Heading of the centreline at index `i` (radians). */
export function trackHeading(track, i) {
  const n = track.count;
  const a = track.points[(i - 2 + n) % n];
  const b = track.points[(i + 2) % n];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Distance from (x, y) to the centreline near index `hint`; returns {index, dist, along}. */
export function nearestOnTrack(track, x, y, hint) {
  const n = track.count;
  let best = hint;
  let bestD2 = Infinity;
  for (let k = -48; k <= 48; k += 1) {
    const i = (hint + k + n * 2) % n;
    const p = track.points[i];
    const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // Refine with a second pass around the winner in case the car jumped far.
  if (bestD2 > 900) {
    for (let i = 0; i < n; i += 4) {
      const p = track.points[i];
      const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    for (let k = -8; k <= 8; k += 1) {
      const i = (best + k + n * 2) % n;
      const p = track.points[i];
      const d2 = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD2), along: track.dist[best] };
}
