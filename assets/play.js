/* The playful layer. Every piece checks Reduce Motion and fine pointers and
   stops drawing when it is off screen. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* run fn only while el is on screen */
  function whileVisible(el, onChange, margin = '100px') {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(es => es.forEach(e => onChange(e.isIntersecting)), { rootMargin: margin }).observe(el);
  }

  /* ---------------- hero ---------------- */
  const hero = $('[data-hero]');
  if (hero) {
    const name = $('[data-split]', hero);
    if (name) {
      name.setAttribute('aria-label', name.textContent.trim());
      let i = 0;
      name.innerHTML = name.textContent.trim().split(/\s+/).map(w =>
        '<span class="word" aria-hidden="true">' + Array.from(w).map(c => '<span class="ch" style="--i:' + (i++) + '">' + c + '</span>').join('') + '</span>'
      ).join(' ');
    }
  }

  /* ---------------- nav: progress + where you are ---------------- */
  const prog = $('.nav-progress');
  const navLinks = $$('.nav-links a[data-nav]');
  let here = null;
  // the websites section holds several projects, so it answers with the one whose tab is open
  const markNav = () => { if (here) navLinks.forEach(a => a.classList.toggle('is-active', a.dataset.nav.split(' ').includes(here.dataset.open || here.id))); };
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if ('IntersectionObserver' in window && navLinks.length) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      here = e.target; markNav();
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('section.case').forEach(s => io.observe(s));
  }

  /* ---------------- reveals ---------------- */
  const revealEls = [];
  $$('.case-head, .sub-head').forEach(h => Array.from(h.children).forEach((c, i) => { c.style.setProperty('--rd', (i * 0.07) + 's'); revealEls.push(c); }));
  $$('.flip-hint, .gallery-shell, .win, .reels, .reels-accounts, .cup-stage, .loyal, .tv-wall, footer > *').forEach(el => revealEls.push(el));
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(el => { el.setAttribute('data-reveal', ''); io.observe(el); });
  }

  /* ---------------- Zaan page tilt ---------------- */
  if (fine && !reduce) {
    $$('#zaan .g-card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--ty', ((px - 0.5) * 12).toFixed(2) + 'deg');
        card.style.setProperty('--tx', ((0.5 - py) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg');
      });
    });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (fine && !reduce) {
    $$('[data-magnet]').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        b.style.translate = (dx * 10).toFixed(1) + 'px ' + (dy * 8).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }

  /* ---------------- cursor label ---------------- */
  if (fine && !reduce) {
    const pill = document.createElement('div');
    pill.className = 'cursor-pill'; pill.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pill);
    let x = 0, y = 0, cx = 0, cy = 0, active = null, raf = 0;
    const move = () => {
      cx = lerp(cx, x, 0.22); cy = lerp(cy, y, 0.22);
      pill.style.translate = (cx + 16).toFixed(1) + 'px ' + (cy + 18).toFixed(1) + 'px';
      raf = (active || Math.abs(cx - x) > 0.5) ? requestAnimationFrame(move) : 0;
    };
    addEventListener('pointermove', e => {
      x = e.clientX; y = e.clientY;
      const t = e.target.closest && e.target.closest('[data-cursor]');
      if (t && t === active && pill.textContent !== t.dataset.cursor) pill.textContent = t.dataset.cursor;
      if (t !== active) {
        active = t;
        if (t) { pill.textContent = t.dataset.cursor; pill.classList.toggle('on-dark', t.matches('.cup-stage.is-open')); cx = x; cy = y; }
        pill.classList.toggle('is-on', !!t);
      }
      if (!raf) raf = requestAnimationFrame(move);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { active = null; pill.classList.remove('is-on'); });
    // the page can scroll out from under a still pointer: hide the label until it moves again
    addEventListener('scroll', () => { if (active) { active = null; pill.classList.remove('is-on'); } }, { passive: true });
  }

  /* ---------------- confetti ---------------- */
  function confetti(originEl) {
    if (reduce) return;
    const c = document.createElement('canvas');
    c.className = 'confetti';
    document.body.appendChild(c);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    const r = originEl.getBoundingClientRect();
    const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const colors = ['#1E2C3B', '#7C8A56', '#C9A23F', '#F1D9DC', '#D6E3E9', '#5B6740', '#EDD48A'];
    const parts = [];
    const burst = (n, spread, power) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
        const v = power * (0.45 + Math.random() * 0.75);
        parts.push({
          x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          w: 5 + Math.random() * 6, h: 8 + Math.random() * 10,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
          wob: Math.random() * 6, color: colors[i % colors.length],
          shape: Math.random() < 0.28 ? 'dot' : 'strip', life: 0
        });
      }
    };
    burst(130, 2.4, 17);
    setTimeout(() => burst(70, 3.4, 12), 180);
    let last = performance.now();
    const frame = now => {
      const dt = Math.min(2, (now - last) / 16.67); last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = 0;
      parts.forEach(p => {
        p.life += dt;
        p.vx *= Math.pow(0.985, dt); p.vy = p.vy * Math.pow(0.985, dt) + 0.32 * dt;
        p.x += (p.vx + Math.sin(p.wob + p.life * 0.12) * 0.8) * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const fadeT = clamp(1 - (p.life - 110) / 50, 0, 1);
        if (p.y < innerHeight + 30 && fadeT > 0) alive++; else return;
        ctx.save(); ctx.globalAlpha = fadeT; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.scale(1, Math.cos(p.life * 0.18 + p.wob)); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      });
      if (alive || parts.length < 150) requestAnimationFrame(frame); else c.remove();
    };
    requestAnimationFrame(frame);
  }

  /* ---------------- loyalty card ---------------- */
  const loyal = $('[data-loyal]');
  if (loyal) {
    const card = $('[data-card]', loyal), press = $('.lcard-press', loyal);
    const spots = $$('[data-spot]', loyal), beans = $$('[data-bean]', loyal);
    const countEl = $('[data-count]', loyal), msg = $('[data-msg]', loyal);
    const flipBtn = $('[data-flip]', loyal), resetBtn = $('[data-reset]', loyal);
    const art = $('.bean-art', beans[0]);
    const lines = ['', 'One bean on already. Six to go.', 'Two on, five to go.', 'Three. Getting there.', 'Four, past halfway.', 'Five. Two to go.', 'Six. One more.', 'All seven. That’s a full card.'];
    const taken = spots.map(() => false);       // a spot is taken as soon as a bean is on its way
    let on = 0, lastTurn = 0, busy = false, reveal = 0;

    const flipTo = front => {
      clearTimeout(reveal); reveal = -1;
      card.classList.toggle('is-flipped', front);
      flipBtn.textContent = front ? 'Show the beans' : 'Turn it over';
    };
    const tell = bump => {
      countEl.textContent = on; msg.textContent = lines[on];
      resetBtn.hidden = on < 2;
      if (bump) { countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump'); }
    };
    // nobody lines a sticker up perfectly: any angle, but never close to the one before
    const anyTurn = () => {
      let r; do { r = Math.random() * 360 - 180; } while (Math.abs(((r - lastTurn + 540) % 360) - 180) < 40);
      return (lastTurn = r);
    };
    const nudge = () => Math.random() * 14 - 7;

    function stick(i, { r, dx, dy, fresh }) {
      const s = document.createElement('span');
      s.className = 'stuck' + (fresh ? ' is-new' : '');
      s.style.setProperty('--r', r.toFixed(1) + 'deg');
      s.style.setProperty('--dx', dx.toFixed(1) + '%'); s.style.setProperty('--dy', dy.toFixed(1) + '%');
      s.appendChild(art.cloneNode(true));
      spots[i].appendChild(s);
      taken[i] = true; on++;
      tell(fresh);
      if (!fresh) return;
      if (navigator.vibrate) navigator.vibrate(on === spots.length ? [12, 40, 18] : 10);
      if (!reduce && press.animate) {
        // the card gives a little under the thumb, on the side that was pressed
        const x = spots[i].offsetLeft / card.offsetWidth - 0.5, y = spots[i].offsetTop / card.offsetHeight - 0.5;
        press.animate([{ transform: 'none' }, { transform: 'translateZ(-22px) rotateY(' + (x * 12).toFixed(1) + 'deg) rotateX(' + (-y * 10).toFixed(1) + 'deg)' }, { transform: 'none' }],
          { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
      if (on === spots.length) setTimeout(() => confetti(card), 260);
    }

    /* a bean in the air: lifted off the pile, carried over, and set down where the card is by then */
    const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    function flyer(w, at, r, s) {
      const el = document.createElement('div');
      el.className = 'bean-fly'; el.style.width = el.style.height = w + 'px';
      el.appendChild(art.cloneNode(true)); document.body.appendChild(el);
      const f = { el, w, x: at.x, y: at.y, r, s };
      f.draw = () => { el.style.transform = 'translate(' + (f.x - w / 2).toFixed(1) + 'px,' + (f.y - w / 2).toFixed(1) + 'px) rotate(' + f.r.toFixed(1) + 'deg) scale(' + f.s.toFixed(3) + ')'; };
      f.draw(); return f;
    }
    function lift(bean) {
      bean.classList.add('is-gone'); bean.classList.remove('is-back');
      const pill = $('.cursor-pill'); if (pill) pill.classList.remove('is-on');   // the label would cover the spot being aimed for
      return flyer(bean.offsetWidth, mid(bean), parseFloat(bean.style.getPropertyValue('--r')), 1);
    }
    /* on a phone the pile is put away and each tap on the card brings a sticker down
       onto the next spot, so the bean never lands somewhere off screen */
    const tapMode = matchMedia('(max-width:860px)');
    function dropOn(bean, i) {
      bean.classList.add('is-gone'); bean.classList.remove('is-back');
      const size = spots[i].offsetWidth, c = mid(spots[i]);
      return flyer(size, { x: c.x + size * 0.6, y: c.y - size * 2.4 }, anyTurn() - 70, 1.5);
    }
    function carry(f, goal, r, s, arc, done) {
      const x0 = f.x, y0 = f.y, r0 = f.r, s0 = f.s, g = goal();
      const ms = clamp(Math.hypot(g.x - x0, g.y - y0) * 1.1, 260, 640), t0 = performance.now();
      const turn = ((r - r0 + 540) % 360 + 360) % 360 - 180;
      const step = now => {
        const p = clamp((now - t0) / ms, 0, 1), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, to = goal();
        f.x = lerp(x0, to.x, e); f.y = lerp(y0, to.y, e) - Math.sin(e * Math.PI) * arc;
        f.r = r0 + turn * e; f.s = lerp(s0, s, e) + Math.sin(e * Math.PI) * 0.22;
        f.draw();
        if (p < 1) requestAnimationFrame(step); else { f.el.remove(); done(); }
      };
      requestAnimationFrame(step);
    }
    function send(f, i, drop) {
      const r = drop ? f.r : anyTurn(), dx = drop ? drop.dx : nudge(), dy = drop ? drop.dy : nudge();
      const size = spots[i].offsetWidth;
      const goal = () => { const c = mid(spots[i]); return { x: c.x + dx / 100 * size, y: c.y + dy / 100 * size }; };
      carry(f, goal, r, size / f.w * 1.16, drop ? 0 : 46, () => stick(i, { r, dx, dy, fresh: true }));
    }
    function place(bean, i) {
      if (busy || !bean || i < 0 || taken[i]) return;
      taken[i] = true;
      const keyboard = document.activeElement === bean;
      const go = () => {
        if (reduce) { bean.classList.add('is-gone'); stick(i, { r: anyTurn(), dx: nudge(), dy: nudge(), fresh: true }); }
        else send(tapMode.matches ? dropOn(bean, i) : lift(bean), i);
        if (keyboard) (beans.find(b => !b.classList.contains('is-gone')) || resetBtn).focus({ preventScroll: true });
      };
      if (card.classList.contains('is-flipped')) { flipTo(false); bean.style.pointerEvents = 'none'; setTimeout(() => { bean.style.pointerEvents = ''; go(); }, reduce ? 0 : 620); } else go();
    }
    const nextBean = () => beans.find(b => !b.classList.contains('is-gone') && !b.style.pointerEvents);
    const nextSpot = () => taken.indexOf(false);

    /* click a bean and it finds the next blank spot; drag it and it goes where you put it */
    beans.forEach(bean => {
      let d = null, skip = false;
      bean.addEventListener('pointerdown', e => {
        if (busy || e.button > 0 || d) return;
        skip = false; d = { id: e.pointerId, x: e.clientX, y: e.clientY, f: null, i: -1 };
        bean.setPointerCapture(e.pointerId);
      });
      const aim = f => {
        if (card.classList.contains('is-flipped')) return -1;
        let best = -1, near = spots[0].getBoundingClientRect().width * 0.95;
        spots.forEach((s, i) => { if (taken[i]) return; const c = mid(s), l = Math.hypot(c.x - f.x, c.y - f.y); if (l < near) { near = l; best = i; } });
        return best;
      };
      bean.addEventListener('pointermove', e => {
        if (!d || e.pointerId !== d.id) return;
        if (!d.f) {
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
          d.f = lift(bean); d.f.s = 1.1; d.ox = d.f.x - d.x; d.oy = d.f.y - d.y; d.lx = e.clientX; skip = true;
          if (card.classList.contains('is-flipped')) flipTo(false);
        }
        d.f.x = e.clientX + d.ox; d.f.y = e.clientY + d.oy;
        d.f.r += clamp((e.clientX - d.lx) * 0.35, -7, 7); d.lx = e.clientX;      // it swings a little as it is carried
        d.f.draw();
        d.i = aim(d.f);
        spots.forEach((s, i) => s.classList.toggle('is-target', i === d.i));
      });
      const drop = e => {
        if (!d || e.pointerId !== d.id) return;
        const { f, i } = d; d = null;
        spots.forEach(s => s.classList.remove('is-target'));
        if (!f) return;
        if (i >= 0 && e.type === 'pointerup') {
          const c = mid(spots[i]), size = spots[i].offsetWidth;
          taken[i] = true;
          send(f, i, { dx: clamp((f.x - c.x) / size * 100, -13, 13), dy: clamp((f.y - c.y) / size * 100, -13, 13) });
        } else {
          carry(f, () => mid(bean), parseFloat(bean.style.getPropertyValue('--r')), 1, 0, () => bean.classList.remove('is-gone'));
        }
      };
      bean.addEventListener('pointerup', drop);
      bean.addEventListener('pointercancel', drop);
      bean.addEventListener('click', () => { if (skip) { skip = false; return; } place(bean, nextSpot()); });
    });

    card.addEventListener('click', e => {
      if (tapMode.matches) {
        const i = nextSpot();
        if (i >= 0) place(nextBean(), i); else flipTo(!card.classList.contains('is-flipped'));
        return;
      }
      const s = e.target.closest('[data-spot]');
      if (s && !card.classList.contains('is-flipped')) place(nextBean(), taken[spots.indexOf(s)] ? -1 : spots.indexOf(s));
      else flipTo(!card.classList.contains('is-flipped'));
    });
    flipBtn.addEventListener('click', () => flipTo(!card.classList.contains('is-flipped')));

    // the card comes with its first bean already on, sitting just as it does in the design
    const fresh = () => { on = 0; taken.fill(false); lastTurn = 0; stick(0, { r: 0, dx: 0, dy: 0 }); };
    resetBtn.addEventListener('click', () => {
      if (busy || taken.filter(Boolean).length !== on) return;                   // wait for any bean still in the air
      busy = true; flipTo(false);
      const old = $$('.stuck', loyal).slice(1).reverse();
      old.forEach((s, i) => setTimeout(() => { s.classList.remove('is-new'); s.classList.add('is-peel'); }, reduce ? 0 : i * 55));
      setTimeout(() => {
        spots.forEach(s => s.replaceChildren());
        beans.forEach((b, i) => { b.classList.remove('is-gone'); if (!reduce) { b.style.animationDelay = i * 45 + 'ms'; b.classList.add('is-back'); } });
        busy = false; fresh();
        beans[0].focus({ preventScroll: true });
      }, reduce ? 0 : old.length * 55 + 380);
    });

    if (fine && !reduce) {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * 10).toFixed(2) + 'deg');
        card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
      });
    }

    fresh();
    // show the front first, then turn it over once it is in view
    flipBtn.textContent = 'Show the beans';
    if (reduce || !('IntersectionObserver' in window)) flipTo(false);
    else {
      const io = new IntersectionObserver(es => {
        if (!es.some(e => e.isIntersecting)) return;
        io.disconnect(); if (reveal === 0) reveal = setTimeout(() => flipTo(false), 1300);
      }, { threshold: 0.6 });
      io.observe(card);
    }
  }

  /* ---------------- wall menus: the moving one runs only while it is on screen ---------------- */
  if (!reduce) $$('[data-tv-video]').forEach(v => {
    v.addEventListener('playing', () => v.classList.add('is-playing'));
    whileVisible(v, on => { if (on) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); }, '200px');
  });

  /* ---------------- websites: tabs in one window ---------------- */
  const win = $('[data-win]');
  if (win) {
    const section = win.closest('section'), strip = $('.win-tabs', win);
    const tabs = $$('[data-tab]', win), pages = tabs.map(t => $('#' + t.dataset.tab));
    let open = -1;
    const pick = (i, { focus } = {}) => {
      if (focus) tabs[i].focus({ preventScroll: true });
      if (i === open) return;
      const first = open < 0, from = i > open ? 1 : -1;
      open = i;
      tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; });
      pages.forEach((p, n) => { p.hidden = n !== i; p.classList.remove('is-turning'); });
      if (!first) $$('img[loading]', pages[i]).forEach(m => { m.loading = 'eager'; });
      strip.style.setProperty('--at', i);
      win.classList.add('is-set');
      section.dataset.open = tabs[i].dataset.tab; markNav();
      if (!first && !reduce) { pages[i].style.setProperty('--from', from); void pages[i].offsetWidth; pages[i].classList.add('is-turning'); }
    };
    tabs.forEach((t, i) => t.addEventListener('click', () => pick(i)));
    strip.addEventListener('keydown', e => {
      const to = { ArrowLeft: open - 1, ArrowRight: open + 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); pick((to + tabs.length) % tabs.length, { focus: true });
    });
    // links to a tab by name (#dignity, #solidarity, #portfolio), here or from outside, open it first
    const named = hash => tabs.findIndex(t => '#' + t.dataset.tab === hash);
    $$('a[href^="#"]').forEach(a => { const i = named(a.getAttribute('href')); if (i >= 0) a.addEventListener('click', () => pick(i)); });
    addEventListener('hashchange', () => { const i = named(location.hash); if (i >= 0) { pick(i); pages[i].scrollIntoView(); } });
    const asked = named(location.hash);
    pick(Math.max(0, asked));
    if (asked >= 0) { $$('img[loading]', pages[asked]).forEach(m => { m.loading = 'eager'; }); pages[asked].scrollIntoView({ behavior: 'instant' }); }
    // fetch the hidden tab's pictures as the window nears, so it opens complete
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); $$('img[loading]', win).forEach(m => { m.loading = 'eager'; }); } }, { rootMargin: '500px 0px' });
      io.observe(win);
    }
  }

  /* ---------------- cups: load three.js only when the studio is near ---------------- */
  const stage = $('[data-cups]');
  if (stage) {
    let started = false;
    const start = () => {
      if (started) return; started = true;
      import(new URL('assets/cups.js', document.baseURI).href)
        .then(m => m.mountCups(stage, { reduce }))
        .catch(err => {
          console.warn('3D cups unavailable', err);
          const st = $('[data-cup-status]', stage);
          // only blame WebGL when it is really missing; anything else is a load failure
          const gl = document.createElement('canvas');
          const hasGL = !!(window.WebGLRenderingContext && (gl.getContext('webgl2') || gl.getContext('webgl')));
          if (st) st.textContent = hasGL ? 'The 3D cups didn’t load. Try refreshing the page.' : 'The 3D cups need WebGL to turn.';
        });
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '600px 0px' });
      io.observe(stage);
    } else start();
  }
})();
