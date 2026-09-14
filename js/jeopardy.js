const BOARD_CATEGORIES = 6;
const BOARD_ROWS = 5;
const MIN_CARDS = 5;
const VALUES = [200, 400, 600, 800, 1000];
const TEAM_COLORS = [
    { panelBg: '#2A2410', border: '#C9A227', accent: '#E8C547', text: '#FFF8E7', score: '#E8C547' },
    { panelBg: '#2A1018', border: '#9B2335', accent: '#D64555', text: '#FFE8EC', score: '#F07178' },
    { panelBg: '#0F1E32', border: '#2B5F8A', accent: '#5B9BD5', text: '#E8F2FC', score: '#7EB8E8' },
    { panelBg: '#3D3A36', border: '#FFFBF5', accent: '#FFFFFF', text: '#FFFFFF', score: '#FFFFFF', skipText: '#1a1a18' }
];

let currentPack = null;
let currentModeId = 'bible';
let allSections = {};
let categoryPickerExpanded = false;
let numTeams = 2;
let teamNames = ['Team A', 'Team B'];
let scores = [];
let board = [];
let activeClue = null;
let answerRevealed = false;
let penalizedTeams = {};
let gameActive = false;
let guestMode = false;
let jpWaiting = false;
let roomSession = null;
let roomCode = "";
let guestCount = 0;
let hostToken = "";
let hostClosing = false;
let hostReconnectTimer = null;
let hostReconnectTries = 0;
let hostAway = false;
let packQuery = { source: "official", mode: "bible", pack: "" };
const HOST_ROOM_KEY = "sbs-jeop-host";

function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

function sectionCardCount(name) {
    const cards = allSections[name];
    return cards ? cards.length : 0;
}

function isPlayableSection(name) {
    return sectionCardCount(name) >= MIN_CARDS;
}

function getSelectedSections() {
    return Array.from(document.querySelectorAll('.section-card.selected')).map(function (card) {
        return card.dataset.section;
    });
}

function setCardSelected(card, selected) {
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', selected ? 'true' : 'false');
}

function setStartButtonsEnabled(enabled) {
    document.querySelectorAll('.start-study-btn').forEach(function (btn) {
        btn.disabled = !enabled;
    });
}

function toggleCategoryPicker() {
    setCategoryPickerExpanded(!categoryPickerExpanded);
}

function setCategoryPickerExpanded(expanded) {
    categoryPickerExpanded = expanded;
    const body = document.getElementById('category-picker-body');
    const chevron = document.getElementById('category-chevron');
    const toggle = document.getElementById('category-toggle');
    if (body) {
        body.classList.toggle('expanded', expanded);
        body.classList.toggle('collapsed', !expanded);
    }
    if (chevron) chevron.innerHTML = expanded ? '&#9650;' : '&#9660;';
    if (toggle) toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    updateSelectionSummary();
}

function filterSections() {
    const query = (document.getElementById('section-search').value || '').trim().toLowerCase();
    document.querySelectorAll('.section-card').forEach(function (card) {
        const name = (card.dataset.section || '').toLowerCase();
        card.classList.toggle('hidden-by-search', query && name.indexOf(query) === -1);
    });
    updateSelectionSummary();
}

function clearAllSections() {
    document.querySelectorAll('.section-card').forEach(function (card) {
        setCardSelected(card, false);
    });
    updateSelectionSummary();
}

function selectRandomSections() {
    const playable = Array.from(document.querySelectorAll('.section-card')).filter(function (card) {
        return !card.disabled && isPlayableSection(card.dataset.section);
    });
    playable.forEach(function (card) { setCardSelected(card, false); });
    const picked = shuffle(playable).slice(0, BOARD_CATEGORIES);
    picked.forEach(function (card) { setCardSelected(card, true); });
    updateSelectionSummary();
}

function updateTeamNameInputs() {
    const previous = [];
    for (let i = 0; i < 4; i++) {
        const input = document.getElementById('team-name-' + (i + 1));
        previous[i] = input ? input.value : '';
    }
    numTeams = parseInt(document.getElementById('num-teams').value, 10) || 2;
    const container = document.getElementById('team-names');
    container.innerHTML = '';
    const defaults = ['Team A', 'Team B', 'Team C', 'Team D'];
    for (let i = 0; i < numTeams; i++) {
        const wrap = document.createElement('div');
        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'team-name-' + (i + 1);
        input.value = previous[i] || defaults[i];
        input.placeholder = defaults[i];
        input.className = 'w-full p-3 border border-slate-600 rounded-xl bg-slate-800 text-white';
        wrap.appendChild(input);
        container.appendChild(wrap);
    }
}

function formatSelectionSummary(selected, playableCount) {
    if (playableCount < BOARD_CATEGORIES) {
        return { text: 'This pack needs 6 categories with at least 5 cards each', isError: true };
    }
    if (selected.length === BOARD_CATEGORIES) {
        return { text: '6 categories · 30 clues', isError: false };
    }
    if (selected.length === 0) {
        return { text: 'Select 6 categories', isError: true };
    }
    return { text: selected.length + ' of 6 categories selected', isError: true };
}

function updateSelectionSummary() {
    const selected = getSelectedSections();
    const playableCount = Object.keys(allSections).filter(isPlayableSection).length;
    const searchQuery = (document.getElementById('section-search').value || '').trim().toLowerCase();
    const visibleCount = document.querySelectorAll('.section-card:not(.hidden-by-search)').length;
    const totalCount = document.querySelectorAll('.section-card').length;
    const result = formatSelectionSummary(selected, playableCount);
    let text = result.text;
    if (searchQuery && visibleCount !== totalCount) {
        text += ' · showing ' + visibleCount + ' matches';
    }

    const summary = document.getElementById('selection-summary');
    const toggleSummary = document.getElementById('category-toggle-summary');
    const mobileSummary = document.getElementById('mobile-selection-summary');
    if (summary) {
        summary.textContent = categoryPickerExpanded ? text : '';
        summary.className = 'text-sm mt-3 ' + (result.isError ? 'text-amber-400' : 'text-slate-400');
    }
    if (toggleSummary) {
        toggleSummary.textContent = text;
        toggleSummary.className = 'text-sm truncate mt-0.5 ' + (result.isError ? 'text-amber-400' : 'text-slate-400');
    }
    if (mobileSummary) {
        mobileSummary.textContent = text;
        mobileSummary.className = 'text-xs text-center mb-2 truncate ' + (result.isError ? 'text-amber-400' : 'text-slate-400');
    }
    setStartButtonsEnabled(!result.isError);
}

function renderSectionCards() {
    const container = document.getElementById('section-cards');
    container.innerHTML = '';
    Object.keys(allSections).forEach(function (section) {
        const count = sectionCardCount(section);
        if (count === 0) return;
        const playable = count >= MIN_CARDS;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'section-card';
        card.dataset.section = section;
        card.setAttribute('aria-pressed', 'false');
        if (!playable) {
            card.disabled = true;
            card.classList.add('jp-section-disabled');
        }

        const nameEl = document.createElement('div');
        nameEl.className = 'section-card-name';
        nameEl.textContent = section;
        const countEl = document.createElement('span');
        countEl.className = 'section-card-count';
        countEl.textContent = playable
            ? (count + (count === 1 ? ' card' : ' cards'))
            : (count + ' cards · need ' + MIN_CARDS);

        const checkEl = document.createElement('span');
        checkEl.className = 'section-card-check';
        checkEl.setAttribute('aria-hidden', 'true');
        checkEl.textContent = '\u2713';

        const meta = document.createElement('div');
        meta.className = 'section-card-meta';
        meta.appendChild(countEl);
        meta.appendChild(checkEl);

        card.appendChild(nameEl);
        card.appendChild(meta);
        if (playable) {
            card.addEventListener('click', function () { toggleSectionCard(card); });
        }
        container.appendChild(card);
    });
}

function toggleSectionCard(card) {
    const selected = card.classList.contains('selected');
    if (!selected && getSelectedSections().length >= BOARD_CATEGORIES) {
        return;
    }
    setCardSelected(card, !selected);
    updateSelectionSummary();
}

function resolveTeamNames() {
    numTeams = parseInt(document.getElementById('num-teams').value, 10) || 2;
    teamNames = [];
    for (let i = 0; i < numTeams; i++) {
        const input = document.getElementById('team-name-' + (i + 1));
        let name = input ? input.value.trim() : '';
        if (!name) name = 'Team ' + String.fromCharCode(65 + i);
        teamNames.push(name);
    }
}

function buildBoard(sectionNames) {
    board = sectionNames.map(function (name) {
        const cards = shuffle(allSections[name] || []).slice(0, BOARD_ROWS);
        return {
            name: name,
            cells: cards.map(function (card, index) {
                return { value: VALUES[index], card: card, used: false };
            })
        };
    });
}

function unusedCount() {
    let n = 0;
    board.forEach(function (col) {
        col.cells.forEach(function (cell) {
            if (!cell.used) n += 1;
        });
    });
    return n;
}

function teamColor(index) {
    return TEAM_COLORS[index % TEAM_COLORS.length];
}

function renderScores() {
    const wrap = document.getElementById('jp-scores');
    wrap.innerHTML = '';
    teamNames.forEach(function (name, index) {
        const c = teamColor(index);
        const chip = document.createElement('div');
        chip.className = 'jp-score-chip';
        chip.style.backgroundColor = c.panelBg;
        chip.style.borderColor = c.border;
        chip.style.color = c.text;
        const label = document.createElement('span');
        label.className = 'jp-score-name';
        label.style.color = c.accent;
        label.textContent = name;
        const value = document.createElement('span');
        value.className = 'jp-score-value';
        value.style.color = c.score;
        value.textContent = String(scores[index]);
        chip.appendChild(label);
        chip.appendChild(value);
        wrap.appendChild(chip);
    });
}

function renderBoard() {
    const grid = document.getElementById('jp-grid');
    grid.innerHTML = '';
    board.forEach(function (col) {
        const head = document.createElement('div');
        head.className = 'jp-cat';
        head.textContent = col.name;
        grid.appendChild(head);
    });
    for (let row = 0; row < BOARD_ROWS; row++) {
        board.forEach(function (col, colIndex) {
            const cell = col.cells[row];
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'jp-cell' + (cell.used ? ' used' : '');
            btn.disabled = !!cell.used || guestMode || jpWaiting;
            if (!cell.used) {
                btn.textContent = cell.value;
                if (!guestMode && !jpWaiting) {
                    btn.addEventListener('click', function () { openClue(colIndex, row); });
                }
            }
            grid.appendChild(btn);
        });
    }
}

function showBoard() {
    gameActive = true;
    document.body.classList.add('jp-playing');
    document.getElementById('setup-screen').hidden = true;
    document.getElementById('mobile-start-bar').classList.add('hidden');
    document.getElementById('board-screen').classList.add('is-open');
    renderScores();
    renderBoard();
}

function hideBoard() {
    gameActive = false;
    jpWaiting = false;
    document.body.classList.remove('jp-playing');
    document.body.classList.remove('jp-guest');
    document.getElementById('setup-screen').hidden = false;
    document.getElementById('mobile-start-bar').classList.remove('hidden');
    document.getElementById('board-screen').classList.remove('is-open');
    document.getElementById('jp-overlay').classList.add('hidden');
    refreshJpRoomUi();
}

function startGame() {
    if (guestMode) return;
    const selected = getSelectedSections();
    if (selected.length !== BOARD_CATEGORIES) return;
    const short = selected.filter(function (name) { return !isPlayableSection(name); });
    if (short.length) return;
    resolveTeamNames();
    scores = teamNames.map(function () { return 0; });
    buildBoard(selected);
    const withOthers = document.getElementById('jp-with-others') && document.getElementById('jp-with-others').checked;
    if (withOthers) {
        startHostedGame();
        return;
    }
    closeRoomSession(false);
    jpWaiting = false;
    showBoard();
    sendJeopState();
    sendJeopScores();
}

async function startHostedGame() {
    showSetupError('');
    if (typeof createRoom !== 'function' || typeof openRoomSocket !== 'function' ||
        typeof roomsConfigured !== 'function' || !roomsConfigured()) {
        showSetupError('Join rooms are not available yet. Use this device only, or try again later.');
        return;
    }
    setStartButtonsEnabled(false);
    try {
        const created = await createRoom({ game: 'jeop' });
        hostClosing = false;
        hostReconnectTries = 0;
        hostToken = created.hostToken;
        roomCode = created.code;
        guestCount = 0;
        jpWaiting = true;
        connectHostSocket(false);
        saveHostRoom();
    } catch (e) {
        showSetupError(e.message || 'Could not open a join room.');
        setStartButtonsEnabled(true);
        return;
    }
    setStartButtonsEnabled(true);
    showBoard();
    refreshJpRoomUi();
    sendJeopState();
    sendJeopScores();
}

function beginJpGame() {
    if (guestMode || !jpWaiting) return;
    jpWaiting = false;
    refreshJpRoomUi();
    renderBoard();
    sendJeopState();
    sendJeopScores();
    saveHostRoom();
}

function openClue(colIndex, row) {
    if (guestMode || jpWaiting) return;
    const col = board[colIndex];
    const cell = col && col.cells[row];
    if (!cell || cell.used) return;
    cell.used = true;
    activeClue = {
        colIndex: colIndex,
        row: row,
        category: col.name,
        value: cell.value,
        card: cell.card
    };
    answerRevealed = false;
    penalizedTeams = {};
    renderBoard();

    document.getElementById('jp-overlay-meta').textContent = col.name + ' · ' + cell.value;
    document.getElementById('jp-overlay-clue').textContent = cell.card.q || '';
    const answerEl = document.getElementById('jp-overlay-answer');
    answerEl.textContent = cell.card.a || '';
    answerEl.classList.add('hidden');
    document.getElementById('jp-show-answer').classList.remove('hidden');
    document.getElementById('jp-award').classList.add('hidden');
    document.getElementById('jp-overlay').classList.remove('hidden');
    sendJeopState();
    saveHostRoom();
}

function revealAnswer() {
    if (guestMode || !activeClue) return;
    answerRevealed = true;
    document.getElementById('jp-overlay-answer').classList.remove('hidden');
    document.getElementById('jp-show-answer').classList.add('hidden');
    renderAwardButtons();
    document.getElementById('jp-award').classList.remove('hidden');
    sendJeopState();
    saveHostRoom();
}

function renderAwardButtons() {
    const wrap = document.getElementById('jp-award-teams');
    wrap.innerHTML = '';
    teamNames.forEach(function (name, index) {
        const c = teamColor(index);
        const row = document.createElement('div');
        row.className = 'jp-award-row';
        row.style.backgroundColor = c.panelBg;
        row.style.borderColor = c.border;
        const label = document.createElement('span');
        label.className = 'jp-award-name';
        label.style.color = c.accent;
        label.textContent = name;
        const minus = document.createElement('button');
        minus.type = 'button';
        minus.className = 'jp-award-btn jp-award-minus';
        minus.textContent = '−' + activeClue.value;
        minus.disabled = !!penalizedTeams[index];
        minus.addEventListener('click', function () { scoreTeam(index, -1); });
        const plus = document.createElement('button');
        plus.type = 'button';
        plus.className = 'jp-award-btn jp-award-plus';
        plus.textContent = '+' + activeClue.value;
        plus.style.backgroundColor = c.border;
        plus.style.color = c.skipText || '#0a1220';
        plus.addEventListener('click', function () { scoreTeam(index, 1); });
        row.appendChild(label);
        row.appendChild(minus);
        row.appendChild(plus);
        wrap.appendChild(row);
    });
}

function scoreTeam(index, sign) {
    if (guestMode || !activeClue || !answerRevealed) return;
    if (sign < 0) {
        if (penalizedTeams[index]) return;
        penalizedTeams[index] = true;
        scores[index] += -activeClue.value;
        renderScores();
        renderAwardButtons();
        sendJeopScores();
        saveHostRoom();
        return;
    }
    scores[index] += activeClue.value;
    renderScores();
    sendJeopScores();
    closeClue();
}

function closeClue() {
    if (guestMode) return;
    activeClue = null;
    answerRevealed = false;
    document.getElementById('jp-overlay').classList.add('hidden');
    sendJeopState();
    saveHostRoom();
    if (unusedCount() === 0) {
        showResults();
    }
}

function requestEndGame() {
    if (guestMode || !gameActive) return;
    const left = unusedCount();
    if (left === 0) {
        showResults();
        return;
    }
    const text = document.getElementById('end-confirm-text');
    text.textContent = left + (left === 1 ? ' clue is' : ' clues are') + ' still on the board. End the game anyway?';
    document.getElementById('end-round-confirm-modal').classList.remove('hidden');
}

function cancelEndGame() {
    document.getElementById('end-round-confirm-modal').classList.add('hidden');
}

function confirmEndGame() {
    document.getElementById('end-round-confirm-modal').classList.add('hidden');
    showResults();
}

function showResults() {
    gameActive = false;
    jpWaiting = false;
    document.getElementById('jp-overlay').classList.add('hidden');
    document.getElementById('end-round-confirm-modal').classList.add('hidden');
    sendJeopScores();
    sendJeopState({ results: true });
    saveHostRoom();
    const ranked = teamNames.map(function (name, index) {
        return { name: name, score: scores[index], color: teamColor(index) };
    }).sort(function (a, b) { return b.score - a.score; });
    const wrap = document.getElementById('final-scores');
    wrap.innerHTML = '';
    const top = ranked[0] ? ranked[0].score : 0;
    const winners = ranked.filter(function (row) { return row.score === top; });
    const headline = document.createElement('p');
    headline.className = 'text-lg font-semibold mb-4';
    if (winners.length > 1) {
        headline.textContent = 'Tie: ' + winners.map(function (row) { return row.name; }).join(' and ');
    } else if (winners[0]) {
        headline.textContent = winners[0].name + ' wins';
    }
    wrap.appendChild(headline);
    ranked.forEach(function (row) {
        const line = document.createElement('p');
        line.style.color = row.color.accent;
        line.textContent = row.name + ' · ' + row.score;
        wrap.appendChild(line);
    });
    document.getElementById('end-round-modal').classList.remove('hidden');
}

function playAgain() {
    document.getElementById('end-round-modal').classList.add('hidden');
    if (guestMode) {
        window.location.href = 'join.html';
        return;
    }
    closeRoomSession(true);
    hideBoard();
    board = [];
    scores = [];
    activeClue = null;
}

function isHostingJeop() {
    return !guestMode && !!roomCode && !!hostToken;
}

function jpInviteBlurb() {
    return 'Scan the QR, or copy and send the link. Guests see the board and clues; the answer appears when you reveal it.';
}

function refreshJpRoomUi() {
    const hostBar = document.getElementById('jp-host-bar');
    if (hostBar) hostBar.hidden = !isHostingJeop();
    if (typeof updateJoinHostBadge === 'function') {
        updateJoinHostBadge('jp', {
            guest: guestMode,
            code: roomCode,
            guestCount: guestCount
        });
    }
    if (typeof updateJoinReady === 'function') {
        updateJoinReady('jp', {
            waiting: jpWaiting,
            guest: guestMode,
            hostAway: hostAway,
            code: roomCode,
            guestCount: guestCount
        });
    }
}

function sendJeopState(extra) {
    extra = extra || {};
    if (guestMode || !roomSession || roomSession.role !== 'host') return;
    const payload = {
        type: 'jeop',
        waiting: !!jpWaiting,
        results: !!extra.results,
        packTitle: (currentPack && currentPack.title) || 'Jeopardy'
    };
    if (!jpWaiting) {
        payload.categories = board.map(function (col) { return col.name; });
        payload.cells = [];
        for (let row = 0; row < BOARD_ROWS; row++) {
            board.forEach(function (col) {
                const cell = col.cells[row];
                payload.cells.push({ used: !!(cell && cell.used), value: cell ? cell.value : 0 });
            });
        }
        if (activeClue) {
            payload.overlay = {
                open: true,
                revealed: !!answerRevealed,
                category: activeClue.category,
                value: activeClue.value,
                q: (activeClue.card && activeClue.card.q) || ''
            };
            if (answerRevealed && activeClue.card) payload.overlay.a = activeClue.card.a || '';
        } else {
            payload.overlay = { open: false };
        }
    }
    roomSession.send(payload);
}

function sendJeopScores() {
    if (guestMode || !roomSession || roomSession.role !== 'host') return;
    const teams = teamNames.map(function (name, i) {
        return { name: name, score: Number.isFinite(scores[i]) ? scores[i] : 0 };
    });
    if (!teams.length) return;
    roomSession.send({ type: 'scores', teams: teams });
}

function serializeJpBoard() {
    return board.map(function (col) {
        return {
            name: col.name,
            cells: col.cells.map(function (cell) {
                return {
                    value: cell.value,
                    used: !!cell.used,
                    q: cell.card ? cell.card.q : '',
                    a: cell.card ? cell.card.a : '',
                    id: cell.card ? cell.card.id : ''
                };
            })
        };
    });
}

function restoreJpBoard(savedBoard) {
    board = (savedBoard || []).map(function (col) {
        return {
            name: col.name,
            cells: (col.cells || []).map(function (cell) {
                return {
                    value: cell.value,
                    used: !!cell.used,
                    card: { id: cell.id, q: cell.q, a: cell.a }
                };
            })
        };
    });
}

function saveHostRoom() {
    if (guestMode || !roomCode || !hostToken) return;
    try {
        sessionStorage.setItem(HOST_ROOM_KEY, JSON.stringify({
            code: roomCode,
            hostToken: hostToken,
            source: packQuery.source,
            mode: packQuery.mode,
            pack: packQuery.pack,
            waiting: jpWaiting,
            teamNames: teamNames,
            scores: scores,
            board: serializeJpBoard(),
            activeClue: activeClue ? {
                colIndex: activeClue.colIndex,
                row: activeClue.row,
                category: activeClue.category,
                value: activeClue.value,
                q: activeClue.card ? activeClue.card.q : '',
                a: activeClue.card ? activeClue.card.a : '',
                id: activeClue.card ? activeClue.card.id : ''
            } : null,
            answerRevealed: answerRevealed,
            penalizedTeams: penalizedTeams,
            savedAt: Date.now()
        }));
    } catch (e) { /* ignore quota */ }
}

function loadHostRoom() {
    try {
        const raw = sessionStorage.getItem(HOST_ROOM_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !data.code || !data.hostToken) return null;
        if (data.savedAt && Date.now() - data.savedAt > 4 * 60 * 60 * 1000) {
            sessionStorage.removeItem(HOST_ROOM_KEY);
            return null;
        }
        return data;
    } catch (e) {
        return null;
    }
}

function clearHostRoom() {
    try { sessionStorage.removeItem(HOST_ROOM_KEY); } catch (e) { /* ignore */ }
}

function connectHostSocket(resume) {
    if (typeof openRoomSocket !== 'function' || !roomCode || !hostToken) return;
    roomSession = openRoomSocket({
        code: roomCode,
        role: 'host',
        hostToken: hostToken,
        onEvent: onHostRoomEvent,
        onClose: onHostRoomClose,
        onOpen: function () {
            hostReconnectTries = 0;
            sendJeopState();
            sendJeopScores();
            saveHostRoom();
        },
        onError: function () {
            if (resume) hostRoomLost();
        }
    });
}

function scheduleHostReconnect() {
    if (hostClosing || guestMode || !roomCode || !hostToken) return;
    if (hostReconnectTimer) return;
    hostReconnectTries += 1;
    if (hostReconnectTries > 8) {
        hostRoomLost();
        return;
    }
    hostReconnectTimer = setTimeout(function () {
        hostReconnectTimer = null;
        if (hostClosing || roomSession || !hostToken) return;
        connectHostSocket(true);
    }, 400 * hostReconnectTries);
}

function showJpLeave(title, text, goJoin) {
    const titleEl = document.getElementById('jp-leave-title');
    const textEl = document.getElementById('jp-leave-text');
    const modal = document.getElementById('jp-leave-modal');
    if (titleEl) titleEl.textContent = title || 'Room ended';
    if (textEl) textEl.textContent = text || 'This room is no longer available.';
    if (modal) {
        modal.dataset.goJoin = goJoin ? '1' : '';
        modal.classList.remove('hidden');
    }
}

function hostRoomLost() {
    clearHostRoom();
    hostToken = '';
    showJpLeave('Room ended', 'This room is no longer available. Start again from setup.', false);
}

function closeRoomSession(end) {
    if (end) hostClosing = true;
    if (hostReconnectTimer) {
        clearTimeout(hostReconnectTimer);
        hostReconnectTimer = null;
    }
    const session = roomSession;
    roomSession = null;
    if (end) {
        if (session && session.role === 'host') session.send({ type: 'ended' });
        clearHostRoom();
        hostToken = '';
        roomCode = '';
        guestCount = 0;
    }
    if (session) session.close();
    refreshJpRoomUi();
}

function onHostRoomEvent(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'guests') {
        guestCount = typeof msg.n === 'number' ? msg.n : 0;
        refreshJpRoomUi();
        return;
    }
    if (msg.type === 'need-snapshot') {
        sendJeopState();
        sendJeopScores();
    }
}

function onHostRoomClose() {
    if (hostClosing) return;
    roomSession = null;
    if (guestMode || !hostToken || !roomCode) return;
    scheduleHostReconnect();
}

function applyGuestScores(msg) {
    const teams = Array.isArray(msg.teams) ? msg.teams.slice(0, 4) : [];
    if (!teams.length) return;
    teamNames = teams.map(function (t, i) {
        const name = t && typeof t.name === 'string' ? t.name.trim().slice(0, 24) : '';
        return name || ('Team ' + (i + 1));
    });
    scores = teams.map(function (t) {
        const n = t && typeof t.score === 'number' ? t.score : parseInt(t && t.score, 10);
        return Number.isFinite(n) ? n : 0;
    });
    renderScores();
}

function applyGuestOverlay(overlay) {
    const overlayEl = document.getElementById('jp-overlay');
    if (!overlay || !overlay.open) {
        if (overlayEl) overlayEl.classList.add('hidden');
        return;
    }
    document.getElementById('jp-overlay-meta').textContent =
        (overlay.category || '') + (overlay.value ? ' · ' + overlay.value : '');
    document.getElementById('jp-overlay-clue').textContent = overlay.q || '';
    const answerEl = document.getElementById('jp-overlay-answer');
    if (overlay.revealed) {
        answerEl.textContent = overlay.a || '';
        answerEl.classList.remove('hidden');
    } else {
        answerEl.textContent = '';
        answerEl.classList.add('hidden');
    }
    document.getElementById('jp-show-answer').classList.add('hidden');
    document.getElementById('jp-award').classList.add('hidden');
    overlayEl.classList.remove('hidden');
}

function applyGuestJeop(msg) {
    hostAway = false;
    jpWaiting = !!msg.waiting;
    refreshJpRoomUi();
    if (msg.packTitle) {
        document.title = msg.packTitle + ' · Jeopardy';
    }
    if (msg.results) {
        showGuestResults();
        return;
    }
    if (jpWaiting) return;
    const cats = Array.isArray(msg.categories) ? msg.categories : [];
    const cells = Array.isArray(msg.cells) ? msg.cells : [];
    board = cats.map(function (name, colIndex) {
        return {
            name: name,
            cells: [0, 1, 2, 3, 4].map(function (row) {
                const cell = cells[row * cats.length + colIndex] || {};
                return { value: cell.value || VALUES[row], used: !!cell.used, card: null };
            })
        };
    });
    renderBoard();
    applyGuestOverlay(msg.overlay);
}

function showGuestResults() {
    const ranked = teamNames.map(function (name, index) {
        return { name: name, score: scores[index], color: teamColor(index) };
    }).sort(function (a, b) { return b.score - a.score; });
    const wrap = document.getElementById('final-scores');
    wrap.innerHTML = '';
    ranked.forEach(function (row) {
        const line = document.createElement('p');
        line.style.color = row.color.accent;
        line.textContent = row.name + ' · ' + row.score;
        wrap.appendChild(line);
    });
    document.getElementById('jp-overlay').classList.add('hidden');
    document.getElementById('end-round-modal').classList.remove('hidden');
}

function onGuestRoomEvent(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'jeop') {
        applyGuestJeop(msg);
        return;
    }
    if (msg.type === 'scores') {
        applyGuestScores(msg);
        return;
    }
    if (msg.type === 'host-away') {
        hostAway = true;
        refreshJpRoomUi();
        return;
    }
    if (msg.type === 'host-back') {
        hostAway = false;
        refreshJpRoomUi();
        return;
    }
    if (msg.type === 'ended') {
        closeRoomSession(false);
        showJpLeave('The host ended this game', 'Ask for a new code if they start again.', true);
    }
}

function restoreSavedHostSession(saved) {
    hostToken = saved.hostToken;
    roomCode = saved.code;
    jpWaiting = !!saved.waiting;
    teamNames = Array.isArray(saved.teamNames) ? saved.teamNames.slice() : ['Team A', 'Team B'];
    scores = Array.isArray(saved.scores) ? saved.scores.slice() : teamNames.map(function () { return 0; });
    restoreJpBoard(saved.board);
    answerRevealed = !!saved.answerRevealed;
    penalizedTeams = saved.penalizedTeams || {};
    if (saved.activeClue) {
        const clue = saved.activeClue;
        activeClue = {
            colIndex: clue.colIndex,
            row: clue.row,
            category: clue.category,
            value: clue.value,
            card: { id: clue.id, q: clue.q, a: clue.a }
        };
    } else {
        activeClue = null;
    }
    guestMode = false;
    hostClosing = false;
    hostAway = false;
    showBoard();
    if (activeClue) {
        document.getElementById('jp-overlay-meta').textContent = activeClue.category + ' · ' + activeClue.value;
        document.getElementById('jp-overlay-clue').textContent = (activeClue.card && activeClue.card.q) || '';
        const answerEl = document.getElementById('jp-overlay-answer');
        answerEl.textContent = (activeClue.card && activeClue.card.a) || '';
        if (answerRevealed) {
            answerEl.classList.remove('hidden');
            document.getElementById('jp-show-answer').classList.add('hidden');
            renderAwardButtons();
            document.getElementById('jp-award').classList.remove('hidden');
        } else {
            answerEl.classList.add('hidden');
            document.getElementById('jp-show-answer').classList.remove('hidden');
            document.getElementById('jp-award').classList.add('hidden');
        }
        document.getElementById('jp-overlay').classList.remove('hidden');
    }
    connectHostSocket(true);
    refreshJpRoomUi();
}

function joinAsGuest(code) {
    if (typeof openRoomSocket !== 'function' || typeof roomsConfigured !== 'function' || !roomsConfigured()) {
        showSetupError('Join rooms are not available yet.');
        return;
    }
    guestMode = true;
    jpWaiting = true;
    hostAway = false;
    document.body.classList.add('jp-guest');
    showBoard();
    refreshJpRoomUi();
    try {
        roomCode = typeof normalizeRoomCode === 'function' ? normalizeRoomCode(code) : String(code || '').toUpperCase();
        roomSession = openRoomSocket({
            code: roomCode,
            role: 'guest',
            onEvent: onGuestRoomEvent,
            onClose: function () {
                if (!roomSession || !guestMode) return;
                roomSession = null;
                showJpLeave('Disconnected', 'The room closed, or the host left.', true);
            },
            onError: function () {
                showJpLeave('Could not join', 'Check the code and try again.', true);
            }
        });
    } catch (e) {
        guestMode = false;
        document.body.classList.remove('jp-guest');
        hideBoard();
        showSetupError(e.message || 'Could not join that room.');
    }
}

function bindJpRoomUi() {
    const startBtn = document.getElementById('jp-ready-start');
    const inviteBtn = document.getElementById('jp-ready-invite');
    const cancelBtn = document.getElementById('jp-ready-cancel');
    const barInvite = document.getElementById('jp-invite');
    const barQr = document.getElementById('jp-bar-qr');
    const leaveOk = document.getElementById('jp-leave-ok');
    function openInvite() {
        if (guestMode || !roomCode) return;
        openJoinInvite(roomCode, { blurb: jpInviteBlurb() });
    }
    if (startBtn) startBtn.addEventListener('click', beginJpGame);
    if (inviteBtn) inviteBtn.addEventListener('click', openInvite);
    if (barInvite) barInvite.addEventListener('click', openInvite);
    if (barQr) barQr.addEventListener('click', openInvite);
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
            closeRoomSession(true);
            hideBoard();
        });
    }
    if (typeof bindJoinInviteModal === 'function') {
        bindJoinInviteModal(function () { return roomCode; }, 'Join Jeopardy');
    }
    if (leaveOk) {
        leaveOk.addEventListener('click', function () {
            const modal = document.getElementById('jp-leave-modal');
            if (modal) modal.classList.add('hidden');
            if (guestMode || (modal && modal.dataset.goJoin === '1')) {
                window.location.href = 'join.html';
                return;
            }
            closeRoomSession(true);
            hideBoard();
        });
    }
    window.addEventListener('pagehide', function () {
        if (!guestMode && roomCode && hostToken) saveHostRoom();
    });
}

function showSetupError(message) {
    const el = document.getElementById('setup-error');
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || '';
}

async function initJeopardy() {
    bindJpRoomUi();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
        joinAsGuest(roomParam);
        return;
    }
    const saved = loadHostRoom();
    const source = (saved && saved.source) || params.get('source') || 'official';
    currentModeId = (saved && saved.mode) || params.get('mode') || 'bible';
    const packId = (saved && saved.pack) || params.get('pack');
    packQuery = { source: source, mode: currentModeId, pack: packId || '' };
    const back = document.getElementById('back-to-packs');
    const resultsBack = document.getElementById('results-back');
    const packsHref = 'mode.html?mode=' + encodeURIComponent(currentModeId) + '&game=jeopardy';
    if (back) back.href = packsHref;
    if (resultsBack) {
        resultsBack.href = packsHref;
        resultsBack.addEventListener('click', function () {
            closeRoomSession(true);
        });
    }

    try {
        currentPack = await resolvePlayPack(source, currentModeId, packId);
        allSections = (currentPack && currentPack.sections) || {};
        document.title = (currentPack.title || 'Jeopardy') + ' · Jeopardy';
        const title = document.getElementById('pack-title');
        const subtitle = document.getElementById('pack-subtitle');
        if (title) title.textContent = currentPack.title || 'Jeopardy';
        if (subtitle) subtitle.textContent = 'Pick 6 categories and name the teams';
        renderSectionCards();
        updateTeamNameInputs();
        setCategoryPickerExpanded(false);
        updateSelectionSummary();
        if (saved) restoreSavedHostSession(saved);
    } catch (err) {
        showSetupError(err.message || 'Could not load this pack.');
        setStartButtonsEnabled(false);
        document.getElementById('mobile-start-bar').classList.add('hidden');
    }
}

window.addEventListener('DOMContentLoaded', function () {
    initJeopardy();
});
