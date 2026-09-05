function assignCardIdsToPack(pack) {
    const sections = pack && pack.sections ? pack.sections : {};
    Object.keys(sections).forEach(function (section) {
        (sections[section] || []).forEach(function (card, index) {
            card.id = section + '::' + index;
        });
    });
    return pack;
}

function countPackCards(pack) {
    const sections = pack && pack.sections ? pack.sections : {};
    return Object.keys(sections).reduce(function (total, section) {
        return total + (sections[section] ? sections[section].length : 0);
    }, 0);
}

function officialPackFolder(path) {
    return String(path || '').replace(/[^/]+$/, '');
}

function slugifyPackId(title) {
    const base = String(title || 'pack')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'pack';
    return base + '-' + Date.now().toString(36);
}

async function loadOfficialPack(path) {
    const res = await fetch(path);
    if (!res.ok) {
        throw new Error('Could not load pack.json.');
    }
    const pack = await res.json();
    if (!pack || !pack.sections) {
        throw new Error('Pack is missing sections.');
    }
    assignCardIdsToPack(pack);
    return pack;
}

function clonePack(pack) {
    return JSON.parse(JSON.stringify(pack));
}

async function resolvePlayPack(source, mode, packId) {
    if (source === 'oneshot') {
        const pack = loadOneshotPack();
        if (!pack) {
            throw new Error('No one-shot pack in this browser session. Import a file first.');
        }
        assignCardIdsToPack(pack);
        pack.sourceType = 'oneshot';
        pack.audioBase = '';
        return pack;
    }

    if (source === 'personal') {
        const pack = await getPersonalPack(packId);
        if (!pack) {
            throw new Error('That personal pack was not found on this device.');
        }
        assignCardIdsToPack(pack);
        pack.sourceType = 'personal';
        pack.audioBase = '';
        return pack;
    }

    const catalog = await loadCatalog();
    const entry = getOfficialPackEntry(catalog, mode, packId);
    if (!entry) {
        throw new Error('Official pack not found.');
    }
    const pack = await loadOfficialPack(entry.path);
    pack.sourceType = 'official';
    pack.audioBase = officialPackFolder(entry.path);
    pack.mode = pack.mode || mode;
    pack.id = pack.id || packId;
    pack.title = pack.title || entry.title;
    pack.author = pack.author || entry.author;
    return pack;
}
