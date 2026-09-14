const ROOM_WORKER_URL = "https://step-by-step-rooms.stepbystep.workers.dev";

function roomsConfigured() {
    return typeof ROOM_WORKER_URL === "string" && ROOM_WORKER_URL.indexOf("https://") === 0;
}

function roomBase() {
    return ROOM_WORKER_URL.replace(/\/$/, "");
}

function normalizeRoomCode(value) {
    return String(value || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 4);
}

function normalizeGameKind(value) {
    if (value === "flash" || value === "jeop" || value === "pict") return value;
    return "pict";
}

function guestPageForGame(game) {
    if (game === "flash") return "play.html";
    if (game === "jeop") return "jeopardy.html";
    return "drawing.html";
}

async function createRoom(opts) {
    opts = opts || {};
    if (!roomsConfigured()) {
        throw new Error("Join rooms are not configured on this site yet.");
    }
    const game = normalizeGameKind(opts.game);
    const res = await fetch(roomBase() + "/room", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ game: game })
    });
    let data = null;
    try {
        data = await res.json();
    } catch (e) {
        data = null;
    }
    if (!res.ok || !data || !data.code || !data.hostToken) {
        throw new Error("Could not create a join room.");
    }
    return {
        code: normalizeRoomCode(data.code),
        hostToken: data.hostToken,
        game: normalizeGameKind(data.game || game)
    };
}

async function lookupRoom(code) {
    if (!roomsConfigured()) {
        throw new Error("Join rooms are not configured on this site yet.");
    }
    const id = normalizeRoomCode(code);
    if (id.length !== 4) throw new Error("Enter the 4-letter room code.");
    const res = await fetch(roomBase() + "/room/" + encodeURIComponent(id), {
        method: "GET",
        cache: "no-cache"
    });
    let data = null;
    try {
        data = await res.json();
    } catch (e) {
        data = null;
    }
    if (!res.ok || !data || !data.code) {
        throw new Error("Unknown room. Check the code and try again.");
    }
    return {
        code: normalizeRoomCode(data.code),
        game: normalizeGameKind(data.game)
    };
}

function openRoomSocket(opts) {
    opts = opts || {};
    if (!roomsConfigured()) {
        throw new Error("Join rooms are not configured on this site yet.");
    }
    const code = normalizeRoomCode(opts.code);
    if (code.length !== 4) throw new Error("Enter the 4-letter room code.");
    const role = opts.role === "host" ? "host" : "guest";
    const wsUrl = roomBase().replace(/^http/i, "ws") + "/room/" + code + "/ws?role=" + role;
    const ws = new WebSocket(wsUrl);
    let opened = false;
    const queue = [];

    function sendRaw(payload) {
        try {
            ws.send(JSON.stringify(payload));
        } catch (e) { /* ignore */ }
    }

    ws.addEventListener("open", function () {
        opened = true;
        if (role === "host") {
            sendRaw({ type: "host-auth", token: opts.hostToken || "" });
        }
        while (queue.length) sendRaw(queue.shift());
        if (opts.onOpen) opts.onOpen();
    });
    ws.addEventListener("message", function (ev) {
        let msg;
        try {
            msg = JSON.parse(ev.data);
        } catch (e) {
            return;
        }
        if (!msg || typeof msg !== "object") return;
        if (opts.onEvent) opts.onEvent(msg);
    });
    ws.addEventListener("close", function (ev) {
        if (opts.onClose) opts.onClose(ev);
    });
    ws.addEventListener("error", function () {
        if (!opened && opts.onError) opts.onError();
    });

    return {
        code: code,
        role: role,
        send: function (payload) {
            if (ws.readyState !== 1) {
                queue.push(payload);
                return;
            }
            sendRaw(payload);
        },
        close: function () {
            try { ws.close(); } catch (e) { /* ignore */ }
        }
    };
}
