/* The takeaway cups. They float in a row, left to right, on the bare page.
   Pick one and the page falls into shadow while that cup comes forward to be
   turned; the arrows bring the next one in from the side.

   The 505 cup is a carton with a printed wrap. The Hive cup is clear plastic
   with an iced latte inside: the surface stays level and sloshes, and the ice
   and the milk keep swirling after the cup has stopped. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TURN = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const softDot = stops => canvasTex(128, 128, (ctx, w, h) => {
  const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  stops.forEach(([at, c]) => r.addColorStop(at, c));
  ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
});

async function loadTex(url) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------ the 505 hot cup */
function makeHotCup(wrapTex, { frontU, backU, lid }) {
  const H = 2.4, RT = 0.88, RB = 0.62, TOP = H / 2;      // the wall unrolls to about 2 : 1, so the art is not stretched
  const g = new THREE.Group();
  // theta starts at the back, so the middle of the artwork would face the viewer;
  // turn the wall so the design's front does, lined up with the sip hole
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(RT, RB, H, 160, 1, true, Math.PI, TURN),
    new THREE.MeshStandardMaterial({ map: wrapTex, roughness: 0.62 }));
  wall.rotation.y = (0.5 - frontU) * TURN;
  g.add(wall);

  const card = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.88 });
  const base = new THREE.Mesh(new THREE.CircleGeometry(RB * 0.98, 64), card);
  base.rotation.x = Math.PI / 2; base.position.y = -TOP + 0.05; g.add(base);
  const foot = new THREE.Mesh(new THREE.TorusGeometry(RB - 0.005, 0.018, 8, 96), card);
  foot.rotation.x = Math.PI / 2; foot.position.y = -TOP + 0.01; g.add(foot);

  // the lid: a turned profile with a rolled skirt, a groove and a raised sip deck
  const p = (x, y) => new THREE.Vector2(x, y);
  g.add(new THREE.Mesh(new THREE.LatheGeometry([
    p(RT + 0.03, TOP - 0.11), p(RT + 0.052, TOP - 0.03), p(RT + 0.06, TOP + 0.05), p(RT + 0.04, TOP + 0.11),
    p(RT - 0.02, TOP + 0.125), p(RT - 0.07, TOP + 0.095), p(RT - 0.11, TOP + 0.1), p(RT - 0.15, TOP + 0.175),
    p(RT - 0.26, TOP + 0.205), p(0.45, TOP + 0.218), p(0.001, TOP + 0.222)
  ], 128), new THREE.MeshPhysicalMaterial({ color: lid, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide })));
  const hole = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.17, 4, 12), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.6 }));
  hole.rotation.z = Math.PI / 2; hole.position.set(0, TOP + 0.19, RT - 0.2); g.add(hole);

  return { turning: g, back: (frontU - backU) * TURN, top: TOP + 0.22, bottom: -TOP, radius: RT + 0.06, steam: true };
}

/* ------------------------------------------------ the Hive iced latte */
/* clear plastic: almost nothing face on, denser toward the edges, brightest where it catches the light */
function clearMat(face, edge, extra = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xdfe6ea, roughness: 0.07, metalness: 0,
    transparent: true, depthWrite: false, envMapIntensity: 1.3, ...extra
  });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
      float shine = clamp(max(max(reflectedLight.directSpecular.r, reflectedLight.indirectSpecular.r) * 1.2, 0.0), 0.0, 0.6);
      diffuseColor.a = clamp(mix(${face.toFixed(3)}, ${edge.toFixed(3)}, rimF) + shine, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'clear' + face + '/' + edge;
  return m;
}

function makeIcedCup(frontTex, backTex) {
  const H = 2.8, RT = 0.92, RB = 0.64, TOP = H / 2, BOT = -TOP + 0.09, LEVEL = 0.86, INSET = 0.03;
  const wallR = y => RB + (RT - RB) * (y + TOP) / H;
  const turning = new THREE.Group(), still = new THREE.Group();   // still: what is inside; it turns at its own pace

  /* -- cup, lid, straw -- */
  const wallGeo = new THREE.CylinderGeometry(RT, RB, H, 128, 1, true);
  const wallBack = new THREE.Mesh(wallGeo, clearMat(0.05, 0.4, { side: THREE.BackSide })); wallBack.renderOrder = 1;
  const wallFront = new THREE.Mesh(wallGeo, clearMat(0.03, 0.5)); wallFront.renderOrder = 4;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(RB + 0.004, RB - 0.03, 0.09, 96), clearMat(0.25, 0.65)); foot.position.y = -TOP + 0.02; foot.renderOrder = 4;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RT + 0.015, 0.028, 12, 128), clearMat(0.35, 0.8)); rim.rotation.x = Math.PI / 2; rim.position.y = TOP; rim.renderOrder = 5;
  const p = (x, y) => new THREE.Vector2(x, y);
  const lid = new THREE.Mesh(new THREE.LatheGeometry([
    p(RT + 0.035, TOP - 0.13), p(RT + 0.06, TOP - 0.04), p(RT + 0.062, TOP + 0.05), p(RT + 0.03, TOP + 0.085),
    p(RT - 0.05, TOP + 0.09), p(RT - 0.08, TOP + 0.17), p(RT - 0.12, TOP + 0.19), p(RT - 0.2, TOP + 0.15), p(0.07, TOP + 0.15)
  ], 128), clearMat(0.1, 0.7, { side: THREE.DoubleSide })); lid.renderOrder = 6;
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.1, 24), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.42 }));
  straw.position.set(0.06, 0.78, -0.02); straw.rotation.z = -0.09;
  turning.add(wallBack, wallFront, foot, rim, lid, straw);

  /* -- the print: each piece lies on the wall at its own true width, so it doesn't pinch toward the base -- */
  function print(tex, height, y, centre) {
    const width = height * tex.image.width / tex.image.height, nx = 48, ny = 16;
    const geo = new THREE.PlaneGeometry(1, 1, nx, ny), pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const py = y + pos.getY(i) * height, r = wallR(py) + 0.006, a = centre + pos.getX(i) * width / r;
      pos.setXYZ(i, Math.sin(a) * r, py, Math.cos(a) * r);
      nor.setXYZ(i, Math.sin(a), 0, Math.cos(a));
    }
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.5, envMapIntensity: 0.4 }));
    m.renderOrder = 5; m.frustumCulled = false;
    turning.add(m);
  }
  print(frontTex, 0.74, -0.12, 0);
  print(backTex, 1.62, -0.2, Math.PI);

  /* -- the latte -- */
  const u = {
    uLevel: { value: LEVEL }, uSlope: { value: new THREE.Vector2() }, uVort: { value: 0 }, uRip: { value: 0 },
    uT: { value: 0 }, uSpin: { value: 0 }, uMix: { value: 0 },
    uMilk: { value: new THREE.Color('#f1dfc6') }, uLatte: { value: new THREE.Color('#c99a6b') }, uCoffee: { value: new THREE.Color('#5d3519') }
  };
  const latte = top => {
    const m = new THREE.MeshStandardMaterial({ roughness: top ? 0.2 : 0.45, envMapIntensity: 0.7 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        uniform float uLevel, uVort, uRip, uT; uniform vec2 uSlope; varying vec3 vP;
        float wallR(float y){ return ${(RB - INSET).toFixed(4)} + ${((RT - RB) / H).toFixed(5)} * (y + ${TOP.toFixed(3)}); }
        float surf(vec2 q){ return uLevel + dot(uSlope, q) + uVort * (dot(q, q) - 0.36) + uRip * (sin(q.x * 8.0 + uT * 9.0) + sin(q.y * 7.0 - uT * 8.0)) * 0.5; }`)
        .replace('#include <beginnormal_vertex>', top ? `
        float th = uv.x * 6.2831853, rho = 1.0 - uv.y; vec2 dir = vec2(sin(th), cos(th)), q = dir * rho * wallR(uLevel);
        vec3 objectNormal = normalize(vec3(
          -uSlope.x - 2.0 * uVort * q.x - uRip * 4.0 * cos(q.x * 8.0 + uT * 9.0), 1.0,
          -uSlope.y - 2.0 * uVort * q.y - uRip * 3.5 * cos(q.y * 7.0 - uT * 8.0)));` : `
        float th = uv.x * 6.2831853; vec2 dir = vec2(sin(th), cos(th));
        vec3 objectNormal = normalize(vec3(dir.x, -0.1, dir.y));`)
        .replace('#include <begin_vertex>', top ? `
        float edge = surf(dir * wallR(uLevel));
        vec3 transformed = vec3(dir.x * rho * wallR(edge), surf(q), dir.y * rho * wallR(edge)); vP = transformed;` : `
        float yy = mix(${BOT.toFixed(3)}, surf(dir * wallR(uLevel)), uv.y);
        vec3 transformed = vec3(dir.x * wallR(yy), yy, dir.y * wallR(yy)); vP = transformed;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uT, uSpin, uMix, uLevel; uniform vec3 uMilk, uLatte, uCoffee; varying vec3 vP;
        float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p){ return 0.55 * n3(p) + 0.29 * n3(p * 2.1 + 3.1) + 0.16 * n3(p * 4.3 + 7.7); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        /* milk below, coffee above, and ribbons of each falling through the other */
        float lag = uSpin + (vP.y - 0.2) * 0.5 * sin(uMix * 0.35);
        float cs = cos(lag), sn = sin(lag);
        vec3 q = vec3(cs * vP.x - sn * vP.z, vP.y, sn * vP.x + cs * vP.z);
        vec3 w = vec3(q.x * 2.0, q.y * 1.15 + uT * 0.03, q.z * 2.0);
        vec3 w2 = w + vec3(0.0, uMix * 0.12, 0.0); float warp = 0.66 * n3(w2) + 0.34 * n3(w2 * 2.1 + 3.1);
        float ribbon = fbm(vec3(q.x * 2.4, q.y * 0.9 - uT * 0.02, q.z * 2.4) + warp * 2.2);
        float hh = (vP.y - (${BOT.toFixed(3)})) / (uLevel - (${BOT.toFixed(3)}));
        float k = hh + (ribbon - 0.5) * 1.15;
        diffuseColor.rgb = mix(uMilk, uLatte, smoothstep(0.18, 0.74, k));
        diffuseColor.rgb = mix(diffuseColor.rgb, uCoffee, smoothstep(0.66, 1.1, k));`);
    };
    m.customProgramCacheKey = () => 'latte' + top;
    const mesh = new THREE.Mesh(top ? new THREE.PlaneGeometry(1, 1, 72, 14) : new THREE.PlaneGeometry(1, 1, 96, 20), m);
    mesh.frustumCulled = false;
    return mesh;
  };
  still.add(latte(false), latte(true));

  /* -- the ice -- */
  const iceMat = clearMat(0.5, 0.95, { color: 0xf3f8fa, roughness: 0.16, depthWrite: true, envMapIntensity: 1.6 });
  const R = 0.235;
  const cubes = Array.from({ length: 11 }, (_, i) => {
    const s = 0.37 + (i * 37 % 10) * 0.008;
    const m = new THREE.Mesh(new RoundedBoxGeometry(s, s * 0.92, s, 3, 0.065), iceMat);
    m.renderOrder = 2; still.add(m);
    const a = i * 2.4, r = i < 7 ? 0.55 : 0.4;
    return {
      m, p: new THREE.Vector3(Math.sin(a) * r, i < 7 ? LEVEL : LEVEL - 0.45, Math.cos(a) * r), v: new THREE.Vector3(),
      yaw: a, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(i * 3.1) * 0.5, 0, Math.cos(i * 5.3) * 0.5)), wob: i * 1.7
    };
  });

  /* -- how it all moves: the surface is a damped spring chasing level, the liquid a slow flywheel dragged by the wall -- */
  const st = { sx: 0, sz: 0, vx: 0, vz: 0, w: 0, spin: 0, mix: 0, rip: 0 };
  const Y = new THREE.Vector3(0, 1, 0), qy = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), d = new THREE.Vector3();
  function step(dt, cup) {
    const tx = clamp(-Math.tan(cup.lean) - cup.ax / 34, -0.36, 0.36), tz = clamp(Math.tan(cup.pitch), -0.36, 0.36);
    st.vx += ((tx - st.sx) * 62 - st.vx * 2.7) * dt; st.vz += ((tz - st.sz) * 62 - st.vz * 2.7) * dt;
    st.sx = clamp(st.sx + st.vx * dt, -0.36, 0.36); st.sz = clamp(st.sz + st.vz * dt, -0.36, 0.36);
    st.w += (cup.vel - st.w) * (1 - Math.exp(-dt * 1.5));
    // a hard turn knocks the surface off level too
    const jolt = clamp(cup.vel - st.w, -8, 8); st.vx += jolt * 0.22 * dt * Math.sin(cup.angle); st.vz += jolt * 0.22 * dt * Math.cos(cup.angle);
    st.spin += st.w * dt; st.mix += Math.abs(st.w - cup.vel) * dt;
    st.rip += (clamp(Math.hypot(st.vx, st.vz) * 0.012 + Math.abs(jolt) * 0.004, 0, 0.035) - st.rip) * (1 - Math.exp(-dt * 5));
    const vort = Math.min(0.2, st.w * st.w * 0.008);
    const surf = (x, z) => LEVEL + st.sx * x + st.sz * z + vort * (x * x + z * z - 0.36);

    cubes.forEach(c => {
      const ty = surf(c.p.x, c.p.z) - 0.02;
      c.v.y += ((ty - c.p.y) * 46 - c.v.y * 5.5) * dt;
      const fx = st.w * c.p.z - st.vx * 0.5, fz = -st.w * c.p.x - st.vz * 0.5, k = 1 - Math.exp(-dt * 4.5);
      c.v.x += (fx - c.v.x) * k; c.v.z += (fz - c.v.z) * k;
      c.p.addScaledVector(c.v, dt);
    });
    for (let n = 0; n < 2; n++) {
      for (let i = 0; i < cubes.length; i++) for (let j = i + 1; j < cubes.length; j++) {
        d.subVectors(cubes[i].p, cubes[j].p); const l = d.length() || 0.001, over = 2 * R - l;
        if (over > 0) {
          d.multiplyScalar(over * 0.5 / l); cubes[i].p.add(d); cubes[j].p.sub(d);
          d.multiplyScalar(3); cubes[i].v.add(d); cubes[j].v.sub(d);
        }
      }
      cubes.forEach(c => {
        c.p.y = Math.min(c.p.y, TOP - 0.2);
        const lim = wallR(c.p.y) - R - 0.005, r = Math.hypot(c.p.x, c.p.z);
        if (r > lim) { c.p.x *= lim / r; c.p.z *= lim / r; }
      });
    }
  }
  function pose(t, calm) {
    u.uT.value = t; u.uSlope.value.set(st.sx, st.sz); u.uSpin.value = st.spin; u.uMix.value = st.mix; u.uRip.value = st.rip;
    u.uVort.value = Math.min(0.2, st.w * st.w * 0.008);
    cubes.forEach(c => {
      c.m.position.copy(c.p);
      const b = calm ? 0 : 0.06;
      e.set(st.sz * -0.9 + c.v.z * 0.12 + Math.sin(t * 0.9 + c.wob) * b, 0, st.sx * 0.9 - c.v.x * 0.12 + Math.cos(t * 0.8 + c.wob) * b);
      c.m.quaternion.setFromEuler(e).multiply(qy.setFromAxisAngle(Y, c.yaw + st.spin)).multiply(qs.copy(c.q));
    });
  }
  const calmCup = { lean: 0, pitch: 0, ax: 0, vel: 0, angle: 0 };
  for (let i = 0; i < 360; i++) step(1 / 90, calmCup);          // let the ice settle before anyone sees it
  return {
    turning, still, step, pose, back: Math.PI, top: 2.32, bottom: -TOP, radius: RT + 0.06,
    busy: () => Math.abs(st.w) + Math.hypot(st.vx, st.vz) + Math.hypot(st.sx, st.sz) * 0.2 > 0.02
  };
}

/* ------------------------------------------------ the stage */
export async function mountCups(stage, { reduce = false } = {}) {
  const $ = s => stage.querySelector(s);
  const canvas = $('canvas'), bar = $('[data-cup-bar]'), scrim = $('[data-cup-scrim]'), nameEl = $('[data-cup-name]');
  const openers = Array.from(stage.querySelectorAll('[data-cup-open]'));
  const prevB = $('[data-cup-prev]'), nextB = $('[data-cup-next]'), turnB = $('[data-cup-turn]'), closeB = $('[data-cup-close]');
  const wrap = stage.closest('.wrap');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  let ratio = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight(0xfff1dc, 2.2); key.position.set(-3, 4.5, 5); scene.add(key);
  const back = new THREE.DirectionalLight(0xbcd3e6, 1.4); back.position.set(4, 2.5, -4); scene.add(back);
  scene.add(new THREE.HemisphereLight(0xf5efe1, 0x6b6250, 0.5));
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  const [wrapTex, hiveF, hiveB] = await Promise.all([stage.dataset.art505, stage.dataset.artHiveFront, stage.dataset.artHiveBack].map(loadTex));
  const shadowT = softDot([[0, 'rgba(43,36,14,.5)'], [0.5, 'rgba(43,36,14,.16)'], [1, 'rgba(43,36,14,0)']]);
  const puffT = softDot([[0, 'rgba(255,255,255,.9)'], [0.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);

  const cups = [
    makeHotCup(wrapTex, { frontU: parseFloat(stage.dataset.front505), backU: parseFloat(stage.dataset.back505), lid: '#f3f0e8' }),
    makeIcedCup(hiveF, hiveB)
  ].map((model, i) => {
    const holder = new THREE.Group(); holder.add(model.turning); if (model.still) holder.add(model.still);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(model.radius, model.radius * 0.8, model.top - model.bottom, 24), new THREE.MeshBasicMaterial());
    hit.position.y = (model.top + model.bottom) / 2; hit.visible = false; hit.userData.i = i; holder.add(hit);
    scene.add(holder);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = -1; scene.add(shadow);
    const puffs = model.steam ? Array.from({ length: 7 }, (_, k) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, opacity: 0 }));
      s.userData = { off: k / 7, seed: k * 1.9 }; scene.add(s); return s;
    }) : [];
    return {
      i, model, holder, hit, shadow, puffs, ph: i * 1.9,
      pos: new THREE.Vector3(), to: new THREE.Vector3(), pv: new THREE.Vector3(), lift: 0,
      angle: 0, home: 0, vel: 0, pitch: 0, pitchV: 0, lean: 0, ax: 0, dragging: false
    };
  });

  /* ---- where everything stands ---- */
  let focus = -1, hover = -1, dist = 10, side = 6, viewW = 1, viewH = 1;
  const GAP = 2.75, LOW = -1.5, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const eyeY = () => 0.2 + dist * 0.12;
  function place() {
    cups.forEach(c => {
      const mid = (c.model.top + c.model.bottom) / 2;
      if (focus < 0) { c.to.set((c.i - (cups.length - 1) / 2) * GAP, LOW - c.model.bottom, 0); return; }
      // come toward the camera until the cup fills most of the stage, staying on its line of sight
      const tall = Math.max(3.2, c.model.top - c.model.bottom);
      const d = Math.max(tall / (0.76 * 2 * tan), c.model.radius * 2 / (0.74 * 2 * tan * camera.aspect));
      const z = dist - d, y = eyeY() + (0.2 - eyeY()) * (d / dist);
      const away = c.i - focus;
      c.to.set(away ? Math.sign(away) * (side * d / dist + 1.6) : 0, y - mid + 0.035 * 2 * tan * d, z);
    });
  }
  function fit() {
    viewW = canvas.clientWidth; viewH = canvas.clientHeight;         // the canvas runs a little taller than the stage
    renderer.setSize(viewW, viewH, false);
    camera.aspect = viewW / viewH;
    dist = Math.max(7.4 / (2 * tan), (GAP * (cups.length - 1) + 2.3) / (2 * tan * camera.aspect));
    side = dist * tan * camera.aspect;
    camera.position.set(0, eyeY(), dist); camera.lookAt(0, 0.2, 0);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    place();
    const v = new THREE.Vector3();
    openers.forEach((b, i) => {
      v.set((i - (cups.length - 1) / 2) * GAP, LOW - 0.42, 0).project(camera);
      b.style.left = ((v.x + 1) / 2 * viewW).toFixed(1) + 'px'; b.style.top = ((1 - v.y) / 2 * viewH + canvas.offsetTop).toFixed(1) + 'px';
    });
    kick();
  }

  /* ---- picking one, moving between them, putting it back ---- */
  const faces = c => [0, c.model.back];
  const nearestFace = (c, a) => faces(c).map(f => f + Math.round((a - f) / TURN) * TURN).reduce((m, f) => (Math.abs(f - a) < Math.abs(m - a) ? f : m));
  function show(i, from) {
    const was = focus;
    focus = i;
    const open = i >= 0;
    stage.classList.toggle('is-open', open); if (wrap) wrap.classList.toggle('cup-open', open);
    bar.inert = !open; openers.forEach(b => { b.inert = open; });
    if (was >= 0 && was !== i) cups[was].home = nearestFace(cups[was], 0 + Math.round(cups[was].angle / TURN) * TURN);
    if (open) {
      nameEl.textContent = openers[i].dataset.name;
      prevB.disabled = i === 0; nextB.disabled = i === cups.length - 1;
      if (was < 0) {
        stage.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
      if (from === 'key') (was < 0 ? turnB : document.activeElement.disabled ? turnB : document.activeElement).focus({ preventScroll: true });
    } else if (was >= 0 && bar.contains(document.activeElement) | from === 'key') openers[was].focus({ preventScroll: true });
    stage.classList.remove('was-turned');
    place();
    if (reduce) cups.forEach(c => { c.pos.copy(c.to); c.pv.set(0, 0, 0); });
    label(null); kick();
  }
  const byKey = e => (e.detail === 0 ? 'key' : 'pointer');
  openers.forEach((b, i) => b.addEventListener('click', e => show(i, byKey(e))));
  prevB.addEventListener('click', e => show(focus - 1, byKey(e)));
  nextB.addEventListener('click', e => show(focus + 1, byKey(e)));
  closeB.addEventListener('click', e => show(-1, byKey(e)));
  scrim.addEventListener('click', () => show(-1));
  turnB.addEventListener('click', () => {
    const c = cups[focus]; if (!c) return;
    const now = c.home === null ? nearestFace(c, c.angle) : c.home;
    const next = [0, 1, 2].flatMap(n => faces(c).map(f => f + (Math.floor(now / TURN) + n) * TURN)).filter(a => a > now + 0.5).sort((a, b) => a - b)[0];
    c.home = next; stage.classList.add('was-turned'); kick();
  });
  addEventListener('keydown', e => {
    if (focus < 0) return;
    if (e.key === 'Escape') show(-1, 'key');
    else if (e.key === 'ArrowLeft' && focus > 0) show(focus - 1);
    else if (e.key === 'ArrowRight' && focus < cups.length - 1) show(focus + 1);
    else return;
    e.preventDefault();
  });

  /* ---- pointer: click to pick, drag to turn ---- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const cupAt = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(cups.map(c => c.hit))[0];
    return h ? h.object.userData.i : -1;
  };
  function label(text) { if (text) stage.dataset.cursor = text; else delete stage.dataset.cursor; }
  let down = null;
  canvas.addEventListener('pointerdown', e => {
    if (down || e.button > 0) return;
    down = { id: e.pointerId, i: cupAt(e), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
    if (focus >= 0 && down.i === focus) {
      const c = cups[focus]; c.dragging = true; c.vel = 0; c.home = null;
      canvas.setPointerCapture(e.pointerId); stage.classList.add('is-dragging');
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) {
      hover = cupAt(e);
      stage.classList.toggle('is-over', hover >= 0);
      label(hover < 0 ? null : focus < 0 ? 'Take a closer look' : 'Drag to turn');
      return;
    }
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
    const c = cups[focus];
    if (!c || !c.dragging) return;
    const now = performance.now(), dt = Math.max(4, now - down.t) / 1000, da = (e.clientX - down.lx) * 0.0105;
    c.angle += da; c.vel += (da / dt - c.vel) * 0.5;
    // a little tip forward or back, with resistance that grows as you pull
    c.pitch = clamp(c.pitch + (e.clientY - down.ly) * 0.004 * (1 - Math.abs(c.pitch) / 0.42), -0.38, 0.38);
    down.lx = e.clientX; down.ly = e.clientY; down.t = now;
    if (down.moved) stage.classList.add('was-turned');
    kick();
  });
  const release = e => {
    if (!down || e.pointerId !== down.id) return;
    const d = down, c = cups[focus]; down = null;
    stage.classList.remove('is-dragging');
    if (c && c.dragging) {
      c.dragging = false;
      if (performance.now() - d.t > 90) c.vel = 0;             // held still before letting go: no throw
      c.vel = clamp(c.vel, -13, 13);
    }
    if (e.type === 'pointerup' && !d.moved) {
      if (focus < 0) { if (d.i >= 0) show(d.i); } else if (d.i !== focus) show(-1);
    }
    kick();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!down) { hover = -1; label(null); stage.classList.remove('is-over'); } });

  /* ---- the loop runs only while the stage is on screen ---- */
  const clock = new THREE.Clock();
  let t = 0, visible = false, looping = false, quiet = 0;
  function tick(dt) {
    cups.forEach(c => {
      const on = c.i === focus;
      if (!c.dragging) {
        if (c.home === null) {
          // coast on the momentum of the drag, then settle on whichever side is nearer
          c.vel *= Math.exp(-dt * 1.4);
          if (Math.abs(c.vel) < 1.2) c.home = nearestFace(c, c.angle + c.vel * 0.5);
        } else {
          const sway = reduce ? 0 : Math.sin(t * 0.55 + c.ph) * (on ? 0.12 : 0.26);
          c.vel += ((c.home + sway - c.angle) * 7 - c.vel * 4.6) * dt;
        }
        c.angle += c.vel * dt;
        c.pitchV += (-c.pitch * 44 - c.pitchV * 8) * dt; c.pitch += c.pitchV * dt;
      } else { c.vel *= Math.exp(-dt * 6); }
      // it leans away from where it is pulled, so the drink has something to answer to
      const leanTo = reduce ? 0 : clamp(c.vel * 0.016 + c.pv.x * 0.018, -0.17, 0.17);
      c.lean += (leanTo - c.lean) * (1 - Math.exp(-dt * 6));
      const vx = c.pv.x;
      c.pv.x += ((c.to.x - c.pos.x) * 30 - c.pv.x * 9.6) * dt;
      c.pv.y += ((c.to.y - c.pos.y) * 30 - c.pv.y * 9.6) * dt;
      c.pv.z += ((c.to.z - c.pos.z) * 30 - c.pv.z * 9.6) * dt;
      c.ax = reduce ? 0 : (c.pv.x - vx) / dt;
      c.pos.addScaledVector(c.pv, dt);
      c.lift += ((focus < 0 && hover === c.i ? 0.13 : 0) - c.lift) * (1 - Math.exp(-dt * 8));
      if (c.model.step) c.model.step(dt, { lean: c.lean + c.swing, pitch: c.pitch + 0.0, ax: c.ax, vel: c.vel, angle: c.angle });
    });
  }
  // on a slow graphics chip, give up a little sharpness rather than smoothness
  let slow = 0, seen = 0;
  function pace(raw) {
    if (raw > 0.1 || ratio <= 0.8) return;                       // a hidden tab or a hiccup says nothing about speed
    seen++; if (raw > 0.0215) slow++;
    if (seen < 50) return;
    if (slow > 30) { ratio = Math.max(0.8, ratio * 0.82); renderer.setPixelRatio(ratio); renderer.setSize(viewW, viewH, false); }
    seen = slow = 0;
  }
  function frame() {
    const raw = clock.getDelta(), dt = Math.min(0.05, raw); t += dt; pace(raw);
    const n = Math.max(1, Math.ceil(dt / 0.011));
    cups.forEach(c => { c.swing = reduce ? 0 : Math.sin(t * 0.7 + c.ph) * 0.03; });
    // Safari rounds the clock to whole milliseconds, so two frames can land on the same tick;
    // a zero-length step would divide by zero in tick() and leave the latte's state NaN for good
    if (dt > 0) for (let i = 0; i < n; i++) tick(dt / n);
    let busy = !reduce;
    cups.forEach(c => {
      const near = clamp(c.pos.z / Math.max(0.1, dist * 0.4), 0, 1);
      const bob = reduce ? 0 : Math.sin(t * 1.15 + c.ph) * 0.08 * (1 - near * 0.6);
      c.holder.position.set(c.pos.x, c.pos.y + bob + 0.12 + c.lift, c.pos.z);
      c.holder.rotation.set(c.pitch, 0, c.lean + c.swing);
      c.model.turning.rotation.y = c.angle;
      c.holder.visible = Math.abs(c.pos.x) - 1.3 < (dist - c.pos.z) * tan * camera.aspect;
      if (c.model.pose) c.model.pose(t, reduce);
      c.shadow.position.set(c.pos.x, LOW - 0.2, c.pos.z);
      c.shadow.scale.setScalar(1 - (bob + c.lift) * 1.1);
      c.shadow.material.opacity = (0.62 - (bob + c.lift) * 1.6) * (1 - near) * (focus < 0 ? 1 : 0.4);
      c.puffs.forEach(p => {
        const life = reduce ? 0 : (t / 3.4 + p.userData.off) % 1, sd = p.userData.seed, sc = 0.32 + life * 0.95;
        p.position.set(c.pos.x + Math.sin(life * 3.2 + sd) * 0.16 * life, c.holder.position.y + c.model.top + 0.12 + life * 1.1, c.pos.z + 0.12);
        p.scale.set(sc, sc * 1.25, 1);
        p.material.opacity = Math.sin(life * Math.PI) * 0.14 * near;   // steam only reads against the shadow
      });
      if (c.dragging || Math.abs(c.vel) + Math.abs(c.pitch) + c.pv.length() > 0.004 || c.pos.distanceTo(c.to) > 0.004 || Math.abs(c.lift) > 0.002 || (c.model.busy && c.model.busy())) busy = true;
    });
    renderer.render(scene, camera);
    quiet = busy ? 0 : quiet + 1;
    if (!visible || quiet > 30) { renderer.setAnimationLoop(null); looping = false; }
  }
  function kick() {
    quiet = 0;
    if (looping || !visible) return;
    looping = true; clock.getDelta(); renderer.setAnimationLoop(frame);
  }

  bar.inert = true;
  visible = true; fit();
  cups.forEach(c => c.pos.copy(c.to));
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(es => {
    const e = es[es.length - 1];
    visible = e.isIntersecting;
    if (visible) kick(); else if (focus >= 0) show(-1);          // scrolled away: put the cup back, lift the shadow
  }, { rootMargin: '40px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { renderer.setAnimationLoop(null); looping = false; } else kick(); });
  stage.classList.add('is-ready');
}
