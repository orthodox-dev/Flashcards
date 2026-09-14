const PAPER = '#f7f4ee';
const WIDTHS = [2, 6, 12, 24];
const COLORS = [
    '#111827',
    '#ffffff',
    '#6b7280',
    '#dc2626',
    '#ea580c',
    '#eab308',
    '#16a34a',
    '#2563eb',
    '#7c3aed',
    '#92400e',
    '#ec4899',
    '#1e3a5f'
];
const TEAM_COLORS = [
    { panelBg: '#2A2410', border: '#C9A227', accent: '#E8C547', text: '#FFF8E7', score: '#E8C547' },
    { panelBg: '#2A1018', border: '#9B2335', accent: '#D64555', text: '#FFE8EC', score: '#F07178' },
    { panelBg: '#0F1E32', border: '#2B5F8A', accent: '#5B9BD5', text: '#E8F2FC', score: '#7EB8E8' },
    { panelBg: '#3D3A36', border: '#FFFBF5', accent: '#FFFFFF', text: '#FFFFFF', score: '#FFFFFF' }
];
const FS_ENTER = '<path fill="currentColor" d="M7 14H5v5h5v-2H7v-3zm0-4h2V7h3V5H5v5h2zm10 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>';
const FS_EXIT = '<path fill="currentColor" d="M9 15H7v4H5v-6h6v2H9v0zm6-6h2V5h2v6h-6V9h2zm-8 0H5V5h6v2H7v2zm10 10h-4v-2h2v-2h2v4z"/>';

let canvas = null;
let ctx = null;
let stage = null;
let tool = 'pen';
let color = COLORS[0];
let lineWidth = WIDTHS[1];
let drawing = false;
let dirty = false;
let lastX = 0;
let lastY = 0;
let activePointer = null;
let resizeObserver = null;
let playKind = 'free';
let pictPacks = [];
let pictSelectedId = '';
let pictWords = [];
let pictQueue = [];
let pictCurrent = '';
let pictShown = 0;
let pictWordHidden = false;
let pictTimerOn = false;
let pictMinutes = 2;
let pictDeadline = 0;
let pictTimerId = null;
let pictGuestTotal = 0;
let guestMode = false;
let roomSession = null;
let roomCode = "";
let guestCount = 0;
let strokeLog = [];
let applyingRemote = false;
let lastPictSend = 0;
let pictTeamsOn = false;
let pictTeamNames = [];
let pictScores = [];
let hostCanvasW = 0;
let hostCanvasH = 0;
let pictWaiting = false;
let hostToken = "";
let hostClosing = false;
let hostReconnectTimer = null;
let hostReconnectTries = 0;
let hostAway = false;
const HOST_ROOM_KEY = "sbs-pict-host";

function $(id) {
    return document.getElementById(id);
}

function isDrawOpen() {
    return document.body.classList.contains('draw-playing');
}

function popIsOpen(id) {
    const el = $(id);
    return !!(el && !el.hidden);
}

function closePops() {
    ['draw-width-pop', 'draw-color-pop'].forEach(function (id) {
        const el = $(id);
        if (el) {
            el.hidden = true;
            el.removeAttribute('data-anchor');
        }
    });
    ['draw-width', 'draw-color', 'draw-eraser'].forEach(function (id) {
        const btn = $(id);
        if (btn) btn.setAttribute('aria-expanded', 'false');
    });
}

function placePop(pop, btn) {
    const gap = 8;
    const br = btn.getBoundingClientRect();
    pop.style.left = Math.round(br.right + gap) + 'px';
    pop.style.top = Math.round(br.top) + 'px';
    const pr = pop.getBoundingClientRect();
    if (pr.bottom > window.innerHeight - gap) {
        pop.style.top = Math.max(gap, window.innerHeight - pr.height - gap) + 'px';
    }
    if (pr.right > window.innerWidth - gap) {
        pop.style.left = Math.max(gap, Math.round(br.left - pr.width - gap)) + 'px';
    }
}

function openPop(popId, btnId) {
    const pop = $(popId);
    const btn = $(btnId);
    if (!pop || !btn) return;
    const label = pop.querySelector('.draw-pop-label');
    if (label && popId === 'draw-width-pop') {
        label.textContent = btnId === 'draw-eraser' ? 'Eraser size' : 'Thickness';
    }
    pop.hidden = false;
    pop.dataset.anchor = btnId;
    btn.setAttribute('aria-expanded', 'true');
    placePop(pop, btn);
}

function togglePop(popId, btnId) {
    const pop = $(popId);
    if (!pop) return;
    const willOpen = pop.hidden || pop.dataset.anchor !== btnId;
    closePops();
    if (willOpen) openPop(popId, btnId);
}

function replaceOpenPops() {
    ['draw-width-pop', 'draw-color-pop'].forEach(function (id) {
        const pop = $(id);
        if (!pop || pop.hidden || !pop.dataset.anchor) return;
        const btn = $(pop.dataset.anchor);
        if (btn) placePop(pop, btn);
    });
}

function setTool(next) {
    tool = next;
    const pen = $('draw-pen');
    const eraser = $('draw-eraser');
    if (pen) {
        pen.classList.toggle('is-active', tool === 'pen');
        pen.setAttribute('aria-pressed', tool === 'pen' ? 'true' : 'false');
    }
    if (eraser) {
        eraser.classList.toggle('is-active', tool === 'eraser');
        eraser.setAttribute('aria-pressed', tool === 'eraser' ? 'true' : 'false');
    }
    if (canvas) {
        canvas.classList.toggle('is-eraser', tool === 'eraser');
    }
}

function setColor(next) {
    color = next;
    const chip = $('draw-color-chip');
    if (chip) {
        chip.style.background = color;
        chip.classList.toggle('is-light', color === '#ffffff' || color === '#eab308');
    }
    document.querySelectorAll('.draw-swatch').forEach(function (btn) {
        btn.classList.toggle('is-selected', btn.dataset.color === color);
    });
    setTool('pen');
}

function setWidth(next) {
    lineWidth = next;
    const dot = $('draw-width-dot');
    if (dot) {
        const size = Math.min(22, Math.max(6, lineWidth + 4));
        dot.style.width = size + 'px';
        dot.style.height = size + 'px';
    }
    document.querySelectorAll('.draw-width-choice').forEach(function (btn) {
        btn.classList.toggle('is-selected', Number(btn.dataset.width) === lineWidth);
    });
}

function fillPaper(context, width, height) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = PAPER;
    context.fillRect(0, 0, width, height);
    context.restore();
}

function applyDrawStyle() {
    if (!ctx || !canvas) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineWidth;
    if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = '#000000';
        ctx.fillStyle = '#000000';
    } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
    }
}

function canvasCssSize() {
    if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width >= 1 && rect.height >= 1) {
            return { w: rect.width, h: rect.height };
        }
    }
    if (stage) {
        return { w: Math.max(1, stage.clientWidth), h: Math.max(1, stage.clientHeight) };
    }
    return { w: 1, h: 1 };
}

function fittedCanvasSize() {
    const availW = Math.max(1, stage ? stage.clientWidth : 1);
    const availH = Math.max(1, stage ? stage.clientHeight : 1);
    if (!guestMode || !(hostCanvasW > 0 && hostCanvasH > 0)) {
        return { cssW: availW, cssH: availH };
    }
    const aspect = hostCanvasW / hostCanvasH;
    let cssW;
    let cssH;
    if (availW / availH > aspect) {
        cssH = availH;
        cssW = availH * aspect;
    } else {
        cssW = availW;
        cssH = availW / aspect;
    }
    return { cssW: Math.max(1, Math.round(cssW)), cssH: Math.max(1, Math.round(cssH)) };
}

function resizeCanvas() {
    if (!canvas || !stage || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const fit = fittedCanvasSize();
    const cssW = fit.cssW;
    const cssH = fit.cssH;
    const nextW = Math.max(1, Math.round(cssW * dpr));
    const nextH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width === nextW && canvas.height === nextH &&
        canvas.style.width === cssW + 'px' && canvas.style.height === cssH + 'px') {
        applyDrawStyle();
        return;
    }
    const prev = document.createElement('canvas');
    prev.width = canvas.width;
    prev.height = canvas.height;
    if (canvas.width && canvas.height) {
        prev.getContext('2d').drawImage(canvas, 0, 0);
    }
    canvas.width = nextW;
    canvas.height = nextH;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    fillPaper(ctx, nextW, nextH);
    if (prev.width && prev.height) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(prev, 0, 0, nextW, nextH);
        ctx.restore();
    }
    applyDrawStyle();
    if (!guestMode && roomSession && roomSession.role === 'host') sendCanvas();
}

function pointFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    };
}

function stampDot(x, y) {
    applyDrawStyle();
    ctx.beginPath();
    ctx.arc(x, y, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
}

function strokeTo(x, y) {
    applyDrawStyle();
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.stroke();
    lastX = x;
    lastY = y;
}

function broadcast(event) {
    if (applyingRemote) return;
    if (!roomSession || roomSession.role !== "host") return;
    roomSession.send(event);
}

function hostStroke(phase, x, y) {
    if (guestMode || !roomSession || roomSession.role !== "host" || !stage) return;
    const size = canvasCssSize();
    const w = size.w || 1;
    const h = size.h || 1;
    const ev = {
        type: "stroke",
        phase: phase,
        x: Math.max(0, Math.min(1, x / w)),
        y: Math.max(0, Math.min(1, y / h)),
        color: color,
        width: lineWidth,
        tool: tool
    };
    strokeLog.push(ev);
    if (strokeLog.length > 10000) strokeLog = strokeLog.slice(-8000);
    broadcast(ev);
}

function sendPictPublicState(extra) {
    extra = extra || {};
    const remaining = pictTimerOn ? Math.max(0, pictDeadline - Date.now()) : 0;
    broadcast({
        type: "pict",
        shown: pictWaiting ? 0 : pictShown,
        total: pictWords.length || pictGuestTotal,
        timerOn: pictWaiting ? false : pictTimerOn,
        remainingMs: pictWaiting ? 0 : remaining,
        timeUp: !!extra.timeUp,
        waiting: !!pictWaiting
    });
}

function sendCanvas() {
    if (guestMode || !stage) return;
    const w = Math.max(1, Math.round(stage.clientWidth));
    const h = Math.max(1, Math.round(stage.clientHeight));
    broadcast({ type: "canvas", w: w, h: h });
}

function sendSnapshot() {
    sendCanvas();
    const w = Math.max(1, Math.round((stage && stage.clientWidth) || 1));
    const h = Math.max(1, Math.round((stage && stage.clientHeight) || 1));
    broadcast({ type: "snapshot", strokes: strokeLog.slice(), w: w, h: h });
    sendPictPublicState();
    sendScores();
}

function applyHostCanvas(w, h) {
    w = Number(w);
    h = Number(h);
    if (!(w >= 1 && h >= 1)) return;
    hostCanvasW = w;
    hostCanvasH = h;
    if (stage) stage.classList.add('is-letterboxed');
    resizeCanvas();
}

function publicTeams() {
    if (!pictTeamsOn) return null;
    return pictTeamNames.map(function (name, i) {
        return { name: name, score: pictScores[i] || 0 };
    });
}

function sendScores() {
    const teams = publicTeams();
    if (!teams) return;
    broadcast({ type: "scores", teams: teams });
}

function teamColor(index) {
    return TEAM_COLORS[index % TEAM_COLORS.length];
}

function updatePictTeamInputs() {
    const previous = [];
    for (let i = 0; i < 4; i++) {
        const input = $('pict-team-name-' + (i + 1));
        previous[i] = input ? input.value : '';
    }
    const n = parseInt($('pict-num-teams') && $('pict-num-teams').value, 10) || 2;
    const container = $('pict-team-names');
    if (!container) return;
    container.innerHTML = '';
    const defaults = ['Team A', 'Team B', 'Team C', 'Team D'];
    for (let i = 0; i < n; i++) {
        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'pict-team-name-' + (i + 1);
        input.value = previous[i] || defaults[i];
        input.placeholder = defaults[i];
        input.maxLength = 24;
        input.className = 'w-full p-3 border border-slate-600 rounded-xl bg-slate-800 text-white';
        container.appendChild(input);
    }
}

function readPictTeamsFromSetup() {
    pictTeamsOn = !!($('pict-teams-on') && $('pict-teams-on').checked);
    pictTeamNames = [];
    pictScores = [];
    if (!pictTeamsOn) return;
    const n = Math.min(4, Math.max(2, parseInt($('pict-num-teams') && $('pict-num-teams').value, 10) || 2));
    const defaults = ['Team A', 'Team B', 'Team C', 'Team D'];
    for (let i = 0; i < n; i++) {
        const input = $('pict-team-name-' + (i + 1));
        const name = ((input && input.value) || defaults[i]).trim().slice(0, 24) || defaults[i];
        pictTeamNames.push(name);
        pictScores.push(0);
    }
}

function renderPictScores() {
    const wrap = $('pict-scores');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!pictTeamsOn || !pictTeamNames.length) {
        wrap.hidden = true;
        return;
    }
    wrap.hidden = false;
    pictTeamNames.forEach(function (name, index) {
        const c = teamColor(index);
        const chip = document.createElement('div');
        chip.className = 'pict-score-chip';
        chip.style.backgroundColor = c.panelBg;
        chip.style.borderColor = c.border;
        chip.style.color = c.text;
        const label = document.createElement('span');
        label.className = 'pict-score-name';
        label.style.color = c.accent;
        label.textContent = name;
        const value = document.createElement('span');
        value.className = 'pict-score-value';
        value.style.color = c.score;
        value.textContent = String(pictScores[index] || 0);
        chip.appendChild(label);
        chip.appendChild(value);
        if (!guestMode) {
            const minus = document.createElement('button');
            minus.type = 'button';
            minus.className = 'pict-score-btn';
            minus.setAttribute('aria-label', 'Minus one for ' + name);
            minus.textContent = '−';
            minus.addEventListener('click', function () {
                adjustPictScore(index, -1);
            });
            const plus = document.createElement('button');
            plus.type = 'button';
            plus.className = 'pict-score-btn';
            plus.setAttribute('aria-label', 'Plus one for ' + name);
            plus.textContent = '+';
            plus.addEventListener('click', function () {
                adjustPictScore(index, 1);
            });
            chip.appendChild(minus);
            chip.appendChild(plus);
        }
        wrap.appendChild(chip);
    });
}

function adjustPictScore(index, delta) {
    if (guestMode || !pictTeamsOn || index < 0 || index >= pictScores.length) return;
    pictScores[index] = Math.max(-999, Math.min(999, (pictScores[index] || 0) + delta));
    renderPictScores();
    sendScores();
    saveHostRoom();
}

function applyGuestScores(msg) {
    const teams = Array.isArray(msg.teams) ? msg.teams.slice(0, 4) : [];
    if (!teams.length) {
        pictTeamsOn = false;
        pictTeamNames = [];
        pictScores = [];
        renderPictScores();
        return;
    }
    pictTeamsOn = true;
    pictTeamNames = teams.map(function (t, i) {
        const name = t && typeof t.name === 'string' ? t.name.trim().slice(0, 24) : '';
        return name || ('Team ' + (i + 1));
    });
    pictScores = teams.map(function (t) {
        const n = t && typeof t.score === 'number' ? t.score : parseInt(t && t.score, 10);
        return Math.max(-999, Math.min(999, n || 0));
    });
    renderPictScores();
}

function showPictResults() {
    const list = $('pict-results-list');
    if (list) {
        list.innerHTML = '';
        const ranked = pictTeamNames.map(function (name, i) {
            return { name: name, score: pictScores[i] || 0, color: teamColor(i) };
        }).sort(function (a, b) { return b.score - a.score; });
        ranked.forEach(function (row) {
            const el = document.createElement('div');
            el.className = 'pict-results-row';
            el.style.borderColor = row.color.border;
            const n = document.createElement('span');
            n.textContent = row.name;
            n.style.color = row.color.accent;
            const s = document.createElement('span');
            s.textContent = String(row.score);
            s.style.color = row.color.score;
            el.appendChild(n);
            el.appendChild(s);
            list.appendChild(el);
        });
    }
    showModal('pict-results-modal');
}

function confirmPictLeave() {
    hideModal('draw-leave-modal');
    if (!guestMode && playKind === 'pictionary' && pictTeamsOn && pictTeamNames.length) {
        showPictResults();
        return;
    }
    leaveDraw();
}

function applyRemoteStroke(ev) {
    if (!ctx || !stage) return;
    const size = canvasCssSize();
    const w = size.w || 1;
    const h = size.h || 1;
    const x = (typeof ev.x === "number" ? ev.x : 0) * w;
    const y = (typeof ev.y === "number" ? ev.y : 0) * h;
    const scale = (guestMode && hostCanvasW > 0) ? (w / hostCanvasW) : 1;
    const prevTool = tool;
    const prevColor = color;
    const prevWidth = lineWidth;
    applyingRemote = true;
    tool = ev.tool === "eraser" ? "eraser" : "pen";
    color = typeof ev.color === "string" ? ev.color : color;
    lineWidth = (typeof ev.width === "number" ? ev.width : lineWidth) * scale;
    if (ev.phase === "start") {
        lastX = x;
        lastY = y;
        stampDot(x, y);
    } else if (ev.phase === "end") {
        lastX = x;
        lastY = y;
    } else {
        strokeTo(x, y);
    }
    tool = prevTool;
    color = prevColor;
    lineWidth = prevWidth;
    applyingRemote = false;
    applyDrawStyle();
}

function applySnapshot(msg) {
    const strokes = Array.isArray(msg) ? msg : (msg && msg.strokes);
    if (msg && !Array.isArray(msg)) applyHostCanvas(msg.w, msg.h);
    applyingRemote = true;
    clearCanvas();
    applyingRemote = false;
    (strokes || []).forEach(function (ev) {
        if (ev && ev.type === "stroke") applyRemoteStroke(ev);
    });
}

function saveHostRoom() {
    if (guestMode || !roomCode || !hostToken) return;
    try {
        sessionStorage.setItem(HOST_ROOM_KEY, JSON.stringify({
            code: roomCode,
            hostToken: hostToken,
            packId: pictSelectedId,
            words: pictWords,
            queue: pictQueue,
            current: pictCurrent,
            shown: pictShown,
            waiting: pictWaiting,
            wordHidden: pictWordHidden,
            timerOn: pictTimerOn,
            minutes: pictMinutes,
            deadline: pictDeadline,
            teamsOn: pictTeamsOn,
            teamNames: pictTeamNames,
            scores: pictScores,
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
    if (typeof openRoomSocket !== "function" || !roomCode || !hostToken) return;
    roomSession = openRoomSocket({
        code: roomCode,
        role: "host",
        hostToken: hostToken,
        onEvent: onHostRoomEvent,
        onClose: onHostRoomClose,
        onOpen: function () {
            hostReconnectTries = 0;
            if (resume) {
                sendCanvas();
                sendPictPublicState();
                sendScores();
            } else {
                sendSnapshot();
            }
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

function hostRoomLost() {
    clearHostRoom();
    hostToken = "";
    const title = $("draw-leave-title");
    const text = $("draw-leave-text");
    if (title) title.textContent = "Room ended";
    if (text) text.textContent = "This room is no longer available. Start again from setup.";
    showModal("draw-leave-modal");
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
        if (session && session.role === "host") session.send({ type: "ended" });
        clearHostRoom();
        hostToken = "";
        roomCode = "";
        guestCount = 0;
        strokeLog = [];
    }
    if (session) session.close();
}

function applySavedHostRoom(saved) {
    hostToken = saved.hostToken;
    roomCode = saved.code;
    pictSelectedId = saved.packId || pictSelectedId;
    pictWords = Array.isArray(saved.words) ? saved.words.slice() : [];
    pictQueue = Array.isArray(saved.queue) ? saved.queue.slice() : [];
    pictCurrent = saved.current || "";
    pictShown = typeof saved.shown === "number" ? saved.shown : 0;
    pictWaiting = !!saved.waiting;
    pictWordHidden = !!saved.wordHidden;
    pictTimerOn = !!saved.timerOn;
    pictMinutes = clampMinutes(saved.minutes);
    pictDeadline = typeof saved.deadline === "number" ? saved.deadline : 0;
    pictTeamsOn = !!saved.teamsOn;
    pictTeamNames = Array.isArray(saved.teamNames) ? saved.teamNames.slice() : [];
    pictScores = Array.isArray(saved.scores) ? saved.scores.slice() : [];
    pictGuestTotal = pictWords.length;
    playKind = "pictionary";
    guestMode = false;
    hostClosing = false;
    hostAway = false;
}

function resumeHostRoom() {
    const saved = loadHostRoom();
    if (!saved || typeof openRoomSocket !== "function" || !roomsConfigured()) return false;
    applySavedHostRoom(saved);
    closePops();
    hideModal("draw-clear-modal");
    hideModal("draw-leave-modal");
    hideModal("pict-timeup-modal");
    hideModal("pict-results-modal");
    hideModal("pict-invite-modal");
    if ($("picker-screen")) $("picker-screen").hidden = true;
    if ($("pict-setup-screen")) $("pict-setup-screen").hidden = true;
    if ($("pict-bar")) $("pict-bar").hidden = false;
    renderPictScores();
    $("draw-screen").classList.add("is-open");
    $("draw-screen").classList.remove("is-guest");
    document.body.classList.add("draw-playing");
    dirty = false;
    drawing = false;
    activePointer = null;
    setTool("pen");
    connectHostSocket(true);
    updatePictBar();
    updateReadyScreen();
    requestAnimationFrame(function () {
        resizeCanvas();
        if (pictTimerOn && !pictWaiting && pictDeadline > Date.now()) {
            if (!pictTimerId) pictTimerId = setInterval(tickPictTimer, 200);
            tickPictTimer();
        }
    });
    return true;
}

function joinPageUrl(code) {
    const id = normalizeRoomCode(code || roomCode);
    if (!id) return '';
    return new URL('join.html?room=' + encodeURIComponent(id), window.location.href).href;
}

function isLoopbackHost() {
    const host = (window.location.hostname || '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function makeQrSvg(text) {
    if (typeof qrcode !== 'function' || !text) return '';
    try {
        if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
            qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
        }
        const qr = qrcode(0, 'M');
        qr.addData(text, 'Byte');
        qr.make();
        return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) {
        return '';
    }
}

function updateRoomBadge() {
    const el = $("pict-room");
    const qrBtn = $("pict-bar-qr");
    const inviteBtn = $("pict-invite");
    const hosting = !guestMode && !!roomCode;
    if (el) {
        if (!hosting) {
            el.hidden = true;
            el.textContent = "";
        } else {
            el.hidden = false;
            el.textContent = roomCode + (guestCount ? " · " + guestCount + " joined" : " · waiting");
        }
    }
    if (inviteBtn) inviteBtn.hidden = !hosting;
    if (qrBtn) {
        qrBtn.hidden = !hosting;
        if (hosting) {
            const svg = makeQrSvg(joinPageUrl(roomCode));
            if (svg) qrBtn.innerHTML = svg;
        } else {
            qrBtn.innerHTML = '';
        }
    }
    updateReadyScreen();
}

function updateReadyScreen() {
    const el = $('pict-ready');
    if (!el) return;
    if (!pictWaiting) {
        el.hidden = true;
        return;
    }
    el.hidden = false;
    const title = $('pict-ready-title');
    const codeEl = $('pict-ready-code');
    const qrBox = $('pict-ready-qr');
    const guestsEl = $('pict-ready-guests');
    const startBtn = $('pict-ready-start');
    const inviteBtn = $('pict-ready-invite');
    if (guestMode) {
        if (title) title.textContent = 'Waiting for the host to start';
        if (codeEl) codeEl.textContent = '';
        if (qrBox) qrBox.innerHTML = '';
        if (guestsEl) guestsEl.textContent = 'The drawing will appear when the round begins.';
        if (startBtn) startBtn.hidden = true;
        if (inviteBtn) inviteBtn.hidden = true;
        return;
    }
    if (title) title.textContent = 'Waiting for players';
    if (codeEl) codeEl.textContent = roomCode;
    if (qrBox) qrBox.innerHTML = makeQrSvg(joinPageUrl(roomCode));
    if (guestsEl) {
        guestsEl.textContent = guestCount
            ? (guestCount + (guestCount === 1 ? ' guest joined' : ' guests joined'))
            : 'No one has joined yet';
    }
    if (startBtn) startBtn.hidden = false;
    if (inviteBtn) inviteBtn.hidden = false;
}

function beginPictRound() {
    if (guestMode || !pictWaiting) return;
    pictWaiting = false;
    updateReadyScreen();
    dealPictWord();
}

function fillInviteModal() {
    const url = joinPageUrl(roomCode);
    const qrBox = $('pict-invite-qr');
    const codeEl = $('pict-invite-code');
    const urlEl = $('pict-invite-url');
    const note = $('pict-invite-note');
    const shareBtn = $('pict-invite-share');
    if (codeEl) codeEl.textContent = roomCode;
    if (urlEl) urlEl.textContent = url;
    if (qrBox) qrBox.innerHTML = makeQrSvg(url);
    if (note) {
        if (isLoopbackHost()) {
            note.hidden = false;
            note.textContent = 'This link uses localhost, so a phone cannot open it. Scan the QR only if the phone can reach this computer, or type the 4-letter code on Join.';
        } else {
            note.hidden = true;
            note.textContent = '';
        }
    }
    if (shareBtn) shareBtn.hidden = !(navigator.share && url);
}

function openInvite() {
    if (guestMode || !roomCode) return;
    fillInviteModal();
    showModal('pict-invite-modal');
}

function copyJoinLink() {
    const url = joinPageUrl(roomCode);
    const btn = $('pict-invite-copy');
    function copied() {
        if (!btn) return;
        const prev = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(function () {
            if (btn.textContent === 'Copied') btn.textContent = prev || 'Copy link';
        }, 1400);
    }
    if (!url) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(copied).catch(function () {
            fallbackCopy(url, copied);
        });
        return;
    }
    fallbackCopy(url, copied);
}

function fallbackCopy(text, done) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
        document.execCommand('copy');
        if (done) done();
    } catch (e) { /* ignore */ }
    document.body.removeChild(area);
}

function shareJoinLink() {
    const url = joinPageUrl(roomCode);
    if (!url || !navigator.share) return;
    navigator.share({
        title: 'Join Pictionary',
        text: 'Join with code ' + roomCode,
        url: url
    }).catch(function () { /* user cancelled */ });
}

function onPointerDown(e) {
    if (!isDrawOpen() || guestMode || pictWaiting) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointer !== null) return;
    closePops();
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    activePointer = e.pointerId;
    drawing = true;
    dirty = true;
    const p = pointFromEvent(e);
    lastX = p.x;
    lastY = p.y;
    stampDot(p.x, p.y);
    hostStroke("start", p.x, p.y);
}

function onPointerMove(e) {
    if (!drawing || e.pointerId !== activePointer || guestMode) return;
    e.preventDefault();
    const events = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
    for (let i = 0; i < events.length; i++) {
        const p = pointFromEvent(events[i]);
        strokeTo(p.x, p.y);
        hostStroke("move", p.x, p.y);
    }
}

function endStroke(e) {
    if (e && e.pointerId !== activePointer) return;
    if (drawing && !guestMode) {
        hostStroke("end", lastX, lastY);
    }
    drawing = false;
    activePointer = null;
}

function clearCanvas() {
    if (!ctx || !canvas) return;
    fillPaper(ctx, canvas.width, canvas.height);
    applyDrawStyle();
    dirty = false;
    if (!applyingRemote && roomSession && roomSession.role === "host") {
        strokeLog = [];
        broadcast({ type: "clear" });
    }
}

function openDraw() {
    playKind = 'free';
    guestMode = false;
    pictWaiting = false;
    if ($('pict-ready')) $('pict-ready').hidden = true;
    closeRoomSession(false);
    stopPictTimer();
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    hideModal('pict-results-modal');
    hideModal('pict-invite-modal');
    $('picker-screen').hidden = true;
    if ($('pict-setup-screen')) $('pict-setup-screen').hidden = true;
    if ($('pict-bar')) $('pict-bar').hidden = true;
    if ($('pict-scores')) $('pict-scores').hidden = true;
    hostCanvasW = 0;
    hostCanvasH = 0;
    if (stage) stage.classList.remove('is-letterboxed');
    $('draw-screen').classList.add('is-open');
    $('draw-screen').classList.remove('is-guest');
    document.body.classList.add('draw-playing');
    dirty = false;
    drawing = false;
    activePointer = null;
    setTool('pen');
    requestAnimationFrame(function () {
        resizeCanvas();
        clearCanvas();
    });
}

function leaveDraw() {
    const wasPict = playKind === 'pictionary';
    const wasGuest = guestMode;
    closeRoomSession(true);
    guestMode = false;
    pictWaiting = false;
    if ($('pict-ready')) $('pict-ready').hidden = true;
    stopPictTimer();
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    hideModal('pict-results-modal');
    hideModal('pict-invite-modal');
    if ($('pict-scores')) $('pict-scores').hidden = true;
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
    }
    drawing = false;
    activePointer = null;
    dirty = false;
    playKind = 'free';
    if ($('pict-bar')) $('pict-bar').hidden = true;
    hostCanvasW = 0;
    hostCanvasH = 0;
    if (stage) stage.classList.remove('is-letterboxed');
    $('draw-screen').classList.remove('is-open');
    $('draw-screen').classList.remove('is-guest');
    document.body.classList.remove('draw-playing');
    if (wasGuest) {
        window.location.href = 'join.html';
        return;
    }
    if (wasPict && $('pict-setup-screen')) {
        $('pict-setup-screen').hidden = false;
        $('picker-screen').hidden = true;
        updatePictStartEnabled();
    } else {
        if ($('pict-setup-screen')) $('pict-setup-screen').hidden = true;
        $('picker-screen').hidden = false;
    }
}

function requestLeave() {
    closePops();
    const title = $('draw-leave-title');
    const text = $('draw-leave-text');
    if (guestMode) {
        if (title) title.textContent = 'Leave this game?';
        if (text) text.textContent = 'You can rejoin with the same code if the host is still drawing.';
        showModal('draw-leave-modal');
        return;
    }
    if (playKind === 'pictionary') {
        if (title) title.textContent = 'End this round?';
        if (text) text.textContent = roomCode
            ? 'Guests will be disconnected. You can start again from setup.'
            : 'You can start again from setup.';
        showModal('draw-leave-modal');
        return;
    }
    if (title) title.textContent = 'Leave this drawing?';
    if (text) text.textContent = 'Your sketch is not saved.';
    if (dirty) {
        showModal('draw-leave-modal');
    } else {
        leaveDraw();
    }
}

function showModal(id) {
    const el = $(id);
    if (el) el.classList.remove('hidden');
}

function hideModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
}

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

function normalizeWords(list) {
    return (list || []).map(function (item) {
        if (typeof item === 'string') return item;
        return (item && (item.word || item.q)) || '';
    }).filter(Boolean);
}

function clampMinutes(value) {
    const n = parseInt(value, 10);
    if (!n || n < 1) return 1;
    if (n > 30) return 30;
    return n;
}

function showPictSetup() {
    stopPictTimer();
    $('picker-screen').hidden = true;
    $('pict-setup-screen').hidden = false;
    updatePictStartEnabled();
}

function showPicker() {
    stopPictTimer();
    if ($('pict-setup-screen')) $('pict-setup-screen').hidden = true;
    $('picker-screen').hidden = false;
}

function updatePictStartEnabled() {
    const btn = $('pict-start-btn');
    if (btn) btn.disabled = !pictSelectedId;
}

function selectPictPack(packId) {
    pictSelectedId = packId;
    document.querySelectorAll('#pict-pack-list .cover-tile').forEach(function (tile) {
        tile.classList.toggle('is-selected', tile.dataset.packId === packId);
    });
    updatePictStartEnabled();
}

function renderPictPacks() {
    const list = $('pict-pack-list');
    if (!list) return;
    list.innerHTML = '';
    if (!pictPacks.length) {
        list.innerHTML = '<p class="cover-empty">No word packs yet.</p>';
        return;
    }
    pictPacks.forEach(function (pack) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cover-tile' + (pack.id === pictSelectedId ? ' is-selected' : '');
        btn.dataset.packId = pack.id;
        const img = document.createElement('img');
        img.className = 'cover-tile-image' + (pack.image ? '' : ' cover-tile-fallback');
        img.src = pack.image || 'assets/images/CopticCross.png';
        img.alt = '';
        const caption = document.createElement('div');
        caption.className = 'cover-tile-caption';
        const title = document.createElement('div');
        title.className = 'cover-tile-title';
        title.textContent = pack.title || 'Word pack';
        caption.appendChild(title);
        const sub = document.createElement('div');
        sub.className = 'cover-tile-sub';
        sub.textContent = (pack.wordCount || 0) + ' words';
        caption.appendChild(sub);
        btn.appendChild(img);
        btn.appendChild(caption);
        btn.addEventListener('click', function () {
            selectPictPack(pack.id);
        });
        list.appendChild(btn);
    });
}

function updatePictBar() {
    const wordEl = $('pict-word');
    const progressEl = $('pict-progress');
    const hideBtn = $('pict-hide');
    const timerEl = $('pict-timer');
    const nextBtn = $('pict-next');
    const total = pictWords.length || pictGuestTotal;
    if (wordEl) {
        if (pictWaiting) {
            wordEl.textContent = guestMode ? 'Waiting for host' : 'Waiting for players';
            wordEl.classList.add('is-hidden');
        } else if (guestMode && hostAway) {
            wordEl.textContent = 'Host reconnecting…';
            wordEl.classList.add('is-hidden');
        } else if (guestMode) {
            wordEl.textContent = 'Guess the drawing';
            wordEl.classList.add('is-hidden');
        } else {
            wordEl.textContent = pictWordHidden ? 'Word hidden' : pictCurrent;
            wordEl.classList.toggle('is-hidden', pictWordHidden);
        }
    }
    if (progressEl) {
        if (pictWaiting) progressEl.textContent = total ? (total + ' words ready') : '';
        else progressEl.textContent = total ? ('Word ' + pictShown + ' of ' + total) : '';
    }
    if (hideBtn) {
        hideBtn.hidden = !!pictWaiting || guestMode;
        hideBtn.textContent = pictWordHidden ? 'Show word' : 'Hide word';
    }
    if (nextBtn) nextBtn.hidden = !!pictWaiting || guestMode;
    if (timerEl) timerEl.hidden = pictWaiting || !pictTimerOn;
    updateRoomBadge();
}

function stopPictTimer() {
    if (pictTimerId) {
        clearInterval(pictTimerId);
        pictTimerId = null;
    }
}

function tickPictTimer() {
    const timerEl = $('pict-timer');
    const left = Math.max(0, pictDeadline - Date.now());
    const sec = Math.ceil(left / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (timerEl) {
        timerEl.textContent = m + ':' + String(s).padStart(2, '0');
        timerEl.classList.toggle('is-low', sec <= 10 && sec > 0);
    }
    if (guestMode || pictWaiting) return;
    if (!guestMode && pictTimerOn && Date.now() - lastPictSend > 1000) {
        lastPictSend = Date.now();
        sendPictPublicState();
    }
    if (left <= 0) {
        stopPictTimer();
        const wordLine = $('pict-timeup-word');
        if (wordLine) wordLine.textContent = pictCurrent ? 'The word was “' + pictCurrent + '”.' : '';
        const keepBtn = $('pict-timeup-keep');
        const nextBtn = $('pict-timeup-next');
        if (keepBtn) keepBtn.hidden = false;
        if (nextBtn) nextBtn.hidden = false;
        showModal('pict-timeup-modal');
        sendPictPublicState({ timeUp: true });
    }
}

function startPictTimer() {
    stopPictTimer();
    pictDeadline = Date.now() + pictMinutes * 60 * 1000;
    tickPictTimer();
    pictTimerId = setInterval(tickPictTimer, 200);
}

function dealPictWord() {
    pictWaiting = false;
    updateReadyScreen();
    hideModal('pict-timeup-modal');
    if (!pictQueue.length) pictQueue = shuffle(pictWords);
    pictCurrent = pictQueue.shift();
    pictShown = pictWords.length - pictQueue.length;
    pictWordHidden = false;
    updatePictBar();
    clearCanvas();
    if (pictTimerOn) startPictTimer();
    else stopPictTimer();
    lastPictSend = 0;
    sendPictPublicState();
    saveHostRoom();
}

function togglePictWordHidden() {
    pictWordHidden = !pictWordHidden;
    updatePictBar();
    saveHostRoom();
}

function nextPictWord() {
    if (pictWaiting) return;
    dealPictWord();
}

async function startPictionary() {
    const err = $('pict-setup-error');
    if (err) {
        err.hidden = true;
        err.textContent = '';
    }
    const entry = pictPacks.find(function (pack) {
        return pack.id === pictSelectedId;
    });
    if (!entry || !entry.path) {
        if (err) {
            err.hidden = false;
            err.textContent = 'Pick a word pack.';
        }
        return;
    }
    pictTimerOn = !!($('pict-timer-on') && $('pict-timer-on').checked);
    pictMinutes = clampMinutes($('pict-timer-minutes') && $('pict-timer-minutes').value);
    readPictTeamsFromSetup();
    const startBtn = $('pict-start-btn');
    if (startBtn) startBtn.disabled = true;
    try {
        const res = await fetch(entry.path);
        if (!res.ok) throw new Error('Could not load the word pack.');
        const pack = await res.json();
        pictWords = normalizeWords(pack.words);
        if (pictWords.length < 1) throw new Error('This pack has no words.');
    } catch (e) {
        if (err) {
            err.hidden = false;
            err.textContent = e.message || 'Could not load the word pack.';
        }
        updatePictStartEnabled();
        return;
    }
    const withOthers = $('pict-with-others') && $('pict-with-others').checked;
    if (withOthers) {
        if (typeof createRoom !== 'function' || typeof openRoomSocket !== 'function' || !roomsConfigured()) {
            if (err) {
                err.hidden = false;
                err.textContent = 'Join rooms are not available yet. Use this device only, or try again later.';
            }
            updatePictStartEnabled();
            return;
        }
        try {
            const created = await createRoom({ game: "pict" });
            hostClosing = false;
            hostReconnectTries = 0;
            hostToken = created.hostToken;
            roomCode = created.code;
            guestCount = 0;
            connectHostSocket(false);
            saveHostRoom();
        } catch (e) {
            if (err) {
                err.hidden = false;
                err.textContent = e.message || 'Could not open a join room.';
            }
            updatePictStartEnabled();
            return;
        }
    } else {
        hostToken = '';
        closeRoomSession(false);
        roomCode = '';
        guestCount = 0;
    }

    pictQueue = shuffle(pictWords);
    pictShown = 0;
    pictCurrent = '';
    pictWaiting = !!roomCode;
    playKind = 'pictionary';
    guestMode = false;
    saveHostRoom();
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    hideModal('pict-results-modal');
    hideModal('pict-invite-modal');
    $('picker-screen').hidden = true;
    $('pict-setup-screen').hidden = true;
    $('pict-bar').hidden = false;
    renderPictScores();
    $('draw-screen').classList.add('is-open');
    $('draw-screen').classList.remove('is-guest');
    document.body.classList.add('draw-playing');
    dirty = false;
    drawing = false;
    activePointer = null;
    setTool('pen');
    requestAnimationFrame(function () {
        resizeCanvas();
        if (pictWaiting) {
            applyingRemote = true;
            clearCanvas();
            applyingRemote = false;
            updatePictBar();
            sendPictPublicState();
        } else {
            dealPictWord();
        }
    });
}

function onHostRoomEvent(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'guests') {
        guestCount = typeof msg.n === 'number' ? msg.n : 0;
        updateRoomBadge();
        updateReadyScreen();
        return;
    }
    if (msg.type === 'need-snapshot') {
        sendSnapshot();
        return;
    }
    if (msg.type === 'snapshot') {
        strokeLog = (msg.strokes || []).slice();
        applySnapshot(msg);
        return;
    }
}

function onHostRoomClose() {
    if (hostClosing) return;
    roomSession = null;
    if (guestMode || !hostToken || !roomCode) return;
    scheduleHostReconnect();
}

function showGuestTimeUp() {
    const wordLine = $('pict-timeup-word');
    if (wordLine) wordLine.textContent = 'Time’s up. Wait for the host to continue.';
    const keepBtn = $('pict-timeup-keep');
    const nextBtn = $('pict-timeup-next');
    if (keepBtn) keepBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    showModal('pict-timeup-modal');
}

function applyGuestPict(msg) {
    pictWaiting = !!msg.waiting;
    updateReadyScreen();
    pictShown = typeof msg.shown === 'number' ? msg.shown : pictShown;
    pictGuestTotal = typeof msg.total === 'number' ? msg.total : pictGuestTotal;
    pictTimerOn = !pictWaiting && !!msg.timerOn;
    if (pictTimerOn) {
        pictDeadline = Date.now() + (typeof msg.remainingMs === 'number' ? msg.remainingMs : 0);
        if (!pictTimerId) pictTimerId = setInterval(tickPictTimer, 200);
        tickPictTimer();
    } else {
        stopPictTimer();
    }
    updatePictBar();
    if (msg.timeUp) showGuestTimeUp();
    else hideModal('pict-timeup-modal');
}

function onGuestRoomEvent(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'stroke') {
        applyRemoteStroke(msg);
        dirty = true;
        return;
    }
    if (msg.type === 'clear') {
        applyingRemote = true;
        clearCanvas();
        applyingRemote = false;
        return;
    }
    if (msg.type === 'canvas') {
        applyHostCanvas(msg.w, msg.h);
        return;
    }
    if (msg.type === 'snapshot') {
        applySnapshot(msg);
        return;
    }
    if (msg.type === 'pict') {
        hostAway = false;
        applyGuestPict(msg);
        return;
    }
    if (msg.type === 'host-away') {
        hostAway = true;
        updatePictBar();
        return;
    }
    if (msg.type === 'host-back') {
        hostAway = false;
        updatePictBar();
        return;
    }
    if (msg.type === 'scores') {
        applyGuestScores(msg);
        return;
    }
    if (msg.type === 'ended') {
        closeRoomSession(false);
        const title = $('draw-leave-title');
        const text = $('draw-leave-text');
        if (title) title.textContent = 'The host ended this game';
        if (text) text.textContent = 'Ask for a new code if they start again.';
        showModal('draw-leave-modal');
    }
}

function showPickerError(text) {
    const err = $('draw-picker-error');
    if (!err) return;
    err.hidden = !text;
    err.textContent = text || '';
}

function joinAsGuest(code) {
    showPickerError('');
    if (typeof openRoomSocket !== 'function' || !roomsConfigured()) {
        showPickerError('Join rooms are not available yet.');
        return;
    }
    guestMode = true;
    playKind = 'pictionary';
    pictCurrent = '';
    pictWordHidden = true;
    pictShown = 0;
    pictGuestTotal = 0;
    pictWords = [];
    pictTeamsOn = false;
    pictTeamNames = [];
    pictScores = [];
    pictWaiting = true;
    hostAway = false;
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    hideModal('pict-results-modal');
    hideModal('pict-invite-modal');
    if ($('picker-screen')) $('picker-screen').hidden = true;
    if ($('pict-setup-screen')) $('pict-setup-screen').hidden = true;
    if ($('pict-bar')) $('pict-bar').hidden = false;
    $('draw-screen').classList.add('is-open');
    $('draw-screen').classList.add('is-guest');
    document.body.classList.add('draw-playing');
    dirty = false;
    drawing = false;
    activePointer = null;
    setTool('pen');
    try {
        roomCode = normalizeRoomCode(code);
        roomSession = openRoomSocket({
            code: roomCode,
            role: 'guest',
            onEvent: onGuestRoomEvent,
            onClose: function () {
                if (!roomSession || !guestMode) return;
                roomSession = null;
                const title = $('draw-leave-title');
                const text = $('draw-leave-text');
                if (title) title.textContent = 'Disconnected';
                if (text) text.textContent = 'The room closed, or the host left.';
                showModal('draw-leave-modal');
            },
            onError: function () {
                leaveDraw();
            }
        });
    } catch (e) {
        guestMode = false;
        if ($('draw-screen')) {
            $('draw-screen').classList.remove('is-open');
            $('draw-screen').classList.remove('is-guest');
        }
        document.body.classList.remove('draw-playing');
        if ($('picker-screen')) $('picker-screen').hidden = false;
        showPickerError(e.message || 'Could not join that room.');
        return;
    }
    updatePictBar();
    updateReadyScreen();
    requestAnimationFrame(function () {
        resizeCanvas();
        applyingRemote = true;
        clearCanvas();
        applyingRemote = false;
    });
}

async function loadPictPacks() {
    const err = $('pict-setup-error');
    try {
        const catalog = await loadCatalog();
        pictPacks = getPictionaryPacks(catalog);
        if (!pictSelectedId && pictPacks[0]) pictSelectedId = pictPacks[0].id;
        renderPictPacks();
        updatePictStartEnabled();
    } catch (e) {
        if (err) {
            err.hidden = false;
            err.textContent = e.message || 'Could not load word packs.';
        }
    }
}

function isFullscreen() {
    return document.fullscreenElement === $('draw-screen') ||
        document.webkitFullscreenElement === $('draw-screen');
}

function updateFsButton() {
    const btn = $('draw-fs');
    const icon = $('draw-fs-icon');
    const on = isFullscreen();
    if (btn) {
        btn.title = on ? 'Exit fullscreen' : 'Fullscreen';
        btn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Fullscreen');
        btn.classList.toggle('is-active', on);
    }
    if (icon) icon.innerHTML = on ? FS_EXIT : FS_ENTER;
}

function toggleFullscreen() {
    const screen = $('draw-screen');
    if (!screen) return;
    if (isFullscreen()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
        return;
    }
    const req = screen.requestFullscreen || screen.webkitRequestFullscreen;
    if (req) {
        const result = req.call(screen);
        if (result && result.catch) result.catch(function () {});
    }
}

function buildWidthOptions() {
    const wrap = $('draw-width-options');
    if (!wrap) return;
    wrap.innerHTML = '';
    WIDTHS.forEach(function (w) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'draw-width-choice';
        btn.dataset.width = String(w);
        btn.setAttribute('aria-label', 'Thickness ' + w);
        const dot = document.createElement('span');
        dot.className = 'draw-width-choice-dot';
        dot.style.width = (w + 4) + 'px';
        dot.style.height = (w + 4) + 'px';
        btn.appendChild(dot);
        btn.addEventListener('click', function () {
            setWidth(w);
            closePops();
        });
        wrap.appendChild(btn);
    });
}

function buildColorOptions() {
    const wrap = $('draw-color-options');
    if (!wrap) return;
    wrap.innerHTML = '';
    COLORS.forEach(function (c) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'draw-swatch';
        btn.dataset.color = c;
        btn.style.background = c;
        btn.setAttribute('aria-label', 'Color ' + c);
        if (c === '#ffffff') btn.classList.add('is-light');
        btn.addEventListener('click', function () {
            setColor(c);
            closePops();
        });
        wrap.appendChild(btn);
    });
}

function bindCanvas() {
    canvas = $('draw-canvas');
    stage = canvas && canvas.parentElement;
    if (!canvas || !stage) return;
    ctx = canvas.getContext('2d');
    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);
    canvas.addEventListener('lostpointercapture', endStroke);
    canvas.addEventListener('contextmenu', function (e) {
        e.preventDefault();
    });
    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = new ResizeObserver(function () {
        if (isDrawOpen()) resizeCanvas();
    });
    resizeObserver.observe(stage);
}

window.addEventListener('DOMContentLoaded', function () {
    buildWidthOptions();
    buildColorOptions();
    setWidth(lineWidth);
    setColor(color);
    bindCanvas();

    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) {
        joinAsGuest(roomParam);
    } else {
        resumeHostRoom();
    }

    window.addEventListener('pagehide', function () {
        if (!guestMode && roomCode && hostToken) saveHostRoom();
    });

    if ($('start-free-draw')) {
        $('start-free-draw').addEventListener('click', openDraw);
    }
    if ($('start-pictionary')) {
        $('start-pictionary').addEventListener('click', showPictSetup);
    }
    if ($('pict-back-drawing')) {
        $('pict-back-drawing').addEventListener('click', function (e) {
            e.preventDefault();
            showPicker();
        });
    }
    if ($('pict-timer-on')) {
        $('pict-timer-on').addEventListener('change', function () {
            const fields = $('pict-timer-fields');
            if (fields) fields.hidden = !$('pict-timer-on').checked;
        });
    }
    if ($('pict-teams-on')) {
        $('pict-teams-on').addEventListener('change', function () {
            const fields = $('pict-teams-fields');
            if (fields) fields.hidden = !$('pict-teams-on').checked;
            if ($('pict-teams-on').checked) updatePictTeamInputs();
        });
    }
    if ($('pict-num-teams')) {
        $('pict-num-teams').addEventListener('change', updatePictTeamInputs);
    }
    updatePictTeamInputs();
    if ($('pict-start-btn')) {
        $('pict-start-btn').addEventListener('click', function () {
            startPictionary();
        });
    }
    if ($('pict-hide')) {
        $('pict-hide').addEventListener('click', togglePictWordHidden);
    }
    if ($('pict-next')) {
        $('pict-next').addEventListener('click', nextPictWord);
    }
    if ($('pict-ready-start')) {
        $('pict-ready-start').addEventListener('click', beginPictRound);
    }
    if ($('pict-ready-invite')) {
        $('pict-ready-invite').addEventListener('click', openInvite);
    }
    if ($('pict-invite')) {
        $('pict-invite').addEventListener('click', openInvite);
    }
    if ($('pict-bar-qr')) {
        $('pict-bar-qr').addEventListener('click', openInvite);
    }
    if ($('pict-invite-copy')) {
        $('pict-invite-copy').addEventListener('click', copyJoinLink);
    }
    if ($('pict-invite-share')) {
        $('pict-invite-share').addEventListener('click', shareJoinLink);
    }
    if ($('pict-invite-close')) {
        $('pict-invite-close').addEventListener('click', function () {
            hideModal('pict-invite-modal');
        });
    }
    if ($('pict-timeup-keep')) {
        $('pict-timeup-keep').addEventListener('click', function () {
            hideModal('pict-timeup-modal');
        });
    }
    if ($('pict-timeup-next')) {
        $('pict-timeup-next').addEventListener('click', nextPictWord);
    }
    loadPictPacks();
    $('draw-back').addEventListener('click', requestLeave);
    $('draw-pen').addEventListener('click', function () {
        closePops();
        setTool('pen');
    });
    $('draw-eraser').addEventListener('click', function (e) {
        e.stopPropagation();
        setTool('eraser');
        togglePop('draw-width-pop', 'draw-eraser');
    });
    $('draw-width').addEventListener('click', function (e) {
        e.stopPropagation();
        togglePop('draw-width-pop', 'draw-width');
    });
    $('draw-color').addEventListener('click', function (e) {
        e.stopPropagation();
        togglePop('draw-color-pop', 'draw-color');
    });
    $('draw-clear').addEventListener('click', function () {
        closePops();
        showModal('draw-clear-modal');
    });
    $('draw-fs').addEventListener('click', function () {
        closePops();
        toggleFullscreen();
    });
    $('draw-clear-cancel').addEventListener('click', function () {
        hideModal('draw-clear-modal');
    });
    $('draw-clear-confirm').addEventListener('click', function () {
        hideModal('draw-clear-modal');
        clearCanvas();
    });
    $('draw-leave-cancel').addEventListener('click', function () {
        hideModal('draw-leave-modal');
    });
    $('draw-leave-confirm').addEventListener('click', function () {
        confirmPictLeave();
    });
    if ($('pict-results-done')) {
        $('pict-results-done').addEventListener('click', function () {
            hideModal('pict-results-modal');
            leaveDraw();
        });
    }

    document.addEventListener('pointerdown', function (e) {
        if (e.target.closest('.draw-pop')) return;
        if (e.target.closest('#draw-width, #draw-color, #draw-eraser')) return;
        closePops();
    });
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (popIsOpen('draw-width-pop') || popIsOpen('draw-color-pop')) {
            closePops();
            return;
        }
        if ($('pict-invite-modal') && !$('pict-invite-modal').classList.contains('hidden')) {
            hideModal('pict-invite-modal');
            return;
        }
        if (!$('draw-clear-modal').classList.contains('hidden')) {
            hideModal('draw-clear-modal');
            return;
        }
        if (!$('draw-leave-modal').classList.contains('hidden')) {
            hideModal('draw-leave-modal');
            return;
        }
        if ($('pict-results-modal') && !$('pict-results-modal').classList.contains('hidden')) {
            hideModal('pict-results-modal');
            leaveDraw();
            return;
        }
        if ($('pict-timeup-modal') && !$('pict-timeup-modal').classList.contains('hidden')) {
            hideModal('pict-timeup-modal');
            return;
        }
        if (isDrawOpen() && !isFullscreen()) requestLeave();
    });
    document.addEventListener('fullscreenchange', function () {
        updateFsButton();
        if (isDrawOpen()) requestAnimationFrame(function () {
            resizeCanvas();
            replaceOpenPops();
        });
    });
    document.addEventListener('webkitfullscreenchange', function () {
        updateFsButton();
        if (isDrawOpen()) requestAnimationFrame(function () {
            resizeCanvas();
            replaceOpenPops();
        });
    });
    window.addEventListener('resize', function () {
        if (isDrawOpen()) replaceOpenPops();
    });

    if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
        const fsBtn = $('draw-fs');
        if (fsBtn) fsBtn.hidden = true;
    }
});
