// 立體地圖：把平面地圖貼在高程網格上，可以 360 度旋轉、傾斜、縮放；棋子是永遠面向鏡頭的立牌
(function (root) {
'use strict';
function make3D(el, MAP, cb) {
  const THREE = root.THREE; if (!THREE) return null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return null; }
  const W = MAP.imgW / 100, D = MAP.imgH / 100, hm = MAP.hm, EX = 1.75;
  const hb = atob(hm.data), hv = (i, j) => hb.charCodeAt(Math.max(0, Math.min(hm.h - 1, j)) * hm.w + Math.max(0, Math.min(hm.w - 1, i))) / 255 * hm.max / 1250 * EX;
  function heightAt(x, z) {
    const fx = x / W * (hm.w - 1), fz = z / D * (hm.h - 1), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    return (hv(i, j) * (1 - a) + hv(i + 1, j) * a) * (1 - b) + (hv(i, j + 1) * (1 - a) + hv(i + 1, j + 1) * a) * b;
  }
  // 地形網格
  const pos = new Float32Array(hm.w * hm.h * 3), uv = new Float32Array(hm.w * hm.h * 2), idx = [];
  for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) {
    const n = j * hm.w + i; pos[n * 3] = i / (hm.w - 1) * W; pos[n * 3 + 1] = hv(i, j); pos[n * 3 + 2] = j / (hm.h - 1) * D;
    uv[n * 2] = i / (hm.w - 1); uv[n * 2 + 1] = 1 - j / (hm.h - 1);
    if (i < hm.w - 1 && j < hm.h - 1) idx.push(n, n + hm.w, n + 1, n + 1, n + hm.w, n + hm.w + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const TS = 1.5, cv = document.createElement('canvas'); cv.width = Math.round(MAP.imgW * TS); cv.height = Math.round(MAP.imgH * TS);
  const cx = cv.getContext('2d'); cx.fillStyle = '#9db8c9'; cx.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.minFilter = THREE.LinearMipmapLinearFilter;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d161e);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex })); scene.add(mesh);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9)); const sun = new THREE.DirectionalLight(0xfff4e0, 0.22); sun.position.set(-6, 10, -5); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  const home = { az: 0, pol: 0.62, dist: 15.2, tx: W / 2, tz: D / 2 + 0.5 }, cam = Object.assign({}, home);
  renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); el.appendChild(renderer.domElement);
  let need = false;
  function frame() {
    need = false;
    cam.pol = Math.max(0.05, Math.min(1.38, cam.pol)); cam.dist = Math.max(4.5, Math.min(34, cam.dist));
    cam.tx = Math.max(0, Math.min(W, cam.tx)); cam.tz = Math.max(0, Math.min(D, cam.tz));
    const s = Math.sin(cam.pol), ty = heightAt(cam.tx, cam.tz);
    camera.position.set(cam.tx + cam.dist * s * Math.sin(cam.az), ty + cam.dist * Math.cos(cam.pol), cam.tz + cam.dist * s * Math.cos(cam.az));
    camera.up.set(0, 1, 0); camera.lookAt(cam.tx, ty, cam.tz);
    // 同一格兩個立牌沿著畫面的左右方向排開
    const rx = Math.cos(cam.az), rz = -Math.sin(cam.az);
    sprites.forEach(sp => { const d = sp.userData; const off = (d.slot - (d.n - 1) / 2) * 0.52; sp.position.set(d.x + rx * off, d.y, d.z + rz * off); });
    renderer.render(scene, camera);
  }
  const render = () => { if (!need) { need = true; requestAnimationFrame(frame); } };
  function resize() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); }
  if (root.ResizeObserver) new ResizeObserver(resize).observe(el); root.addEventListener('resize', resize);

  // 貼圖：底圖 + 目前的格子、箭頭、標記（由平面地圖的 SVG 轉成圖片）
  const base = new Image(); let baseOk = false, ovImg = null, seq = 0;
  function paint() { if (baseOk) cx.drawImage(base, 0, 0, cv.width, cv.height); if (ovImg) cx.drawImage(ovImg, 0, 0, cv.width, cv.height); tex.needsUpdate = true; render(); }
  base.onload = () => { baseOk = true; paint(); }; base.src = MAP.img;
  function setOverlay(svg) {
    const my = ++seq, im = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    im.onload = () => { URL.revokeObjectURL(url); if (my === seq) { ovImg = im; paint(); } };
    im.onerror = () => { URL.revokeObjectURL(url); };
    im.src = url;
  }
  // 棋子立牌
  const sprites = new Map(), texCache = {};
  function tokenTex(u) {
    const key = [u.side, u.ch, u.str, u.max, u.exposed ? 1 : 0, u.sel ? 1 : 0, u.has ? 1 : 0, u.tgt ? 1 : 0].join('|');
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = 160; c.height = 200; const g = c.getContext('2d');
    const X = 80, Y = 122;
    if (u.exposed) { g.setLineDash([16, 10]); g.lineWidth = 8; g.strokeStyle = '#ffd400'; g.beginPath(); g.arc(X, Y, 64, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    const r = 16, x0 = X - 46, y0 = Y - 46, s = 92;
    g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + s, y0, x0 + s, y0 + s, r); g.arcTo(x0 + s, y0 + s, x0, y0 + s, r); g.arcTo(x0, y0 + s, x0, y0, r); g.arcTo(x0, y0, x0 + s, y0, r); g.closePath();
    g.fillStyle = u.side === 'blue' ? '#1f5fb4' : '#c62f2b'; g.fill();
    if (u.tgt) { g.lineWidth = 20; g.strokeStyle = '#ff2a1f'; g.stroke(); }
    g.lineWidth = u.sel ? 11 : (u.has ? 9 : 5); g.strokeStyle = u.sel ? '#ffd866' : (u.has ? '#19c37d' : '#ffffff'); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 46px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(u.ch, X, Y - 8);
    for (let i = 0; i < u.max; i++) { g.beginPath(); g.arc(X - (u.max - 1) * 10 + i * 20, Y + 30, 7, 0, Math.PI * 2); g.fillStyle = i < u.str ? '#fff' : 'rgba(0,0,0,.4)'; g.fill(); }
    if (u.exposed) { g.fillStyle = '#ffd400'; g.fillRect(X - 38, 14, 76, 32); g.fillStyle = '#222'; g.font = '800 24px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText('暴露', X, 31); }
    const t = new THREE.CanvasTexture(c); texCache[key] = t; return t;
  }
  function setUnits(list) {
    const seen = new Set();
    for (const u of list) {
      seen.add(u.id); let sp = sprites.get(u.id);
      if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); sp.scale.set(0.88, 1.1, 1); sp.center.set(0.5, 0.22); sp.renderOrder = 10; scene.add(sp); sprites.set(u.id, sp); }
      sp.material.map = tokenTex(u); sp.material.needsUpdate = true;
      const x = u.px / 100, z = u.py / 100; sp.userData = { id: u.id, k: u.k, x, z, y: heightAt(x, z) + 0.06, slot: u.slot, n: u.n };
    }
    sprites.forEach((sp, id) => { if (!seen.has(id)) { scene.remove(sp); sprites.delete(id); } });
    render();
  }
  // 操作：拖曳旋轉、滾輪或兩指縮放、右鍵或兩指拖曳平移、輕點選取
  const dom = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, mid = null;
  const pan = (dx, dy) => { const k = cam.dist * 0.0016, rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az); cam.tx += (-dx * rx + dy * fx) * k; cam.tz += (-dx * rz + dy * fz) * k; };
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('pointerdown', e => { dom.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); if (pts.size === 1) moved = 0; pinch = 0; mid = null; });
  dom.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (p.b === 2 || p.sh) pan(dx, dy); else if (moved > 6) { cam.az -= dx * 0.006; cam.pol -= dy * 0.005; } }
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinch) cam.dist *= pinch / d; pinch = d; if (mid) pan(m.x - mid.x, m.y - mid.y); mid = m;
    }
    render();
  });
  const up = e => {
    const p = pts.get(e.pointerId); if (!p) return; const single = pts.size === 1; pts.delete(e.pointerId); pinch = 0; mid = null;
    if (single && moved <= 6 && p.b !== 2 && e.type === 'pointerup') pick(e.clientX, e.clientY);
  };
  dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  dom.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.0012); render(); }, { passive: false });
  const ray = new THREE.Raycaster();
  function pick(clientX, clientY) {
    const r = dom.getBoundingClientRect(), v = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hs = ray.intersectObjects([...sprites.values()]).map(h => ({ k: h.object.userData.k, id: h.object.userData.id }));
    const hit = ray.intersectObject(mesh)[0];
    cb.onPick(hs, hit ? cb.hexAt(hit.point.x * 100, hit.point.z * 100) : null);
  }
  resize();
  return { setOverlay, setUnits, resize, render,
    turn: d => { cam.az += d; render(); }, zoom: f => { cam.dist *= f; render(); }, tilt: d => { cam.pol += d; render(); }, reset: () => { Object.assign(cam, home); render(); } };
}
root.make3D = make3D;
})(typeof window !== 'undefined' ? window : globalThis);
