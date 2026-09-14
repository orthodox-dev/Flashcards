(() => {
    const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const SOLFEGE = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti", "Do"];
    const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];

    const state = {
        tab: "tuner",
        listening: false,
        a4: 440,
        range: "auto",
        keyRoot: 0,
        difficulty: "easy",
        audio: null,
        pitch: null,
        smoothMidi: null,
        game: null,
        practice: null,
        raf: 0,
        open: false,
    };

    const RANGE = {
        auto: [70, 1100],
        low: [75, 350],
        mid: [130, 600],
        high: [220, 1000],
    };

    function $(id) {
        return document.getElementById(id);
    }

    function detectPitchYIN(buffer, sampleRate, minFreq, maxFreq, threshold) {
        if (threshold == null) threshold = 0.12;
        const n = buffer.length;
        const tauMax = Math.min(Math.floor(n / 2) - 2, Math.floor(sampleRate / minFreq));
        const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
        if (tauMax <= tauMin + 2) return null;

        const yin = new Float32Array(tauMax + 1);
        const half = Math.min(n - tauMax, 1024);
        for (let tau = 1; tau <= tauMax; tau++) {
            let sum = 0;
            for (let i = 0; i < half; i++) {
                const d = buffer[i] - buffer[i + tau];
                sum += d * d;
            }
            yin[tau] = sum;
        }
        yin[0] = 1;
        let running = 0;
        for (let tau = 1; tau <= tauMax; tau++) {
            running += yin[tau];
            yin[tau] = running === 0 ? 1 : (yin[tau] * tau) / running;
        }

        let tauEst = -1;
        for (let tau = tauMin; tau <= tauMax; tau++) {
            if (yin[tau] < threshold) {
                while (tau + 1 <= tauMax && yin[tau + 1] < yin[tau]) tau++;
                tauEst = tau;
                break;
            }
        }
        if (tauEst < 0) {
            let best = 1, bestT = -1;
            for (let tau = tauMin; tau <= tauMax; tau++) {
                if (yin[tau] < best) { best = yin[tau]; bestT = tau; }
            }
            if (best < 0.3) tauEst = bestT;
        }
        if (tauEst < 0) return null;

        let better = tauEst;
        if (tauEst > 0 && tauEst < tauMax) {
            const s0 = yin[tauEst - 1], s1 = yin[tauEst], s2 = yin[tauEst + 1];
            const denom = 2 * s1 - s2 - s0;
            if (denom !== 0) better = tauEst + (s0 - s2) / (2 * denom);
        }
        const freq = sampleRate / better;
        const clarity = Math.max(0, Math.min(1, 1 - yin[tauEst]));
        if (!isFinite(freq) || freq < minFreq || freq > maxFreq) return null;
        return { freq: freq, clarity: clarity };
    }

    function rmsOf(buf) {
        let s = 0;
        for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
        return Math.sqrt(s / buf.length);
    }

    function freqToNote(freq, a4) {
        const midi = 69 + 12 * Math.log2(freq / a4);
        const nearest = Math.round(midi);
        const cents = Math.round((midi - nearest) * 100);
        const pc = ((nearest % 12) + 12) % 12;
        const octave = Math.floor(nearest / 12) - 1;
        return { midi: midi, nearest: nearest, cents: cents, name: NOTE_NAMES[pc], octave: octave, pc: pc };
    }

    function isIOS() {
        const ua = navigator.userAgent || "";
        return /iPad|iPhone|iPod/.test(ua) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    }

    function isAndroid() {
        return /Android/i.test(navigator.userAgent || "");
    }

    function isEmbeddedBrowser() {
        return /FBAN|FBAV|Instagram|Line\/|Twitter|Snapchat|MicroMessenger|WhatsApp|TikTok/i.test(navigator.userAgent || "");
    }

    const MIC_CONSTRAINTS = [
        {
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: 1
            }
        },
        {
            audio: {
                echoCancellation: { ideal: false },
                noiseSuppression: { ideal: false },
                autoGainControl: { ideal: false }
            }
        },
        { audio: true }
    ];

    function classifyMicError(err) {
        if (!window.isSecureContext) return "insecure";
        if (isEmbeddedBrowser()) return "embedded";
        const name = (err && err.name) || "";
        if (name === "SecurityError" || name === "NotSupportedError") return "unsupported";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") return "denied";
        if (name === "NotFoundError" || name === "DevicesNotFoundError") return "missing";
        if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "busy";
        if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") return "busy";
        return "unknown";
    }

    function micCopy(kind) {
        if (kind === "insecure") {
            return {
                title: "Needs a secure page",
                body: "Browsers only allow the microphone on https:// or localhost. Open the live site in the browser — not a downloaded file, and not plain http://.",
                action: "Try again"
            };
        }
        if (kind === "embedded") {
            return {
                title: "Open in the real browser",
                body: isIOS()
                    ? "This in-app browser cannot use the microphone. Tap Share or ··· and choose Open in Safari."
                    : "This in-app browser cannot use the microphone. Tap the menu and choose Open in Chrome or your default browser.",
                action: "Try again"
            };
        }
        if (kind === "unsupported") {
            return {
                title: "This browser cannot listen",
                body: isIOS()
                    ? "On iPhone or iPad use Safari. Other apps on the phone often have no microphone access."
                    : "Use Chrome, Edge, Firefox, or Safari on a recent version. Then tap Try again.",
                action: "Try again"
            };
        }
        if (kind === "denied") {
            if (isIOS()) {
                return {
                    title: "Microphone is blocked",
                    body: "In Safari, tap aA (or the lock) in the address bar → Website Settings → Microphone → Allow. Also check the phone Settings → Safari → Microphone is not Off. Then tap Try again.",
                    action: "Try again"
                };
            }
            if (isAndroid()) {
                return {
                    title: "Microphone is blocked",
                    body: "Tap the lock icon by the site address and set Microphone to Allow. You can also open the phone Settings → Apps → this browser → Permissions → Microphone. Then tap Try again.",
                    action: "Try again"
                };
            }
            return {
                title: "Microphone is blocked",
                body: "Click the lock icon in the address bar and set Microphone to Allow. On Windows, also open Settings → Privacy & security → Microphone and allow this browser. Then tap Try again.",
                action: "Try again"
            };
        }
        if (kind === "missing") {
            return {
                title: "No microphone found",
                body: "Plug in a mic or headset, then tap Try again. On a computer, check the sound settings and that the right input is selected.",
                action: "Try again"
            };
        }
        if (kind === "busy") {
            return {
                title: "Microphone is busy",
                body: "Another app may be using the mic, or the device refused this setting. Close video calls, then tap Try again.",
                action: "Try again"
            };
        }
        return {
            title: "Could not start the microphone",
            body: "Allow access when the browser asks. Use https:// or localhost. On iPhone use Safari and keep the screen awake.",
            action: "Try again"
        };
    }

    function setMicStatus(text, live, blocked) {
        const el = $("micStatus");
        if (!el) return;
        el.textContent = text;
        el.classList.toggle("live", !!live);
        el.classList.toggle("blocked", !!blocked);
    }

    function hideMicOverlay() {
        const ov = $("micOverlay");
        if (ov) ov.classList.add("hidden");
    }

    function showMicOverlay(kind) {
        const ov = $("micOverlay");
        if (!ov) return;
        const copy = kind === "ask"
            ? {
                title: "Use the microphone",
                body: "Pitch Training listens on this device only. Nothing is recorded or uploaded. The browser will ask for permission next.",
                action: "Allow microphone"
            }
            : micCopy(kind);
        $("micOverlayTitle").textContent = copy.title;
        $("micOverlayBody").textContent = copy.body;
        $("micAllowBtn").textContent = copy.action;
        $("micAllowBtn").disabled = false;
        ov.classList.remove("hidden");
        setMicStatus(kind === "ask" ? "mic off" : "blocked", false, kind !== "ask");
    }

    async function getMicStream() {
        if (!window.isSecureContext) {
            const err = new Error("insecure");
            err.name = "SecurityError";
            throw err;
        }
        const md = navigator.mediaDevices;
        if (!md || typeof md.getUserMedia !== "function") {
            const err = new Error("unsupported");
            err.name = "NotSupportedError";
            throw err;
        }
        let lastErr = null;
        for (let i = 0; i < MIC_CONSTRAINTS.length; i++) {
            try {
                return await md.getUserMedia(MIC_CONSTRAINTS[i]);
            } catch (e) {
                lastErr = e;
                const name = e && e.name;
                if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
                    throw e;
                }
            }
        }
        throw lastErr || new Error("unsupported");
    }

    function attachStreamWatch(stream) {
        const tracks = stream.getAudioTracks();
        tracks.forEach(function (track) {
            track.addEventListener("ended", function () {
                if (!state.listening) return;
                stopMic();
                showMicOverlay("busy");
            });
        });
    }

    async function startMic() {
        if (state.listening) return;
        if (navigator.audioSession) {
            try { navigator.audioSession.type = "play-and-record"; } catch (e) { /* ignore */ }
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
            const err = new Error("unsupported");
            err.name = "NotSupportedError";
            throw err;
        }
        const ctx = new AC();
        if (ctx.state === "suspended") ctx.resume();
        try {
            const silent = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
            const src = ctx.createBufferSource();
            src.buffer = silent;
            src.connect(ctx.destination);
            src.start(0);
        } catch (e) { /* ignore */ }

        let stream;
        try {
            stream = await getMicStream();
        } catch (err) {
            try { ctx.close(); } catch (e) { /* ignore */ }
            throw err;
        }
        if (ctx.state === "suspended") await ctx.resume();

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0;
        source.connect(analyser);
        state.audio = { ctx: ctx, stream: stream, source: source, analyser: analyser, buf: new Float32Array(analyser.fftSize) };
        state.listening = true;
        attachStreamWatch(stream);
        hideMicOverlay();
        $("micBtn").textContent = "Stop microphone";
        $("micBtn").classList.add("listening");
        setMicStatus("listening", true, false);
    }

    async function requestMic() {
        if (state.listening) return;
        if (isEmbeddedBrowser()) {
            showMicOverlay("embedded");
            return;
        }
        if (!window.isSecureContext) {
            showMicOverlay("insecure");
            return;
        }
        const btn = $("micAllowBtn");
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Waiting for permission…";
        }
        try {
            await startMic();
        } catch (err) {
            console.error(err);
            showMicOverlay(classifyMicError(err));
        } finally {
            if (btn && !state.listening) btn.disabled = false;
        }
    }

    function stopTone() {
        if (!toneOsc) return;
        try { toneOsc.stop(); } catch (e) { /* already stopped */ }
        try { toneOsc.disconnect(); } catch (e) { /* ignore */ }
        toneOsc = null;
    }

    function stopMic() {
        if (state.audio) {
            state.audio.stream.getTracks().forEach(function (t) { t.stop(); });
            state.audio.ctx.close();
            state.audio = null;
        }
        state.listening = false;
        state.pitch = null;
        state.smoothMidi = null;
        stopTone();
        const micBtn = $("micBtn");
        if (micBtn) {
            micBtn.textContent = "Start microphone";
            micBtn.classList.remove("listening");
        }
        setMicStatus("mic off", false, false);
    }

    function pollPitch() {
        if (!state.audio) return;
        const analyser = state.audio.analyser;
        const buf = state.audio.buf;
        const ctx = state.audio.ctx;
        analyser.getFloatTimeDomainData(buf);
        const rms = rmsOf(buf);
        if (rms < 0.012) {
            state.pitch = { silent: true, rms: rms };
            return;
        }
        const band = RANGE[state.range];
        const raw = detectPitchYIN(buf, ctx.sampleRate, band[0], band[1]);
        if (!raw || raw.clarity < 0.55) {
            state.pitch = { silent: false, weak: true, rms: rms, clarity: raw ? raw.clarity : 0 };
            return;
        }
        const note = freqToNote(raw.freq, state.a4);
        if (state.smoothMidi == null) state.smoothMidi = note.midi;
        else {
            let m = note.midi;
            const d = m - state.smoothMidi;
            if (d > 6) m -= 12;
            if (d < -6) m += 12;
            state.smoothMidi = state.smoothMidi * 0.72 + m * 0.28;
        }
        const sm = freqToNote(state.a4 * Math.pow(2, (state.smoothMidi - 69) / 12), state.a4);
        state.pitch = {
            silent: false, weak: false, rms: rms,
            freq: raw.freq, clarity: raw.clarity,
            midi: state.smoothMidi,
            cents: sm.cents, name: sm.name, octave: sm.octave, pc: sm.pc, nearest: sm.nearest
        };
    }

    const meterCanvas = $("meterCanvas");
    const tunerCanvas = $("tunerCanvas");
    const gameCanvas = $("gameCanvas");
    const practiceCanvas = $("practiceCanvas");

    function fit(c) {
        const r = c.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.floor(r.width * dpr));
        const h = Math.max(1, Math.floor(r.height * dpr));
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        return { w: w, h: h, dpr: dpr, ctx: c.getContext("2d") };
    }

    function drawMeter() {
        const sized = fit(meterCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const midY = h * 0.55;
        const left = w * 0.08, right = w * 0.92, mid = (left + right) / 2;
        ctx.strokeStyle = "#2a3144";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(left, midY); ctx.lineTo(right, midY); ctx.stroke();
        ctx.fillStyle = "#9aa3b8";
        ctx.font = Math.floor(h * 0.16) + "px system-ui";
        ctx.textAlign = "center";
        for (let c = -50; c <= 50; c += 10) {
            const x = mid + (c / 50) * (right - mid);
            ctx.strokeStyle = c === 0 ? "#3ee8b0" : "#2a3144";
            ctx.beginPath();
            ctx.moveTo(x, midY - (c === 0 ? 16 : 8));
            ctx.lineTo(x, midY + (c === 0 ? 16 : 8));
            ctx.stroke();
        }
        const gz = (12 / 50) * (right - mid);
        ctx.fillStyle = "rgba(62,232,176,0.12)";
        ctx.fillRect(mid - gz, midY - 22, gz * 2, 44);
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            const cents = Math.max(-50, Math.min(50, p.cents));
            const x = mid + (cents / 50) * (right - mid);
            ctx.fillStyle = Math.abs(p.cents) <= 12 ? "#3ee8b0" : (p.cents < 0 ? "#6ec8ff" : "#ff8a5c");
            ctx.beginPath();
            ctx.arc(x, midY, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#f4f6fb";
            ctx.fillText((p.cents > 0 ? "+" : "") + p.cents + "¢", x, midY - 24);
        }
    }

    const pitchTrail = [];
    function drawStaff() {
        const sized = fit(tunerCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const p = state.pitch;
        const centerMidi = (p && !p.silent && p.midi) ? p.midi : 60;
        const low = centerMidi - 8, high = centerMidi + 8;
        function yOf(m) {
            return h * (1 - (m - low) / (high - low));
        }
        ctx.font = Math.floor(h * 0.07) + "px system-ui";
        for (let m = Math.ceil(low); m <= Math.floor(high); m++) {
            const y = yOf(m);
            const pc = ((m % 12) + 12) % 12;
            const isC = pc === 0;
            ctx.strokeStyle = isC ? "#3a4270" : "#1c2230";
            ctx.lineWidth = isC ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            ctx.fillStyle = "#9aa3b8";
            ctx.textAlign = "left";
            ctx.fillText(NOTE_NAMES[pc] + (Math.floor(m / 12) - 1), 8, y - 4);
        }
        pitchTrail.push({ midi: (p && !p.silent && !p.weak) ? p.midi : null, t: performance.now() });
        while (pitchTrail.length > 240) pitchTrail.shift();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#8b7cff";
        ctx.beginPath();
        let started = false;
        pitchTrail.forEach(function (pt, i) {
            if (pt.midi == null) { started = false; return; }
            const x = w * (0.18 + 0.82 * (i / 240));
            const y = yOf(pt.midi);
            if (!started) { ctx.moveTo(x, y); started = true; }
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        if (p && !p.silent && !p.weak) {
            const y = yOf(p.midi);
            ctx.fillStyle = Math.abs(p.cents) <= 12 ? "#3ee8b0" : "#f5c15c";
            ctx.beginPath(); ctx.arc(w * 0.92, y, 9, 0, Math.PI * 2); ctx.fill();
        }
    }

    function updateTunerHud() {
        const p = state.pitch;
        const nameEl = $("noteName");
        const verd = $("verdict");
        if (!state.listening) {
            nameEl.innerHTML = "—";
            verd.className = "verdict quiet";
            verd.textContent = "Tap Start, then sing a steady note";
            $("hzRead").textContent = "— Hz";
            $("centRead").textContent = "— ¢";
            $("confRead").textContent = "clarity —";
            return;
        }
        if (!p || p.silent) {
            verd.className = "verdict quiet";
            verd.textContent = "Listening… sing louder or closer";
            return;
        }
        if (p.weak) {
            verd.className = "verdict quiet";
            verd.textContent = "Unstable pitch — hold a clear vowel";
            return;
        }
        nameEl.innerHTML = p.name + '<span class="oct">' + p.octave + "</span>";
        $("hzRead").textContent = p.freq.toFixed(1) + " Hz";
        $("centRead").textContent = (p.cents > 0 ? "+" : "") + p.cents + " ¢";
        $("confRead").textContent = "clarity " + Math.round(p.clarity * 100) + "%";
        if (Math.abs(p.cents) <= 12) {
            verd.className = "verdict in";
            verd.textContent = "IN TUNE";
        } else if (p.cents < 0) {
            verd.className = "verdict flat";
            verd.textContent = Math.abs(p.cents) < 30 ? "A LITTLE FLAT" : "FLAT  ↓  sing higher";
        } else {
            verd.className = "verdict sharp";
            verd.textContent = p.cents < 30 ? "A LITTLE SHARP" : "SHARP  ↑  sing lower";
        }
    }

    function diffParams(d) {
        if (d === "easy") return { speed: 0.13, hole: 0.11, interval: 2800 };
        if (d === "hard") return { speed: 0.22, hole: 0.055, interval: 2000 };
        return { speed: 0.17, hole: 0.08, interval: 2400 };
    }

    function midiToUnit(midi, root) {
        let x = midi - root;
        x = ((x % 12) + 12) % 12;
        return x / 12;
    }

    function resetGame() {
        const dp = diffParams(state.difficulty);
        state.game = {
            running: true,
            score: 0,
            streak: 0,
            lives: 3,
            walls: [],
            lastSpawn: 0,
            ballU: 0.35,
            dp: dp,
            startedAt: performance.now(),
            seq: 0,
            over: false,
        };
        $("gameOverlay").classList.add("hidden");
        $("score").textContent = "0";
        $("streak").textContent = "0";
        $("lives").textContent = "3";
        spawnWall(state.game, true);
    }

    function spawnWall(g, first) {
        const degree = g.seq % 8;
        g.seq++;
        g.walls.push({
            x: first ? 1.15 : 1.25,
            degree: degree,
            semitone: MAJOR[degree],
            passed: false,
            hit: false,
        });
        updateSolfege(degree);
    }

    function updateSolfege(degree) {
        const rootName = NOTE_NAMES[state.keyRoot];
        const pc = (state.keyRoot + MAJOR[degree]) % 12;
        $("solfege").textContent = SOLFEGE[degree];
        $("solfegeSub").textContent = "sing " + NOTE_NAMES[pc] + " · any octave  ·  Do = " + rootName;
    }

    function stepGame(dt) {
        const g = state.game;
        if (!g || !g.running) return;
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            const target = midiToUnit(p.midi, state.keyRoot);
            g.ballU += (target - g.ballU) * Math.min(1, dt * 8);
        } else {
            g.ballU += (0.35 - g.ballU) * dt * 0.15;
        }
        g.walls.forEach(function (w) { w.x -= g.dp.speed * dt; });
        const ballX = 0.22;
        g.walls.forEach(function (w) {
            if (!w.passed && w.x <= ballX) {
                w.passed = true;
                const holeU = MAJOR[w.degree] / 12;
                const err = Math.abs(g.ballU - holeU);
                if (err <= g.dp.hole) {
                    w.hit = true;
                    g.score += 100 + g.streak * 20;
                    g.streak++;
                } else {
                    w.hit = false;
                    g.streak = 0;
                    g.lives--;
                    if (g.lives <= 0) {
                        g.running = false;
                        g.over = true;
                        showGameOver();
                    }
                }
                $("score").textContent = g.score;
                $("streak").textContent = g.streak;
                $("lives").textContent = Math.max(0, g.lives);
            }
        });
        g.walls = g.walls.filter(function (w) { return w.x > -0.2; });
        const last = g.walls[g.walls.length - 1];
        if (!last || last.x < 0.72) spawnWall(g, false);
    }

    function showGameOver() {
        const ov = $("gameOverlay");
        ov.classList.remove("hidden");
        ov.querySelector("h2").textContent = "Run over";
        ov.querySelector("p").textContent = "Score " + state.game.score + " · best streak was a good teacher. Try again, or drop difficulty if the holes feel tiny.";
        $("startGameBtn").textContent = "Play again";
    }

    function drawGame() {
        const sized = fit(gameCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const g = state.game;
        ctx.fillStyle = "#0c0e16";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i <= 12; i++) {
            const y = h * (1 - i / 12);
            ctx.strokeStyle = i % 12 === 0 ? "#2a3144" : (MAJOR.indexOf(i) !== -1 ? "#1a2030" : "#10131c");
            ctx.lineWidth = MAJOR.indexOf(i) !== -1 ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.fillStyle = "#5b647a";
        ctx.font = Math.max(10, Math.floor(h * 0.028)) + "px system-ui";
        ctx.textAlign = "left";
        MAJOR.forEach(function (st, i) {
            const y = h * (1 - st / 12);
            ctx.fillText(SOLFEGE[i], 8, y - 4);
        });
        if (!g) return;
        g.walls.forEach(function (wall) {
            const x = wall.x * w;
            const holeU = MAJOR[wall.degree] / 12;
            const holeY = h * (1 - holeU);
            const holeH = g.dp.hole * 2 * h;
            ctx.fillStyle = "rgba(139,124,255,0.18)";
            ctx.fillRect(x, 0, 26, holeY - holeH / 2);
            ctx.fillRect(x, holeY + holeH / 2, 26, h);
            ctx.fillStyle = wall.passed ? (wall.hit ? "#3ee8b0" : "#ff6b8a") : "#f5c15c";
            ctx.fillRect(x, holeY - holeH / 2, 26, 4);
            ctx.fillRect(x, holeY + holeH / 2 - 4, 26, 4);
            ctx.fillStyle = wall.passed ? (wall.hit ? "#3ee8b0" : "#ff6b8a") : "#fff6d2";
            ctx.beginPath();
            ctx.arc(x + 13, holeY, 5, 0, Math.PI * 2);
            ctx.fill();
        });
        const bx = 0.22 * w;
        const by = h * (1 - g.ballU);
        const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 28);
        glow.addColorStop(0, "rgba(62,232,176,0.9)");
        glow.addColorStop(1, "rgba(62,232,176,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(bx, by, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f4f6fb";
        ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            ctx.fillStyle = Math.abs(p.cents) <= 12 ? "#3ee8b0" : "#f5c15c";
            ctx.font = "700 " + Math.floor(h * 0.035) + "px system-ui";
            ctx.textAlign = "center";
            ctx.fillText(p.name + p.octave + "  " + (p.cents > 0 ? "+" : "") + p.cents + "¢", bx, by - 22);
        }
    }

    const PRACTICE_SEQ = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0];

    function resetPractice() {
        state.practice = {
            running: true,
            t: 0,
            speed: 0.18,
            notes: PRACTICE_SEQ.map(function (st, i) { return { st: st, x: 0.55 + i * 0.28 }; }),
            ballU: 0.0,
            hits: 0,
            total: 0,
        };
        $("practiceOverlay").classList.add("hidden");
    }

    function stepPractice(dt) {
        const pr = state.practice;
        if (!pr || !pr.running) return;
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            pr.ballU += (midiToUnit(p.midi, state.keyRoot) - pr.ballU) * Math.min(1, dt * 8);
        }
        pr.notes.forEach(function (n) { n.x -= pr.speed * dt; });
        const gate = pr.notes.find(function (n) { return n.x < 0.24 && n.x > 0.18 && !n.scored; });
        if (gate) {
            gate.scored = true;
            pr.total++;
            if (Math.abs(pr.ballU - gate.st / 12) < 0.07) pr.hits++;
        }
        if (pr.notes.every(function (n) { return n.x < -0.1; })) {
            pr.running = false;
            const ov = $("practiceOverlay");
            ov.classList.remove("hidden");
            ov.querySelector("h2").textContent = "Scale complete";
            ov.querySelector("p").textContent = "You held " + pr.hits + " of " + pr.total + " targets. Run it again and try to keep the orb inside the ribbon.";
            $("startPracticeBtn").textContent = "Run again";
        }
    }

    function drawPractice() {
        const sized = fit(practiceCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#0c0e16";
        ctx.fillRect(0, 0, w, h);
        const pr = state.practice;
        if (!pr) return;
        ctx.lineWidth = Math.max(18, h * 0.06);
        ctx.strokeStyle = "rgba(139,124,255,0.35)";
        ctx.lineJoin = "round";
        ctx.beginPath();
        pr.notes.forEach(function (n, i) {
            const x = n.x * w, y = h * (1 - n.st / 12);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        pr.notes.forEach(function (n) {
            const x = n.x * w, y = h * (1 - n.st / 12);
            ctx.fillStyle = n.scored ? "#3ee8b0" : "#f5c15c";
            ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
        });
        const bx = 0.22 * w, by = h * (1 - pr.ballU);
        ctx.fillStyle = "#f4f6fb";
        ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#9aa3b8";
        ctx.font = "13px system-ui";
        ctx.textAlign = "left";
        ctx.fillText(pr.total ? (pr.hits + "/" + pr.total + " on target") : "Sing the rising then falling major scale", 12, 22);
    }

    let toneOsc = null;
    function toggleTone() {
        if (toneOsc) {
            stopTone();
            return;
        }
        const ctx = state.audio ? state.audio.ctx : new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === "suspended") ctx.resume();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        g.gain.value = 0.06;
        const p = state.pitch;
        const midi = (p && !p.silent && p.nearest) ? p.nearest : (60 + state.keyRoot);
        o.frequency.value = state.a4 * Math.pow(2, (midi - 69) / 12);
        o.type = "sine";
        o.connect(g).connect(ctx.destination);
        o.start();
        toneOsc = o;
        setTimeout(function () {
            if (toneOsc === o) stopTone();
        }, 1500);
    }

    function showPicker() {
        stopMic();
        state.open = false;
        state.game = null;
        state.practice = null;
        $("gameOverlay").classList.remove("hidden");
        $("gameOverlay").querySelector("h2").textContent = "Note Walls";
        $("gameOverlay").querySelector("p").textContent = "Sing the note on the glowing hole. Your pitch lifts or drops the orb. Pass through each wall — miss three and the run ends.";
        $("startGameBtn").textContent = "Start challenge";
        $("practiceOverlay").classList.remove("hidden");
        $("practiceOverlay").querySelector("h2").textContent = "Scale Run";
        $("practiceOverlay").querySelector("p").textContent = "A path of target notes scrolls toward you. Keep the orb inside the ribbon by singing each pitch in time — like a vocal version of a note highway.";
        $("startPracticeBtn").textContent = "Start scale run";
        $("settingsOverlay").classList.add("hidden");
        hideMicOverlay();
        $("pitch-screen").classList.remove("is-open");
        $("pitch-screen").setAttribute("aria-hidden", "true");
        $("picker-screen").hidden = false;
        document.body.classList.remove("pitch-playing");
        document.title = "Learn to Sing · Step by Step";
    }

    function showPitch() {
        $("picker-screen").hidden = true;
        $("pitch-screen").classList.add("is-open");
        $("pitch-screen").setAttribute("aria-hidden", "false");
        document.body.classList.add("pitch-playing");
        document.title = "Pitch Training · Step by Step";
        state.open = true;
    }

    let last = performance.now();
    function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (state.open) {
            pollPitch();
            if (state.tab === "tuner") {
                updateTunerHud();
                drawMeter();
                drawStaff();
            } else if (state.tab === "challenge") {
                if (state.game && state.game.running) stepGame(dt);
                drawGame();
            } else {
                if (state.practice && state.practice.running) stepPractice(dt);
                drawPractice();
            }
        }
        state.raf = requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    document.querySelectorAll(".pitch-tabs button").forEach(function (btn) {
        btn.addEventListener("click", function () {
            document.querySelectorAll(".pitch-tabs button").forEach(function (b) { b.classList.remove("active"); });
            btn.classList.add("active");
            state.tab = btn.dataset.tab;
            document.querySelectorAll(".pitch-page .panel").forEach(function (p) { p.classList.remove("active"); });
            $(btn.dataset.tab + "Panel").classList.add("active");
        });
    });

    $("micBtn").addEventListener("click", async function () {
        if (state.listening) stopMic();
        else await requestMic();
    });
    $("micAllowBtn").addEventListener("click", function () {
        requestMic();
    });
    $("micLaterBtn").addEventListener("click", function () {
        hideMicOverlay();
        if (!state.listening) setMicStatus("mic off", false, false);
    });

    $("toneBtn").addEventListener("click", toggleTone);
    $("settingsBtn").addEventListener("click", function () {
        $("settingsOverlay").classList.remove("hidden");
    });
    $("closeSettings").addEventListener("click", function () {
        $("settingsOverlay").classList.add("hidden");
    });

    document.querySelectorAll("[data-a4]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-a4]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.a4 = Number(ch.dataset.a4);
        });
    });
    document.querySelectorAll("[data-range]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-range]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.range = ch.dataset.range;
        });
    });
    document.querySelectorAll("[data-diff]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-diff]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.difficulty = ch.dataset.diff;
        });
    });

    const keyRow = $("keyRow");
    ["C", "D", "E", "F", "G", "A", "Bb"].forEach(function (name) {
        const pc = name === "Bb" ? 10 : NOTE_NAMES.indexOf(name);
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pitch-chip" + (pc === 0 ? " on" : "");
        b.textContent = name;
        b.addEventListener("click", function () {
            keyRow.querySelectorAll(".pitch-chip").forEach(function (c) { c.classList.remove("on"); });
            b.classList.add("on");
            state.keyRoot = pc;
        });
        keyRow.appendChild(b);
    });

    $("startGameBtn").addEventListener("click", async function () {
        if (!state.listening) await requestMic();
        if (!state.listening) return;
        resetGame();
    });
    $("startPracticeBtn").addEventListener("click", async function () {
        if (!state.listening) await requestMic();
        if (!state.listening) return;
        resetPractice();
    });

    $("start-pitch").addEventListener("click", function () {
        showPitch();
        showMicOverlay("ask");
        requestMic();
    });
    $("pitch-back").addEventListener("click", showPicker);

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState !== "visible" || !state.audio) return;
        if (state.audio.ctx.state === "suspended") state.audio.ctx.resume();
    });

    window.addEventListener("resize", function () {
        if (!state.open) return;
        [meterCanvas, tunerCanvas, gameCanvas, practiceCanvas].forEach(fit);
    });

    if (!window.isSecureContext) {
        setMicStatus("need https", false, true);
    }
})();
