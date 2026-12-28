/* ---------- Deck engine ---------- */
const deck = document.getElementById('deck');
const slides = [...deck.querySelectorAll(':scope > .slide')];
const MAIN = slides.filter(s => !s.classList.contains('backup')).length;
slides.forEach(sl => sl.querySelectorAll('.rise').forEach((el, i) => el.style.setProperty('--i', i)));
let cur = 0;
const params = new URLSearchParams(location.search);
if (params.has('video')) document.body.classList.add('video');

function fit() {
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  deck.style.transform = `translate(-50%, -50%) scale(${s})`;
}
window.addEventListener('resize', fit); fit();

const label = n => n < MAIN ? String(n + 1) : 'B' + (n - MAIN + 1);
function go(n, push = true) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((sl, i) => { sl.classList.toggle('active', i === n); sl.classList.toggle('past', i < n); });
  cur = n;
  const txt = n < MAIN ? `${n + 1} / ${MAIN}` : `Backup ${n - MAIN + 1}`;
  document.getElementById('count').textContent = txt;
  document.getElementById('footNum').textContent = txt;
  document.getElementById('footer').classList.toggle('hidden', n === 0);
  const pr = document.getElementById('progress');
  pr.style.width = (n < MAIN ? (n + 1) / MAIN * 100 : 100) + '%';
  pr.classList.toggle('backup', n >= MAIN);
  if (push) history.replaceState(null, '', location.search + '#' + label(n).toLowerCase());
  narrate();
}
/* The talk ends on the last main slide. Backup slides are reached from the overview. */
const next = () => { if (cur !== MAIN - 1) go(cur + 1); };
const prev = () => go(cur - 1);
const fromHash = () => {
  const h = location.hash.slice(1).toLowerCase(), bk = h.startsWith('b');
  const n = parseInt(bk ? h.slice(1) : h, 10);
  if (isNaN(n)) return 0;
  return bk ? MAIN + n - 1 : Math.min(n, MAIN) - 1;
};
window.addEventListener('hashchange', () => go(fromHash(), false));

/* ---------- Themes ---------- */
const THEMES = [['light', 'Light', '#f6f8fb', '#1d6fe0'], ['dark', 'Dark', '#0f141b', '#5ea3ff'], ['ocean', 'Ocean', '#062437', '#4fd8cc'],
  ['sand', 'Sand', '#f5efe4', '#b2522a'], ['contrast', 'High contrast', '#000000', '#ffd400']];
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const menu = document.getElementById('themeMenu');
function setTheme(t) {
  document.documentElement.dataset.theme = t; store.set('multised-theme', t);
  menu.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.t === t));
}
menu.innerHTML = THEMES.map(([k, n, bg, ac]) => `<button data-t="${k}" role="menuitemradio"><span class="sw" style="background: linear-gradient(135deg, ${bg} 55%, ${ac} 55%)"></span>${n}</button>`).join('');
menu.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setTheme(b.dataset.t); menu.classList.remove('open'); } });
const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
const qTheme = params.get('theme');
setTheme((qTheme && THEMES.some(t => t[0] === qTheme) && qTheme) || store.get('multised-theme') || (prefersDark ? 'dark' : 'light'));
const cycleTheme = () => { const i = THEMES.findIndex(t => t[0] === document.documentElement.dataset.theme); setTheme(THEMES[(i + 1) % THEMES.length][0]); };

/* ---------- Read aloud ---------- */
const audio = new Audio(); audio.preload = 'auto';
const bRead = document.getElementById('bRead'), capEl = document.getElementById('caption'), toastEl = document.getElementById('toast');
let readOn = false, capOn = store.get('multised-captions') === '1', advT = 0, audioFor = -1, toastT = 0;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600); }
function showCap(txt) { capEl.textContent = txt; capEl.classList.toggle('show', capOn && !!txt); }
function updateCap() {
  if (!readOn) { showCap(''); return; }
  const t = audio.currentTime, c = (CAPTIONS[audioFor] || []).find(c => t >= c[0] && t < c[1]);
  showCap(c ? c[2] : '');
}
function narrate() {
  clearTimeout(advT);
  if (!readOn) return;
  if (cur >= MAIN) { audio.pause(); audioFor = -1; showCap(''); return; }
  if (audioFor === cur && !audio.paused) return;
  audioFor = cur;
  if (!(CAPTIONS[cur] || []).length) {  // no narration for this slide
    audio.pause(); showCap('');
    advT = setTimeout(() => { if (cur < MAIN - 1) go(cur + 1); else setRead(false); }, 3000);
    return;
  }
  audio.src = `assets/audio/slide-${String(cur + 1).padStart(2, '0')}.mp3`;
  audio.play().catch(() => { setRead(false); toast('The narration audio could not be played'); });
}
function setRead(on) {
  readOn = on; bRead.classList.toggle('on', on);
  if (on) { audioFor = -1; if (cur >= MAIN) go(0); else narrate(); toast(`Reading aloud. Press R to stop${capOn ? '' : ', C for captions'}`); }
  else { audio.pause(); clearTimeout(advT); showCap(''); }
}
function setCaptions(on) { capOn = on; store.set('multised-captions', on ? '1' : '0'); if (readOn) updateCap(); else showCap(''); toast(on ? 'Captions on' : 'Captions off'); }
audio.addEventListener('timeupdate', updateCap);
audio.addEventListener('ended', () => {
  showCap('');
  if (!readOn) return;
  if (cur < MAIN - 1) advT = setTimeout(() => go(cur + 1), 1200); else setRead(false);
});

/* ---------- Laser pointer ---------- */
const laser = document.getElementById('laser'), trail = document.getElementById('trail'), ctx = trail.getContext('2d');
let laserOn = false, pts = [], raf = 0;
function sizeTrail() { const d = window.devicePixelRatio || 1; trail.width = innerWidth * d; trail.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
window.addEventListener('resize', sizeTrail); sizeTrail();
function drawTrail() {
  const now = performance.now();
  pts = pts.filter(p => now - p.t < 260);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = 1; i < pts.length; i++) {
    const a = 1 - (now - pts[i].t) / 260;
    ctx.strokeStyle = `rgba(255, 40, 40, ${a * 0.55})`; ctx.lineWidth = 2 + a * 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
  if (laserOn) raf = requestAnimationFrame(drawTrail);
}
function setLaser(on) {
  laserOn = on; document.body.classList.toggle('laser-on', on);
  document.getElementById('bLaser').classList.toggle('on', on);
  cancelAnimationFrame(raf); if (on) drawTrail(); else ctx.clearRect(0, 0, innerWidth, innerHeight);
}
document.addEventListener('mousemove', e => {
  if (laserOn) {
    const overCtl = e.target.closest && e.target.closest('#controls');
    laser.style.opacity = overCtl ? 0 : 1;
    laser.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    if (!overCtl) pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  }
});

/* ---------- Overview ---------- */
const ov = document.getElementById('overview'), grid = document.getElementById('overviewGrid');
let ovBuilt = false;
function buildOverview() {
  grid.innerHTML = '';
  slides.forEach((sl, i) => {
    if (i === MAIN) grid.insertAdjacentHTML('beforeend', '<div class="ovhead">Backup slides for questions</div>');
    const th = document.createElement('div'); th.className = 'thumb' + (i >= MAIN ? ' bk' : ''); th.dataset.i = i;
    const inner = document.createElement('div'); inner.className = 'inner';
    const c = sl.cloneNode(true); c.classList.add('active'); c.classList.remove('past'); c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    inner.appendChild(c); th.appendChild(inner);
    th.insertAdjacentHTML('beforeend', `<span class="num">${label(i)}</span>`);
    th.addEventListener('click', () => { go(i); toggleOverview(false); });
    grid.appendChild(th);
  });
  ovBuilt = true;
}
function scaleThumbs() { grid.querySelectorAll('.thumb').forEach(th => { th.querySelector('.inner').style.transform = `scale(${th.clientWidth / 1920})`; }); }
function toggleOverview(force) {
  const open = force ?? !ov.classList.contains('open');
  if (open && !ovBuilt) buildOverview();
  ov.classList.toggle('open', open);
  if (open) {
    scaleThumbs();
    grid.querySelectorAll('.thumb').forEach(t => t.classList.toggle('cur', +t.dataset.i === cur));
    grid.querySelector(`.thumb[data-i="${cur}"]`)?.scrollIntoView({ block: 'center' });
  }
}
window.addEventListener('resize', () => { if (ov.classList.contains('open')) scaleThumbs(); });

/* ---------- Controls ---------- */
const help = document.getElementById('help'), black = document.getElementById('blackout');
const toggleFull = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); };
document.getElementById('bPrev').onclick = prev;
document.getElementById('bNext').onclick = next;
document.getElementById('bOverview').onclick = () => toggleOverview();
document.getElementById('bTheme').onclick = e => { e.stopPropagation(); menu.classList.toggle('open'); };
document.getElementById('bLaser').onclick = () => setLaser(!laserOn);
bRead.onclick = () => setRead(!readOn);
document.getElementById('bFull').onclick = toggleFull;
document.getElementById('bHelp').onclick = () => help.classList.toggle('open');
help.addEventListener('click', () => help.classList.remove('open'));
document.addEventListener('click', e => { if (!e.target.closest('#controls')) menu.classList.remove('open'); });

let typed = '';
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (black.classList.contains('on') && k !== 'b' && k !== 'B') { black.classList.remove('on'); }
  if (/^[0-9]$/.test(k)) { typed += k; return; }
  if (k === 'Enter' && typed) { go(Math.min(parseInt(typed, 10), MAIN) - 1); typed = ''; toggleOverview(false); return; }
  typed = '';
  switch (k) {
    case 'ArrowRight': case 'PageDown': case ' ': case 'ArrowDown': e.preventDefault(); next(); break;
    case 'ArrowLeft': case 'PageUp': case 'ArrowUp': case 'Backspace': e.preventDefault(); prev(); break;
    case 'Home': go(0); break;
    case 'End': go(MAIN - 1); break;
    case 'l': case 'L': setLaser(!laserOn); break;
    case 'r': case 'R': setRead(!readOn); break;
    case 'c': case 'C': setCaptions(!capOn); break;
    case 't': case 'T': cycleTheme(); break;
    case 'f': case 'F': toggleFull(); break;
    case 'o': case 'O': toggleOverview(); break;
    case 'b': case 'B': case '.': black.classList.toggle('on'); break;
    case '?': case 'h': case 'H': help.classList.toggle('open'); break;
    case 'Escape': if (help.classList.contains('open')) help.classList.remove('open'); else if (menu.classList.contains('open')) menu.classList.remove('open'); else toggleOverview(); break;
  }
});

/* Touch swipe */
let tx0 = null;
document.addEventListener('touchstart', e => { tx0 = e.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', e => { if (tx0 == null) return; const dx = e.changedTouches[0].clientX - tx0; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); tx0 = null; });

/* Auto-hide controls when idle */
const ctl = document.getElementById('controls');
let idleT;
const wake = () => { ctl.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (!menu.classList.contains('open') && !ctl.matches(':hover')) ctl.classList.add('idle'); }, 2500); };
document.addEventListener('mousemove', wake); wake();

go(fromHash(), false);
