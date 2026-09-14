function joinPageUrl(code) {
    const id = (typeof normalizeRoomCode === "function")
        ? normalizeRoomCode(code)
        : String(code || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
    if (!id) return "";
    return new URL("join.html?room=" + encodeURIComponent(id), window.location.href).href;
}

function isLoopbackHost() {
    const host = (window.location.hostname || "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function makeQrSvg(text) {
    if (typeof qrcode !== "function" || !text) return "";
    try {
        if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs["UTF-8"]) {
            qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
        }
        const qr = qrcode(0, "M");
        qr.addData(text, "Byte");
        qr.make();
        return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) {
        return "";
    }
}

function fillJoinInviteModal(code, opts) {
    opts = opts || {};
    const url = joinPageUrl(code);
    const qrBox = document.getElementById("join-invite-qr");
    const codeEl = document.getElementById("join-invite-code");
    const urlEl = document.getElementById("join-invite-url");
    const note = document.getElementById("join-invite-note");
    const shareBtn = document.getElementById("join-invite-share");
    const blurb = document.getElementById("join-invite-blurb");
    if (blurb && opts.blurb) blurb.textContent = opts.blurb;
    if (codeEl) codeEl.textContent = code || "";
    if (urlEl) urlEl.textContent = url;
    if (qrBox) qrBox.innerHTML = makeQrSvg(url);
    if (note) {
        if (isLoopbackHost()) {
            note.hidden = false;
            note.textContent = "This link uses localhost, so a phone cannot open it. Scan the QR only if the phone can reach this computer, or type the 4-letter code on Join.";
        } else {
            note.hidden = true;
            note.textContent = "";
        }
    }
    if (shareBtn) shareBtn.hidden = !(navigator.share && url);
}

function openJoinInvite(code, opts) {
    if (!code) return;
    fillJoinInviteModal(code, opts);
    const modal = document.getElementById("join-invite-modal");
    if (modal) modal.classList.remove("hidden");
}

function closeJoinInvite() {
    const modal = document.getElementById("join-invite-modal");
    if (modal) modal.classList.add("hidden");
}

function fallbackCopyText(text, done) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    try {
        document.execCommand("copy");
        if (done) done();
    } catch (e) { /* ignore */ }
    document.body.removeChild(area);
}

function copyJoinLink(code, btn) {
    const url = joinPageUrl(code);
    if (!url) return;
    function copied() {
        if (!btn) return;
        const prev = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(function () {
            if (btn.textContent === "Copied") btn.textContent = prev || "Copy link";
        }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(copied).catch(function () {
            fallbackCopyText(url, copied);
        });
        return;
    }
    fallbackCopyText(url, copied);
}

function shareJoinLink(code, title) {
    const url = joinPageUrl(code);
    if (!url || !navigator.share) return;
    navigator.share({
        title: title || "Join this game",
        text: "Join with code " + code,
        url: url
    }).catch(function () { /* user cancelled */ });
}

function updateJoinReady(prefix, state) {
    state = state || {};
    const el = document.getElementById(prefix + "-ready");
    if (!el) return;
    if (!state.waiting) {
        el.hidden = true;
        return;
    }
    el.hidden = false;
    const title = document.getElementById(prefix + "-ready-title");
    const codeEl = document.getElementById(prefix + "-ready-code");
    const qrBox = document.getElementById(prefix + "-ready-qr");
    const guestsEl = document.getElementById(prefix + "-ready-guests");
    const startBtn = document.getElementById(prefix + "-ready-start");
    const inviteBtn = document.getElementById(prefix + "-ready-invite");
    const cancelBtn = document.getElementById(prefix + "-ready-cancel");
    if (state.guest) {
        if (title) title.textContent = state.hostAway
            ? "Host reconnecting…"
            : "Waiting for the host to start";
        if (codeEl) codeEl.textContent = "";
        if (qrBox) qrBox.innerHTML = "";
        if (guestsEl) {
            guestsEl.textContent = state.hostAway
                ? "The host will be back in a moment."
                : "The game will appear when the round begins.";
        }
        if (startBtn) startBtn.hidden = true;
        if (inviteBtn) inviteBtn.hidden = true;
        if (cancelBtn) cancelBtn.hidden = true;
        return;
    }
    if (title) title.textContent = "Waiting for players";
    if (codeEl) codeEl.textContent = state.code || "";
    if (qrBox) qrBox.innerHTML = makeQrSvg(joinPageUrl(state.code));
    if (guestsEl) {
        const n = state.guestCount || 0;
        guestsEl.textContent = n
            ? (n + (n === 1 ? " guest joined" : " guests joined"))
            : "No one has joined yet";
    }
    if (startBtn) startBtn.hidden = false;
    if (inviteBtn) inviteBtn.hidden = false;
    if (cancelBtn) cancelBtn.hidden = false;
}

function updateJoinHostBadge(prefix, state) {
    state = state || {};
    const el = document.getElementById(prefix + "-room");
    const qrBtn = document.getElementById(prefix + "-bar-qr");
    const inviteBtn = document.getElementById(prefix + "-invite");
    const hosting = !state.guest && !!state.code;
    if (el) {
        if (!hosting) {
            el.hidden = true;
            el.textContent = "";
        } else {
            el.hidden = false;
            el.textContent = state.code + (state.guestCount ? " · " + state.guestCount + " joined" : " · waiting");
        }
    }
    if (inviteBtn) inviteBtn.hidden = !hosting;
    if (qrBtn) {
        qrBtn.hidden = !hosting;
        if (hosting) {
            const svg = makeQrSvg(joinPageUrl(state.code));
            if (svg) qrBtn.innerHTML = svg;
        } else {
            qrBtn.innerHTML = "";
        }
    }
}

function bindJoinInviteModal(getCode, shareTitle) {
    const copyBtn = document.getElementById("join-invite-copy");
    const shareBtn = document.getElementById("join-invite-share");
    const closeBtn = document.getElementById("join-invite-close");
    if (copyBtn) {
        copyBtn.addEventListener("click", function () {
            copyJoinLink(getCode(), copyBtn);
        });
    }
    if (shareBtn) {
        shareBtn.addEventListener("click", function () {
            shareJoinLink(getCode(), shareTitle);
        });
    }
    if (closeBtn) {
        closeBtn.addEventListener("click", closeJoinInvite);
    }
}
