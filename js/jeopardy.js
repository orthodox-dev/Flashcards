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

        const body = document.createElement('div');
        body.className = 'section-card-body';
        const nameEl = document.createElement('div');
        nameEl.className = 'section-card-name';
        nameEl.textContent = section;
        const countEl = document.createElement('span');
        countEl.className = 'section-card-count';
        countEl.textContent = playable
            ? (count + (count === 1 ? ' card' : ' cards'))
            : (count + ' cards · need ' + MIN_CARDS);
        body.appendChild(nameEl);
        body.appendChild(countEl);

        const checkEl = document.createElement('span');
        checkEl.className = 'section-card-check';
        checkEl.setAttribute('aria-hidden', 'true');
        checkEl.textContent = '\u2713';

        card.appendChild(body);
        card.appendChild(checkEl);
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
            btn.disabled = !!cell.used;
            if (!cell.used) {
                btn.textContent = cell.value;
                btn.addEventListener('click', function () { openClue(colIndex, row); });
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
    document.body.classList.remove('jp-playing');
    document.getElementById('setup-screen').hidden = false;
    document.getElementById('mobile-start-bar').classList.remove('hidden');
    document.getElementById('board-screen').classList.remove('is-open');
    document.getElementById('jp-overlay').classList.add('hidden');
}

function startGame() {
    const selected = getSelectedSections();
    if (selected.length !== BOARD_CATEGORIES) return;
    const short = selected.filter(function (name) { return !isPlayableSection(name); });
    if (short.length) return;
    resolveTeamNames();
    scores = teamNames.map(function () { return 0; });
    buildBoard(selected);
    showBoard();
}

function openClue(colIndex, row) {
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
}

function revealAnswer() {
    if (!activeClue) return;
    answerRevealed = true;
    document.getElementById('jp-overlay-answer').classList.remove('hidden');
    document.getElementById('jp-show-answer').classList.add('hidden');
    renderAwardButtons();
    document.getElementById('jp-award').classList.remove('hidden');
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
    if (!activeClue || !answerRevealed) return;
    if (sign < 0) {
        if (penalizedTeams[index]) return;
        penalizedTeams[index] = true;
        scores[index] += -activeClue.value;
        renderScores();
        renderAwardButtons();
        return;
    }
    scores[index] += activeClue.value;
    renderScores();
    closeClue();
}

function closeClue() {
    activeClue = null;
    answerRevealed = false;
    document.getElementById('jp-overlay').classList.add('hidden');
    if (unusedCount() === 0) {
        showResults();
    }
}

function requestEndGame() {
    if (!gameActive) return;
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
    document.getElementById('jp-overlay').classList.add('hidden');
    document.getElementById('end-round-confirm-modal').classList.add('hidden');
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
    hideBoard();
    board = [];
    scores = [];
    activeClue = null;
}

function showSetupError(message) {
    const el = document.getElementById('setup-error');
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || '';
}

async function initJeopardy() {
    const params = new URLSearchParams(window.location.search);
    const source = params.get('source') || 'official';
    currentModeId = params.get('mode') || 'bible';
    const packId = params.get('pack');
    const back = document.getElementById('back-to-packs');
    const resultsBack = document.getElementById('results-back');
    const packsHref = 'mode.html?mode=' + encodeURIComponent(currentModeId) + '&game=jeopardy';
    if (back) back.href = packsHref;
    if (resultsBack) resultsBack.href = packsHref;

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
    } catch (err) {
        showSetupError(err.message || 'Could not load this pack.');
        setStartButtonsEnabled(false);
        document.getElementById('mobile-start-bar').classList.add('hidden');
    }
}

window.addEventListener('DOMContentLoaded', function () {
    initJeopardy();
});
