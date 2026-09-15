function packCardTextScale(pack) {
    const n = Number(pack && pack.cardTextScale);
    return n > 0 ? n : 1;
}

function fitCardText(el, box, scale) {
    if (!el || !box) return;
    el.style.fontSize = '';
    const cssPx = parseFloat(window.getComputedStyle(el).fontSize) || 18;
    const minPx = 12;
    const start = Math.max(minPx, cssPx * (scale > 0 ? scale : 1));
    el.style.fontSize = start + 'px';
    function overflows() {
        return el.scrollHeight > box.clientHeight + 1 || el.scrollWidth > box.clientWidth + 1;
    }
    let size = start;
    while (size > minPx && overflows()) {
        size -= 1;
        el.style.fontSize = size + 'px';
    }
}

function fitPlayCardTexts(pack) {
    const scale = packCardTextScale(pack);
    const qEl = document.getElementById('question-text');
    const aEl = document.getElementById('answer-text');
    if (qEl) fitCardText(qEl, qEl.closest('.card-body') || qEl.parentElement, scale);
    if (aEl) fitCardText(aEl, aEl.closest('.card-body') || aEl.parentElement, scale);
}
