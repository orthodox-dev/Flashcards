let SEEN_STORAGE_KEY_STUDY = 'flashcards-seen-study::shenouda-quizzes';
        let SEEN_STORAGE_KEY_GAME = 'flashcards-seen-game::shenouda-quizzes';
        const SEEN_STORAGE_KEY_LEGACY = 'bible-flashcards-seen';

        let currentPack = null;
        let currentPackSource = 'official';
        let currentPackAudioBase = '';
        let allData = {};
        let currentQuestions = [];
        let fullPool = [];
        let cardHistory = [];
        let historyIndex = -1;
        let sessionLimit = 10;
        let sessionShownCount = 0;
        let studySeenCardIds = new Set();
        let gameSeenCardIds = new Set();
        let sessionActive = false;
        let numTeams = 1;
        let teamNames = ["You"];
        let scores = {};
        let teamGameEnabled = false;
        let teamGameActive = false;
        let teamGameMode = 'free-for-all';
        let activeTeamIndex = 1;
        let cardsPerTeam = 0;
        let sessionDealtCardIds = new Set();
        let categoryPickerExpanded = false;
        let rotationStartTeamIndex = 1;
        let appMode = 'study';
        let studyRotationQueue = [];
        let studyLearnedCount = 0;
        let guestMode = false;
        let flashWaiting = false;
        let roomSession = null;
        let roomCode = "";
        let guestCount = 0;
        let hostToken = "";
        let hostClosing = false;
        let hostReconnectTimer = null;
        let hostReconnectTries = 0;
        let hostAway = false;
        let packQuery = { source: "official", mode: "bible", pack: "shenouda-quizzes" };
        const HOST_ROOM_KEY = "sbs-flash-host";

        function isStudyMode() {
            return teamGameActive === false;
        }

        function isTeamMode() {
            return teamGameActive;
        }

        function isRotationMode() {
            return isTeamMode() && teamGameMode === 'rotation';
        }

        const ROUND_SIZE_STANDARD = [
            { value: '10', label: '10 Questions' },
            { value: '20', label: '20 Questions' },
            { value: '30', label: '30 Questions' },
            { value: 'all', label: 'All Questions' }
        ];

        const ROUND_SIZE_ROTATION = [
            { value: '5', label: '5 cards per team' },
            { value: '7', label: '7 cards per team' },
            { value: '10', label: '10 cards per team' }
        ];

        function isRotationSetup() {
            const teamSection = document.getElementById('team-game-section');
            const modeEl = document.getElementById('team-game-mode');
            return teamGameEnabled &&
                !teamSection.classList.contains('hidden') &&
                modeEl && modeEl.value === 'rotation';
        }

        function getDefaultRoundSize() {
            return isRotationSetup() ? '7' : '10';
        }

        function updateRoundSizeOptions() {
            const select = document.getElementById('round-size');
            const isRotation = isRotationSetup();
            const optionSet = isRotation ? 'rotation' : 'standard';
            const options = isRotation ? ROUND_SIZE_ROTATION : ROUND_SIZE_STANDARD;
            const current = select.value;
            const validValues = options.map(o => o.value);
            const defaultValue = getDefaultRoundSize();
            const optionSetChanged = select.dataset.optionSet && select.dataset.optionSet !== optionSet;
            const newValue = (optionSetChanged || !validValues.includes(current))
                ? defaultValue
                : current;

            select.dataset.optionSet = optionSet;
            select.innerHTML = options.map(o =>
                '<option value="' + o.value + '"' + (o.value === newValue ? ' selected' : '') + '>' + o.label + '</option>'
            ).join('');
        }

        function updateStartButtonLabel() {
            const label = teamGameEnabled ? 'Start Round' : 'Start Studying';
            document.getElementById('start-study-btn').textContent = label;
            document.getElementById('start-study-btn-mobile').textContent = label;
        }

        function updateRoundSizeHint() {
            updateRoundSizeOptions();

            const hint = document.getElementById('round-size-hint');
            const label = document.getElementById('round-size-label');
            const isTeamOpen = teamGameEnabled && !document.getElementById('team-game-section').classList.contains('hidden');
            const modeEl = document.getElementById('team-game-mode');
            const mode = modeEl ? modeEl.value : 'free-for-all';
            const roundVal = document.getElementById('round-size').value;
            const teams = parseInt(document.getElementById('num-teams')?.value || 2);

            if (isTeamOpen && mode === 'rotation') {
                label.textContent = 'Cards per team';
                const perTeam = parseInt(roundVal);
                hint.textContent = teams + ' teams × ' + perTeam + ' cards = ' + (teams * perTeam) + ' total cards this round';
                hint.classList.remove('hidden');
            } else if (isTeamOpen && mode === 'free-for-all') {
                label.textContent = 'Questions per round';
                hint.textContent = 'Every team can guess and score on each card';
                hint.classList.remove('hidden');
            } else if (appMode === 'study') {
                label.textContent = 'Cards to learn';
                hint.textContent = '+ marks a card learned · − keeps it in rotation until you get it';
                hint.classList.remove('hidden');
            } else {
                label.textContent = 'Questions per round';
                hint.classList.add('hidden');
            }

            updateRotationStartOption();
        }

        function setRandomRotationStart(enabled) {
            const btn = document.getElementById('random-rotation-start');
            if (!btn) return;
            btn.classList.toggle('selected', enabled);
            btn.setAttribute('aria-pressed', enabled);
        }

        function toggleRandomRotationStart() {
            const btn = document.getElementById('random-rotation-start');
            if (!btn) return;
            setRandomRotationStart(!btn.classList.contains('selected'));
        }

        function isRandomRotationStartEnabled() {
            const btn = document.getElementById('random-rotation-start');
            return btn && btn.classList.contains('selected');
        }

        function resolveRotationStartTeam() {
            rotationStartTeamIndex = isRandomRotationStartEnabled()
                ? Math.floor(Math.random() * numTeams) + 1
                : 1;
        }

        function updateRotationStartOption() {
            const row = document.getElementById('rotation-start-row');
            if (!row) return;
            const teamSection = document.getElementById('team-game-section');
            const mode = document.getElementById('team-game-mode')?.value;
            const show = teamGameEnabled &&
                teamSection && !teamSection.classList.contains('hidden') &&
                mode === 'rotation';
            row.classList.toggle('hidden', !show);
        }

        function syncActiveTeamFromCardCount() {
            if (!isRotationMode()) {
                activeTeamIndex = 1;
                return;
            }
            if (sessionShownCount <= 0) {
                activeTeamIndex = rotationStartTeamIndex;
                return;
            }
            const startOffset = rotationStartTeamIndex - 1;
            activeTeamIndex = ((sessionShownCount - 1 + startOffset) % numTeams) + 1;
        }

        function getTeamCardNumber() {
            if (!isRotationMode() || sessionShownCount <= 0) return 0;
            return Math.floor((sessionShownCount - 1) / numTeams) + 1;
        }

        // Coptic Orthodox–inspired liturgical colors: gold, red, blue, pearl
        const TEAM_COLORS = [
            { panelBg: '#2A2410', border: '#C9A227', accent: '#E8C547', text: '#FFF8E7', score: '#E8C547', cardBg: '#352C12' },
            { panelBg: '#2A1018', border: '#9B2335', accent: '#D64555', text: '#FFE8EC', score: '#F07178', cardBg: '#3A1520' },
            { panelBg: '#0F1E32', border: '#2B5F8A', accent: '#5B9BD5', text: '#E8F2FC', score: '#7EB8E8', cardBg: '#152A42' },
            { panelBg: '#3D3A36', border: '#FFFBF5', accent: '#FFFFFF', text: '#FFFFFF', score: '#FFFFFF', cardBg: '#4A4743', skipText: '#1a1a18' }
        ];

        function getTeamColor(teamIndex) {
            return TEAM_COLORS[(teamIndex - 1) % TEAM_COLORS.length];
        }

        function applyQuestionCardTheme(teamIndex) {
            const flipCard = document.getElementById('flip-card');
            if (!flipCard) return;
            if (isRotationMode() && teamIndex) {
                const c = getTeamColor(teamIndex);
                flipCard.style.setProperty('--card-front-bg', c.cardBg);
                flipCard.style.setProperty('--card-front-border', c.border);
                flipCard.style.setProperty('--card-front-text', c.text);
                flipCard.style.setProperty('--card-front-label', c.accent);
                flipCard.style.setProperty('--card-cross-opacity', teamIndex === 4 ? '0.09' : '0.08');
            } else {
                flipCard.style.removeProperty('--card-front-bg');
                flipCard.style.removeProperty('--card-front-border');
                flipCard.style.removeProperty('--card-front-text');
                flipCard.style.removeProperty('--card-front-label');
                flipCard.style.setProperty('--card-cross-opacity', '0.07');
            }
        }

        async function loadData() {
            bindFlashRoomUi();
            const params = new URLSearchParams(window.location.search);
            const roomParam = params.get('room');
            if (roomParam) {
                joinAsGuest(roomParam);
                return;
            }
            const saved = loadHostRoom();
            const source = (saved && saved.source) || params.get('source') || 'official';
            const mode = (saved && saved.mode) || params.get('mode') || 'bible';
            const packId = (saved && saved.pack) || params.get('pack') || 'shenouda-quizzes';
            packQuery = { source: source, mode: mode, pack: packId };
            try {
                currentPack = await resolvePlayPack(source, mode, packId);
                currentPackSource = currentPack.sourceType || source;
                currentPackAudioBase = currentPack.audioBase || '';
                if (packHasSpeech(currentPack)) prefetchSpeechVoices();
                allData = { sections: currentPack.sections };
                assignCardIds();
                SEEN_STORAGE_KEY_STUDY = seenStorageKey('study', currentPack.id);
                SEEN_STORAGE_KEY_GAME = seenStorageKey('game', currentPack.id);
                migrateLegacyBibleSeen(currentPack.id);
                loadSeenCards();
                renderSectionCards();
                renderAlphabetChart();
                updateSpeechVoiceHint(currentPack);
                applyStudyDefaults();
                applyPackChrome();
                if (saved) await resumeHostRoom();
            } catch (err) {
                showLoadError(err);
            }
        }

        function applyPackChrome() {
            const title = currentPack && currentPack.title ? currentPack.title : 'Flashcards';
            document.title = title;
            const heading = document.getElementById('pack-title');
            if (heading) heading.textContent = title;
            const subtitle = document.getElementById('pack-subtitle');
            if (subtitle) {
                subtitle.textContent = currentPack.source || currentPack.description || '';
            }
            const modeLink = document.getElementById('back-to-mode');
            if (modeLink && currentPack.mode) {
                let href = 'mode.html?mode=' + encodeURIComponent(currentPack.mode);
                const game = new URLSearchParams(window.location.search).get('game');
                if (game) href += '&game=' + encodeURIComponent(game);
                modeLink.href = href;
            }
        }

        function getAlphabetSection() {
            const sections = (currentPack && currentPack.sections) || {};
            const key = Object.keys(sections).find(function (name) {
                return name.toLowerCase() === 'alphabet';
            });
            return key ? { name: key, cards: sections[key] || [] } : null;
        }

        function glyphCasePair(text) {
            const q = String(text || '').trim().replace(/[\u0300-\u036F]/g, '');
            if (q.length !== 1) return null;
            const lower = q.toLowerCase();
            const upper = q.toUpperCase();
            if (lower === upper) return null;
            return { upper: upper, lower: lower };
        }

        function fillGlyphPair(el, pair) {
            el.textContent = '';
            const upper = document.createElement('span');
            upper.className = 'glyph-upper';
            upper.textContent = pair.upper;
            const lower = document.createElement('span');
            lower.className = 'glyph-lower';
            lower.textContent = pair.lower;
            el.appendChild(upper);
            el.appendChild(lower);
        }

        function renderAlphabetChart() {
            const wrap = document.getElementById('alphabet-chart');
            const grid = document.getElementById('alphabet-chart-grid');
            if (!wrap || !grid) return;
            const found = getAlphabetSection();
            if (!found || !found.cards.length) {
                wrap.hidden = true;
                return;
            }
            wrap.hidden = false;
            grid.innerHTML = '';
            found.cards.forEach(function (card) {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'alphabet-chart-cell';
                const letterName = (card.hint || String(card.a || '').split('—')[0] || '').trim();
                cell.setAttribute('aria-label', 'Play ' + (letterName || card.q));
                const letter = document.createElement('div');
                letter.className = 'alphabet-chart-letter';
                if (isCopticScript(card.q)) {
                    letter.classList.add('is-coptic');
                    letter.lang = 'cop';
                    letter.dir = 'ltr';
                } else {
                    letter.lang = 'ar';
                    letter.dir = 'rtl';
                }
                const pair = glyphCasePair(card.q);
                if (pair) {
                    letter.classList.add('has-case-pair');
                    fillGlyphPair(letter, pair);
                } else {
                    letter.textContent = card.q;
                }
                const name = document.createElement('div');
                name.className = 'alphabet-chart-name';
                name.textContent = letterName;
                cell.appendChild(letter);
                cell.appendChild(name);
                cell.addEventListener('click', function () {
                    playAlphabetLetter(card, cell);
                });
                grid.appendChild(cell);
            });
        }

        function playAlphabetLetter(card, cell) {
            document.querySelectorAll('.alphabet-chart-cell.is-playing').forEach(function (el) {
                el.classList.remove('is-playing');
            });
            if (cell) cell.classList.add('is-playing');
            playPronunciation(card, 'q', currentPack);
        }

        function onPronunciationPlaying(playing) {
            const replay = document.getElementById('replay-pronunciation-btn');
            if (replay) replay.classList.toggle('is-playing', playing);
            if (!playing) {
                document.querySelectorAll('.alphabet-chart-cell.is-playing').forEach(function (el) {
                    el.classList.remove('is-playing');
                });
            }
        }

        function isAlphabetChartOpen() {
            const body = document.getElementById('alphabet-chart-body');
            return !!(body && body.classList.contains('expanded'));
        }

        function ensureSetupScrollSpacer() {
            let spacer = document.getElementById('setup-scroll-spacer');
            if (spacer) return spacer;
            spacer = document.createElement('div');
            spacer.id = 'setup-scroll-spacer';
            spacer.setAttribute('aria-hidden', 'true');
            const screen = document.getElementById('selection-screen');
            if (screen) screen.appendChild(spacer);
            return spacer;
        }

        function clearSetupScrollSpacerIfIdle() {
            if (isAlphabetChartOpen() || categoryPickerExpanded) return;
            const spacer = document.getElementById('setup-scroll-spacer');
            if (spacer) spacer.style.height = '0px';
        }

        function scrollSetupSectionIntoView(el) {
            if (!el) return;
            const spacer = ensureSetupScrollSpacer();
            const doc = document.scrollingElement || document.documentElement;
            const viewport = window.innerHeight || doc.clientHeight;
            const needed = Math.max(0, viewport - el.offsetHeight);
            const spacerHeight = spacer ? spacer.offsetHeight : 0;
            const elBottom = el.getBoundingClientRect().bottom + (window.pageYOffset || doc.scrollTop);
            const below = doc.scrollHeight - elBottom - spacerHeight;
            if (spacer) spacer.style.height = Math.max(0, needed - below) + 'px';
            el.scrollIntoView({ block: 'start', behavior: 'auto' });
        }

        function toggleAlphabetChart() {
            const body = document.getElementById('alphabet-chart-body');
            const chevron = document.getElementById('alphabet-chart-chevron');
            const toggle = document.getElementById('alphabet-chart-toggle');
            if (!body) return;
            const open = !body.classList.contains('expanded');
            body.classList.toggle('expanded', open);
            body.classList.toggle('collapsed', !open);
            if (chevron) chevron.innerHTML = open ? '&#9650;' : '&#9660;';
            if (toggle) toggle.setAttribute('aria-expanded', open);
            if (open) scrollSetupSectionIntoView(document.getElementById('alphabet-chart') || toggle);
            else clearSetupScrollSpacerIfIdle();
        }

        function showLoadError(err) {
            const screen = document.getElementById('selection-screen');
            if (!screen) return;
            screen.innerHTML = '<div class="panel rounded-2xl shadow p-6"><p class="hub-error">Could not load this pack. ' +
                (err && err.message ? err.message : '') +
                '</p><p class="mt-4"><a href="index.html" class="text-emerald-400 underline">Back to home</a></p></div>';
            setMobileStartBarVisible(false);
        }

        function syncCardAudioButtons() {
            const card = getCurrentCard();
            const qBtn = document.getElementById('question-audio-btn');
            const aBtn = document.getElementById('answer-audio-btn');
            if (!qBtn || !aBtn) return;
            if (packHasSpeech(currentPack)) {
                qBtn.classList.add('hidden');
                aBtn.classList.add('hidden');
                return;
            }
            qBtn.classList.toggle('hidden', !cardHasAudio(card, 'q'));
            aBtn.classList.toggle('hidden', !cardHasAudio(card, 'a'));
        }

        function syncReplayPronunciationButton(showingAnswer) {
            const btn = document.getElementById('replay-pronunciation-btn');
            if (!btn) return;
            const card = getCurrentCard();
            const show = !!(showingAnswer && packHasSpeech(currentPack) && cardCanPronounce(card, currentPack));
            btn.hidden = !show;
            if (!show) btn.classList.remove('is-playing');
        }

        function assignCardIds() {
            Object.keys(allData.sections).forEach(section => {
                allData.sections[section].forEach((card, index) => {
                    card.id = section + '::' + index;
                });
            });
        }

        function getSeenStorageKey(mode) {
            return mode === 'study' ? SEEN_STORAGE_KEY_STUDY : SEEN_STORAGE_KEY_GAME;
        }

        function getSeenCardIdsSet(mode) {
            return mode === 'study' ? studySeenCardIds : gameSeenCardIds;
        }

        function getActiveSeenMode() {
            if (sessionActive) {
                return teamGameActive ? 'game' : 'study';
            }
            return appMode;
        }

        function loadSeenSet(key) {
            try {
                const raw = localStorage.getItem(key);
                return raw ? new Set(JSON.parse(raw)) : new Set();
            } catch (e) {
                return new Set();
            }
        }

        function loadSeenCards() {
            studySeenCardIds = loadSeenSet(SEEN_STORAGE_KEY_STUDY);
            gameSeenCardIds = loadSeenSet(SEEN_STORAGE_KEY_GAME);

            const legacy = localStorage.getItem(SEEN_STORAGE_KEY_LEGACY);
            if (legacy) {
                try {
                    const ids = JSON.parse(legacy);
                    if (studySeenCardIds.size === 0 && gameSeenCardIds.size === 0 && Array.isArray(ids)) {
                        studySeenCardIds = new Set(ids);
                        gameSeenCardIds = new Set(ids);
                        saveSeenCards('study');
                        saveSeenCards('game');
                    }
                    localStorage.removeItem(SEEN_STORAGE_KEY_LEGACY);
                } catch (e) {
                    localStorage.removeItem(SEEN_STORAGE_KEY_LEGACY);
                }
            }

            updateSeenProgressSummary();
        }

        function saveSeenCards(mode) {
            const set = getSeenCardIdsSet(mode);
            localStorage.setItem(getSeenStorageKey(mode), JSON.stringify([...set]));
            updateSeenProgressSummary();
        }

        function isCardSeen(card) {
            const set = getSeenCardIdsSet(getActiveSeenMode());
            return card && card.id && set.has(card.id);
        }

        function markCardSeen(card) {
            const mode = getActiveSeenMode();
            const set = getSeenCardIdsSet(mode);
            if (!card || !card.id || set.has(card.id)) return;
            set.add(card.id);
            saveSeenCards(mode);
        }

        function getUnseenCards(pool) {
            return pool.filter(card => !isCardSeen(card));
        }

        function getAllCards() {
            const all = [];
            Object.values(allData.sections).forEach(cards => { all.push(...cards); });
            return all;
        }

        function pickRandomCard(cards) {
            return cards[Math.floor(Math.random() * cards.length)];
        }

        function pickSkipReplacementCard(excludeId) {
            const exclude = (pool) => pool.filter(card => card.id !== excludeId);

            const unseenInSelection = exclude(getUnseenCards(fullPool));
            if (unseenInSelection.length > 0) return pickRandomCard(unseenInSelection);

            const unseenInAll = exclude(getUnseenCards(getAllCards()));
            if (unseenInAll.length > 0) return pickRandomCard(unseenInAll);

            const reviewInSelection = exclude(fullPool);
            if (reviewInSelection.length > 0) return pickRandomCard(reviewInSelection);

            const reviewInAll = exclude(getAllCards());
            if (reviewInAll.length > 0) return pickRandomCard(reviewInAll);

            return null;
        }

        function getAvailableScoringCards() {
            const unseen = getUnseenCards(fullPool);
            const fresh = unseen.filter(card => !sessionDealtCardIds.has(card.id));
            if (fresh.length > 0) return fresh;
            if (unseen.length > 0) return unseen;
            return fullPool.filter(card => !sessionDealtCardIds.has(card.id));
        }

        function replaceCurrentCard(next) {
            if (cardHistory.length === 0) {
                cardHistory = [next];
                historyIndex = 0;
            } else {
                cardHistory[historyIndex] = next;
            }
            updateCard();
        }

        function pushCard(next) {
            if (!next) return;
            if (historyIndex < cardHistory.length - 1) {
                cardHistory = cardHistory.slice(0, historyIndex + 1);
            }
            if (cardHistory.length === 0) {
                cardHistory = [next];
                historyIndex = 0;
            } else {
                cardHistory.push(next);
                historyIndex = cardHistory.length - 1;
            }
            updateCard();
        }

        function syncHistoryButtons() {
            const prev = document.getElementById('prev-card-btn');
            if (!prev) return;
            const atStart = guestMode || historyIndex <= 0;
            prev.disabled = atStart;
            prev.setAttribute('aria-disabled', atStart ? 'true' : 'false');
        }

        function skipToNewCard() {
            const current = getCurrentCard();
            const currentId = current ? current.id : null;
            if (current) markCardSeen(current);

            const next = pickSkipReplacementCard(currentId);
            if (!next) {
                showMessage('No other cards available to skip to.');
                return;
            }

            replaceCurrentCard(next);
        }

        function advanceScoringCard() {
            if (sessionShownCount >= sessionLimit) {
                showMessage('All ' + sessionLimit + ' scoring cards have been dealt this round.');
                return;
            }

            const current = getCurrentCard();
            if (current) markCardSeen(current);

            const pool = getAvailableScoringCards();
            if (pool.length === 0) {
                showMessage('No more cards available for this round.');
                return;
            }

            const next = pickRandomCard(pool);
            sessionDealtCardIds.add(next.id);
            sessionShownCount++;
            syncActiveTeamFromCardCount();
            pushCard(next);
            if (isTeamMode()) renderScoreBar();
        }

        function skipCardForTeam(team) {
            if (guestMode || !isTeamMode()) return;
            if (isRotationMode() && team !== activeTeamIndex) {
                showMessage('Only ' + teamNames[activeTeamIndex - 1] + ' can skip this card.');
                return;
            }
            skipToNewCard();
        }

        function getCurrentCard() {
            return cardHistory[historyIndex] || null;
        }

        function getCardSection(card) {
            if (!card || !card.id) return '';
            return card.id.split('::')[0];
        }

        function updateCardCategoryLabels(section) {
            document.querySelectorAll('.card-category-label').forEach(el => {
                el.textContent = section;
            });
        }

        function countSeenInPool(pool) {
            return pool.filter(card => isCardSeen(card)).length;
        }

        function getSeenCounts(mode) {
            let total = 0;
            Object.values(allData.sections).forEach(cards => { total += cards.length; });
            const seen = getSeenCardIdsSet(mode).size;
            return { seen, unseen: Math.max(0, total - seen) };
        }

        function updateSeenProgressSummary() {
            const el = document.getElementById('seen-progress-summary');
            if (!el || !allData.sections) return;

            const study = getSeenCounts('study');
            const game = getSeenCounts('game');
            el.textContent = 'Study: ' + study.seen + ' seen · ' + study.unseen + ' new' +
                ' — Game: ' + game.seen + ' seen · ' + game.unseen + ' new';
        }

        function updateResetSeenButton() {
            const btn = document.getElementById('reset-seen-btn');
            if (!btn) return;
            const modeLabel = appMode === 'study' ? 'study' : 'game';
            btn.textContent = 'Reset ' + modeLabel + ' seen card history';
        }

        function resetSeenCards() {
            const mode = appMode;
            const modeLabel = mode === 'study' ? 'study' : 'game';
            if (!confirm('Clear ' + modeLabel + ' seen card history? The other mode will not be affected.')) return;

            if (mode === 'study') {
                studySeenCardIds = new Set();
                localStorage.removeItem(SEEN_STORAGE_KEY_STUDY);
            } else {
                gameSeenCardIds = new Set();
                localStorage.removeItem(SEEN_STORAGE_KEY_GAME);
            }

            updateSeenProgressSummary();
            showMessage(modeLabel.charAt(0).toUpperCase() + modeLabel.slice(1) + ' seen card history cleared.');
        }

        function setAppMode(mode) {
            appMode = mode;
            teamGameEnabled = mode === 'game';

            document.getElementById('mode-study-btn').classList.toggle('selected', mode === 'study');
            document.getElementById('mode-study-btn').setAttribute('aria-pressed', mode === 'study');
            document.getElementById('mode-game-btn').classList.toggle('selected', mode === 'game');
            document.getElementById('mode-game-btn').setAttribute('aria-pressed', mode === 'game');

            const teamSection = document.getElementById('team-game-section');
            teamSection.classList.toggle('hidden', mode !== 'game');

            if (mode === 'game') {
                updateTeamNameInputs();
            } else {
                numTeams = 1;
                teamNames = ['You'];
            }

            updateRoundSizeHint();
            updateStartButtonLabel();
            updateResetSeenButton();
        }

        function applyStudyDefaults() {
            setRandomRotationStart(false);
            setAppMode('study');
            initCategoryPicker();
            updateSelectionSummary();
        }

        function initCategoryPicker() {
            setCategoryPickerExpanded(false);
        }

        function setCategoryPickerExpanded(expanded) {
            categoryPickerExpanded = expanded;
            const body = document.getElementById('category-picker-body');
            const chevron = document.getElementById('category-chevron');
            const toggle = document.getElementById('category-toggle');

            body.classList.toggle('expanded', expanded);
            body.classList.toggle('collapsed', !expanded);
            chevron.innerHTML = expanded ? '&#9650;' : '&#9660;';
            toggle.setAttribute('aria-expanded', expanded);
            updateSelectionSummary();
            if (expanded) scrollSetupSectionIntoView(document.getElementById('category-picker') || toggle);
            else clearSetupScrollSpacerIfIdle();
        }

        function toggleCategoryPicker() {
            setCategoryPickerExpanded(!categoryPickerExpanded);
        }

        function formatSelectionSummary(selected, questionCount, searchQuery, visibleCount, totalCount) {
            if (selected.length === 0) {
                return { text: 'Select at least one category', isError: true };
            }
            const catLabel = selected.length === 1 ? 'category' : 'categories';
            const qLabel = questionCount === 1 ? 'question' : 'questions';
            let text = selected.length + ' ' + catLabel + ' · ' + questionCount + ' ' + qLabel + ' selected';
            if (searchQuery && visibleCount !== totalCount) {
                text += ' · showing ' + visibleCount + ' matches';
            }
            return { text, isError: false };
        }

        function setStartButtonsEnabled(enabled) {
            document.querySelectorAll('.start-study-btn').forEach(btn => {
                btn.disabled = !enabled;
            });
        }

        function setMobileStartBarVisible(visible) {
            document.getElementById('mobile-start-bar').classList.toggle('hidden', !visible);
        }

        function renderSectionCards() {
            const container = document.getElementById('section-cards');
            container.innerHTML = '';

            Object.keys(allData.sections).forEach(section => {
                const count = allData.sections[section].length;
                if (count === 0) return;

                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'section-card';
                card.dataset.section = section;
                card.setAttribute('aria-pressed', 'false');

                const nameEl = document.createElement('div');
                nameEl.className = 'section-card-name';
                nameEl.textContent = section;

                const countEl = document.createElement('span');
                countEl.className = 'section-card-count';
                countEl.textContent = count + (count === 1 ? ' card' : ' cards');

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
                card.onclick = () => toggleSectionCard(card);
                container.appendChild(card);
            });
        }

        function toggleSectionCard(card) {
            setCardSelected(card, !card.classList.contains('selected'));
            updateSelectionSummary();
        }

        function filterSections() {
            const query = document.getElementById('section-search').value.trim().toLowerCase();
            document.querySelectorAll('.section-card').forEach(card => {
                const name = card.dataset.section.toLowerCase();
                card.classList.toggle('hidden-by-search', query && !name.includes(query));
            });
            updateSelectionSummary();
        }

        function updateSelectionSummary() {
            const selected = getSelectedSections();
            const questionCount = selected.reduce((sum, sec) => {
                return sum + (allData.sections[sec] ? allData.sections[sec].length : 0);
            }, 0);

            const searchQuery = document.getElementById('section-search').value.trim().toLowerCase();
            const totalCards = document.querySelectorAll('.section-card').length;
            const visibleCount = document.querySelectorAll('.section-card:not(.hidden-by-search)').length;
            const { text, isError } = formatSelectionSummary(selected, questionCount, searchQuery, visibleCount, totalCards);

            const summary = document.getElementById('selection-summary');
            const toggleSummary = document.getElementById('category-toggle-summary');
            const mobileSummary = document.getElementById('mobile-selection-summary');

            summary.textContent = categoryPickerExpanded ? text : '';
            summary.className = 'text-sm mt-3 ' + (isError ? 'text-amber-400' : 'text-slate-400');

            toggleSummary.textContent = text;
            toggleSummary.className = 'text-sm truncate mt-0.5 ' + (isError ? 'text-amber-400' : 'text-slate-400');

            mobileSummary.textContent = text;
            mobileSummary.className = 'text-xs text-center mb-2 truncate ' + (isError ? 'text-amber-400' : 'text-slate-400');

            setStartButtonsEnabled(!isError);
        }

        function updateTeamNameInputs() {
            numTeams = parseInt(document.getElementById('num-teams').value);
            const container = document.getElementById('team-names');
            container.innerHTML = '';
            const defaults = ["Team A", "Team B", "Team C", "Team D"];

            for (let i = 0; i < numTeams; i++) {
                const div = document.createElement('div');
                div.innerHTML = `
                    <input type="text" id="team-name-${i+1}" value="${defaults[i]}" 
                           placeholder="Team ${String.fromCharCode(65 + i)}"
                           class="w-full p-3 border border-slate-600 rounded-xl bg-slate-800 text-white">
                `;
                container.appendChild(div);
            }
        }

        function getSelectedSections() {
            return Array.from(document.querySelectorAll('.section-card.selected')).map(card => card.dataset.section);
        }

        function setCardSelected(card, selected) {
            card.classList.toggle('selected', selected);
            card.setAttribute('aria-pressed', selected);
        }

        function selectAllSections() {
            const query = document.getElementById('section-search').value.trim().toLowerCase();
            document.querySelectorAll('.section-card').forEach(card => {
                if (!query || card.dataset.section.toLowerCase().includes(query)) {
                    setCardSelected(card, true);
                }
            });
            updateSelectionSummary();
        }

        function clearAllSections() {
            document.querySelectorAll('.section-card').forEach(card => setCardSelected(card, false));
            updateSelectionSummary();
        }

        function selectRandomSections() {
            const allCards = Array.from(document.querySelectorAll('.section-card'));
            if (allCards.length === 0) return;

            allCards.forEach(card => setCardSelected(card, false));

            const shuffled = [...allCards].sort(() => Math.random() - 0.5);
            const count = Math.min(5, shuffled.length);
            for (let i = 0; i < count; i++) {
                setCardSelected(shuffled[i], true);
            }
            updateSelectionSummary();
        }

        function resolveTeamSetup() {
            if (!teamGameEnabled) {
                numTeams = 1;
                teamNames = ["You"];
                return;
            }

            numTeams = parseInt(document.getElementById('num-teams').value);
            teamGameMode = document.getElementById('team-game-mode').value;
            teamNames = [];
            for (let i = 0; i < numTeams; i++) {
                const input = document.getElementById(`team-name-${i+1}`);
                let name = input ? input.value.trim() : '';
                if (!name) {
                    name = "Team " + String.fromCharCode(65 + i);
                }
                teamNames.push(name);
            }
        }

        function resolveSessionLimit(roundSize) {
            if (isTeamMode() && teamGameMode === 'rotation') {
                cardsPerTeam = parseInt(roundSize);
                sessionLimit = cardsPerTeam * numTeams;
                return;
            }
            cardsPerTeam = 0;
            sessionLimit = roundSize === 'all' ? fullPool.length : parseInt(roundSize);
        }

        function initStudySession() {
            const unseen = getUnseenCards(fullPool);
            const source = unseen.length > 0 ? unseen : fullPool;
            const shuffled = [...source].sort(() => Math.random() - 0.5);
            const count = Math.min(sessionLimit, shuffled.length);
            studyRotationQueue = shuffled.slice(0, count);
            studyLearnedCount = 0;
            sessionShownCount = 0;
        }

        function pickNextStudyCard(excludeId) {
            const pool = studyRotationQueue.filter(card => card.id !== excludeId);
            if (pool.length > 0) return pickRandomCard(pool);
            if (studyRotationQueue.length > 0) return studyRotationQueue[0];
            return null;
        }

        function updateStudyBar() {
            const learnedEl = document.getElementById('study-learned-count');
            const queueEl = document.getElementById('study-queue-count');
            if (learnedEl) {
                learnedEl.textContent = studyLearnedCount + ' / ' + sessionLimit;
            }
            if (queueEl) {
                const remaining = studyRotationQueue.length;
                queueEl.textContent = remaining + (remaining === 1 ? ' card' : ' cards') + ' in rotation';
            }
        }

        function renderStudyBar() {
            const container = document.getElementById('score-bar');
            container.innerHTML = '';
            container.className = 'study-bar';
            container.innerHTML = `
                <div class="study-bar-panel">
                    <div class="study-bar-label">Learned this round</div>
                    <div id="study-learned-count" class="study-bar-count">${studyLearnedCount} / ${sessionLimit}</div>
                    <div id="study-queue-count" class="study-bar-queue"></div>
                    <p class="study-bar-hint">− keep in rotation · + mark learned</p>
                    <div class="flex justify-between gap-2 mt-3">
                        <button onclick="studyKeepInRotation()"
                                class="flex-1 bg-red-700 hover:bg-red-800 text-white text-sm py-2.5 rounded-lg font-semibold touch-manipulation">−</button>
                        <button onclick="studyMarkLearned()"
                                class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm py-2.5 rounded-lg font-semibold touch-manipulation">+</button>
                    </div>
                </div>
            `;
            updateStudyBar();
        }

        function studyMarkLearned() {
            const current = getCurrentCard();
            if (!current) return;

            markCardSeen(current);
            studyRotationQueue = studyRotationQueue.filter(card => card.id !== current.id);
            studyLearnedCount++;
            playPointSound(true);
            updateStudyBar();

            if (studyLearnedCount >= sessionLimit || studyRotationQueue.length === 0) {
                endRound();
                return;
            }

            pushCard(pickRandomCard(studyRotationQueue));
        }

        function studyKeepInRotation() {
            const current = getCurrentCard();
            if (!current) return;

            playPointSound(false);

            if (studyRotationQueue.length <= 1) {
                document.getElementById('flip-card').classList.remove('flipped');
                stopCardAudio();
                syncReplayPronunciationButton(false);
                showMessage('Keep studying this card — tap + when you know it.');
                return;
            }

            const next = pickNextStudyCard(current.id);
            if (next) pushCard(next);
        }

        function isHostingFlash() {
            return !guestMode && !!roomCode && !!hostToken;
        }

        function showPlaySetupError(text) {
            const el = document.getElementById('play-setup-error');
            if (!el) return;
            el.hidden = !text;
            el.textContent = text || '';
        }

        function flashInviteBlurb() {
            return 'Scan the QR, or copy and send the link. Guests see the question; the answer appears when you flip.';
        }

        function refreshFlashRoomUi() {
            const hostBar = document.getElementById('flash-host-bar');
            if (hostBar) hostBar.hidden = !isHostingFlash();
            if (typeof updateJoinHostBadge === 'function') {
                updateJoinHostBadge('flash', {
                    guest: guestMode,
                    code: roomCode,
                    guestCount: guestCount
                });
            }
            if (typeof updateJoinReady === 'function') {
                updateJoinReady('flash', {
                    waiting: flashWaiting,
                    guest: guestMode,
                    hostAway: hostAway,
                    code: roomCode,
                    guestCount: guestCount
                });
            }
        }

        function sendFlashState(extra) {
            extra = extra || {};
            if (guestMode || !roomSession || roomSession.role !== 'host') return;
            const card = getCurrentCard();
            const flipEl = document.getElementById('flip-card');
            const flipped = !!(flipEl && flipEl.classList.contains('flipped'));
            const payload = {
                type: 'flash',
                waiting: !!flashWaiting,
                results: !!extra.results,
                flipped: !flashWaiting && flipped,
                shown: flashWaiting ? 0 : sessionShownCount,
                total: sessionLimit,
                mode: teamGameMode === 'rotation' ? 'rotation' : 'free-for-all',
                packTitle: (currentPack && currentPack.title) || 'Flashcards',
                activeTeam: (!flashWaiting && isRotationMode()) ? (teamNames[activeTeamIndex - 1] || '') : '',
                category: (!flashWaiting && card) ? getCardSection(card) : '',
                q: (!flashWaiting && card) ? String(card.q || '') : ''
            };
            if (payload.flipped && card) payload.a = String(card.a || '');
            roomSession.send(payload);
        }

        function sendFlashScores() {
            if (guestMode || !roomSession || roomSession.role !== 'host' || !isTeamMode()) return;
            const teams = teamNames.map(function (name, i) {
                return { name: name, score: Number.isFinite(scores[i + 1]) ? scores[i + 1] : 0 };
            });
            if (!teams.length) return;
            roomSession.send({ type: 'scores', teams: teams });
        }

        function serializePlayCard(card) {
            if (!card) return null;
            return {
                id: card.id,
                q: card.q,
                a: card.a,
                hint: card.hint,
                speak: card.speak
            };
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
                    waiting: flashWaiting,
                    flipped: !!(document.getElementById('flip-card') && document.getElementById('flip-card').classList.contains('flipped')),
                    teamNames: teamNames,
                    scores: scores,
                    teamGameMode: teamGameMode,
                    numTeams: numTeams,
                    sessionLimit: sessionLimit,
                    sessionShownCount: sessionShownCount,
                    cardsPerTeam: cardsPerTeam,
                    rotationStartTeamIndex: rotationStartTeamIndex,
                    activeTeamIndex: activeTeamIndex,
                    cardHistory: cardHistory.map(serializePlayCard),
                    historyIndex: historyIndex,
                    sessionDealtCardIds: Array.from(sessionDealtCardIds),
                    fullPool: fullPool.map(serializePlayCard),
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
                    sendFlashState();
                    sendFlashScores();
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

        function showFlashLeave(title, text, goJoin) {
            const titleEl = document.getElementById('flash-leave-title');
            const textEl = document.getElementById('flash-leave-text');
            const modal = document.getElementById('flash-leave-modal');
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
            showFlashLeave('Room ended', 'This room is no longer available. Start again from setup.', false);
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
            refreshFlashRoomUi();
        }

        function onHostRoomEvent(msg) {
            if (!msg || typeof msg !== 'object') return;
            if (msg.type === 'guests') {
                guestCount = typeof msg.n === 'number' ? msg.n : 0;
                refreshFlashRoomUi();
                return;
            }
            if (msg.type === 'need-snapshot') {
                sendFlashState();
                sendFlashScores();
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
            numTeams = teams.length;
            teamNames = teams.map(function (t, i) {
                const name = t && typeof t.name === 'string' ? t.name.trim().slice(0, 24) : '';
                return name || ('Team ' + (i + 1));
            });
            scores = {};
            teams.forEach(function (t, i) {
                const n = t && typeof t.score === 'number' ? t.score : parseInt(t && t.score, 10);
                scores[i + 1] = Number.isFinite(n) ? n : 0;
            });
            teamGameActive = true;
            renderScoreBar();
        }

        function applyGuestFlash(msg) {
            hostAway = false;
            flashWaiting = !!msg.waiting;
            refreshFlashRoomUi();
            if (msg.packTitle) {
                document.title = msg.packTitle;
                const heading = document.getElementById('pack-title');
                if (heading) heading.textContent = msg.packTitle;
            }
            if (msg.results) {
                finishGuestResults();
                return;
            }
            teamGameActive = true;
            teamGameMode = msg.mode === 'rotation' ? 'rotation' : 'free-for-all';
            sessionShownCount = typeof msg.shown === 'number' ? msg.shown : sessionShownCount;
            sessionLimit = typeof msg.total === 'number' ? msg.total : sessionLimit;
            if (msg.activeTeam) {
                const idx = teamNames.indexOf(msg.activeTeam);
                if (idx >= 0) activeTeamIndex = idx + 1;
            }
            if (flashWaiting) return;
            const qEl = document.getElementById('question-text');
            const aEl = document.getElementById('answer-text');
            const flipEl = document.getElementById('flip-card');
            if (qEl) {
                const pair = glyphCasePair(msg.q);
                if (pair) fillGlyphPair(qEl, pair);
                else qEl.innerText = msg.q || '';
                const arabic = isArabicScript(msg.q);
                const coptic = isCopticScript(msg.q);
                qEl.classList.toggle('card-glyph', arabic);
                qEl.classList.toggle('card-glyph-coptic', coptic);
                qEl.classList.toggle('card-glyph-pair', !!pair);
                qEl.lang = arabic ? 'ar' : (coptic ? 'cop' : '');
                qEl.dir = arabic ? 'rtl' : 'auto';
            }
            if (aEl) aEl.innerText = msg.flipped ? (msg.a || '') : '';
            if (flipEl) flipEl.classList.toggle('flipped', !!msg.flipped);
            updateCardCategoryLabels(msg.category || '');
            applyQuestionCardTheme(isRotationMode() ? activeTeamIndex : null);
            const progress = sessionLimit > 0 ? Math.min((sessionShownCount / sessionLimit) * 100, 100) : 0;
            const bar = document.getElementById('progress-bar');
            const text = document.getElementById('progress-text');
            if (bar) bar.style.width = progress + '%';
            if (text) {
                if (isRotationMode() && msg.activeTeam) {
                    text.innerText = msg.activeTeam + ' · ' + sessionShownCount + '/' + sessionLimit;
                } else {
                    text.innerText = sessionShownCount + ' / ' + sessionLimit + ' scoring cards';
                }
            }
            const statusEl = document.getElementById('seen-status-text');
            if (statusEl) statusEl.textContent = hostAway ? 'Host reconnecting…' : 'Watching this round';
            if (isTeamMode()) renderScoreBar();
        }

        function finishGuestResults() {
            let html = '';
            for (let i = 1; i <= numTeams; i++) {
                html += '<div>' + teamNames[i - 1] + ': <span class="font-bold text-emerald-400">' +
                    (scores[i] || 0) + '</span> points</div>';
            }
            const wrap = document.getElementById('final-scores');
            if (wrap) wrap.innerHTML = html;
            document.getElementById('end-round-modal').classList.remove('hidden');
        }

        function onGuestRoomEvent(msg) {
            if (!msg || typeof msg !== 'object') return;
            if (msg.type === 'flash') {
                applyGuestFlash(msg);
                return;
            }
            if (msg.type === 'scores') {
                applyGuestScores(msg);
                return;
            }
            if (msg.type === 'host-away') {
                hostAway = true;
                refreshFlashRoomUi();
                const statusEl = document.getElementById('seen-status-text');
                if (statusEl) statusEl.textContent = 'Host reconnecting…';
                return;
            }
            if (msg.type === 'host-back') {
                hostAway = false;
                refreshFlashRoomUi();
                return;
            }
            if (msg.type === 'ended') {
                closeRoomSession(false);
                showFlashLeave('The host ended this game', 'Ask for a new code if they start again.', true);
            }
        }

        function enterPlayScreen() {
            document.getElementById('selection-screen').classList.add('hidden');
            document.getElementById('study-screen').classList.remove('hidden');
            document.body.classList.add('play-round');
            setMobileStartBarVisible(false);
        }

        function dealOpeningCard() {
            if (isStudyMode()) {
                initStudySession();
                if (studyRotationQueue.length === 0) {
                    alert('No cards available in this selection.');
                    return false;
                }
                const firstCard = pickRandomCard(studyRotationQueue);
                cardHistory = [firstCard];
                historyIndex = 0;
            } else {
                const unseen = getUnseenCards(fullPool);
                const startPool = unseen.length > 0 ? unseen : fullPool;
                const firstCard = pickRandomCard(startPool);
                cardHistory = [firstCard];
                historyIndex = 0;
                if (!isCardSeen(firstCard)) {
                    sessionShownCount = 1;
                    sessionDealtCardIds.add(firstCard.id);
                } else {
                    sessionShownCount = 0;
                }
            }
            syncActiveTeamFromCardCount();
            renderScoreBar();
            updateCard();
            const firstCard = getCurrentCard();
            if (isTeamMode() && firstCard && isCardSeen(firstCard) && sessionShownCount === 0) {
                const skipWho = isRotationMode() ? teamNames[activeTeamIndex - 1] : 'a team';
                showMessage('Starting card was already seen. Tap Skip under ' + skipWho + ' for a different question.');
            } else if (isRotationMode()) {
                const randomNote = isRandomRotationStartEnabled() ? ' (random start)' : '';
                showMessage(teamNames[activeTeamIndex - 1] + ' goes first' + randomNote + '. Each team gets ' + cardsPerTeam + ' cards (' + sessionLimit + ' total).');
            } else if (isStudyMode()) {
                const unseen = getUnseenCards(fullPool);
                if (unseen.length === 0) {
                    showMessage("You've seen every card in this selection. Reviewing cards until you mark them learned.");
                } else {
                    showMessage('Tap + when you know a card · tap − to keep it in rotation.');
                }
            }
            return true;
        }

        function beginFlashRound() {
            if (guestMode || !flashWaiting) return;
            flashWaiting = false;
            refreshFlashRoomUi();
            if (!dealOpeningCard()) return;
            sendFlashState();
            sendFlashScores();
            saveHostRoom();
        }

        function restoreSavedHostSession(saved) {
            hostToken = saved.hostToken;
            roomCode = saved.code;
            flashWaiting = !!saved.waiting;
            teamGameEnabled = true;
            teamGameActive = true;
            teamGameMode = saved.teamGameMode === 'rotation' ? 'rotation' : 'free-for-all';
            numTeams = saved.numTeams || 2;
            teamNames = Array.isArray(saved.teamNames) ? saved.teamNames.slice() : ['Team A', 'Team B'];
            scores = saved.scores && typeof saved.scores === 'object' ? saved.scores : {};
            sessionLimit = saved.sessionLimit || 10;
            sessionShownCount = saved.sessionShownCount || 0;
            cardsPerTeam = saved.cardsPerTeam || 0;
            rotationStartTeamIndex = saved.rotationStartTeamIndex || 1;
            activeTeamIndex = saved.activeTeamIndex || 1;
            cardHistory = (saved.cardHistory || []).filter(Boolean);
            historyIndex = typeof saved.historyIndex === 'number' ? saved.historyIndex : 0;
            sessionDealtCardIds = new Set(saved.sessionDealtCardIds || []);
            fullPool = (saved.fullPool || []).filter(Boolean);
            currentQuestions = fullPool;
            sessionActive = true;
            guestMode = false;
            hostClosing = false;
            hostAway = false;
            enterPlayScreen();
            renderScoreBar();
            if (!flashWaiting && cardHistory.length) {
                updateCard();
                if (saved.flipped) {
                    const flipEl = document.getElementById('flip-card');
                    if (flipEl) flipEl.classList.add('flipped');
                }
            }
            connectHostSocket(true);
            refreshFlashRoomUi();
        }

        async function resumeHostRoom() {
            const saved = loadHostRoom();
            if (!saved || typeof openRoomSocket !== 'function' || typeof roomsConfigured !== 'function' || !roomsConfigured()) {
                return false;
            }
            restoreSavedHostSession(saved);
            return true;
        }

        function joinAsGuest(code) {
            if (typeof openRoomSocket !== 'function' || typeof roomsConfigured !== 'function' || !roomsConfigured()) {
                showPlaySetupError('Join rooms are not available yet.');
                return;
            }
            guestMode = true;
            teamGameActive = true;
            flashWaiting = true;
            hostAway = false;
            sessionActive = true;
            document.body.classList.add('play-guest');
            enterPlayScreen();
            renderScoreBar();
            refreshFlashRoomUi();
            try {
                roomCode = typeof normalizeRoomCode === 'function' ? normalizeRoomCode(code) : String(code || '').toUpperCase();
                roomSession = openRoomSocket({
                    code: roomCode,
                    role: 'guest',
                    onEvent: onGuestRoomEvent,
                    onClose: function () {
                        if (!roomSession || !guestMode) return;
                        roomSession = null;
                        showFlashLeave('Disconnected', 'The room closed, or the host left.', true);
                    },
                    onError: function () {
                        showFlashLeave('Could not join', 'Check the code and try again.', true);
                    }
                });
            } catch (e) {
                guestMode = false;
                document.body.classList.remove('play-guest');
                showPlaySetupError(e.message || 'Could not join that room.');
            }
        }

        function bindFlashRoomUi() {
            const startBtn = document.getElementById('flash-ready-start');
            const inviteBtn = document.getElementById('flash-ready-invite');
            const cancelBtn = document.getElementById('flash-ready-cancel');
            const barInvite = document.getElementById('flash-invite');
            const barQr = document.getElementById('flash-bar-qr');
            const leaveOk = document.getElementById('flash-leave-ok');
            if (startBtn) startBtn.addEventListener('click', beginFlashRound);
            if (cancelBtn) {
                cancelBtn.addEventListener('click', function () {
                    closeRoomSession(true);
                    backToSelection();
                });
            }
            function openInvite() {
                if (guestMode || !roomCode) return;
                openJoinInvite(roomCode, { blurb: flashInviteBlurb() });
            }
            if (inviteBtn) inviteBtn.addEventListener('click', openInvite);
            if (barInvite) barInvite.addEventListener('click', openInvite);
            if (barQr) barQr.addEventListener('click', openInvite);
            if (typeof bindJoinInviteModal === 'function') {
                bindJoinInviteModal(function () { return roomCode; }, 'Join Flashcards');
            }
            if (leaveOk) {
                leaveOk.addEventListener('click', function () {
                    const modal = document.getElementById('flash-leave-modal');
                    if (modal) modal.classList.add('hidden');
                    if (guestMode || (modal && modal.dataset.goJoin === '1')) {
                        window.location.href = 'join.html';
                        return;
                    }
                    closeRoomSession(true);
                    backToSelection();
                });
            }
            window.addEventListener('pagehide', function () {
                if (!guestMode && roomCode && hostToken) saveHostRoom();
            });
        }

        async function startStudy() {
            if (guestMode) return;
            if (getSelectedSections().length === 0) return;

            showPlaySetupError('');
            sessionActive = true;
            resolveTeamSetup();

            const selected = getSelectedSections();
            let allSelected = [];

            selected.forEach(sec => {
                if (allData.sections[sec]) allSelected = allSelected.concat(allData.sections[sec]);
            });

            if (allSelected.length === 0) {
                alert("Please select at least one section.");
                return;
            }

            const roundSize = document.getElementById('round-size').value;
            fullPool = allSelected;
            currentQuestions = fullPool;

            teamGameActive = teamGameEnabled;
            if (teamGameActive) {
                teamGameMode = document.getElementById('team-game-mode').value;
            }
            resolveSessionLimit(roundSize);
            sessionDealtCardIds = new Set();
            sessionShownCount = 0;
            cardHistory = [];
            historyIndex = -1;
            if (isRotationMode()) {
                resolveRotationStartTeam();
            } else {
                rotationStartTeamIndex = 1;
            }
            activeTeamIndex = rotationStartTeamIndex;

            scores = {};
            for (let i = 1; i <= numTeams; i++) scores[i] = 0;

            const withOthers = teamGameEnabled && document.getElementById('flash-with-others') &&
                document.getElementById('flash-with-others').checked;
            if (withOthers) {
                if (typeof createRoom !== 'function' || typeof openRoomSocket !== 'function' ||
                    typeof roomsConfigured !== 'function' || !roomsConfigured()) {
                    showPlaySetupError('Join rooms are not available yet. Use this device only, or try again later.');
                    sessionActive = false;
                    return;
                }
                setStartButtonsEnabled(false);
                try {
                    const created = await createRoom({ game: 'flash' });
                    hostClosing = false;
                    hostReconnectTries = 0;
                    hostToken = created.hostToken;
                    roomCode = created.code;
                    guestCount = 0;
                    flashWaiting = true;
                    connectHostSocket(false);
                    saveHostRoom();
                } catch (e) {
                    showPlaySetupError(e.message || 'Could not open a join room.');
                    sessionActive = false;
                    setStartButtonsEnabled(true);
                    return;
                }
                setStartButtonsEnabled(true);
                enterPlayScreen();
                renderScoreBar();
                refreshFlashRoomUi();
                sendFlashState();
                sendFlashScores();
                return;
            }

            closeRoomSession(false);
            flashWaiting = false;
            enterPlayScreen();
            dealOpeningCard();
        }

        function buildTeamScorePanel(teamIndex, { isActive = false, isInactive = false } = {}) {
            const c = getTeamColor(teamIndex);
            const div = document.createElement('div');
            const panelClasses = ['score-panel', 'p-3', 'rounded-2xl', 'shadow', 'text-center'];
            if (isActive) panelClasses.push('score-panel--active');
            if (isInactive) panelClasses.push('score-panel--inactive');
            div.className = panelClasses.join(' ');
            div.style.backgroundColor = c.panelBg;
            div.style.border = '2px solid ' + c.border;
            if (isActive) {
                div.style.boxShadow = '0 0 0 3px ' + c.accent + ', 0 0 20px ' + c.border + '66, 0 4px 14px rgba(0,0,0,0.35)';
            }

            const showSkip = !guestMode && isTeamMode() && (!isRotationMode() || teamIndex === activeTeamIndex);
            const lightBtnText = c.skipText || '#fff';
            const plusBtnStyle = c.skipText
                ? 'background-color:' + c.border + ';color:' + c.skipText
                : 'background-color:' + c.border + ';color:#fff';
            const skipBtn = showSkip
                ? `<button onclick="skipCardForTeam(${teamIndex})" class="score-panel-skip w-full mt-2 text-xs py-2 rounded-lg touch-manipulation font-medium" style="background-color:${c.border};color:${lightBtnText};border:2px solid ${c.accent}">Skip</button>`
                : '';
            const turnLabel = isActive
                ? `<div class="score-panel-turn text-xs font-semibold mb-1" style="color:${c.accent}">Their turn</div>`
                : '';
            const scoreBtnClass = isRotationMode() && !isActive
                ? 'opacity-40 cursor-not-allowed'
                : '';
            const controls = guestMode
                ? ''
                : `<div class="score-panel-controls flex justify-between gap-2 ${scoreBtnClass}">
                    <button onclick="awardPoint(${teamIndex}, -1)" class="flex-1 bg-red-700 hover:bg-red-800 text-white text-xs py-1 rounded-lg">−</button>
                    <button onclick="awardPoint(${teamIndex}, 1)" class="flex-1 text-xs py-1 rounded-lg font-medium" style="${plusBtnStyle}">+</button>
                </div>`;
            div.innerHTML = `
                ${turnLabel}
                <div class="score-panel-name" style="color:${c.accent}">${teamNames[teamIndex - 1]}</div>
                <div id="score-${teamIndex}" class="score-panel-score" style="color:${c.score}">${scores[teamIndex]}</div>
                ${controls}
                ${skipBtn}
            `;
            return div;
        }

        function renderScoreBar() {
            const container = document.getElementById('score-bar');
            container.innerHTML = '';

            if (isStudyMode()) {
                renderStudyBar();
                return;
            }

            const rotation = isRotationMode() && numTeams > 1;

            container.className = rotation ? 'score-bar score-bar--rotation' : 'score-bar score-bar--ffa';

            if (rotation) {
                container.appendChild(buildTeamScorePanel(activeTeamIndex, { isActive: true }));
                const inactiveStack = document.createElement('div');
                inactiveStack.className = 'score-inactive-stack';
                for (let i = 1; i <= numTeams; i++) {
                    if (i !== activeTeamIndex) {
                        inactiveStack.appendChild(buildTeamScorePanel(i, { isInactive: true }));
                    }
                }
                container.appendChild(inactiveStack);
                return;
            }

            for (let i = 1; i <= numTeams; i++) {
                container.appendChild(buildTeamScorePanel(i));
            }
        }

        function awardPoint(team, change) {
            if (guestMode) return;
            if (isRotationMode() && team !== activeTeamIndex) {
                showMessage('Only ' + teamNames[activeTeamIndex - 1] + ' can score on this card.');
                return;
            }
            scores[team] += change;
            document.getElementById(`score-${team}`).innerText = scores[team];

            // Play sound
            playPointSound(change > 0);
            sendFlashScores();
            saveHostRoom();
        }

        let pointAudioCtx = null;

        function getPointAudioCtx() {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            if (!pointAudioCtx) pointAudioCtx = new Ctx();
            if (pointAudioCtx.state === 'suspended') pointAudioCtx.resume();
            return pointAudioCtx;
        }

        function playSoftTone(ctx, freq, start, duration, peak) {
            const oscillator = ctx.createOscillator();
            const gain = ctx.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            oscillator.connect(gain);
            gain.connect(ctx.destination);
            oscillator.start(start);
            oscillator.stop(start + duration + 0.03);
        }

        function playPointSound(isPositive) {
            try {
                const ctx = getPointAudioCtx();
                if (!ctx) return;
                const t = ctx.currentTime;
                if (isPositive) {
                    playSoftTone(ctx, 523.25, t, 0.16, 0.09);
                    playSoftTone(ctx, 659.25, t + 0.11, 0.2, 0.08);
                } else {
                    playSoftTone(ctx, 392, t, 0.16, 0.07);
                    playSoftTone(ctx, 329.63, t + 0.1, 0.22, 0.055);
                }
            } catch (e) {}
        }

        function backToSelection() {
            stopCardAudio();
            if (isHostingFlash()) closeRoomSession(true);
            flashWaiting = false;
            refreshFlashRoomUi();
            sessionActive = false;
            document.getElementById('study-screen').classList.add('hidden');
            document.getElementById('selection-screen').classList.remove('hidden');
            document.body.classList.remove('play-round');
            setMobileStartBarVisible(true);
            updateSeenProgressSummary();
        }

        function updateCard() {
            const card = getCurrentCard();
            if (!card) return;

            const qEl = document.getElementById('question-text');
            const aEl = document.getElementById('answer-text');
            const pair = glyphCasePair(card.q);
            if (pair) {
                fillGlyphPair(qEl, pair);
            } else {
                qEl.innerText = card.q;
            }
            aEl.innerText = card.a;
            const arabic = isArabicScript(card.q);
            const coptic = isCopticScript(card.q);
            qEl.classList.toggle('card-glyph', arabic);
            qEl.classList.toggle('card-glyph-coptic', coptic);
            qEl.classList.toggle('card-glyph-pair', !!pair);
            qEl.lang = arabic ? 'ar' : (coptic ? 'cop' : '');
            qEl.dir = arabic ? 'rtl' : 'auto';
            updateCardCategoryLabels(getCardSection(card));
            document.getElementById('flip-card').classList.remove('flipped');
            if (typeof fitPlayCardTexts === 'function') {
                requestAnimationFrame(function () { fitPlayCardTexts(currentPack); });
            }

            if (isRotationMode()) {
                applyQuestionCardTheme(activeTeamIndex);
            } else {
                applyQuestionCardTheme(null);
            }

            if (!isStudyMode()) {
                const progress = Math.min((sessionShownCount / sessionLimit) * 100, 100);
                document.getElementById('progress-bar').style.width = progress + '%';
            }

            syncHistoryButtons();

            if (isStudyMode()) {
                const progress = sessionLimit > 0 ? Math.min((studyLearnedCount / sessionLimit) * 100, 100) : 0;
                document.getElementById('progress-bar').style.width = progress + '%';
                document.getElementById('progress-text').innerText =
                    studyLearnedCount + ' / ' + sessionLimit + ' learned';
                updateStudyBar();
            } else if (isRotationMode() && sessionShownCount > 0) {
                document.getElementById('progress-text').innerText =
                    teamNames[activeTeamIndex - 1] + ' · card ' + getTeamCardNumber() + '/' + cardsPerTeam +
                    ' · ' + sessionShownCount + '/' + sessionLimit + ' total';
            } else {
                const progressLabel = isTeamMode() ? 'scoring cards' : 'cards';
                document.getElementById('progress-text').innerText =
                    sessionShownCount + ' / ' + sessionLimit + ' ' + progressLabel;
            }

            const unseenLeft = getUnseenCards(fullPool).length;
            const seenInPool = countSeenInPool(fullPool);
            const statusEl = document.getElementById('seen-status-text');
            const isNew = !isCardSeen(card);
            let teamNote = '';
            if (isStudyMode()) {
                statusEl.textContent = (isNew ? 'New card' : 'Review card') +
                    ' · ' + studyRotationQueue.length + ' in rotation · − try again · + learned';
            } else {
                if (isRotationMode()) {
                    teamNote = ' · Take turns: Team 1 → 2 → 3 → 4 → repeat · Skip or → for next card';
                } else if (isTeamMode()) {
                    teamNote = ' · All teams compete · Skip replaces card · → advances round';
                }
                statusEl.textContent = (isNew ? 'New card' : 'Review card') +
                    ' · ' + unseenLeft + ' unseen · ' + seenInPool + ' seen in selection' + teamNote;
            }

            stopCardAudio();
            syncCardAudioButtons();
            syncReplayPronunciationButton(false);
            sendFlashState();
            saveHostRoom();
        }

        function flipCard() {
            if (guestMode) return;
            const el = document.getElementById('flip-card');
            el.classList.toggle('flipped');
            stopCardAudio();
            const showingAnswer = el.classList.contains('flipped');
            syncReplayPronunciationButton(showingAnswer);
            sendFlashState();
            saveHostRoom();
            if (!showingAnswer) return;
            const card = getCurrentCard();
            const speech = packSpeechConfig(currentPack);
            if (!card || !speech || speech.autoPlayOnFlip === false) return;
            playPronunciationAfterFlip(card, 'a', currentPack);
        }

        function isArabicScript(text) {
            return /[\u0600-\u06FF]/.test(String(text || ''));
        }

        function isCopticScript(text) {
            return /[\u2C80-\u2CFF\u03E2-\u03EF]/.test(String(text || ''));
        }

        function isAlphabetLetterCard(card) {
            const q = String(card && card.q || '').trim().replace(/[\u0300-\u036F]/g, '');
            return q.length === 1 && (isArabicScript(q) || isCopticScript(q));
        }

        function showHint() {
            if (guestMode) return;
            const card = getCurrentCard();
            if (!card) return;
            const a = String(card.a || '');
            const stored = card.hint && String(card.hint).trim();
            const dash = a.indexOf('—');
            const afterDash = dash >= 0 ? a.slice(dash + 1).trim() : '';
            let text = '';
            if (isAlphabetLetterCard(card) && afterDash) {
                text = afterDash;
            } else if (stored) {
                text = stored;
            } else if (afterDash) {
                text = afterDash;
            } else {
                const match = a.match(/\(([^)]+)\)/);
                if (match) text = 'See ' + match[1];
            }
            showMessage(text ? 'Hint: ' + text : 'Hint: Think about what you already know.');
        }

        function isGameRoundComplete() {
            return sessionShownCount >= sessionLimit;
        }

        function endRound() {
            if (guestMode) return;
            if (isTeamMode() && !isGameRoundComplete()) {
                const dealt = sessionShownCount;
                const total = sessionLimit;
                const remaining = Math.max(0, total - dealt);
                document.getElementById('end-round-confirm-text').textContent =
                    'Only ' + dealt + ' of ' + total + ' scoring cards have been dealt' +
                    (remaining > 0 ? ' (' + remaining + ' remaining).' : '.') +
                    ' End the round anyway?';
                document.getElementById('end-round-confirm-modal').classList.remove('hidden');
                return;
            }
            finishEndRound();
        }

        function cancelEndRoundConfirm() {
            document.getElementById('end-round-confirm-modal').classList.add('hidden');
        }

        function confirmEndRound() {
            cancelEndRoundConfirm();
            finishEndRound();
        }

        function finishEndRound() {
            if (isTeamMode()) {
                const current = getCurrentCard();
                if (current) markCardSeen(current);
            }

            let html = '';
            if (isStudyMode()) {
                html = `<div>You learned <span class="font-bold text-emerald-400">${studyLearnedCount}</span> ` +
                    (studyLearnedCount === 1 ? 'card' : 'cards') + ' this round.</div>';
                if (studyRotationQueue.length > 0) {
                    html += `<div class="text-sm text-slate-400 mt-2">${studyRotationQueue.length} still in rotation.</div>`;
                }
            } else {
                for (let i = 1; i <= numTeams; i++) {
                    html += `<div>${teamNames[i-1]}: <span class="font-bold text-emerald-400">${scores[i]}</span> points</div>`;
                }
            }
            document.getElementById('final-scores').innerHTML = html;
            document.getElementById('end-round-modal').classList.remove('hidden');
            sendFlashScores();
            sendFlashState({ results: true });
            saveHostRoom();
        }

        function closeEndRoundModal() {
            document.getElementById('end-round-modal').classList.add('hidden');
            scores = {};
            for (let i = 1; i <= numTeams; i++) scores[i] = 0;
            if (guestMode) {
                window.location.href = 'join.html';
                return;
            }
            backToSelection();
        }

        function nextCard() {
            if (guestMode) return;
            stopCardAudio();
            if (isTeamMode()) {
                advanceScoringCard();
                return;
            }

            if (isStudyMode()) {
                if (historyIndex < cardHistory.length - 1) {
                    historyIndex++;
                    updateCard();
                    return;
                }
                studyKeepInRotation();
                return;
            }

            if (historyIndex < cardHistory.length - 1) {
                historyIndex++;
                updateCard();
            }
        }

        function previousCard() {
            if (guestMode) return;
            stopCardAudio();
            if (historyIndex > 0) {
                historyIndex--;
                updateCard();
            }
        }

        function showMessage(text) {
            const area = document.getElementById('message-area');
            document.getElementById('message-text').innerText = text;
            area.classList.remove('hidden');
        }

        function hideMessage() {
            document.getElementById('message-area').classList.add('hidden');
        }

        window.onload = loadData;
        window.addEventListener('resize', function () {
            if (sessionActive && typeof fitPlayCardTexts === 'function') {
                fitPlayCardTexts(currentPack);
            }
        });
