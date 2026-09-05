let lastImportedPack = null;
let lastAudioFiles = {};
let lastParsed = null;

function formMetaFrom(prefix) {
    return {
        title: (document.getElementById(prefix + '-title') || {}).value || '',
        mode: (document.getElementById(prefix + '-mode') || {}).value || '',
        author: (document.getElementById(prefix + '-author') || {}).value || '',
        description: (document.getElementById(prefix + '-description') || {}).value || ''
    };
}

function setStatus(id, message, isError) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('hub-error', !!isError);
}

function collectAudioFiles(input) {
    const map = {};
    if (!input || !input.files) return map;
    Array.prototype.forEach.call(input.files, function (file) {
        map[file.name] = file;
    });
    return map;
}

function fillMetaIfEmpty(meta) {
    const title = document.getElementById('import-title');
    const mode = document.getElementById('import-mode');
    const author = document.getElementById('import-author');
    const description = document.getElementById('import-description');
    if (title && !title.value && meta.title) title.value = meta.title;
    if (mode && !mode.value && meta.mode) mode.value = meta.mode;
    if (author && !author.value && meta.author) author.value = meta.author;
    if (description && !description.value && meta.description) description.value = meta.description;
}

function previewPack(pack) {
    const preview = document.getElementById('import-preview');
    const actions = document.getElementById('import-actions');
    if (!preview) return;
    if (!pack) {
        preview.innerHTML = '';
        if (actions) actions.classList.add('hidden');
        return;
    }
    const sections = Object.keys(pack.sections);
    const count = countPackCards(pack);
    let html = '<p class="text-slate-300 mb-3"><span class="font-semibold text-white">' +
        pack.title + '</span> · ' + count + ' cards · ' + sections.length + ' categories</p>';
    html += '<div class="section-cards-scroll">';
    sections.forEach(function (section) {
        html += '<div class="section-card selected" style="cursor:default">';
        html += '<div class="section-card-body"><div class="section-card-name">' + section + '</div>';
        html += '<span class="section-card-count">' + pack.sections[section].length + '</span></div></div>';
    });
    html += '</div>';
    preview.innerHTML = html;
    if (actions) actions.classList.remove('hidden');
}

function resultFromParsed(parsed) {
    const meta = formMetaFrom('import');
    if (parsed.kind === 'pack') {
        return normalizeImportedPack(parsed.pack, meta);
    }
    fillMetaIfEmpty(parsed.meta || {});
    return convertSheetToPack(parsed, formMetaFrom('import'));
}

async function handleImportSource(parsed) {
    lastParsed = parsed;
    lastAudioFiles = collectAudioFiles(document.getElementById('import-audio'));
    const result = resultFromParsed(parsed);
    if (result.errors.length) {
        lastImportedPack = null;
        previewPack(null);
        setStatus('import-status', result.errors.join(' '), true);
        return;
    }
    lastImportedPack = result.pack;
    previewPack(lastImportedPack);
    setStatus('import-status', 'Ready: ' + countPackCards(lastImportedPack) + ' cards. Use once or save to this device.', false);
}

async function importFromFile(file) {
    setStatus('import-status', 'Reading file…', false);
    const parsed = await parseSpreadsheetFile(file);
    await handleImportSource(parsed);
}

async function importFromUrl() {
    const url = ((document.getElementById('import-sheet-url') || {}).value || '').trim();
    if (!url) {
        setStatus('import-status', 'Paste a published Google Sheet CSV URL.', true);
        return;
    }
    setStatus('import-status', 'Fetching sheet…', false);
    const parsed = await parsePublishedCsvUrl(url);
    await handleImportSource(parsed);
}

async function useImportedOnce() {
    if (!lastImportedPack) return;
    assignCardIdsToPack(lastImportedPack);
    await savePackAudio(lastImportedPack, lastAudioFiles);
    saveOneshotPack(lastImportedPack);
    window.location.href = 'play.html?source=oneshot';
}

async function saveImportedToLibrary() {
    if (!lastImportedPack) return;
    const saved = await savePersonalPack(lastImportedPack, lastAudioFiles);
    window.location.href = 'play.html?source=personal&mode=' +
        encodeURIComponent(saved.mode) + '&pack=' + encodeURIComponent(saved.id);
}

async function fillImportModes() {
    const select = document.getElementById('import-mode');
    if (!select) return;
    const catalog = await loadCatalog();
    select.innerHTML = '<option value="">Choose a mode</option>';
    flattenCatalogModes(catalog.modes || []).forEach(function (item) {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.label;
        select.appendChild(option);
    });
    const params = new URLSearchParams(window.location.search);
    const preset = params.get('mode');
    if (preset) select.value = preset;
    if (lastParsed) {
        await handleImportSource(lastParsed);
    }
}

window.addEventListener('DOMContentLoaded', function () {
    fillImportModes().catch(function (err) {
        setStatus('import-status', err.message, true);
    });
    const fileInput = document.getElementById('import-file');
    if (fileInput) {
        fileInput.addEventListener('change', function () {
            if (fileInput.files && fileInput.files[0]) {
                importFromFile(fileInput.files[0]).catch(function (err) {
                    setStatus('import-status', err.message, true);
                });
            }
        });
    }
    const urlBtn = document.getElementById('import-url-btn');
    if (urlBtn) {
        urlBtn.addEventListener('click', function () {
            importFromUrl().catch(function (err) {
                setStatus('import-status', err.message, true);
            });
        });
    }
    const onceBtn = document.getElementById('import-once-btn');
    if (onceBtn) onceBtn.addEventListener('click', function () {
        useImportedOnce().catch(function (err) {
            setStatus('import-status', err.message, true);
        });
    });
    const saveBtn = document.getElementById('import-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', function () {
        saveImportedToLibrary().catch(function (err) {
            setStatus('import-status', err.message, true);
        });
    });
    ['import-title', 'import-mode', 'import-author', 'import-description', 'import-audio'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', function () {
            if (!lastParsed) return;
            handleImportSource(lastParsed).catch(function (err) {
                setStatus('import-status', err.message, true);
            });
        });
    });
});
