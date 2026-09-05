const TEMPLATE_ALIASES = {
    section: ['section', 'category', 'topic'],
    question: ['question', 'q'],
    answer: ['answer', 'a'],
    hint: ['hint'],
    audio_q: ['audio_q', 'audioq', 'question_audio'],
    audio_a: ['audio_a', 'audioa', 'answer_audio']
};

function normalizeHeaderName(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, '_');
}

function mapTemplateHeaders(headers) {
    const normalized = headers.map(normalizeHeaderName);
    const map = {};
    Object.keys(TEMPLATE_ALIASES).forEach(function (field) {
        const aliases = TEMPLATE_ALIASES[field];
        const index = normalized.findIndex(function (header) {
            return aliases.indexOf(header) !== -1;
        });
        if (index !== -1) map[field] = headers[index];
    });
    return map;
}

function cellValue(record, header) {
    if (!header) return '';
    const value = record[header];
    return value == null ? '' : String(value).trim();
}

function validatePackShape(pack) {
    const errors = [];
    if (!pack || typeof pack !== 'object') {
        return ['File is not a pack object.'];
    }
    if (!pack.title) errors.push('Pack is missing a title.');
    if (!pack.mode) errors.push('Pack is missing a mode.');
    if (!pack.sections || typeof pack.sections !== 'object') {
        errors.push('Pack is missing sections.');
        return errors;
    }
    const names = Object.keys(pack.sections);
    if (!names.length) errors.push('Pack has no sections.');
    names.forEach(function (section) {
        const cards = pack.sections[section];
        if (!Array.isArray(cards) || !cards.length) {
            errors.push('Section "' + section + '" has no cards.');
            return;
        }
        cards.forEach(function (card, index) {
            if (!card || !String(card.q || '').trim() || !String(card.a || '').trim()) {
                errors.push('Section "' + section + '" card ' + (index + 1) + ' needs a question and answer.');
            }
        });
    });
    return errors;
}

function convertSheetToPack(parsed, formMeta) {
    const errors = [];
    const headers = parsed.headers || [];
    const records = parsed.records || [];
    const map = mapTemplateHeaders(headers);
    if (!map.section || !map.question || !map.answer) {
        errors.push('The header row must include section, question, and answer (see the template).');
        return { pack: null, errors: errors };
    }
    if (!records.length) {
        errors.push('The spreadsheet has a header row but no cards.');
        return { pack: null, errors: errors };
    }

    const sections = {};
    records.forEach(function (record) {
        const row = record.__row || '?';
        const section = cellValue(record, map.section);
        const question = cellValue(record, map.question);
        const answer = cellValue(record, map.answer);
        const hint = cellValue(record, map.hint);
        const audioQ = cellValue(record, map.audio_q);
        const audioA = cellValue(record, map.audio_a);
        if (!section || !question || !answer) {
            errors.push('Row ' + row + ' needs section, question, and answer.');
            return;
        }
        if (!sections[section]) sections[section] = [];
        const card = { q: question, a: answer, hint: hint };
        if (audioQ || audioA) {
            card.audio = {};
            if (audioQ) card.audio.q = audioQ;
            if (audioA) card.audio.a = audioA;
        }
        sections[section].push(card);
    });

    if (errors.length) {
        return { pack: null, errors: errors };
    }

    const sheetMeta = parsed.meta || {};
    const meta = formMeta || {};
    const title = (meta.title || sheetMeta.title || 'Imported pack').trim();
    const mode = (meta.mode || sheetMeta.mode || 'trivia').trim();
    const author = (meta.author || sheetMeta.author || '').trim();
    const description = (meta.description || sheetMeta.description || '').trim();
    if (errors.length) {
        return { pack: null, errors: errors };
    }

    const pack = {
        id: slugifyPackId(title),
        title: title,
        mode: mode,
        version: '1.0.0',
        author: author,
        source: description || author || title,
        description: description,
        sections: sections
    };
    return { pack: pack, errors: [] };
}

function normalizeImportedPack(raw, formMeta) {
    const meta = formMeta || {};
    const pack = clonePack(raw);
    pack.title = (meta.title || pack.title || '').trim();
    pack.mode = (meta.mode || pack.mode || '').trim();
    pack.author = (meta.author || pack.author || '').trim();
    pack.description = (meta.description || pack.description || '').trim();
    pack.source = pack.source || pack.author || pack.title;
    pack.version = pack.version || '1.0.0';
    if (!pack.id) pack.id = slugifyPackId(pack.title || 'pack');
    const errors = validatePackShape(pack);
    return { pack: errors.length ? null : pack, errors: errors };
}
