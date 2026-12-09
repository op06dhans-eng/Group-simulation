// 把下載的立體模型（GLB）轉成遊戲用的精簡格式：合併、貼圖顏色烘到頂點、減面、量化
// 用法：node conv.mjs 輸入.glb 輸出.json 目標三角形數 [選項 JSON]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';

const [, , inp, out, targetS, optS] = process.argv;
const target = +targetS || 4000, opt = optS ? JSON.parse(optS) : {};
await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
const root = doc.getRoot();

const texCache = new Map();
async function tex(t) {
  if (!t) return null; if (texCache.has(t)) return texCache.get(t);
  const img = t.getImage(); let r = null;
  try { const { data, info } = await sharp(Buffer.from(img)).resize(256, 256, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); r = { data, w: info.width, h: info.height }; } catch (e) { console.error('texture decode failed', e.message); }
  texCache.set(t, r); return r;
}
const P = [], C = [], I = [], parts = []; const skip = opt.skip ? new RegExp(opt.skip, 'i') : null, only = opt.only ? new RegExp(opt.only, 'i') : null;
function mul(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
const names = [];
// ---- 骨架：把蒙皮模型擺成指定姿勢（在世界座標裡繞關節轉動） ----
function mm(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function rot(axis, deg, p) { const [x, y, z] = axis, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const R = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1];
  const T1 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1], T0 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1]; return mm(T1, mm(R, T0)); }
const jw = new Map();
function posed(skin) {
  const joints = skin.listJoints(); for (const j of joints) if (!jw.has(j)) jw.set(j, Array.from(j.getWorldMatrix()));
  if (opt.pose && !posed.done) { posed.done = 1;
    for (const ps of opt.pose) { const j = joints.find(n => n.getName().includes(ps.j)); if (!j) { console.error('no joint', ps.j); continue; }
      const w = jw.get(j), M = rot(ps.axis, ps.deg, [w[12], w[13], w[14]]); const walk = n => { if (!jw.has(n)) jw.set(n, Array.from(n.getWorldMatrix())); jw.set(n, mm(M, jw.get(n))); n.listChildren().forEach(walk); }; walk(j); } }
  const ibm = skin.getInverseBindMatrices(), e = new Array(16), out = joints.map((j, i) => { ibm.getElement(i, e); return mm(jw.get(j), e); });
  for (const nm of (opt.rigid || [])) { const j = joints.find(n => n.getName().includes(nm)); if (!j) continue; const base = out[joints.indexOf(j)]; const walk = n => { const i = joints.indexOf(n); if (i >= 0) out[i] = base; n.listChildren().forEach(walk); }; walk(j); }       // 整塊跟著同一個關節動（例如整顆頭）
  return out;
}
for (const scene of root.listScenes()) {
  const visit = async node => {
    const mesh = node.getMesh(), nm = node.getName() + '/' + (mesh ? mesh.getName() : '');
    if (mesh && !(only && !only.test(nm))) {
      const m = node.getWorldMatrix(), skin = node.getSkin(), SM = skin ? posed(skin) : null;
      for (const prim of mesh.listPrimitives()) {
        if (prim.getMode() !== 4) continue;
        const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), col = prim.getAttribute('COLOR_0'), idx = prim.getIndices(), mat = prim.getMaterial();
        if (!pos) continue; if (skip && skip.test(nm + ' [' + (mat ? mat.getName() : '') + ']')) continue;
        const JA = SM ? prim.getAttribute('JOINTS_0') : null, WA = SM ? prim.getAttribute('WEIGHTS_0') : null, je = [0, 0, 0, 0], we = [0, 0, 0, 0];
        const sg = mat ? mat.getExtension('KHR_materials_pbrSpecularGlossiness') : null;
        const bc = sg ? sg.getDiffuseFactor() : (mat ? mat.getBaseColorFactor() : [0.6, 0.6, 0.6, 1]), t = sg ? await tex(sg.getDiffuseTexture()) : (mat ? await tex(mat.getBaseColorTexture()) : null);
        if (mat && mat.getAlphaMode() === 'BLEND' && bc[3] < 0.5) continue;
        names.push(nm + ' [' + (mat ? mat.getName() : '') + '] ' + (idx ? idx.getCount() / 3 : pos.getCount() / 3));
        const base = P.length / 3, n = pos.getCount(), e = [0, 0, 0], u = [0, 0], cc = [1, 1, 1, 1]; parts.push({ v0: base, i0: I.length, nm });
        for (let i = 0; i < n; i++) {
          pos.getElement(i, e); let w;
          if (JA && WA) { JA.getElement(i, je); WA.getElement(i, we); w = [0, 0, 0]; let ws = 0; for (let k = 0; k < 4; k++) { if (!we[k]) continue; const q = mul(SM[je[k]], e[0], e[1], e[2]); w[0] += q[0] * we[k]; w[1] += q[1] * we[k]; w[2] += q[2] * we[k]; ws += we[k]; } if (ws) { w[0] /= ws; w[1] /= ws; w[2] /= ws; } }
          else w = mul(m, e[0], e[1], e[2]);
          P.push(w[0], w[1], w[2]);
          let r = bc[0], g = bc[1], b = bc[2];
          if (t && uv) { uv.getElement(i, u); let x = Math.floor((((u[0] % 1) + 1) % 1) * t.w), y = Math.floor((((u[1] % 1) + 1) % 1) * t.h); x = Math.min(t.w - 1, x); y = Math.min(t.h - 1, y); const o = (y * t.w + x) * 3; r *= Math.pow(t.data[o] / 255, 2.2); g *= Math.pow(t.data[o + 1] / 255, 2.2); b *= Math.pow(t.data[o + 2] / 255, 2.2); }
          if (col) { col.getElement(i, cc); r *= cc[0]; g *= cc[1]; b *= cc[2]; }
          C.push(Math.pow(r, 1 / 2.2), Math.pow(g, 1 / 2.2), Math.pow(b, 1 / 2.2));
        }
        if (idx) { const a = idx.getArray(); for (let i = 0; i < a.length; i++) I.push(base + a[i]); } else for (let i = 0; i < n; i++) I.push(base + i);
      }
    }
    for (const c of node.listChildren()) await visit(c);
  };
  for (const c of scene.listChildren()) await visit(c);
  break;
}
if (opt.list) { console.log(names.join('\n')); }
// 焊接頂點（依位置，顏色取平均）＋減面；可以整個模型一起做，也可以一個零件一個零件做
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const size = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
function weldSimplify(P, C, I, target, q) {
  const map = new Map(), WP = [], WC = [], WN = [], remap = new Uint32Array(P.length / 3);
  for (let i = 0; i < P.length / 3; i++) {
    const key = Math.round(P[i * 3] / q) + ',' + Math.round(P[i * 3 + 1] / q) + ',' + Math.round(P[i * 3 + 2] / q);
    let j = map.get(key);
    if (j === undefined) { j = WP.length / 3; map.set(key, j); WP.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); WC.push(0, 0, 0); WN.push(0); }
    WC[j * 3] += C[i * 3]; WC[j * 3 + 1] += C[i * 3 + 1]; WC[j * 3 + 2] += C[i * 3 + 2]; WN[j]++; remap[i] = j;
  }
  for (let j = 0; j < WN.length; j++) { WC[j * 3] /= WN[j]; WC[j * 3 + 1] /= WN[j]; WC[j * 3 + 2] /= WN[j]; }
  let idx = []; for (let i = 0; i < I.length; i += 3) { const a = remap[I[i]], b = remap[I[i + 1]], c = remap[I[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  return { WP, WC, idx };
}
function simplify(WP, WC, idx, target) {
  let indices = new Uint32Array(idx); if (indices.length / 3 <= target) return indices; const positions = new Float32Array(WP);
  let res; try { res = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, new Float32Array(WC), 3, [0.4, 0.4, 0.4], null, Math.max(3, Math.floor(target) * 3), opt.err || 0.05, []); } catch (e) { res = MeshoptSimplifier.simplify(indices, positions, 3, Math.max(3, Math.floor(target) * 3), opt.err || 0.05); }
  indices = res[0];
  if (indices.length / 3 > target * 1.5 && opt.sloppy) { const r2 = MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, Math.max(3, Math.floor(target) * 3), 0.3); if (r2[0].length >= 12) indices = r2[0]; }
  return indices;
}
let WP, WC, indices, tri0;
if (opt.perPart) {
  WP = []; WC = []; const out = []; tri0 = I.length / 3; const info = [];
  parts.forEach((p, k) => { const v1 = k + 1 < parts.length ? parts[k + 1].v0 : P.length / 3, i1 = k + 1 < parts.length ? parts[k + 1].i0 : I.length;
    const PP = P.slice(p.v0 * 3, v1 * 3), CC = C.slice(p.v0 * 3, v1 * 3), II = I.slice(p.i0, i1).map(v => v - p.v0); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < PP.length; i += 3) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], PP[i + c]); b[c] = Math.max(b[c], PP[i + c]); }
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], area = d[0] * d[1] + d[1] * d[2] + d[0] * d[2]; info.push({ PP, CC, II, area, a, b, d, diag: Math.hypot(...d) / size, nm: p.nm, tris: II.length / 3 }); });
  let hubs = []; const isBlade = p => opt.dropBlades && p.d[1] < size * 0.05 && p.a[1] > mn[1] + (mx[1] - mn[1]) * 0.6 && p.diag > 0.25;
  info.filter(isBlade).forEach(p => hubs.push([(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2, Math.max(p.d[0], p.d[2])]));
  if (hubs.length) { globalThis.HUB = [0, 1, 2].map(k => hubs.reduce((s, h) => s + h[k], 0) / hubs.length).concat([Math.max(...hubs.map(h => h[3]))]); console.log('blades dropped', hubs.length); }
  const keep = info.filter(p => p.diag > (opt.minPart || 0.03) && !isBlade(p)), sum = keep.reduce((s, p) => s + Math.sqrt(p.area), 0);
  for (const p of keep) { const tg = Math.max(opt.minTris || 24, target * Math.sqrt(p.area) / sum), w = weldSimplify(p.PP, p.CC, p.II, tg, size / 2000), ind = simplify(w.WP, w.WC, w.idx, tg), base = WP.length / 3;
    if (opt.list) console.log(p.nm, 'diag', p.diag.toFixed(2), p.tris, '->', ind.length / 3);
    for (const v of w.WP) WP.push(v); for (const v of w.WC) WC.push(v); for (const v of ind) out.push(base + v); }
  indices = new Uint32Array(out);
} else {
  const w = weldSimplify(P, C, I, target, size / 2000); WP = w.WP; WC = w.WC; let idx = w.idx;
  if (opt.cutTop) {       // 去掉高於某個高度、離主軸一段距離的三角形（直升機旋翼葉片），之後在遊戲裡換成會轉的
    const H = mx[1] - mn[1], y0 = mn[1] + H * opt.cutTop, cx0 = opt.hub ? mn[0] + (mx[0] - mn[0]) * opt.hub[0] : 0, cz0 = opt.hub ? mn[2] + (mx[2] - mn[2]) * opt.hub[1] : 0, rr = (opt.cutR || 0.08) * size, keep = [];
    for (let i = 0; i < idx.length; i += 3) { let hi = 0, far = 0; for (let k = 0; k < 3; k++) { const v = idx[i + k]; if (WP[v * 3 + 1] > y0) hi++; if (Math.hypot(WP[v * 3] - cx0, WP[v * 3 + 2] - cz0) > rr) far++; } if (hi === 3 && far >= 1) continue; keep.push(idx[i], idx[i + 1], idx[i + 2]); }
    console.log('cutTop removed', (idx.length - keep.length) / 3); idx = keep;
  }
  tri0 = idx.length / 3; indices = simplify(WP, WC, idx, target);
}
// 只留用到的頂點；正規化：水平置中、底部貼地、最長水平邊 = 1
const used = new Map(), FP = [], FC = [], FI = [];
for (const v of indices) { let j = used.get(v); if (j === undefined) { j = FP.length / 3; used.set(v, j); FP.push(WP[v * 3], WP[v * 3 + 1], WP[v * 3 + 2]); FC.push(WC[v * 3], WC[v * 3 + 1], WC[v * 3 + 2]); } FI.push(j); }
mn = [1e9, 1e9, 1e9]; mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < FP.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], FP[i + k]); mx[k] = Math.max(mx[k], FP[i + k]); }
const s = 1 / Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
const nv = FP.length / 3, p16 = new Int16Array(nv * 3), c8 = new Uint8Array(nv * 3);
for (let i = 0; i < nv; i++) { p16[i * 3] = Math.round((FP[i * 3] - cx) * s * 30000); p16[i * 3 + 1] = Math.round((FP[i * 3 + 1] - mn[1]) * s * 30000); p16[i * 3 + 2] = Math.round((FP[i * 3 + 2] - cz) * s * 30000); for (let k = 0; k < 3; k++) c8[i * 3 + k] = Math.max(0, Math.min(255, Math.round(FC[i * 3 + k] * 255))); }
const i16 = nv > 65535 ? new Uint32Array(FI) : new Uint16Array(FI);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const hub = globalThis.HUB ? [(HUB[0] - cx) * s, (HUB[1] - mn[1]) * s, (HUB[2] - cz) * s, HUB[3] * s].map(v => +v.toFixed(3)) : undefined;
const o = { hub, p: b64(p16), c: b64(c8), i: b64(i16), w: nv > 65535 ? 4 : 2, dim: [(mx[0] - mn[0]) * s, (mx[1] - mn[1]) * s, (mx[2] - mn[2]) * s].map(v => +v.toFixed(3)) };
fs.writeFileSync(out, JSON.stringify(o));
console.log(inp.split('/').pop(), 'tris', tri0, '->', FI.length / 3, 'verts', nv, 'dim', o.dim.join(' x '), 'bytes', JSON.stringify(o).length);
