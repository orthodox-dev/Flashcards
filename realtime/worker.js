import { DurableObject } from "cloudflare:workers";

const CODE_ALPHABET = "ABCDEGHJKLMNPQRTUVWXYZ";
const CODE_LEN = 4;
const ROOM_TTL_MS = 4 * 60 * 60 * 1000;
const HOST_GRACE_MS = 3 * 60 * 1000;
const MAX_STROKES = 10000;
const CORS = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS"
};

const GAMES = { pict: 1, flash: 1, jeop: 1 };

const GUEST_SAFE = {
    stroke: ["type", "phase", "x", "y", "color", "width", "tool"],
    clear: ["type"],
    pict: ["type", "shown", "total", "timerOn", "remainingMs", "timeUp", "waiting"],
    snapshot: ["type", "strokes", "w", "h"],
    ended: ["type"],
    guests: ["type", "n"],
    scores: ["type", "teams"],
    canvas: ["type", "w", "h"],
    "host-away": ["type"],
    "host-back": ["type"],
    "need-snapshot": ["type"]
};

function normalizeGame(value) {
    return GAMES[value] ? value : "pict";
}

function clipText(value, max) {
    return typeof value === "string" ? value.slice(0, max) : "";
}

function json(data, status) {
    return new Response(JSON.stringify(data), {
        status: status || 200,
        headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, CORS)
    });
}

function preflight(request) {
    if (request.method === "OPTIONS") {
        return new Response(null, { headers: CORS });
    }
    return null;
}

function randomCode() {
    const bytes = new Uint8Array(CODE_LEN);
    crypto.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < CODE_LEN; i++) {
        out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return out;
}

function randomToken() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
        out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
}

function isCode(value) {
    return typeof value === "string" && value.length === CODE_LEN &&
        [...value].every(function (ch) { return CODE_ALPHABET.indexOf(ch) !== -1; });
}

function forGuest(msg) {
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return null;
    const allow = GUEST_SAFE[msg.type];
    if (!allow) return null;
    const out = {};
    for (let i = 0; i < allow.length; i++) {
        const key = allow[i];
        if (Object.prototype.hasOwnProperty.call(msg, key)) out[key] = msg[key];
    }
    if (out.type === "snapshot") {
        const strokes = Array.isArray(out.strokes) ? out.strokes : [];
        out.strokes = strokes.map(forGuest).filter(Boolean);
    }
    return out;
}

function sanitizeCanvas(msg) {
    if (!msg) return null;
    const w = Number(msg.w);
    const h = Number(msg.h);
    if (!(w >= 1 && h >= 1 && w <= 8192 && h <= 8192)) return null;
    return { type: "canvas", w: Math.round(w), h: Math.round(h) };
}

function sanitizeScores(msg) {
    if (!msg || msg.type !== "scores" || !Array.isArray(msg.teams)) return null;
    const teams = msg.teams.slice(0, 4).map(function (t, i) {
        if (!t || typeof t !== "object") return null;
        const name = typeof t.name === "string" ? t.name.trim().slice(0, 24) : "";
        const n = typeof t.score === "number" ? t.score : parseInt(t.score, 10);
        const score = Number.isFinite(n) ? Math.max(-99999, Math.min(99999, n)) : 0;
        return {
            name: name || ("Team " + (i + 1)),
            score: score
        };
    }).filter(Boolean);
    if (!teams.length) return null;
    return { type: "scores", teams: teams };
}

function sanitizeFlash(msg) {
    if (!msg || msg.type !== "flash") return null;
    const out = {
        type: "flash",
        waiting: !!msg.waiting,
        results: !!msg.results,
        flipped: !!msg.flipped,
        shown: Math.max(0, Math.min(999, Number(msg.shown) || 0)),
        total: Math.max(0, Math.min(999, Number(msg.total) || 0)),
        mode: msg.mode === "rotation" ? "rotation" : "free-for-all",
        packTitle: clipText(msg.packTitle, 80),
        activeTeam: clipText(msg.activeTeam, 24)
    };
    if (out.waiting) return out;
    out.category = clipText(msg.category, 80);
    out.q = clipText(msg.q, 2000);
    if (out.flipped) out.a = clipText(msg.a, 2000);
    return out;
}

function sanitizeJeop(msg) {
    if (!msg || msg.type !== "jeop") return null;
    const out = {
        type: "jeop",
        waiting: !!msg.waiting,
        results: !!msg.results,
        packTitle: clipText(msg.packTitle, 80)
    };
    if (out.waiting) return out;
    const cats = Array.isArray(msg.categories) ? msg.categories.slice(0, 6) : [];
    out.categories = cats.map(function (name) { return clipText(name, 80); });
    const cells = Array.isArray(msg.cells) ? msg.cells.slice(0, 30) : [];
    out.cells = cells.map(function (cell) {
        if (!cell || typeof cell !== "object") return { used: true, value: 0 };
        const value = Number(cell.value);
        const allowed = value === 200 || value === 400 || value === 600 || value === 800 || value === 1000;
        return { used: !!cell.used, value: allowed ? value : 0 };
    });
    if (msg.overlay && typeof msg.overlay === "object") {
        if (!msg.overlay.open) {
            out.overlay = { open: false };
        } else {
            const overlay = {
                open: true,
                revealed: !!msg.overlay.revealed,
                category: clipText(msg.overlay.category, 80),
                value: Number(msg.overlay.value) || 0,
                q: clipText(msg.overlay.q, 2000)
            };
            if (overlay.revealed) overlay.a = clipText(msg.overlay.a, 2000);
            out.overlay = overlay;
        }
    }
    return out;
}

function sanitizeStroke(msg) {
    const ev = forGuest(msg);
    if (!ev || ev.type !== "stroke") return null;
    if (ev.phase !== "start" && ev.phase !== "move" && ev.phase !== "end") return null;
    if (typeof ev.x !== "number" || typeof ev.y !== "number") return null;
    ev.x = Math.max(0, Math.min(1, ev.x));
    ev.y = Math.max(0, Math.min(1, ev.y));
    if (ev.tool !== "eraser") ev.tool = "pen";
    if (typeof ev.width !== "number" || ev.width < 1 || ev.width > 48) ev.width = 6;
    if (typeof ev.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(ev.color)) ev.color = "#111827";
    return ev;
}

export default {
    async fetch(request, env) {
        const pre = preflight(request);
        if (pre) return pre;

        const url = new URL(request.url);
        if (request.method === "GET" && url.pathname === "/health") {
            return json({ ok: true });
        }

        if (request.method === "POST" && url.pathname === "/room") {
            let game = "pict";
            try {
                const body = await request.json();
                game = normalizeGame(body && body.game);
            } catch (e) {
                game = "pict";
            }
            for (let i = 0; i < 8; i++) {
                const code = randomCode();
                const token = randomToken();
                const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
                const res = await stub.fetch(new Request("https://room/init", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ code, hostToken: token, game: game })
                }));
                if (res.ok) return json({ code, hostToken: token, game: game });
            }
            return json({ error: "Could not create a room." }, 503);
        }

        const infoMatch = url.pathname.match(/^\/room\/([A-Z]{4})$/);
        if (request.method === "GET" && infoMatch) {
            const code = infoMatch[1];
            if (!isCode(code)) return json({ error: "Unknown room." }, 404);
            const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
            return stub.fetch(new Request("https://room/info", { method: "GET" }));
        }

        const wsMatch = url.pathname.match(/^\/room\/([A-Z]{4})\/ws$/);
        if (wsMatch) {
            const code = wsMatch[1];
            if (!isCode(code)) return json({ error: "Unknown room." }, 404);
            const upgrade = request.headers.get("Upgrade") || "";
            if (upgrade.toLowerCase() !== "websocket") {
                return new Response("Expected WebSocket", { status: 426, headers: CORS });
            }
            const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
            return stub.fetch(request);
        }

        return json({ error: "Not found." }, 404);
    }
};

export class Room extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this._ready = false;
        this.meta = null;
        this.strokes = [];
        this.pict = null;
        this.flash = null;
        this.jeop = null;
        this.scores = null;
        this.canvasSize = null;
        this.dirtyStrokes = false;
    }

    async ready() {
        if (this._ready) return;
        this.meta = (await this.ctx.storage.get("meta")) || null;
        this.strokes = (await this.ctx.storage.get("strokes")) || [];
        this.pict = (await this.ctx.storage.get("pict")) || null;
        this.flash = (await this.ctx.storage.get("flash")) || null;
        this.jeop = (await this.ctx.storage.get("jeop")) || null;
        this.scores = (await this.ctx.storage.get("scores")) || null;
        this.canvasSize = (await this.ctx.storage.get("canvas")) || null;
        this._ready = true;
    }

    hasHost() {
        for (const ws of this.ctx.getWebSockets()) {
            const meta = ws.deserializeAttachment() || {};
            if (meta.role === "host" && meta.authed && !meta.replaced) return true;
        }
        return false;
    }

    async scheduleAlarm() {
        const now = Date.now();
        let when = now + ROOM_TTL_MS;
        if (this.meta && this.meta.created) {
            const ttl = this.meta.created + ROOM_TTL_MS;
            if (ttl < when) when = ttl;
        }
        if (this.meta && this.meta.hostGoneAt && !this.hasHost()) {
            const grace = this.meta.hostGoneAt + HOST_GRACE_MS;
            if (grace < when) when = grace;
        }
        await this.ctx.storage.setAlarm(Math.max(now + 1000, when));
    }

    async alarm() {
        await this.ready();
        if (!this.meta) {
            await this.wipe();
            return;
        }
        const now = Date.now();
        if (this.hasHost()) {
            await this.scheduleAlarm();
            return;
        }
        if (this.meta.hostGoneAt && now >= this.meta.hostGoneAt + HOST_GRACE_MS) {
            await this.wipe();
            return;
        }
        if (this.meta.created && now >= this.meta.created + ROOM_TTL_MS) {
            await this.wipe();
            return;
        }
        await this.scheduleAlarm();
    }

    async wipe() {
        for (const ws of this.ctx.getWebSockets()) {
            try {
                ws.send(JSON.stringify({ type: "ended" }));
            } catch (e) { /* ignore */ }
            try { ws.close(1000, "ended"); } catch (e) { /* ignore */ }
        }
        this.meta = null;
        this.strokes = [];
        this.pict = null;
        this.flash = null;
        this.jeop = null;
        this.scores = null;
        this.canvasSize = null;
        await this.ctx.storage.deleteAll();
    }

    guestCount() {
        let n = 0;
        for (const ws of this.ctx.getWebSockets()) {
            const meta = ws.deserializeAttachment() || {};
            if (meta.role === "guest") n += 1;
        }
        return n;
    }

    send(ws, payload) {
        try {
            ws.send(JSON.stringify(payload));
        } catch (e) { /* ignore */ }
    }

    broadcast(payload, roles) {
        const body = JSON.stringify(payload);
        for (const ws of this.ctx.getWebSockets()) {
            const meta = ws.deserializeAttachment() || {};
            if (roles && roles.indexOf(meta.role) === -1) continue;
            try { ws.send(body); } catch (e) { /* ignore */ }
        }
    }

    sendGuests() {
        this.broadcast({ type: "guests", n: this.guestCount() }, ["host", "guest"]);
    }

    async persistStrokes() {
        if (!this.dirtyStrokes) return;
        this.dirtyStrokes = false;
        await this.ctx.storage.put("strokes", this.strokes);
    }

    async fetch(request) {
        await this.ready();
        const url = new URL(request.url);

        if (url.pathname === "/init" && request.method === "POST") {
            if (this.meta && this.meta.hostToken) {
                return new Response("exists", { status: 409 });
            }
            let body;
            try {
                body = await request.json();
            } catch (e) {
                return new Response("bad", { status: 400 });
            }
            if (!isCode(body.code) || typeof body.hostToken !== "string" || body.hostToken.length < 16) {
                return new Response("bad", { status: 400 });
            }
            this.meta = {
                code: body.code,
                hostToken: body.hostToken,
                game: normalizeGame(body.game),
                created: Date.now(),
                hostGoneAt: 0
            };
            this.strokes = [];
            this.pict = null;
            this.flash = null;
            this.jeop = null;
            this.scores = null;
            this.canvasSize = null;
            await this.ctx.storage.put("meta", this.meta);
            await this.ctx.storage.put("strokes", this.strokes);
            await this.ctx.storage.delete("pict");
            await this.ctx.storage.delete("flash");
            await this.ctx.storage.delete("jeop");
            await this.ctx.storage.delete("scores");
            await this.ctx.storage.delete("canvas");
            await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
            return new Response("ok");
        }

        if (url.pathname === "/info" && request.method === "GET") {
            if (!this.meta || !this.meta.hostToken) {
                return json({ error: "Unknown room." }, 404);
            }
            return json({
                code: this.meta.code,
                game: this.meta.game || "pict"
            });
        }

        if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") {
            return new Response("Expected WebSocket", { status: 426 });
        }
        if (!this.meta || !this.meta.hostToken) {
            return new Response("Unknown room", { status: 404 });
        }

        const role = (url.searchParams.get("role") || "").toLowerCase() === "host" ? "host" : "guest";
        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];
        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({ role: role, authed: role !== "host" });
        if (role === "guest") {
            this.sendGuests();
            if (this.pict) this.send(server, this.pict);
            if (this.flash) this.send(server, this.flash);
            if (this.jeop) this.send(server, this.jeop);
            if (this.scores) this.send(server, this.scores);
            if (this.canvasSize) this.send(server, this.canvasSize);
            if (this.strokes.length) {
                const snap = { type: "snapshot", strokes: this.strokes };
                if (this.canvasSize) {
                    snap.w = this.canvasSize.w;
                    snap.h = this.canvasSize.h;
                }
                this.send(server, snap);
            }
            else this.broadcast({ type: "need-snapshot" }, ["host"]);
        }
        return new Response(null, { status: 101, webSocket: client });
    }

    async webSocketMessage(ws, raw) {
        await this.ready();
        if (!this.meta) {
            this.send(ws, { type: "ended" });
            ws.close(1000, "ended");
            return;
        }

        let msg;
        try {
            msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
        } catch (e) {
            return;
        }
        if (!msg || typeof msg !== "object") return;

        const attach = ws.deserializeAttachment() || {};
        if (attach.role === "host" && !attach.authed) {
            if (msg.type === "host-auth" && typeof msg.token === "string" && msg.token === this.meta.hostToken) {
                for (const other of this.ctx.getWebSockets()) {
                    if (other === ws) continue;
                    const meta = other.deserializeAttachment() || {};
                    if (meta.role === "host") {
                        try {
                            other.serializeAttachment({ role: "host", authed: true, replaced: true });
                            other.close(1000, "replaced");
                        } catch (e) { /* ignore */ }
                    }
                }
                ws.serializeAttachment({ role: "host", authed: true });
                this.meta.hostGoneAt = 0;
                await this.ctx.storage.put("meta", this.meta);
                await this.scheduleAlarm();
                this.broadcast({ type: "host-back" }, ["guest"]);
                this.send(ws, { type: "guests", n: this.guestCount() });
                if (this.pict) this.send(ws, this.pict);
                if (this.flash) this.send(ws, this.flash);
                if (this.jeop) this.send(ws, this.jeop);
                if (this.scores) this.send(ws, this.scores);
                if (this.canvasSize) this.send(ws, this.canvasSize);
                if (this.strokes.length) {
                    const snap = { type: "snapshot", strokes: this.strokes };
                    if (this.canvasSize) {
                        snap.w = this.canvasSize.w;
                        snap.h = this.canvasSize.h;
                    }
                    this.send(ws, snap);
                }
                return;
            }
            ws.close(1008, "auth");
            return;
        }

        if (attach.role !== "host" || !attach.authed) return;
        if (msg.type === "host-auth") return;

        if (msg.type === "stroke") {
            const ev = sanitizeStroke(msg);
            if (!ev) return;
            this.strokes.push(ev);
            if (this.strokes.length > MAX_STROKES) this.strokes = this.strokes.slice(-8000);
            this.dirtyStrokes = true;
            this.broadcast(ev, ["guest"]);
            if (this.strokes.length % 20 === 0) await this.persistStrokes();
            return;
        }

        if (msg.type === "clear") {
            this.strokes = [];
            this.dirtyStrokes = true;
            await this.persistStrokes();
            this.broadcast({ type: "clear" }, ["guest"]);
            return;
        }

        if (msg.type === "pict") {
            const pict = forGuest(msg);
            if (!pict) return;
            this.pict = pict;
            await this.ctx.storage.put("pict", pict);
            this.broadcast(pict, ["guest"]);
            return;
        }

        if (msg.type === "flash") {
            const flash = sanitizeFlash(msg);
            if (!flash) return;
            this.flash = flash;
            await this.ctx.storage.put("flash", flash);
            this.broadcast(flash, ["guest"]);
            return;
        }

        if (msg.type === "jeop") {
            const jeop = sanitizeJeop(msg);
            if (!jeop) return;
            this.jeop = jeop;
            await this.ctx.storage.put("jeop", jeop);
            this.broadcast(jeop, ["guest"]);
            return;
        }

        if (msg.type === "scores") {
            const scores = sanitizeScores(msg);
            if (!scores) return;
            this.scores = scores;
            await this.ctx.storage.put("scores", scores);
            this.broadcast(scores, ["guest"]);
            return;
        }

        if (msg.type === "canvas") {
            const canvas = sanitizeCanvas(msg);
            if (!canvas) return;
            this.canvasSize = canvas;
            await this.ctx.storage.put("canvas", canvas);
            this.broadcast(canvas, ["guest"]);
            return;
        }

        if (msg.type === "snapshot") {
            const snap = forGuest(msg);
            if (!snap) return;
            const canvas = sanitizeCanvas(snap);
            if (canvas) {
                snap.w = canvas.w;
                snap.h = canvas.h;
                this.canvasSize = canvas;
                await this.ctx.storage.put("canvas", canvas);
            } else {
                delete snap.w;
                delete snap.h;
            }
            this.strokes = snap.strokes || [];
            this.dirtyStrokes = true;
            await this.persistStrokes();
            this.broadcast(snap, ["guest"]);
            return;
        }

        if (msg.type === "ended") {
            await this.wipe();
        }
    }

    async webSocketClose(ws) {
        await this.ready();
        const attach = ws.deserializeAttachment() || {};
        if (attach.role === "host" && attach.authed && !attach.replaced) {
            if (!this.hasHost() && this.meta) {
                this.meta.hostGoneAt = Date.now();
                await this.ctx.storage.put("meta", this.meta);
                await this.scheduleAlarm();
                this.broadcast({ type: "host-away" }, ["guest"]);
            }
            this.sendGuests();
            await this.persistStrokes();
            return;
        }
        this.sendGuests();
        await this.persistStrokes();
    }

    async webSocketError(ws) {
        await this.webSocketClose(ws);
    }
}
