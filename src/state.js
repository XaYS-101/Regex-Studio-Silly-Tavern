// Extension settings: defaults, soft migration, My-templates CRUD and
// export/import of the extension's own data. ST's regex scripts themselves are
// NOT stored here — ST owns them; this module only keeps Regex Studio's data.

import { saveSettingsDebounced } from '../../../../../script.js';
import { extension_settings } from '../../../../extensions.js';

export const MODULE = 'RegexStudio';

export const DEFAULTS = {
    schemaVersion: 1,
    language: 'ru',
    ui: {
        lastTab: 'scripts',
        lastScope: 'global',
        autoAllowOnSave: true,
        confirmDelete: true,
        testerSample: '',
    },
    // User's own saved templates (template shape: script fields minus id, plus
    // name/desc that may be plain strings or {en,ru} objects).
    myTemplates: [],
    // Online catalog cache METADATA only — pack bodies are never persisted.
    catalog: {
        indexUrl: 'https://raw.githubusercontent.com/XaYS-101/Regex-Studio-Silly-Tavern/main/catalog/index.json',
        etag: null,
        fetchedTs: 0,
    },
    _seq: { myTpl: 0 },
};

export function getSettings() {
    if (!extension_settings[MODULE]) {
        extension_settings[MODULE] = structuredClone(DEFAULTS);
    }
    const s = extension_settings[MODULE];
    for (const [key, value] of Object.entries(DEFAULTS)) {
        if (s[key] === undefined) s[key] = structuredClone(value);
    }
    for (const [key, value] of Object.entries(DEFAULTS.ui)) {
        if (s.ui[key] === undefined) s.ui[key] = structuredClone(value);
    }
    for (const [key, value] of Object.entries(DEFAULTS.catalog)) {
        if (s.catalog[key] === undefined) s.catalog[key] = structuredClone(value);
    }
    for (const [key, value] of Object.entries(DEFAULTS._seq)) {
        if (s._seq[key] === undefined) s._seq[key] = value;
    }
    return s;
}

export function save() {
    saveSettingsDebounced();
}

// --- My templates -----------------------------------------------------------

export function listMyTemplates() {
    return getSettings().myTemplates;
}

export function addMyTemplate(template) {
    const s = getSettings();
    const entry = {
        ...structuredClone(template),
        id: `t${s._seq.myTpl++}`,
        createdTs: Date.now(),
    };
    s.myTemplates.push(entry);
    save();
    return entry;
}

export function updateMyTemplate(id, patch) {
    const entry = getSettings().myTemplates.find(tpl => tpl.id === id);
    if (!entry) return false;
    Object.assign(entry, patch);
    save();
    return true;
}

export function deleteMyTemplate(id) {
    const s = getSettings();
    const index = s.myTemplates.findIndex(tpl => tpl.id === id);
    if (index === -1) return false;
    s.myTemplates.splice(index, 1);
    save();
    return true;
}

// --- export / import of the extension's own data ------------------------------

export function buildExportPayload() {
    const s = getSettings();
    return {
        _type: MODULE,
        version: 1,
        exportedTs: Date.now(),
        language: s.language,
        ui: structuredClone(s.ui),
        myTemplates: structuredClone(s.myTemplates),
        catalog: { indexUrl: s.catalog.indexUrl },
    };
}

export function applyImportPayload(data) {
    if (!data || data._type !== MODULE || !Array.isArray(data.myTemplates)) {
        throw new Error('not a RegexStudio export');
    }
    const s = getSettings();
    if (['en', 'ru', 'auto'].includes(data.language)) s.language = data.language;
    if (data.ui && typeof data.ui === 'object') {
        for (const key of Object.keys(DEFAULTS.ui)) {
            if (data.ui[key] !== undefined) s.ui[key] = structuredClone(data.ui[key]);
        }
    }
    if (typeof data.catalog?.indexUrl === 'string' && data.catalog.indexUrl.startsWith('https://')) {
        s.catalog.indexUrl = data.catalog.indexUrl;
    }
    s.myTemplates = [];
    let maxSeq = s._seq.myTpl;
    for (const tpl of data.myTemplates) {
        if (!tpl || typeof tpl !== 'object' || typeof tpl.findRegex !== 'string') continue;
        const entry = structuredClone(tpl);
        if (typeof entry.id !== 'string') entry.id = `t${maxSeq}`;
        const numeric = Number(String(entry.id).replace(/^t/, ''));
        if (Number.isFinite(numeric)) maxSeq = Math.max(maxSeq, numeric + 1);
        s.myTemplates.push(entry);
    }
    s._seq.myTpl = maxSeq;
    save();
}

/** In-place reset preserving language, so open UIs keep their references and
 * the locale doesn't flip mid-action. ST's own regex scripts are untouched. */
export function resetAllData() {
    const s = getSettings();
    const language = s.language;
    for (const [key, value] of Object.entries(DEFAULTS)) {
        s[key] = structuredClone(value);
    }
    s.language = language;
    save();
}
