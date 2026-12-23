// Research portfolio: timeline of branching research lines, topic map, co-author network, library.
// Content lives in data/site.json (profile, lines, eras) and data/publications.json (papers).
{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ME = 'Schornack';
  const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const BIG = 25; // papers with more authors are treated as consortium papers in the network

  let SITE, PUBS, LINE = {}, PEOPLE = new Map();
  const state = { q: '', scope: 'all', libLines: new Set(), group: 'line', person: null, minShared: 2, band: null };

  const tip = $('#tip');
  function showTip(e, html) { tip.innerHTML = html; tip.style.opacity = 1; moveTip(e); }
  function moveTip(e) {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > innerHeight - 8) y = e.clientY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function hideTip() { tip.style.opacity = 0; }
  const tipHtml = (p) => `<b>${esc(p.title)}</b><span>${p.year} · ${esc(p.journal)} · ${esc(LINE[p.line].short)}</span>`;

  const isMe = (a) => a.includes(ME);
  const frac = (p) => p.year + ((MONTHS[(p.month || '').slice(0, 3)] ?? 5.5) + .5) / 12;

  function matches(p) {
    if (state.scope === 'lab' && p.role !== 'last') return false;
    if (state.scope === 'hl' && !p.highlight) return false;
    if (!state.q) return true;
    const hay = [p.title, p.journal, p.year, p.authors.join(' '), p.microbe, p.host, LINE[p.line].name, p.abstract].join(' ').toLowerCase();
    return state.q.split(/\s+/).every((t) => hay.includes(t));
  }

  // ---------- boot ----------
  Promise.all([fetch('data/site.json').then((r) => r.json()), fetch('data/publications.json').then((r) => r.json())])
    .then(([site, pubs]) => {
      SITE = site; PUBS = pubs.sort((a, b) => frac(a) - frac(b));
      SITE.lines.forEach((l, i) => (LINE[l.id] = { ...l, order: i }));
      buildPeople();
      renderStatic();
      initTimeline();
      renderLines();
      initMap();
      initNetwork();
      renderLibrary();
      bindControls();
    })
    .catch((err) => {
      $('#lib-list').innerHTML = `<p class="empty">Could not load the data files (${esc(err.message)}). If you opened index.html straight from disk, serve the folder instead, for example with "python3 -m http.server".</p>`;
    });

  // ---------- static text ----------
  function renderStatic() {
    $('#role').textContent = SITE.role;
    $('#statement').textContent = SITE.statement;
    const years = d3.extent(PUBS, (p) => p.year);
    const stats = [
      [PUBS.length, 'publications'],
      [PUBS.filter((p) => p.role === 'last').length, 'as senior author'],
      [PEOPLE.size + '', 'co-authors'],
      [years[1] - years[0] + 1, 'years of research'],
    ];
    $('#stats').innerHTML = stats.map(([n, l]) => `<div><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
    $('#chapters').innerHTML = SITE.chapters.map((c, i) => `<button class="chapter" data-i="${i}"><small>${c.from}${c.to !== c.from ? '–' + c.to : ''}</small><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></button>`).join('');
    $('#eras').innerHTML = SITE.eras.map((e) => `<div><small>${Math.floor(e.from)}–${e.to > 2026 ? 'now' : Math.floor(e.to)}</small><h3>${esc(e.label)}</h3><p>${esc(e.text)}</p></div>`).join('');
    $('#links').innerHTML = SITE.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('');
    $('#updated').textContent = `Publication data from PubMed, last updated ${SITE.updated}. Illustrations are generated from each paper's research line unless a figure has been added.`;
  }

  // ---------- people ----------
  function buildPeople() {
    PUBS.forEach((p) => {
      p.authors.forEach((a) => {
        if (isMe(a)) return;
        if (!PEOPLE.has(a)) PEOPLE.set(a, { name: a, pubs: [], small: [] });
        const o = PEOPLE.get(a);
        o.pubs.push(p);
        if (p.authors.length <= BIG) o.small.push(p);
      });
    });
    PEOPLE.forEach((o) => {
      const c = d3.rollup(o.pubs, (v) => v.length, (p) => p.line);
      o.line = [...c].sort((a, b) => b[1] - a[1])[0][0];
      o.years = d3.extent(o.pubs, (p) => p.year);
    });
  }

  // ---------- timeline ----------
  let TL = {};
  function initTimeline() {
    const svg = d3.select('#timeline');
    const ro = new ResizeObserver(() => drawTimeline(svg));
    ro.observe(svg.node());
  }
  function drawTimeline(svg) {
    const node = svg.node(), W = node.clientWidth, H = node.clientHeight;
    if (!W) return;
    svg.attr('viewBox', `0 0 ${W} ${H}`).selectAll('*').remove();
    const m = { l: 24, r: 24, t: 78, b: 34 };
    const x = d3.scaleLinear([2000.3, 2027], [m.l, W - m.r]);
    const lanes = SITE.lines.map((l) => l.id);
    const y = d3.scalePoint(lanes, [m.t + 26, H - m.b - 22]).padding(0.2);
    const wob = (id, t) => Math.sin(t * 0.9 + LINE[id].order * 1.7) * 5 + Math.sin(t * 0.37 + LINE[id].order) * 4;
    const cy = (id, t) => y(id) + wob(id, t);

    // eras
    const g = svg.append('g');
    SITE.eras.forEach((e, i) => {
      const x0 = x(Math.max(e.from, 2000.3)), x1 = x(Math.min(e.to, 2027));
      g.append('rect').attr('x', x0).attr('y', 0).attr('width', x1 - x0).attr('height', H - m.b + 4).attr('fill', i % 2 ? '#ffffff' : '#000000').attr('opacity', i % 2 ? 0.025 : 0.12);
      g.append('text').attr('class', 'era-label').attr('x', x0 + 10).attr('y', 24).text(e.place);
      if (x1 - x0 > 150) g.append('text').attr('class', 'era-sub').attr('x', x0 + 10).attr('y', 40).text(e.label);
    });
    // milestones
    const ms = svg.append('g').attr('class', 'ms');
    SITE.milestones.forEach((s) => {
      ms.append('line').attr('x1', x(s.year)).attr('x2', x(s.year)).attr('y1', 50).attr('y2', H - m.b).attr('stroke', '#b9e35c').attr('stroke-opacity', .18).attr('stroke-dasharray', '2 4');
      ms.append('circle').attr('cx', x(s.year)).attr('cy', 56).attr('r', 3).attr('fill', '#b9e35c');
      ms.append('text').attr('x', x(s.year) + 6).attr('y', 60).text(s.text);
    });
    // chapter band
    TL.band = svg.append('rect').attr('y', 46).attr('height', H - m.b - 46).attr('fill', '#b9e35c').attr('opacity', 0).attr('rx', 6);
    // years
    const step = W < 1100 ? 5 : 2;
    const ya = svg.append('g');
    for (let yr = 2001; yr <= 2026; yr++) {
      if ((yr - 2001) % step && yr !== 2026) continue;
      ya.append('text').attr('class', 'yr').attr('x', x(yr + .5)).attr('y', H - 12).attr('text-anchor', 'middle').text(yr);
    }

    // strands
    const strands = svg.append('g');
    const area = d3.area().curve(d3.curveBasis).x((d) => x(d.t)).y0((d) => d.c - d.w / 2).y1((d) => d.c + d.w / 2);
    const births = {};
    // Each strand is one continuous line. The shaded band behind it swells where papers cluster
    // and narrows to almost nothing in quiet years; after a line's last paper it fades out.
    const NOW = 2026.9;
    const line = d3.line().curve(d3.curveBasis).x((d) => x(d.t)).y((d) => d.c);
    const smax = d3.max(SITE.lines, (l) => d3.max([...d3.rollup(PUBS.filter((p) => p.line === l.id), (v) => v.length, (p) => p.year).values()]));
    SITE.lines.forEach((l) => {
      const ts = PUBS.filter((p) => p.line === l.id).map(frac);
      const start = d3.min(ts) - .5, last = d3.max(ts);
      const end = last > 2025.5 ? NOW : Math.min(NOW, last + 2.6);
      births[l.id] = start;
      const pts = [];
      for (let t = start; t <= end + 1e-6; t += .125) {
        let s = 0;
        ts.forEach((u) => { s += Math.exp(-((t - u) ** 2) / (2 * .6 ** 2)); });
        pts.push({ t, c: cy(l.id, t), w: 1 + 42 * Math.min(1, s / smax) ** .7 });
      }
      const fades = end < NOW;
      let stroke = l.color, fill = l.color;
      if (fades) {
        const gid = `fade-${l.id}`, f0 = (x(last + .3) - x(start)) / (x(end) - x(start));
        const grad = svg.append('defs').append('linearGradient').attr('id', gid).attr('gradientUnits', 'userSpaceOnUse').attr('x1', x(start)).attr('x2', x(end)).attr('y1', 0).attr('y2', 0);
        grad.append('stop').attr('offset', Math.max(0, Math.min(1, f0))).attr('stop-color', l.color).attr('stop-opacity', 1);
        grad.append('stop').attr('offset', 1).attr('stop-color', l.color).attr('stop-opacity', 0);
        stroke = fill = `url(#${gid})`;
      }
      const gs = strands.append('g').attr('class', 'strand').attr('data-line', l.id);
      if (l.parent) {
        const t0 = Math.max(start - 1.4, births[l.parent] ?? 2000.5);
        const x0 = x(t0), y0 = cy(l.parent, t0), x1 = x(start + .3), y1 = cy(l.id, start + .3);
        gs.append('path').attr('d', `M${x0},${y0} C${(x0 + x1) / 2},${y0} ${(x0 + x1) / 2},${y1} ${x1},${y1}`).attr('fill', 'none').attr('stroke', l.color).attr('stroke-width', 2).attr('stroke-opacity', .6);
      }
      gs.append('path').attr('d', area(pts)).attr('fill', fill).attr('fill-opacity', .26);
      gs.append('path').attr('d', line(pts)).attr('fill', 'none').attr('stroke', stroke).attr('stroke-opacity', .75).attr('stroke-width', 1.8);
      pts.filter((p, k) => k % 9 === 4 && p.w > 12).forEach((p) => {
        const dir = Math.round(p.t * 3) % 2 ? 1 : -1, len = p.w / 2 + 6;
        gs.append('path').attr('d', `M${x(p.t)},${p.c} q${len * .4},${dir * len * .5} ${len},${dir * len}`).attr('fill', 'none').attr('stroke', l.color).attr('stroke-opacity', .3);
      });
    });

    // paper dots, laid out as a beeswarm around each strand
    const nodes = PUBS.map((p) => ({ p, tx: x(frac(p)), ty: cy(p.line, frac(p)), r: p.highlight ? 7 : 4.6 }));
    nodes.forEach((n) => { n.x = n.tx; n.y = n.ty; });
    const sim = d3.forceSimulation(nodes).force('x', d3.forceX((d) => d.tx).strength(.5)).force('y', d3.forceY((d) => d.ty).strength(.18)).force('c', d3.forceCollide((d) => d.r + 1.4)).stop();
    for (let i = 0; i < 160; i++) sim.tick();
    const dots = svg.append('g').selectAll('g').data(nodes).join('g').attr('class', 'pub').attr('transform', (d) => `translate(${d.x},${d.y})`).attr('tabindex', 0).attr('role', 'button').attr('aria-label', (d) => d.p.title);
    dots.filter((d) => d.p.highlight).append('circle').attr('r', (d) => d.r + 4).attr('fill', 'none').attr('stroke', (d) => LINE[d.p.line].color).attr('stroke-opacity', .5);
    dots.append('circle').attr('r', (d) => d.r)
      .attr('fill', (d) => (d.p.role === 'co' ? '#17130f' : LINE[d.p.line].color))
      .attr('stroke', (d) => LINE[d.p.line].color).attr('stroke-width', 1.6);
    dots.on('mouseenter', (e, d) => showTip(e, tipHtml(d.p))).on('mousemove', moveTip).on('mouseleave', hideTip)
      .on('click', (e, d) => { hideTip(); openDrawer(d.p); })
      .on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(d.p); } });

    // line labels at the start of each strand
    const lab = svg.append('g');
    SITE.lines.forEach((l) => {
      const t = births[l.id] + .1;
      lab.append('text').attr('class', 'lane-label').attr('x', Math.max(m.l, x(t) - 4)).attr('y', cy(l.id, t) - 16).attr('fill', l.color).text(l.short);
    });
    // dot key, lower left
    const key = lab.append('g').attr('transform', `translate(${m.l + 12},${H - m.b - 52})`);
    key.append('circle').attr('cx', 6).attr('cy', 0).attr('r', 4.6).attr('fill', '#b9ad9c').attr('stroke', '#b9ad9c');
    key.append('text').attr('class', 'era-sub').attr('x', 18).attr('y', 4).text('senior or first author');
    key.append('circle').attr('cx', 6).attr('cy', 16).attr('r', 4.6).attr('fill', '#17130f').attr('stroke', '#b9ad9c').attr('stroke-width', 1.6);
    key.append('text').attr('class', 'era-sub').attr('x', 18).attr('y', 20).text('co-author');
    key.append('circle').attr('cx', 6).attr('cy', 33).attr('r', 6).attr('fill', '#b9ad9c');
    key.append('circle').attr('cx', 6).attr('cy', 33).attr('r', 9).attr('fill', 'none').attr('stroke', '#b9ad9c').attr('stroke-opacity', .5);
    key.append('text').attr('class', 'era-sub').attr('x', 22).attr('y', 37).text('key paper');

    TL = { ...TL, x, dots, strands };
    applyFilter();
    setBand(state.band);
  }
  function setBand(c) {
    state.band = c;
    if (!TL.band || !TL.x) return;
    if (!c) { TL.band.transition().duration(200).attr('opacity', 0); return; }
    TL.band.attr('x', TL.x(c.from)).attr('width', TL.x(c.to + 1) - TL.x(c.from)).transition().duration(200).attr('opacity', .08);
  }

  // ---------- lines ----------
  function renderLines() {
    const years = d3.range(2001, 2027);
    $('#line-cards').innerHTML = SITE.lines.map((l) => {
      const ps = PUBS.filter((p) => p.line === l.id);
      const c = d3.rollup(ps, (v) => v.length, (p) => p.year), mx = d3.max([...c.values()]);
      const span = d3.extent(ps, (p) => p.year);
      const key = ps.filter((p) => p.highlight).slice(-3);
      const pick = key.length ? key : ps.slice(-2);
      return `<article class="line" style="--c:${l.color}">
        <h3>${esc(l.name)}</h3>
        <div class="meta">${ps.length} papers · ${span[0]}–${span[1]}</div>
        <div><div class="spark">${years.map((y) => `<i class="${c.get(y) ? '' : 'z'}" style="height:${c.get(y) ? (c.get(y) / mx) * 100 : 4}%" title="${y}: ${c.get(y) || 0}"></i>`).join('')}</div>
        <div class="spark-axis"><span>2001</span><span>2026</span></div></div>
        <p>${esc(l.text)}</p>
        <div class="chips">${pick.map((p) => `<button class="chip" data-id="${esc(p.id)}">${p.year} · ${esc(p.title.length > 70 ? p.title.slice(0, 68) + '…' : p.title)}</button>`).join('')}</div>
        <button class="go" data-line="${l.id}">Show all ${ps.length} in the list</button>
      </article>`;
    }).join('');
  }

  // ---------- topic map ----------
  const GROUPS = {
    line: { label: 'Research line', key: (p) => LINE[p.line].short, order: () => SITE.lines.map((l) => l.short) },
    microbe: { label: 'Microbe', key: (p) => p.microbe },
    host: { label: 'Host plant', key: (p) => p.host },
    kind: { label: 'Article type', key: (p) => p.kind },
    decade: { label: 'Decade', key: (p) => `${Math.floor(p.year / 10) * 10}s` },
    role: { label: 'Role', key: (p) => ({ last: 'Senior author', first: 'First author', co: 'Co-author' }[p.role]) },
  };
  let MAP = {};
  function initMap() {
    $('#arrange').innerHTML = Object.entries(GROUPS).map(([k, g]) => `<button data-g="${k}" aria-pressed="${k === state.group}">${g.label}</button>`).join('');
    const svg = d3.select('#topicmap');
    const nodes = PUBS.map((p) => ({ p, r: p.highlight ? 15 : 11 }));
    const gLabels = svg.append('g'), gNodes = svg.append('g');
    const sel = gNodes.selectAll('g').data(nodes).join('g').attr('class', 'node').attr('tabindex', 0).attr('role', 'button').attr('aria-label', (d) => d.p.title);
    sel.append('circle').attr('r', (d) => d.r).attr('fill', (d) => LINE[d.p.line].color).attr('fill-opacity', .3).attr('stroke', (d) => LINE[d.p.line].color).attr('stroke-width', 1.5);
    sel.append('circle').attr('r', (d) => d.r * .35).attr('cx', (d) => (((+d.p.id) % 7) - 3) * .6).attr('cy', (d) => (((+d.p.id) % 5) - 2) * .6).attr('fill', (d) => LINE[d.p.line].color);
    sel.on('mouseenter', (e, d) => showTip(e, tipHtml(d.p))).on('mousemove', moveTip).on('mouseleave', hideTip)
      .on('click', (e, d) => { if (e.defaultPrevented) return; hideTip(); openDrawer(d.p); })
      .on('keydown', (e, d) => { if (e.key === 'Enter') openDrawer(d.p); });
    const sim = d3.forceSimulation(nodes).force('c', d3.forceCollide((d) => d.r + 1.5)).alphaDecay(.03)
      .on('tick', () => sel.attr('transform', (d) => `translate(${d.x},${d.y})`));
    sel.call(d3.drag()
      .on('start', (e, d) => { if (!e.active) sim.alphaTarget(.25).restart(); d.fx = d.x; d.fy = d.y; hideTip(); })
      .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));
    MAP = { svg, nodes, sel, sim, gLabels };
    const ro = new ResizeObserver(() => layoutMap());
    ro.observe(svg.node());
  }
  function layoutMap() {
    const { svg, nodes, sim, gLabels } = MAP;
    const W = svg.node().clientWidth, H = svg.node().clientHeight;
    if (!W) return;
    svg.attr('viewBox', `0 0 ${W} ${H}`);
    const s = W < 600 ? .62 : 1;
    nodes.forEach((n) => (n.rs = n.r * s));
    MAP.sel.selectAll('circle').attr('r', function (d, i) { return this.nextSibling ? d.rs : d.rs * .35; });
    sim.force('c', d3.forceCollide((d) => d.rs + 1.5));
    const G = GROUPS[state.group];
    const counts = d3.rollup(PUBS, (v) => v.length, G.key);
    let keys = G.order ? G.order() : [...counts.keys()].sort((a, b) => (a.startsWith('Other') ? 1 : b.startsWith('Other') ? -1 : counts.get(b) - counts.get(a)));
    keys = keys.filter((k) => counts.has(k));
    const cols = W < 600 ? Math.min(2, keys.length) : Math.max(1, Math.min(keys.length, Math.round(Math.sqrt(keys.length * W / H))));
    const rows = Math.ceil(keys.length / cols);
    const cw = W / cols, ch = H / rows;
    const centre = new Map(keys.map((k, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, keys.length - row * cols);
      const off = (W - inRow * cw) / 2;
      return [k, [off + cw * ((i % cols) + .5), ch * (row + .5) + 14]];
    }));
    nodes.forEach((n) => { if (n.x == null) { const c = centre.get(G.key(n.p)); n.x = c[0] + (Math.random() - .5) * 40; n.y = c[1] + (Math.random() - .5) * 40; } });
    sim.force('x', d3.forceX((d) => centre.get(G.key(d.p))[0]).strength(.12))
      .force('y', d3.forceY((d) => centre.get(G.key(d.p))[1]).strength(.12))
      .alpha(.9).restart();
    gLabels.selectAll('*').remove();
    keys.forEach((k) => {
      const [cx, cy] = centre.get(k), rad = (Math.sqrt(counts.get(k)) * 13 + 10) * s;
      const t = gLabels.append('text').attr('class', 'cl').attr('x', cx).attr('y', Math.max(20, cy - rad - 10));
      t.append('tspan').text(k);
      t.append('tspan').attr('class', 'n').attr('dx', 6).text(counts.get(k));
    });
  }

  // ---------- network ----------
  let NET = {};
  function initNetwork() {
    const svg = d3.select('#network');
    NET.svg = svg;
    const ro = new ResizeObserver(() => drawNetwork());
    ro.observe(svg.node());
    renderPanel();
  }
  function drawNetwork() {
    const svg = NET.svg, W = svg.node().clientWidth, H = svg.node().clientHeight;
    if (!W) return;
    if (NET.sim) NET.sim.stop();
    svg.attr('viewBox', `0 0 ${W} ${H}`).selectAll('*').remove();
    const people = [...PEOPLE.values()].filter((o) => o.small.length >= state.minShared);
    const names = new Set(people.map((o) => o.name));
    const me = { id: 'me', name: 'Sebastian Schornack', me: true, n: 30, fx: W / 2, fy: H / 2 };
    const nodes = [me, ...people.map((o) => ({ id: o.name, name: o.name, n: o.small.length, o }))];
    const links = people.map((o) => ({ source: 'me', target: o.name, w: o.small.length, me: true }));
    const maxW = d3.max(links, (l) => l.w) || 1, R0 = Math.max(130, Math.min(W, H) * .44);
    const pair = new Map();
    PUBS.filter((p) => p.authors.length <= BIG).forEach((p) => {
      const a = p.authors.filter((x) => names.has(x));
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const k = a[i] < a[j] ? a[i] + '|' + a[j] : a[j] + '|' + a[i]; pair.set(k, (pair.get(k) || 0) + 1); }
    });
    pair.forEach((v, k) => { if (v >= 2) { const [s, t] = k.split('|'); links.push({ source: s, target: t, w: v }); } });
    const rad = (d) => (d.me ? (W < 600 ? 16 : 22) : (W < 600 ? 3 : 4) + Math.sqrt(d.n) * (W < 600 ? 2.4 : 3.2));
    const gl = svg.append('g'), gn = svg.append('g');
    const ls = gl.selectAll('line').data(links).join('line').attr('stroke-width', (d) => (d.me ? Math.min(5, .6 + d.w * .25) : .6)).attr('stroke-opacity', (d) => (d.me ? .5 : .3));
    const ns = gn.selectAll('g').data(nodes).join('g').attr('class', (d) => (d.me ? 'me' : 'pn')).attr('tabindex', (d) => (d.me ? null : 0)).attr('role', (d) => (d.me ? null : 'button')).attr('aria-label', (d) => d.name);
    ns.append('circle').attr('r', rad).attr('fill', (d) => (d.me ? '#f3ede3' : LINE[d.o.line].color)).attr('fill-opacity', (d) => (d.me ? 1 : .85)).attr('stroke', '#17130f').attr('stroke-width', 1.5);
    const labelMin = W < 600 ? (people.length > 40 ? 9 : 4) : people.length > 80 ? 5 : people.length > 40 ? 4 : 1;
    ns.filter((d) => d.me || d.n >= labelMin).append('text').attr('text-anchor', 'middle').attr('dy', (d) => (d.me ? 40 : -rad(d) - 4)).text((d) => (d.me ? 'Sebastian Schornack' : d.name.replace(/^(\S+)( \S+)* (\S+)$/, (m0, f, mid, l) => `${f} ${l}`)));
    ns.filter((d) => !d.me)
      .on('mouseenter', (e, d) => showTip(e, `<b>${esc(d.name)}</b><span>${d.o.pubs.length} shared paper${d.o.pubs.length > 1 ? 's' : ''} · ${d.o.years[0]}${d.o.years[1] !== d.o.years[0] ? '–' + d.o.years[1] : ''}</span>`))
      .on('mousemove', moveTip).on('mouseleave', hideTip)
      .on('click', (e, d) => { if (e.defaultPrevented) return; hideTip(); selectPerson(d.name); })
      .on('keydown', (e, d) => { if (e.key === 'Enter') selectPerson(d.name); });
    const sim = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d) => d.id).distance((d) => (d.me ? R0 * (1 - .45 * Math.sqrt(d.w / maxW)) : 40)).strength((d) => (d.me ? .5 : .05)))
      .force('charge', d3.forceManyBody().strength(-90))
      .force('collide', d3.forceCollide((d) => rad(d) + 3))
      .force('x', d3.forceX(W / 2).strength(.03)).force('y', d3.forceY(H / 2).strength(.05))
      .on('tick', () => {
        nodes.forEach((d) => { const r = rad(d) + 4; d.x = Math.max(r, Math.min(W - r, d.x)); d.y = Math.max(r + 14, Math.min(H - r, d.y)); });
        ls.attr('x1', (d) => d.source.x).attr('y1', (d) => d.source.y).attr('x2', (d) => d.target.x).attr('y2', (d) => d.target.y);
        ns.attr('transform', (d) => `translate(${d.x},${d.y})`);
      });
    ns.filter((d) => !d.me).call(d3.drag()
      .on('start', (e, d) => { if (!e.active) sim.alphaTarget(.2).restart(); d.fx = d.x; d.fy = d.y; hideTip(); })
      .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));
    NET = { ...NET, sim, ns, ls };
    highlightPerson();
  }
  function highlightPerson() {
    if (!NET.ns) return;
    const sel = state.person;
    if (!sel) { NET.ns.classed('dim', false); NET.ls.classed('dim', false); return; }
    const near = new Set([sel, 'me']);
    NET.ls.each((d) => { if (d.source.id === sel) near.add(d.target.id); if (d.target.id === sel) near.add(d.source.id); });
    NET.ns.classed('dim', (d) => !d.me && !near.has(d.id));
    NET.ls.classed('dim', (d) => !(d.source.id === sel || d.target.id === sel));
  }
  function selectPerson(name) { state.person = name; highlightPerson(); renderPanel(); }
  function renderPanel() {
    const el = $('#person-panel');
    if (state.person && PEOPLE.has(state.person)) {
      const o = PEOPLE.get(state.person);
      const byLine = d3.rollup(o.pubs, (v) => v.length, (p) => p.line);
      el.innerHTML = `<button class="back" id="pp-back">← All collaborators</button>
        <h3>${esc(o.name)}</h3>
        <p class="lede" style="margin-top:6px;font-size:15px">${o.pubs.length} paper${o.pubs.length > 1 ? 's' : ''} together, ${o.years[0]}${o.years[1] !== o.years[0] ? '–' + o.years[1] : ''}</p>
        <p style="margin-top:10px;font-size:14px">${[...byLine].sort((a, b) => b[1] - a[1]).map(([l, n]) => `<span style="white-space:nowrap;margin-right:12px"><i class="dot" style="background:${LINE[l].color}"></i>${esc(LINE[l].short)} ${n}</span>`).join('')}</p>
        <ul class="plist">${[...o.pubs].reverse().map((p) => `<li><button data-id="${esc(p.id)}"><span class="y">${p.year}</span><span><i class="dot" style="background:${LINE[p.line].color}"></i>${esc(p.title)}</span></button></li>`).join('')}</ul>`;
      $('#pp-back').onclick = () => selectPerson(null);
    } else {
      const top = [...PEOPLE.values()].sort((a, b) => b.pubs.length - a.pubs.length).slice(0, 18);
      const mx = top[0].pubs.length;
      el.innerHTML = `<h3>Most frequent co-authors</h3>
        <div class="rows">${top.map((o) => `<button class="row" data-person="${esc(o.name)}"><span class="nm">${esc(o.name)}</span><span><span class="bar" style="display:block;width:${(o.pubs.length / mx) * 100}%;background:${LINE[o.line].color}"></span></span><span class="n">${o.pubs.length}</span></button>`).join('')}</div>
        <p class="hint" style="margin-top:14px">Bar colour shows the research line you most often shared.</p>`;
    }
  }

  // ---------- library ----------
  function shortAuthors(a) {
    const fmt = (n) => (isMe(n) ? `<b>${esc(n)}</b>` : esc(n));
    if (a.length <= 8) return a.map(fmt).join(', ');
    const i = a.findIndex(isMe);
    const keep = new Set([0, 1, 2, a.length - 1, i]);
    let out = [], gap = false;
    a.forEach((n, j) => { if (keep.has(j)) { out.push(fmt(n)); gap = false; } else if (!gap) { out.push('…'); gap = true; } });
    return out.join(', ') + ` <span>(${a.length} authors)</span>`;
  }
  const thumb = (p) => (p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : specimen(p, LINE[p.line].color));
  function libList() { return PUBS.filter((p) => matches(p) && (!state.libLines.size || state.libLines.has(p.line))).sort((a, b) => frac(b) - frac(a)); }
  function renderLibrary() {
    $('#lib-filters').innerHTML = SITE.lines.map((l) => `<button data-line="${l.id}" style="--c:${l.color}" aria-pressed="${state.libLines.has(l.id)}"><i class="dot" style="background:${l.color}"></i>${esc(l.short)}</button>`).join('');
    const list = libList();
    $('#lib-lede').textContent = list.length === PUBS.length ? `All ${PUBS.length} papers, newest first. Click any paper for the abstract, authors and links.` : `Showing ${list.length} of ${PUBS.length} papers. Clear the search or filters to see all.`;
    if (!list.length) { $('#lib-list').innerHTML = '<p class="empty">No papers match.</p>'; return; }
    const years = d3.groups(list, (p) => p.year);
    $('#lib-list').innerHTML = years.map(([y, ps]) => `<div class="year-group"><h3>${y}</h3><div class="entries">${ps.map((p) => `
      <button class="entry" data-id="${esc(p.id)}" style="--c:${LINE[p.line].color}">
        <span class="thumb">${thumb(p)}</span>
        <span><h4>${esc(p.title)}</h4>
        <div class="au">${shortAuthors(p.authors)}</div>
        <div class="jr"><i>${esc(p.journal)}</i> ${p.year}<span class="tag">${esc(LINE[p.line].short)}</span>${p.kind !== 'Research article' ? `<span class="tag" style="--c:#b9ad9c">${esc(p.kind)}</span>` : ''}</div></span>
      </button>`).join('')}</div></div>`).join('');
  }
  addEventListener('claude:export', (e) => e.detail.setRows('#lib-list', libList().map((p) => ({ Year: p.year, Title: p.title, Authors: p.authors.join(', '), Journal: p.journal, 'Research line': LINE[p.line].name, DOI: p.doi ? 'https://doi.org/' + p.doi : '', PubMed: 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/' }))));

  // ---------- drawer ----------
  let current = null;
  function openDrawer(p) {
    current = p;
    const l = LINE[p.line], d = $('#drawer');
    const art = p.image ? `<img src="${esc(p.image)}" alt="Figure from the paper">` : specimen(p, l.color);
    const cap = p.image ? (p.imageCredit ? esc(p.imageCredit) : 'Figure') : `Illustration · ${esc(l.short)}`;
    const role = { last: 'Senior author', first: 'First author', co: 'Co-author' }[p.role];
    d.style.setProperty('--c', l.color);
    d.innerHTML = `<div class="dnav"><button id="d-prev">← Earlier</button><button id="d-close" aria-label="Close">Close ✕</button><button id="d-next">Later →</button></div>
      <figure class="art" style="margin:0">${art}<figcaption>${cap}</figcaption></figure>
      <div class="body">
        <div><span class="tag" style="margin:0">${esc(l.name)}</span>${p.kind !== 'Research article' ? `<span class="tag" style="--c:#b9ad9c">${esc(p.kind)}</span>` : ''}</div>
        <h2>${esc(p.title)}</h2>
        <div class="jr"><i>${esc(p.journal)}</i> · ${esc(p.month || '')} ${p.year} · ${role}</div>
        ${p.highlight ? `<p class="hl">${esc(p.highlight)}</p>` : ''}
        ${p.abstract ? `<details ${p.highlight ? '' : 'open'}><summary>Abstract</summary><p class="abs">${esc(p.abstract)}</p></details>` : ''}
        <div><div class="hint" style="margin-bottom:8px">Authors · click a co-author to see your shared work</div>
        <div class="authors">${p.authors.map((a) => `<button class="${isMe(a) ? 'me' : ''}" data-person="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>
        <div class="out">
          ${p.doi ? `<a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">Read the paper (DOI)</a>` : ''}
          <a href="https://pubmed.ncbi.nlm.nih.gov/${esc(p.pmid)}/" target="_blank" rel="noopener">PubMed</a>
          ${p.pmcid ? `<a href="https://europepmc.org/article/PMC/${esc(p.pmcid)}" target="_blank" rel="noopener">Free full text and figures</a>` : ''}
        </div>
      </div>`;
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); $('#scrim').classList.add('open');
    d.scrollTop = 0;
    $('#d-close').onclick = closeDrawer;
    $('#d-prev').onclick = () => step(-1);
    $('#d-next').onclick = () => step(1);
    $('#d-close').focus({ preventScroll: true });
  }
  function step(k) {
    const list = PUBS.filter(matches);
    const i = list.indexOf(current);
    const n = list[(i + k + list.length) % list.length] || PUBS[(PUBS.indexOf(current) + k + PUBS.length) % PUBS.length];
    openDrawer(n);
  }
  function closeDrawer() { $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#scrim').classList.remove('open'); }

  // ---------- filtering across views ----------
  function applyFilter() {
    if (TL.dots) {
      TL.dots.classed('dim', (d) => !matches(d.p));
    }
    if (MAP.sel) MAP.sel.classed('dim', (d) => !matches(d.p));
  }

  function bindControls() {
    let t;
    $('#q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim().toLowerCase(); applyFilter(); renderLibrary(); }, 120); });
    [['#r-all', 'all'], ['#r-lab', 'lab'], ['#r-hl', 'hl']].forEach(([id, s]) => $(id).addEventListener('click', () => {
      state.scope = s;
      ['#r-all', '#r-lab', '#r-hl'].forEach((b) => $(b).setAttribute('aria-pressed', b === id));
      applyFilter(); renderLibrary();
    }));
    $('#chapters').addEventListener('mouseover', (e) => { const b = e.target.closest('.chapter'); if (b) setBand(SITE.chapters[b.dataset.i]); });
    $('#chapters').addEventListener('focusin', (e) => { const b = e.target.closest('.chapter'); if (b) setBand(SITE.chapters[b.dataset.i]); });
    $('#chapters').addEventListener('mouseleave', () => setBand(null));
    $('#chapters').addEventListener('click', (e) => { const b = e.target.closest('.chapter'); if (!b) return; setBand(SITE.chapters[b.dataset.i]); $('#timeline-view').scrollIntoView(); });
    $('#arrange').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.group = b.dataset.g;
      $('#arrange').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      layoutMap();
    });
    $('#minShared').addEventListener('input', (e) => { state.minShared = +e.target.value; $('#minSharedV').textContent = e.target.value; drawNetwork(); });
    $('#lib-filters').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const id = b.dataset.line; state.libLines.has(id) ? state.libLines.delete(id) : state.libLines.add(id);
      renderLibrary();
    });
    // delegated opens
    document.addEventListener('click', (e) => {
      const go = e.target.closest('.line .go');
      if (go) { state.libLines = new Set([go.dataset.line]); renderLibrary(); $('#library').scrollIntoView(); return; }
      const idb = e.target.closest('[data-id]');
      if (idb && !idb.closest('svg')) { const p = PUBS.find((x) => x.id === idb.dataset.id); if (p) openDrawer(p); return; }
      const per = e.target.closest('[data-person]');
      if (per) {
        const name = per.dataset.person;
        if (isMe(name)) return;
        closeDrawer(); selectPerson(name); if (!per.closest('#person-panel')) $('#people').scrollIntoView();
      }
    });
    $('#scrim').addEventListener('click', closeDrawer);
    addEventListener('keydown', (e) => {
      if (!$('#drawer').classList.contains('open')) return;
      if (e.key === 'Escape') closeDrawer();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    // nav highlight
    const links = [...document.querySelectorAll('nav.main a')];
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
    ['timeline-view', 'lines', 'map', 'people', 'library', 'about'].forEach((id) => io.observe(document.getElementById(id)));
  }
}
