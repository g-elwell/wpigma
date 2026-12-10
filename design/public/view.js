const stage = document.querySelector('#stage');
try {
	const id = new URLSearchParams(location.search).get('id');
	const response = await fetch('../index.json');
	if (!response.ok) throw new Error('Story index unavailable');
	const { entries } = await response.json();
	const item = entries[id];
	if (!item || item.type !== 'story') throw new Error('Unknown story');
	const manifest = await fetch('./manifest.json').then(r => r.ok ? r.json() : []);
	const { title, width, height, group } = manifest.find(item => item.id === id) || { title: item.title + ' / ' + item.name, width: 900, height: 640 };
	document.querySelector('#title').textContent = title;
	document.querySelector('#dimensions').textContent = width + ' × ' + height + ' · fixed review viewport';
	if (group === 'explorations') {
		const switcher = document.createElement('nav'); switcher.className = 'direction-switcher'; switcher.setAttribute('aria-label','Compare design directions');
		for (const direction of manifest.filter(item => item.group === group)) { const link = document.createElement('a'); link.href = './view.html?id=' + encodeURIComponent(direction.id); link.textContent = direction.title; if(direction.id === id) link.setAttribute('aria-current','page'); switcher.append(link); }
		document.querySelector('#dimensions').after(switcher);
	}
	const url = '../iframe.html?id=' + encodeURIComponent(id) + '&viewMode=story';
	document.querySelector('#responsive').href = url;
	const frame = document.createElement('iframe'); frame.title = title; frame.src = url; frame.style.width = width + 'px'; frame.style.height = height + 'px'; stage.append(frame);
	const viewport = document.querySelector('#viewport');
	let fitting = true;
	const layout = () => {
		const scale = fitting ? Math.min(1, viewport.clientWidth / width) : 1;
		stage.style.width = width * scale + 'px'; stage.style.height = height * scale + 'px'; frame.style.transform = 'scale(' + scale + ')';
		document.querySelector('#fit').setAttribute('aria-pressed', String(fitting)); document.querySelector('#full').setAttribute('aria-pressed', String(!fitting));
	};
	document.querySelector('#fit').onclick = () => { fitting = true; layout(); };
	document.querySelector('#full').onclick = () => { fitting = false; layout(); };
	new ResizeObserver(layout).observe(viewport); layout();
} catch (error) { stage.textContent = error.message; }
