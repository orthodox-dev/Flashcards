let currentCardAudio = null;
let currentCardObjectUrl = null;
let currentUtterance = null;
let speakTimer = null;
let flipSpeakTimer = null;
let warnedNoArabicVoice = false;
let lastArabicSpeakFailed = false;
let speechUnlocked = false;
const FLIP_ANSWER_PAUSE_MS = 1000;
const CHROMIUM_SPEAK_DELAY_MS = 60;

function isIOSDevice() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function needsChromiumSpeakDelay() {
    if (isIOSDevice() || typeof navigator === 'undefined') return false;
    return /Chrome|Chromium|Edg/.test(navigator.userAgent || '');
}

function unlockSpeech() {
    if (typeof speechSynthesis === 'undefined') return;
    prefetchSpeechVoices();
    try {
        if (speechSynthesis.paused) speechSynthesis.resume();
    } catch (e) {}
    if (speechUnlocked) return;
    speechUnlocked = true;
    try {
        const warm = new SpeechSynthesisUtterance(' ');
        warm.volume = 0;
        warm.rate = 1;
        speechSynthesis.speak(warm);
    } catch (e) {
        speechUnlocked = false;
    }
}

const ARABIC_LETTER_NAMES = {
    'ا': 'أَلِف', 'أ': 'أَلِف', 'إ': 'أَلِف', 'آ': 'أَلِف',
    'ب': 'بَاء', 'ت': 'تَاء', 'ث': 'سَاء', 'ج': 'جِيم',
    'ح': 'حَاء', 'خ': 'خَاء', 'د': 'دَال', 'ذ': 'زَال',
    'ر': 'رَاء', 'ز': 'زَاي', 'س': 'سِين', 'ش': 'شِين',
    'ص': 'صَاد', 'ض': 'ضَاد', 'ط': 'طَاء', 'ظ': 'ظَاء',
    'ع': 'عَين', 'غ': 'غَين', 'ف': 'فَاء', 'ق': 'قَاف',
    'ك': 'كَاف', 'ل': 'لَام', 'م': 'مِيم', 'ن': 'نُون',
    'ه': 'هَاء', 'ة': 'تَاء', 'و': 'وَاو', 'ي': 'يَاء', 'ى': 'يَاء'
};

// English TTS respellings so short letter names are not read as English words.
const LETTER_HINT_SPEAK = {
    he: 'heh',
    sad: 'sahd',
    dad: 'dahd',
    ei: 'ay ee',
    mei: 'may',
    nei: 'nay',
    o: 'oh',
    oo: 'oh',
    pee: 'pea',
    ro: 'row',
    fei: 'fay',
    kai: 'kye',
    shai: 'shy',
    fai: 'fie',
    khai: 'k high',
    ghamma: 'gamma',
    theeta: 'theta',
    tee: 'tea',
    se: 'seh'
};

function cancelDelayedPronunciation() {
    if (flipSpeakTimer) {
        clearTimeout(flipSpeakTimer);
        flipSpeakTimer = null;
    }
}

function stopSpeech() {
    if (speakTimer) {
        clearTimeout(speakTimer);
        speakTimer = null;
    }
    currentUtterance = null;
    if (typeof speechSynthesis !== 'undefined') {
        try { speechSynthesis.cancel(); } catch (e) {}
    }
}

function setPlayingState(playing) {
    if (typeof onPronunciationPlaying === 'function') {
        onPronunciationPlaying(playing);
    }
}

function stopCardAudio(opts) {
    cancelDelayedPronunciation();
    if (currentCardAudio) {
        currentCardAudio.pause();
        currentCardAudio.src = '';
        currentCardAudio = null;
    }
    if (currentCardObjectUrl) {
        URL.revokeObjectURL(currentCardObjectUrl);
        currentCardObjectUrl = null;
    }
    stopSpeech();
    if (!(opts && opts.quiet)) setPlayingState(false);
}

function packSpeechConfig(pack) {
    const speech = pack && pack.speech;
    if (!speech || !speech.lang) return null;
    return speech;
}

function packHasSpeech(pack) {
    return !!packSpeechConfig(pack);
}

function cardSpeakText(card, pack) {
    const speech = packSpeechConfig(pack);
    const field = (speech && speech.text) || 'q';
    let raw = card && card[field] != null ? String(card[field]).trim() : '';
    if (!raw && field !== 'q') {
        raw = card && card.q != null ? String(card.q).trim() : '';
    }
    return raw;
}

function isArabicSpeech(speech) {
    const lang = normalizeLangTag(speech && speech.lang);
    return lang === 'ar' || lang.indexOf('ar-') === 0;
}

function isEnglishSpeech(speech) {
    const lang = normalizeLangTag(speech && speech.lang);
    return lang === 'en' || lang.indexOf('en-') === 0;
}

function looksLikeNonLatin(text) {
    return /[^\u0000-\u024F\u0300-\u036F\s.,;:'"()\-?!/]/.test(String(text || ''));
}

function cardHasAudio(card, side) {
    return !!(card && card.audio && card.audio[side]);
}

function cardCanPronounce(card, pack) {
    if (!card) return false;
    if (cardHasAudio(card, 'q') || cardHasAudio(card, 'a')) return true;
    if (!packHasSpeech(pack)) return false;
    return !!(cardSpeakText(card, pack) || (card.hint && String(card.hint).trim()));
}

function prefetchSpeechVoices() {
    if (typeof speechSynthesis === 'undefined') return;
    speechSynthesis.getVoices();
}

function getSpeechVoices() {
    if (typeof speechSynthesis === 'undefined') return [];
    return speechSynthesis.getVoices() || [];
}

function whenVoicesReady(done) {
    prefetchSpeechVoices();
    if (typeof speechSynthesis === 'undefined') {
        done([]);
        return;
    }
    const have = getSpeechVoices();
    if (have.some(isArabicVoice) || have.length) {
        done(have);
        return;
    }
    let finished = false;
    let timer = null;
    function finish() {
        if (finished) return;
        finished = true;
        speechSynthesis.removeEventListener('voiceschanged', onChange);
        if (timer) clearTimeout(timer);
        done(getSpeechVoices());
    }
    function onChange() {
        prefetchSpeechVoices();
        const voices = getSpeechVoices();
        if (voices.some(isArabicVoice) || voices.length) finish();
    }
    speechSynthesis.addEventListener('voiceschanged', onChange);
    timer = setTimeout(finish, 800);
}

if (typeof speechSynthesis !== 'undefined') {
    speechSynthesis.addEventListener('voiceschanged', function () {
        prefetchSpeechVoices();
        lastArabicSpeakFailed = false;
        if (typeof currentPack !== 'undefined' && currentPack) {
            updateSpeechVoiceHint(currentPack);
        }
    });
    prefetchSpeechVoices();
}

function normalizeLangTag(tag) {
    return String(tag || '').toLowerCase().replace(/_/g, '-');
}

function voiceLangMatches(voiceLang, wanted) {
    const v = normalizeLangTag(voiceLang);
    const w = normalizeLangTag(wanted);
    if (!v || !w) return false;
    if (v === w) return true;
    const vBase = v.split('-')[0];
    const wBase = w.split('-')[0];
    if (vBase !== wBase) return false;
    if (w.indexOf('-') === -1) return true;
    return v.indexOf(w) === 0;
}

function isArabicVoice(voice) {
    if (!voice) return false;
    const lang = normalizeLangTag(voice.lang);
    const name = String(voice.name || '').toLowerCase();
    if (lang === 'ar' || lang.indexOf('ar-') === 0) return true;
    if (/\(ar[-_][a-z]{2}/i.test(name)) return true;
    if (/arab|عربي|hoda|naayf|maged|zariyah|hamed|salma|fatima|leila|layla/.test(name)) return true;
    return false;
}

function scoreVoice(voice, langs) {
    const name = String(voice.name || '').toLowerCase();
    const lang = normalizeLangTag(voice.lang);
    let langScore = 0;
    for (let i = 0; i < langs.length; i++) {
        if (voiceLangMatches(voice.lang, langs[i])) {
            langScore = 100 - i * 10;
            if (lang === normalizeLangTag(langs[i])) langScore += 25;
            break;
        }
    }
    const wantsArabic = langs.some(function (tag) {
        const t = normalizeLangTag(tag);
        return t === 'ar' || t.indexOf('ar-') === 0;
    });
    if (!langScore) {
        if (wantsArabic && isArabicVoice(voice)) langScore = 50;
        else return 0;
    }
    let score = langScore;
    if (voice.localService && /natural|neural/.test(name)) score += 60;
    else if (voice.localService) score += 50;
    else if (/natural|neural/.test(name)) score += 20;
    else score += 8;
    if (/desktop|installed|onecore/.test(name)) score += 15;
    if (/microsoft|google|premium/.test(name)) score += 5;
    if (/online/.test(name)) score -= 10;
    return score;
}

function pickVoice(speech) {
    if (!speech) return null;
    const voices = getSpeechVoices();
    if (!voices.length) return null;
    const langs = [speech.lang].concat(speech.fallbackLangs || []);
    let best = null;
    let bestScore = 0;
    voices.forEach(function (voice) {
        const s = scoreVoice(voice, langs);
        if (s > bestScore) {
            bestScore = s;
            best = voice;
        }
    });
    return best;
}

function prepareArabicSpeakText(text) {
    const trimmed = String(text || '').trim();
    if (ARABIC_LETTER_NAMES[trimmed]) return ARABIC_LETTER_NAMES[trimmed];
    return trimmed;
}

function letterHintSpeakText(hint) {
    const trimmed = String(hint || '').trim();
    if (!trimmed) return '';
    const respell = LETTER_HINT_SPEAK[trimmed.toLowerCase()];
    return respell || trimmed;
}

function deviceUiLang() {
    const raw = (typeof navigator !== 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || 'en';
    return String(raw || 'en').toLowerCase().replace(/_/g, '-');
}

function isArabicUi() {
    const lang = deviceUiLang();
    return lang === 'ar' || lang.indexOf('ar-') === 0;
}

function speechVoiceHintCopy() {
    if (isArabicUi()) {
        return {
            before: 'لا يوجد صوت عربي على هذا الجهاز. سيتم نطق الأسماء بالإنجليزية حتى تضيف صوتًا عربيًا من إعدادات الكلام في Windows، أو تسجيلات لمتحدث أصلي. ',
            link: 'انقر للمساعدة',
            after: '.',
            toast: 'لا يوجد صوت عربي على هذا الجهاز — سيتم نطق الأسماء بالإنجليزية. أضف صوتًا عربيًا من إعدادات الكلام في Windows للنطق الأصلي.',
            lang: 'ar',
            dir: 'rtl'
        };
    }
    return {
        before: 'No Arabic voice on this device. Taps play English names (alef, ahlan) until you add an Arabic voice in Windows Speech settings, or native recordings. ',
        link: 'Click for help',
        after: '.',
        toast: 'No Arabic voice on this device — playing English names. Add an Arabic voice in Windows Speech settings for native pronunciation.',
        lang: 'en',
        dir: 'ltr'
    };
}

function warnNoArabicVoice() {
    if (warnedNoArabicVoice) return;
    warnedNoArabicVoice = true;
    if (typeof showMessage === 'function') {
        showMessage(speechVoiceHintCopy().toast);
    }
}

function fillSpeechVoiceHint(el) {
    const copy = speechVoiceHintCopy();
    el.lang = copy.lang;
    el.dir = copy.dir;
    el.textContent = '';
    el.appendChild(document.createTextNode(copy.before));
    const link = document.createElement('a');
    link.href = 'https://support.microsoft.com/en-us/windows/hardware/input-devices/language-packs-for-windows';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = copy.link;
    el.appendChild(link);
    el.appendChild(document.createTextNode(copy.after));
}

function updateSpeechVoiceHint(pack) {
    const el = document.getElementById('speech-voice-hint');
    if (!el) return;
    const speech = packSpeechConfig(pack);
    if (!speech || !isArabicSpeech(speech)) {
        el.hidden = true;
        return;
    }
    whenVoicesReady(function () {
        const hasListedArabic = !!pickVoice(speech);
        if (hasListedArabic || !lastArabicSpeakFailed) {
            el.hidden = true;
            return;
        }
        fillSpeechVoiceHint(el);
        el.hidden = false;
    });
}

function queueUtterance(utterance) {
    currentUtterance = utterance;
    setPlayingState(true);
    function go() {
        speakTimer = null;
        if (currentUtterance !== utterance) return;
        try {
            if (speechSynthesis.paused) speechSynthesis.resume();
            speechSynthesis.speak(utterance);
        } catch (e) {
            if (currentUtterance === utterance) {
                currentUtterance = null;
                setPlayingState(false);
            }
        }
    }
    if (!needsChromiumSpeakDelay()) {
        go();
        return;
    }
    speakTimer = setTimeout(go, CHROMIUM_SPEAK_DELAY_MS);
}

function attachUtteranceHandlers(utterance, pack, hintText, triedArabic) {
    utterance.rate = isIOSDevice() ? 1 : 0.9;
    utterance.volume = 1;
    utterance.onstart = function () {
        if (triedArabic) {
            lastArabicSpeakFailed = false;
            updateSpeechVoiceHint(pack);
        }
    };
    utterance.onend = function () {
        if (currentUtterance === utterance) {
            currentUtterance = null;
            setPlayingState(false);
        }
    };
    utterance.onerror = function (ev) {
        if (currentUtterance !== utterance) return;
        const reason = ev && ev.error;
        if (reason === 'interrupted' || reason === 'canceled' || reason === 'not-allowed') {
            currentUtterance = null;
            setPlayingState(false);
            return;
        }
        if (triedArabic && hintText) {
            lastArabicSpeakFailed = true;
            updateSpeechVoiceHint(pack);
            speakEnglishHint(hintText, pack);
            return;
        }
        currentUtterance = null;
        setPlayingState(false);
    };
}

function speakEnglishHint(hintText, pack) {
    const utterance = new SpeechSynthesisUtterance(letterHintSpeakText(hintText));
    utterance.lang = 'en-US';
    attachUtteranceHandlers(utterance, pack, '', false);
    queueUtterance(utterance);
}

function resolveSpeakText(text, pack, card) {
    const speech = packSpeechConfig(pack);
    const hintText = card && card.hint ? String(card.hint).trim() : '';
    if (isArabicSpeech(speech)) {
        return prepareArabicSpeakText(text);
    }
    const trimmed = String(text || '').trim();
    if (trimmed && !(isEnglishSpeech(speech) && looksLikeNonLatin(trimmed))) {
        return trimmed;
    }
    return letterHintSpeakText(hintText);
}

function speakText(text, pack, card) {
    const speech = packSpeechConfig(pack);
    if (!speech || typeof speechSynthesis === 'undefined') return false;
    const primaryText = resolveSpeakText(text, pack, card);
    const hintText = card && card.hint ? String(card.hint).trim() : '';
    if (!primaryText && !hintText) return false;

    stopCardAudio({ quiet: true });
    prefetchSpeechVoices();

    function start() {
        const voice = pickVoice(speech);
        const utterance = new SpeechSynthesisUtterance();
        const usePrimary = !!primaryText;
        if (usePrimary) {
            utterance.text = primaryText;
            utterance.lang = (voice && voice.lang) || speech.lang;
            if (voice) utterance.voice = voice;
            attachUtteranceHandlers(utterance, pack, hintText, isArabicSpeech(speech));
        } else {
            utterance.text = letterHintSpeakText(hintText);
            utterance.lang = 'en-US';
            attachUtteranceHandlers(utterance, pack, '', false);
        }
        if (!utterance.text) {
            setPlayingState(false);
            return;
        }
        queueUtterance(utterance);
    }
    if (isIOSDevice()) {
        start();
    } else {
        whenVoicesReady(start);
    }
    return true;
}

async function resolveCardAudioUrl(card, side) {
    if (!cardHasAudio(card, side)) return null;
    const spec = card.audio[side];
    const source = typeof currentPackSource === 'string' ? currentPackSource : 'official';
    if (source === 'official') {
        const base = typeof currentPackAudioBase === 'string' ? currentPackAudioBase : '';
        return base + spec;
    }
    const packId = currentPack && currentPack.id;
    if (!packId) return null;
    const blob = await getPackAudioBlob(packId, card.id, side);
    if (!blob) return null;
    currentCardObjectUrl = URL.createObjectURL(blob);
    return currentCardObjectUrl;
}

async function playCardAudio(card, side) {
    stopCardAudio({ quiet: true });
    const url = await resolveCardAudioUrl(card, side);
    if (!url) return false;
    const audio = new Audio(url);
    currentCardAudio = audio;
    audio.onplay = function () { setPlayingState(true); };
    audio.onended = function () {
        if (currentCardAudio === audio) setPlayingState(false);
    };
    audio.onerror = function () {
        if (currentCardAudio === audio) setPlayingState(false);
    };
    try {
        await audio.play();
        return true;
    } catch (e) {
        setPlayingState(false);
        return false;
    }
}

function playPronunciationAfterFlip(card, side, pack) {
    cancelDelayedPronunciation();
    unlockSpeech();
    pack = pack || (typeof currentPack !== 'undefined' ? currentPack : null);
    flipSpeakTimer = setTimeout(function () {
        flipSpeakTimer = null;
        const el = document.getElementById('flip-card');
        if (!el || !el.classList.contains('flipped')) return;
        playPronunciation(card, side, pack);
    }, FLIP_ANSWER_PAUSE_MS);
}

async function playPronunciation(card, side, pack) {
    pack = pack || (typeof currentPack !== 'undefined' ? currentPack : null);
    if (!card) return false;
    if (cardHasAudio(card, side)) {
        return playCardAudio(card, side);
    }
    const other = side === 'a' ? 'q' : 'a';
    if (cardHasAudio(card, other)) {
        return playCardAudio(card, other);
    }
    return speakText(cardSpeakText(card, pack), pack, card);
}

async function playCurrentCardAudio(side) {
    const card = typeof getCurrentCard === 'function' ? getCurrentCard() : null;
    if (!card) return;
    await playCardAudio(card, side);
}

async function replayCurrentPronunciation() {
    const card = typeof getCurrentCard === 'function' ? getCurrentCard() : null;
    if (!card) return;
    const pack = typeof currentPack !== 'undefined' ? currentPack : null;
    await playPronunciation(card, 'a', pack);
}
