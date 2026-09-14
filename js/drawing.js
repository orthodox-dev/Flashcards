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

function resizeCanvas() {
    if (!canvas || !stage || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = Math.max(1, stage.clientWidth);
    const cssH = Math.max(1, stage.clientHeight);
    const nextW = Math.max(1, Math.round(cssW * dpr));
    const nextH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width === nextW && canvas.height === nextH) {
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

function onPointerDown(e) {
    if (!isDrawOpen()) return;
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
}

function onPointerMove(e) {
    if (!drawing || e.pointerId !== activePointer) return;
    e.preventDefault();
    const events = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
    for (let i = 0; i < events.length; i++) {
        const p = pointFromEvent(events[i]);
        strokeTo(p.x, p.y);
    }
}

function endStroke(e) {
    if (e && e.pointerId !== activePointer) return;
    drawing = false;
    activePointer = null;
}

function clearCanvas() {
    if (!ctx || !canvas) return;
    fillPaper(ctx, canvas.width, canvas.height);
    applyDrawStyle();
    dirty = false;
}

function openDraw() {
    playKind = 'free';
    stopPictTimer();
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    $('picker-screen').hidden = true;
    if ($('pict-setup-screen')) $('pict-setup-screen').hidden = true;
    if ($('pict-bar')) $('pict-bar').hidden = true;
    $('draw-screen').classList.add('is-open');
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
    stopPictTimer();
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
    }
    drawing = false;
    activePointer = null;
    dirty = false;
    playKind = 'free';
    if ($('pict-bar')) $('pict-bar').hidden = true;
    $('draw-screen').classList.remove('is-open');
    document.body.classList.remove('draw-playing');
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
    if (playKind === 'pictionary') {
        if (title) title.textContent = 'End this round?';
        if (text) text.textContent = 'You can start again from setup.';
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
    if (wordEl) {
        wordEl.textContent = pictWordHidden ? 'Word hidden' : pictCurrent;
        wordEl.classList.toggle('is-hidden', pictWordHidden);
    }
    if (progressEl) {
        progressEl.textContent = 'Word ' + pictShown + ' of ' + pictWords.length;
    }
    if (hideBtn) hideBtn.textContent = pictWordHidden ? 'Show word' : 'Hide word';
    if (timerEl) timerEl.hidden = !pictTimerOn;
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
    if (left <= 0) {
        stopPictTimer();
        const wordLine = $('pict-timeup-word');
        if (wordLine) wordLine.textContent = pictCurrent ? 'The word was “' + pictCurrent + '”.' : '';
        showModal('pict-timeup-modal');
    }
}

function startPictTimer() {
    stopPictTimer();
    pictDeadline = Date.now() + pictMinutes * 60 * 1000;
    tickPictTimer();
    pictTimerId = setInterval(tickPictTimer, 200);
}

function dealPictWord() {
    hideModal('pict-timeup-modal');
    if (!pictQueue.length) pictQueue = shuffle(pictWords);
    pictCurrent = pictQueue.shift();
    pictShown = pictWords.length - pictQueue.length;
    pictWordHidden = false;
    updatePictBar();
    clearCanvas();
    if (pictTimerOn) startPictTimer();
    else stopPictTimer();
}

function togglePictWordHidden() {
    pictWordHidden = !pictWordHidden;
    updatePictBar();
}

function nextPictWord() {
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
    pictQueue = shuffle(pictWords);
    pictShown = 0;
    pictCurrent = '';
    playKind = 'pictionary';
    closePops();
    hideModal('draw-clear-modal');
    hideModal('draw-leave-modal');
    hideModal('pict-timeup-modal');
    $('picker-screen').hidden = true;
    $('pict-setup-screen').hidden = true;
    $('pict-bar').hidden = false;
    $('draw-screen').classList.add('is-open');
    document.body.classList.add('draw-playing');
    dirty = false;
    drawing = false;
    activePointer = null;
    setTool('pen');
    requestAnimationFrame(function () {
        resizeCanvas();
        dealPictWord();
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

    $('start-free-draw').addEventListener('click', openDraw);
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
        leaveDraw();
    });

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
        if (!$('draw-clear-modal').classList.contains('hidden')) {
            hideModal('draw-clear-modal');
            return;
        }
        if (!$('draw-leave-modal').classList.contains('hidden')) {
            hideModal('draw-leave-modal');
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
