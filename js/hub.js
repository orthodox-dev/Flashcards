function renderHub(catalog) {
    const list = document.getElementById('mode-list');
    if (!list) return;
    list.innerHTML = '';
    (catalog.modes || []).forEach(function (mode) {
        if (mode.hidden) return;
        const categories = mode.categories || [];
        const count = categories.length ? categories.length : countOfficialPacks(mode);
        const countLabel = categories.length
            ? (count === 1 ? 'category' : 'categories')
            : (count === 1 ? 'official pack' : 'official packs');
        const a = document.createElement('a');
        a.className = 'pack-card';
        a.href = 'mode.html?mode=' + encodeURIComponent(mode.id);
        a.innerHTML =
            '<div class="mode-card-title">' + mode.title + '</div>' +
            '<div class="mode-card-desc">' + (mode.description || '') + '</div>' +
            '<div class="section-card-count mt-2">' + count + ' ' + countLabel + '</div>';
        list.appendChild(a);
    });
}

window.addEventListener('DOMContentLoaded', function () {
    loadCatalog().then(renderHub).catch(function (err) {
        const list = document.getElementById('mode-list');
        if (list) list.innerHTML = '<p class="hub-error">' + err.message + '</p>';
    });
});
