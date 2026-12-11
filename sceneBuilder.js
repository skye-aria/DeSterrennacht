// sceneBuilder.js — 筆觸資料生成器（純數學，不依賴 three）
// 回傳：{ count, positions, rotations, scales, colBase, colAlt, seeds, kinds }
export function buildScene() {
  const MAX = 130000;
  const pos = new Float32Array(MAX * 3), rot = new Float32Array(MAX);
  const scl = new Float32Array(MAX * 2);
  const cA = new Float32Array(MAX * 3), cB = new Float32Array(MAX * 3);
  const seed = new Float32Array(MAX), kind = new Float32Array(MAX);
  let n = 0;

  const TAU = Math.PI * 2;
  let rngState = 987654321;
  const rand = () => { rngState = (rngState * 16807) % 2147483647; return (rngState - 1) / 2147483646; };
  const rr = (a, b) => a + rand() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hex = h => { const v = parseInt(h.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
  const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

  // —— 梵谷調色盤 ——
  const DEEP = hex('#0a193a'), COBALT = hex('#1d4ed8'), INDIGO = hex('#24194d');
  const TEAL_D = hex('#176b73'), TEAL_L = hex('#2b9398'), SKY = hex('#4ea8de');
  const WHITE = hex('#f1f5f9'), YELLOW = hex('#fde047');
  const ORANGE = hex('#f97316'), RUST = hex('#4a1912'), OCHRE = hex('#6b321a');
  const CYP_DARK = hex('#0d1410'), CYP_OLIVE = hex('#243420');
  const MTN_FAR = hex('#162955'), MTN_MID = hex('#271e52'), MTN_NEAR = hex('#133c46');
  const HI_FAR = hex('#60a5fa'), HI_MID = hex('#818cf8'), HI_NEAR = hex('#5eead4');
  const HOUSE = hex('#3a4a72'), ROOF = hex('#bfdbfe'), WIN = hex('#fb923c');
  const BUSH = hex('#1e3b2a'), BUSH_HI = hex('#2f5a3c');

  function add(x, y, z, r, sx, sy, c1, c2, k) {
    if (n >= MAX) return;
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    rot[n] = r; scl[n * 2] = sx; scl[n * 2 + 1] = sy;
    cA[n * 3] = c1[0]; cA[n * 3 + 1] = c1[1]; cA[n * 3 + 2] = c1[2];
    cB[n * 3] = c2[0]; cB[n * 3 + 1] = c2[1]; cB[n * 3 + 2] = c2[2];
    seed[n] = rand(); kind[n] = k; n++;
  }

  // —— 統一球面座標映射（R = 72，theta 正前方=0，phi 為仰角）——
  const SKY_R = 72;
  const PHI_MAX = Math.PI * 0.49;

  // —— 前方構圖：2D 流場（渦旋 + 斜貫光帶）——
  // 注意：渦旋衰減分母已收銳利（120→38、75→22），半徑縮小約 45%
  const bandY = x => lerp(-8, 22, (55 - x) / 110) + Math.sin(x * 0.09) * 2.4;
  function frontFlow(u, v) {
    const d1 = Math.hypot(u + 6, v - 8) + 0.001;
    const w1 = Math.exp(-(d1 * d1) / 38) * 1.9;
    const f1x = (v - 8) / d1 * w1, f1y = -(u + 6) / d1 * w1;
    const d2 = Math.hypot(u - 12, v - 5) + 0.001;
    const w2 = Math.exp(-(d2 * d2) / 22) * 1.9;
    const f2x = -(v - 5) / d2 * w2, f2y = (u - 12) / d2 * w2;
    const pd = Math.abs(v - bandY(u));
    const wB = Math.exp(-(pd * pd) / 24);
    let fx = f1x + f2x - wB - 0.12;
    let fy = f1y + f2y + 0.273 * wB + 0.06;
    const m = Math.hypot(fx, fy) + 0.0001;
    return [fx / m, fy / m, pd];
  }
  // —— 背面流場：連綿波浪雲海 ——
  function backFlow(theta, phi) {
    const w = Math.sin(theta * 3.0 + phi * 2.2);
    const fx = Math.cos(phi * 2.3 - theta * 2.1) * 0.72 + w * 0.28;
    const fy = Math.sin(phi * 1.7 + theta * 3.1) * 0.72;
    const m = Math.hypot(fx, fy) + 0.0001;
    return [fx / m, fy / m];
  }
  // —— 顏色函式 ——
  function frontColor(u, v) {
    const wave = Math.sin(u * 0.08 + Math.sin(v * 0.12) * 2.5);
    const band = (wave * 0.5 + 0.5) * 0.62 + clamp01((v + 12) / 62) * 0.38;
    let c;
    if (band < 0.24) c = mix(DEEP, INDIGO, band / 0.24);
    else if (band < 0.46) c = mix(INDIGO, COBALT, (band - 0.24) / 0.22);
    else if (band < 0.62) c = mix(COBALT, TEAL_D, (band - 0.46) / 0.16);
    else if (band < 0.8) c = mix(TEAL_L, SKY, (band - 0.62) / 0.18);
    else c = mix(SKY, WHITE, (band - 0.8) / 0.2);
    return [c, band];
  }
  function backColor(y, phi, theta) {
    const band = clamp01((y + 18) / 110);
    let c;
    if (band < 0.30) c = mix(DEEP, INDIGO, band / 0.30);
    else if (band < 0.55) c = mix(INDIGO, COBALT, (band - 0.30) / 0.25);
    else if (band < 0.78) c = mix(COBALT, TEAL_D, (band - 0.55) / 0.23);
    else c = mix(TEAL_L, SKY, (band - 0.78) / 0.22);
    const streak = Math.sin(phi * 2.5 + theta * 4.0) * 0.5 + 0.5;
    c = mix(c, SKY, streak * 0.35);
    return c;
  }
  // —— 平坦座標 → 球面座標（z=-40 的方向投影）——
  function addFlat(x, y, radius, r, sx, sy, c1, c2, k) {
    const m = Math.hypot(x, y, 40);
    const dx = x / m, dy = y / m, dz = -40 / m;
    add(dx * radius, dy * radius, dz * radius, r, sx, sy, c1, c2, k);
  }

  // —— 統一天穹筆觸 ——
  function addSkyStroke(theta, phi) {
    const d = [Math.cos(phi) * Math.sin(theta), Math.sin(phi), -Math.cos(phi) * Math.cos(theta)];
    const rad = SKY_R + rr(-1.2, 1.2);
    const px = d[0] * rad, py = d[1] * rad, pz = d[2] * rad;
    // 正前方權重（|theta|<0.85 為 1，向兩側/背面 smoothstep 衰減至 0）
    const frontW = 1.0 - smoothstep(0.85, 1.75, Math.abs(theta));
    // 平坦等效座標（供前方構圖邏輯使用）
    const u = clamp(40 * Math.tan(theta), -95, 95);
    const v = clamp(40 * Math.tan(phi) / Math.max(0.25, Math.cos(theta)), -14, 52);
    // 流場
    const [fxf, fyf, pd] = frontFlow(u, v);
    const [fxb, fyb] = backFlow(theta, phi);
    const fx = fxf * frontW + fxb * (1 - frontW);
    const fy = fyf * frontW + fyb * (1 - frontW);
    const m2 = Math.hypot(fx, fy) + 0.0001;
    const fxr = fx / m2, fyr = fy / m2;
    // 顏色
    const [cF, bandF] = frontColor(u, v);
    const d1f = Math.hypot(u + 6, v - 8);
    const d2f = Math.hypot(u - 12, v - 5);
    const vortex = clamp01(Math.exp(-(d1f * d1f) / 38) + Math.exp(-(d2f * d2f) / 22)) * frontW;
    // 流場白化：渦旋內幾乎不加，讓渦旋保持深淺線條感
    const flowBoost = clamp01(1 - pd / 10) * frontW * (1 - vortex * 0.85);
    let cFront = mix(cF, TEAL_D, vortex * 0.22);
    cFront = mix(cFront, WHITE, flowBoost * 0.45);
    if (flowBoost > 0.5) cFront = mix(cFront, YELLOW, (flowBoost - 0.5) * 1.2);
    // 渦旋內：深普魯士藍 + 鈷藍 + 青綠交錯，少量細長乳白流線
    if (vortex > 0.15) {
      const vT = clamp01(vortex);
      cFront = mix(cFront, COBALT, vT * 0.45);
      if (rand() < vT * 0.55) cFront = mix(cFront, TEAL_L, 0.55);
    }
    const cBack = backColor(py, phi, theta);
    let c = mix(cBack, cFront, frontW);
    // 渦旋內的細長乳白流線（細長筆觸、高明度）
    const isThinStream = vortex > 0.35 && rand() < vortex * 0.42;
    if (isThinStream) c = mix(WHITE, cFront, 0.22);
    const j = rr(-0.07, 0.07);
    c = [clamp01(c[0] + j), clamp01(c[1] + j * 0.8), clamp01(c[2] + j * 0.6)];
    const c2 = bandF > 0.46 ? mix(c, WHITE, 0.4) : mix(c, TEAL_L, 0.45);
    // 尺寸
    const backSX = rr(2.6, 5.4), backSY = rr(0.6, 1.0);
    let frontSX, frontSY;
    if (isThinStream) { frontSX = rr(1.4, 2.6); frontSY = rr(0.30, 0.42); }
    else if (d1f < 8 || d2f < 8) { frontSX = rr(1.3, 2.2); frontSY = rr(0.34, 0.50); }
    else { frontSX = rr(2.8, 5.5) * (0.75 + flowBoost * 0.45); frontSY = rr(0.65, 1.05); }
    const sx = backSX * (1 - frontW) + frontSX * frontW;
    const sy = backSY * (1 - frontW) + frontSY * frontW;
    const r = Math.atan2(fyr, fxr) + rr(-0.05, 0.05);
    add(px, py, pz, r, sx, sy, c, c2, 0);
  }

  // 前方構圖（密集，theta 集中於前方）
  for (let i = 0; i < 40000; i++) addSkyStroke(rr(-1.35, 1.35), rr(-0.15, PHI_MAX));
  // 四周與背面（完整 360 度環繞）
  for (let i = 0; i < 18000; i++) addSkyStroke(rr(-Math.PI, Math.PI), rr(-0.15, PHI_MAX));

  // —— 渦旋長弧筆觸（前方，球面投影）——
  // 三色分流：細長乳白流線 / 鈷藍-青綠 / 深普魯士藍，呈螺旋深淺線條
  for (const [cx, cy, R] of [[-6, 8, 7], [12, 5, 5]]) {
    for (let i = 0; i < 2400; i++) {
      const a = rand() * TAU, rad = rr(R * 0.4, R * 2.6);
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      const [fx, fy] = frontFlow(x, y);
      const roll = rand();
      let c, sx, sy;
      if (roll < 0.45) {
        // 細長乳白流線
        c = mix(WHITE, TEAL_L, rand() * 0.3);
        sx = rr(2.5, 5.5); sy = rr(0.32, 0.48);
      } else if (roll < 0.75) {
        // 鈷藍 / 青綠
        c = mix(COBALT, TEAL_D, rand() * 0.55);
        sx = rr(1.6, 3.0); sy = rr(0.38, 0.52);
      } else {
        // 深普魯士藍 / 靛藍
        c = mix(DEEP, INDIGO, rand() * 0.6);
        sx = rr(1.6, 2.8); sy = rr(0.36, 0.50);
      }
      if (Math.hypot(x - cx, y - cy) < 8) { sx = Math.min(sx, 2.2); sy = Math.min(sy, 0.44); }
      addFlat(x, y, SKY_R - 2, Math.atan2(fy, fx), sx, sy, c, mix(c, TEAL_L, 0.4), 0);
    }
  }

  // —— 亮黃/青綠點彩（前方，球面投影）——
  for (let i = 0; i < 2400; i++) {
    const x = rr(-90, 90), y = rr(-10, 48);
    const [fx, fy] = frontFlow(x, y);
    const c = rand() < 0.55 ? YELLOW : TEAL_L;
    addFlat(x, y, SKY_R - 1.5, Math.atan2(fy, fx), rr(1.6, 3.2), rr(0.4, 0.6), c, mix(c, WHITE, 0.3), 2);
  }

  // —— 碎黃/青綠/乳白/靛紫油彩點綴（360° 全天穹）——
  for (let i = 0; i < 9000; i++) {
    const theta = rr(-Math.PI, Math.PI);
    const phi = rr(0.05, PHI_MAX);
    const d = [Math.cos(phi) * Math.sin(theta), Math.sin(phi), -Math.cos(phi) * Math.cos(theta)];
    const rad = SKY_R - rr(1.5, 3.0);
    const x = d[0] * rad, y = d[1] * rad, z = d[2] * rad;
    const [fx, fy] = backFlow(theta, phi);
    const r = Math.atan2(fy, fx) + rr(-0.1, 0.1);
    const roll = rand();
    let c;
    if (roll < 0.34) c = YELLOW;
    else if (roll < 0.62) c = TEAL_L;
    else if (roll < 0.82) c = WHITE;
    else c = mix(INDIGO, COBALT, rand());
    add(x, y, z, r, rr(1.3, 3.0), rr(0.34, 0.50), c, mix(c, SKY, 0.35), 2);
  }

  // —— 光暈統一函式：手繪毛邊化 ——
  function glowRings(cx, cy, baseRad, kind2, radius) {
    for (let ring = 1; ring <= 3; ring++) {
      const radBase = baseRad + ring * 0.85;
      const count = 26 + ring * 12;
      for (let j = 0; j < count; j++) {
        const a = (j / count) * TAU + rand() * 0.12;
        if (ring >= 2 && rand() < 0.35) continue;
        const rad = radBase + rr(-0.65, 0.65);
        const fade = 1.0 - (ring - 1) * 0.18;
        const c = mix(YELLOW, SKY, clamp01(0.30 + ((ring - 1) / 2) * 0.60 + rand() * 0.25));
        const cc = [c[0] * fade, c[1] * fade, c[2] * fade];
        addFlat(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, radius,
                a + Math.PI / 2 + rr(-0.28, 0.28), rr(1.4, 2.2 + ring * 0.8), rr(0.35, 0.5), cc, mix(cc, SKY, 0.4), kind2);
      }
    }
  }

  // —— 10 顆星辰（前方，球面投影）——
  const STARS = [[-38, 24], [-24, 14], [-8, 28], [2, 17], [14, 26], [24, 10], [40, 8], [-34, 6], [-4, 10], [20, 32]];
  for (const [sx, sy] of STARS) {
    const size = rr(0.8, 1.5);
    for (let j = 0; j < 34; j++) {
      const a = rand() * TAU, d = rand() * size * 0.7;
      const c = mix(WHITE, YELLOW, rand() * 0.4);
      addFlat(sx + Math.cos(a) * d, sy + Math.sin(a) * d, SKY_R - 3, a + Math.PI / 2, rr(1.4, 2.2), rr(0.35, 0.5), c, mix(c, SKY, 0.35), 2);
    }
    glowRings(sx, sy, size * 0.9, 2, SKY_R - 3.5);
  }

  // —— 右上金橘新月（前方，球面投影）——
  {
    const mx = 32, my = 22, R = 4.5;
    for (let j = 0; j < 90; j++) {
      const a = rr(-1.9, 1.9), rad = R + rr(-0.5, 0.5);
      addFlat(mx + Math.cos(a) * rad, my + Math.sin(a) * rad, SKY_R - 3.5, a + Math.PI / 2, rr(2.2, 4.2), rr(0.6, 0.95), mix(ORANGE, YELLOW, rand()), YELLOW, 1);
    }
    for (let j = 0; j < 40; j++) {
      const a = rr(-1.4, 1.4), rad = rr(1.1, 3.1);
      addFlat(mx + Math.cos(a) * rad, my + Math.sin(a) * rad, SKY_R - 3.2, a + Math.PI / 2, rr(1.8, 3.4), rr(0.55, 0.85), mix(ORANGE, YELLOW, rand() * 0.6), ORANGE, 1);
    }
    glowRings(mx, my, R + 0.6, 1, SKY_R - 3.8);
  }

  // —— 左前景絲柏樹 ——
  {
    const baseY = -28;
    const BRANCHES = [
      { bx: -26.0, top: 38.0, amp: 4.6, phase: 0.0, bw: 12.0, count: 1900 },
      { bx: -33.5, top: 30.0, amp: 5.0, phase: 2.1, bw: 8.0,  count: 800 },
      { bx: -18.5, top: 33.0, amp: 5.5, phase: 4.0, bw: 7.5,  count: 800 },
      { bx: -30.5, top: 25.5, amp: 4.0, phase: 5.5, bw: 6.5,  count: 650 }
    ];
    for (const B of BRANCHES) {
      for (let j = 0; j < B.count; j++) {
        const t = Math.pow(rand(), 0.82);
        const y = baseY + t * (B.top - baseY);
        const xCurve = Math.sin(t * 5.6 + B.phase) * B.amp * (0.35 + 0.65 * t);
        const dxdt = B.amp * (0.35 + 0.65 * t) * Math.cos(t * 5.6 + B.phase) * 5.6;
        const dydt = B.top - baseY;
        const width = lerp(B.bw, 0.35, Math.pow(t, 1.35));
        const x = B.bx + xCurve + rr(-width * 0.42, width * 0.42);
        const r = Math.atan2(dydt, dxdt) + rr(-0.06, 0.06);
        const roll = rand();
        const c = roll < 0.40 ? CYP_DARK : (roll < 0.70 ? CYP_OLIVE : (roll < 0.88 ? RUST : OCHRE));
        const c2 = mix(c, roll < 0.5 ? RUST : OCHRE, 0.32);
        add(x, y, 5 + rr(-0.4, 0.4), r, rr(1.5, 2.8), rr(0.45, 0.8), c, c2, 3.5);
      }
    }
  }

  // —— 前方扇形三層山脈 ——
  const LAYERS = [
    { z: -26, fn: x => -8 + Math.sin(x * 0.11 + 1.3) * 2.2 + Math.sin(x * 0.23 + 0.4) * 1.5 + Math.sin(x * 0.041 + 2.1) * 2.2, base: MTN_FAR, hi: HI_FAR, xStep: 1.6, yStep: 2.7 },
    { z: -18, fn: x => -11 + Math.sin(x * 0.09 + 2.0) * 2.4 + Math.sin(x * 0.19 + 0.9) * 1.6 + Math.sin(x * 0.033 + 0.3) * 1.9, base: MTN_MID, hi: HI_MID, xStep: 1.5, yStep: 2.4 },
    { z: -10, fn: x => -14.5 + Math.sin(x * 0.07 + 2.6) * 2.2 + Math.sin(x * 0.17 + 0.2) * 1.4 + Math.sin(x * 0.05 + 1.4) * 2.1, base: MTN_NEAR, hi: HI_NEAR, xStep: 1.4, yStep: 2.1 }
  ];
  for (const L of LAYERS) {
    for (let x = -82; x <= 82; x += L.xStep) {
      const z = -10 + 0.0008 * x * x + (L.z - -10);
      const ridge = L.fn(x);
      const slope = (L.fn(x + 2) - L.fn(x - 2)) / 4;
      add(x, ridge, z, Math.atan2(slope, 1), 1.5, 0.3, L.hi, mix(L.hi, WHITE, 0.3), 4);
      for (let y = ridge - 2; y > -29; y -= L.yStep) {
        const depth = clamp01((ridge - y) / 22);
        const c = mix(L.base, L.hi, (1 - depth) * 0.22 + rand() * 0.12);
        add(x + rr(-0.5, 0.5), y, z + rr(-0.5, 0.5), Math.PI / 2 + rr(-0.12, 0.12), rr(2.6, 4.6), rr(0.5, 0.8), c, mix(c, INDIGO, 0.35), 4);
      }
    }
  }

  // —— 360° 環形山脈 ——
  const RING_LAYERS = [
    { R: 80, base: MTN_FAR, hi: HI_FAR, xStep: 1.9, yStep: 3.0, sMul: 1.35, fn: x => -8 + Math.sin(x * 0.11 + 1.3) * 2.2 + Math.sin(x * 0.23 + 0.4) * 1.5 + Math.sin(x * 0.041 + 2.1) * 2.2 },
    { R: 74, base: MTN_MID, hi: HI_MID, xStep: 1.8, yStep: 2.6, sMul: 1.25, fn: x => -11 + Math.sin(x * 0.09 + 2.0) * 2.4 + Math.sin(x * 0.19 + 0.9) * 1.6 + Math.sin(x * 0.033 + 0.3) * 1.9 },
    { R: 68, base: MTN_NEAR, hi: HI_NEAR, xStep: 1.6, yStep: 2.3, sMul: 1.15, fn: x => -14.5 + Math.sin(x * 0.07 + 2.6) * 2.2 + Math.sin(x * 0.17 + 0.2) * 1.4 + Math.sin(x * 0.05 + 1.4) * 2.1 }
  ];
  for (const L of RING_LAYERS) {
    const step = L.xStep / L.R;
    for (let phi = 1.45; phi < TAU - 1.45; phi += step) {
      const x = Math.sin(phi) * L.R;
      const z = -Math.cos(phi) * L.R;
      const ridge = L.fn(L.R * Math.sin(phi)) + Math.sin(phi * 2.3 + 0.9) * 1.6;
      add(x, ridge, z, 0, 2.2 * L.sMul, 0.35, L.hi, mix(L.hi, WHITE, 0.3), 4);
      for (let y = ridge - 2; y > -31; y -= L.yStep) {
        const depth = clamp01((ridge - y) / 24);
        const c = mix(L.base, L.hi, (1 - depth) * 0.22 + rand() * 0.12);
        add(x + rr(-0.6, 0.6), y, z + rr(-0.6, 0.6), Math.PI / 2 + rr(-0.1, 0.1), rr(2.6, 4.6) * L.sMul, rr(0.5, 0.8), c, mix(c, INDIGO, 0.35), 4);
      }
    }
  }

  // —— 小鎮 ——
  const HOUSES = [-48, -41, -34, -27, -21, -16, -11, -6, 9, 14, 19, 24, 29, 35, 40, 45, -44, -13];
  for (const hx of HOUSES) {
    const hz = rr(-14, -4);
    const w = rr(3.5, 5), h = rr(3, 5.5), hy = rr(-17.5, -15.5);
    for (let yy = hy; yy < hy + h; yy += 1.5)
      for (let xx = hx - w / 2; xx < hx + w / 2; xx += 1.1)
        add(xx + rr(-0.2, 0.2), yy, hz, Math.PI / 2, rr(1.6, 2.6), rr(0.4, 0.6), HOUSE, mix(HOUSE, SKY, 0.3), 4);
    const roofH = w * 0.55;
    for (let yy = 0; yy < roofH; yy += 0.9) {
      const halfW = w / 2 * (1 - yy / roofH);
      for (let xx = hx - halfW; xx < hx + halfW; xx += 1.0)
        add(xx, hy + h + yy, hz, (xx < hx ? 0.45 : -0.45) + rr(-0.1, 0.1), 1.6, 0.45, ROOF, mix(ROOF, SKY, 0.3), 4);
    }
    add(hx, hy + h * 0.45, hz, Math.PI / 2, rr(0.9, 1.3), 0.5, WIN, YELLOW, 5);
    add(hx + rr(-1.2, 1.2), hy + h * 0.3, hz, Math.PI / 2, 0.9, 0.42, WIN, ORANGE, 5);
  }

  // —— 灰藍教堂鐘樓 ——
  {
    const cx = 4, cyBase = -17, cz = -9;
    const WALL = hex('#5a6b8c'), WALL_HI = hex('#93c5fd'), ROOF_C = hex('#3f4f73');
    for (let yy = cyBase; yy < cyBase + 8; yy += 1.2)
      for (let xx = cx - 2.4; xx <= cx + 2.4; xx += 1.0)
        add(xx + rr(-0.2, 0.2), yy, cz, Math.PI / 2 + rr(-0.08, 0.08), rr(1.5, 2.3), rr(0.42, 0.6), WALL, mix(WALL, SKY, 0.3), 4);
    for (let yy = 0; yy < 5.5; yy += 0.9) {
      const halfW = 2.4 * (1 - yy / 5.5), slope = 2.4 / 5.5;
      for (let xx = cx - halfW; xx <= cx + halfW; xx += 1.0)
        add(xx, cyBase + 8 + yy, cz, Math.PI / 2 + (xx < cx ? slope : -slope) * (1 - (yy / 5.5) * 0.5), rr(1.6, 2.4), rr(0.4, 0.55), ROOF_C, mix(ROOF_C, WALL_HI, 0.4), 4);
    }
    add(cx, cyBase + 13.9, cz, Math.PI / 2, 1.2, 0.4, WHITE, YELLOW, 4);
    add(cx, cyBase + 4.5, cz, Math.PI / 2, 1.1, 0.5, WIN, YELLOW, 5);
  }

  // —— 360° 環繞灌木叢 ——
  for (let i = 0; i < 45; i++) {
    const phi = rr(0, TAU);
    const rad = rr(18, 58);
    const bx = Math.sin(phi) * rad;
    const bz = -Math.cos(phi) * rad;
    const by = groundYLocal(bx, bz) + rr(0.5, 2.0);
    const r = rr(1.2, 2.6);
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * TAU * 0.85 - Math.PI * 0.925;
      const c = rand() < 0.3 ? BUSH_HI : BUSH;
      add(bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.6, bz, a + Math.PI / 2, rr(1.6, 2.6), rr(0.4, 0.55), c, mix(c, TEAL_L, 0.35), 4);
    }
  }

  // —— 360° 立體起伏草坡 ——
  const GR_DEEP = hex('#0d2b22'), GR_BLUE = hex('#123842');
  const GR_OLIVE = hex('#2d5a27'), GR_LIME = hex('#4d7c2c'), GR_OCHRE = hex('#856822');

  function groundYLocal(x, z) {
    let y = -19.5 + Math.sin(x * 0.06 + 0.8) * 2.2 + Math.sin(x * 0.14 + 2.2) * 1.3;
    y += Math.sin(z * 0.35 + x * 0.05) * 0.9;
    const d2 = (x + 26) * (x + 26) + (z - 5) * (z - 5);
    y += 5.5 * Math.exp(-d2 / 55);
    y += 1.6 * (1 - clamp01((z + 8) / 24));
    return y;
  }

  function addGroundStroke(x, z) {
    const gy = groundYLocal(x, z);
    const depth = Math.pow(rand(), 1.35) * 11.0;
    const y = gy - depth + rr(-0.4, 0.4);
    const slope = (groundYLocal(x + 2, z) - groundYLocal(x - 2, z)) / 4;
    const r = rr(35, 145) * Math.PI / 180 + Math.atan2(slope, 1) * 0.8 + Math.sin(x * 0.1 + z * 0.2) * 0.15 + rr(-0.12, 0.12);
    const hNorm = clamp01((y + 22) / 9);
    let c;
    if (hNorm < 0.35) c = mix(GR_DEEP, GR_BLUE, hNorm / 0.35);
    else if (hNorm < 0.7) c = mix(GR_BLUE, GR_OLIVE, (hNorm - 0.35) / 0.35);
    else c = mix(GR_OLIVE, GR_LIME, (hNorm - 0.7) / 0.3);
    if (hNorm > 0.68 && rand() < 0.18) c = mix(c, GR_OCHRE, 0.8);
    const j = rr(-0.05, 0.05);
    c = [clamp01(c[0] + j), clamp01(c[1] + j), clamp01(c[2] + j)];
    const c2 = hNorm > 0.68 ? mix(c, GR_LIME, 0.45) : mix(c, GR_DEEP, 0.42);
    add(x + rr(-0.4, 0.4), y, z + rr(-0.8, 0.8), r, rr(2.2, 4.0), rr(0.5, 0.8), c, c2, 6);
  }

  for (let i = 0; i < 15000; i++) {
    const rad = 65 * Math.sqrt(rand());
    const phi = rr(0, TAU);
    addGroundStroke(Math.cos(phi) * rad, Math.sin(phi) * rad);
  }
  for (let i = 0; i < 5000; i++) addGroundStroke(rr(-75, 75), rr(-8, 16));

  for (let x = -74; x <= 74; x += 2.2) {
    const z = rr(-8, 16);
    const gy = groundYLocal(x, z);
    const slope = (groundYLocal(x + 2, z) - groundYLocal(x - 2, z)) / 4;
    const c = rand() < 0.5 ? GR_LIME : GR_OCHRE;
    add(x, gy + 0.15, z, Math.atan2(slope, 1) + rr(-0.1, 0.1), 1.6, 0.3, c, mix(c, WHITE, 0.25), 6);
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