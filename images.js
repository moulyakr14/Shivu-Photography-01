(() => {
    const items = [...document.querySelectorAll('.g-item')];
    const n = items.length;
    const lb = document.getElementById('lb');
    const lbImg = document.getElementById('lbImg');
    const lbCap = document.getElementById('lbCap');
    const lbCount = document.getElementById('lbCount');
    let current = 0;
    let lastFocus = null;

    items.forEach((btn) => {
        const img = btn.querySelector('img');
        const done = () => img.classList.add('loaded');
        if (img.complete) done(); else img.addEventListener('load', done);
    });

    const srcOf = (k) => {
        const img = items[(k + n) % n].querySelector('img');
        return img.dataset.full || img.currentSrc || img.src;
    };

    lbImg.addEventListener('load', () => lbImg.classList.add('ready'));

    function show(k) {
        current = (k + n) % n;
        const img = items[current].querySelector('img');
        lbImg.classList.remove('ready');
        lbImg.src = srcOf(current);
        lbImg.alt = img.alt;
        lbCap.textContent = img.alt;
        lbCount.textContent = (current + 1) + ' / ' + n;

        [current + 1, current - 1].forEach((j) => { new Image().src = srcOf(j); });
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

    items.forEach((btn, k) => btn.addEventListener('click', () => open(k)));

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
})();