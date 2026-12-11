/* Two carton hot cups that float, steam, and turn under a drag.
   Wrap artwork comes from the stage's data-art-a / data-art-b (a flat,
   unrolled rectangle, about 2.1 : 1). Until those files exist the cups wear
   placeholder wraps drawn here, and the stage shows a "placeholder" chip. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const H = 2.4, RT = 0.95, RB = 0.68;          // height, top and bottom radius (a 12 oz-ish carton)
const TOP = H / 2;

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function paperGrain(ctx, w, h, alpha) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * alpha;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function sprig(ctx, x, y, s, rot, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-120, 20); ctx.bezierCurveTo(-60, -10, 20, 30, 120, -20); ctx.stroke();
  [[-90, 6, -0.4], [-60, -4, 0.3], [-30, 10, -0.25], [0, 4, 0.35], [30, 8, -0.3], [60, -2, 0.25], [90, -10, -0.45]].forEach(([lx, ly, r], i) => {
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(r); ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(0, i % 2 ? -9 : 9, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });
  ctx.restore();
}

/* placeholder wraps: honest about what they are, in the site's own palette */
function placeholderWrap(kind) {
  return canvasTex(2048, 980, (ctx, w, h) => {
    const navy = '#1E2C3B', cream = '#F5EFE1', olive = '#7C8A56', gold = '#C9A23F';
    const dark = kind === 'a';
    ctx.fillStyle = dark ? navy : cream; ctx.fillRect(0, 0, w, h);
    const ink = dark ? cream : navy;
    // pinstripes top and bottom
    ctx.fillStyle = dark ? gold : olive;
    [70, 92].forEach(y => ctx.fillRect(0, y, w, 4));
    [h - 96, h - 74].forEach(y => ctx.fillRect(0, y, w, 4));
    // a ring of sprigs around the cup
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * (w / 6);
      if (Math.abs(x - w / 2) < 260) continue;
      sprig(ctx, x, h / 2 + (i % 2 ? 90 : -90), 1.1, i % 2 ? 0.25 : -0.25, dark ? 'rgba(222,228,199,.5)' : 'rgba(124,138,86,.7)');
    }
    // the front: an emblem
    ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 190, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 172, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '400 120px Italiana, Georgia, serif';
    ctx.fillText(dark ? 'No. 1' : 'No. 2', w / 2, h / 2 - 14);
    ctx.font = '600 21px Jost, sans-serif';
    ctx.letterSpacing = '6px';
    ctx.fillText('PLACEHOLDER WRAP', w / 2, h / 2 + 78);
    paperGrain(ctx, w, h, 0.05);
  });
}

function loadTex(url) {
  if (!url) return Promise.resolve(null);
  return new THREE.TextureLoader().loadAsync(url).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }).catch(() => null);
}

function makeCup(wrapTex, lidColor) {
  const g = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.62, metalness: 0 });
  // theta starts at the back, so the middle of the artwork faces the viewer
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(RT, RB, H, 160, 1, true, Math.PI, Math.PI * 2), paper);
  g.add(wall);

  const base = new THREE.Mesh(new THREE.CircleGeometry(RB * 0.98, 64), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.9 }));
  base.rotation.x = Math.PI / 2; base.position.y = -TOP + 0.05;
  g.add(base);
  const foot = new THREE.Mesh(new THREE.TorusGeometry(RB - 0.005, 0.018, 8, 96), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.85 }));
  foot.rotation.x = Math.PI / 2; foot.position.y = -TOP + 0.01;
  g.add(foot);

  // the lid: a turned profile with a rolled skirt, a groove and a raised sip deck
  const p = (x, y) => new THREE.Vector2(x, y);
  const profile = [
    p(RT + 0.03, TOP - 0.11), p(RT + 0.052, TOP - 0.03), p(RT + 0.06, TOP + 0.05), p(RT + 0.04, TOP + 0.11),
    p(RT - 0.02, TOP + 0.125), p(RT - 0.07, TOP + 0.095), p(RT - 0.11, TOP + 0.1), p(RT - 0.15, TOP + 0.175),
    p(RT - 0.26, TOP + 0.205), p(0.45, TOP + 0.218), p(0.001, TOP + 0.222)
  ];
  const lidMat = new THREE.MeshPhysicalMaterial({ color: lidColor, roughness: 0.38, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 128), lidMat));
  const hole = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.17, 4, 12), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.6 }));
  hole.rotation.z = Math.PI / 2; hole.position.set(0, TOP + 0.19, RT - 0.2);
  g.add(hole);
  return g;
}

function shadowTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(0.55, 'rgba(0,0,0,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
  });
}
function puffTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
  });
}

export async function mountCups(stage, { reduce = false } = {}) {
  const canvas = stage.querySelector('canvas');
  const status = stage.querySelector('[data-cup-status]');
  const chip = stage.querySelector('[data-cup-ph]');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(-3, 4.5, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd3e6, 1.6); rim.position.set(4, 2.5, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xf5efe1, 0x141f2a, 0.35));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  try { await Promise.all([document.fonts.load('120px Italiana'), document.fonts.load('600 26px Jost')]); } catch (e) { /* fonts optional */ }
  const [artA, artB] = await Promise.all([loadTex(stage.dataset.artA), loadTex(stage.dataset.artB)]);
  if ((!artA || !artB) && chip) chip.hidden = false;

  const sTex = shadowTex(), pTex = puffTex();
  const cups = [
    { art: artA || placeholderWrap('a'), lid: stage.dataset.lidA || '#1d1d1f', idle: 0.32, ph: 0 },
    { art: artB || placeholderWrap('b'), lid: stage.dataset.lidB || '#f3f0e8', idle: -0.27, ph: 1.9 }
  ].map((c, i) => {
    const group = makeCup(c.art, c.lid);
    const holder = new THREE.Group(); holder.add(group); scene.add(holder);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    const puffs = Array.from({ length: 7 }, (_, k) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pTex, transparent: true, depthWrite: false, opacity: 0 }));
      s.userData = { off: k / 7, seed: Math.random() * 10 };
      scene.add(s); return s;
    });
    return { ...c, i, group, holder, shadow, puffs, angle: i ? 0.6 : -0.5, vel: c.idle, tilt: 0, tiltV: 0, x: 0, dragging: false };
  });

  let spacing = 1.45;
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    spacing = aspect < 0.9 ? 1.08 : aspect < 1.3 ? 1.28 : 1.45;
    const needW = spacing * 2 + (aspect < 0.9 ? 2.3 : 3.2), needH = 5;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(needH / (2 * tan), needW / (2 * tan * aspect));
    camera.position.set(0, d * 0.13, d);
    camera.lookAt(0, 0.25, 0);
    camera.updateProjectionMatrix();
    cups.forEach((c, i) => { c.x = (i ? 1 : -1) * spacing; });
  }
  fit();
  new ResizeObserver(fit).observe(stage);

  /* dragging: each cup turns on its own, and keeps its momentum when let go */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let active = null, lastX = 0, lastY = 0, lastT = 0, pid = null;
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(cups.map(c => c.holder), true)[0];
    active = hit ? cups.find(c => c.holder.getObjectById(hit.object.id)) : cups[e.clientX - r.left < r.width / 2 ? 0 : 1];
    active.dragging = true; active.vel = 0;
    lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); pid = e.pointerId;
    canvas.setPointerCapture(pid);
    stage.classList.add('is-dragging', 'was-touched');
  });
  canvas.addEventListener('pointermove', e => {
    if (!active || e.pointerId !== pid) return;
    const now = performance.now(), dt = Math.max(1, now - lastT) / 1000;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    const da = dx * 0.011;
    active.angle += da;
    active.vel = lerpN(active.vel, da / dt, 0.5);
    // a little lean forward or back, with resistance that grows as you pull
    active.tilt = Math.max(-0.45, Math.min(0.45, active.tilt + dy * 0.004 * (1 - Math.abs(active.tilt) / 0.5)));
    lastX = e.clientX; lastY = e.clientY; lastT = now;
    kick();
  });
  const release = e => {
    if (!active || (e && e.pointerId !== pid)) return;
    active.vel = Math.max(-14, Math.min(14, active.vel));
    active.dragging = false; active = null;
    stage.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  function lerpN(a, b, t) { return a + (b - a) * t; }

  /* the loop runs only while the stage is on screen */
  const clock = new THREE.Clock();
  let t = 0, visible = false, settledFrames = 0;
  function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;
    let moving = false;
    cups.forEach(c => {
      if (!c.dragging) {
        const target = reduce ? 0 : c.idle;
        c.vel += (target - c.vel) * (1 - Math.exp(-dt * 1.4));
        c.angle += c.vel * dt;
        // spring the lean back upright
        c.tiltV += (-c.tilt * 40 - c.tiltV * 9) * dt;
        c.tilt += c.tiltV * dt;
      }
      if (Math.abs(c.vel) > 0.001 || Math.abs(c.tilt) > 0.001) moving = true;
      const bob = reduce ? 0 : Math.sin(t * 1.15 + c.ph) * 0.075;
      c.holder.position.set(c.x, bob, 0);
      c.holder.rotation.set(0.07 + c.tilt, 0, reduce ? 0 : Math.sin(t * 0.7 + c.ph) * 0.022);
      c.group.rotation.y = c.angle;
      c.shadow.position.set(c.x, -TOP - 0.3, 0);
      const s = 1 - bob * 1.6;
      c.shadow.scale.set(s, s, s);
      c.shadow.material.opacity = 0.75 - bob * 2;
      c.puffs.forEach(p => {
        const life = reduce ? 0 : ((t / 3.4 + p.userData.off) % 1);
        const sd = p.userData.seed;
        p.position.set(c.x + Math.sin(life * 3.2 + sd) * 0.16 * life, TOP + 0.35 + bob + life * 1.35, 0.15);
        const sc = 0.32 + life * 0.95;
        p.scale.set(sc, sc * 1.25, 1);
        p.material.opacity = Math.sin(life * Math.PI) * 0.13;
      });
    });
    renderer.render(scene, camera);
    settledFrames = moving || !reduce ? 0 : settledFrames + 1;
    if (!visible || settledFrames > 30) { renderer.setAnimationLoop(null); looping = false; }
  }
  let looping = false;
  function kick() {
    if (looping || !visible) return;
    looping = true; settledFrames = 0; clock.getDelta();
    renderer.setAnimationLoop(frame);
  }
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) kick(); }), { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { renderer.setAnimationLoop(null); looping = false; } else kick(); });

  visible = true; kick();
  stage.classList.add('is-ready');
}
