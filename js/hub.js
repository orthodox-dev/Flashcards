function renderHub(catalog) {
    const list = document.getElementById('mode-list');
    if (!list) return;
    list.innerHTML = '';
    (catalog.modes || []).forEach(function (mode) {
        if (mode.hidden) return;
        appendCoverTile(
            list,
            'mode.html?mode=' + encodeURIComponent(mode.id),
            mode.image,
            mode.title,
            mode.description || ''
        );
    });
}

window.addEventListener('DOMContentLoaded', function () {
    loadCatalog().then(renderHub).catch(function (err) {
        const list = document.getElementById('mode-list');
        if (list) list.innerHTML = '<p class="hub-error">' + err.message + '</p>';
    });
});
