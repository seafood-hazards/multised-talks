
/* ---------- Workshop deck charts ---------- */

/* Median versus P90 (main slide 5) */
(() => {
  const W = 860, H = 330, L = 170, R = 110, top = 64, rowH = 64;
  const data = [['Copper', 13.2, 33], ['Zinc', 57, 130], ['Cobalt', 8.33, 11.9], ['Manganese', 274, 932]];
  const lmin = Math.log10(5), lmax = Math.log10(1500);
  const sx = v => L + (Math.log10(v) - lmin) / (lmax - lmin) * (W - L - R);
  let s = `<circle cx="${L + 10}" cy="18" r="11" fill="var(--accent)"/>` + T(L + 30, 26, 'Our median', 'tick', 'style="fill:var(--text)"');
  s += `<circle cx="${L + 230}" cy="18" r="10" fill="var(--surface)" stroke="var(--warn)" stroke-width="5"/>` + T(L + 250, 26, 'EFSA P90', 'tick', 'style="fill:var(--text)"');
  s += T(W - 4, 26, 'P90 ÷ median', 'tick', 'text-anchor="end"');
  [10, 100, 1000].forEach(t => { s += `<line x1="${sx(t)}" y1="${top - 14}" x2="${sx(t)}" y2="${top + rowH * 4 - 30}" class="grid"/>` + T(sx(t), top + rowH * 4 + 2, t, 'tick', 'text-anchor="middle"'); });
  data.forEach(([n, m, p], i) => {
    const y = top + i * rowH;
    s += T(L - 22, y + 9, n, 'lbl', 'text-anchor="end" style="font-size:25px"');
    s += `<line x1="${sx(m)}" y1="${y}" x2="${sx(p)}" y2="${y}" stroke="var(--neutral)" stroke-width="10" stroke-linecap="round"/>`;
    s += `<circle cx="${sx(m)}" cy="${y}" r="14" fill="var(--accent)"/>`;
    s += `<circle cx="${sx(p)}" cy="${y}" r="12" fill="var(--surface)" stroke="var(--warn)" stroke-width="6"/>`;
    s += T(W - 4, y + 9, (p / m).toFixed(1) + '×', 'val', `text-anchor="end" style="font-size:26px;fill:${p / m >= 2 ? 'var(--warn)' : 'var(--text)'}"`);
  });
  put('mMedP90', svg(W, H, s));
})();

/* Below the quantification limit (main slide 7) */
(() => {
  const W = 520, H = 330, L = 60, R = 90, bh = 32, gap = 13, top = 6;
  const d = [['Cu', 1.6], ['Zn', 0.2], ['Co', 0.3], ['Mn', 0.0], ['Mo', 52.2], ['Se', 68.6], ['I', 4.3]];
  const sx = v => L + v / 80 * (W - L - R);
  let s = '';
  d.forEach(([e, v], i) => {
    const y = top + i * (bh + gap), bad = v > 20;
    s += T(L - 12, y + bh / 2 + 8, e, 'lbl', 'text-anchor="end" style="font-size:22px"');
    s += `<rect x="${L}" y="${y}" width="${Math.max(4, sx(v) - L)}" height="${bh}" rx="7" fill="${bad ? 'var(--bad)' : 'var(--accent)'}"/>`;
    s += T(Math.max(sx(v), L + 4) + 10, y + bh / 2 + 8, Math.round(v) + '%', 'val', `style="font-size:22px;${bad ? 'fill:var(--bad)' : ''}"`);
  });
  const tx = sx(20), yb = top + 7 * (bh + gap) - gap;
  s += `<line x1="${tx}" y1="0" x2="${tx}" y2="${yb + 4}" stroke="var(--bad)" stroke-width="3" stroke-dasharray="8 7"/>`;
  s += T(tx + 10, top + 3 * (bh + gap) + 20, 'Above 20%, no background', 'tick', 'style="fill:var(--bad);font-weight:700;font-size:19px"');
  put('mLOQ', svg(W, H, s));
})();

/* Aluminium paired by source (main slide 7) */
(() => {
  const W = 520, H = 330, L = 150, R = 90, bh = 40, gap = 20, top = 8;
  const d = [['Mareano', 99.6, 'var(--s1)'], ['ICES-DOME', 87.5, 'var(--s3)'], ['4Demon', 79.3, 'var(--s5)'], ['MUDAB', 70.7, 'var(--s4)'], ['Vannmiljø', 2.1, 'var(--s2)']];
  const sx = v => L + v / 100 * (W - L - R);
  let s = '';
  d.forEach(([n, v, c], i) => {
    const y = top + i * (bh + gap);
    s += T(L - 14, y + bh / 2 + 8, n, 'lbl', 'text-anchor="end" style="font-size:22px"');
    s += `<rect x="${L}" y="${y}" width="${W - L - R}" height="${bh}" rx="8" fill="var(--surface-2)"/>`;
    s += `<rect x="${L}" y="${y}" width="${Math.max(5, sx(v) - L)}" height="${bh}" rx="8" fill="${c}"/>`;
    s += T(W - R + 10, y + bh / 2 + 8, v.toFixed(1) + '%', 'val', `style="font-size:22px;${v < 10 ? 'fill:var(--bad)' : ''}"`);
  });
  s += T(L, top + 5 * (bh + gap) + 18, 'Vannmiljø is the largest archive', 'tick', 'style="fill:var(--bad);font-weight:700;font-size:21px"');
  put('mAlSrc', svg(W, H, s));
})();

/* Years covered (main slide 7) */
(() => {
  const W = 520, H = 330, L = 150, R = 40, bh = 30, gap = 30, top = 14;
  const d = [['Vannmiljø', 1975, 2025, 'var(--s2)'], ['4Demon', 1979, 2015, 'var(--s5)'], ['MUDAB', 1984, 2024, 'var(--s4)'], ['ICES-DOME', 1985, 2024, 'var(--s3)'], ['Mareano', 2003, 2025, 'var(--s1)']];
  const sx = y => L + (y - 1975) / 50 * (W - L - R);
  let s = '';
  [1975, 2000, 2025].forEach(y => { s += `<line x1="${sx(y)}" y1="${top - 6}" x2="${sx(y)}" y2="${top + 5 * (bh + gap) - gap + 6}" class="grid"/>` + T(sx(y), top + 5 * (bh + gap) + 18, y, 'tick', 'text-anchor="middle" style="font-size:20px"'); });
  d.forEach(([n, y0, y1, c], i) => {
    const y = top + i * (bh + gap);
    s += T(L - 14, y + bh / 2 + 8, n, 'lbl', 'text-anchor="end" style="font-size:22px"');
    s += `<rect x="${sx(y0)}" y="${y}" width="${sx(y1) - sx(y0)}" height="${bh}" rx="${bh / 2}" fill="${c}"/>`;
  });
  put('mYears', svg(W, H, s));
})();

/* Reuse charts built for the backup slides on the main slides */
document.querySelectorAll('[data-c]').forEach(el => {
  const src = document.getElementById(el.dataset.c);
  if (src) el.innerHTML = src.innerHTML;
});

/* Every pipeline step has its own database and web site (main slide 2) */
document.querySelectorAll('.funnel.compact .step').forEach(st => st.insertAdjacentHTML('beforeend',
  `<span class="stepicons" title="Database and web site"><span class="ico">${iconSVG('database')}</span><span class="ico">${iconSVG('globe')}</span></span>`));

