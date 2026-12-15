const TAU = Math.PI * 2;
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const wrap = (value) => value - Math.floor(value);
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

function grid(i, count, width, height, maxColumns = 6) {
  const columns = Math.min(count, maxColumns, Math.max(2, Math.round(Math.sqrt(count * width / height))));
  const rows = Math.ceil(count / columns);
  const row = Math.floor(i / columns);
  const available = Math.min(columns, count - row * columns);
  return {
    x: 0.5 + (i % columns - (available - 1) / 2) * 0.86 / columns,
    y: (row + 0.5) / rows,
    columns,
    rows,
  };
}

const motion = (label, sample) => ({ label, sample, duration: 40 });
const typeSize = (w, h, scale = 1) => Math.min(92, w * 0.074, h * 0.105) * scale;

const motions = [
  {
    label: "타원 궤도", duration: 40,
    sample(i, n, t, w, h) {
      const a = TAU * (i / n + t / 40) - Math.PI / 2;
      const size = Math.min(126, Math.min(w * 0.45, h * 0.63) * (n <= 14 ? 0.23 : 3.22 / n));
      return { x: 0.5 + 0.422 * Math.cos(a), y: 0.5 + 0.378 * Math.sin(a), size };
    },
  },
  {
    label: "격자 파동", duration: 40,
    sample(i, n, t, w, h) {
      const point = grid(i, n, w, h);
      const cell = Math.min(w / point.columns, h / point.rows);
      return {
        x: point.x,
        y: point.y + 0.13 / point.rows * Math.sin(TAU * t / 10 - point.x * 5 - point.y * 2),
        size: Math.min(132, cell * 0.56),
      };
    },
  },
  {
    label: "구면", duration: 40,
    sample(i, n, t, w, h) {
      const radius = Math.min(w * 0.38, h * 0.41);
      const latitude = Math.asin(1 - 2 * (i + 0.5) / n);
      const longitude = i * Math.PI * (3 - Math.sqrt(5)) + TAU * t / 40;
      const x = Math.cos(latitude) * Math.sin(longitude);
      const unrotatedZ = Math.cos(latitude) * Math.cos(longitude);
      const unrotatedY = Math.sin(latitude);
      const tilt = 0.23;
      const y = unrotatedY * Math.cos(tilt) - unrotatedZ * Math.sin(tilt);
      const z = unrotatedY * Math.sin(tilt) + unrotatedZ * Math.cos(tilt);
      const depth = clamp((z + 1) / 2);
      const perspective = 1 / (1 - z * 0.16);
      const size = Math.min(radius * 0.28, 100);
      return {
        x: 0.5 + x * radius * perspective / w,
        y: 0.5 + y * radius * perspective / h,
        size: size * mix(0.48, 1.30, depth),
        opacity: mix(0.30, 1, depth),
        layer: 2 + Math.round(depth * 90),
      };
    },
  },
  motion("이중 궤도", (i, n, t, w, h) => {
    const inner = i % 2;
    const count = Math.ceil((n - inner) / 2);
    const a = TAU * (Math.floor(i / 2) / count + (inner ? -t / 35 : t / 40));
    const radius = inner ? 0.58 : 1;
    return { x: 0.5 + 0.412 * radius * Math.cos(a), y: 0.5 + 0.397 * radius * Math.sin(a), size: typeSize(w, h, radius * 0.38 + 0.59) };
  }),

  motion("8자 궤도", (i, n, t, w, h) => {
    const a = TAU * (i / n + t / 36);
    const depth = (1 + Math.cos(a)) / 2;
    return {
      x: 0.5 + 0.42 * Math.sin(a),
      y: 0.5 + 0.62 * Math.sin(a) * Math.cos(a) + 0.038 * Math.cos(a),
      size: typeSize(w, h, mix(0.63, 0.94, depth)),
      opacity: mix(0.47, 1, depth),
      layer: Math.round(depth * 40),
    };
  }),

  motion("자유 유영", (i, n, t, w, h) => {
    const p = grid(i, n, w, h, 7);
    const a = TAU * t / (16 + i % 5 * 4) + i * 2.39;
    return {
      x: p.x + Math.sin(a) * 0.32 / p.columns,
      y: p.y + Math.cos(a * 1.17) * 0.36 / p.rows,
      size: typeSize(w, h, mix(0.62, 1.12, (i % 5) / 4)),
    };
  }),

  motion("교차하는 행", (i, n, t, w, h) => {
    const row = i % 4;
    const slot = Math.floor(i / 4);
    const count = Math.ceil((n - row) / 4);
    const p = wrap(slot / count + (row % 2 ? -1 : 1) * t / (27 + row * 3) + row * 0.12);
    return { x: 0.06 + p * 0.88, y: 0.15 + row * 0.23, size: typeSize(w, h, 0.93), opacity: ease(clamp(Math.min(p, 1 - p) / 0.12)) };
  }),

];
