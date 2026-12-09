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
const P = [], C = [], I = []; const skip = opt.skip ? new RegExp(opt.skip, 'i') : null, only = opt.only ? new RegExp(opt.only, 'i') : null;
function mul(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
const names = [];
for (const scene of root.listScenes()) {
  const visit = async node => {
    const mesh = node.getMesh(), nm = node.getName() + '/' + (mesh ? mesh.getName() : '');
    if (mesh && !(skip && skip.test(nm)) && !(only && !only.test(nm))) {
      const m = node.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        if (prim.getMode() !== 4) continue;
        const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), col = prim.getAttribute('COLOR_0'), idx = prim.getIndices(), mat = prim.getMaterial();
        if (!pos) continue;
        const bc = mat ? mat.getBaseColorFactor() : [0.6, 0.6, 0.6, 1], t = mat ? await tex(mat.getBaseColorTexture()) : null;
        if (mat && mat.getAlphaMode() === 'BLEND' && bc[3] < 0.5) continue;
        names.push(nm + ' [' + (mat ? mat.getName() : '') + '] ' + (idx ? idx.getCount() / 3 : pos.getCount() / 3));
        const base = P.length / 3, n = pos.getCount(), e = [0, 0, 0], u = [0, 0], cc = [1, 1, 1, 1];
        for (let i = 0; i < n; i++) {
          pos.getElement(i, e); const w = mul(m, e[0], e[1], e[2]); P.push(w[0], w[1], w[2]);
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
// 依位置焊接頂點（顏色取平均）
let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const size = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), q = size / 2000;
const map = new Map(), WP = [], WC = [], WN = [], remap = new Uint32Array(P.length / 3);
for (let i = 0; i < P.length / 3; i++) {
  const key = Math.round(P[i * 3] / q) + ',' + Math.round(P[i * 3 + 1] / q) + ',' + Math.round(P[i * 3 + 2] / q) + (opt.keepColor ? ',' + Math.round(C[i * 3] * 6) + ',' + Math.round(C[i * 3 + 1] * 6) + ',' + Math.round(C[i * 3 + 2] * 6) : '');
  let j = map.get(key);
  if (j === undefined) { j = WP.length / 3; map.set(key, j); WP.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); WC.push(0, 0, 0); WN.push(0); }
  WC[j * 3] += C[i * 3]; WC[j * 3 + 1] += C[i * 3 + 1]; WC[j * 3 + 2] += C[i * 3 + 2]; WN[j]++; remap[i] = j;
}
for (let j = 0; j < WN.length; j++) { WC[j * 3] /= WN[j]; WC[j * 3 + 1] /= WN[j]; WC[j * 3 + 2] /= WN[j]; }
let idx = []; for (let i = 0; i < I.length; i += 3) { const a = remap[I[i]], b = remap[I[i + 1]], c = remap[I[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
const tri0 = idx.length / 3;
// 減面
let indices = new Uint32Array(idx); const positions = new Float32Array(WP);
if (tri0 > target) {
  const attrs = new Float32Array(WC);
  let res;
  try { res = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, attrs, 3, [0.4, 0.4, 0.4], null, target * 3, opt.err || 0.05, opt.sloppy ? [] : []); } catch (e) { res = MeshoptSimplifier.simplify(indices, positions, 3, target * 3, opt.err || 0.05); }
  indices = res[0];
  if (indices.length / 3 > target * 1.6) { const r2 = MeshoptSimplifier.simplifySloppy ? MeshoptSimplifier.simplifySloppy(indices, positions, 3, null, target * 3, 0.2) : null; if (r2 && r2[0].length > 300) indices = r2[0]; }
}
// 只留用到的頂點；正規化：水平置中、底部貼地、最長水平邊 = 1
const used = new Map(), FP = [], FC = [], FI = [];
for (const v of indices) { let j = used.get(v); if (j === undefined) { j = FP.length / 3; used.set(v, j); FP.push(WP[v * 3], WP[v * 3 + 1], WP[v * 3 + 2]); FC.push(WC[v * 3], WC[v * 3 + 1], WC[v * 3 + 2]); } FI.push(j); }
mn = [1e9, 1e9, 1e9]; mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < FP.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], FP[i + k]); mx[k] = Math.max(mx[k], FP[i + k]); }
const s = 1 / Math.max(mx[0] - mn[0], mx[2] - mn[2]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
const nv = FP.length / 3, p16 = new Int16Array(nv * 3), c8 = new Uint8Array(nv * 3);
for (let i = 0; i < nv; i++) { p16[i * 3] = Math.round((FP[i * 3] - cx) * s * 30000); p16[i * 3 + 1] = Math.round((FP[i * 3 + 1] - mn[1]) * s * 30000); p16[i * 3 + 2] = Math.round((FP[i * 3 + 2] - cz) * s * 30000); for (let k = 0; k < 3; k++) c8[i * 3 + k] = Math.max(0, Math.min(255, Math.round(FC[i * 3 + k] * 255))); }
const i16 = nv > 65535 ? new Uint32Array(FI) : new Uint16Array(FI);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const o = { p: b64(p16), c: b64(c8), i: b64(i16), w: nv > 65535 ? 4 : 2, dim: [(mx[0] - mn[0]) * s, (mx[1] - mn[1]) * s, (mx[2] - mn[2]) * s].map(v => +v.toFixed(3)) };
fs.writeFileSync(out, JSON.stringify(o));
console.log(inp.split('/').pop(), 'tris', tri0, '->', FI.length / 3, 'verts', nv, 'dim', o.dim.join(' x '), 'bytes', JSON.stringify(o).length);
