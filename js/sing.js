(() => {
    const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const SOLFEGE = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti", "Do"];
    const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];

    const UI = {
        bg: "#0a1220",
        navy: "#0f1a2e",
        panel: "#223a5c",
        raised: "#2c4a70",
        line: "rgba(196, 165, 116, 0.42)",
        gold: "#c4a574",
        goldSoft: "#d4bc8e",
        ivory: "#f3eee4",
        muted: "#cbbfa8",
        flat: "#b8c4d4",
        sharp: "#d9896a",
        miss: "#c97b7b"
    };

    const state = {
        tab: "tuner",
        listening: false,
        a4: 440,
        range: "auto",
        keyRoot: 0,
        tonicMidi: 48,
        difficulty: "casual",
        hearGuide: true,
        audio: null,
        pitch: null,
        smoothMidi: null,
        targetMidi: null,
        freqHistory: [],
        lockedNearest: null,
        pendingNearest: null,
        pendingSince: 0,
        holdPitch: null,
        holdUntil: 0,
        staffCenter: 60,
        jumpFrames: 0,
        rmsOpen: false,
        toneUntil: 0,
        sustain: false,
        hitWindow: 20,
        toneGen: 0,
        lean: { flat: 0, sharp: 0, center: 0 },
        coach: null,
        lastCoach: null,
        lastSung: null,
        wallPattern: "up",
        scaleDir: "up",
        teacherMidi: null,
        game: null,
        practice: null,
        raf: 0,
        open: false,
    };

    const VOICE = {
        auto: { start: 48, end: 71, band: [70, 1100], label: "Auto · C3–B4" },
        bass: { start: 40, end: 64, band: [70, 350], label: "Bass · E2–E4" },
        baritone: { start: 45, end: 69, band: [80, 450], label: "Baritone · A2–A4" },
        tenor: { start: 48, end: 72, band: [110, 550], label: "Tenor · C3–C5" },
        alto: { start: 53, end: 77, band: [140, 750], label: "Alto · F3–F5" },
        mezzo: { start: 57, end: 81, band: [170, 900], label: "Mezzo · A3–A5" },
        soprano: { start: 60, end: 84, band: [220, 1100], label: "Soprano · C4–C6" }
    };

    const PIANO_SAMPLES = [
        { midi: 40, file: "E2.mp3" },
        { midi: 43, file: "G2.mp3" },
        { midi: 46, file: "Bb2.mp3" },
        { midi: 48, file: "C3.mp3" },
        { midi: 52, file: "E3.mp3" },
        { midi: 55, file: "G3.mp3" },
        { midi: 58, file: "Bb3.mp3" },
        { midi: 60, file: "C4.mp3" },
        { midi: 64, file: "E4.mp3" },
        { midi: 67, file: "G4.mp3" },
        { midi: 70, file: "Bb4.mp3" },
        { midi: 72, file: "C5.mp3" },
        { midi: 76, file: "E5.mp3" },
        { midi: 79, file: "G5.mp3" },
        { midi: 82, file: "Bb5.mp3" },
        { midi: 84, file: "C6.mp3" }
    ];

    const pianoBuffers = {};
    let pianoLoad = null;

    function $(id) {
        return document.getElementById(id);
    }

    function voiceSpec() {
        return VOICE[state.range] || VOICE.auto;
    }

    function analyserSize() {
        return (state.range === "bass" || state.range === "baritone") ? 4096 : 2048;
    }

    function applyAnalyserSize() {
        if (!state.audio) return;
        const size = analyserSize();
        if (state.audio.analyser.fftSize !== size) {
            state.audio.analyser.fftSize = size;
            state.audio.buf = new Float32Array(size);
        }
    }

    function detectPitchYIN(buffer, sampleRate, minFreq, maxFreq, threshold) {
        if (threshold == null) threshold = 0.15;
        const n = buffer.length;
        const tauMax = Math.min(Math.floor(n / 2) - 2, Math.floor(sampleRate / minFreq));
        const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
        if (tauMax <= tauMin + 2) return null;

        const yin = new Float32Array(tauMax + 1);
        const half = Math.min(n - tauMax, 2048);
        for (let tau = 1; tau <= tauMax; tau++) {
            let sum = 0;
            for (let i = 0; i < half && i + tau < n; i++) {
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

    function midiParts(midiInt) {
        const n = Math.round(midiInt);
        const pc = ((n % 12) + 12) % 12;
        return { name: NOTE_NAMES[pc], octave: Math.floor(n / 12) - 1, pc: pc, midi: n };
    }

    function medianOf(arr) {
        const s = arr.slice().sort(function (a, b) { return a - b; });
        return s[Math.floor((s.length - 1) / 2)];
    }

    function midiToFreq(midi) {
        return state.a4 * Math.pow(2, (midi - 69) / 12);
    }

    function centsFromFreqs(fSung, fTarget) {
        if (!fSung || !fTarget || fSung <= 0 || fTarget <= 0) return 0;
        return 1200 * Math.log2(fSung / fTarget);
    }

    function nearestTargetFreq(fSung, targetMidi) {
        const f0 = midiToFreq(targetMidi);
        const oct = Math.round(Math.log2(fSung / f0));
        return f0 * Math.pow(2, oct);
    }

    function centsToPitchClass(midi, targetMidi) {
        const pc = ((targetMidi % 12) + 12) % 12;
        const oct = Math.round((midi - pc) / 12);
        const nearest = pc + oct * 12;
        return { nearest: nearest, cents: (midi - nearest) * 100 };
    }

    function namedRangeForMidi(midi) {
        const names = ["bass", "baritone", "tenor", "alto", "mezzo", "soprano"];
        if (state.range !== "auto") {
            const v = VOICE[state.range];
            if (midi >= v.start && midi <= v.end) return VOICE[state.range];
        }
        let best = null, bestSpan = 999;
        for (let i = 0; i < names.length; i++) {
            const v = VOICE[names[i]];
            if (midi >= v.start && midi <= v.end) {
                const span = v.end - v.start;
                if (span < bestSpan) { bestSpan = span; best = v; }
            }
        }
        if (best) return best;
        let near = VOICE.baritone, dist = 999;
        for (let i = 0; i < names.length; i++) {
            const v = VOICE[names[i]];
            const d = midi < v.start ? v.start - midi : midi - v.end;
            if (d < dist) { dist = d; near = v; }
        }
        return near;
    }

    function emptyCoach() {
        return {
            voicedAt: 0,
            locked: false,
            centsLock: [],
            centsAttack: [],
            inWindowMs: 0,
            lastT: 0,
            published: false
        };
    }

    function coachMean(list) {
        if (!list || !list.length) return null;
        let s = 0;
        for (let i = 0; i < list.length; i++) s += list[i];
        return s / list.length;
    }

    function coachStd(list, mean) {
        if (!list || list.length < 2) return 0;
        let s = 0;
        for (let i = 0; i < list.length; i++) {
            const d = list[i] - mean;
            s += d * d;
        }
        return Math.sqrt(s / list.length);
    }

    function hitWindow() {
        return state.hitWindow || 20;
    }

    function publishLean(mean) {
        if (mean == null) return;
        const w = hitWindow();
        if (Math.abs(mean) <= w) state.lean.center++;
        else if (mean < 0) state.lean.flat++;
        else state.lean.sharp++;
    }

    function snapshotCoach(c) {
        if (!c || !c.locked || !c.centsLock.length) return null;
        const mean = coachMean(c.centsLock);
        const std = coachStd(c.centsLock, mean);
        const attack = coachMean(c.centsAttack);
        return {
            mean: mean,
            std: std,
            scoop: attack != null && mean != null ? attack - mean : null,
            inWindowMs: c.inWindowMs
        };
    }

    function finalizeCoach() {
        const c = state.coach;
        if (!c || c.published || !c.locked || !c.centsLock.length) {
            state.coach = emptyCoach();
            return;
        }
        const snap = snapshotCoach(c);
        if (snap) state.lastCoach = snap;
        publishLean(snap.mean);
        c.published = true;
        state.coach = emptyCoach();
    }

    function feedCoach(cents, now) {
        if (!state.coach) state.coach = emptyCoach();
        const c = state.coach;
        if (!c.voicedAt) c.voicedAt = now;
        const dt = c.lastT ? Math.min(80, now - c.lastT) : 16;
        c.lastT = now;
        if (now - c.voicedAt < 200) {
            c.centsAttack.push(cents);
            return;
        }
        c.locked = true;
        c.centsLock.push(cents);
        if (c.centsLock.length > 240) c.centsLock.shift();
        if (Math.abs(cents) <= hitWindow()) c.inWindowMs += dt;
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
        if (name === "InvalidStateError") return "busy";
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
                body: "Use Chrome, Edge, Firefox, or Safari on a recent version. Open the live site (https:// or localhost), then tap Try again.",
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

    function setAudioSession(type) {
        if (!navigator.audioSession) return;
        try { navigator.audioSession.type = type; } catch (e) { /* ignore */ }
    }

    let silentKick = null;
    function kickSilentMedia() {
        try {
            if (!silentKick) {
                silentKick = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=");
                silentKick.setAttribute("playsinline", "true");
                silentKick.playsInline = true;
                silentKick.volume = 0.01;
            }
            silentKick.currentTime = 0;
            const p = silentKick.play();
            if (p && p.catch) p.catch(function () { /* ignore */ });
        } catch (e) { /* ignore */ }
    }

    function restorePlaybackSession() {
        setAudioSession("playback");
        setAudioSession("auto");
    }

    function armCaptureSession() {
        setAudioSession("auto");
    }

    function holdCaptureSession() {
        setAudioSession("play-and-record");
        kickSilentMedia();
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

    function waitForLiveTrack(track, ms) {
        if (!track) {
            const err = new Error("missing");
            err.name = "NotFoundError";
            return Promise.reject(err);
        }
        if (track.readyState === "ended") {
            const err = new Error("busy");
            err.name = "NotReadableError";
            return Promise.reject(err);
        }
        if (track.readyState === "live" && !track.muted) return Promise.resolve(track);
        return new Promise(function (resolve, reject) {
            let done = false;
            const timer = setTimeout(function () {
                finish(function () {
                    if (track.readyState === "ended") {
                        const err = new Error("busy");
                        err.name = "NotReadableError";
                        reject(err);
                    } else {
                        resolve(track);
                    }
                });
            }, ms || 800);
            function finish(fn) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                track.removeEventListener("unmute", onUnmute);
                track.removeEventListener("ended", onEnded);
                fn();
            }
            function onUnmute() {
                finish(function () { resolve(track); });
            }
            function onEnded() {
                finish(function () {
                    const err = new Error("busy");
                    err.name = "NotReadableError";
                    reject(err);
                });
            }
            track.addEventListener("unmute", onUnmute);
            track.addEventListener("ended", onEnded);
        });
    }

    function attachStreamWatch(stream) {
        const tracks = stream.getAudioTracks();
        tracks.forEach(function (track) {
            track.addEventListener("ended", function () {
                if (!state.listening) return;
                stopMic();
                showMicOverlay("busy");
            });
            track.addEventListener("mute", function () {
                if (!state.listening || !state.audio) return;
                if (state.audio.ctx.state === "suspended") state.audio.ctx.resume();
            });
        });
    }

    let micPending = false;

    async function startMic() {
        if (state.listening) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
            const err = new Error("unsupported");
            err.name = "NotSupportedError";
            throw err;
        }
        armCaptureSession();
        const stream = await getMicStream();
        try {
            const tracks = stream.getAudioTracks();
            if (!tracks.length) {
                stream.getTracks().forEach(function (t) { t.stop(); });
                const err = new Error("missing");
                err.name = "NotFoundError";
                throw err;
            }
            tracks.forEach(function (t) { t.enabled = true; });
            await waitForLiveTrack(tracks[0], 800);
            holdCaptureSession();
            const ctx = new AC();
            if (ctx.state === "suspended") await ctx.resume();
            try {
                const silent = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
                const src = ctx.createBufferSource();
                src.buffer = silent;
                src.connect(ctx.destination);
                src.start(0);
            } catch (e) { /* ignore */ }
            if (ctx.state === "suspended") await ctx.resume();

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = analyserSize();
            analyser.smoothingTimeConstant = 0;
            source.connect(analyser);
            state.audio = { ctx: ctx, stream: stream, source: source, analyser: analyser, buf: new Float32Array(analyser.fftSize) };
            state.listening = true;
            attachStreamWatch(stream);
            hideMicOverlay();
            $("micBtn").textContent = "Stop microphone";
            $("micBtn").classList.add("listening");
            setMicStatus("listening", true, false);
            ensurePianoSamples();
        } catch (err) {
            try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
            throw err;
        }
    }

    async function queryMicPermission() {
        try {
            if (!navigator.permissions || typeof navigator.permissions.query !== "function") return null;
            const st = await navigator.permissions.query({ name: "microphone" });
            return st && st.state ? st.state : null;
        } catch (e) {
            return null;
        }
    }

    async function promptMicOnOpen() {
        if (state.listening) return;
        if (isEmbeddedBrowser()) {
            showMicOverlay("embedded");
            return;
        }
        if (!window.isSecureContext) {
            showMicOverlay("insecure");
            return;
        }
        showMicOverlay("ask");
        const perm = await queryMicPermission();
        if (perm === "denied" && !state.listening) showMicOverlay("denied");
    }

    async function requestMic() {
        if (state.listening || micPending) return;
        if (isEmbeddedBrowser()) {
            showMicOverlay("embedded");
            return;
        }
        if (!window.isSecureContext) {
            showMicOverlay("insecure");
            return;
        }
        micPending = true;
        const btn = $("micAllowBtn");
        const startBtn = $("micBtn");
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Waiting for permission…";
        }
        if (startBtn) startBtn.disabled = true;
        try {
            await startMic();
        } catch (err) {
            console.error(err);
            showMicOverlay(classifyMicError(err));
        } finally {
            micPending = false;
            if (btn && !state.listening) btn.disabled = false;
            if (startBtn) startBtn.disabled = false;
        }
    }

    function routeForPiano() {
        if (state.listening) holdCaptureSession();
        else {
            setAudioSession("playback");
            kickSilentMedia();
        }
    }

    let toneOsc = null;
    let toneSrc = null;
    let toneAudio = null;
    let toneCtx = null;
    let sustainOscs = [];
    let sustainMaster = null;

    function stopTone() {
        if (toneOsc) {
            try { toneOsc.stop(); } catch (e) { /* already stopped */ }
            try { toneOsc.disconnect(); } catch (e) { /* ignore */ }
            toneOsc = null;
        }
        if (toneSrc) {
            try { toneSrc.stop(); } catch (e) { /* already stopped */ }
            try { toneSrc.disconnect(); } catch (e) { /* ignore */ }
            toneSrc = null;
        }
        if (toneAudio) {
            try { toneAudio.pause(); } catch (e) { /* ignore */ }
            toneAudio = null;
        }
        sustainOscs.forEach(function (o) {
            try { o.stop(); } catch (e) { /* ignore */ }
        });
        sustainOscs = [];
        if (sustainMaster) {
            try { sustainMaster.disconnect(); } catch (e) { /* ignore */ }
            sustainMaster = null;
        }
        state.toneUntil = performance.now() + 120;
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
        state.freqHistory = [];
        state.lockedNearest = null;
        state.pendingNearest = null;
        state.holdPitch = null;
        state.holdUntil = 0;
        state.jumpFrames = 0;
        state.rmsOpen = false;
        finalizeCoach();
        state.coach = emptyCoach();
        stopTone();
        const micBtn = $("micBtn");
        if (micBtn) {
            micBtn.textContent = "Start microphone";
            micBtn.classList.remove("listening");
        }
        setMicStatus("mic off", false, false);
        restorePlaybackSession();
    }

    function dropUnstableFrame(kind, rms, clarity) {
        const now = performance.now();
        if (state.holdPitch && now < state.holdUntil) {
            state.pitch = state.holdPitch;
            return;
        }
        state.freqHistory = [];
        state.jumpFrames = 0;
        if (kind === "silent") {
            state.rmsOpen = false;
            state.pitch = { silent: true, rms: rms };
        } else {
            state.pitch = { silent: false, weak: true, rms: rms, clarity: clarity || 0 };
        }
        finalizeCoach();
    }

    function pollPitch() {
        if (!state.audio) return;
        if (performance.now() < (state.toneUntil || 0)) return;
        const analyser = state.audio.analyser;
        const buf = state.audio.buf;
        const ctx = state.audio.ctx;
        analyser.getFloatTimeDomainData(buf);
        const rms = rmsOf(buf);
        const rmsFloor = state.rmsOpen ? 0.007 : 0.012;
        if (rms < rmsFloor) {
            dropUnstableFrame("silent", rms);
            return;
        }
        state.rmsOpen = true;
        const band = voiceSpec().band;
        const raw = detectPitchYIN(buf, ctx.sampleRate, band[0], band[1], 0.15);
        if (!raw || raw.clarity < 0.70) {
            dropUnstableFrame("weak", rms, raw ? raw.clarity : 0);
            return;
        }
        state.freqHistory.push(raw.freq);
        while (state.freqHistory.length > 9) state.freqHistory.shift();
        const medFreq = medianOf(state.freqHistory);
        const note = freqToNote(medFreq, state.a4);
        if (state.smoothMidi == null) {
            state.smoothMidi = note.midi;
            state.jumpFrames = 0;
        } else {
            let m = note.midi;
            const d = m - state.smoothMidi;
            if (d > 6) m -= 12;
            if (d < -6) m += 12;
            const centsDelta = (m - state.smoothMidi) * 100;
            if (Math.abs(centsDelta) <= 40) {
                state.smoothMidi = state.smoothMidi * 0.90 + m * 0.10;
                state.jumpFrames = 0;
            } else if (Math.abs(centsDelta) > 70) {
                state.jumpFrames++;
                if (state.jumpFrames >= 4) {
                    state.smoothMidi = state.smoothMidi * 0.55 + m * 0.45;
                }
            } else {
                state.smoothMidi = state.smoothMidi * 0.82 + m * 0.18;
                state.jumpFrames = 0;
            }
        }
        const midi = state.smoothMidi;
        const rounded = Math.round(midi);
        const now = performance.now();
        if (state.lockedNearest == null) state.lockedNearest = rounded;
        const absC = Math.abs(midi - state.lockedNearest) * 100;
        if (rounded === state.lockedNearest) {
            state.pendingNearest = null;
        } else if (absC >= 68) {
            state.lockedNearest = rounded;
            state.pendingNearest = null;
        } else {
            if (state.pendingNearest !== rounded) {
                state.pendingNearest = rounded;
                state.pendingSince = now;
            } else if (now - state.pendingSince >= 200) {
                state.lockedNearest = rounded;
                state.pendingNearest = null;
            }
        }
        const nearest = state.lockedNearest;
        const parts = midiParts(nearest);
        const dispFreq = midiToFreq(midi);
        const cents = centsFromFreqs(dispFreq, midiToFreq(nearest));
        let targetCents = null;
        if (state.targetMidi != null) {
            targetCents = centsFromFreqs(dispFreq, nearestTargetFreq(dispFreq, state.targetMidi));
        }
        const pitch = {
            silent: false, weak: false, rms: rms,
            freq: dispFreq, clarity: raw.clarity,
            midi: midi,
            cents: cents,
            targetCents: targetCents,
            name: parts.name, octave: parts.octave, pc: parts.pc, nearest: nearest
        };
        state.pitch = pitch;
        state.holdPitch = pitch;
        state.holdUntil = now + 250;
        feedCoach(targetCents != null ? targetCents : cents, now);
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

    function displayCents(p) {
        if (!p || p.silent || p.weak) return null;
        if (state.targetMidi != null && p.targetCents != null) return p.targetCents;
        return p.cents;
    }

    function coachColor(absMean) {
        const w = hitWindow();
        if (absMean <= w) return "in";
        if (absMean <= 35) return "developing";
        return "miss";
    }

    function formatCents(c) {
        if (c == null || !isFinite(c)) return "—";
        const r = Math.round(c);
        if (r === 0) return "0¢";
        return (r > 0 ? "+" : "") + r + "¢";
    }

    function drawMeter() {
        const sized = fit(meterCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const midY = h * 0.55;
        const left = w * 0.08, right = w * 0.92, mid = (left + right) / 2;
        ctx.strokeStyle = UI.line;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(left, midY); ctx.lineTo(right, midY); ctx.stroke();
        ctx.fillStyle = UI.muted;
        ctx.font = Math.floor(h * 0.16) + "px system-ui";
        ctx.textAlign = "center";
        for (let c = -50; c <= 50; c += 10) {
            const x = mid + (c / 50) * (right - mid);
            ctx.strokeStyle = c === 0 ? UI.gold : UI.line;
            ctx.beginPath();
            ctx.moveTo(x, midY - (c === 0 ? 16 : 8));
            ctx.lineTo(x, midY + (c === 0 ? 16 : 8));
            ctx.stroke();
        }
        const wHit = hitWindow();
        const gz = (wHit / 50) * (right - mid);
        ctx.fillStyle = "rgba(143,212,168,0.16)";
        ctx.fillRect(mid - gz, midY - 22, gz * 2, 44);
        const p = state.pitch;
        const centsVal = displayCents(p);
        if (centsVal != null) {
            const cents = Math.max(-50, Math.min(50, centsVal));
            const x = mid + (cents / 50) * (right - mid);
            const abs = Math.abs(centsVal);
            ctx.fillStyle = abs <= wHit ? "#8fd4a8" : (abs <= 35 ? "#e0c068" : "#e07a6a");
            ctx.beginPath();
            ctx.arc(x, midY, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = UI.ivory;
            ctx.fillText(formatCents(centsVal), x, midY - 24);
        }
    }

    const pitchTrail = [];
    function drawStaff() {
        const sized = fit(tunerCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const p = state.pitch;
        const desired = state.targetMidi != null
            ? state.targetMidi
            : ((p && !p.silent && p.midi) ? p.midi : state.staffCenter);
        state.staffCenter = state.staffCenter * 0.92 + desired * 0.08;
        const centerMidi = state.staffCenter;
        const low = centerMidi - 8, high = centerMidi + 8;
        function yOf(m) {
            return h * (1 - (m - low) / (high - low));
        }
        ctx.font = Math.floor(h * 0.07) + "px system-ui";
        for (let m = Math.ceil(low); m <= Math.floor(high); m++) {
            const y = yOf(m);
            const pc = ((m % 12) + 12) % 12;
            const isC = pc === 0;
            ctx.strokeStyle = isC ? UI.raised : UI.navy;
            ctx.lineWidth = isC ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            ctx.fillStyle = UI.muted;
            ctx.textAlign = "left";
            ctx.fillText(NOTE_NAMES[pc] + (Math.floor(m / 12) - 1), 8, y - 4);
        }
        if (state.targetMidi != null) {
            const ty = yOf(state.targetMidi);
            ctx.strokeStyle = UI.gold;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 5]);
            ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(w, ty); ctx.stroke();
            ctx.setLineDash([]);
        }
        pitchTrail.push({ midi: (p && !p.silent && !p.weak) ? p.midi : null, t: performance.now() });
        while (pitchTrail.length > 240) pitchTrail.shift();
        ctx.lineWidth = 3;
        ctx.strokeStyle = UI.goldSoft;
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
            const centsVal = displayCents(p);
            const abs = Math.abs(centsVal);
            ctx.fillStyle = abs <= hitWindow() ? "#8fd4a8" : (abs <= 35 ? "#e0c068" : "#e07a6a");
            ctx.beginPath(); ctx.arc(w * 0.92, y, 9, 0, Math.PI * 2); ctx.fill();
        }
    }

    function showLastSung() {
        const s = state.lastSung;
        if (!s) return;
        $("noteName").innerHTML = s.name + '<span class="oct">' + s.octave + "</span>";
        $("hzRead").textContent = s.hz;
        $("centRead").textContent = s.cents;
        $("confRead").textContent = s.conf;
        $("verdict").className = s.verdClass;
        $("verdict").textContent = s.verdict;
        const rangeEl = $("sungRange");
        if (rangeEl && s.rangeTitle) rangeEl.textContent = s.rangeTitle;
    }

    function rememberSung(p, verd) {
        const rangeEl = $("sungRange");
        state.lastSung = {
            name: p.name,
            octave: p.octave,
            hz: $("hzRead").textContent,
            cents: $("centRead").textContent,
            conf: $("confRead").textContent,
            verdClass: verd.className,
            verdict: verd.textContent,
            rangeTitle: rangeEl ? rangeEl.textContent : ""
        };
    }

    function updateLeanLabel() {
        const el = $("coachLean");
        if (!el) return;
        const L = state.lean;
        const n = L.flat + L.sharp + L.center;
        if (!n) {
            el.textContent = "Lean: —";
            return;
        }
        const pf = Math.round(100 * L.flat / n);
        const ps = Math.round(100 * L.sharp / n);
        const pc = Math.round(100 * L.center / n);
        if (pc >= pf && pc >= ps) el.textContent = "Lean: " + pc + "% centered";
        else if (pf > ps) el.textContent = "Lean: " + pf + "% a little flat";
        else el.textContent = "Lean: " + ps + "% a little sharp";
    }

    function updateCoachLine() {
        const el = $("coachLine");
        if (!el) return;
        const live = snapshotCoach(state.coach);
        const snap = live || state.lastCoach;
        if (!snap) {
            el.textContent = "Mean — · Held — · Stable — · Scoop —";
            return;
        }
        const held = (snap.inWindowMs / 1000).toFixed(1) + "s";
        const stable = snap.std <= 25 ? "Stable" : "Wobbly mean";
        el.textContent = "Mean " + formatCents(snap.mean) + " · Held " + held + " in window · " + stable + " · Scoop " + formatCents(snap.scoop);
    }

    function updateTunerHud() {
        const p = state.pitch;
        const nameEl = $("noteName");
        const verd = $("verdict");
        const rangeEl = $("sungRange");
        highlightPiano();
        updateCoachLine();
        updateLeanLabel();
        if (!state.listening) {
            if (state.lastSung) showLastSung();
            else {
                nameEl.innerHTML = "—";
                verd.className = "verdict quiet";
                verd.textContent = state.targetMidi != null
                    ? "Start the microphone, then sing the highlighted note"
                    : "Tap Start, then sing a steady note";
                $("hzRead").textContent = "— Hz";
                $("centRead").textContent = "— ¢";
                $("confRead").textContent = "clarity —";
                if (rangeEl) rangeEl.textContent = "Pick a voice type, then sing";
            }
            return;
        }
        if (!p || p.silent || p.weak) {
            if (state.lastSung) {
                showLastSung();
                return;
            }
            verd.className = "verdict quiet";
            verd.textContent = (!p || p.silent)
                ? "Listening… sing louder or closer"
                : "Unstable pitch — hold a clear vowel";
            return;
        }
        nameEl.innerHTML = p.name + '<span class="oct">' + p.octave + "</span>";
        $("hzRead").textContent = p.freq.toFixed(1) + " Hz";
        const live = displayCents(p);
        $("centRead").textContent = formatCents(live);
        $("confRead").textContent = "clarity " + Math.round(p.clarity * 100) + "%";
        const band = namedRangeForMidi(p.nearest);
        if (rangeEl) {
            const title = band.label.split(" · ")[0];
            rangeEl.textContent = "This pitch is in " + title + " range";
        }
        const c = state.coach;
        const mean = (c && c.locked && c.centsLock.length) ? coachMean(c.centsLock) : live;
        const abs = Math.abs(mean);
        const w = hitWindow();
        const dir = mean < 0 ? "flat" : "sharp";
        const color = coachColor(abs);
        if (state.targetMidi != null && abs > 50) {
            const t = midiParts(state.targetMidi);
            const higher = live < 0;
            verd.className = "verdict miss";
            verd.textContent = "You're on " + p.name + p.octave + " · " + t.name + t.octave + (higher ? " is higher" : " is lower");
            rememberSung(p, verd);
            return;
        }
        verd.className = "verdict " + color;
        if (abs <= w) {
            verd.textContent = abs <= 5 ? "Centered" : (w <= 10 ? "Excellent" : "In tune");
        } else if (abs <= 25) {
            verd.textContent = "A little " + dir;
        } else if (abs <= 35) {
            verd.textContent = (dir === "flat" ? "Noticeable — sing higher" : "Noticeable — sing lower");
        } else {
            verd.textContent = (dir === "flat" ? "Off  ↓  sing higher" : "Off  ↑  sing lower");
        }
        rememberSung(p, verd);
    }

    const BALL_X = 0.22;
    const WALL_W = 0.08;
    const WALL_GAP = 0.40;
    const WALL_RECOVER = 0.14;

    function noteIntervalSec(d) {
        if (d === "expert" || d === "hard") return 0.75;
        if (d === "normal") return 1.25;
        return 2;
    }

    function diffParams(d) {
        const interval = noteIntervalSec(d);
        let hole = 0.08;
        if (d === "casual" || d === "easy") hole = 0.11;
        if (d === "expert" || d === "hard") hole = 0.055;
        return {
            hole: hole,
            interval: interval,
            gap: WALL_GAP,
            speed: WALL_GAP / interval,
            backSpeed: (WALL_GAP / interval) * 1.7
        };
    }

    function isValidTonic(midi) {
        const v = voiceSpec();
        return midi >= v.start && midi + 12 <= v.end;
    }

    function nearestValidTonic(preferred) {
        const v = voiceSpec();
        const want = preferred == null ? 60 : preferred;
        const pc = ((want % 12) + 12) % 12;
        const same = [];
        const any = [];
        for (let m = v.start; m + 12 <= v.end; m++) {
            any.push(m);
            if ((((m % 12) + 12) % 12) === pc) same.push(m);
        }
        const pool = same.length ? same : any;
        if (!pool.length) return v.start;
        let best = pool[0], bestD = Math.abs(pool[0] - want);
        pool.forEach(function (m) {
            const d = Math.abs(m - want);
            if (d < bestD) { best = m; bestD = d; }
        });
        return best;
    }

    function tonicParts() {
        return midiParts(state.tonicMidi);
    }

    function updateTonicLabels() {
        const t = tonicParts();
        const line = "Starting Do · " + t.name + t.octave;
        const g = $("gameTonicLabel");
        const s = $("scaleTonicLabel");
        if (g) g.textContent = line;
        if (s) s.textContent = line;
    }

    function setTonic(midi, play) {
        if (!isValidTonic(midi)) return false;
        state.tonicMidi = midi;
        state.keyRoot = ((midi % 12) + 12) % 12;
        updateTonicLabels();
        highlightPiano();
        if (play) playTone(midi);
        return true;
    }

    function snapTonicToVoice() {
        state.tonicMidi = nearestValidTonic(state.tonicMidi);
        state.keyRoot = ((state.tonicMidi % 12) + 12) % 12;
        updateTonicLabels();
    }

    function midiToUnit(midi, root) {
        let x = midi - root;
        x = ((x % 12) + 12) % 12;
        return x / 12;
    }

    function octaveTonic() {
        return state.tonicMidi;
    }

    function octaveScaleMidis(pattern) {
        const tonic = octaveTonic();
        const up = MAJOR.map(function (st) { return tonic + st; });
        if (pattern === "down") return up.slice().reverse();
        if (pattern === "updown") return up.concat(up.slice(0, -1).reverse());
        if (pattern === "random") {
            const inner = up.slice(1, -1);
            for (let i = inner.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = inner[i]; inner[i] = inner[j]; inner[j] = tmp;
            }
            return [up[0]].concat(inner, [up[up.length - 1]]);
        }
        return up;
    }

    function midiToGameU(midi) {
        const g = state.tab === "practice" ? state.practice : (state.game || state.practice);
        const lo = g && g.lo != null ? g.lo : voiceSpec().start;
        const hi = g && g.hi != null ? g.hi : voiceSpec().end;
        const span = Math.max(1, hi - lo);
        const t = Math.max(0, Math.min(1, (midi - lo) / span));
        return 0.08 + t * 0.84;
    }

    function resetGame() {
        const dp = diffParams(state.difficulty);
        applyAnalyserSize();
        const playlist = octaveScaleMidis(state.wallPattern || "up");
        const lo = Math.min.apply(null, playlist);
        const hi = Math.max.apply(null, playlist);
        const originX = BALL_X + dp.gap;
        const walls = playlist.map(function (midi, i) {
            return {
                x: originX + i * dp.gap,
                midi: midi,
                degree: ((midi - state.keyRoot) % 12 + 12) % 12,
                passed: false,
                hit: false,
                bounces: 0,
                shake: 0,
                celebrate: 0,
                spin: 0,
                particles: [],
                guided: i === 0
            };
        });
        state.game = {
            running: true,
            score: 0,
            streak: 0,
            bestStreak: 0,
            passedCount: 0,
            lives: 3,
            walls: walls,
            ballU: 0.08,
            dp: dp,
            originX: originX,
            motion: "forward",
            startedAt: performance.now(),
            over: false,
            pattern: state.wallPattern || "up",
            playlist: playlist,
            lo: lo,
            hi: hi,
            done: false,
            lingerAt: 0
        };
        hideResults();
        $("gameOverlay").classList.add("hidden");
        $("score").textContent = "0";
        $("streak").textContent = "0";
        $("lives").textContent = "3";
        state.game.ballU = midiToGameU(playlist[0]);
        updateSolfegeFromMidi(playlist[0]);
        playGuideNote(playlist[0]);
        updateWallProg(state.game);
    }

    function currentWall(g) {
        if (!g || !g.walls) return null;
        return g.walls.find(function (w) { return !w.passed; }) || null;
    }

    function layoutConvoy(g) {
        let k = 0;
        g.walls.forEach(function (w) {
            if (w.passed) return;
            w.x = g.originX + k * g.dp.gap;
            k++;
        });
    }

    function updateWallProg(g) {
        if (!$("wallProg") || !g) return;
        const cur = currentWall(g) ? 1 : 0;
        $("wallProg").textContent = Math.min(g.playlist.length, g.passedCount + cur) + "/" + g.playlist.length;
    }

    function updateSolfegeFromMidi(midi) {
        const parts = midiParts(midi);
        const rel = ((midi - state.keyRoot) % 12 + 12) % 12;
        const deg = MAJOR.indexOf(rel);
        $("solfege").textContent = deg >= 0 ? SOLFEGE[deg] : parts.name;
        const tonic = tonicParts();
        $("solfegeSub").textContent = "sing " + parts.name + parts.octave + "  ·  " + voiceSpec().label + "  ·  Do = " + tonic.name + tonic.octave;
    }

    function stepGame(dt) {
        const g = state.game;
        if (!g || !g.running) return;
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            g.ballU += (midiToGameU(p.midi) - g.ballU) * Math.min(1, dt * 8);
        }
        if (g.motion === "back") {
            g.originX += g.dp.backSpeed * dt;
            if (g.originX >= BALL_X + WALL_RECOVER) {
                g.originX = BALL_X + WALL_RECOVER;
                g.motion = "forward";
            }
        } else {
            g.originX -= g.dp.speed * dt;
        }
        g.walls.forEach(function (w) {
            if (w.passed) w.x -= g.dp.speed * dt;
            if (w.shake > 0) w.shake -= dt * 3;
        });
        layoutConvoy(g);

        const w = currentWall(g);
        if (w && g.motion === "forward" && w.x <= BALL_X && w.x + WALL_W >= BALL_X - 0.02) {
            const holeU = midiToGameU(w.midi);
            const err = Math.abs(g.ballU - holeU);
            if (err <= g.dp.hole) {
                w.passed = true;
                w.hit = true;
                g.passedCount++;
                g.score += 100 + g.streak * 20;
                g.streak++;
                if (g.streak > g.bestStreak) g.bestStreak = g.streak;
                g.originX += g.dp.gap;
                celebratePass(w);
                const nxt = currentWall(g);
                if (nxt) {
                    nxt.guided = true;
                    playGuideNote(nxt.midi);
                    updateSolfegeFromMidi(nxt.midi);
                }
            } else {
                g.motion = "back";
                g.walls.forEach(function (wall) {
                    if (!wall.passed) wall.shake = 1;
                });
                w.bounces++;
                g.streak = 0;
                if (w.bounces >= 3) {
                    w.bounces = 0;
                    g.lives--;
                    if (g.lives <= 0) {
                        g.running = false;
                        g.over = true;
                        showGameOver();
                    }
                }
            }
            $("score").textContent = g.score;
            $("streak").textContent = g.streak;
            $("lives").textContent = Math.max(0, g.lives);
            updateWallProg(g);
        }

        g.walls.forEach(function (wall) {
            if (wall.celebrate > 0) {
                wall.celebrate -= dt;
                wall.spin += dt * 6.2;
                wall.particles.forEach(function (pt) {
                    pt.r += pt.vr * dt;
                    pt.life -= dt;
                });
                wall.particles = wall.particles.filter(function (pt) { return pt.life > 0; });
            }
        });

        const allPassed = !g.walls.some(function (wall) { return !wall.passed; });
        if (allPassed && !g.over && !g.done) {
            if (!g.lingerAt) g.lingerAt = performance.now();
            if (performance.now() - g.lingerAt >= 1600) {
                g.running = false;
                g.done = true;
                showGameComplete();
            }
        }
    }

    function celebratePass(wall) {
        wall.celebrate = 1;
        wall.spin = 0;
        wall.particles = [];
        for (let i = 0; i < 20; i++) {
            wall.particles.push({
                a: (Math.PI * 2 * i) / 20 + Math.random() * 0.2,
                r: 10,
                vr: 70 + Math.random() * 90,
                life: 0.55 + Math.random() * 0.4
            });
        }
        playPassChime();
    }

    function playPassChime() {
        const ctx = toneContext();
        if (ctx.state === "suspended") ctx.resume();
        const now = ctx.currentTime;
        const freqs = [midiToFreq(76), midiToFreq(83), midiToFreq(88)];
        freqs.forEach(function (f, i) {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = "sine";
            o.frequency.value = f;
            const t0 = now + i * 0.055;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.018);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
            o.connect(g).connect(ctx.destination);
            o.start(t0);
            o.stop(t0 + 0.9);
        });
    }

    function hideResults() {
        const ov = $("resultsOverlay");
        if (ov) ov.classList.add("hidden");
    }

    function showResults(title, scoreText, detail) {
        const ov = $("resultsOverlay");
        if (!ov) return;
        $("resultsTitle").textContent = title;
        $("resultsScore").textContent = scoreText;
        $("resultsDetail").textContent = detail;
        ov.classList.remove("hidden");
    }

    function showGameComplete() {
        const g = state.game;
        const n = g.playlist.length;
        showResults(
            "Note Walls complete",
            String(g.score),
            g.passedCount + " of " + n + " walls · best streak " + g.bestStreak
        );
    }

    function showGameOver() {
        const g = state.game;
        const n = g.playlist.length;
        showResults(
            "Run over",
            String(g.score),
            g.passedCount + " of " + n + " walls · the hole opens when your pitch is in the ring"
        );
    }

    function showPracticeComplete() {
        const pr = state.practice;
        showResults(
            "Scale complete",
            pr.hits + "/" + pr.total,
            "You matched " + pr.hits + " of " + pr.total + " notes"
        );
    }

    const gfx = { bg: null, brick: null, orb: null, ring: null };
    (function loadGfx() {
        function load(src, key) {
            const im = new Image();
            im.onload = function () { gfx[key] = im; };
            im.src = src;
        }
        load("assets/images/sing/bg-hall.jpg", "bg");
        load("assets/images/sing/orb.png", "orb");
        load("assets/images/sing/hole-ring.png", "ring");
    })();

    const WORLD_LEFT = -0.04;
    const WORLD_RIGHT = 1.38;

    function worldToX(wx, w) {
        return ((wx - WORLD_LEFT) / (WORLD_RIGHT - WORLD_LEFT)) * w;
    }

    function worldToW(ww, w) {
        return (ww / (WORLD_RIGHT - WORLD_LEFT)) * w;
    }

    function drawGame() {
        const sized = fit(gameCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        const g = state.game;
        if (gfx.bg) ctx.drawImage(gfx.bg, 0, 0, w, h);
        else {
            ctx.fillStyle = UI.bg;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.fillStyle = "rgba(10,18,32,0.28)";
        ctx.fillRect(0, 0, w, h);
        const lineMidis = (g && g.playlist) ? g.playlist : octaveScaleMidis("up");
        ctx.font = Math.max(10, Math.floor(h * 0.026)) + "px system-ui";
        ctx.textAlign = "left";
        lineMidis.forEach(function (m) {
            const rel = ((m - state.keyRoot) % 12 + 12) % 12;
            const y = h * (1 - midiToGameU(m));
            ctx.strokeStyle = rel === 0 ? "rgba(196,165,116,0.35)" : "rgba(196,165,116,0.12)";
            ctx.lineWidth = rel === 0 ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            ctx.fillStyle = UI.goldSoft;
            const deg = MAJOR.indexOf(rel);
            ctx.fillText((deg >= 0 ? SOLFEGE[deg] : "") + "  " + midiParts(m).name + midiParts(m).octave, 8, y - 4);
        });
        if (!g) return;
        const colW = Math.max(44, worldToW(0.08, w));
        g.walls.forEach(function (wall) {
            const shake = wall.shake ? Math.sin(performance.now() / 28) * 6 * wall.shake : 0;
            const x = worldToX(wall.x, w) + shake;
            const holeU = midiToGameU(wall.midi);
            const holeY = h * (1 - holeU);
            const holeH = Math.max(36, g.dp.hole * 2 * h);
            const topH = Math.max(0, holeY - holeH / 2);
            const botY = holeY + holeH / 2;
            ctx.fillStyle = "#243e63";
            ctx.fillRect(x, 0, colW, topH);
            ctx.fillRect(x, botY, colW, Math.max(0, h - botY));
            ctx.strokeStyle = wall.shake ? UI.miss : UI.gold;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, 1, colW - 2, Math.max(0, topH - 2));
            ctx.strokeRect(x + 1, botY + 1, colW - 2, Math.max(0, h - botY - 2));
            ctx.fillStyle = wall.passed && wall.hit ? UI.gold : (wall.shake ? UI.miss : UI.goldSoft);
            ctx.fillRect(x, topH - 4, colW, 8);
            ctx.fillRect(x, botY - 4, colW, 8);
            const cx = x + colW / 2;
            const rw = Math.max(holeH * 1.05, 44);
            ctx.save();
            ctx.translate(cx, holeY);
            if (wall.celebrate > 0) ctx.rotate(wall.spin);
            if (gfx.ring) ctx.drawImage(gfx.ring, -rw / 2, -rw / 2, rw, rw);
            else {
                ctx.strokeStyle = UI.gold;
                ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(0, 0, rw / 2, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
            if (wall.particles) {
                wall.particles.forEach(function (pt) {
                    const px = cx + Math.cos(pt.a) * pt.r;
                    const py = holeY + Math.sin(pt.a) * pt.r;
                    ctx.globalAlpha = Math.max(0, pt.life);
                    ctx.fillStyle = pt.life > 0.3 ? UI.goldSoft : UI.ivory;
                    ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1;
                });
            }
        });
        const bx = worldToX(0.22, w);
        const by = h * (1 - g.ballU);
        if (gfx.orb) {
            const s = Math.max(44, h * 0.09);
            ctx.drawImage(gfx.orb, bx - s / 2, by - s / 2, s, s);
        } else {
            ctx.fillStyle = UI.ivory;
            ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
        }
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            ctx.fillStyle = UI.ivory;
            ctx.font = "700 " + Math.floor(h * 0.032) + "px system-ui";
            ctx.textAlign = "center";
            ctx.fillText(p.name + p.octave + "  " + formatCents(p.cents), bx, by - 32);
        }
    }

    function playGuideNote(midi, force) {
        const lab = $("scalePianoLabel");
        if (lab) {
            const t = midiParts(midi);
            lab.textContent = "Now: " + t.name + t.octave;
        }
        if (!force && !state.hearGuide) return;
        const held = state.sustain;
        state.sustain = false;
        playTone(midi);
        state.sustain = held;
    }

    function resetPractice() {
        applyAnalyserSize();
        const dir = state.scaleDir || "up";
        const midis = octaveScaleMidis(dir);
        const lo = Math.min.apply(null, midis);
        const hi = Math.max.apply(null, midis);
        const interval = noteIntervalSec(state.difficulty);
        const gap = 0.48;
        const speed = gap / interval;
        const gateX = 0.22;
        state.practice = {
            running: true,
            speed: speed,
            notes: midis.map(function (midi, i) {
                return { midi: midi, x: gateX + gap + i * gap, scored: false };
            }),
            ballU: 0.5,
            hits: 0,
            total: 0,
            lo: lo,
            hi: hi,
            lingerAt: 0
        };
        state.practice.ballU = midiToGameU(midis[0]);
        state.teacherMidi = midis[0];
        hideResults();
        $("practiceOverlay").classList.add("hidden");
        playGuideNote(midis[0]);
        highlightPiano();
        renderPiano();
    }

    function stepPractice(dt) {
        const pr = state.practice;
        if (!pr || !pr.running) return;
        const p = state.pitch;
        if (p && !p.silent && !p.weak) {
            pr.ballU += (midiToGameU(p.midi) - pr.ballU) * Math.min(1, dt * 8);
        }
        pr.notes.forEach(function (n) { n.x -= pr.speed * dt; });
        const next = pr.notes.find(function (n) { return !n.scored; });
        if (next && next.midi !== state.teacherMidi) {
            state.teacherMidi = next.midi;
            playGuideNote(next.midi);
            highlightPiano();
        }
        const gate = pr.notes.find(function (n) { return n.x < 0.24 && n.x > 0.16 && !n.scored; });
        if (gate) {
            gate.scored = true;
            pr.total++;
            if (Math.abs(pr.ballU - midiToGameU(gate.midi)) < 0.08) pr.hits++;
        }
        if (pr.notes.every(function (n) { return n.scored; })) {
            if (!pr.lingerAt) pr.lingerAt = performance.now();
            if (performance.now() - pr.lingerAt >= 1400) {
                pr.running = false;
                state.teacherMidi = null;
                highlightPiano();
                showPracticeComplete();
            }
        }
    }

    function drawPractice() {
        const sized = fit(practiceCanvas);
        const w = sized.w, h = sized.h, ctx = sized.ctx;
        ctx.clearRect(0, 0, w, h);
        if (gfx.bg) ctx.drawImage(gfx.bg, 0, 0, w, h);
        else {
            ctx.fillStyle = UI.bg;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.fillStyle = "rgba(10,18,32,0.35)";
        ctx.fillRect(0, 0, w, h);
        const pr = state.practice;
        if (!pr) return;
        ctx.lineWidth = Math.max(16, h * 0.055);
        ctx.strokeStyle = "rgba(196,165,116,0.4)";
        ctx.lineJoin = "round";
        ctx.beginPath();
        pr.notes.forEach(function (n, i) {
            const x = n.x * w, y = h * (1 - midiToGameU(n.midi));
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        pr.notes.forEach(function (n) {
            const x = n.x * w, y = h * (1 - midiToGameU(n.midi));
            const active = state.teacherMidi === n.midi && !n.scored;
            ctx.fillStyle = n.scored ? UI.gold : (active ? UI.ivory : UI.goldSoft);
            ctx.beginPath(); ctx.arc(x, y, active ? 9 : 7, 0, Math.PI * 2); ctx.fill();
            const parts = midiParts(n.midi);
            ctx.fillStyle = UI.ivory;
            ctx.font = "12px system-ui";
            ctx.textAlign = "center";
            ctx.fillText(parts.name + parts.octave, x, y - 14);
        });
        const bx = 0.22 * w, by = h * (1 - pr.ballU);
        if (gfx.orb) {
            const s = 40;
            ctx.drawImage(gfx.orb, bx - s / 2, by - s / 2, s, s);
        } else {
            ctx.fillStyle = UI.ivory;
            ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = UI.goldSoft;
        ctx.font = "13px system-ui";
        ctx.textAlign = "left";
        ctx.fillText(pr.total ? (pr.hits + "/" + pr.total + " matched") : "Sing with the teacher piano", 12, 22);
    }

    function toneContext() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!toneCtx || toneCtx.state === "closed") {
            toneCtx = new AC();
            state.pianoComp = null;
        }
        if (toneCtx.state === "suspended") toneCtx.resume();
        return toneCtx;
    }

    function pianoBus(ctx) {
        if (!state.pianoComp || state.pianoComp.context !== ctx) {
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -18;
            comp.knee.value = 8;
            comp.ratio.value = 3;
            comp.attack.value = 0.003;
            comp.release.value = 0.15;
            const makeup = ctx.createGain();
            makeup.gain.value = 1.35;
            comp.connect(makeup).connect(ctx.destination);
            state.pianoComp = comp;
        }
        return state.pianoComp;
    }

    function nearestPianoSample(midi) {
        let best = PIANO_SAMPLES[0].midi, bestD = 99;
        for (let i = 0; i < PIANO_SAMPLES.length; i++) {
            const d = Math.abs(PIANO_SAMPLES[i].midi - midi);
            if (d < bestD) {
                bestD = d;
                best = PIANO_SAMPLES[i].midi;
            }
        }
        return best;
    }

    function pianoFileFor(midi) {
        for (let i = 0; i < PIANO_SAMPLES.length; i++) {
            if (PIANO_SAMPLES[i].midi === midi) return PIANO_SAMPLES[i].file;
        }
        return "C4.mp3";
    }

    function ensurePianoSamples() {
        if (pianoLoad) return pianoLoad;
        const ctx = toneContext();
        pianoLoad = Promise.all(PIANO_SAMPLES.map(function (row) {
            return fetch("assets/audio/piano/" + row.file)
                .then(function (res) { return res.arrayBuffer(); })
                .then(function (arr) { return ctx.decodeAudioData(arr.slice(0)); })
                .then(function (buf) { pianoBuffers[row.midi] = buf; })
                .catch(function () { /* missing sample: harmonic fallback */ });
        }));
        return pianoLoad;
    }

    function startPartials(ctx, midi, delaySec, holdForever, peak) {
        const freq = midiToFreq(midi);
        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.setValueAtTime(0.0001, now + delaySec);
        master.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), now + delaySec + 0.08);
        if (!holdForever) {
            master.gain.setValueAtTime(peak, now + 3.0);
            master.gain.exponentialRampToValueAtTime(0.0001, now + 4.05);
        }
        master.connect(pianoBus(ctx));
        const oscs = [];
        const amps = [1, 0.32, 0.16, 0.08];
        amps.forEach(function (amp, i) {
            const o = ctx.createOscillator();
            o.type = "sine";
            o.frequency.value = freq * (i + 1);
            const g = ctx.createGain();
            g.gain.value = amp;
            o.connect(g).connect(master);
            o.start(now);
            if (!holdForever) o.stop(now + 4.2);
            oscs.push(o);
        });
        sustainOscs = oscs;
        sustainMaster = master;
        toneOsc = oscs[0];
    }

    function armToneEnd(ms) {
        state.toneGen++;
        const gen = state.toneGen;
        state.toneUntil = performance.now() + 120;
        if (state.sustain) return;
        const wait = ms == null ? 4100 : Math.max(400, ms + 80);
        setTimeout(function () {
            if (state.toneGen === gen && !state.sustain) stopTone();
        }, wait);
    }

    function playHarmonicFallback(ctx, midi) {
        startPartials(ctx, midi, 0.01, state.sustain, state.sustain ? 0.28 : 0.22);
        armToneEnd();
    }

    function playPianoBuffer(ctx, midi) {
        const sampleMidi = nearestPianoSample(midi);
        const buf = pianoBuffers[sampleMidi];
        if (!buf) return false;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const rate = Math.pow(2, (midi - sampleMidi) / 12);
        src.playbackRate.value = rate;
        const g = ctx.createGain();
        const now = ctx.currentTime;
        const dur = Math.max(0.45, buf.duration / rate);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(state.sustain ? 0.62 : 0.9, now + 0.01);
        if (state.sustain) {
            const loopDur = Math.min(0.5, Math.max(0.18, buf.duration * 0.28));
            src.loop = true;
            src.loopStart = Math.max(0, buf.duration - loopDur);
            src.loopEnd = buf.duration;
        } else {
            g.gain.setValueAtTime(0.9, now + Math.max(0.12, dur * 0.55));
            g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        }
        src.connect(g).connect(pianoBus(ctx));
        src.start();
        toneSrc = src;
        armToneEnd(state.sustain ? 0 : dur * 1000);
        return true;
    }

    function playPianoElement(midi) {
        const sampleMidi = nearestPianoSample(midi);
        const el = new Audio("assets/audio/piano/" + pianoFileFor(sampleMidi));
        el.setAttribute("playsinline", "true");
        el.playsInline = true;
        el.preload = "auto";
        el.volume = 1;
        if (el.preservesPitch !== undefined) el.preservesPitch = false;
        if (el.mozPreservesPitch !== undefined) el.mozPreservesPitch = false;
        if (el.webkitPreservesPitch !== undefined) el.webkitPreservesPitch = false;
        el.playbackRate = Math.pow(2, (midi - sampleMidi) / 12);
        toneAudio = el;
        const p = el.play();
        if (p && p.catch) p.catch(function () { /* Web Audio path still runs */ });
    }

    function playTone(midi) {
        stopTone();
        routeForPiano();
        const ctx = toneContext();
        if (ctx.state === "suspended") ctx.resume();
        if (isIOS()) playPianoElement(midi);
        if (pianoBuffers[nearestPianoSample(midi)]) {
            playPianoBuffer(ctx, midi);
            return;
        }
        playHarmonicFallback(ctx, midi);
        ensurePianoSamples().then(function () {
            if (pianoBuffers[nearestPianoSample(midi)]) {
                if (toneOsc) {
                    try { toneOsc.stop(); } catch (e) { /* ignore */ }
                    toneOsc = null;
                }
                playPianoBuffer(ctx, midi);
            }
        }).catch(function () { /* fallback already playing */ });
    }

    function toggleTone() {
        if (toneOsc) {
            stopTone();
            return;
        }
        const p = state.pitch;
        const midi = state.targetMidi != null
            ? state.targetMidi
            : ((p && !p.silent && p.nearest) ? p.nearest : (60 + state.keyRoot));
        playTone(midi);
    }

    function isBlackPc(pc) {
        return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
    }

    function pianoWindow() {
        const v = voiceSpec();
        return { start: v.start, end: v.end };
    }

    function setTarget(midi) {
        state.targetMidi = midi;
        const btn = $("anyNoteBtn");
        if (btn) btn.classList.remove("on");
        const t = midiParts(midi);
        const lab = $("pianoTargetLabel");
        if (lab) lab.textContent = "Sing " + t.name + t.octave;
        highlightPiano();
    }

    function clearTarget() {
        state.targetMidi = null;
        const btn = $("anyNoteBtn");
        if (btn) btn.classList.add("on");
        const lab = $("pianoTargetLabel");
        if (lab) lab.textContent = "Tap a key to hear it";
        highlightPiano();
        if (state.sustain) stopTone();
    }

    function setupOverlayOpen() {
        if (state.tab === "challenge") {
            const ov = $("gameOverlay");
            return ov && !ov.classList.contains("hidden");
        }
        if (state.tab === "practice") {
            const ov = $("practiceOverlay");
            return ov && !ov.classList.contains("hidden");
        }
        return false;
    }

    function onPianoKey(midi) {
        if (state.tab === "tuner") {
            setTarget(midi);
            playTone(midi);
            if (isValidTonic(midi)) setTonic(midi, false);
            return;
        }
        if (setupOverlayOpen()) {
            if (isValidTonic(midi)) setTonic(midi, true);
            else playTone(midi);
            return;
        }
        if (state.tab === "practice") {
            playGuideNote(midi, true);
            return;
        }
        playTone(midi);
    }

    function highlightPiano() {
        const sung = (state.pitch && !state.pitch.silent && !state.pitch.weak) ? state.pitch.nearest : null;
        const lit = state.teacherMidi != null ? state.teacherMidi : state.targetMidi;
        const markSlots = setupOverlayOpen();
        document.querySelectorAll(".piano button[data-midi]").forEach(function (btn) {
            const m = Number(btn.dataset.midi);
            btn.classList.toggle("is-target", lit != null && m === lit);
            btn.classList.toggle("is-sung", sung != null && m === sung);
            btn.classList.toggle("is-tonic", m === state.tonicMidi);
            btn.classList.toggle("is-tonic-slot", markSlots && isValidTonic(m));
        });
    }

    function renderPiano() {
        renderPianoInto($("piano"));
        renderPianoInto($("scalePiano"));
        renderPianoInto($("gamePiano"));
        renderPianoInto($("scaleSetupPiano"));
        const voiceLab = $("pianoVoiceLabel");
        if (voiceLab) voiceLab.textContent = voiceSpec().label;
        const scaleLab = $("scaleVoiceLabel");
        if (scaleLab) scaleLab.textContent = voiceSpec().label;
        layoutPianoBlacks();
        highlightPiano();
        updateTonicLabels();
    }

    function renderPianoInto(el) {
        if (!el) return;
        el.innerHTML = "";
        const win = pianoWindow();
        const whites = [];
        const blacks = [];
        for (let m = win.start; m <= win.end; m++) {
            const pc = ((m % 12) + 12) % 12;
            if (isBlackPc(pc)) blacks.push(m);
            else whites.push(m);
        }
        const whiteRow = document.createElement("div");
        whiteRow.className = "piano-whites";
        whites.forEach(function (m) {
            const pc = ((m % 12) + 12) % 12;
            const oct = Math.floor(m / 12) - 1;
            const b = document.createElement("button");
            b.type = "button";
            b.dataset.midi = String(m);
            b.setAttribute("aria-label", NOTE_NAMES[pc] + oct);
            b.textContent = pc === 0 ? ("C" + oct) : (NOTE_NAMES[pc].indexOf("#") === -1 ? NOTE_NAMES[pc] : "");
            b.addEventListener("click", function () { onPianoKey(m); });
            whiteRow.appendChild(b);
        });
        const blackRow = document.createElement("div");
        blackRow.className = "piano-blacks";
        const nW = whites.length;
        blacks.forEach(function (m) {
            let wi = 0;
            for (let i = 0; i < whites.length; i++) {
                if (whites[i] < m) wi = i;
            }
            const b = document.createElement("button");
            b.type = "button";
            b.dataset.midi = String(m);
            const pc = ((m % 12) + 12) % 12;
            const oct = Math.floor(m / 12) - 1;
            b.setAttribute("aria-label", NOTE_NAMES[pc] + oct);
            const widthPct = (0.58 / nW) * 100;
            const leftPct = ((wi + 1) / nW) * 100 - widthPct / 2;
            b.style.width = widthPct + "%";
            b.style.left = leftPct + "%";
            b.addEventListener("click", function () { onPianoKey(m); });
            blackRow.appendChild(b);
        });
        el.appendChild(whiteRow);
        el.appendChild(blackRow);
    }

    function layoutPianoBlacks() {
        document.querySelectorAll(".piano").forEach(function (el) {
            layoutOnePiano(el);
        });
    }

    function layoutOnePiano(el) {
        if (!el) return;
        const host = el.getBoundingClientRect();
        if (host.width < 8) return;
        const whites = el.querySelectorAll(".piano-whites button");
        el.querySelectorAll(".piano-blacks button").forEach(function (b) {
            const m = Number(b.dataset.midi);
            let leftWhite = null;
            let rightWhite = null;
            whites.forEach(function (w) {
                const wm = Number(w.dataset.midi);
                if (wm < m) leftWhite = w;
                if (wm > m && !rightWhite) rightWhite = w;
            });
            if (!leftWhite && !rightWhite) return;
            const lr = leftWhite ? leftWhite.getBoundingClientRect() : null;
            const rr = rightWhite ? rightWhite.getBoundingClientRect() : null;
            const width = Math.max(10, (lr || rr).width * 0.58);
            let mid;
            if (lr && rr) mid = (lr.right + rr.left) / 2 - host.left;
            else if (lr) mid = lr.right - host.left;
            else mid = rr.left - host.left;
            b.style.width = width + "px";
            b.style.left = (mid - width / 2) + "px";
        });
    }

    function showPicker() {
        stopMic();
        state.open = false;
        state.game = null;
        state.practice = null;
        $("gameOverlay").classList.remove("hidden");
        $("gameOverlay").querySelector("h2").textContent = "Note Walls";
        $("gameOverlay").querySelector("p").textContent = "Steer the orb through each hole. A miss pushes the whole line back together — walls never overlap. Three blocked hits on the same wall cost a life.";
        $("startGameBtn").textContent = "Start challenge";
        $("practiceOverlay").classList.remove("hidden");
        $("practiceOverlay").querySelector("h2").textContent = "Scale Run";
        $("practiceOverlay").querySelector("p").textContent = "One octave from the Do you pick on the piano. Sing along as the path moves.";
        $("startPracticeBtn").textContent = "Start scale run";
        $("settingsOverlay").classList.add("hidden");
        hideResults();
        hideMicOverlay();
        $("pitch-screen").classList.remove("is-open");
        $("pitch-screen").setAttribute("aria-hidden", "true");
        $("picker-screen").hidden = false;
        document.body.classList.remove("pitch-playing");
        document.title = "Learn to Sing · Step by Step";
        state.lean = { flat: 0, sharp: 0, center: 0 };
        state.coach = emptyCoach();
        if (state.sustain) {
            state.sustain = false;
            const hb = $("holdNoteBtn");
            if (hb) {
                hb.classList.remove("on");
                hb.setAttribute("aria-pressed", "false");
            }
        }
    }

    function fitPitchViewport() {
        const page = $("pitch-screen");
        if (!page) return;
        const vv = window.visualViewport;
        const h = Math.round((vv && vv.height) || window.innerHeight || 0);
        const w = Math.round((vv && vv.width) || window.innerWidth || 0);
        if (h > 0) page.style.height = h + "px";
        page.classList.toggle("is-compact", h > 0 && (h < 740 || w < 480));
    }

    function showPitch() {
        $("picker-screen").hidden = true;
        $("pitch-screen").classList.add("is-open");
        $("pitch-screen").setAttribute("aria-hidden", "false");
        document.body.classList.add("pitch-playing");
        document.title = "Pitch Training · Step by Step";
        state.open = true;
        fitPitchViewport();
        ensurePianoSamples();
        renderPiano();
        syncHearChips();
        syncRangeChips();
        requestAnimationFrame(function () {
            fitPitchViewport();
            [meterCanvas, tunerCanvas, gameCanvas, practiceCanvas].forEach(fit);
            layoutPianoBlacks();
        });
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
            requestAnimationFrame(function () {
                layoutPianoBlacks();
                highlightPiano();
            });
            syncHearChips();
            syncRangeChips();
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

    $("toneBtn").addEventListener("click", function () {
        if (state.tab === "challenge" || state.tab === "practice") {
            state.hearGuide = !state.hearGuide;
            syncHearChips();
            return;
        }
        toggleTone();
    });
    $("anyNoteBtn").addEventListener("click", clearTarget);
    $("holdNoteBtn").addEventListener("click", function () {
        state.sustain = !state.sustain;
        $("holdNoteBtn").classList.toggle("on", state.sustain);
        $("holdNoteBtn").setAttribute("aria-pressed", state.sustain ? "true" : "false");
        if (!state.sustain) stopTone();
        else if (state.targetMidi != null) playTone(state.targetMidi);
    });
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
            const val = ch.dataset.range;
            document.querySelectorAll("[data-range]").forEach(function (c) {
                c.classList.toggle("on", c.dataset.range === val);
            });
            state.range = val;
            applyAnalyserSize();
            snapTonicToVoice();
            renderPiano();
        });
    });
    document.querySelectorAll("[data-hit]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-hit]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.hitWindow = Number(ch.dataset.hit);
        });
    });
    function syncRangeChips() {
        document.querySelectorAll("[data-range]").forEach(function (c) {
            c.classList.toggle("on", c.dataset.range === state.range);
        });
    }

    function syncHearChips() {
        document.querySelectorAll("[data-hear]").forEach(function (c) {
            const want = state.hearGuide ? "on" : "off";
            c.classList.toggle("on", c.dataset.hear === want);
        });
        const btn = $("toneBtn");
        if (!btn) return;
        const guideTab = state.tab === "challenge" || state.tab === "practice";
        btn.classList.toggle("on", guideTab && state.hearGuide);
        btn.setAttribute("aria-pressed", guideTab && state.hearGuide ? "true" : "false");
        btn.title = guideTab
            ? (state.hearGuide ? "Mute reference piano" : "Hear reference piano")
            : "Play reference";
    }

    document.querySelectorAll("[data-diff]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            const val = ch.dataset.diff;
            document.querySelectorAll("[data-diff]").forEach(function (c) {
                c.classList.toggle("on", c.dataset.diff === val);
            });
            state.difficulty = val;
        });
    });
    document.querySelectorAll("[data-hear]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            state.hearGuide = ch.dataset.hear !== "off";
            syncHearChips();
        });
    });
    document.querySelectorAll("[data-pattern]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-pattern]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.wallPattern = ch.dataset.pattern;
        });
    });
    document.querySelectorAll("[data-scaledir]").forEach(function (ch) {
        ch.addEventListener("click", function () {
            document.querySelectorAll("[data-scaledir]").forEach(function (c) { c.classList.remove("on"); });
            ch.classList.add("on");
            state.scaleDir = ch.dataset.scaledir;
        });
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
    $("resultsTryAgain").addEventListener("click", async function () {
        if (!state.listening) await requestMic();
        if (!state.listening) return;
        if (state.tab === "practice") resetPractice();
        else resetGame();
    });
    $("resultsSetup").addEventListener("click", function () {
        hideResults();
        if (state.tab === "practice") {
            state.practice = state.practice && Object.assign(state.practice, { running: false });
            $("practiceOverlay").classList.remove("hidden");
        } else {
            if (state.game) {
                state.game.running = false;
                state.game.done = true;
            }
            $("gameOverlay").classList.remove("hidden");
        }
    });

    $("start-pitch").addEventListener("click", function () {
        showPitch();
        promptMicOnOpen();
    });
    $("pitch-back").addEventListener("click", showPicker);

    function resumeCapture() {
        if (!state.open) return;
        fitPitchViewport();
        if (!state.listening || !state.audio) return;
        const tracks = state.audio.stream ? state.audio.stream.getAudioTracks() : [];
        const live = tracks.some(function (t) { return t.readyState === "live"; });
        if (!live) {
            stopMic();
            showMicOverlay("busy");
            return;
        }
        if (state.audio.ctx.state === "suspended") state.audio.ctx.resume();
        holdCaptureSession();
    }
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") resumeCapture();
    });
    window.addEventListener("pageshow", resumeCapture);

    function onViewportChange() {
        if (!state.open) return;
        fitPitchViewport();
        [meterCanvas, tunerCanvas, gameCanvas, practiceCanvas].forEach(fit);
        layoutPianoBlacks();
    }
    window.addEventListener("resize", onViewportChange);
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", onViewportChange);
        window.visualViewport.addEventListener("scroll", onViewportChange);
    }

    snapTonicToVoice();
    renderPiano();

    if (!window.isSecureContext) {
        setMicStatus("need https", false, true);
    }
})();
