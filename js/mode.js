function playHref(source, modeId, packId, playPage, gameId) {
    const page = playPage || 'play.html';
    let href = page + '?source=' + encodeURIComponent(source) +
        '&mode=' + encodeURIComponent(modeId) +
        '&pack=' + encodeURIComponent(packId);
    if (gameId) {
        href += '&game=' + encodeURIComponent(gameId);
    }
    return href;
}

function setPanelHidden(id, hidden) {
    const el = document.getElementById(id);
    if (el) el.hidden = hidden;
}

function renderGameKinds(mode) {
    const panel = document.getElementById('game-panel');
    const list = document.getElementById('game-list');
    if (!panel || !list) return;
    const games = mode.games || [];
    if (!games.length) {
        panel.hidden = true;
        list.innerHTML = '';
        return;
    }
    panel.hidden = false;
    list.innerHTML = '';
    games.forEach(function (game) {
        const href = (game.skipPacks && game.playPage)
            ? game.playPage
            : 'mode.html?mode=' + encodeURIComponent(mode.id) +
                '&game=' + encodeURIComponent(game.id);
        appendCoverTile(
            list,
            href,
            game.image,
            game.title,
            game.description || '',
            { comingSoon: !!game.comingSoon }
        );
    });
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
        const href = (cat.skipPacks && cat.playPage)
            ? cat.playPage
            : 'mode.html?mode=' + encodeURIComponent(cat.id);
        appendCoverTile(
            list,
            href,
            cat.image,
            cat.title,
            cat.description || ''
        );
    });
}

function renderOfficialPacks(mode, playPage, gameId) {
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
            playHref('official', mode.id, pack.id, playPage, gameId),
            pack.image,
            pack.title,
            pack.author || ''
        );
    });
}

function renderPersonalPacks(modeId, packs, playPage, gameId) {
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
            playHref('personal', modeId, pack.id, playPage, gameId),
            pack.image,
            pack.title,
            countPackCards(pack) + ' cards'
        );
    });
}

window.addEventListener('DOMContentLoaded', async function () {
    const params = new URLSearchParams(window.location.search);
    const modeId = params.get('mode') || 'bible';
    const gameId = params.get('game');
    try {
        const catalog = await loadCatalog();
        const mode = getCatalogMode(catalog, modeId);
        if (!mode) {
            throw new Error('Unknown mode.');
        }

        const game = gameId ? getGameKind(mode, gameId) : null;
        if (gameId && !game) {
            throw new Error('Unknown game.');
        }

        const heading = document.getElementById('mode-title');
        const desc = document.getElementById('mode-description');
        const importLink = document.getElementById('import-link');
        const backLink = document.getElementById('back-to-games');
        const pageTitle = game ? game.title : mode.title;

        document.title = pageTitle + ' · Step by Step';
        if (heading) heading.textContent = pageTitle;
        if (desc) desc.textContent = (game ? game.description : mode.description) || '';
        if (importLink) importLink.href = 'import.html?mode=' + encodeURIComponent(mode.id);
        if (backLink) {
            if (game) {
                backLink.hidden = false;
                backLink.href = 'mode.html?mode=' + encodeURIComponent(mode.id);
            } else {
                backLink.hidden = true;
            }
        }

        if (game && game.skipPacks && game.playPage) {
            window.location.replace(game.playPage);
            return;
        }

        const hasGames = mode.games && mode.games.length;
        if (hasGames && !gameId) {
            renderGameKinds(mode);
            setPanelHidden('category-panel', true);
            setPanelHidden('official-panel', true);
            setPanelHidden('personal-panel', true);
            return;
        }

        setPanelHidden('game-panel', true);

        if (game && game.comingSoon) {
            setPanelHidden('category-panel', true);
            setPanelHidden('official-panel', false);
            const officialHeading = document.querySelector('#official-panel h2');
            if (officialHeading) officialHeading.textContent = game.title;
            const officialList = document.getElementById('official-list');
            if (officialList) officialList.innerHTML = '<p class="cover-empty">Coming soon.</p>';
            setPanelHidden('personal-panel', true);
            return;
        }

        const playPage = (game && game.playPage) || 'play.html';
        const gameIdForPacks = game ? game.id : '';
        renderCategories(mode);
        renderOfficialPacks(mode, playPage, gameIdForPacks);
        const personal = await listPersonalPacks(mode.id);
        renderPersonalPacks(mode.id, personal, playPage, gameIdForPacks);
        setPanelHidden('personal-panel', false);
    } catch (err) {
        const heading = document.getElementById('mode-title');
        if (heading) heading.textContent = 'Could not load mode';
        setPanelHidden('game-panel', true);
        setPanelHidden('official-panel', false);
        const list = document.getElementById('official-list');
        if (list) list.innerHTML = '<p class="hub-error">' + err.message + '</p>';
    }
});
