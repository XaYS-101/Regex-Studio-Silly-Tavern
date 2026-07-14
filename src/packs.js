// Pack data & logic — no DOM. Bundled pack registry with a lazy loader,
// pack schema normalization, template→script conversion, the online catalog
// fetcher, and import-format detection. Pack bodies live only in module
// memory for the session; nothing heavy is written to settings.

import { LOG } from './util.js';
import { regexEnums, newUuid } from './st-bridge.js';
import { getSettings, save } from './state.js';

export const PACK_TYPE = 'RegexStudioPack';
export const CATALOG_TYPE = 'RegexStudioCatalog';

// Bundled pack ids — one JSON per id under RegexStudio/packs/.
export const BUNDLED = ['core-cleanup', 'formatting', 'rpg-visuals', 'immersive-visuals', 'token-saving'];

const bundledCache = new Map();
let onlineIndexCache = null;
const onlinePackCache = new Map();

// --- normalization ----------------------------------------------------------

const PLACEMENT_NAMES = ['USER_INPUT', 'AI_OUTPUT', 'SLASH_COMMAND', 'WORLD_INFO', 'REASONING'];
const SUBSTITUTE_NAMES = ['NONE', 'RAW', 'ESCAPED'];

function normalizeTemplate(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.findRegex !== 'string') return null;
    return {
        key: typeof raw.key === 'string' ? raw.key : '',
        group: typeof raw.group === 'string' ? raw.group : 'custom',
        tags: Array.isArray(raw.tags) ? raw.tags.filter(t => typeof t === 'string') : [],
        name: raw.name ?? '',
        desc: raw.desc ?? '',
        findRegex: raw.findRegex,
        replaceString: typeof raw.replaceString === 'string' ? raw.replaceString : '',
        trimStrings: Array.isArray(raw.trimStrings) ? raw.trimStrings.filter(t => typeof t === 'string') : [],
        placement: Array.isArray(raw.placement)
            ? raw.placement.filter(p => PLACEMENT_NAMES.includes(p))
            : ['AI_OUTPUT'],
        markdownOnly: !!raw.markdownOnly,
        promptOnly: !!raw.promptOnly,
        runOnEdit: !!raw.runOnEdit,
        disabled: !!raw.disabled,
        substitute: SUBSTITUTE_NAMES.includes(raw.substitute) ? raw.substitute : 'NONE',
        minDepth: Number.isFinite(raw.minDepth) ? raw.minDepth : null,
        maxDepth: Number.isFinite(raw.maxDepth) ? raw.maxDepth : null,
    };
}

export function normalizePack(raw) {
    if (!raw || raw._type !== PACK_TYPE || !Array.isArray(raw.templates)) {
        throw new Error('not a RegexStudioPack');
    }
    return {
        id: String(raw.id ?? ''),
        name: raw.name ?? '',
        desc: raw.desc ?? '',
        author: typeof raw.author === 'string' ? raw.author : '',
        templates: raw.templates.map(normalizeTemplate).filter(Boolean),
    };
}

/** Localized text from a plain string or an {en,ru} object. */
export function packText(value, lang) {
    if (typeof value === 'string') return value;
    return value?.[lang] ?? value?.en ?? value?.ru ?? '';
}

// --- template → ST script ---------------------------------------------------

export function templateToScript(template, name) {
    const enums = regexEnums();
    return {
        id: newUuid(),
        scriptName: String(name ?? ''),
        findRegex: template.findRegex,
        replaceString: template.replaceString ?? '',
        trimStrings: [...(template.trimStrings ?? [])],
        placement: (template.placement ?? ['AI_OUTPUT'])
            .map(p => enums.placement[p])
            .filter(v => v !== undefined),
        disabled: !!template.disabled,
        markdownOnly: !!template.markdownOnly,
        promptOnly: !!template.promptOnly,
        runOnEdit: !!template.runOnEdit,
        substituteRegex: enums.substituteMode[template.substitute] ?? enums.substituteMode.NONE,
        minDepth: template.minDepth ?? null,
        maxDepth: template.maxDepth ?? null,
    };
}

// --- bundled packs (lazy) -----------------------------------------------------

export async function loadBundledPack(id) {
    if (bundledCache.has(id)) return bundledCache.get(id);
    try {
        const url = new URL(`../packs/${id}.json`, import.meta.url);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const pack = normalizePack(await response.json());
        bundledCache.set(id, pack);
        return pack;
    } catch (err) {
        console.error(LOG, `bundled pack "${id}" failed to load`, err);
        bundledCache.set(id, null);
        return null;
    }
}

export async function loadAllBundledPacks() {
    const packs = await Promise.all(BUNDLED.map(loadBundledPack));
    return packs.filter(Boolean);
}

// --- online catalog -----------------------------------------------------------

export async function fetchOnlineIndex(force = false) {
    if (onlineIndexCache && !force) return onlineIndexCache;
    const s = getSettings();
    const headers = {};
    if (s.catalog.etag && !force) headers['If-None-Match'] = s.catalog.etag;
    const response = await fetch(s.catalog.indexUrl, { headers });
    if (response.status === 304 && onlineIndexCache) return onlineIndexCache;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data?._type !== CATALOG_TYPE || !Array.isArray(data.packs)) {
        throw new Error('not a RegexStudioCatalog');
    }
    onlineIndexCache = data.packs.filter(p => p && typeof p.file === 'string' && typeof p.id === 'string');
    s.catalog.etag = response.headers.get('etag') ?? s.catalog.etag;
    s.catalog.fetchedTs = Date.now();
    save();
    return onlineIndexCache;
}

export async function fetchOnlinePack(entry) {
    if (onlinePackCache.has(entry.id)) return onlinePackCache.get(entry.id);
    const s = getSettings();
    const base = new URL(s.catalog.indexUrl);
    const url = new URL(entry.file, base);
    if (url.origin !== base.origin) throw new Error('pack URL crosses origins');
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const pack = normalizePack(await response.json());
    onlinePackCache.set(entry.id, pack);
    return pack;
}

// --- import format detection ---------------------------------------------------

/**
 * Classify a parsed JSON import.
 * @returns {{kind: 'pack'|'studio'|'native-list'|'native-script', data: any}}
 */
export function detectImport(data) {
    if (data && data._type === PACK_TYPE) return { kind: 'pack', data };
    if (data && data._type === 'RegexStudio') return { kind: 'studio', data };
    if (Array.isArray(data)) return { kind: 'native-list', data };
    if (data && typeof data === 'object' && typeof data.scriptName === 'string' && data.scriptName.length) {
        return { kind: 'native-script', data };
    }
    throw new Error('unrecognized import format');
}

/** Native-import tolerance: only scriptName is required; ids are always
 * regenerated; everything else gets safe defaults. Mirrors ST's own importer. */
export function nativeToScript(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.scriptName !== 'string' || !raw.scriptName) {
        return null;
    }
    const enums = regexEnums();
    const placementValues = new Set(Object.values(enums.placement));
    return {
        id: newUuid(),
        scriptName: raw.scriptName,
        findRegex: typeof raw.findRegex === 'string' ? raw.findRegex : '',
        replaceString: typeof raw.replaceString === 'string' ? raw.replaceString : '',
        trimStrings: Array.isArray(raw.trimStrings) ? raw.trimStrings.filter(t => typeof t === 'string') : [],
        placement: Array.isArray(raw.placement)
            ? raw.placement.map(Number).filter(v => placementValues.has(v))
            : [enums.placement.AI_OUTPUT],
        disabled: !!raw.disabled,
        markdownOnly: !!raw.markdownOnly,
        promptOnly: !!raw.promptOnly,
        runOnEdit: !!raw.runOnEdit,
        substituteRegex: Number.isFinite(Number(raw.substituteRegex))
            && Object.values(enums.substituteMode).includes(Number(raw.substituteRegex))
            ? Number(raw.substituteRegex)
            : enums.substituteMode.NONE,
        minDepth: Number.isFinite(raw.minDepth) ? raw.minDepth : null,
        maxDepth: Number.isFinite(raw.maxDepth) ? raw.maxDepth : null,
    };
}

/** Convert an ST script back into our portable template shape (for "save to
 * My templates" from an existing script). */
export function scriptToTemplate(script, name, desc) {
    const enums = regexEnums();
    const placementNames = Object.entries(enums.placement)
        .filter(([, value]) => (script.placement ?? []).includes(value))
        .map(([key]) => key);
    const substituteName = Object.entries(enums.substituteMode)
        .find(([, value]) => value === script.substituteRegex)?.[0] ?? 'NONE';
    return {
        key: '',
        group: 'custom',
        tags: [],
        name: name ?? script.scriptName ?? '',
        desc: desc ?? '',
        findRegex: script.findRegex ?? '',
        replaceString: script.replaceString ?? '',
        trimStrings: [...(script.trimStrings ?? [])],
        placement: placementNames.length ? placementNames : ['AI_OUTPUT'],
        markdownOnly: !!script.markdownOnly,
        promptOnly: !!script.promptOnly,
        runOnEdit: !!script.runOnEdit,
        disabled: false,
        substitute: substituteName,
        minDepth: script.minDepth ?? null,
        maxDepth: script.maxDepth ?? null,
    };
}
