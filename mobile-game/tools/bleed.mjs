/** Fill transparent texels from their neighbours at ever coarser scales, so mip-maps never pull in black. */
export function bleed({ d, w, h }) {
  let lv = [{ w, h, p: new Float32Array(w * h * 4) }];
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) lv[0].p[i * 4 + c] = d[i * 4 + c] * a;
    lv[0].p[i * 4 + 3] = a;
  }
  while (lv.at(-1).w > 4) {
    const s = lv.at(-1), W = s.w >> 1, H = s.h >> 1, q = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) {
      const k = (y * 2 * s.w + x * 2) * 4 + c;
      q[(y * W + x) * 4 + c] = (s.p[k] + s.p[k + 4] + s.p[k + s.w * 4] + s.p[k + s.w * 4 + 4]) / 4;
    }
    lv.push({ w: W, h: H, p: q });
  }
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] > 200) continue;
    const x = i % w, y = (i / w) | 0;
    for (let l = d[i * 4 + 3] > 8 ? 0 : 1; l < lv.length; l++) {
      const s = lv[l], k = (Math.min(s.h - 1, y >> l) * s.w + Math.min(s.w - 1, x >> l)) * 4;
      if (s.p[k + 3] > 0.02) { for (let c = 0; c < 3; c++) d[i * 4 + c] = s.p[k + c] / s.p[k + 3]; break; }
    }
  }
}
