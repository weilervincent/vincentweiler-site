// Gallery page: every project still in its original format, justified rows of near-equal height,
// a small "Sort by" filter, and a full-screen slideshow per project on click.
(function () {
	const root = document.getElementById('gal');
	if (!root) return;
	const GAP = 4;
	let DATA = [], filter = 'all';
	const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
	const list = root.querySelector('.gal-list');

	fetch('/gallery/photos.json').then((r) => r.json()).then((d) => { DATA = d; build(); layout(); }).catch(() => { list.textContent = ''; });

	// ---------------------------------------------------------------- sort by
	root.querySelector('.gal-sort').addEventListener('click', (e) => {
		const b = e.target.closest('button'); if (!b) return;
		filter = b.dataset.s;
		root.querySelectorAll('.gal-sort button').forEach((x) => x.classList.toggle('on', x === b));
		build(); layout();
	});

	function visible() { return DATA.map((g, i) => ({ g, i })).filter(({ g }) => filter === 'all' || g.section === filter); }
	function build() {
		list.innerHTML = visible().map(({ g, i }) => `<section class="gal-p"><div class="gal-h"><div><a class="gal-t" href="/${esc(g.slug)}/"><b>${esc(g.title)}</b></a>${g.featuring && g.featuring.length ? `<i> with ${esc(g.featuring.join(', '))}</i>` : ''}</div><span>${esc(g.credits)}</span></div><div class="gal-rows" data-g="${i}"></div></section>`).join('');
	}

	// ---------------------------------------------------------------- layout
	function layout() {
		const first = list.querySelector('.gal-rows'); if (!first) return;
		const W = first.clientWidth;
		const target = W < 700 ? Math.max(80, W * 0.27) : Math.min(190, Math.max(130, W * 0.115));
		const hOf = (r) => (W - GAP * (r.length - 1)) / r.reduce((s, it) => s + it.w / it.h, 0);
		list.querySelectorAll('.gal-rows').forEach((box) => {
			const gi = +box.dataset.g, grp = DATA[gi], rows = grp.cols && W >= 700 ? fixed(grp.items, grp.cols) : split(grp.items, W / target);
			let html = '', n = 0;
			const img = (it, h) => `<img loading="lazy" decoding="async" src="${it.m}" data-g="${gi}" data-n="${n++}" style="width:${(h * it.w / it.h).toFixed(2)}px;height:${h.toFixed(2)}px" alt="${esc(it.alt || grp.title + ' — ' + grp.credits)}">`;
			rows.forEach((r) => { const h = Math.floor(hOf(r) * 100) / 100; html += '<div class="gal-row">' + r.map((it) => img(it, h)).join('') + '</div>'; });
			box.innerHTML = html;
		});
	}
	// Every row is a full row: the number of rows is chosen from the screen width and the project's
	// formats (never a photo alone on its row), the photos are shared out evenly between the rows (7 → 4 + 3, never 6 + 1),
	// then each row is stretched to the full width. No photo is ever left alone at the end of a project.
	// A project can ask for a set number of photos per row on computer screens ("cols" in photos.json),
	// e.g. 4:3 frames that look too small at 6 per row. The photos are still shared out evenly.
	function fixed(items, cols) {
		const n = items.length, k = Math.max(1, Math.round(n / cols)), base = Math.floor(n / k), extra = n % k, rows = [];
		for (let r = 0, i = 0; r < k; r++) { const c = base + (r < extra ? 1 : 0); rows.push(items.slice(i, i + c)); i += c; }
		return rows;
	}
	function split(items, perRow) {
		const n = items.length, total = items.reduce((s, it) => s + it.w / it.h, 0), kmax = Math.max(1, Math.floor(n / 2));
		// first choice: a number of rows that divides the photos exactly (same count on every row), if the rows stay near the target height
		let best = 0, bd = Infinity;
		for (let k = 1; k <= kmax; k++) { if (n % k) continue; const r = (perRow * k) / total; if (r >= 0.7 && r <= 1.45) { const d = Math.abs(k - total / perRow); if (d < bd) { bd = d; best = k; } } }
		const k = best || Math.min(Math.max(1, Math.round(total / perRow)), kmax), base = Math.floor(n / k), extra = n % k, rows = [];
		for (let r = 0, i = 0; r < k; r++) { const c = base + (r < extra ? 1 : 0); rows.push(items.slice(i, i + c)); i += c; }
		return rows;
	}
	let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(layout, 120); });

	// ---------------------------------------------------------------- full-screen slideshow
	const lb = document.createElement('div');
	lb.className = 'gal-lb';
	lb.innerHTML = '<button class="gal-x" aria-label="Close">Close</button><button class="gal-prev" aria-label="Previous"></button><img alt=""><button class="gal-next" aria-label="Next"></button><div class="gal-cap"></div>';
	document.body.appendChild(lb);
	const lbImg = lb.querySelector('img'), cap = lb.querySelector('.gal-cap');
	let cur = null, idx = 0;
	function show() {
		const it = cur.items[idx];
		lbImg.src = it.m; lbImg.alt = it.alt || cur.title;
		cap.innerHTML = `<b>${esc(cur.title)}</b> <span>${idx + 1} / ${cur.items.length}</span>`;
		const nx = cur.items[(idx + 1) % cur.items.length]; if (nx) { const p = new Image(); p.src = nx.m; }
	}
	function open(gi, n) { cur = DATA[gi]; idx = n; show(); lb.classList.add('on'); document.documentElement.style.overflow = 'hidden'; }
	function close() { lb.classList.remove('on'); lbImg.removeAttribute('src'); document.documentElement.style.overflow = ''; }
	const step = (d) => { idx = (idx + d + cur.items.length) % cur.items.length; show(); };
	list.addEventListener('click', (e) => { const im = e.target.closest('img[data-g]'); if (im) open(+im.dataset.g, +im.dataset.n); });
	lb.querySelector('.gal-prev').onclick = (e) => { e.stopPropagation(); step(-1); };
	lb.querySelector('.gal-next').onclick = (e) => { e.stopPropagation(); step(1); };
	lb.querySelector('.gal-x').onclick = close;
	lbImg.onclick = (e) => { e.stopPropagation(); step(1); };
	lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
	addEventListener('keydown', (e) => {
		if (!lb.classList.contains('on')) return;
		if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
	});
	let sx = null;
	lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
	lb.addEventListener('touchend', (e) => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); sx = null; });
})();
