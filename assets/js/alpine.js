/*
	HÖRNLI — site script for Mario Sanz Sancho's portfolio.
	One shared rAF loop (sleeps when idle) drives every scroll-linked effect; everything else is event-driven.
	Content never depends on this file: without JS the page is complete, just static.
*/

const root = document.documentElement;
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

const store = {
	get(key, area = localStorage) { try { return area.getItem(key); } catch { return null; } },
	set(key, value, area = localStorage) { try { area.setItem(key, value); } catch { /* private mode */ } },
};

/* ---------------------------------------------------------------- UI strings (English by default; /es/ pages have lang="es") */
const LANG = (root.lang || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
const T = {
	en: {
		copied: 'Copied', pause: 'Pause animations', resume: 'Resume animations',
		tiers: { alta: 'HIGH', media: 'MEDIUM', baja: 'LOW' },
		dev: 'Dev mode', devStats: 'STATS · DEV MODE', devClose: 'Close dev mode', particles: 'Particles', quality: 'Quality',
		wire: 'Matterhorn wireframe', prev: 'Previous', next: 'Next', close: 'Close', video: 'Video',
	},
	es: {
		copied: 'Copiado', pause: 'Pausar animaciones', resume: 'Reanudar animaciones',
		tiers: { alta: 'ALTA', media: 'MEDIA', baja: 'BAJA' },
		dev: 'Modo dev', devStats: 'STATS · MODO DEV', devClose: 'Cerrar modo dev', particles: 'Partículas', quality: 'Calidad',
		wire: 'Wireframe del Cervino', prev: 'Anterior', next: 'Siguiente', close: 'Cerrar', video: 'Vídeo',
	},
}[LANG];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------- state */
const state = {
	paused: store.get('hornli:paused') === '1',
	tier: 'alta',
	scrollY: window.scrollY,
	vh: window.innerHeight,
	vw: window.innerWidth,
	dirty: true,
	pointer: { x: .5, y: .5, sx: .5, sy: .5 },
	fps: 60,
	frameMs: 16.7,
	particles: 0,
};

const motionOK = () => !reducedMotion.matches && !state.paused;

/* ---------------------------------------------------------------- DOM refs */
const header = $('.site-header');
const progressBar = $('.read-progress');
const hero = $('.hero');
const sections = $$('[data-nav]');
const spyLinks = $$('[data-spy]');
const depthEls = hero ? $$('[data-depth]', hero) : [];
const summit = $('.summit');

/* ---------------------------------------------------------------- layout cache (never read layout inside the loop) */
let layout = { sections: [], heroH: 0, docH: 0, summit: null };

function measure() {
	state.vh = window.innerHeight;
	state.vw = window.innerWidth;
	const y = window.scrollY;
	layout.sections = sections.map((el) => {
		const r = el.getBoundingClientRect();
		return { el, id: el.id, nav: el.dataset.nav, top: r.top + y, bottom: r.bottom + y };
	});
	layout.heroH = hero ? hero.offsetHeight : 0;
	layout.docH = document.documentElement.scrollHeight;
	if (summit) {
		const r = summit.getBoundingClientRect();
		layout.summit = { top: r.top + y, height: r.height };
		const foot = $('.site-footer', summit);
		if (foot) summit.style.setProperty('--foot-h', `${foot.offsetHeight}px`);
	}
	placeSummit();
	state.dirty = true;
	wake();
}

/* ---------------------------------------------------------------- the name behind the peak
   The masthead scales with the viewport height, the mountain with the hero size: instead of hoping they line up,
   measure the end of "SANCHO" and place the Matterhorn so its left flank only nicks the lower corner of the last
   letter (≈ the bottom 20% of the cap height), at every desktop size. */
const MH_LEFT = [[1078, 184], [1070, 205], [1061, 232], [1051, 262], [1040, 296], [1030, 330], [1017, 368], [1004, 390], [990, 402],
	[978, 420], [962, 448], [940, 480], [912, 516], [878, 556], [838, 598], [792, 640], [740, 682], [682, 722], [618, 762],
	[550, 800], [480, 840], [420, 880]]; // left skyline of the silhouette, viewBox units (see the inline SVG)
function placeSummit() {
	const svg = $('.mh');
	const line = $('.masthead .line:last-child > span');
	if (!svg || !line || !hero) return;
	svg.style.left = '';
	svg.style.transform = '';
	hero.classList.remove('name-front');
	if (state.vw <= 760) return; // phones: CSS composition (name in front of a centred peak)
	const h1 = line.closest('.masthead');
	const content = h1.offsetParent === hero ? null : h1.offsetParent;
	// layout geometry only (offset*): immune to the running entrance animations and parallax transforms
	const x0 = line.offsetLeft + h1.offsetLeft + (content ? content.offsetLeft : 0);
	const y0 = line.offsetTop + h1.offsetTop + (content ? content.offsetTop : 0);
	const cs = getComputedStyle(h1);
	const fs = parseFloat(cs.fontSize);
	const ctx = document.createElement('canvas').getContext('2d');
	ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
	const m = ctx.measureText('H');
	const A = m.fontBoundingBoxAscent || fs * .88;
	const D = m.fontBoundingBoxDescent || fs * .21;
	const cap = m.actualBoundingBoxAscent || fs * .72;
	const L = line.offsetHeight;
	const baseline = y0 + (L - (A + D)) / 2 + A;
	const tx = x0 + line.offsetWidth - fs * .02; // ink edge of the last letter
	const ty = baseline - cap * .2;
	const heroH = hero.offsetHeight;
	const heroW = hero.offsetWidth;
	const Hm = svg.getBoundingClientRect().height; // translations (parallax, entrance) do not change the height
	const k = Hm / 760;
	const yv = 150 + (ty - (heroH - Hm)) / k;
	if (yv <= 190) return; // the name sits above the summit: nothing to align
	let xv = MH_LEFT[MH_LEFT.length - 1][0];
	for (let i = 0; i < MH_LEFT.length - 1; i++) {
		const [ax, ay] = MH_LEFT[i], [bx, by] = MH_LEFT[i + 1];
		if (yv >= ay && yv <= by) { xv = ax + (bx - ax) * ((yv - ay) / (by - ay)); break; }
	}
	let left = tx - (xv - 380) * k;
	const summitX = left + (1091 - 380) * k;
	const maxX = heroW - 36;
	if (summitX > maxX) {
		// a very long name for this viewport: keep the peak on screen and let the name sit in front
		left -= summitX - maxX;
		hero.classList.add('name-front');
	}
	svg.style.left = `${left.toFixed(1)}px`;
	svg.style.transform = 'none';
}

/* ---------------------------------------------------------------- the loop */
let rafId = 0;
let lastT = 0;
const tickers = new Set(); // continuous animations (canvas); the loop sleeps when empty and nothing is dirty

function wake() {
	if (!rafId) rafId = requestAnimationFrame(frame);
}

function frame(t) {
	rafId = 0;
	const dt = lastT ? t - lastT : 16.7;
	lastT = t;
	if (dt < 250) {
		state.frameMs = lerp(state.frameMs, dt, .05);
		state.fps = 1000 / state.frameMs;
	}

	if (state.dirty) {
		state.dirty = false;
		onScrollFrame();
	}
	if (finePointer.matches && hero && state.scrollY < layout.heroH) pointerParallax();
	tickers.forEach((fn) => fn(t, dt));

	if (tickers.size || pointerMoving()) wake();
	else lastT = 0;
}

window.addEventListener('scroll', () => {
	state.scrollY = window.scrollY;
	state.dirty = true;
	wake();
}, { passive: true });

let resizeTimer;
const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(measure, 150); };
window.addEventListener('resize', onResize);
if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(document.body);

/* ---------------------------------------------------------------- scroll-linked frame */
function sectionAt(y) {
	for (let i = layout.sections.length - 1; i >= 0; i--) {
		if (y >= layout.sections[i].top) return layout.sections[i];
	}
	return layout.sections[0];
}

let lastSpy = '';

function onScrollFrame() {
	const y = state.scrollY;
	const vh = state.vh;

	// Header theme follows the section under its top strip
	if (header && layout.sections.length) {
		const s = sectionAt(y + 32);
		let theme = s.nav === 'light' ? 'light' : 'dark';
		if (s.nav === 'scene') theme = y > 24 ? 'dark' : 'scene';
		if (header.dataset.theme !== theme) header.dataset.theme = theme;
	}

	// Page / reading progress (mobile + project pages)
	if (progressBar) {
		const p = clamp(y / Math.max(1, layout.docH - vh), 0, 1);
		progressBar.style.setProperty('--p', p.toFixed(4));
	}

	// Scroll-spy: the section under the viewport centre
	const mid = sectionAt(y + vh * .5);
	if (mid && mid.id !== lastSpy) {
		lastSpy = mid.id;
		spyLinks.forEach((a) => {
			if (a.dataset.spy === mid.id) a.setAttribute('aria-current', 'true');
			else a.removeAttribute('aria-current');
		});
	}

	// Hero scroll parallax (only while the hero is on screen)
	if (hero && y < layout.heroH + 40 && !reducedMotion.matches) {
		const s = Math.min(y, layout.heroH);
		const fade = (1 - clamp(s / (layout.heroH * .6), 0, 1)).toFixed(3);
		depthEls.forEach((el) => {
			const d = Number(el.dataset.depth);
			el._sy = s * d;
			applyDepth(el);
			if ('fade' in el.dataset) el.style.opacity = fade; // the text block drifts and fades as one
		});
	}

	// Summit: the sun rises as the contact scene comes into view
	if (layout.summit && summit) {
		const { top, height } = layout.summit;
		const p = clamp((y + vh - top) / Math.max(1, Math.min(height, vh)), 0, 1);
		summit.style.setProperty('--sun', p.toFixed(3));
	}
}

/* ---------------------------------------------------------------- hero parallax */
function applyDepth(el) {
	const px = el._px || 0;
	const py = el._py || 0;
	el.style.translate = `${px.toFixed(2)}px ${((el._sy || 0) + py).toFixed(2)}px`;
}

let pointerActive = 0;
const pointerMoving = () => finePointer.matches && performance.now() - pointerActive < 1200;

if (hero) {
	hero.addEventListener('pointermove', (e) => {
		if (!finePointer.matches || !motionOK()) return;
		state.pointer.x = e.clientX / state.vw;
		state.pointer.y = e.clientY / state.vh;
		pointerActive = performance.now();
		wake();
	}, { passive: true });
}

function pointerParallax() {
	if (!motionOK()) return;
	const p = state.pointer;
	p.sx = lerp(p.sx, p.x, .08);
	p.sy = lerp(p.sy, p.y, .08);
	depthEls.forEach((el) => {
		if ('noPointer' in el.dataset) return; // text never wobbles with the pointer
		// scroll depth is larger for far layers; for the pointer the near layers must move most
		const near = Math.max(0, .45 - Number(el.dataset.depth));
		el._px = (.5 - p.sx) * near * 28; // ≤ ~10px on the nearest layers
		el._py = (.5 - p.sy) * near * 12;
		applyDepth(el);
	});
}

/* ---------------------------------------------------------------- alpenglow ignition */
const mh = $('.mh');
if (mh) {
	// two frames so the shadow colours paint first and the per-facet transition runs from the summit down
	requestAnimationFrame(() => requestAnimationFrame(() => mh.classList.add('lit')));
}

/* ---------------------------------------------------------------- hero sky canvas: stars + summit spindrift */
const canvas = $('.hero-canvas');
if (canvas && mh) {
	const ctx = canvas.getContext('2d');
	let stars = [];
	let flakes = [];
	let W = 0, H = 0, dpr = 1, acc = 0, inView = true;
	let summitBase = { x: 0, y: 0 }; // summit position in canvas space, without the layer's parallax offset
	const mhLayer = mh.closest('[data-depth]');
	const sprite = document.createElement('canvas');
	sprite.width = sprite.height = 16;
	const sctx = sprite.getContext('2d');
	const g = sctx.createRadialGradient(8, 8, 0, 8, 8, 8);
	g.addColorStop(0, 'rgba(255,255,255,1)');
	g.addColorStop(.4, 'rgba(255,245,240,.55)');
	g.addColorStop(1, 'rgba(255,240,235,0)');
	sctx.fillStyle = g;
	sctx.fillRect(0, 0, 16, 16);

	const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;

	function size() {
		dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		W = canvas.clientWidth;
		H = canvas.clientHeight;
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const rnd = seeded(4478);
		const n = Math.round((W * H) / 5200);
		stars = Array.from({ length: n }, () => {
			const yy = Math.pow(rnd(), 1.6) * H;
			return { x: rnd() * W, y: yy, r: rnd() * 1.1 + .25, a: .25 + rnd() * .65, w: .5 + rnd() * 2.2, ph: rnd() * 6.28 };
		});
		// measured once per resize (never inside the loop), minus the current parallax offset of the layer
		const r = mh.getBoundingClientRect();
		const c = canvas.getBoundingClientRect();
		summitBase = {
			x: r.left - c.left + r.width * ((1100 - 380) / 1320) - (mhLayer?._px || 0),
			y: r.top - c.top + r.height * ((182 - 150) / 760) - ((mhLayer?._sy || 0) + (mhLayer?._py || 0)),
		};
		drawStatic();
	}

	function summitPoint() {
		return {
			x: summitBase.x + (mhLayer?._px || 0),
			y: summitBase.y + (mhLayer?._sy || 0) + (mhLayer?._py || 0),
		};
	}

	function drawStars(t) {
		ctx.clearRect(0, 0, W, H);
		for (const s of stars) {
			const a = s.a * (.72 + .28 * Math.sin(t * .001 * s.w + s.ph));
			ctx.globalAlpha = a * (1 - s.y / H * .6);
			ctx.fillStyle = '#fff';
			ctx.beginPath();
			ctx.arc(s.x, s.y, s.r, 0, 6.2832);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	}

	function drawStatic() { drawStars(0); }

	function tick(t, dt) {
		qualityProbe(dt);
		acc += dt;
		if (acc < 33) return; // 30 fps is plenty for twinkle and snow
		const step = acc;
		acc = 0;
		drawStars(t);
		const maxFlakes = state.vw < 600 ? 0 : root.dataset.tier === 'media' ? 22 : 48;
		if (flakes.length < maxFlakes && Math.random() < .55) {
			const s = summitPoint();
			flakes.push({ x: s.x + (Math.random() - .5) * 18, y: s.y + Math.random() * 10, vx: 18 + Math.random() * 38, vy: -4 + Math.random() * 9, life: 0, max: 2.2 + Math.random() * 2.8, r: 1 + Math.random() * 2.2 });
		}
		const k = step / 1000;
		ctx.globalCompositeOperation = 'lighter';
		flakes = flakes.filter((f) => {
			f.life += k;
			f.x += f.vx * k;
			f.y += f.vy * k + Math.sin(f.life * 3 + f.x * .02) * .25;
			const a = Math.sin(Math.PI * Math.min(1, f.life / f.max)) * .55;
			ctx.globalAlpha = a;
			ctx.drawImage(sprite, f.x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
			return f.life < f.max;
		});
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = 'source-over';
		state.particles = flakes.length;
	}

	// Run only while on screen, in a visible tab, with motion allowed and quality above BAJA; otherwise the loop may sleep
	const sync = () => {
		const run = inView && !document.hidden && motionOK() && root.dataset.tier !== 'baja';
		if (run) tickers.add(tick);
		else tickers.delete(tick);
		// the SMIL headlamps would otherwise tick (and restyle the page) forever, even far below the hero
		try { run ? mh.unpauseAnimations() : mh.pauseAnimations(); } catch { /* no SMIL */ }
		wake();
	};
	size();
	window.addEventListener('resize', () => { clearTimeout(canvas._t); canvas._t = setTimeout(size, 150); });
	// re-measure once the web fonts have swapped in and the mountain layer has finished its entrance
	document.fonts?.ready.then(size);
	mhLayer?.addEventListener('animationend', size, { once: true });
	new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(canvas);
	document.addEventListener('visibilitychange', sync);
	canvas._sync = sync;
}

/* ---------------------------------------------------------------- reveals */
const revealEls = $$('[data-reveal]');
if ('IntersectionObserver' in window && revealEls.length) {
	const io = new IntersectionObserver((entries) => {
		entries.forEach((e) => {
			if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
		});
	}, { threshold: .15, rootMargin: '0px 0px -72px 0px' });
	revealEls.forEach((el) => io.observe(el));
} else {
	revealEls.forEach((el) => el.classList.add('is-in'));
}
window.__hornliReady = true; // cancels the inline failsafe that would otherwise un-hide [data-reveal] after 3 s

/* ---------------------------------------------------------------- career timeline: each entry lights its marker as it is read */
const pitchItems = $$('.pitch-item');
if (pitchItems.length && 'IntersectionObserver' in window) {
	const io = new IntersectionObserver((entries) => {
		entries.forEach((e) => {
			e.target.classList.toggle('is-active', e.isIntersecting);
			if (e.isIntersecting) e.target.classList.add('is-clipped');
		});
	}, { rootMargin: '-40% 0px -45% 0px' });
	pitchItems.forEach((el) => io.observe(el));
}

/* ---------------------------------------------------------------- mobile menu */
const burger = $('.nav-burger');
const menu = $('#mobile-menu');
if (burger && menu) {
	const focusables = () => [burger, ...$$('a, button', menu)];
	const setOpen = (open) => {
		burger.setAttribute('aria-expanded', String(open));
		menu.classList.toggle('is-open', open);
		document.body.classList.toggle('menu-open', open);
		header.dataset.theme = open ? 'scene' : header.dataset.theme;
		if (open) setTimeout(() => $('a', menu)?.focus(), 200);
		else state.dirty = true, wake();
	};
	burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'));
	menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
	document.addEventListener('keydown', (e) => {
		if (!menu.classList.contains('is-open')) return;
		if (e.key === 'Escape') { setOpen(false); burger.focus(); }
		if (e.key === 'Tab') {
			const f = focusables();
			const i = f.indexOf(document.activeElement);
			if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
			else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
		}
	});
	matchMedia('(min-width: 1024px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
}

/* ---------------------------------------------------------------- copy email + toast */
const toast = $('.toast');
let toastTimer;
function showToast(msg) {
	if (!toast) return;
	toast.textContent = msg;
	toast.classList.add('is-on');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2400);
}

$$('[data-copy]').forEach((btn) => {
	btn.addEventListener('click', async () => {
		const text = btn.dataset.copy;
		let ok = false;
		try { await navigator.clipboard.writeText(text); ok = true; } catch {
			const ta = Object.assign(document.createElement('textarea'), { value: text });
			ta.style.cssText = 'position:fixed;opacity:0';
			document.body.append(ta);
			ta.select();
			try { ok = document.execCommand('copy'); } catch { ok = false; }
			ta.remove();
		}
		if (ok) {
			btn.classList.add('is-done');
			showToast(btn.dataset.toast || T.copied);
			setTimeout(() => btn.classList.remove('is-done'), 2400);
		}
	});
});

/* ---------------------------------------------------------------- language switch: land on the section being read */
// Section ids of the home page are translated (#projects ↔ #proyectos); project pages share theirs (#l1…#l5).
const HASH_ES = { home: 'inicio', projects: 'proyectos', tools: 'herramientas', experience: 'trayectoria', about: 'sobre-mi', contact: 'contacto' };
const HASH_EN = Object.fromEntries(Object.entries(HASH_ES).map(([en, es]) => [es, en]));
$$('[data-lang-switch]').forEach((a) => {
	a.addEventListener('click', () => {
		const current = $('[data-route][aria-current="true"]')?.dataset.route || (state.scrollY > state.vh * .5 ? lastSpy : '');
		const id = location.hash.slice(1) || current;
		if (!id) return;
		const map = LANG === 'en' ? HASH_ES : HASH_EN;
		a.hash = map[id] || id;
	});
});

/* ---------------------------------------------------------------- "Back to top": eased scroll back to the top */
// A timed scroll (≈1.2–2.2 s, eased); native smooth scroll is too abrupt over ~9.000 px.
$$('[data-ski]').forEach((a) => {
	a.addEventListener('click', (e) => {
		e.preventDefault();
		const done = () => {
			root.style.scrollBehavior = '';
			$('#content')?.focus({ preventScroll: true });
		};
		const from = window.scrollY;
		if (!motionOK() || from === 0) {
			window.scrollTo(0, 0);
			done();
			return;
		}
		root.style.scrollBehavior = 'auto'; // our own easing, not the CSS smooth scroll
		const dur = clamp(from / 5, 1200, 2200);
		const t0 = performance.now();
		const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
		const step = (now) => {
			const t = Math.min(1, (now - t0) / dur);
			window.scrollTo(0, Math.round(from * (1 - ease(t))));
			if (t < 1) requestAnimationFrame(step);
			else done();
		};
		requestAnimationFrame(step);
	});
});

/* ---------------------------------------------------------------- pause animations (WCAG 2.2.2) */
const pauseBtn = $('[data-pause]');
function applyPause() {
	root.classList.toggle('is-paused', state.paused);
	$$('svg').forEach((s) => { try { state.paused ? s.pauseAnimations() : s.unpauseAnimations(); } catch { /* no SMIL */ } });
	if (pauseBtn) {
		pauseBtn.setAttribute('aria-pressed', String(state.paused));
		pauseBtn.textContent = state.paused ? T.resume : T.pause;
	}
	canvas?._sync?.();
	document.dispatchEvent(new CustomEvent('hornli:motion', { detail: { paused: state.paused } }));
	wake();
}
pauseBtn?.addEventListener('click', () => {
	state.paused = !state.paused;
	store.set('hornli:paused', state.paused ? '1' : '0');
	applyPause();
});
if (state.paused || reducedMotion.matches) {
	// SMIL ignores prefers-reduced-motion, so stop it explicitly
	window.addEventListener('load', () => $$('svg').forEach((s) => { try { s.pauseAnimations(); } catch { /* */ } }), { once: true });
}
if (state.paused) applyPause();

/* ---------------------------------------------------------------- adaptive quality tiers (an echo of the TFG) */
const tierLabel = $$('[data-tier-label]');
function setTier(t) {
	state.tier = t;
	root.dataset.tier = t;
	tierLabel.forEach((el) => { el.textContent = T.tiers[t]; });
	canvas?._sync?.();
}
// Fed with real frame deltas by whatever is animating (the hero canvas). It keeps its own average from
// those deltas (alpine.js's loop may be asleep in between) and measures each page afresh,
// so a transient hiccup never degrades the whole visit.
let probeFrom = performance.now() + 2600; // ignore the load sequence
let probeMs = 16.7, slowMs = 0, fastMs = 0;
function qualityProbe(dt) {
	if (dt > 250 || performance.now() < probeFrom) return;
	probeMs = lerp(probeMs, dt, .06);
	if (probeMs > 40) { slowMs += dt; fastMs = 0; }          // < 25 fps
	else if (probeMs > 26) { slowMs += dt * .5; fastMs = 0; } // < ~38 fps
	else if (probeMs < 18.5) { fastMs += dt; slowMs = Math.max(0, slowMs - dt); } // steady 60 fps or better
	else slowMs = Math.max(0, slowMs - dt * .5);
	const limit = state.tier === 'alta' ? 1500 : 3000; // BAJA (static scenes) needs stronger evidence
	if (slowMs > limit && state.tier !== 'baja') {
		setTier(state.tier === 'alta' ? 'media' : 'baja');
		slowMs = 0;
		probeFrom = performance.now() + 1000;
	} else if (fastMs > 5000 && state.tier === 'media') {
		setTier('alta');
		fastMs = 0;
	}
}
window.hornliQualityProbe = qualityProbe;
{
	const conn = navigator.connection;
	setTier((conn && conn.saveData) || (navigator.deviceMemory && navigator.deviceMemory <= 2) ? 'baja' : 'alta');
}

/* ---------------------------------------------------------------- Modo dev (` key or footer button) */
const devBtn = $('[data-dev]');
let devPanel = null;
let devTimer = 0;
const devTick = () => {}; // keeps the loop awake while the stats panel measures FPS
function setDev(on) {
	document.body.classList.toggle('dev', on);
	devBtn?.setAttribute('aria-pressed', String(on));
	store.set('hornli:dev', on ? '1' : '0', sessionStorage); // per visit: an accidental ` never sticks
	if (on && !devPanel) {
		devPanel = document.createElement('aside');
		devPanel.className = 'dev-panel';
		devPanel.setAttribute('aria-label', T.dev);
		devPanel.innerHTML = `
			<header><span>${T.devStats}</span><button type="button" aria-label="${T.devClose}">✕</button></header>
			<dl>
				<div><dt>FPS</dt><dd data-d="fps">–</dd></div>
				<div><dt>Frame</dt><dd data-d="ms">–</dd></div>
				<div><dt>DPR</dt><dd data-d="dpr">–</dd></div>
				<div><dt>${T.particles}</dt><dd data-d="parts">–</dd></div>
				<div><dt>${T.quality}</dt><dd data-d="tier">–</dd></div>
				<div><dt>Viewport</dt><dd data-d="vp">–</dd></div>
			</dl>
			<label><input type="checkbox" data-wire /> ${T.wire}</label>`;
		document.body.append(devPanel);
		$('button', devPanel).addEventListener('click', () => setDev(false));
		$('[data-wire]', devPanel).addEventListener('change', (e) => document.body.classList.toggle('wireframe', e.target.checked));
	}
	if (devPanel) devPanel.hidden = !on;
	if (!on) document.body.classList.remove('wireframe');
	if (devPanel && !on) $('[data-wire]', devPanel).checked = false;
	clearInterval(devTimer);
	tickers.delete(devTick);
	if (on) {
		tickers.add(devTick);
		wake();
		devTimer = setInterval(() => {
			const d = (k) => $(`[data-d="${k}"]`, devPanel);
			d('fps').textContent = state.fps.toFixed(0);
			d('ms').textContent = `${state.frameMs.toFixed(1)} ms`;
			d('dpr').textContent = (window.devicePixelRatio || 1).toFixed(2);
			d('parts').textContent = String(state.particles);
			d('tier').textContent = T.tiers[root.dataset.tier || 'alta'];
			d('vp').textContent = `${state.vw}×${state.vh}`;
		}, 250);
	}
}
devBtn?.addEventListener('click', () => setDev(!document.body.classList.contains('dev')));
document.addEventListener('keydown', (e) => {
	if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey) return;
	if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
	setDev(!document.body.classList.contains('dev'));
});
if (store.get('hornli:dev', sessionStorage) === '1') setDev(true);

/* ---------------------------------------------------------------- project pages: route index, lightbox, video facade, compare slider */
const routeLinks = $$('[data-route]');
if (routeLinks.length && 'IntersectionObserver' in window) {
	const targets = routeLinks.map((a) => document.getElementById(a.dataset.route)).filter(Boolean);
	const seen = new Set();
	const io = new IntersectionObserver((entries) => {
		entries.forEach((e) => {
			if (!e.isIntersecting) return;
			seen.add(e.target.id);
			routeLinks.forEach((a) => {
				a.classList.toggle('is-clipped', seen.has(a.dataset.route));
				if (a.dataset.route !== e.target.id) { a.removeAttribute('aria-current'); return; }
				a.setAttribute('aria-current', 'true');
				// mobile chip bar: keep the current pitch in view (scroll the bar itself, never the page)
				const bar = a.closest('.pp-routebar ol');
				if (bar && bar.scrollWidth > bar.clientWidth) {
					const target = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
					bar.scrollTo({ left: Math.max(0, target), behavior: motionOK() ? 'smooth' : 'auto' });
				}
			});
		});
	}, { rootMargin: '-30% 0px -60% 0px' });
	targets.forEach((t) => io.observe(t));
}

const lightboxLinks = $$('[data-lightbox]');
if (lightboxLinks.length) {
	const dlg = document.createElement('dialog');
	dlg.className = 'lightbox';
	dlg.innerHTML = `<figure><img alt="" /><figcaption></figcaption></figure><button type="button" class="lb-prev" aria-label="${T.prev}">←</button><button type="button" class="lb-next" aria-label="${T.next}">→</button><button type="button" class="lb-close" aria-label="${T.close}">✕</button>`;
	document.body.append(dlg);
	const img = $('img', dlg);
	const cap = $('figcaption', dlg);
	let idx = 0, opener = null;
	const show = (i) => {
		idx = (i + lightboxLinks.length) % lightboxLinks.length;
		const a = lightboxLinks[idx];
		img.src = a.getAttribute('href');
		img.alt = $('img', a)?.alt || '';
		cap.textContent = a.dataset.caption || img.alt;
	};
	lightboxLinks.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); opener = a; show(i); dlg.showModal(); }));
	$('.lb-prev', dlg).addEventListener('click', () => show(idx - 1));
	$('.lb-next', dlg).addEventListener('click', () => show(idx + 1));
	$('.lb-close', dlg).addEventListener('click', () => dlg.close());
	dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
	dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); });
	dlg.addEventListener('close', () => opener?.focus());
	let x0 = null;
	dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
	dlg.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
}

$$('[data-yt]').forEach((btn) => {
	btn.addEventListener('click', () => {
		const iframe = document.createElement('iframe');
		iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(btn.dataset.yt)}?autoplay=1&rel=0`;
		iframe.title = btn.dataset.title || T.video;
		iframe.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
		iframe.allowFullscreen = true;
		iframe.className = 'yt-frame';
		btn.replaceWith(iframe);
	});
});

$$('.compare input[type="range"]').forEach((input) => {
	const set = () => input.closest('.compare').style.setProperty('--pos', `${input.value}%`);
	input.addEventListener('input', set);
	set();
});

/* ---------------------------------------------------------------- misc */
$$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

reducedMotion.addEventListener?.('change', () => { applyPause(); state.dirty = true; wake(); });

measure();
if (document.fonts?.ready) document.fonts.ready.then(measure);
window.addEventListener('load', measure, { once: true });
