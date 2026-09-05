let currentCardAudio = null;
let currentCardObjectUrl = null;

function stopCardAudio() {
    if (currentCardAudio) {
        currentCardAudio.pause();
        currentCardAudio.src = '';
        currentCardAudio = null;
    }
    if (currentCardObjectUrl) {
        URL.revokeObjectURL(currentCardObjectUrl);
        currentCardObjectUrl = null;
    }
}

function cardHasAudio(card, side) {
    return !!(card && card.audio && card.audio[side]);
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
    stopCardAudio();
    const url = await resolveCardAudioUrl(card, side);
    if (!url) return;
    const audio = new Audio(url);
    currentCardAudio = audio;
    try {
        await audio.play();
    } catch (e) {}
}

async function playCurrentCardAudio(side) {
    const card = typeof getCurrentCard === 'function' ? getCurrentCard() : null;
    if (!card) return;
    await playCardAudio(card, side);
}
