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

function getGameKind(mode, gameId) {
    if (!mode || !gameId || !mode.games) return null;
    return (mode.games || []).find(function (game) {
        return game.id === gameId;
    }) || null;
}

function getPictionaryPacks(catalog) {
    const rows = flattenCatalogModes((catalog && catalog.modes) || []);
    for (let i = 0; i < rows.length; i++) {
        const game = getGameKind(rows[i].mode, 'drawing');
        if (game && game.pictionaryPacks && game.pictionaryPacks.length) {
            return game.pictionaryPacks;
        }
    }
    return [];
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

function appendCoverTile(list, href, image, title, subtitle, options) {
    if (!list) return;
    options = options || {};
    const comingSoon = !!options.comingSoon;
    const a = document.createElement(comingSoon ? 'div' : 'a');
    a.className = 'cover-tile' + (comingSoon ? ' cover-tile-soon' : '');
    if (!comingSoon) {
        a.href = href;
    } else {
        a.setAttribute('aria-disabled', 'true');
    }
    const img = document.createElement('img');
    img.className = 'cover-tile-image' + (image ? '' : ' cover-tile-fallback');
    img.src = image || 'assets/images/CopticCross.png';
    img.alt = title || '';
    const caption = document.createElement('div');
    caption.className = 'cover-tile-caption';
    const heading = document.createElement('div');
    heading.className = 'cover-tile-title';
    heading.textContent = title || '';
    caption.appendChild(heading);
    if (subtitle) {
        const sub = document.createElement('div');
        sub.className = 'cover-tile-sub';
        sub.textContent = subtitle;
        caption.appendChild(sub);
    }
    a.appendChild(img);
    a.appendChild(caption);
    list.appendChild(a);
}
