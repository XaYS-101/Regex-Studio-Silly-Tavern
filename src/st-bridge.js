// The ONLY module that touches SillyTavern internals beyond the stable
// getContext() surface. Every deep import is individually guarded; everything
// else in the extension talks to ST through the functions exported here.

import { getContext } from '../../../../extensions.js';
import { LOG } from './util.js';

let engineMod = null;
let utilsMod = null;
let uuidCounter = 0;

export const caps = { regex: false };

export async function initBridge() {
    try {
        engineMod = await import('../../../../extensions/regex/engine.js');
    } catch (err) {
        console.error(LOG, 'regex engine import failed', err);
    }
    try {
        utilsMod = await import('../../../../utils.js');
    } catch (err) {
        console.error(LOG, 'utils import failed', err);
    }
    caps.regex = typeof engineMod?.getScriptsByType === 'function'
        && typeof engineMod?.saveScriptsByType === 'function';
}

function ctx() {
    try {
        return getContext();
    } catch {
        return null;
    }
}

// --- selfWrite guard --------------------------------------------------------
// Our own saves echo back as SETTINGS_UPDATED (global ~1s after
// saveSettingsDebounced) or as character/preset POST side effects; sync
// handlers must not treat those echoes as external changes.

let selfWriteDepth = 0;

export function isSelfWrite() {
    return selfWriteDepth > 0;
}

function acquireGuard(releaseMs) {
    selfWriteDepth++;
    return () => setTimeout(() => { selfWriteDepth = Math.max(0, selfWriteDepth - 1); }, releaseMs);
}

// --- enums ------------------------------------------------------------------

export function scriptTypes() {
    return engineMod?.SCRIPT_TYPES ?? { GLOBAL: 0, SCOPED: 1, PRESET: 2 };
}

export function regexEnums() {
    return {
        SCRIPT_TYPES: scriptTypes(),
        placement: engineMod?.regex_placement
            ?? { USER_INPUT: 1, AI_OUTPUT: 2, SLASH_COMMAND: 3, WORLD_INFO: 5, REASONING: 6 },
        substituteMode: engineMod?.substitute_find_regex ?? { NONE: 0, RAW: 1, ESCAPED: 2 },
    };
}

// --- scripts CRUD -----------------------------------------------------------

export function listScripts(type) {
    if (!caps.regex) return [];
    try {
        return engineMod.getScriptsByType(type, { allowedOnly: false }) ?? [];
    } catch (err) {
        console.error(LOG, 'getScriptsByType failed', err);
        return [];
    }
}

/** Persist a scope's full script array. Global goes to settings.json; scoped
 * and preset saves are server POSTs (character card / preset file). */
export async function saveScripts(scripts, type) {
    if (!caps.regex) return false;
    const release = acquireGuard(type === scriptTypes().GLOBAL ? 1200 : 1000);
    try {
        await engineMod.saveScriptsByType(structuredClone(scripts), type);
        return true;
    } catch (err) {
        console.error(LOG, 'saveScriptsByType failed', err);
        return false;
    } finally {
        release();
    }
}

// --- scope availability -----------------------------------------------------

export function scopedContext() {
    const context = ctx();
    const characterId = context?.characterId;
    const inGroup = !!context?.groupId;
    const character = (!inGroup && characterId !== undefined)
        ? context?.characters?.[characterId]
        : null;
    return {
        ok: !!character,
        inGroup,
        character: character ?? null,
        name: character?.name ?? '',
        allowed: character ? isScopedAllowed(character) : false,
    };
}

export function presetContext() {
    let apiId = null;
    let presetName = null;
    try {
        apiId = engineMod?.getCurrentPresetAPI?.() ?? null;
        presetName = engineMod?.getCurrentPresetName?.() ?? null;
    } catch (err) {
        console.error(LOG, 'preset context probe failed', err);
    }
    const ok = !!apiId && !!presetName;
    return {
        ok,
        apiId: apiId ?? '',
        presetName: presetName ?? '',
        allowed: ok ? isPresetAllowed(apiId, presetName) : false,
    };
}

// --- allow gates ------------------------------------------------------------

export function isScopedAllowed(character) {
    try {
        return !!engineMod?.isScopedScriptsAllowed?.(character);
    } catch {
        return false;
    }
}

export function setScopedAllowed(character, allowed) {
    const release = acquireGuard(1200);
    try {
        if (allowed) engineMod?.allowScopedScripts?.(character);
        else engineMod?.disallowScopedScripts?.(character);
        return true;
    } catch (err) {
        console.error(LOG, 'scoped allow toggle failed', err);
        return false;
    } finally {
        release();
    }
}

export function isPresetAllowed(apiId, presetName) {
    try {
        return !!engineMod?.isPresetScriptsAllowed?.(apiId, presetName);
    } catch {
        return false;
    }
}

export function setPresetAllowed(apiId, presetName, allowed) {
    const release = acquireGuard(1200);
    try {
        if (allowed) engineMod?.allowPresetScripts?.(apiId, presetName);
        else engineMod?.disallowPresetScripts?.(apiId, presetName);
        return true;
    } catch (err) {
        console.error(LOG, 'preset allow toggle failed', err);
        return false;
    } finally {
        release();
    }
}

// --- regex helpers ----------------------------------------------------------

/** Run a script through ST's own engine — the ground truth for the tester. */
export function runRegex(script, sample) {
    try {
        return engineMod.runRegexScript(structuredClone(script), sample);
    } catch (err) {
        console.error(LOG, 'runRegexScript failed', err);
        return sample;
    }
}

/** Parse a "/pattern/flags" string; undefined = invalid. */
export function parseRegex(input) {
    try {
        return utilsMod?.regexFromString ? utilsMod.regexFromString(input) : new RegExp(input);
    } catch {
        return undefined;
    }
}

export function newUuid() {
    try {
        if (typeof utilsMod?.uuidv4 === 'function') return utilsMod.uuidv4();
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    } catch {
        // fall through to the counter
    }
    uuidCounter += 1;
    return `rs-${uuidCounter}-${performance.now().toString(36)}`;
}

// --- events -----------------------------------------------------------------

/** Subscribe to ST events; returns a single unsubscribe function. */
export function subscribe(eventNames, handler) {
    const context = ctx();
    const source = context?.eventSource;
    const types = context?.eventTypes ?? context?.event_types;
    if (!source || !types) return () => {};
    const attached = [];
    for (const name of eventNames) {
        const ev = types[name];
        if (!ev) continue;
        source.on(ev, handler);
        attached.push(ev);
    }
    return () => {
        for (const ev of attached) {
            try {
                source.removeListener?.(ev, handler);
            } catch {
                // listener already gone
            }
        }
    };
}
