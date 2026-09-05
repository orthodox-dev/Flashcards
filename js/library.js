function setLibraryStatus(message, isError) {
    const el = document.getElementById('library-status');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('hub-error', !!isError);
}

function downloadPackJson(pack) {
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (pack.id || 'pack') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function renderLibrary(packs) {
    const list = document.getElementById('library-list');
    if (!list) return;
    if (!packs.length) {
        list.innerHTML = '<p class="text-slate-400">No personal packs on this device yet. Import a spreadsheet to save one.</p>';
        return;
    }
    list.innerHTML = '';
    packs.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    packs.forEach(function (pack) {
        const card = document.createElement('div');
        card.className = 'pack-card mb-3';
        const count = countPackCards(pack);
        card.innerHTML =
            '<div class="mode-card-title">' + pack.title + '</div>' +
            '<div class="mode-card-desc">' + (pack.mode || '') + ' · ' + count + ' cards</div>' +
            '<div class="flex flex-wrap gap-2 mt-3">' +
            '<a class="theme-button px-3 py-2 rounded-lg text-sm" href="play.html?source=personal&mode=' +
            encodeURIComponent(pack.mode || '') + '&pack=' + encodeURIComponent(pack.id) + '">Play</a>' +
            '<button type="button" class="theme-button px-3 py-2 rounded-lg text-sm" data-export="' + pack.id + '">Export JSON</button>' +
            '<button type="button" class="theme-button px-3 py-2 rounded-lg text-sm" data-delete="' + pack.id + '">Delete</button>' +
            '</div>';
        list.appendChild(card);
    });
}

async function refreshLibrary() {
    const packs = await listPersonalPacks();
    renderLibrary(packs);
}

window.addEventListener('DOMContentLoaded', function () {
    refreshLibrary().catch(function (err) {
        setLibraryStatus(err.message, true);
    });
    document.getElementById('library-list').addEventListener('click', function (event) {
        const exportId = event.target.getAttribute('data-export');
        const deleteId = event.target.getAttribute('data-delete');
        if (exportId) {
            getPersonalPack(exportId).then(function (pack) {
                if (pack) downloadPackJson(pack);
            }).catch(function (err) { setLibraryStatus(err.message, true); });
        }
        if (deleteId) {
            if (!window.confirm('Delete this pack from this device?')) return;
            deletePersonalPack(deleteId).then(refreshLibrary).catch(function (err) {
                setLibraryStatus(err.message, true);
            });
        }
    });
});
