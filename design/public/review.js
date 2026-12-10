const root = document.querySelector('#gallery');
try {
	const response = await fetch('../index.json');
	if (!response.ok) throw new Error('Story index unavailable');
	const { entries } = await response.json();
	const manifestResponse = await fetch('./manifest.json');
	const manifest = manifestResponse.ok ? await manifestResponse.json() : [];
	const byId = new Map(manifest.map(item => [item.id, item]));
	const items = Object.values(entries).filter(item => item.type === 'story');
	const order = new Map(manifest.map((item,index) => [item.id,index]));
	items.sort((a,b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
	root.replaceChildren();
	let previousGroup;
	for (const item of items) {
		const config = byId.get(item.id) || { width: 900, height: 640, title: item.title + ' / ' + item.name };
		const group = config.group || 'library';
		if (group !== previousGroup) {
			const heading = document.createElement('div'); heading.className = 'gallery-section';
			const h = document.createElement('h2'); h.textContent = group === 'explorations' ? 'Design directions — compare the same workspace' : 'Component library'; heading.append(h);
			if (group === 'explorations') { const p = document.createElement('p'); p.textContent = 'Four identical 1440 × 900 workspaces, with the same content, initial selection and zoom. Use the interactive preview to inspect typography, tokens and controls.'; heading.append(p); }
			root.append(heading); previousGroup = group;
		}
		const card = document.createElement('article');
		if (config.width >= 1000) card.className = 'wide';
		const meta = document.createElement('div'); meta.className = 'meta';
		const title = document.createElement('h2'); title.textContent = config.title; meta.append(title);
		if (config.description) { const description = document.createElement('p'); description.textContent = config.description; meta.append(description); }
		const links = document.createElement('div'); links.className = 'links';
		const href = '../iframe.html?id=' + encodeURIComponent(item.id) + '&viewMode=story';
		const link = document.createElement('a'); link.href = './view.html?id=' + encodeURIComponent(item.id); link.textContent = 'Interactive preview'; links.append(link);
		const story = document.createElement('a'); story.href = '../?path=/story/' + encodeURIComponent(item.id); story.textContent = 'Storybook controls'; links.append(story);
		const size = document.createElement('p'); size.textContent = config.width + ' × ' + config.height; links.append(size); meta.append(links);
		const preview = document.createElement('div'); preview.className = 'preview';
		const frame = document.createElement('iframe'); frame.src = href; frame.title = config.title; frame.loading = 'lazy'; frame.tabIndex = -1; frame.setAttribute('inert',''); frame.style.width = config.width + 'px'; frame.style.height = config.height + 'px'; preview.append(frame);
		const zoom = document.createElement('a'); zoom.href = link.href; zoom.setAttribute('aria-label', 'Open ' + config.title); preview.append(zoom);
		new ResizeObserver(([entry]) => { const scale = Math.min(1, entry.contentRect.width / config.width); frame.style.transform = 'scale(' + scale + ')'; preview.style.height = config.height * scale + 'px'; }).observe(preview);
		card.append(meta, preview); root.append(card);
	}
	if (!items.length) root.textContent = 'No stories available.';
} catch (error) { root.textContent = 'Unable to load previews. Open Storybook using the link above. ' + error.message; }
