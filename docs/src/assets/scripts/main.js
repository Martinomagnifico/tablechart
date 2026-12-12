document.addEventListener('click', e => {
	const button = e.target.closest('button[aria-controls]');
	if (!button || button.closest('[data-panelcontrol]')) return;
	const panelId = button.getAttribute('aria-controls');
	const container = document.getElementById(panelId)?.closest('[data-panelset]');
	container?.panelSet?.show(panelId, { event: e });
});

// Radio-card wizard (Your own type): Back and Next buttons below the sliding PanelSet.
document.querySelectorAll('.type-wizard').forEach((wizard) => {
	const container = wizard.querySelector('[data-panelset]');
	const back = wizard.querySelector('[data-wizard-back]');
	const next = wizard.querySelector('[data-wizard-next]');
	const reset = wizard.querySelector('[data-wizard-reset]');
	if (!container || !back || !next || !reset) return;

	const firstId = container.querySelector('[role="tabpanel"]')?.id;
	const history = firstId ? [firstId] : [];

	const currentPanel = () => document.getElementById(history[history.length - 1]);
	const chosenIn = (panel) => panel?.querySelector('input[type="radio"]:checked')?.value ?? null;

	const sync = () => {
		const panel = currentPanel();
		const hasRadios = !!panel?.querySelector('input[type="radio"]');
		back.disabled = history.length <= 1;
		next.hidden = !hasRadios;
		next.disabled = hasRadios && !chosenIn(panel);
		reset.hidden = hasRadios;
	};

	wizard.addEventListener('change', (e) => {
		if (e.target.matches('input[type="radio"]')) sync();
	});

	next.addEventListener('click', (e) => {
		const target = chosenIn(currentPanel());
		if (!target) return;
		history.push(target);
		container.panelSet?.show(target, { direction: 'forward', event: e });
		sync();
	});

	back.addEventListener('click', (e) => {
		if (history.length <= 1) return;
		history.pop();
		const target = history[history.length - 1];
		container.panelSet?.show(target, { direction: 'backward', event: e });
		sync();
	});

	reset.addEventListener('click', (e) => {
		wizard.querySelectorAll('input[type="radio"]').forEach((input) => { input.checked = false; });
		history.length = 0;
		if (firstId) {
			history.push(firstId);
			container.panelSet?.show(firstId, { direction: 'backward', event: e });
		}
		sync();
	});

	sync();
});
// The Wide and Narrow buttons of an example. A narrow chart keeps the height of its drawing, so it only gets narrower.
document.querySelectorAll('.width-toggle').forEach((group) => {
	const box = group.closest('.card')?.querySelector('.size-box, .type-box, .text-box');
	const figure = box?.querySelector('figure');
	if (!figure) return;
	group.querySelectorAll('button').forEach((button) => {
		button.addEventListener('click', () => {
			group.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
			const svg = figure.querySelector('.tablechart-plot svg');
			if (!button.dataset.width) figure.style.removeProperty('--tablechart-min-height');
			else if (!box.style.maxWidth && svg) figure.style.setProperty('--tablechart-min-height', `${svg.getBoundingClientRect().height}px`);
			box.style.maxWidth = button.dataset.width;
		});
	});
});

// The buttons of the example of a chart that fits in a tile: the height of the tile, and the size of the figure in its corner.
document.querySelectorAll('.tile-toggle').forEach((group) => {
	const tile = group.closest('.card')?.querySelector('.tile');
	if (!tile) return;
	const figure = tile.querySelector('figure');
	if (figure) {
		const size = document.createElement('span');
		size.className = 'figure-size';
		size.setAttribute('aria-hidden', 'true');
		figure.append(size);
		new ResizeObserver(() => {
			size.textContent = `Figure: ${figure.offsetWidth} × ${figure.offsetHeight} px`;
		}).observe(figure);
	}
	group.querySelectorAll('button').forEach((button) => {
		button.addEventListener('click', () => {
			group.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
			tile.style.height = button.dataset.height;
		});
	});
});

// The slider of the example of the height: the width of the chart, and which of the three limits the height follows.
document.querySelectorAll('.clamp-demo').forEach((card) => {
	const slider = card.querySelector('input');
	const box = card.querySelector('.size-box');
	const value = card.querySelector('output');
	const note = card.querySelector('.clamp-note');
	const zones = card.querySelectorAll('[data-zone]');
	const figure = card.querySelector('figure');
	let [min, max] = [200, 250];
	const show = () => {
		const width = Number(slider.value);
		box.style.maxWidth = `${width}px`;
		value.textContent = `${width}px`;
		const zone = width < min ? 'min' : width > max ? 'max' : 'aspect';
		zones.forEach((one) => one.toggleAttribute('data-current', one.dataset.zone === zone));
		note.textContent = {
			min: `The width times the aspect is ${width}px, less than the minimum height. So the height gets to be ${min}px.`,
			aspect: `The width times the aspect is ${width}px, between the minimum height and the maximum height. So the height is ${width}px.`,
			max: `The width times the aspect is ${width}px, more than the maximum height. So the height gets to be ${max}px.`,
		}[zone];
	};
	// Not wider than the room there is. With more room, the three ranges are wider too.
	const fit = () => {
		const room = Math.max(card.querySelector('.demo').clientWidth - 80, 280);
		const followed = Number(slider.value) >= Number(slider.max);
		slider.max = String(Math.floor(room / 5) * 5);
		if (followed) slider.value = slider.max;
		const [least, most] = room < 600 ? [200, 250] : [240, 440];
		if (least !== min) {
			[min, max] = [least, most];
			figure.style.setProperty('--tablechart-min-height', `${min}px`);
			figure.style.setProperty('--tablechart-max-height', `${max}px`);
			figure.tablechart?.refresh();
		}
		card.closest('section')?.querySelectorAll('[data-clamp]').forEach((one) => { one.textContent = `${one.dataset.clamp === 'min' ? min : max}px`; });
		show();
	};
	slider.addEventListener('input', show);
	// The row of the slider has the width of the card, and a height that the chart does not change.
	new ResizeObserver(fit).observe(card.querySelector('.playground-row'));
});

// Sidebar preferences: light/dark theme and WCAG 2 / APCA contrast toggles, persisted across pages.
(() => {
	const root = document.documentElement;
	const themeToggle = document.querySelector('[data-toggle-theme]');
	const contrastToggle = document.querySelector('[data-toggle-contrast]');
	if (!themeToggle && !contrastToggle) return;

	const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
	const THEME_KEY = 'tablechart-docs:theme';
	const CONTRAST_KEY = 'tablechart-docs:contrast';

	const effectiveTheme = () => root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
	const effectiveContrast = () => (root.dataset.contrast === '3' ? '3' : '2');

	const syncHljs = (theme) => {
		const light = document.querySelector('link[data-hljs-theme="light"]');
		const dark = document.querySelector('link[data-hljs-theme="dark"]');
		if (light) light.media = theme === 'dark' ? 'print' : 'all';
		if (dark) dark.media = theme === 'dark' ? 'screen' : 'not all';
	};

	const syncFrames = () => {
		document.querySelectorAll('iframe.report-frame').forEach((frame) => {
			const doc = frame.contentDocument;
			if (!doc?.documentElement) return;
			if (root.dataset.theme) doc.documentElement.dataset.theme = root.dataset.theme;
			if (root.dataset.contrast) doc.documentElement.dataset.contrast = root.dataset.contrast;
			doc.querySelectorAll('figure[data-chart]').forEach((figure) => figure.tablechart?.refresh());
		});
	};

	const syncToggles = () => {
		themeToggle?.setAttribute('aria-checked', String(effectiveTheme() === 'dark'));
		contrastToggle?.setAttribute('aria-checked', String(effectiveContrast() === '3'));
	};

	themeToggle?.addEventListener('click', () => {
		const theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
		root.classList.add('is-switching-theme');
		root.dataset.theme = theme;
		try { localStorage.setItem(THEME_KEY, theme); } catch {}
		syncHljs(theme);
		syncFrames();
		void root.offsetHeight;
		root.classList.remove('is-switching-theme');
		syncToggles();
	});

	contrastToggle?.addEventListener('click', () => {
		const contrast = effectiveContrast() === '3' ? '2' : '3';
		root.dataset.contrast = contrast;
		try { localStorage.setItem(CONTRAST_KEY, contrast); } catch {}
		syncToggles();
		document.querySelectorAll('.wcag-demo').forEach((card) => {
			const figure = card.querySelector('figure');
			const select = card.querySelector('select');
			figure?.style.removeProperty('--tablechart-contrast-wcag');
			if (select) select.value = contrast;
			card.dataset.wcag = contrast;
		});
		document.querySelectorAll('figure[data-chart]').forEach((figure) => figure.tablechart?.refresh());
		syncFrames();
	});

	darkQuery.addEventListener('change', () => {
		if (!root.dataset.theme) syncToggles();
	});

	root.classList.add('is-switching-theme');
	syncToggles();
	void root.offsetHeight;
	root.classList.remove('is-switching-theme');

	// WCAG tooltip: tap/click toggles open and closed (especially on touch), Escape or outside click closes.
	const wcagHelp = document.querySelector('[data-wcag-help]');
	const wcagWrap = wcagHelp?.closest('.sidebar-pref-help');
	if (wcagHelp && wcagWrap) {
		const setOpen = (open) => {
			wcagWrap.classList.toggle('is-open', open);
			wcagHelp.setAttribute('aria-expanded', String(open));
			if (!open) wcagHelp.blur();
		};

		wcagHelp.addEventListener('click', (e) => {
			e.stopPropagation();
			const tip = document.getElementById('wcag-pref-tip');
			const visible = wcagWrap.classList.contains('is-open') || (tip && parseFloat(getComputedStyle(tip).opacity) > 0.5);
			wcagWrap.classList.toggle('is-dismissed', visible);
			setOpen(!visible);
		});

		wcagWrap.addEventListener('mouseleave', () => wcagWrap.classList.remove('is-dismissed'));

		document.addEventListener('click', (e) => {
			if (!wcagWrap.contains(e.target)) {
				wcagWrap.classList.remove('is-dismissed');
				setOpen(false);
			}
		});

		document.addEventListener('keydown', (e) => {
			if (e.key === 'Escape') {
				wcagWrap.classList.add('is-dismissed');
				setOpen(false);
			}
		});
	}
})();

// The dropdown of the apples demo: how contrast is measured, for this chart and for the text under it.
document.querySelectorAll('.wcag-demo').forEach((card) => {
	const figure = card.querySelector('figure');
	const select = card.querySelector('select');

	// The dropdown starts at the method the page already has, such as from a :root setting in its CSS.
	const current = getComputedStyle(figure).getPropertyValue('--tablechart-contrast-wcag').trim() === '3' ? '3' : '2';
	select.value = current;
	card.dataset.wcag = current;

	select.addEventListener('change', (event) => {
		card.dataset.wcag = event.target.value;
		figure.style.setProperty('--tablechart-contrast-wcag', event.target.value);
		figure.tablechart?.refresh();
	});
});

// The menu drawer on narrow screens. In a function, so its names do not become globals that another script overwrites.
document.addEventListener('DOMContentLoaded', () => {
	const nav = document.getElementById('main-nav');
	if (!nav) return;
	const content = document.querySelector('.docs-content');
	const root = document.documentElement;
	let lockedAt = null;

	// The page behind the open drawer stays where it is. The styles are in _nav.scss ([data-scroll-lock]); this keeps the scroll position.
	const scrollLock = (on) => {
		if (on === (lockedAt !== null)) return;
		if (on) {
			lockedAt = window.scrollY;
			root.style.setProperty('--locked-at', `${-lockedAt}px`);
			// The value keeps a classic scrollbar on a page that has one, so nothing shifts.
			root.dataset.scrollLock = root.scrollHeight > root.clientHeight ? 'scrollbar' : '';
		} else {
			delete root.dataset.scrollLock;
			root.style.removeProperty('--locked-at');
			window.scrollTo({ top: lockedAt, behavior: 'instant' });
			lockedAt = null;
		}
	};

	// The drawer looks modal, so it behaves modal: nothing behind it scrolls or is tabbable.
	const modal = (on) => {
		content?.toggleAttribute('inert', on);
		scrollLock(on);
	};

	// Click beside the drawer. The toggle is skipped: it already toggles itself.
	document.addEventListener('click', (e) => {
		if (nav.contains(e.target) || e.target.closest('.nav-toggle')) return;
		nav.panel?.close(e);
	});

	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape') nav.panel?.close(e);
	});

	// The check on the target matters, because the nav sections are panels whose events bubble.
	nav.addEventListener('panel:opening', (e) => e.target === nav && modal(true));
	nav.addEventListener('panel:closed', (e) => e.target === nav && modal(false));
	// Resizing to desktop makes it static, which is not a close, so release here.
	nav.addEventListener('panel:staticchange', () => modal(false));
});

// Highlighting, loaded only on a page with code, and after the page, so it holds nothing up. The script tag of this file has the URLs.
(() => {
	if (!document.querySelector('pre code')) return;
	const urls = document.querySelector('script[data-highlighter]').dataset;
	const load = (src) => new Promise((done) => {
		const script = document.createElement('script');
		script.src = src;
		script.onload = done;
		document.head.appendChild(script);
	});
	load(urls.highlighter).then(() => load(urls.lineNumbers)).then(() => {
		// Exclude the install wizard, and any block JS writes itself (.live-code): hljs rebuilds a block from its text, which would throw away the <mark> elements the static demo puts there.
		hljs.configure({ cssSelector: 'pre code:not(.iw-code):not(.live-code)' });
		hljs.highlightAll();
		hljs.initLineNumbersOnLoad();
		// The install wizard writes its code before this is loaded.
		document.querySelectorAll('pre code.iw-code:not([data-highlighted])').forEach((code) => hljs.highlightElement(code));
	});
})();

// Highlight the lines a code block asks for with data-lines, such as "2-8", once the line numbers have made a row of each line.
(() => {
	const blocks = document.querySelectorAll('pre[data-lines]');
	if (!blocks.length) return;
	const mark = (pre) => {
		const rows = pre.querySelectorAll('table.hljs-ln tr');
		if (!rows.length) return false;
		pre.dataset.lines.split(',').forEach((part) => {
			const ends = part.split('-').map(Number);
			for (let n = ends[0]; n <= (ends[1] || ends[0]); n++) rows[n - 1]?.classList.add('is-highlighted');
		});
		return true;
	};
	blocks.forEach((pre) => {
		if (mark(pre)) return;
		const watcher = new MutationObserver(() => { if (mark(pre)) watcher.disconnect(); });
		watcher.observe(pre, { childList: true, subtree: true });
	});
})();
