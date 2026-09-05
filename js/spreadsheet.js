function parseCsvText(text) {
    const input = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < input.length; i++) {
        const c = input[i];
        const next = input[i + 1];
        if (inQuotes) {
            if (c === '"' && next === '"') {
                cell += '"';
                i++;
            } else if (c === '"') {
                inQuotes = false;
            } else {
                cell += c;
            }
        } else if (c === '"') {
            inQuotes = true;
        } else if (c === ',') {
            row.push(cell);
            cell = '';
        } else if (c === '\n') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
        } else if (c !== '\r') {
            cell += c;
        }
    }
    if (cell.length || row.length) {
        row.push(cell);
        rows.push(row);
    }
    return rows.filter(function (r) {
        return r.some(function (value) { return String(value).trim() !== ''; });
    });
}

function rowsToObjects(rows) {
    if (!rows.length) return { headers: [], records: [] };
    const headers = rows[0].map(function (h) { return String(h || '').trim(); });
    const records = [];
    for (let i = 1; i < rows.length; i++) {
        const record = {};
        headers.forEach(function (header, index) {
            record[header] = rows[i][index] != null ? String(rows[i][index]) : '';
        });
        records.push(record);
        record.__row = i + 1;
    }
    return { headers: headers, records: records };
}

function sheetToRows(sheet) {
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
    return data.map(function (row) {
        return row.map(function (cell) { return cell == null ? '' : String(cell); });
    });
}

function parseXlsxArrayBuffer(buffer) {
    if (typeof XLSX === 'undefined') {
        throw new Error('Excel support is not loaded.');
    }
    const workbook = XLSX.read(buffer, { type: 'array' });
    const cardsName = workbook.SheetNames.find(function (name) {
        return String(name).trim().toLowerCase() === 'cards';
    }) || workbook.SheetNames[0];
    if (!cardsName) {
        throw new Error('The spreadsheet has no sheets.');
    }
    const cards = rowsToObjects(sheetToRows(workbook.Sheets[cardsName]));
    let meta = {};
    const metaName = workbook.SheetNames.find(function (name) {
        return String(name).trim().toLowerCase() === 'meta';
    });
    if (metaName) {
        const metaRows = sheetToRows(workbook.Sheets[metaName]);
        metaRows.slice(1).forEach(function (row) {
            const key = String(row[0] || '').trim().toLowerCase();
            const value = row[1] != null ? String(row[1]).trim() : '';
            if (key) meta[key] = value;
        });
    }
    return { headers: cards.headers, records: cards.records, meta: meta };
}

async function parseSpreadsheetFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.json')) {
        const text = await file.text();
        return { kind: 'pack', pack: JSON.parse(text) };
    }
    if (name.endsWith('.csv') || file.type === 'text/csv') {
        const parsed = rowsToObjects(parseCsvText(await file.text()));
        return { kind: 'sheet', headers: parsed.headers, records: parsed.records, meta: {} };
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const parsed = parseXlsxArrayBuffer(buffer);
        return { kind: 'sheet', headers: parsed.headers, records: parsed.records, meta: parsed.meta };
    }
    throw new Error('Use a .csv, .xlsx, or pack.json file.');
}

async function parsePublishedCsvUrl(url) {
    const res = await fetch(url);
    if (!res.ok) {
        throw new Error('Could not fetch that URL. Publish the sheet as CSV, or download the file instead.');
    }
    const parsed = rowsToObjects(parseCsvText(await res.text()));
    return { kind: 'sheet', headers: parsed.headers, records: parsed.records, meta: {} };
}
