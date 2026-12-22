(() => {
    const API_KEY = 'https://drive.google.com/drive/folders/1O-p1d2dpnwZt7qGJsPng6UOo4C9pwLrA?usp=sharing';
    const FOLDER_ID = document.body.dataset.folder;
    const ALT = document.body.dataset.alt || 'Photograph';
    const ORDER = 'name_natural';       /* photos follow file-name order; use 'createdTime desc' for newest first */
    const CACHE_MINUTES = 2;            /* remembers the list briefly so repeat visits load faster */

    const grid = document.querySelector('.masonry');
    const lb = document.getElementById('lb');
    const lbImg = document.getElementById('lbImg');
    const lbCap = document.getElementById('lbCap');
    const lbCount = document.getElementById('lbCount');

    const say = (msg) => { grid.innerHTML = `<p class="g-status">${msg}</p>`; };
    const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /* two ways to ask Drive for a picture; the second is tried if the first fails */
    const urls = (id, w) => [
        `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`,
        `https://lh3.googleusercontent.com/d/${id}=w${w}`,
    ];

    if (!FOLDER_ID || API_KEY.startsWith('YOUR')) {
        say('Gallery not set up yet.');
        return;
    }

    /* ---------- get the list of photos from the Drive folder ---------- */
    async function listFiles() {
        const cacheKey = 'gallery:' + FOLDER_ID;
        try {
            const c = JSON.parse(sessionStorage.getItem(cacheKey));
            if (c && Date.now() - c.t < CACHE_MINUTES * 60000) return c.files;
        } catch { }

        let files = [];
        let token = '';
        do {
            const p = new URLSearchParams({
                q: `'${FOLDER_ID}' in parents and mimeType contains 'image/' and trashed = false`,
                fields: 'nextPageToken,files(id,name,description,imageMediaMetadata(width,height,rotation))',
                orderBy: ORDER,
                pageSize: 200,
                key: API_KEY,
            });
            if (token) p.set('pageToken', token);
            const r = await fetch('https://www.googleapis.com/drive/v3/files?' + p);
            if (!r.ok) throw new Error('Drive API error ' + r.status);
            const d = await r.json();
            files = files.concat(d.files || []);
            token = d.nextPageToken || '';
        } while (token);

        try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), files })); } catch { }
        return files;
    }

    listFiles()
        .then(start)
        .catch((err) => {
            console.error(err);
            say('The gallery could not load. Please try again later.');
        });

    function start(files) {
        if (!files.length) { say('Photos are coming soon.'); return; }

        /* ---------- build the grid ---------- */
        grid.innerHTML = files.map((f, i) => {
            const m = f.imageMediaMetadata || {};
            let w = m.width || 1600;
            let h = m.height || 1067;
            if (m.rotation === 1 || m.rotation === 3) [w, h] = [h, w];     /* phone photos stored sideways */

            const [src, src2] = urls(f.id, 800);
            const [full, full2] = urls(f.id, 1800);
            const text = esc(f.description || '');

            return `<figure class="g-item-wrap"><button class="g-item" aria-label="Open photo ${i + 1}"><img src="${src}" data-alt-src="${src2}" data-full="${full}" data-full2="${full2}" data-cap="${text}" width="${w}" height="${h}" alt="${text || esc(ALT)}" loading="lazy" decoding="async"></button></figure>`;
        }).join('');

        const items = [...grid.querySelectorAll('.g-item')];
        let current = 0;
        let lastFocus = null;

        /* remove a photo that cannot load, from both the grid and the lightbox */
        const drop = (btn) => {
            btn.parentElement.remove();
            items.splice(items.indexOf(btn), 1);
            if (!items.length) say('The photos could not load. Please try again later.');
        };

        items.forEach((btn) => {
            const img = btn.querySelector('img');
            const ok = () => img.classList.add('loaded');
            img.addEventListener('load', ok);
            img.addEventListener('error', () => {
                if (img.dataset.altSrc && !img.dataset.retried) {     /* try the second address once */
                    img.dataset.retried = '1';
                    img.src = img.dataset.altSrc;
                    return;
                }
                drop(btn);
            });
            if (img.complete && img.naturalWidth) ok();
        });

        /* ---------- lightbox ---------- */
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

        items.forEach((btn) => btn.addEventListener('click', () => open(items.indexOf(btn))));

        lb.querySelector('.lb-close').addEventListener('click', close);
        lb.querySelector('.lb-prev').addEventListener('click', () => show(current - 1));
        lb.querySelector('.lb-next').addEventListener('click', () => show(current + 1));

        /* clicking the dark area closes it */
        lb.addEventListener('click', (e) => {
            if (e.target === lb || e.target.classList.contains('lb-stage')) close();
        });

        /* keyboard */
        document.addEventListener('keydown', (e) => {
            if (!lb.classList.contains('open')) return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowRight') show(current + 1);
            if (e.key === 'ArrowLeft') show(current - 1);
        });

        /* swipe on phones */
        let startX = null;
        lb.addEventListener('pointerdown', (e) => { startX = e.clientX; });
        lb.addEventListener('pointerup', (e) => {
            if (startX === null) return;
            const dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 50) show(dx < 0 ? current + 1 : current - 1);
        });
    }
})();