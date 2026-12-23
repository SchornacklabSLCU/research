// Generative "specimen plates": one small drawing per paper, styled by research line
// and seeded by the PubMed ID, so each paper gets the same picture every time.
// A paper with an `image` in publications.json shows that image instead.
(function () {
  function rng(seed) {
    let s = 0;
    for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    s = s || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const W = 400, H = 300, BG = '#120e0b';

  // plant cells as a jittered grid of rounded polygons
  function cells(r, ink, cols = 6, rows = 4) {
    let o = '';
    const cw = W / cols, ch = H / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * cw + (j % 2 ? cw / 2 : 0) - cw / 4, y = j * ch;
      const k = 4 + r() * 5;
      o += `<rect x="${x + k}" y="${y + k}" width="${cw - 2 * k}" height="${ch - 2 * k}" rx="${10 + r() * 14}" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>`;
      if (r() < .5) o += `<circle cx="${x + cw * (.3 + r() * .4)}" cy="${y + ch * (.3 + r() * .4)}" r="${4 + r() * 5}" fill="${ink}" fill-opacity=".18"/>`;
    }
    return o;
  }
  // a wandering hypha, returned as a path and its points
  function hypha(r, x, y, steps, len) {
    let a = r() * Math.PI * 2, d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      a += (r() - .5) * .9;
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      d += ` Q${(x + nx) / 2 + (r() - .5) * 14} ${(y + ny) / 2 + (r() - .5) * 14} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
      x = nx; y = ny; pts.push([x, y]);
    }
    return { d, pts };
  }
  function tree(r, x, y, a, len, depth, col, w) {
    if (depth === 0 || len < 2) return '';
    const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
    let o = `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${nx.toFixed(1)} ${ny.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
    const spread = .35 + r() * .35;
    o += tree(r, nx, ny, a - spread, len * (.62 + r() * .15), depth - 1, col, Math.max(.6, w * .7));
    o += tree(r, nx, ny, a + spread, len * (.62 + r() * .15), depth - 1, col, Math.max(.6, w * .7));
    return o;
  }

  const draw = {
    // TAL effector repeats reading DNA bases
    R(r, c) {
      const rvd = { A: 'NI', C: 'HD', G: 'NN', T: 'NG' }, bases = 'ACGT';
      let o = '', n = 9;
      const w = (W - 40) / n;
      for (let i = 0; i < n; i++) {
        const b = bases[Math.floor(r() * 4)], x = 20 + i * w;
        const lift = Math.sin(i / n * Math.PI) * 30;
        o += `<rect x="${x + 3}" y="${70 - lift}" width="${w - 6}" height="74" rx="12" fill="${c}" fill-opacity="${.25 + .5 * r()}" stroke="${c}"/>`;
        o += `<text x="${x + w / 2}" y="${114 - lift}" fill="#f3ede3" font-size="16" font-family="Calibri,Carlito,sans-serif" text-anchor="middle" font-weight="600">${rvd[b]}</text>`;
        o += `<line x1="${x + w / 2}" y1="${144 - lift}" x2="${x + w / 2}" y2="196" stroke="${c}" stroke-opacity=".5" stroke-dasharray="3 4"/>`;
        o += `<text x="${x + w / 2}" y="224" fill="${c}" font-size="22" font-family="Calibri Light,Calibri,Carlito,sans-serif" text-anchor="middle">${b}</text>`;
      }
      o += `<path d="M10 238 C 120 ${248 + r() * 10}, 280 ${228 - r() * 10}, 390 238" stroke="#f3ede3" stroke-opacity=".3" fill="none" stroke-width="2"/>`;
      o += `<path d="M10 204 C 120 ${194 - r() * 10}, 280 ${214 + r() * 10}, 390 204" stroke="#f3ede3" stroke-opacity=".3" fill="none" stroke-width="2"/>`;
      return o;
    },
    // hyphae weaving between plant cells, with haustoria and effector dots
    E(r, c) {
      let o = cells(r, '#f3ede3');
      for (let k = 0; k < 2; k++) {
        const h = hypha(r, r() * W, r() < .5 ? -10 : H + 10, 9, 42);
        o += `<path d="${h.d}" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>`;
        h.pts.forEach((p, i) => {
          if (i % 2) return;
          const a = r() * Math.PI * 2, x = p[0] + Math.cos(a) * 16, y = p[1] + Math.sin(a) * 16;
          o += `<path d="M${p[0]} ${p[1]} L${x} ${y}" stroke="${c}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="7" fill="${c}"/>`;
          for (let e = 0; e < 4; e++) o += `<circle cx="${x + (r() - .5) * 40}" cy="${y + (r() - .5) * 40}" r="2" fill="#ec5a8c"/>`;
        });
      }
      return o;
    },
    // root cross-section: cortex cells hosting both an arbuscule and a haustorium
    S(r, c) {
      let o = '';
      const cx = W / 2, cy = H / 2;
      for (let ring = 1; ring <= 4; ring++) {
        const R = ring * 32, n = 6 + ring * 5;
        for (let i = 0; i < n; i++) {
          const a = (i + (ring % 2) * .5) / n * Math.PI * 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          const f = ring > 1 && r() < .28 ? (r() < .5 ? '#b9e35c' : '#5ccbe6') : null;
          o += `<circle cx="${x}" cy="${y}" r="${12 + ring * 1.5}" fill="${f || 'none'}" fill-opacity="${f ? .55 : 0}" stroke="#f3ede3" stroke-opacity=".35"/>`;
        }
      }
      o += `<circle cx="${cx}" cy="${cy}" r="20" fill="${c}" fill-opacity=".6"/>`;
      o += `<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="${c}" stroke-width="3"/>`;
      return o;
    },
    // arbuscules: tree-like fungal structures inside cells
    M(r, c) {
      let o = cells(r, '#f3ede3', 4, 3);
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const x = 40 + r() * (W - 80), y = 40 + r() * (H - 80);
        o += tree(r, x, y + 50, -Math.PI / 2 + (r() - .5) * .6, 34, 7, c, 3);
      }
      const h = hypha(r, -10, H * (.3 + r() * .4), 12, 40);
      o += `<path d="${h.d}" stroke="${c}" stroke-width="3" fill="none" opacity=".7"/>`;
      for (let i = 0; i < 3; i++) o += `<circle cx="${r() * W}" cy="${r() * H}" r="${10 + r() * 8}" fill="none" stroke="${c}" stroke-width="2.5"/>`;
      return o;
    },
    // Marchantia thallus: dichotomous lobes with gemma cups
    L(r, c) {
      let o = '';
      function lobe(x, y, a, len, d) {
        if (d === 0) return;
        const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len, w = 10 + d * 6;
        const px = Math.cos(a + Math.PI / 2) * w, py = Math.sin(a + Math.PI / 2) * w;
        o += `<path d="M${x + px} ${y + py} Q${nx + px * 1.2} ${ny + py * 1.2} ${nx} ${ny} Q${nx - px * 1.2} ${ny - py * 1.2} ${x - px} ${y - py} Z" fill="${c}" fill-opacity="${.35 + d * .1}" stroke="${c}"/>`;
        o += `<path d="M${x} ${y} L${nx} ${ny}" stroke="#120e0b" stroke-opacity=".5" stroke-width="2"/>`;
        if (r() < .55) { const gx = (x + nx) / 2, gy = (y + ny) / 2; o += `<circle cx="${gx}" cy="${gy}" r="${6 + d}" fill="#120e0b" stroke="#f3ede3" stroke-opacity=".7"/>`; for (let g = 0; g < 3; g++) o += `<circle cx="${gx + (r() - .5) * 6}" cy="${gy + (r() - .5) * 6}" r="1.8" fill="#b9e35c"/>`; }
        const s = .38 + r() * .25;
        lobe(nx, ny, a - s, len * .78, d - 1); lobe(nx, ny, a + s, len * .78, d - 1);
      }
      const a0 = -Math.PI / 2 + (r() - .5) * .5;
      lobe(W / 2, H + 10, a0, 78, 4);
      if (r() < .6) lobe(W * .2, H + 10, a0 - .5, 60, 3);
      return o;
    },
    // circular genome map: rings of gene ticks
    G(r, c) {
      let o = '';
      const cx = W / 2, cy = H / 2;
      for (let ring = 0; ring < 4; ring++) {
        const R = 60 + ring * 22, n = 70 + ring * 20;
        o += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#f3ede3" stroke-opacity=".15"/>`;
        for (let i = 0; i < n; i++) {
          if (r() < .45) continue;
          const a = i / n * Math.PI * 2, l = 3 + r() ** 3 * 18;
          const hot = r() < .06;
          o += `<line x1="${cx + Math.cos(a) * R}" y1="${cy + Math.sin(a) * R}" x2="${cx + Math.cos(a) * (R + l)}" y2="${cy + Math.sin(a) * (R + l)}" stroke="${hot ? '#ec5a8c' : c}" stroke-width="${hot ? 2.5 : 1.4}" stroke-opacity="${hot ? 1 : .75}"/>`;
        }
      }
      for (let k = 0; k < 6; k++) {
        const a1 = r() * 6.28, a2 = r() * 6.28;
        o += `<path d="M${cx + Math.cos(a1) * 56} ${cy + Math.sin(a1) * 56} Q${cx} ${cy} ${cx + Math.cos(a2) * 56} ${cy + Math.sin(a2) * 56}" stroke="${c}" stroke-opacity=".4" fill="none"/>`;
      }
      return o;
    },
    // image tiles scored by a classifier
    T(r, c) {
      let o = '';
      const n = 10, m = 7, s = W / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const v = r(), hit = v > .72;
        o += `<rect x="${i * s + 2}" y="${j * (H / m) + 2}" width="${s - 4}" height="${H / m - 4}" rx="4" fill="${hit ? c : '#f3ede3'}" fill-opacity="${hit ? .25 + v * .6 : .05 + v * .08}"/>`;
        if (hit && r() < .5) o += `<rect x="${i * s + 2}" y="${j * (H / m) + 2}" width="${s - 4}" height="${H / m - 4}" rx="4" fill="none" stroke="#b9e35c" stroke-width="2"/>`;
      }
      const h = hypha(r, -10, H / 2, 12, 40);
      o += `<path d="${h.d}" stroke="#f3ede3" stroke-opacity=".6" stroke-width="3" fill="none"/>`;
      return o;
    }
  };

  window.specimen = function (pub, color) {
    const r = rng(pub.id);
    const body = (draw[pub.line] || draw.E)(r, color);
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${W}" height="${H}" fill="${BG}"/>${body}</svg>`;
  };
})();
