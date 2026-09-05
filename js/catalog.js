async function loadCatalog() {
    const res = await fetch('data/catalog.json');
    if (!res.ok) {
        throw new Error('Could not load the pack catalog.');
    }
    return res.json();
}

function flattenCatalogModes(modes, parentTitle) {
    const out = [];
    (modes || []).forEach(function (mode) {
        const label = parentTitle ? parentTitle + ' · ' + mode.title : mode.title;
        out.push({ id: mode.id, title: mode.title, label: label, mode: mode });
        if (mode.categories && mode.categories.length) {
            flattenCatalogModes(mode.categories, label).forEach(function (row) {
                out.push(row);
            });
        }
    });
    return out;
}

function getCatalogMode(catalog, modeId) {
    const row = flattenCatalogModes(catalog.modes || []).find(function (item) {
        return item.id === modeId;
    });
    return row ? row.mode : null;
}

function getOfficialPackEntry(catalog, modeId, packId) {
    const mode = getCatalogMode(catalog, modeId);
    if (!mode) return null;
    return (mode.packs || []).find(function (pack) {
        return pack.id === packId;
    }) || null;
}

function countOfficialPacks(mode) {
    return (mode && mode.packs ? mode.packs.length : 0);
}
