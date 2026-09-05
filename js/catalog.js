async function loadCatalog() {
    const res = await fetch('data/catalog.json');
    if (!res.ok) {
        throw new Error('Could not load the pack catalog.');
    }
    return res.json();
}

function getCatalogMode(catalog, modeId) {
    return (catalog.modes || []).find(function (mode) {
        return mode.id === modeId;
    }) || null;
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
