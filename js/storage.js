const FLASH_DB_NAME = 'flashcards-app';
const FLASH_DB_VERSION = 1;
const ONESHOT_STORAGE_KEY = 'flashcards-oneshot';
const LEGACY_SEEN_STUDY = 'bible-flashcards-seen-study';
const LEGACY_SEEN_GAME = 'bible-flashcards-seen-game';
const LEGACY_SEEN = 'bible-flashcards-seen';

function seenStorageKey(mode, packId) {
    return 'flashcards-seen-' + mode + '::' + packId;
}

function migrateLegacyBibleSeen(packId) {
    if (packId !== 'shenouda-quizzes') return;
    const studyKey = seenStorageKey('study', packId);
    const gameKey = seenStorageKey('game', packId);
    if (!localStorage.getItem(studyKey)) {
        const old = localStorage.getItem(LEGACY_SEEN_STUDY) || localStorage.getItem(LEGACY_SEEN);
        if (old) localStorage.setItem(studyKey, old);
    }
    if (!localStorage.getItem(gameKey)) {
        const old = localStorage.getItem(LEGACY_SEEN_GAME);
        if (old) localStorage.setItem(gameKey, old);
    }
}

function saveOneshotPack(pack) {
    sessionStorage.setItem(ONESHOT_STORAGE_KEY, JSON.stringify(pack));
}

function loadOneshotPack() {
    try {
        const raw = sessionStorage.getItem(ONESHOT_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function openFlashDb() {
    return new Promise(function (resolve, reject) {
        const req = indexedDB.open(FLASH_DB_NAME, FLASH_DB_VERSION);
        req.onupgradeneeded = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains('packs')) {
                const packs = db.createObjectStore('packs', { keyPath: 'id' });
                packs.createIndex('mode', 'mode', { unique: false });
            }
            if (!db.objectStoreNames.contains('audio')) {
                const audio = db.createObjectStore('audio', { keyPath: 'id' });
                audio.createIndex('packId', 'packId', { unique: false });
            }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
    });
}

function idbRequest(req) {
    return new Promise(function (resolve, reject) {
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
    });
}

function audioRecordId(packId, cardId, side) {
    return packId + '::' + cardId + '::' + side;
}

function basename(path) {
    return String(path || '').replace(/^.*[\\/]/, '').trim();
}

async function listPersonalPacks(modeId) {
    const db = await openFlashDb();
    const tx = db.transaction('packs', 'readonly');
    const store = tx.objectStore('packs');
    const all = await idbRequest(store.getAll());
    db.close();
    const packs = all || [];
    if (!modeId) return packs;
    return packs.filter(function (pack) { return pack.mode === modeId; });
}

async function getPersonalPack(packId) {
    const db = await openFlashDb();
    const tx = db.transaction('packs', 'readonly');
    const pack = await idbRequest(tx.objectStore('packs').get(packId));
    db.close();
    return pack || null;
}

async function deletePersonalPack(packId) {
    const db = await openFlashDb();
    const tx = db.transaction(['packs', 'audio'], 'readwrite');
    tx.objectStore('packs').delete(packId);
    const index = tx.objectStore('audio').index('packId');
    const records = await idbRequest(index.getAll(packId));
    (records || []).forEach(function (record) {
        tx.objectStore('audio').delete(record.id);
    });
    await new Promise(function (resolve, reject) {
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error); };
    });
    db.close();
}

async function getPackAudioBlob(packId, cardId, side) {
    const db = await openFlashDb();
    const tx = db.transaction('audio', 'readonly');
    const record = await idbRequest(tx.objectStore('audio').get(audioRecordId(packId, cardId, side)));
    db.close();
    return record && record.blob ? record.blob : null;
}

function collectAudioRecords(pack, audioFilesByName) {
    const records = [];
    const files = audioFilesByName || {};
    const sections = pack.sections || {};
    Object.keys(sections).forEach(function (section) {
        (sections[section] || []).forEach(function (card) {
            if (!card.audio) return;
            ['q', 'a'].forEach(function (side) {
                const name = basename(card.audio[side]);
                if (!name) return;
                const blob = files[name] || files[card.audio[side]];
                if (!blob) return;
                records.push({
                    id: audioRecordId(pack.id, card.id, side),
                    packId: pack.id,
                    cardId: card.id,
                    side: side,
                    blob: blob
                });
            });
        });
    });
    return records;
}

async function writeAudioRecords(records) {
    if (!records.length) return;
    const db = await openFlashDb();
    const tx = db.transaction('audio', 'readwrite');
    records.forEach(function (record) {
        tx.objectStore('audio').put(record);
    });
    await new Promise(function (resolve, reject) {
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error); };
    });
    db.close();
}

async function savePackAudio(pack, audioFilesByName) {
    assignCardIdsToPack(pack);
    await writeAudioRecords(collectAudioRecords(pack, audioFilesByName));
}

async function savePersonalPack(pack, audioFilesByName) {
    assignCardIdsToPack(pack);
    pack.updatedAt = Date.now();
    if (!pack.createdAt) pack.createdAt = pack.updatedAt;
    const stored = clonePack(pack);
    delete stored.sourceType;
    delete stored.audioBase;
    const records = collectAudioRecords(pack, audioFilesByName);
    const db = await openFlashDb();
    const tx = db.transaction(['packs', 'audio'], 'readwrite');
    tx.objectStore('packs').put(stored);
    records.forEach(function (record) {
        tx.objectStore('audio').put(record);
    });
    await new Promise(function (resolve, reject) {
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error); };
    });
    db.close();
    return stored;
}
