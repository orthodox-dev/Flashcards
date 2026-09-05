function playHref(source, modeId, packId) {
    return 'play.html?source=' + encodeURIComponent(source) +
        '&mode=' + encodeURIComponent(modeId) +
        '&pack=' + encodeURIComponent(packId);
}

function renderCategories(mode) {
    const panel = document.getElementById('category-panel');
    const list = document.getElementById('category-list');
    if (!panel || !list) return;
    const categories = mode.categories || [];
    if (!categories.length) {
        panel.hidden = true;
        list.innerHTML = '';
        return;
    }
    panel.hidden = false;
    list.innerHTML = '';
    categories.forEach(function (cat) {
        const packCount = countOfficialPacks(cat);
        const a = document.createElement('a');
        a.className = 'pack-card';
        a.href = 'mode.html?mode=' + encodeURIComponent(cat.id);
        a.innerHTML =
            '<div class="mode-card-title">' + cat.title + '</div>' +
            '<div class="mode-card-desc">' + (cat.description || '') + '</div>' +
            '<div class="section-card-count mt-2">' + packCount + ' official ' +
            (packCount === 1 ? 'pack' : 'packs') + '</div>';
        list.appendChild(a);
    });
}

function renderOfficialPacks(mode) {
    const panel = document.getElementById('official-panel');
    const list = document.getElementById('official-list');
    if (!list) return;
    const packs = mode.packs || [];
    const hasCategories = mode.categories && mode.categories.length;
    if (!packs.length) {
        if (hasCategories) {
            if (panel) panel.hidden = true;
            list.innerHTML = '';
            return;
        }
        if (panel) panel.hidden = false;
        list.innerHTML = '<p class="text-slate-400">No official packs in this mode yet. Import your own or submit one for the public list.</p>';
        return;
    }
    if (panel) panel.hidden = false;
    list.innerHTML = '';
    packs.forEach(function (pack) {
        const a = document.createElement('a');
        a.className = 'pack-card mb-3';
        a.href = playHref('official', mode.id, pack.id);
        a.innerHTML =
            '<div class="mode-card-title">' + pack.title + '</div>' +
            '<div class="mode-card-desc">' + (pack.author || '') +
            (pack.cardCount ? ' · ' + pack.cardCount + ' cards' : '') + '</div>';
        list.appendChild(a);
    });
}

function renderPersonalPacks(modeId, packs) {
    const list = document.getElementById('personal-list');
    if (!list) return;
    if (!packs.length) {
        list.innerHTML = '<p class="text-slate-400">None saved on this device for this mode.</p>';
        return;
    }
    list.innerHTML = '';
    packs.forEach(function (pack) {
        const a = document.createElement('a');
        a.className = 'pack-card mb-3';
        a.href = playHref('personal', modeId, pack.id);
        a.innerHTML =
            '<div class="mode-card-title">' + pack.title + '</div>' +
            '<div class="mode-card-desc">' + countPackCards(pack) + ' cards</div>';
        list.appendChild(a);
    });
}

window.addEventListener('DOMContentLoaded', async function () {
    const params = new URLSearchParams(window.location.search);
    const modeId = params.get('mode') || 'bible';
    try {
        const catalog = await loadCatalog();
        const mode = getCatalogMode(catalog, modeId);
        if (!mode) {
            throw new Error('Unknown mode.');
        }
        document.title = mode.title + ' · Flashcards v4.1.0';
        const heading = document.getElementById('mode-title');
        if (heading) heading.textContent = mode.title;
        const desc = document.getElementById('mode-description');
        if (desc) desc.textContent = mode.description || '';
        const importLink = document.getElementById('import-link');
        if (importLink) importLink.href = 'import.html?mode=' + encodeURIComponent(mode.id);
        renderCategories(mode);
        renderOfficialPacks(mode);
        const personal = await listPersonalPacks(mode.id);
        renderPersonalPacks(mode.id, personal);
    } catch (err) {
        const heading = document.getElementById('mode-title');
        if (heading) heading.textContent = 'Could not load mode';
        const panel = document.getElementById('official-panel');
        if (panel) panel.hidden = false;
        const list = document.getElementById('official-list');
        if (list) list.innerHTML = '<p class="hub-error">' + err.message + '</p>';
    }
});
