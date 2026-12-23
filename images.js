(() => {
    const API_KEY = 'AIzaSyBGwO5z9MVT95evQq9IrHIuNjRQ9G0agts';
    const FOLDER_ID = document.body.dataset.folder;
    const ALT = document.body.dataset.alt || 'Photograph';
    const SORT = 'name';            
    const CACHE_MINUTES = 2;

    const grid = document.querySelector('.masonry');
    const lb = document.getElementById('lb');
    const lbImg = document.getElementById('lbImg');
    const lbCap = document.getElementById('lbCap');
    const lbCount = document.getElementById('lbCount');

    const say = (msg) => { grid.innerHTML = `<p class="g-status">${msg}</p>`; };
    const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');   /* "Pre - wedding" and "Pre-wedding" match */
    const urls = (id, w) => [
        `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`,
        `https://lh3.googleusercontent.com/d/${id}=w${w}`,
    ];

    /* the words slot disappears when it is empty */
    document.querySelectorAll('.cat-words').forEach((p) => { p.hidden = !p.textContent.trim(); });

    /* ---------- build the category bar from data-tabs ---------- */
    const nav = document.querySelector('.subnav');
    if (nav) {
        const labels = (nav.dataset.tabs || '').split('|').map((s) => s.trim()).filter(Boolean);
        nav.innerHTML =
            '<div class="subnav-tabs">' +
            ['All', ...labels].map((l, i) =>
                `<button type="button" class="subnav-tab${i ? '' : ' active'}" aria-pressed="${i === 0}"${i ? '' : ' data-sub="all"'}>${esc(l)}</button>`
            ).join('') +
            '</div><div class="subnav-tools">' +
            '<a class="subnav-back" href="./gallery.html">← <span class="sb-long">Go to </span>gallery</a>' +
            '<button type="button" class="theme-toggle"></button></div>';
    }

    /* ---------- dark / light mode ---------- */
    const toggle = document.querySelector('.theme-toggle');
    if (toggle) {
        const root = document.documentElement;
        const icon = (shape) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
        const sun = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
        const moon = icon('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>');
        const paint = () => {
            const light = root.dataset.theme === 'light';
            toggle.innerHTML = light ? moon : sun;
            toggle.setAttribute('aria-label', `Switch to ${light ? 'dark' : 'light'} mode`);
        };
        toggle.addEventListener('click', () => {
            root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
            try { localStorage.setItem('theme', root.dataset.theme); } catch { }
            paint();
        });
        paint();
    }
    const tabs = [...document.querySelectorAll('.subnav-tab')];

    if (!FOLDER_ID || API_KEY.startsWith('YOUR')) {
        say('Gallery not set up yet.');
        return;
    }

    /* ---------- get the photos from Drive ---------- */
    async function list(q, fields) {
        let out = [];
        let token = '';
        do {
            const p = new URLSearchParams({ q, fields: `nextPageToken,files(${fields})`, pageSize: 200, key: API_KEY });
            if (token) p.set('pageToken', token);
            const r = await fetch('https://www.googleapis.com/drive/v3/files?' + p);
            if (!r.ok) throw new Error('Drive API error ' + r.status);
            const d = await r.json();
            out = out.concat(d.files || []);
            token = d.nextPageToken || '';
        } while (token);
        return out;
    }

    async function load() {
        const cacheKey = 'gallery3:' + FOLDER_ID;
        try {
            const c = JSON.parse(sessionStorage.getItem(cacheKey));
            if (c && Date.now() - c.t < CACHE_MINUTES * 60000) return c.data;
        } catch { }

        const folders = await list(
            `'${FOLDER_ID}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
            'id,name'
        );

        const places = [{ id: FOLDER_ID }, ...folders];       /* the main folder plus each subfolder */
        const groups = await Promise.all(places.map((pl) =>
            list(
                `'${pl.id}' in parents and mimeType contains 'image/' and trashed = false`,
                'id,name,description,createdTime,imageMediaMetadata(width,height,rotation)'
            ).then((files) => files.map((f) => ({ ...f, folder: pl.id })))
        ));

        const files = groups.flat();
        files.sort(SORT === 'newest'
            ? (a, b) => (b.createdTime || '').localeCompare(a.createdTime || '')
            : (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

        const data = { folders, files };
        try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), data })); } catch { }
        return data;
    }

    /* ---------- state ---------- */
    let data = null;
    let items = [];
    let current = 0;
    let lastFocus = null;

    const keyOf = (tab) => (tab.dataset.sub === 'all' ? 'all' : slug(tab.textContent));

    function filesFor(key) {
        if (key === 'all') return data.files;
        const sub = data.folders.find((f) => slug(f.name) === key);
        return sub ? data.files.filter((f) => f.folder === sub.id) : [];
    }

    /* ---------- MASONRY GRID ---------- */
    function render(photos) {
        if (!photos.length) { items = []; say('Photos are coming soon.'); return; }

        grid.innerHTML = photos.map((f, i) => {
            const m = f.imageMediaMetadata || {};
            let w = m.width || 1600;
            let h = m.height || 1067;
            if (m.rotation === 1 || m.rotation === 3) [w, h] = [h, w];

            const [src, src2] = urls(f.id, 800);
            const [full, full2] = urls(f.id, 1800);
            const text = esc(f.description || '');

            return `<figure class="g-item-wrap"><button class="g-item" aria-label="Open photo ${i + 1}"><img src="${src}" data-alt-src="${src2}" data-full="${full}" data-full2="${full2}" data-cap="${text}" width="${w}" height="${h}" alt="${text || esc(ALT)}" loading="lazy" decoding="async"></button></figure>`;
        }).join('');

        const mine = (items = [...grid.querySelectorAll('.g-item')]);

        const drop = (btn) => {
            const i = items.indexOf(btn);
            if (mine !== items || i < 0) return;              /* ignore photos from a tab that was already replaced */
            btn.parentElement.remove();
            items.splice(i, 1);
            if (!items.length) say('The photos could not load. Please try again later.');
        };

        mine.forEach((btn) => {
            const img = btn.querySelector('img');
            const ok = () => img.classList.add('loaded');
            img.addEventListener('load', ok);
            img.addEventListener('error', () => {
                if (img.dataset.altSrc && !img.dataset.retried) {
                    img.dataset.retried = '1';
                    img.src = img.dataset.altSrc;
                    return;
                }
                drop(btn);
            });
            if (img.complete && img.naturalWidth) ok();
            btn.addEventListener('click', () => open(items.indexOf(btn)));   /* click a photo = open the lightbox */
        });
    }

    /* ---------- tabs ---------- */
    function select(tab) {
        tabs.forEach((t) => {
            const on = t === tab;
            t.classList.toggle('active', on);
            t.setAttribute('aria-pressed', on);
        });
        history.replaceState(null, '', '#' + keyOf(tab));     /* remembers the tab after a refresh */
        render(filesFor(keyOf(tab)));
    }

    tabs.forEach((t) => t.addEventListener('click', () => {
        if (!data) return;
        select(t);
        t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });   /* keeps the pressed tab in view on phones */
        if (nav && nav.getBoundingClientRect().top <= 1) {                              /* bar is stuck: bring the new photos to the top */
            window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - nav.offsetHeight, behavior: 'smooth' });
        }
    }));

    /* ---------- LIGHTBOX ---------- */
    const fullOf = (k) => items[(k + items.length) % items.length].querySelector('img').dataset.full;

    lbImg.addEventListener('load', () => lbImg.classList.add('ready'));
    lbImg.addEventListener('error', () => {
        const img = items[current] && items[current].querySelector('img');
        if (img && img.dataset.full2 && !lbImg.dataset.retried) {
            lbImg.dataset.retried = '1';
            lbImg.src = img.dataset.full2;
        }
    });

    function show(k) {
        const n = items.length;
        if (!n) return;
        current = (k + n) % n;
        const img = items[current].querySelector('img');
        lbImg.classList.remove('ready');
        lbImg.dataset.retried = '';
        lbImg.src = img.dataset.full;
        lbImg.alt = img.alt;
        lbCap.textContent = img.dataset.cap || '';
        lbCount.textContent = (current + 1) + ' / ' + n;
        [current + 1, current - 1].forEach((j) => { new Image().src = fullOf(j); });   /* preload neighbours */
    }

    function open(k) {
        lastFocus = document.activeElement;
        show(k);
        lb.classList.add('open');
        document.body.style.overflow = 'hidden';
        lb.querySelector('.lb-close').focus();
    }

    function close() {
        lb.classList.remove('open');
        document.body.style.overflow = '';
        if (lastFocus) lastFocus.focus();
    }

    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', () => show(current - 1));
    lb.querySelector('.lb-next').addEventListener('click', () => show(current + 1));

    lb.addEventListener('click', (e) => {
        if (e.target === lb || e.target.classList.contains('lb-stage')) close();
    });

    document.addEventListener('keydown', (e) => {
        if (!lb.classList.contains('open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowRight') show(current + 1);
        if (e.key === 'ArrowLeft') show(current - 1);
    });

    let startX = null;
    lb.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    lb.addEventListener('pointerup', (e) => {
        if (startX === null) return;
        const dx = e.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 50) show(dx < 0 ? current + 1 : current - 1);
    });

    /* ---------- start ---------- */
    load()
        .then((d) => {
            data = d;
            const first = tabs.find((t) => keyOf(t) === location.hash.slice(1)) || tabs[0];
            if (first) select(first); else render(data.files);
        })
        .catch((err) => {
            console.error(err);
            say('The gallery could not load. Please try again later.');
        });
})();