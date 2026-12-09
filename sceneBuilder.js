// sceneBuilder.js — 筆觸資料生成器（純數學，不依賴 three）
// 回傳：{ count, positions, rotations, scales, colBase, colAlt, seeds, kinds }
export function buildScene() {
  const MAX = 95000;
  const pos = new Float32Array(MAX * 3);
  const rot = new Float32Array(MAX);
  const scl = new Float32Array(MAX * 2);
  const cA = new Float32Array(MAX * 3);
  const cB = new Float32Array(MAX * 3);
  const seed = new Float32Array(MAX);
  const kind = new Float32Array(MAX);
  let n = 0;

  const TAU = Math.PI * 2;
  let rngState = 987654321;
  const rand = () => {
    rngState = (rngState * 16807) % 2147483647;
    return (rngState - 1) / 2147483646;
  };
  const rr = (a, b) => a + rand() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const hex = h => {
    const v = parseInt(h.slice(1), 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  };
  const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

  const BLUE_DEEP = hex('#0a193a'), BLUE_MID = hex('#1e3a8a'), BLUE_LIGHT = hex('#3b82f6');
  const SKY_BLUE = hex('#7dd3fc');
  const WHITE = hex('#f8fafc'), YELLOW = hex('#fde047'), GOLD = hex('#fbbf24');
  const ORANGE = hex('#f97316'), RUST = hex('#5c2318');
  const CYP_DARK = hex('#0d1410'), CYP_OLIVE = hex('#243420');
  const MTN_A = hex('#1a2450'), MTN_B = hex('#232f5e');
  const RIDGE_A = hex('#60a5fa'), RIDGE_B = hex('#fde68a');
  const HOUSE = hex('#3a4a72'), ROOF = hex('#bfdbfe'), WIN = hex('#fb923c');
  const BUSH = hex('#1e3b2a'), BUSH_HI = hex('#2f5a3c');

  function add(x, y, z, r, sx, sy, c1, c2, k) {
    if (n >= MAX) return;
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    rot[n] = r;
    scl[n * 2] = sx; scl[n * 2 + 1] = sy;
    cA[n * 3] = c1[0]; cA[n * 3 + 1] = c1[1]; cA[n * 3 + 2] = c1[2];
    cB[n * 3] = c2[0]; cB[n * 3 + 1] = c2[1]; cB[n * 3 + 2] = c2[2];
    seed[n] = rand();
    kind[n] = k;
    n++;
  }

  // —— 統一流場：雙渦旋 + 銀河光帶 + 微風 ——
  const bandY = x => lerp(-8, 22, (55 - x) / 110) + Math.sin(x * 0.09) * 2.4;
  function skyFlow(x, y) {
    const d1 = Math.hypot(x + 6, y - 8) + 0.001;
    const w1 = Math.exp(-(d1 * d1) / 120) * 1.6;
    const f1x = (y - 8) / d1 * w1, f1y = -(x + 6) / d1 * w1;
    const d2 = Math.hypot(x - 12, y - 5) + 0.001;
    const w2 = Math.exp(-(d2 * d2) / 75) * 1.6;
    const f2x = -(y - 5) / d2 * w2, f2y = (x - 12) / d2 * w2;
    const pd = Math.abs(y - bandY(x));
    const wB = Math.exp(-(pd * pd) / 24);
    let fx = f1x + f2x - wB - 0.12;
    let fy = f1y + f2y + 0.273 * wB + 0.06;
    const m = Math.hypot(fx, fy) + 0.0001;
    return [fx / m, fy / m, pd];
  }

  const dVortex = (x, y) => Math.min(Math.hypot(x + 6, y - 8), Math.hypot(x - 12, y - 5));

  // —— 天空主筆觸（渦旋中心平滑化，範圍擴大）——
  const SKY_N = 50000;
  for (let i = 0; i < SKY_N; i++) {
    const x = rr(-85, 85), y = rr(-12, 50);
    const [fx, fy, pd] = skyFlow(x, y);
    const r = Math.atan2(fy, fx);
    const flow = clamp01(1 - pd / 10);
    const v1 = Math.exp(-(Math.hypot(x + 6, y - 8) ** 2) / 140);
    const v2 = Math.exp(-(Math.hypot(x - 12, y - 5) ** 2) / 110);
    const vortex = clamp01(v1 + v2);
    let c = mix(BLUE_DEEP, BLUE_MID, clamp01((y + 12) / 62 * 0.65 + vortex * 0.55));
    c = mix(c, BLUE_LIGHT, vortex * 0.45);
    c = mix(c, WHITE, flow * 0.8);
    if (flow > 0.5) c = mix(c, YELLOW, (flow - 0.5) * 1.55);
    let sx, sy;
    if (dVortex(x, y) < 8) { sx = rr(1.4, 2.4); sy = rr(0.4, 0.6); }   // 中心區縮半
    else { sx = rr(2.8, 5.5) * (0.75 + flow * 0.55); sy = rr(0.65, 1.05); }
    add(x, y, rr(-37, -31), r, sx, sy, c, mix(c, WHITE, 0.2), 0);
  }

  // —— 渦旋長弧筆觸（天藍 / 乳白，中心區同步縮半）——
  for (const [cx, cy, R] of [[-6, 8, 7], [12, 5, 5]]) {
    for (let i = 0; i < 2600; i++) {
      const a = rand() * TAU;
      const rad = rr(R * 0.4, R * 2.6);
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      const [fx, fy] = skyFlow(x, y);
      const c = mix(BLUE_LIGHT, WHITE, rand() * 0.7);
      let sx = rr(3.5, 6.5), sy = rr(0.5, 0.9);
      if (Math.hypot(x - cx, y - cy) < 8) { sx = rr(1.4, 2.4); sy = rr(0.4, 0.6); }
      add(x, y, rr(-37, -31), Math.atan2(fy, fx), sx, sy, c, WHITE, 0);
    }
  }

  // —— 背景微星 ——
  for (let i = 0; i < 900; i++) {
    const x = rr(-80, 80), y = rr(-10, 48);
    const [fx, fy] = skyFlow(x, y);
    add(x, y, -36, Math.atan2(fy, fx), rr(1.4, 2.4), rr(0.3, 0.5), mix(BLUE_LIGHT, WHITE, rand() * 0.5), WHITE, 2);
  }

  // —— 光暈統一函式：3 圈、間距 0.85、淡黃→天藍淡出 ——
  function glowRings(cx, cy, baseRad, ringGap, kind2) {
    for (let ring = 1; ring <= 3; ring++) {
      const rad = baseRad + ring * ringGap;
      const count = 26 + ring * 12;
      for (let j = 0; j < count; j++) {
        const a = (j / count) * TAU + rand() * 0.12;
        const c = mix(YELLOW, SKY_BLUE, ((ring - 1) / 2) * 0.65 + rand() * 0.25);
        add(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, -28.6,
            a + Math.PI / 2, rr(1.4, 2.2), rr(0.35, 0.5), c, WHITE, kind2);
      }
    }
  }

  // —— 10 顆發光星辰 ——
  const STARS = [[-38, 24], [-24, 14], [-8, 28], [2, 17], [14, 26], [24, 10], [40, 8], [-34, 6], [-4, 10], [20, 32]];
  for (const [sx, sy] of STARS) {
    const size = rr(0.8, 1.5);
    for (let j = 0; j < 36; j++) {
      const a = rand() * TAU, d = rand() * size * 0.7;
      const c = mix(WHITE, YELLOW, rand() * 0.4);
      add(sx + Math.cos(a) * d, sy + Math.sin(a) * d, -29,
          Math.atan2(Math.sin(a), Math.cos(a)) + Math.PI / 2, rr(1.4, 2.2), rr(0.35, 0.5), c, WHITE, 2);
    }
    glowRings(sx, sy, size * 0.9, 0.85, 2);
  }

  // —— 右上金橘 C 字型新月（開口朝左）——
  {
    const mx = 32, my = 22, R = 4.5;
    for (let j = 0; j < 90; j++) {
      const a = rr(-1.9, 1.9);
      const rad = R + rr(-0.5, 0.5);
      add(mx + Math.cos(a) * rad, my + Math.sin(a) * rad, -28, a + Math.PI / 2,
          rr(2.2, 4.2), rr(0.6, 0.95), mix(ORANGE, GOLD, rand()), YELLOW, 1);
    }
    for (let j = 0; j < 40; j++) {
      const a = rr(-1.4, 1.4), rad = rr(1.1, 3.1);
      add(mx + Math.cos(a) * rad, my + Math.sin(a) * rad, -27.8, a + Math.PI / 2,
          rr(1.8, 3.4), rr(0.55, 0.85), mix(ORANGE, YELLOW, rand() * 0.6), ORANGE, 1);
    }
    glowRings(mx, my, R + 0.6, 0.85, 1);
  }

  // —— 左前景火焰狀絲柏樹（Y=-28~25，深炭黑/墨綠壓住紅褐）——
  {
    const baseX = -26, baseY = -28, topY = 25;
    for (let j = 0; j < 3000; j++) {
      const t = Math.pow(rand(), 0.85);
      const y = baseY + t * (topY - baseY);
      const wiggle = Math.sin(t * 6.3) * 1.3 + Math.sin(t * 12.7) * 0.5;
      const width = lerp(4.5, 0.3, Math.pow(t, 1.35));
      const x = baseX + wiggle + rr(-width * 0.45, width * 0.45);
      const r = Math.PI * 0.5 + Math.sin(t * 6.3) * 0.08 + rr(-0.05, 0.05);
      const roll = rand();
      const c = roll < 0.42 ? CYP_DARK : (roll < 0.82 ? CYP_OLIVE : RUST);
      add(x, y, 5 + rr(-0.4, 0.4), r, rr(1.5, 2.8), rr(0.45, 0.75), c, mix(c, RUST, 0.35), 3.5);
    }
  }

  // —— 兩層起伏山脈（稜線高光細小短筆觸）——
  function ridgeStrokes(z, ridgeFn, colBase, colHi, xStep, yStep) {
    for (let x = -82; x <= 82; x += xStep) {
      const ridge = ridgeFn(x);
      const slope = (ridgeFn(x + 2) - ridgeFn(x - 2)) / 4;
      add(x, ridge, z, Math.atan2(slope, 1), 1.5, 0.3, colHi, WHITE, 4);
      for (let y = ridge - 2; y > -29; y -= yStep) {
        const depth = clamp01((ridge - y) / 22);
        const c = mix(colBase, colHi, (1 - depth) * 0.25 + rand() * 0.12);
        add(x + rr(-0.5, 0.5), y, z + rr(-0.6, 0.6), Math.PI / 2 + rr(-0.12, 0.12),
            rr(2.6, 4.6), rr(0.5, 0.8), c, mix(c, WHITE, 0.12), 4);
      }
    }
  }
  ridgeStrokes(-18, x => -13 + Math.sin(x * 0.085 + 1.2) * 2.6 + Math.sin(x * 0.21 + 0.5) * 1.3, MTN_A, RIDGE_A, 1.5, 2.6);
  ridgeStrokes(-12.5, x => -9.5 + Math.sin(x * 0.07 + 2.0) * 2.4 + Math.sin(x * 0.17) * 1.5, MTN_B, RIDGE_B, 1.35, 2.3);

  // —— 山腳下：18 間小屋（屋頂縮小）——
  const HOUSES = [-48, -41, -34, -27, -21, -16, -11, -6, 9, 14, 19, 24, 29, 35, 40, 45, -44, -13];
  for (const hx of HOUSES) {
    const w = rr(3.5, 5), h = rr(3, 5.5), hy = rr(-27, -23);
    for (let yy = hy; yy < hy + h; yy += 1.5) {
      for (let xx = hx - w / 2; xx < hx + w / 2; xx += 1.1) {
        add(xx + rr(-0.2, 0.2), yy, -11.5, Math.PI / 2, rr(1.6, 2.6), rr(0.4, 0.6), HOUSE, HOUSE, 4);
      }
    }
    const roofH = w * 0.55;
    for (let yy = 0; yy < roofH; yy += 0.9) {
      const halfW = w / 2 * (1 - yy / roofH);
      for (let xx = hx - halfW; xx < hx + halfW; xx += 1.0) {
        add(xx, hy + h + yy, -11.4, (xx < hx ? 0.45 : -0.45) + rr(-0.1, 0.1), 1.6, 0.45, ROOF, WHITE, 4);
      }
    }
    add(hx, hy + h * 0.45, -11.3, Math.PI / 2, rr(0.9, 1.3), 0.5, WIN, YELLOW, 4);
    add(hx + rr(-1.2, 1.2), hy + h * 0.3, -11.3, Math.PI / 2, 0.9, 0.42, WIN, GOLD, 4);
  }

  // —— 灰藍教堂鐘樓（尖頂三角錐）——
  {
    const cx = 4, cyBase = -26.5;
    for (let yy = cyBase; yy < cyBase + 8; yy += 1.2) {
      for (let xx = cx - 2.4; xx <= cx + 2.4; xx += 1.0) {
        add(xx + rr(-0.2, 0.2), yy, -11.2, Math.PI / 2 + rr(-0.08, 0.08),
            rr(1.5, 2.3), rr(0.42, 0.6), hex('#5a6b8c'), hex('#8fa3c8'), 4);
      }
    }
    for (let yy = 0; yy < 5.5; yy += 0.9) {
      const halfW = 2.4 * (1 - yy / 5.5);
      const slope = 2.4 / 5.5;
      for (let xx = cx - halfW; xx <= cx + halfW; xx += 1.0) {
        const r = Math.PI / 2 + (xx < cx ? slope : -slope) * (1 - (yy / 5.5) * 0.5);
        add(xx, cyBase + 8 + yy, -11.1, r, rr(1.6, 2.4), rr(0.4, 0.55), hex('#3f4f73'), hex('#93c5fd'), 4);
      }
    }
    add(cx, cyBase + 13.9, -11.0, Math.PI / 2, 1.2, 0.4, WHITE, YELLOW, 4);
    add(cx, cyBase + 4.5, -11.0, Math.PI / 2, 1.1, 0.5, WIN, YELLOW, 4);
  }

  // —— 深綠圓弧灌木叢 ——
  for (let i = 0; i < 42; i++) {
    const bx = rr(-80, 80), by = rr(-28, -23), rad = rr(1.2, 2.6);
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * TAU * 0.85 - Math.PI * 0.925;
      add(bx + Math.cos(a) * rad, by + Math.sin(a) * rad * 0.6, -11.4, a + Math.PI / 2,
          rr(1.6, 2.6), rr(0.4, 0.55), rand() < 0.3 ? BUSH_HI : BUSH, BUSH_HI, 4);
    }
  }

  return {
    count: n,
    positions: pos.subarray(0, n * 3),
    rotations: rot.subarray(0, n),
    scales: scl.subarray(0, n * 2),
    colBase: cA.subarray(0, n * 3),
    colAlt: cB.subarray(0, n * 3),
    seeds: seed.subarray(0, n),
    kinds: kind.subarray(0, n)
  };
}