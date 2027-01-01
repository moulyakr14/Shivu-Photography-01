(() => {
	const root = document.documentElement;
	const KEY = 'shivu-theme';
	const DEFAULT = 'system';                      
	const media = window.matchMedia('(prefers-color-scheme: light)');
	const BAR = { dark: '#111111', light: '#F5F0E8' }; 

	const SUN = '<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
	const MOON = '<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';

	const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
	const pick = () => saved() || (DEFAULT === 'system' ? (media.matches ? 'light' : 'dark') : DEFAULT);

	function apply(theme) {
		root.dataset.theme = theme;

		let meta = document.querySelector('meta[name="theme-color"]');
		if (!meta) {
			meta = document.createElement('meta');
			meta.name = 'theme-color';
			document.head.appendChild(meta);
		}
		meta.content = BAR[theme];

		const btn = document.getElementById('themeToggle');
		if (btn) btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
	}

	apply(pick());                             

	document.addEventListener('DOMContentLoaded', () => {
		const host = document.querySelector('.navbar .right') || document.querySelector('.navbar');
		if (!host) return;

		const btn = document.createElement('button');
		btn.id = 'themeToggle';
		btn.className = 'theme-toggle';
		btn.type = 'button';
		btn.innerHTML = SUN + MOON;

		btn.addEventListener('click', () => {
			const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
			root.classList.add('theme-anim');
			apply(next);
			try { localStorage.setItem(KEY, next); } catch {}
			setTimeout(() => root.classList.remove('theme-anim'), 400);
		});

		host.appendChild(btn);
		apply(root.dataset.theme);
	});

	media.addEventListener('change', () => { if (!saved() && DEFAULT === 'system') apply(pick()); });
})();
(() => {
	const setMenu = (open) => {
		const nav = document.querySelector(".navbar");
		if (!nav) return;
		nav.classList.toggle("menu-open", open);
		document.documentElement.classList.toggle("menu-lock", open);
		nav.querySelector(".menu-btn")?.setAttribute("aria-expanded", open);
	};

	document.addEventListener("click", (e) => {
		if (e.target.closest(".menu-btn")) {
			setMenu(!document.querySelector(".navbar").classList.contains("menu-open"));
		} else if (e.target.closest(".navbar .links a")) {
			setMenu(false);
		}
	});
	document.addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));
	matchMedia("(orientation: portrait)").addEventListener("change", () => setMenu(false));
})();