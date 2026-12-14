const { sin, cos, PI, random: R } = Math,
  tau = 2 * PI;
const noise = () => R() + R() + R() - 1.5;
export const names = ["银河", "土星", "太阳", "海王星", "木星"];
// Each particle has three position components (x, y, z) and three color components (r, g, b).
export function shape(mode, particleCount) {
  const pos = [],
    rgb = [];
  for (let i = 0; i < particleCount; i++) {
    let a = R() * tau,
      r = R(),
      x,
      y,
      z,
      h;
    if (mode === 0) {
      // Galaxy: a central bulge and four spiral arms.
      const core = i < particleCount * 0.16;
      r = core ? r ** 1.6 * 0.16 : r ** 1.18;
      a =
        ((i % 4) * PI) / 2 +
        r * 4.6 +
        noise() * (i % 3 ? 0.22 : 1.7) +
        0.076 * sin(26 * r + (i % 4)) +
        0.025 * sin(85 * r);
      const d = r * (1.12 + noise() * 0.06);
      x = d * cos(a);
      y = d * sin(a);
      z = noise() * (0.022 + 0.024 * Math.exp(-r * 9) + r * 0.042);
      h =
        r < 0.17 + noise() * 0.14
          ? [1, 0.66, 0.34]
          : r < 0.59 + noise() * 0.35
            ? [0.16, 0.81, 1]
            : [0.29, 0.34, 1];
      if (i % 5 === 0) h = [0.76, 0.89, 1];
      if (i % 13 === 0 && r > 0.34) h = [1, 0.28, 0.57];
      if (r > 0.84) h = h.map((v) => v * (1.05 - r) * 4.8);
    } else if (mode === 1) {
      // Saturn: alternate between particles on the sphere and in the rings.
      const ring = i % 2,
        u = 2 * R() - 1,
        d = ring
          ? 0.615 + 0.44 * r + (r > 0.64 ? 0.045 : 0)
          : Math.sqrt(1 - u * u) * 0.49;
      x = d * cos(a);
      y = d * sin(a);
      z = ring ? noise() * 0.009 : u * 0.49;
      h = ring
        ? [1, 0.74 + 0.21 * cos(56 * r), 0.43 + 0.22 * cos(17 * r)]
        : [0.89, 0.56 + 0.15 * sin(u * 27), 0.28];
    } else {
      // Sample height and azimuth uniformly. Before tilting, Z is the spin axis.
      const u = 2 * R() - 1,
        lat = Math.asin(u),
        radius = 0.61;
      const d = radius * Math.sqrt(1 - u * u);
      x = d * cos(a);
      y = d * sin(a);
      z = u * radius;
      const band = u + 0.025 * sin(6 * a + 3 * lat) + 0.009 * noise();
      if (mode === 2) {
        const flare = i % 5 === 0,
          grain = sin(33 * lat + sin(a * 14)) + cos(42 * a + lat * 18);
        const f = flare ? 1 + 0.39 * r ** 4 : 1 + grain * 0.012;
        x *= f;
        y *= f;
        z *= f;
        h = flare ? [1, 0.13, 0.01] : [1, 0.31 + 0.1 * grain, 0.022];
      } else if (mode === 3) {
        const ice = sin(23 * band + sin(a * 2)) > 0.94 || Math.abs(u) > 0.93;
        h = ice ? [0.36, 0.8, 1] : [0.025, 0.22 + 0.18 * cos(6 * band), 0.95];
        if (i % 10 === 0) {
          const ring = 0.82 + (i % 20 ? 0.13 : 0) + 0.014 * r;
          x = ring * cos(a);
          y = ring * sin(a);
          z = 0;
          h = [0.08, 0.5, 1];
        }
      } else if (mode === 4) {
        const spot = Math.hypot((a - 1.28) * 0.52, u - 0.25),
          stripe = cos(band * 21) + 0.42 * sin(band * 48);
        h =
          spot < 0.14
            ? [1, 0.12, 0.04]
            : stripe > 0.2
              ? [0.84, 0.32, 0.13]
              : [1, 0.8, 0.6];
      }
    }
    pos.push(x, y, z);
    rgb.push(...h);
  }
  return { pos: new Float32Array(pos), rgb: new Float32Array(rgb) };
}
