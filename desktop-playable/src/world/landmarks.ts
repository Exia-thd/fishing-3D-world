import * as THREE from 'three';
import { ROCK_GAIN, type Kit, type V3 } from './kit';
import { noise2 } from './terrain';

/** Ngữ cảnh vị trí thế giới để công trình lớn (cầu, đập) tự kéo nhịp dẫn ăn khớp vào bờ/đồi. */
export interface LandmarkCtx { x: number; y: number; z: number; ry: number; scale: number; yAt(lx: number, lz?: number): number }
/** Công trình và địa hình nhận diện của từng nơi. Mặt trước quay về −z (phía người câu đứng). */
type B = (k: Kit, ctx?: LandmarkCtx) => void;
const R0: V3 = [0, 0, 0];
const ring = (n: number, r: number, fn: (x: number, z: number, a: number, i: number) => void, a0 = 0, a1 = Math.PI * 2) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i / (a1 - a0 > 6.2 ? n : n - 1)); fn(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
const windows = (k: Kit, w: number, h: number, z: number, cols: number, rows: number, y0: number, dy: number, s = 0.9, col = 0xffd9a0) => { for (let f = 0; f < rows; f++) for (let c = 0; c < cols; c++) k.box('glow', s, s * 1.4, 0.08, [-w / 2 + (c + 0.5) * (w / cols), y0 + f * dy, z], col); void h; };
const hip = (k: Kit, mat: 'thatch' | 'iron' | 'plain', w: number, h: number, y: number, col: number, d = w) => { const g = new THREE.ConeGeometry(0.7071, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale(w, h, d); g.translate(0, y + h / 2, 0); k.add(g, mat, col); };

/** Đèn đường trên mặt cầu (cột mảnh + bóng đèn ấm). */
const bridgeLamp = (k: Kit, x: number, y: number, z: number, poleH = 4.6) => {
  const dir = z >= 0 ? -1 : 1;
  k.bar('metal', [x, y, z], [x, y + poleH, z], 0.09, 0x626a70, 5);
  k.bar('metal', [x, y + poleH, z], [x, y + poleH + 0.25, z + dir * 1.1], 0.06, 0x626a70, 4);
  k.sphere('glow', 0.28, [x, y + poleH + 0.1, z + dir * 1.15], 0xffd890, 0.75);
};
/** Trụ cầu sâu tới đáy nước/đất + bệ cọc + xà mũ đỡ dầm. */
const bridgePier = (k: Kit, x: number, topY: number, groundY: number, width: number, col: number, timber = false) => {
  const botY = Math.min(groundY - 4, -18), h = topY - botY;
  if (h <= 0.4) return;
  if (timber) {
    for (const z of [-width * 0.34, 0, width * 0.34]) k.cyl('bark', 0.36, 0.32, h, [x, (topY + botY) / 2, z], col, R0, 7);
    k.box('planks', 0.9, 0.55, width * 0.94, [x, topY - 0.35, 0], col);
    return;
  }
  const pw = Math.max(1.8, Math.min(2.6, width * 0.26));
  k.box('concrete', pw, h, width * 0.68, [x, (topY + botY) / 2, 0], col);
  k.box('concrete', pw + 0.9, 1.1, width * 0.96, [x, topY - 0.55, 0], col); // xà mũ trụ
  if (groundY < 0.2) k.box('concrete', pw + 1.4, 2.2, width * 0.86, [x, 0.2, 0], 0x8f8c82); // bệ cọc chống va chạm mực nước
};
/** Đường dẫn và mố cầu tự động kéo dài ở hai đầu cầu cho tới khi cắm vững vào bờ/đồi, không bao giờ cụt giữa trời. */
interface ApproachOpts {
  halfL: number; deckY: number; deckW: number; deckH: number;
  deckMat: 'concrete' | 'plain' | 'planks' | 'rock'; deckCol: number; pierCol: number; railCol: number;
  spanLen?: number; grade?: number; minWaterY?: number; lamps?: boolean; timber?: boolean; stone?: boolean;
}
function addBridgeApproaches(k: Kit, ctx: LandmarkCtx | undefined, o: ApproachOpts) {
  if (!ctx) return;
  const span = o.spanLen ?? 22, grade = o.grade ?? 0.055, minWater = o.minWaterY ?? Math.min(o.deckY, 6.2);
  const hw = o.deckW / 2, topOff = o.deckH / 2;
  const abutment = (xEnd: number, curY: number, s: number, gY: number) => {
    const abLen = 14, xm = xEnd + s * (abLen * 0.48), bot = Math.min(gY - 5, curY - 10, -4), top = curY + topOff;
    const h = Math.max(2.5, top - bot);
    const mat = o.stone ? 'rock' : 'concrete';
    // Khối mố cầu đặc cắm sâu xuống sườn đồi/bờ + hai tường cánh
    k.box(mat, abLen, h, o.deckW + 1.4, [xm, (top + bot) / 2, 0], o.pierCol);
    for (const sz of [-1, 1]) {
      k.box(mat, abLen * 0.72, Math.max(2.2, h * 0.75), 0.7, [xm + s * 2.5, (top + bot) / 2 - 0.3, sz * (hw + 1.05)], o.pierCol, [0, -s * sz * 0.24, 0]);
      k.box(mat, abLen, 0.85, 0.45, [xm, top + 0.42, sz * (hw - 0.2)], o.railCol);
    }
    if (o.lamps) for (const sz of [-1, 1]) bridgeLamp(k, xEnd + s * 1.5, top, sz * (hw - 0.32), 4.2);
  };

  for (const s of [-1, 1]) {
    let d = 0, curY = o.deckY;
    for (let step = 0; step < 24 && d < 480; step++) {
      const xA = s * (o.halfL + d), xB = s * (o.halfL + d + span);
      const gA = ctx.yAt(xA, 0), gB = ctx.yAt(xB, 0), gAhead = ctx.yAt(s * (o.halfL + d + span * 2.2), 0);
      if (gA >= curY - 0.65) { abutment(xA, curY, s, gA); break; }

      const nearLand = gB > -0.6 || gAhead > 0.4;
      let nextY = curY;
      if (gB > curY + 0.3) {
        nextY = curY + Math.min(gB - curY, span * 0.04);
      } else if (nearLand) {
        const target = Math.max(gB + 0.25, 0.5);
        nextY = Math.max(target, curY - span * grade);
      } else {
        // Qua mặt nước rộng: hạ dốc thoai thoải nhưng giữ khoảng không cho thuyền chui qua
        nextY = Math.max(minWater, curY - span * 0.022);
      }

      const xm = (xA + xB) / 2, ym = (curY + nextY) / 2, dy = nextY - curY;
      const segL = Math.hypot(span, dy) + 0.35, rz = Math.atan2(s * dy, span);
      // Mặt cầu dẫn + lớp đường nhựa + lan can hai bên
      k.box(o.deckMat, segL, o.deckH, o.deckW, [xm, ym, 0], o.deckCol, [0, 0, rz]);
      if (!o.timber && !o.stone) k.box('plain', segL, 0.14, o.deckW - 1.2, [xm, ym + topOff + 0.05, 0], 0x42464a, [0, 0, rz]);
      for (const sz of [-1, 1]) {
        k.box(o.stone ? 'rock' : o.timber ? 'planks' : 'concrete', segL, o.stone ? 1.0 : 0.72, 0.38, [xm, ym + topOff + (o.stone ? 0.48 : 0.36), sz * (hw - 0.2)], o.railCol, [0, 0, rz]);
      }
      if (o.lamps && step % 2 === 0) {
        for (const sz of [-1, 1]) bridgeLamp(k, xm, ym + topOff, sz * (hw - 0.32), 4.4);
      }
      // Cầu đá ở bờ/nước: xây khối tường đá đặc hoặc trụ vòm nối tiếp
      if (o.stone) {
        const bot = Math.min(gB - 3.5, -8), midH = Math.max(2, ym - topOff - bot);
        // Nhịp đầu trên bờ mà gầm còn cao quá đầu người thì để trống làm vòm chui, không thì dốc cầu cắt đôi bờ sông
        const under = step === 0 && gA > -0.2 && nextY - topOff - Math.max(gA, gB) >= 1.8;
        if (under) { /* lối chui */ } else if (gB > -0.2) {
          k.box('rock', span + 0.4, midH, o.deckW - 0.3, [xm, (ym - topOff + bot) / 2, 0], o.pierCol);
        } else {
          bridgePier(k, xB, nextY - topOff, gB, o.deckW, o.pierCol, false);
        }
      } else {
        if (gB < nextY - 0.75) bridgePier(k, xB, nextY - topOff, gB, o.deckW, o.pierCol, !!o.timber);
      }

      d += span; curY = nextY;
      if (gB >= curY - 0.7 || (gB > 0.3 && curY <= gB + 1.1)) { abutment(xB, curY, s, gB); break; }
      if (step === 23) { abutment(xB, curY, s, gB); } // mố neo cuối nếu vươn ra tít biển xa
    }
  }
}

/** Vai đập đất/đá nối hai đầu đập thuỷ điện vào sườn đồi, tránh cảnh tường đập cắt cụt giữa mặt nước. */
function addDamWings(k: Kit, ctx: LandmarkCtx | undefined, L: number, H: number, zOff = 3) {
  if (!ctx) return;
  const step = 20;
  for (const s of [-1, 1]) {
    let d = 0, curH = H - 1.2;
    for (let i = 0; i < 16 && d < 320; i++) {
      const xA = s * (L / 2 + d), xB = s * (L / 2 + d + step);
      const gA = ctx.yAt(xA, zOff), gB = ctx.yAt(xB, zOff);
      if (gA >= curH - 1.2) break;
      const nextH = gB > curH - 2 ? curH : Math.max(gB + 1.2, curH - step * 0.08);
      const xm = (xA + xB) / 2, topY = (curH + nextH) / 2, botY = Math.min(gA, gB, -10) - 3;
      const h = Math.max(2, topY - botY);
      // Thân vai đập rộng + mái ta-luy đất đá tự nhiên
      k.box('rock', step + 1.2, h, 14, [xm, (topY + botY) / 2, zOff + 1], 0x8a8272);
      k.box('rock', step + 1.2, h * 0.72, 10, [xm, botY + h * 0.36, zOff - 5.5], 0x746d5e, [0.35, 0, 0]);
      k.box('concrete', step + 1, 0.85, 7.6, [xm, topY, zOff], 0xd8d2c4);
      d += step; curH = nextH;
      if (gB >= curH - 1.0) break;
    }
  }
}

// ───── Thuỷ điện, cầu ─────
/** Đập tràn bê tông: trụ pin, cửa van cung, dốc nước, vệt ố, lan can và dãy đèn trên đỉnh. */
export const damTran = (L: number, H: number, gates = 8): B => (k, ctx) => {
  const C = 0xe9e2d0, S = 0x8d8573, G = 11, W = gates * G, side = (L - W) / 2, crest = H - 1.2;
  // hai vai đập, mỗi mảng một sắc và có khe co giãn
  for (const s of [-1, 1]) for (let i = 0, n = Math.max(2, Math.round(side / 8)); i < n; i++) {
    const w = side / n, x = s * (W / 2 + (i + 0.5) * w), tone = [0xe4dcc9, 0xd9d0bb, 0xece6d6][(i + (s > 0 ? 1 : 0)) % 3];
    k.box('plain', w - 0.14, H, 6, [x, H / 2 - 2, 3], tone, [0.1, 0, 0]); k.box('plain', w, H - 1, 4, [x, H / 2 - 2.4, 4.2], 0x6f6858);
    for (let j = 0; j < 3; j++) { const h = 3 + ((i * 7 + j * 5) % 6), dx = ((i * 5 + j * 3) % 7) / 7 - 0.5; k.box('plain', 0.35 + (j % 2) * 0.4, h, 0.1, [x + dx * w * 0.8, H - 3.2 - h / 2, 0.03 - (h / 2) * 0.1 - 0.5], S, [0.1, 0, 0]); }
    k.box('plain', w, 1.2, 0.7, [x, 0.2, -1.6], 0x5d6248); // vệt rêu mực nước
  }
  for (let i = 0; i < gates; i++) {
    const x = -W / 2 + (i + 0.5) * G, open = i % 3 === 1;
    k.box('plain', G, H * 0.42, 9, [x, H * 0.14 - 2, 2], 0xcfc7b4, [0.42, 0, 0]); // dốc nước
    k.box('plain', G - 2.6, H * 0.5, 0.4, [x, H * 0.55, 3.2], open ? 0x20262a : 0x3f6178); // cửa van
    if (!open) for (let r = 0; r < 4; r++) k.box('plain', G - 2.6, 0.24, 0.5, [x, H * (0.36 + r * 0.12), 2.95], 0x2f4a5e);
    else { k.box('plain', G - 3, H * 0.44, 0.5, [x, H * 0.16, -1.7], 0xf6fafb, [0.42, 0, 0]); k.box('plain', G - 1.4, 0.7, 3.2, [x, 0.1, -4.6], 0xffffff); }
    k.box('plain', G - 2.4, 1.1, 5, [x, crest - 1.6, 3.4], C);
  }
  for (let i = 0; i <= gates; i++) { const x = -W / 2 + i * G; k.box('plain', 2.2, H - 1, 9.5, [x, H / 2 - 2.2, 0.6], C); k.box('plain', 2.2, H * 0.4, 5, [x, H * 0.12 - 2, -4.6], 0xd9d1be, [0.5, 0, 0]); k.box('plain', 0.5, H * 0.5, 0.1, [x + 0.5, H * 0.5, -4.2], S); }
  k.box('plain', L, 0.9, 8, [0, crest, 3], 0xf0eadb); k.box('plain', L, 0.5, 0.5, [0, crest - 0.8, -0.9], 0xb8b09c);
  for (const y of [0.9, 1.35]) k.bar('metal', [-L / 2, crest + y, -0.8], [L / 2, crest + y, -0.8], 0.06, 0xdfe3e2, 4);
  for (let x = -L / 2; x <= L / 2; x += 3) k.bar('metal', [x, crest + 0.3, -0.8], [x, crest + 1.4, -0.8], 0.05, 0xdfe3e2, 4);
  for (let x = -L / 2 + 6; x < L / 2; x += 12) { k.bar('metal', [x, crest, 1], [x, crest + 5, 1], 0.09, 0x59605f, 5); k.sphere('glow', 0.34, [x, crest + 5, 0.6], 0xffd9a0); }
  // cầu trục chạy trên đỉnh và nhà điều hành
  for (const x of [-W * 0.18, -W * 0.18 + 6]) { k.box('plain', 0.8, 8, 0.8, [x, crest + 4, 0.6], 0xd9a02c); k.box('plain', 0.8, 8, 0.8, [x, crest + 4, 5.6], 0xd9a02c); }
  k.box('plain', 9, 1.6, 6.4, [-W * 0.18 + 3, crest + 8.4, 3], 0xe0a830);
  k.box('plain', 15, 9, 9, [W / 2 + side * 0.45, crest + 4.6, 5], 0xece5d4); k.box('plain', 16.4, 0.7, 10.4, [W / 2 + side * 0.45, crest + 9.4, 5], 0x9a5238);
  for (let f = 0; f < 2; f++) for (let c = 0; c < 5; c++) { k.box('plain', 2, 1.9, 0.1, [W / 2 + side * 0.45 - 5.8 + c * 2.9, crest + 2.8 + f * 3.6, 0.46], 0x2c3f4a); if ((c + f) % 2) k.box('glow', 1.7, 1.5, 0.1, [W / 2 + side * 0.45 - 5.8 + c * 2.9, crest + 2.8 + f * 3.6, 0.4], 0x6a5a40); }
  addDamWings(k, ctx, L, H, 3);
};
export const dam = (L: number, H: number, gates = 5, arc = 0): B => (k, ctx) => {
  const n = Math.max(6, Math.round(L / 9)), at = (i: number): [number, number, number] => { const u = (i + 0.5) / n - 0.5; return [u * L, arc * (0.25 - u * u) * 4, -Math.atan(arc * 8 * u / L)]; };
  for (let i = 0; i < n; i++) {
    const [x, z, a] = at(i), w = L / n * 1.06, gate = arc === 0 && Math.abs(i - (n - 1) / 2) < gates / 2;
    k.at(x, 0, z, a, () => {
      k.box('concrete', w, H, 5, [0, H / 2 - 2, 4], 0xcfcabe); k.box('concrete', w, H * 0.6, 5, [0, H * 0.3 - 2, 0.6], 0xc4bfb2, [0.16, 0, 0]);
      k.box('concrete', w, 0.9, 6.4, [0, H - 1.6, 3.6], 0xe0dcd0);
      if (gate) { k.box('metal', w * 0.7, H * 0.34, 0.6, [0, H * 0.72, 1.2], 0x4a6a80); k.box('concrete', 1.1, H * 0.62, 6, [-w / 2, H * 0.68, 1.4], 0xd8d4c8); k.box('plain', w * 0.62, H * 0.52, 0.5, [0, H * 0.24 - 1, -0.9], 0xeef4f6, [0.2, 0, 0]); }
    });
  }
  for (const s of [-1, 1]) { const [x, z] = at(s < 0 ? 1 : n - 2); k.box('concrete', 4, 8, 4, [x, H + 1.5, z + 4], 0xe4dfd2); k.box('glow', 2.4, 1.2, 0.1, [x, H + 3.4, z + 1.95], 0xffe0a8); }
  if (arc === 0) addDamWings(k, ctx, L, H, 3.6);
};
export const cauDayVang = (L = 170, H = 46, col = 0xe6e8ea): B => (k, ctx) => {
  const deckY = 13, deckW = 9.4, deckH = 1.7;
  // Mặt cầu chính + đường nhựa + lan can + vạch kẻ đường + dãy đèn cầu
  k.box('concrete', L, deckH, deckW, [0, deckY, 0], 0xc8c8c4);
  k.box('plain', L, 0.14, deckW - 1.2, [0, deckY + deckH / 2 + 0.05, 0], 0x42464a);
  for (const sz of [-1, 1]) k.box('concrete', L, 0.78, 0.42, [0, deckY + deckH / 2 + 0.38, sz * (deckW / 2 - 0.2)], 0xdcdad2);
  for (let x = -L / 2 + 8; x < L / 2 - 6; x += 12) k.box('plain', 5.2, 0.04, 0.18, [x, deckY + deckH / 2 + 0.13, 0], 0xebe6d2);
  for (let x = -L / 2 + 12; x <= L / 2 - 12; x += 24) for (const sz of [-1, 1]) bridgeLamp(k, x, deckY + deckH / 2, sz * (deckW / 2 - 0.34), 4.6);

  for (const s of [-1, 1]) {
    const x = s * L * 0.22, gY = ctx?.yAt(x, 0) ?? -12, bot = Math.min(gY - 4, -18);
    for (const z of [-4.5, 4.5]) k.bar('concrete', [x, bot, z * 1.45], [x, H, 0], 1.15, col, 8);
    // Dầm ngang tháp cầu + bệ móng tháp + đèn cảnh báo hàng không trên đỉnh
    k.box('concrete', 3.4, 2.2, 12.6, [x, deckY - 1.2, 0], col);
    k.box('concrete', 5.2, 3.0, 14.5, [x, 0.2, 0], 0x9c988e);
    k.box('concrete', 1.8, 1.8, 6.2, [x, H * 0.62, 0], col);
    k.box('concrete', 1.6, 1.4, 3.2, [x, H * 0.86, 0], col);
    k.sphere('glow', 0.45, [x, H + 0.7, 0], 0xff3b2c);
    for (let i = 1; i < 11; i++) for (const q of [-1, 1]) k.bar('metal', [x, H - 1 - i * 1.1, 0], [x + q * i * L * 0.021, deckY + 0.6, 0], 0.095, 0xf0d060, 4);
  }
  for (let i = -5; i <= 5; i++) if (Math.abs(i) !== 2) {
    const px = i * L / 10.5;
    bridgePier(k, px, deckY - deckH / 2, ctx?.yAt(px, 0) ?? -12, deckW, 0xbab6ac);
  }
  addBridgeApproaches(k, ctx, { halfL: L / 2, deckY, deckW, deckH, deckMat: 'concrete', deckCol: 0xc8c8c4, pierCol: 0xbab6ac, railCol: 0xdcdad2, spanLen: 22, grade: 0.055, minWaterY: 8.5, lamps: true });
};
export const cauTreo = (L = 190, H = 48, col = 0xc8503a): B => (k, ctx) => {
  const y = 15, X = L * 0.27, deckW = 7.4, deckH = 1.8;
  k.box('plain', L, deckH, deckW, [0, y, 0], col);
  k.box('plain', L, 0.14, deckW - 1.0, [0, y + deckH / 2 + 0.05, 0], 0x42464a);
  for (const sz of [-1, 1]) k.box('plain', L, 0.75, 0.35, [0, y + deckH / 2 + 0.36, sz * (deckW / 2 - 0.18)], col);
  for (let x = -L / 2 + 12; x <= L / 2 - 12; x += 24) for (const sz of [-1, 1]) bridgeLamp(k, x, y + deckH / 2, sz * (deckW / 2 - 0.3), 4.4);
  for (const s of [-1, 1]) {
    const gT = ctx?.yAt(s * X, 0) ?? -12, botT = Math.min(gT - 4, -18), hT = H - botT;
    for (const z of [-3.6, 3.6]) k.box('plain', 2.2, hT, 1.8, [s * X, (H + botT) / 2, z], col);
    k.box('concrete', 4.6, 3.2, 11.2, [s * X, 0.3, 0], 0x9c988e); // bệ tháp
    for (const h of [0.45, 0.72, 0.98]) k.box('plain', 1.8, 1.8, 8, [s * X, H * h, 0], col);
    for (const z of [-3.6, 3.6]) {
      k.bar('plain', [s * X, H, z], [s * L / 2, y, z], 0.28, col, 5);
      k.sphere('glow', 0.42, [s * X, H + 0.65, z], 0xff3b2c);
    }
    // Khối mố neo cáp chính ở hai đầu nhịp treo
    const gE = ctx?.yAt(s * L / 2, 0) ?? -12, botE = Math.min(gE - 4, -18);
    k.box('concrete', 6.5, (y + 1.2) - botE, deckW + 2.2, [s * L / 2, (y + 1.2 + botE) / 2, 0], 0xb8b4aa);
  }
  for (const z of [-3.6, 3.6]) for (let i = 0; i < 24; i++) { const f = (u: number): V3 => [u * X, y + 2 + (H - y - 2) * u * u, z], a = f(-1 + i / 12), b = f(-1 + (i + 1) / 12); k.bar('plain', a, b, 0.28, col, 5); k.bar('plain', [b[0], y, z], b, 0.08, col, 4); }
  addBridgeApproaches(k, ctx, { halfL: L / 2, deckY: y, deckW, deckH, deckMat: 'concrete', deckCol: 0xc8c8c4, pierCol: 0xb4b0a6, railCol: col, spanLen: 22, grade: 0.055, minWaterY: 8.5, lamps: true });
};
export const cauGian = (L = 120, col = 0x6a4a3c, y = 9): B => (k, ctx) => {
  const n = Math.round(L / 8), h = 8, deckW = 5.4, deckH = 0.7;
  const timber = col === 0x7a5a3c;
  k.box('planks', L, deckH, deckW, [0, y, 0], 0x8a8074);
  for (const z of [-2.6, 2.6]) for (let i = 0; i < n; i++) {
    const x = -L / 2 + i * 8;
    k.bar('plain', [x, y, z], [x + 4, y + h, z], 0.2, col);
    k.bar('plain', [x + 4, y + h, z], [x + 8, y, z], 0.2, col);
    if (i < n - 1) k.bar('plain', [x + 4, y + h, z], [x + 12, y + h, z], 0.22, col);
  }
  for (let i = 0; i < n; i += 2) k.bar('plain', [-L / 2 + i * 8 + 4, y + h, -2.6], [-L / 2 + i * 8 + 4, y + h, 2.6], 0.14, col);
  for (let x = -L / 2 + 12; x <= L / 2 - 12; x += 24) bridgeLamp(k, x, y + deckH / 2, -deckW / 2 + 0.25, 4.0);
  for (let i = 0; i <= n; i += 4) {
    const px = -L / 2 + i * 8;
    bridgePier(k, px, y - deckH / 2, ctx?.yAt(px, 0) ?? -12, deckW, timber ? 0x7a5a3c : 0xb0a898, timber);
  }
  addBridgeApproaches(k, ctx, { halfL: L / 2, deckY: y, deckW, deckH, deckMat: timber ? 'planks' : 'concrete', deckCol: timber ? 0x8a7458 : 0x9c9890, pierCol: timber ? 0x7a5a3c : 0xb0a898, railCol: col, spanLen: 18, grade: 0.06, minWaterY: Math.min(y, 5.2), lamps: !timber, timber });
};
export const cauDa = (L = 60, spans = 3, col = 0xc8bca4, y = 7): B => (k, ctx) => {
  const w = L / spans, foot = -12, sh = new THREE.Shape();
  sh.moveTo(-L / 2, foot); sh.lineTo(-L / 2, y + 1); sh.quadraticCurveTo(0, y + 2.6, L / 2, y + 1); sh.lineTo(L / 2, foot);
  for (let i = spans - 1; i >= 0; i--) {
    const c = -L / 2 + (i + 0.5) * w, rx = w * 0.4, ry = y * 0.86;
    sh.lineTo(c + rx, foot); sh.lineTo(c + rx, 0);
    sh.absellipse(c, 0, rx, ry, 0, Math.PI, false, 0);
    sh.lineTo(c - rx, foot);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 5.2, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -2.6);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.14, uv.getY(i) * 0.14);
  k.add(g, 'rock', col);
  // Thành lan can đá + đèn cổ dọc vòm cầu
  for (let i = 0; i < Math.max(4, spans * 2); i++) {
    const u0 = i / Math.max(4, spans * 2), u1 = (i + 1) / Math.max(4, spans * 2);
    const x0 = -L / 2 + u0 * L, x1 = -L / 2 + u1 * L;
    const archY = (u: number) => (1 - u) * (1 - u) * (y + 1) + 2 * (1 - u) * u * (y + 2.6) + u * u * (y + 1);
    const y0 = archY(u0), y1 = archY(u1), rz = Math.atan2(y1 - y0, x1 - x0), segL = Math.hypot(x1 - x0, y1 - y0) + 0.1;
    for (const sz of [-1, 1]) k.box('rock', segL, 0.95, 0.42, [(x0 + x1) / 2, (y0 + y1) / 2 + 0.42, sz * 2.38], col, [0, 0, rz]);
    if (i > 0 && i % 2 === 0) bridgeLamp(k, x0, y0 + 0.85, -2.35, 3.0);
  }
  const compact = L <= 45;
  addBridgeApproaches(k, ctx, { halfL: L / 2, deckY: y + 0.65, deckW: 5.2, deckH: 0.7, deckMat: 'rock', deckCol: col, pierCol: col, railCol: col, spanLen: compact ? 6 : 16, grade: compact ? 0.32 : 0.08, minWaterY: Math.min(y, 4.5), lamps: L >= 90, stone: true });
};

// ───── Tín ngưỡng, thành quách ─────
export const chedi = (H = 22): B => k => { k.box('plain', H * 0.7, H * 0.08, H * 0.7, [0, H * 0.04, 0], 0xf4efe2); for (let i = 0; i < 4; i++) k.cyl('plain', H * (0.3 - i * 0.03), H * (0.28 - i * 0.03), H * 0.05, [0, H * (0.1 + i * 0.05), 0], 0xe8b83a, R0, 24); k.sphere('plain', H * 0.19, [0, H * 0.36, 0], 0xf0c040, 1.15); k.cyl('plain', H * 0.09, H * 0.075, H * 0.06, [0, H * 0.57, 0], 0xe0a830, R0, 16); k.cyl('plain', H * 0.065, 0.02, H * 0.42, [0, H * 0.8, 0], 0xf4c848, R0, 12); };
export const chuaThai: B = k => { k.box('plain', 14, 1, 20, [0, 0.5, 0], 0xf0ebe0); k.box('plain', 9, 6, 15, [0, 4, 0], 0xf6f2e8); windows(k, 8, 0, -7.55, 3, 1, 4, 0, 1); for (let i = 0; i < 3; i++) k.at(0, 0, 0, 0, () => k.gable('iron', 11 - i * 2.6, 17 - i * 4, 4.4 - i * 0.7, 6.4 + i * 1.7, 0.6, i % 2 ? 0x3f8a5a : 0xd87a30, 0.3)); for (const z of [-9, 9]) k.bar('plain', [0, 12, z], [0, 15, z * 1.1], 0.14, 0xf0c040); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.cyl('plain', 0.32, 0.28, 5.6, [s * 6, 3.8, -8 + i * 4], 0xe8d8b0); };
export const thapViet = (n = 7, col = 0xc49a70): B => k => { for (let i = 0; i < n; i++) { const w = 6 - i * 0.55, y = i * 3; k.cyl('rock', w / 2, w / 2 * 0.96, 2.5, [0, y + 1.25, 0], col, R0, 8); k.cyl('iron', w / 2 + 0.9, w / 2 * 0.8, 0.7, [0, y + 2.8, 0], 0x8a4a38, R0, 8); k.box('glow', 0.7, 1.1, 0.1, [0, y + 1.3, -w / 2 * 0.93], 0xffcf8a); } k.cyl('plain', 0.5, 0.02, 2.6, [0, n * 3 + 1.4, 0], 0xd8b050); };
export const thapNhat: B = k => { k.box('rock', 8, 1.4, 8, [0, 0.7, 0], 0xc8c4bc); for (let i = 0; i < 3; i++) { const w = 6.4 - i * 1.1, y = 1.4 + i * 4; k.box('plain', w, 3, w, [0, y + 1.5, 0], 0xf2ece0); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) k.box('plain', 0.3, 3, 0.3, [x * w / 2, y + 1.5, z * w / 2], 0xb03a28); hip(k, 'iron', w + 4.2, 1.9, y + 2.9, 0x4a5258); } k.cyl('metal', 0.18, 0.05, 5, [0, 16.4, 0], 0xc8a050); };
export const torii = (H = 9): B => k => { for (const s of [-1, 1]) { k.cyl('plain', 0.48, 0.4, H + 3, [s * H * 0.38, H / 2 - 1.5, 0], 0xd0432c, R0, 12); k.cyl('plain', 0.6, 0.6, 1.2, [s * H * 0.38, 0.2, 0], 0x22201e, R0, 12); } k.box('plain', H * 1.18, 0.7, 0.9, [0, H, 0], 0xd0432c); k.box('plain', H * 1.3, 0.34, 1.2, [0, H + 0.5, 0], 0x26282a); k.box('plain', H * 0.9, 0.5, 0.6, [0, H * 0.8, 0], 0xd0432c); k.box('plain', 0.6, H * 0.18, 0.4, [0, H * 0.9, 0], 0xd0432c); };
export const nhaTho = (wall = 0xf2eee4, roof = 0x8a4a38, H = 24): B => k => { k.box('plain', 8, 7, 16, [0, 3.5, 6], wall); k.at(0, 0, 6, 0, () => k.gable('iron', 8, 16, 4.4, 7, 0.4, roof, 0.2)); k.box('plain', 5, H * 0.62, 5, [0, H * 0.31, -3], wall); hip(k, 'iron', 5.6, H * 0.4, H * 0.62, roof); k.box('glow', 1.2, 2, 0.1, [0, H * 0.48, -5.55], 0xffdca0); k.box('plain', 1.8, 3, 0.1, [0, 1.5, -5.55], 0x4a3a30); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box('glow', 0.1, 2.6, 0.9, [s * 4.05, 3.8, 1 + i * 3.4], 0xffd9a0); };
export const cuHanh = (col = 0x3a6fb0): B => k => { k.box('plain', 11, 9, 11, [0, 4.5, 0], 0xf6f3ea); windows(k, 9, 0, -5.55, 3, 1, 5.4, 0, 1); const d: [number, number, number][] = [[0, 0, 1.5], [-3.6, -3.6, 1], [3.6, -3.6, 1], [-3.6, 3.6, 1], [3.6, 3.6, 1]]; for (const [x, z, s] of d) { k.cyl('plain', 1.1 * s, 1.1 * s, 4 * s, [x, 9 + 2 * s, z], 0xf6f3ea, R0, 14); k.sphere('plain', 1.55 * s, [x, 9 + 4.8 * s, z], s > 1 ? 0xe0b040 : col, 1.15); k.cyl('plain', 0.7 * s, 0.03, 1.7 * s, [x, 9 + 6.9 * s, z], s > 1 ? 0xe0b040 : col, R0, 10); k.bar('plain', [x, 9 + 7.4 * s, z], [x, 9 + 8.6 * s, z], 0.08, 0xe0b040); } };
export const laudai = (col = 0xb0a48c, ruin = true): B => k => { k.box('rock', 26, 9, 14, [0, 4.5, 4], col); for (let i = 0; i < 13; i++) if (!ruin || i % 4) k.box('rock', 1.2, 1.3, 1, [-12 + i * 2, 9.6, -2.6], col); const T: [number, number, number, number][] = [[-14, -2, 3.4, 16], [13, -2, 3.2, 13], [2, 8, 4.4, ruin ? 19 : 24], [-13, 11, 3, 11]]; for (const [x, z, r, h] of T) { k.cyl('rock', r, r * 0.94, h, [x, h / 2, z], col, R0, 14); if (!ruin) k.cyl('iron', r * 1.15, 0.05, r * 1.9, [x, h + r * 0.95, z], 0x7a3f34, R0, 14); else ring(9, r * 0.82, (a, b, _, i) => { if (i % 3) k.box('rock', 1, 1.4, 1, [x + a, h + 0.6, z + b], col); }); k.box('plain', 0.5, 1.6, 0.2, [x, h * 0.65, z - r - 0.02], 0x1c1a18); } };

// ───── Nhà cửa, sản xuất ─────
export const coiXay = (body = 0x7a5a40, cap = 0x3a3e40, a0 = 0.35): B => k => { k.cyl('planks', 4, 2.4, 13, [0, 6.5, 0], body, R0, 8); k.cyl('planks', 5, 5, 0.3, [0, 4.6, 0], 0xb0a080, R0, 12); k.sphere('plain', 2.6, [0, 13.4, 0], cap, 0.8); k.bar('metal', [0, 13.4, -1], [0, 13.4, -4], 0.24, 0x4a4a48); for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); k.bar('plain', [0, 13.4, -3.6], [c * 10.5, 13.4 + s * 10.5, -3.6], 0.15, 0xe8e2d2); for (let j = 2; j < 10; j++) k.bar('plain', [c * j, 13.4 + s * j, -3.6], [c * j - s * 1.9, 13.4 + s * j + c * 1.9, -3.6], 0.06, 0xe8e2d2, 4); k.bar('plain', [c * 2 - s * 1.9, 13.4 + s * 2 + c * 1.9, -3.6], [c * 9.6 - s * 1.9, 13.4 + s * 9.6 + c * 1.9, -3.6], 0.06, 0xe8e2d2, 4); } windows(k, 3, 0, -3.5, 1, 1, 2.6, 0, 0.9); };
export const dienGio = (H = 46, a0 = 0.3): B => k => { k.cyl('plain', 1.5, 0.8, H, [0, H / 2, 0], 0xf0f2f2, R0, 14); k.box('plain', 1.9, 1.9, 5, [0, H + 0.6, 0.4], 0xf0f2f2); for (let i = 0; i < 3; i++) { const a = a0 + i * 2.094; k.at(0, H + 0.6, -2.4, 0, () => k.bar('plain', [0, 0, 0], [Math.cos(a) * H * 0.5, Math.sin(a) * H * 0.5, 0], 0.42, 0xf4f6f6, 6)); } k.sphere('glow', 0.4, [0, H + 1.9, 1.5], 0xff4030); };
export const chuongTrai: B = k => { k.box('planks', 11, 6, 15, [0, 3, 0], 0xa8382c); k.gable('iron', 11, 15, 4.2, 6, 0.4, 0x5a5e62, 0.15); k.box('plain', 3.4, 3.6, 0.1, [0, 1.8, -7.55], 0xf0ece2); k.box('plain', 1.4, 1.4, 0.1, [0, 7.4, -7.6], 0xf0ece2); k.cyl('concrete', 2.3, 2.3, 14, [9.5, 7, 3], 0xd4d0c4, R0, 18); k.sphere('metal', 2.35, [9.5, 14, 3], 0xb8c0c4, 0.7); };
export const thapNuoc = (col = 0xe8ecec): B => k => { ring(6, 4, (x, z) => k.bar('plain', [x, 0, z], [x * 0.8, 20, z * 0.8], 0.28, col)); k.cyl('plain', 0.8, 0.8, 21, [0, 10.5, 0], col); k.sphere('plain', 6, [0, 24, 0], col, 0.75); k.cyl('metal', 6.1, 6.1, 0.3, [0, 23, 0], 0x9aa0a4, R0, 24); };
export const gianDau: B = k => { k.box('concrete', 9, 0.6, 3, [0, 0.3, 0], 0xb0aca0); k.bar('plain', [-1.4, 0.5, -1], [0, 6, 0], 0.18, 0x2a2e30); k.bar('plain', [-1.4, 0.5, 1], [0, 6, 0], 0.18, 0x2a2e30); k.bar('plain', [1.6, 0.5, 0], [0, 6, 0], 0.2, 0x2a2e30); k.box('plain', 9, 0.6, 0.5, [0, 6.2, 0], 0xc8492c, [0, 0, 0.18]); k.box('plain', 1, 2, 0.7, [-4.5, 5, 0], 0xc8492c); k.box('plain', 1.6, 2, 0.8, [3.4, 1.6, 0], 0x2a2e30); };
export const gianKhoan: B = k => { for (const x of [-11, 11]) for (const z of [-9, 9]) { k.cyl('plain', 1.5, 1.5, 26, [x, 4, z], 0xd8a828, R0, 12); } for (const y of [5, 12]) for (const s of [-1, 1]) { k.bar('plain', [-11, y, s * 9], [11, y + 6, s * 9], 0.35, 0xd8a828); k.bar('plain', [11, y, s * 9], [-11, y + 6, s * 9], 0.35, 0xd8a828); } k.box('plain', 34, 3, 27, [0, 18.5, 0], 0x8a8e90); k.box('plain', 12, 8, 10, [-9, 24, 6], 0xe4e2da); windows(k, 10, 0, 0.95, 5, 2, 22.5, 3, 0.8); for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar('plain', [6 + x * 4, 20, z * 4], [6 + x * 0.8, 52, z * 0.8], 0.3, 0xc8402c); for (let i = 0; i < 6; i++) k.box('plain', 7.4 - i * 1.1, 0.3, 7.4 - i * 1.1, [6, 24 + i * 5, 0], 0xc8402c); k.bar('plain', [14, 20, -8], [36, 33, -14], 0.4, 0xd8a828); k.sphere('glow', 1.1, [36, 34.5, -14], 0xff9a40, 1.6); k.cyl('plain', 5.5, 5.5, 0.4, [-13, 28.6, -6], 0x3f8a5a, R0, 20); };
export const leuDuMuc = (n = 3): B => k => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 8.5, z = (i % 2) * 4; k.cyl('net', 2.9, 2.9, 1.8, [x, 0.9, z], 0xf0ebdf, R0, 20); k.cyl('net', 3.1, 0.6, 1.4, [x, 2.45, z], 0xe4ddcc, R0, 20); k.cyl('plain', 2.94, 2.94, 0.16, [x, 1.2, z], 0xc0563a, R0, 20); k.box('plain', 0.9, 1.5, 0.12, [x, 0.75, z - 2.9], 0xd8702c); k.cyl('metal', 0.09, 0.09, 1.6, [x, 3.4, z], 0x3a3a3a); } };
export const nhaCo: B = k => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 5.4; k.box('plain', 4.6, 2.6, 6, [x, 1.3, 0], i % 2 ? 0x2a2c2e : 0xece8de); k.at(x, 0, 0, 0, () => k.gable('net', 4.6, 6, 2.4, 2.5, 0.35, 0x5f8a3a, 0.45)); k.box('plain', 0.9, 1.7, 0.1, [x, 0.85, -3.05], 0xa8382c); k.box('glow', 0.7, 0.7, 0.1, [x + 1.4, 1.5, -3.05], 0xffd9a0); } };
export const gianPhoiCa: B = k => { for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const x = -9 + i * 3, z = r * 3.2; k.bar('bark', [x - 1.4, 0, z], [x, 3.6, z], 0.07, 0xb09a7c); k.bar('bark', [x + 1.4, 0, z], [x, 3.6, z], 0.07, 0xb09a7c); if (i < 6) { k.bar('bark', [x, 3.55, z], [x + 3, 3.55, z], 0.06, 0xb09a7c); for (let j = 0; j < 7; j++) k.box('net', 0.16, 0.7, 0.07, [x + 0.3 + j * 0.4, 3.1, z], 0xd8c8a4); } } };
export const nhaPho = (n: number, seed: number): B => k => { let x = -n * 3; const C = [0x7a3a2c, 0x5a4a40, 0x9a5a40, 0x3a4a4c, 0xb8a888, 0x6a2f2a, 0x8a7a64]; for (let i = 0; i < n; i++) { const h1 = noise2(i * 7.3 + seed, 1.7), w = 5 + h1 * 1.6, h = 10 + noise2(i * 3.1, seed) * 5, c = C[(i * 3 + seed) % C.length]; k.box('plain', w - 0.05, h, 9, [x + w / 2, h / 2, 4.5], c); for (let f = 0; f < Math.floor(h / 3.1); f++) for (let q = 0; q < 3; q++) { const wx = x + (q + 0.5) * w / 3; k.box('plain', 1.15, 1.95, 0.08, [wx, 2 + f * 3.1, -0.03], 0xf2efe6); k.box(noise2(i + q * 3.3, f * 2.7) > 0.45 ? 'glow' : 'glass', 0.85, 1.6, 0.1, [wx, 2 + f * 3.1, -0.07], noise2(i + q * 3.3, f * 2.7) > 0.45 ? 0xffd9a0 : 0x2a363c); } const t = i % 3; if (t === 0) { k.box('plain', w * 0.62, 2.4, 0.6, [x + w / 2, h + 1.2, 0.3], c); k.box('plain', w * 0.34, 1.2, 0.6, [x + w / 2, h + 3, 0.3], c); } else if (t === 1) for (let s = 0; s < 4; s++) k.box('plain', w * (0.9 - s * 0.22), 0.8, 0.6, [x + w / 2, h + 0.4 + s * 0.8, 0.3], c); else k.box('plain', w + 0.2, 0.6, 0.9, [x + w / 2, h + 0.3, 0.2], 0xf2efe6); k.at(x + w / 2, 0, 5, 0, () => k.gable('iron', w, 8.6, 2.8, h, 0, 0x8a4a38, 0.15)); x += w; } };
export const bungalow: B = k => { for (let i = 0; i < 6; i++) { const x = i * 11, z = (i % 2) * 5; for (const a of [-2, 2]) for (const b of [-2, 2]) k.cyl('bark', 0.14, 0.13, 6, [x + a, -1, z + b], 0xa89070); k.box('planks', 6.4, 0.2, 6.4, [x, 2, z], 0xc0a884); k.box('planks', 4.6, 2.4, 4.6, [x, 3.2, z], 0xd0b890); k.box('glow', 1.6, 1.3, 0.08, [x, 3.2, z - 2.34], 0xffd9a0); k.at(x, 0, z, 0, () => hip(k, 'thatch', 7, 3.4, 4.3, 0xc8ac7c)); } k.box('planks', 62, 0.16, 1.8, [27, 1.9, 8.5], 0xc0a884); for (let i = 0; i < 20; i++) k.cyl('bark', 0.1, 0.1, 5, [-3 + i * 3.2, -0.5, 8.5], 0xa89070); };
export const thapTokyo: B = k => { const y = [0, 26, 48, 80], w = [15, 7.5, 4, 0.8]; for (let j = 0; j < 3; j++) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.bar('plain', [a * w[j], y[j], b * w[j]], [a * w[j + 1], y[j + 1], b * w[j + 1]], 0.7 - j * 0.15, j === 1 ? 0xf2f0ea : 0xe0502c, 6); k.bar('plain', [a * w[j], y[j], b * w[j]], [-b * w[j + 1], y[j + 1], a * w[j + 1]], 0.3, 0xe0502c, 4); } k.box('plain', 16, 4, 16, [0, 28, 0], 0xf2f0ea); windows(k, 14, 0, -8.1, 9, 1, 28, 0, 1); k.box('plain', 7, 2.6, 7, [0, 52, 0], 0xf2f0ea); k.bar('plain', [0, 80, 0], [0, 94, 0], 0.3, 0xf2f0ea); k.sphere('glow', 0.8, [0, 94, 0], 0xff4030); };
export const khanDai: B = k => { const n = 26; ring(n, 62, (x, z, a, i) => { k.at(x, 0, z, -a + Math.PI / 2, () => { for (let r = 0; r < 7; r++) { k.box('concrete', 14.4, 1.3, 2.4, [0, 2.4 + r * 1.35, r * 2.3], 0xc4c8cc); k.box('plain', 13.8, 0.7, 0.5, [0, 3.4 + r * 1.35, r * 2.3 + 0.3], [0x2f6fb8, 0xd8a028, 0xc03a30, 0x3a9a5a][(i + r) % 4]); } k.box('concrete', 14.6, 13, 1, [0, 6.5, 17], 0x9aa2a8); if (i % 5 === 2) { k.bar('metal', [0, 12, 17], [0, 32, 15], 0.4, 0xc8ccd0); k.box('metal', 9, 4.4, 0.6, [0, 32, 14.6], 0x4a5056); for (let q = 0; q < 8; q++) k.box('glow', 1.6, 1.6, 0.2, [-3.3 + (q % 4) * 2.2, 31 + Math.floor(q / 4) * 2.1, 14.1], 0xf4f8ff); } }); }, 0.08, Math.PI - 0.08); k.box('plain', 26, 13, 1, [0, 24, 76], 0x16202a); k.box('glow', 24, 11, 0.2, [0, 24, 75.3], 0x4fb0e8); for (const x of [-10, 10]) k.bar('metal', [x, 0, 77], [x, 18, 77], 0.6, 0x6a7278); };
export const amThap = (d = 0, col = 0xf0ece2, stripe = 0xb8382c, spiral = false, H = 30): B => k => { void d; const n = 24, s = 28; for (let j = 0; j < n; j++) for (let i = 0; i < (spiral ? s : 1); i++) { const r0 = 3.2 - j / n * 1.3, r1 = 3.2 - (j + 1) / n * 1.3, y = 1.5 + j * H / n; if (!spiral) { k.cyl('plain', r0, r1, H / n, [0, y + H / n / 2, 0], Math.floor(j / 4) % 2 ? stripe : col, R0, 20); continue; } const g = new THREE.CylinderGeometry(r1, r0, H / n, 2, 1, true, i / s * 6.283, 6.283 / s); g.translate(0, y + H / n / 2, 0); k.add(g, 'plain', Math.floor((i / s * 2 + j / n * 3) * 2) % 2 ? stripe : col); } k.cyl('rock', 4.6, 4, 1.8, [0, 0.8, 0], 0xb89a84, R0, 16); k.cyl('metal', 2.7, 2.7, 0.3, [0, H + 1.7, 0], 0x2a2e32, R0, 20); k.cyl('glass', 1.3, 1.3, 2.4, [0, H + 3, 0], 0x90a4ac, R0, 12); k.sphere('glow', 0.7, [0, H + 3, 0], 0xfff0c0); k.cyl('plain', 1.8, 0.1, 1.5, [0, H + 4.9, 0], 0x2a2e32, R0, 16); };
export const tauDam = (L = 44): B => k => { const c = 0x8a4a2c, i = 0x5a3424; k.hull('plain', [[-L / 2, 3.6, 5.6, 2, -1], [-L / 4, 5, 5, 4, -2], [L / 5, 4.8, 5.2, 4, -2], [L * 0.42, 2.6, 6.6, 1, -1], [L / 2, 0.2, 8, 0.1, 1]], c, i, 0.14); k.box('plain', 7, 5, 7, [0, 7, -L / 4], 0x9a7a60); k.box('glass', 7.1, 1.1, 5, [0, 8.4, -L / 4], 0x14181a); k.cyl('plain', 1.1, 1, 5, [0, 11, -L / 4 - 1], 0x6a3a28); k.bar('plain', [0, 5, L / 5], [2.5, 17, L / 5 + 1], 0.24, c); k.bar('plain', [2, 13, L / 5 + 1], [-1, 5, L * 0.42], 0.08, i, 4); for (let j = 0; j < 7; j++) k.bar('plain', [-4.6, 1 + (j % 3), -L / 6 + j * 3], [-4.7, 5.4, -L / 6 + j * 3], 0.14, i); };
export const thungChai: B = k => { const p = [[0, -0.28], [0.7, -0.24], [1.05, 0.02], [1.12, 0.3]].map(v => new THREE.Vector2(v[0], v[1])); k.add(new THREE.LatheGeometry(p, 22), 'net', 0xa8844c); k.add(new THREE.TorusGeometry(1.12, 0.05, 6, 24).rotateX(Math.PI / 2).translate(0, 0.3, 0), 'bark', 0x9a7a50); k.box('planks', 1.9, 0.05, 0.3, [0, 0.12, 0], 0xb09a70); k.bar('bark', [0.3, 0.2, -0.6], [0.9, 0.7, 1.2], 0.03, 0xb09a70); };
export const mandoc: B = k => { for (let i = 0; i < 5; i++) { k.at(i * 5.2, 0, (i % 2) * 3, i * 0.3, () => { k.box('planks', 2.6, 2.1, 2.6, [0, 1.1, 0], [0xb0503a, 0x3f7a9a, 0xd8b040, 0x5a8a5a, 0xe0dccf][i]); k.gable('iron', 2.6, 2.6, 0.7, 2.1, 0.2, 0x5a6268, 0.08); k.cyl('metal', 0.09, 0.09, 1.4, [0.7, 3, 0.4], 0x333333); k.box('plain', 0.7, 1.5, 0.05, [0, 0.9, -1.32], 0x3c4a44); k.box('glow', 0.5, 0.4, 0.05, [0.85, 1.4, -1.32], 0xffd9a0); }); } };
export const songBang = (n: number, seed: number): B => k => { for (let i = 0; i < n; i++) { const x = (noise2(i * 5.7, seed) - 0.5) * 30, s = 0.8 + noise2(i * 3.1, seed + 4) * 2.4, g = new THREE.BoxGeometry(s * 1.5, s * 1.4, 0.34); g.rotateX(-0.6 + noise2(i, seed) * 1.3); g.rotateZ((noise2(seed, i) - 0.5) * 1.6); g.rotateY(noise2(i * 2.2, 9) * 6); g.translate(x, s * 0.3, (noise2(i * 1.7, seed + 8) - 0.5) * 4); k.add(g, 'glass', 0x9fdcec); } };
export const xuongRong = (n: number, seed: number): B => k => { for (let i = 0; i < n; i++) { const x = (noise2(i * 9.1, seed) - 0.5) * 50, z = noise2(seed, i * 7.7) * 16, h = 2.5 + noise2(i, seed) * 3.5; k.cyl('plain', 0.3, 0.26, h, [x, h / 2, z], 0x5a7a48, R0, 9); k.sphere('plain', 0.26, [x, h, z], 0x5a7a48); for (const s of [-1, 1]) if (noise2(i * 3, s + 5) > 0.35) { k.bar('plain', [x, h * 0.45, z], [x + s * 0.9, h * 0.5, z], 0.17, 0x5a7a48); k.bar('plain', [x + s * 0.9, h * 0.48, z], [x + s * 0.9, h * 0.85, z], 0.17, 0x5a7a48); } } };
export const cuaCong: B = k => { for (const s of [-1, 1]) { k.box('concrete', 5, 11, 26, [s * 13, 3, 8], 0xbcb8ac); k.box('plain', 11, 9, 1.2, [s * 5.4, 3.4, 0], 0x2f4a40, [0, s * 0.18, 0]); k.box('plain', 5, 4, 5, [s * 13, 10.5, 2], 0xb86a48); k.box('glow', 3, 1.4, 0.1, [s * 13, 10.8, -0.55], 0xffe0a8); hip(k, 'iron', 6, 2, 12.5, 0x4a5258); } k.box('metal', 22, 0.3, 1.4, [0, 8.2, 0], 0x6a7278); };
export const ruongNho = (rows: number, len: number, seed: number): B => k => { void seed; for (let r = 0; r < rows; r++) for (let i = 0; i < len / 2.4; i++) { const g = new THREE.IcosahedronGeometry(0.9, 0); g.scale(1.35, 0.8, 0.5); g.translate(-len / 2 + i * 2.4, 1.1 + r * 0.05, r * 4); k.add(g, 'net', i % 2 ? 0x6a8f3a : 0x5c8234); } };

// ───── Địa hình ─────
export interface MtnOpt { snow?: number; tint?: number; base?: number; seed?: number; sheer?: number; crater?: number; soft?: boolean; dome?: boolean }
/** Núi đứng riêng ở chân trời: sống núi gồ ghề, phủ tuyết từ cao độ `snow` trở lên. */
export const nui = (r: number, h: number, o: MtnOpt = {}): B => k => {
  const cone = !!(o.soft || o.crater), rock = !o.soft && !(o.snow !== undefined && o.snow < 0), A = cone ? 60 : 84, H = cone ? 22 : 30, pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], s = o.seed ?? r, lo = new THREE.Color(o.base ?? 0x6f7f58), hi = new THREE.Color(o.tint ?? 0x9a948a), sn = new THREE.Color(0xf4f8fc), c = new THREE.Color();
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const v = j / H, a = (i % A) / A * 6.2832, x = Math.cos(a), z = Math.sin(a), rough = o.soft ? 0.25 : 1;
    const ridge = 1 - Math.abs(2 * noise2(x * 2.3 + s, z * 2.3 + s * 0.7 + v * 0.8) - 1), fine = noise2(x * 7 + s, z * 7 + v * 6);
    let y = h * (o.dome ? Math.pow(Math.max(0, Math.cos(v * 1.5708)), 1.35) : Math.pow(1 - v, o.soft ? 1.0 + v * 0.4 : 1.25)) * (1 - rough * (0.38 * (1 - ridge) + 0.12 * fine) * Math.min(1, v * 4));
    if (o.soft && !o.crater) y = h * Math.pow(Math.max(0, Math.cos(v * 1.5708)), 1.5) * (0.74 + 0.4 * noise2(x * v * 1.9 + s, z * v * 1.9 - s)); // đồi, cồn cát lượn
    if (!cone) { // núi thật: nhiều sống, nhiều đỉnh lệch tâm thay vì một chóp nón
      const X = x * v, Z = z * v, R = (f: number, q: number) => { const t = 1 - Math.abs(2 * noise2(X * f + s * 1.7 + q, Z * f + s * 0.9 - q) - 1), w = Math.min(1, v * 4); return 0.55 + (t * t - 0.55) * w; }; // gần đỉnh lưới rất dày nên làm dịu để không mọc gai
      y = h * 1.18 * Math.pow(Math.max(0, Math.cos(v * 1.5708)), o.dome ? 1.2 : 0.95) * (o.dome ? 0.72 + 0.28 * R(2.2, 3) : 0.2 + 0.5 * R(1.5, 0) + 0.2 * R(3.4, 7) + 0.1 * R(7.5, 13) + 0.06 * fine);
    }
    if (o.crater && v < o.crater) y = h * Math.pow(1 - o.crater, 1.25) * (0.86 + 0.14 * v / o.crater);
    const rr = (cone || o.dome ? 1 : 1.25) * r * v * (1 + 0.22 * Math.sin(a * 2 + s) * rough + 0.1 * Math.sin(a * 5 + s)) * (o.sheer && x > 0 ? 1 - o.sheer * x : 1);
    pos.push(x * rr, y - 3, z * rr); uv.push(i / A * r * 0.12, v * h * 0.05);
    const t = Math.min(1, Math.max(0, (y / h - 0.18) * 2.6 + (fine - 0.5) * 0.8)); c.copy(lo).lerp(hi, t);
    if (o.snow !== undefined) c.lerp(sn, Math.min(1, Math.max(0, (y - o.snow + (ridge - 0.55) * h * 0.22) / (h * 0.07))));
    c.multiplyScalar(0.8 + 0.35 * ridge); if (rock) c.multiply(ROCK_GAIN); col.push(c.r, c.g, c.b);
    if (i < A && j < H) { const q = j * (A + 1) + i, u = q + A + 1; idx.push(q, q + 1, u, q + 1, u + 1, u); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  k.add(g, rock ? 'rock' : 'net');
};
/** Vòm đá biển: hai trụ nối nhau bằng một nhịp đá. */
export const vomDa = (H = 22, col = 0xd8a468): B => k => {
  const sh = new THREE.Shape(), N = 40, w = H * 1.5; for (let i = 0; i <= N; i++) { const u = i / N, x = -w / 2 + u * w, y = H * (0.72 + 0.3 * noise2(u * 5, H)) * Math.pow(Math.sin(Math.PI * (0.02 + u * 0.96)), 0.36); i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.lineTo(w / 2, -3); sh.lineTo(-w / 2, -3);
  const hole = new THREE.Path(); hole.moveTo(-w * 0.2, -2.9); for (let i = 0; i <= 16; i++) { const a = Math.PI * (1 - i / 16); hole.lineTo(Math.cos(a) * w * 0.2 * (1 + 0.15 * noise2(i, 3)), Math.sin(a) * H * 0.52); } hole.lineTo(w * 0.2, -2.9); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: H * 0.42, bevelEnabled: true, bevelSize: H * 0.05, bevelThickness: H * 0.07, bevelSegments: 2, steps: 4 }).translate(0, 0, -H * 0.21), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (noise2(x * 0.35 + z * 0.2, y * 0.5 + z * 0.3) - 0.5) * H * 0.07; p.setXYZ(i, x + n, y, z + n * 1.6); uv.setXY(i, (x + z) * 0.12, y * 0.12); }
  g.computeVertexNormals(); k.add(g, 'rock', col);
};
