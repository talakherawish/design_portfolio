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
    $$('img[data-from]', hero).forEach(img => {
      const src = $(img.dataset.from);
      if (src) img.src = src.getAttribute('src');
      else img.closest('.hf').remove();
    });

    const pieces = $$('.hf', hero).map(el => ({ el, d: parseFloat(el.dataset.depth) || 0.6, x: 0, y: 0 }));
    let mx = 0, my = 0, on = false, raf = 0;
    if (!reduce && pieces.length) {
      if (fine) {
        addEventListener('pointermove', e => {
          mx = (e.clientX / innerWidth) * 2 - 1;
          my = (e.clientY / innerHeight) * 2 - 1;
        }, { passive: true });
      }
      const tick = () => {
        const sy = scrollY;
        pieces.forEach(p => {
          const tx = -mx * p.d * 26, ty = -my * p.d * 18 - sy * p.d * 0.28;
          p.x = lerp(p.x, tx, 0.08); p.y = lerp(p.y, ty, 0.08);
          p.el.style.transform = 'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0)';
        });
        raf = on ? requestAnimationFrame(tick) : 0;
      };
      whileVisible(hero, v => { on = v; if (v && !raf) raf = requestAnimationFrame(tick); }, '0px');
    }
  }

  /* ---------------- marquee follows the scroll ---------------- */
  const mq = $('.mq-track');
  if (mq && !reduce && mq.getAnimations) {
    const anim = mq.getAnimations()[0];
    let lastY = scrollY, rate = 1, target = 1, running = false;
    const step = () => {
      target = lerp(target, 1, 0.04);
      rate = lerp(rate, target, 0.12);
      if (anim) anim.playbackRate = rate;
      if (Math.abs(rate - 1) > 0.01) requestAnimationFrame(step); else { running = false; if (anim) anim.playbackRate = 1; }
    };
    addEventListener('scroll', () => {
      const dy = scrollY - lastY; lastY = scrollY;
      target = clamp(1 + dy * 0.18, -5, 6);   // scrolling up runs it backwards
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: true });
  }

  /* ---------------- nav: progress + where you are ---------------- */
  const prog = $('.nav-progress');
  const navLinks = $$('.nav-links a[data-nav]');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if ('IntersectionObserver' in window && navLinks.length) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('is-active', a.dataset.nav.split(' ').includes(e.target.id)));
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('section.case').forEach(s => io.observe(s));
  }

  /* ---------------- reveals ---------------- */
  const revealEls = [];
  $$('.case-head').forEach(h => Array.from(h.children).forEach((c, i) => { c.style.setProperty('--rd', (i * 0.07) + 's'); revealEls.push(c); }));
  $$('.flip-hint, .gallery-shell, .doc-figure, .cta-row, .reels, .reels-accounts, .cup-stage, .loyal, .tv-wall, .braid, .sol-grid, footer > *').forEach(el => revealEls.push(el));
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
      if (t !== active) {
        active = t;
        if (t) { pill.textContent = t.dataset.cursor; pill.classList.toggle('on-dark', t.matches('.cup-stage')); cx = x; cy = y; }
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
    const card = $('[data-card]', loyal);
    const press = $('.lcard-press', loyal);
    const slots = $$('[data-slot]', loyal);
    const tpl = $('template[data-sticker]', loyal);
    const countEl = $('[data-count]', loyal);
    const msg = $('[data-msg]', loyal);
    const stampBtn = $('[data-stamp]', loyal);
    const flipBtn = $('[data-flip]', loyal);
    const resetBtn = $('[data-reset]', loyal);
    const NEED = 9;
    let stamps = 0, claimed = false, busy = false;

    const lines = [
      'Tap the card to add your first stamp.',
      'One down. A good start.', 'Two. You know the way here.', 'Three stamps in.',
      'Four. Nearly halfway.', 'Five, past halfway.', 'Six. The regulars nod at you now.',
      'Seven. Two to go.', 'Eight. One more.', 'Nine! The tenth is yours: tap it.'
    ];
    const setCount = n => {
      countEl.textContent = n;
      countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump');
    };
    const thunk = () => {
      if (reduce || !press.animate) return;
      press.animate([{ transform: 'translateZ(0) scale(1)' }, { transform: 'translateZ(-30px) scale(.975)' }, { transform: 'translateZ(0) scale(1)' }],
        { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
    };
    const update = () => {
      card.setAttribute('aria-label', claimed
        ? 'Loyalty card, complete. Free drink claimed.'
        : 'Loyalty card, ' + stamps + ' of ' + NEED + ' stamps. Press to ' + (stamps === NEED ? 'claim the free one.' : 'add a stamp.'));
      stampBtn.textContent = claimed ? 'Start a new card' : stamps === NEED ? 'Claim the free one' : 'Add a stamp';
      resetBtn.hidden = stamps === 0 || claimed;
      slots[NEED].classList.toggle('is-ready', stamps === NEED && !claimed);
    };

    const flipTo = back => {
      card.classList.toggle('is-flipped', back);
      flipBtn.textContent = back ? 'Show the stamps' : 'Turn it over';
    };

    const addStamp = () => {
      if (busy || claimed) return;
      if (card.classList.contains('is-flipped')) { flipTo(false); return; }
      const slot = slots[stamps];
      const s = tpl.content.firstElementChild.cloneNode(true);
      s.style.setProperty('--sr', (Math.random() * 40 - 20).toFixed(1) + 'deg');
      if (stamps === NEED) {
        s.classList.add('sticker-free');
        s.innerHTML = '<b>free</b>';
        claimed = true;
        msg.textContent = 'That one’s on the house. Enjoy it.';
        if (!reduce && card.animate) {
          card.animate([{ translate: '0 0' }, { translate: '0 -26px' }, { translate: '0 0' }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
        }
        setTimeout(() => confetti(slot), 120);
      } else {
        stamps++;
        setCount(stamps);
        msg.textContent = lines[stamps];
      }
      s.classList.add('is-new');
      slot.appendChild(s);
      if (navigator.vibrate) navigator.vibrate(claimed ? [12, 40, 18] : 10);
      thunk();
      update();
    };

    const resetCard = () => {
      busy = true;
      flipTo(false);
      const on = $$('.sticker', loyal).reverse();
      on.forEach((s, i) => setTimeout(() => { s.classList.remove('is-new'); s.classList.add('is-peel'); }, reduce ? 0 : i * 45));
      setTimeout(() => {
        on.forEach(s => s.remove());
        stamps = 0; claimed = false; busy = false;
        setCount(0); msg.textContent = 'A fresh card. ' + lines[0].replace('your first', 'a');
        update();
        stampBtn.focus({ preventScroll: true });
      }, reduce ? 0 : on.length * 45 + 340);
    };

    card.addEventListener('click', addStamp);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addStamp(); } });
    stampBtn.addEventListener('click', () => (claimed ? resetCard() : addStamp()));
    flipBtn.addEventListener('click', () => flipTo(!card.classList.contains('is-flipped')));
    resetBtn.addEventListener('click', resetCard);

    if (fine && !reduce) {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        card.style.setProperty('--ry', ((px - 0.5) * 18).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * 14).toFixed(2) + 'deg');
        $$('.lcard-face', card).forEach(f => {
          f.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
          f.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
        });
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
      });
    }
    update();
  }

  /* ---------------- wall menus ---------------- */
  const tvs = $$('[data-tv]');
  if (tvs.length) {
    const setGlow = tv => {
      const on = $('.tv-slide.is-on img', tv);
      if (on) $('.tv-glow', tv).style.background = 'url("' + on.currentSrc + '") center / cover';
    };
    tvs.forEach(setGlow);
    let timer = 0;
    const advance = () => tvs.forEach((tv, i) => {
      const slides = $$('.tv-slide', tv);
      if (slides.length < 2) return;
      setTimeout(() => {
        const cur = slides.findIndex(s => s.classList.contains('is-on'));
        slides[cur].classList.remove('is-on');
        slides[(cur + 1) % slides.length].classList.add('is-on');
        setGlow(tv);
      }, i * 380);   // the screens change one after another, like a real wall
    });
    if (!reduce) whileVisible($('[data-tvwall]'), v => {
      clearInterval(timer);
      if (v) timer = setInterval(advance, 5200);
    }, '0px');
  }

  /* ---------------- the braid ---------------- */
  const braid = $('[data-braid]');
  if (braid) {
    const ctx = braid.getContext('2d');
    const palette = ['#6B1D2E', '#C2A04A', '#1F8A3B', '#8A9A86', '#5F7E95', '#1E2C3B'];
    const strands = Array.from({ length: 12 }, (_, i) => ({ color: palette[i % 6], phase: (i / 12) * Math.PI * 2, lane: i - 5.5 }));
    let W = 0, H = 0, knot = 0.42, knotT = 0.42, t = 0, on = false, raf = 0;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = braid.clientWidth; H = braid.clientHeight;
      braid.width = W * dpr; braid.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ease = x => x * x * (3 - 2 * x);
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const mid = H / 2, kx = W * knot, R = H * 0.2, spread = H * 0.07, k = (Math.PI * 2) / Math.max(70, H * 0.55);
      const step = 5;
      const segs = [];
      strands.forEach(s => {
        let px = null, py = null, pz = 0;
        for (let x = -step; x <= W + step; x += step) {
          let y, z;
          if (x < kx) {
            const f = ease(clamp((kx - x) / Math.max(1, kx), 0, 1));
            y = mid + s.lane * spread * f * 1.6 + Math.sin(x * 0.012 + t * 0.6 + s.phase) * 6 * f;
            z = Math.cos(s.phase);
          } else {
            const g = ease(clamp((x - kx) / (H * 0.9), 0, 1));
            const a = (x - kx) * k - t * 1.4 + s.phase;
            y = mid + Math.sin(a) * R * g + s.lane * 0.6 * (1 - g);
            z = Math.cos(a);
          }
          if (px !== null) segs.push({ x1: px, y1: py, x2: x, y2: y, z: (z + pz) / 2, c: s.color });
          px = x; py = y; pz = z;
        }
      });
      segs.sort((a, b) => a.z - b.z);
      ctx.lineCap = 'round';
      segs.forEach(sg => {
        ctx.globalAlpha = 0.55 + (sg.z + 1) * 0.225;
        ctx.strokeStyle = sg.c;
        ctx.lineWidth = 2.2 + (sg.z + 1) * 0.9;
        ctx.beginPath(); ctx.moveTo(sg.x1, sg.y1); ctx.lineTo(sg.x2, sg.y2); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };
    const loop = () => {
      t += 0.016; knot = lerp(knot, knotT, 0.06);
      draw();
      raf = on ? requestAnimationFrame(loop) : 0;
    };
    size(); draw();
    new ResizeObserver(() => { size(); draw(); }).observe(braid);
    if (!reduce) {
      braid.addEventListener('pointermove', e => {
        const r = braid.getBoundingClientRect();
        knotT = clamp((e.clientX - r.left) / r.width, 0.12, 0.85);
      });
      braid.addEventListener('pointerleave', () => { knotT = 0.42; });
      whileVisible(braid, v => { on = v; if (v && !raf) raf = requestAnimationFrame(loop); }, '0px');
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
          if (st) st.textContent = 'The 3D cups need WebGL to turn.';
        });
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '600px 0px' });
      io.observe(stage);
    } else start();
  }
})();
