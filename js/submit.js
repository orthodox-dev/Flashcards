const SUBMIT_MAIL = 'mailto:?subject=' + encodeURIComponent('Flashcard pack submission') +
    '&body=' + encodeURIComponent(
        'Please attach the downloaded pack.json (and any audio files).\n\nTitle:\nMode:\nAuthor:\nNotes:\n'
    );
const SUBMIT_GITHUB = 'https://github.com/orthodox-dev/Flashcards/issues/new?title=' +
    encodeURIComponent('Pack submission') +
    '&body=' + encodeURIComponent(
        'Paste or attach pack.json after converting it on the Submit page.\n\nTitle:\nMode:\nAuthor:\nDescription:\n'
    );

let submitPack = null;

function setSubmitStatus(message, isError) {
    const el = document.getElementById('submit-status');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('hub-error', !!isError);
}

function submitMeta() {
    return {
        title: (document.getElementById('submit-title') || {}).value || '',
        mode: (document.getElementById('submit-mode') || {}).value || '',
        author: (document.getElementById('submit-author') || {}).value || '',
        description: (document.getElementById('submit-description') || {}).value || ''
    };
}

function downloadPackJson(pack) {
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (pack.id || 'pack') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function previewSubmitPack(pack) {
    const el = document.getElementById('submit-preview');
    const actions = document.getElementById('submit-actions');
    if (!el) return;
    if (!pack) {
        el.innerHTML = '';
        if (actions) actions.classList.add('hidden');
        return;
    }
    el.innerHTML = '<p class="text-slate-300"><span class="font-semibold text-white">' +
        pack.title + '</span> · ' + countPackCards(pack) + ' cards · mode ' + pack.mode + '</p>';
    if (actions) actions.classList.remove('hidden');
}

async function handleSubmitParsed(parsed) {
    const meta = submitMeta();
    if (!String(meta.title || '').trim() || !String(meta.mode || '').trim()) {
        submitPack = null;
        previewSubmitPack(null);
        setSubmitStatus('Add a title and mode before converting.', true);
        return;
    }
    const result = parsed.kind === 'pack'
        ? normalizeImportedPack(parsed.pack, meta)
        : convertSheetToPack(parsed, meta);
    if (result.errors.length) {
        submitPack = null;
        previewSubmitPack(null);
        setSubmitStatus(result.errors.join(' '), true);
        return;
    }
    submitPack = result.pack;
    previewSubmitPack(submitPack);
    setSubmitStatus('Pack is valid. Download pack.json, then email it or open a GitHub issue.', false);
}

async function fillSubmitModes() {
    const select = document.getElementById('submit-mode');
    if (!select) return;
    const catalog = await loadCatalog();
    select.innerHTML = '<option value="">Choose a mode</option>';
    flattenCatalogModes(catalog.modes || []).forEach(function (item) {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.label;
        select.appendChild(option);
    });
    const other = document.createElement('option');
    other.value = 'other';
    other.textContent = 'Other (describe in notes)';
    select.appendChild(other);
}

window.addEventListener('DOMContentLoaded', function () {
    fillSubmitModes().catch(function (err) {
        setSubmitStatus(err.message, true);
    });
    const fileInput = document.getElementById('submit-file');
    if (fileInput) {
        fileInput.addEventListener('change', function () {
            if (!fileInput.files || !fileInput.files[0]) return;
            parseSpreadsheetFile(fileInput.files[0])
                .then(handleSubmitParsed)
                .catch(function (err) { setSubmitStatus(err.message, true); });
        });
    }
    const urlBtn = document.getElementById('submit-url-btn');
    if (urlBtn) {
        urlBtn.addEventListener('click', function () {
            const url = ((document.getElementById('submit-sheet-url') || {}).value || '').trim();
            if (!url) {
                setSubmitStatus('Paste a published Google Sheet CSV URL.', true);
                return;
            }
            parsePublishedCsvUrl(url)
                .then(handleSubmitParsed)
                .catch(function (err) { setSubmitStatus(err.message, true); });
        });
    }
    const downloadBtn = document.getElementById('submit-download-btn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', function () {
            if (!submitPack) return;
            downloadPackJson(submitPack);
        });
    }
    const mailBtn = document.getElementById('submit-mail-btn');
    if (mailBtn) mailBtn.href = SUBMIT_MAIL;
    const ghBtn = document.getElementById('submit-github-btn');
    if (ghBtn) ghBtn.href = SUBMIT_GITHUB;
});
