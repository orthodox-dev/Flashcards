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
        appendCoverTile(
            list,
            'mode.html?mode=' + encodeURIComponent(cat.id),
            cat.image,
            cat.title,
            cat.description || ''
        );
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
        list.innerHTML = '<p class="cover-empty">No official packs in this mode yet. Import your own or submit one for the public list.</p>';
        return;
    }
    if (panel) panel.hidden = false;
    list.innerHTML = '';
    packs.forEach(function (pack) {
        appendCoverTile(
            list,
            playHref('official', mode.id, pack.id),
            pack.image,
            pack.title,
            pack.author || ''
        );
    });
}

function renderPersonalPacks(modeId, packs) {
    const list = document.getElementById('personal-list');
    if (!list) return;
    if (!packs.length) {
        list.innerHTML = '<p class="cover-empty">None saved on this device for this mode.</p>';
        return;
    }
    list.innerHTML = '';
    packs.forEach(function (pack) {
        appendCoverTile(
            list,
            playHref('personal', modeId, pack.id),
            pack.image,
            pack.title,
            countPackCards(pack) + ' cards'
        );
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
        document.title = mode.title + ' · Flashcards';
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
