// Scripts tab: manager for all three scopes (global / character card /
// preset). Left column — three scope sections with lists; right column — the
// editor for the selected script with the live tester and cheatsheet.

import { callGenericPopup, POPUP_TYPE, POPUP_RESULT } from '../../../../popup.js';
import { t, localize, getLang } from './i18n.js';
import { LOG, escapeHtml, debounce, download, sanitizeFileName } from './util.js';
import {
    caps, regexEnums, scriptTypes, listScripts, saveScripts,
    scopedContext, presetContext, setScopedAllowed, setPresetAllowed,
    parseRegex, newUuid,
} from './st-bridge.js';
import { getSettings, addMyTemplate } from './state.js';
import { detectImport, nativeToScript, templateToScript, scriptToTemplate, packText } from './packs.js';
import { renderTester, renderCheatsheet, bindValidity } from './ui-widgets.js';

const toast = () => globalThis.toastr;

const PLACEMENTS = [
    { key: 'pl_user', field: 'USER_INPUT' },
    { key: 'pl_ai', field: 'AI_OUTPUT' },
    { key: 'pl_slash', field: 'SLASH_COMMAND' },
    { key: 'pl_wi', field: 'WORLD_INFO' },
    { key: 'pl_reason', field: 'REASONING' },
];

let selectedScope = null;
let selectedId = null;

/** Scope descriptors, computed fresh on each render. */
function scopeDefs() {
    const types = scriptTypes();
    const scoped = scopedContext();
    const preset = presetContext();
    return [
        {
            key: 'global', type: types.GLOBAL, labelKey: 'scope_global',
            ok: true, sub: '', allow: null,
        },
        {
            key: 'scoped', type: types.SCOPED, labelKey: 'scope_scoped',
            ok: scoped.ok, sub: scoped.name,
            noteKey: scoped.inGroup ? 'scoped_group_note' : 'scoped_none_note',
            allow: scoped.ok ? {
                value: scoped.allowed,
                set: (v) => setScopedAllowed(scoped.character, v),
            } : null,
        },
        {
            key: 'preset', type: types.PRESET, labelKey: 'scope_preset',
            ok: preset.ok, sub: preset.ok ? `${preset.apiId} / ${preset.presetName}` : '',
            noteKey: 'preset_none_note',
            allow: preset.ok ? {
                value: preset.allowed,
                set: (v) => setPresetAllowed(preset.apiId, preset.presetName, v),
            } : null,
        },
    ];
}

export async function renderScriptsTab(body, nav) {
    if (!caps.regex) {
        body.innerHTML = `<div class="rs-note rs-note-warn" data-rs-i18n="rx_unavailable"></div>`;
        localize(body);
        return;
    }

    const defs = scopeDefs();
    // Working copies per scope; ST arrays are re-read on every tab render.
    const data = {};
    for (const def of defs) {
        data[def.key] = def.ok ? structuredClone(listScripts(def.type) ?? []) : [];
        for (const script of data[def.key]) {
            if (!script.id) script.id = newUuid();
        }
    }
    if (!selectedScope || !defs.find(d => d.key === selectedScope)?.ok
        || !data[selectedScope]?.some(s => s.id === selectedId)) {
        const first = defs.find(d => d.ok && data[d.key].length);
        selectedScope = first?.key ?? 'global';
        selectedId = first ? data[first.key][0].id : null;
    }

    body.innerHTML = `
        <div class="rs-scripts">
            <div class="rs-slist"></div>
            <div class="rs-editor"></div>
        </div>
        <input type="file" class="rs-import-file" accept=".json" hidden>
    `;
    const listHost = body.querySelector('.rs-slist');
    const editorHost = body.querySelector('.rs-editor');
    const importInput = body.querySelector('.rs-import-file');
    let importScope = null;

    const persistTimers = {};
    const persist = (scopeKey) => {
        const def = defs.find(d => d.key === scopeKey);
        if (!def) return;
        clearTimeout(persistTimers[scopeKey]);
        persistTimers[scopeKey] = setTimeout(async () => {
            const ok = await saveScripts(data[scopeKey], def.type);
            if (!ok) {
                toast()?.error(t('save_failed'));
                // Re-sync from the engine so the UI doesn't drift from reality.
                data[scopeKey] = structuredClone(listScripts(def.type) ?? []);
                renderSections();
                renderEditor();
            }
        }, 500);
    };

    const autoAllow = (def) => {
        if (!def.allow || def.allow.value || !getSettings().ui.autoAllowOnSave) return;
        def.allow.set(true);
        def.allow.value = true;
    };

    // ------------------------------------------------------------------ lists
    const renderSections = () => {
        listHost.textContent = '';
        for (const def of defs) {
            const section = document.createElement('div');
            section.className = 'rs-scope';
            const scripts = data[def.key];
            section.innerHTML = `
                <div class="rs-scope-head">
                    <b data-rs-i18n="${def.labelKey}"></b>
                    ${def.sub ? `<span class="rs-scope-sub" title="${escapeHtml(def.sub)}">${escapeHtml(def.sub)}</span>` : ''}
                    <span class="rs-badge">${scripts.length}</span>
                    ${def.allow ? `
                        <label class="checkbox_label rs-scope-allow">
                            <input type="checkbox" class="rs-allow-toggle" ${def.allow.value ? 'checked' : ''}>
                            <span data-rs-i18n="allow_toggle"></span>
                        </label>` : ''}
                </div>
            `;
            if (!def.ok) {
                section.insertAdjacentHTML('beforeend', `<div class="rs-note" data-rs-i18n="${def.noteKey}"></div>`);
                localize(section);
                listHost.appendChild(section);
                continue;
            }
            if (def.allow && !def.allow.value && scripts.length) {
                section.insertAdjacentHTML('beforeend', `<div class="rs-note rs-note-warn" data-rs-i18n="allow_off_note"></div>`);
            }
            section.insertAdjacentHTML('beforeend', `
                <div class="rs-scope-toolbar">
                    <div class="menu_button rs-btn rs-new" data-rs-i18n="[title]new_script"><i class="fa-solid fa-plus"></i></div>
                    <div class="menu_button rs-btn rs-import" data-rs-i18n="[title]import_here"><i class="fa-solid fa-file-import"></i></div>
                    <div class="menu_button rs-btn rs-export-all" data-rs-i18n="[title]export_all"><i class="fa-solid fa-file-export"></i></div>
                </div>
                <div class="rs-scope-items"></div>
            `);
            const items = section.querySelector('.rs-scope-items');
            if (!scripts.length) {
                items.innerHTML = `<div class="rs-empty rs-empty-small" data-rs-i18n="scope_empty"></div>`;
            }
            scripts.forEach((script, index) => {
                const row = document.createElement('div');
                row.className = 'rs-prow';
                if (def.key === selectedScope && script.id === selectedId) row.classList.add('rs-prow-selected');
                if (script.disabled) row.classList.add('rs-prow-disabled');
                const valid = !script.findRegex || parseRegex(script.findRegex) !== undefined;
                row.innerHTML = `
                    <input type="checkbox" class="rs-prow-toggle" ${script.disabled ? '' : 'checked'} data-rs-i18n="[title]toggle_enabled">
                    <span class="rs-prow-name">${escapeHtml(script.scriptName || script.id)}</span>
                    ${valid ? '' : `<span class="rs-badge rs-badge-warn" data-rs-i18n="[title]rx_invalid">!</span>`}
                    <div class="rs-prow-move">
                        <div class="menu_button rs-btn rs-move-up" ${index === 0 ? 'style="visibility:hidden"' : ''}><i class="fa-solid fa-chevron-up"></i></div>
                        <div class="menu_button rs-btn rs-move-down" ${index === scripts.length - 1 ? 'style="visibility:hidden"' : ''}><i class="fa-solid fa-chevron-down"></i></div>
                    </div>
                `;
                row.querySelector('.rs-prow-toggle').addEventListener('click', (e) => {
                    e.stopPropagation();
                    script.disabled = !e.target.checked;
                    row.classList.toggle('rs-prow-disabled', script.disabled);
                    autoAllow(def);
                    persist(def.key);
                });
                const move = (delta) => {
                    const target = index + delta;
                    if (target < 0 || target >= scripts.length) return;
                    [scripts[index], scripts[target]] = [scripts[target], scripts[index]];
                    persist(def.key);
                    renderSections();
                };
                row.querySelector('.rs-move-up').addEventListener('click', (e) => { e.stopPropagation(); move(-1); });
                row.querySelector('.rs-move-down').addEventListener('click', (e) => { e.stopPropagation(); move(1); });
                row.addEventListener('click', () => {
                    selectedScope = def.key;
                    selectedId = script.id;
                    getSettings().ui.lastScope = def.key;
                    renderSections();
                    renderEditor();
                });
                items.appendChild(row);
            });

            section.querySelector('.rs-new').addEventListener('click', async () => {
                const name = await callGenericPopup(t('script_name'), POPUP_TYPE.INPUT ?? 3, '');
                if (!name || typeof name !== 'string' || !name.trim()) return;
                const enums = regexEnums();
                const script = {
                    id: newUuid(),
                    scriptName: name.trim(),
                    findRegex: '',
                    replaceString: '',
                    trimStrings: [],
                    placement: [enums.placement.AI_OUTPUT],
                    disabled: false,
                    markdownOnly: false,
                    promptOnly: false,
                    runOnEdit: false,
                    substituteRegex: enums.substituteMode.NONE,
                    minDepth: null,
                    maxDepth: null,
                };
                data[def.key].push(script);
                selectedScope = def.key;
                selectedId = script.id;
                autoAllow(def);
                persist(def.key);
                renderSections();
                renderEditor();
            });
            section.querySelector('.rs-import').addEventListener('click', () => {
                importScope = def.key;
                importInput.click();
            });
            section.querySelector('.rs-export-all').addEventListener('click', () => {
                if (!scripts.length) return;
                download(JSON.stringify(scripts, null, 4), `regex-scripts-${def.key}.json`);
            });
            localize(section);
            listHost.appendChild(section);
        }
    };

    importInput.addEventListener('change', async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        const def = defs.find(d => d.key === importScope);
        if (!file || !def || !def.ok) return;
        try {
            const parsed = detectImport(JSON.parse(await file.text()));
            let incoming = [];
            if (parsed.kind === 'native-list') {
                incoming = parsed.data.map(nativeToScript).filter(Boolean);
            } else if (parsed.kind === 'native-script') {
                incoming = [nativeToScript(parsed.data)].filter(Boolean);
            } else if (parsed.kind === 'pack') {
                const lang = getLang();
                incoming = parsed.data.templates
                    .map(raw => raw && typeof raw.findRegex === 'string'
                        ? templateToScript(raw, packText(raw.name, lang) || raw.key || 'template')
                        : null)
                    .filter(Boolean);
            } else {
                toast()?.warning(t('import_use_settings'));
                return;
            }
            if (!incoming.length) throw new Error('nothing importable');
            data[def.key].push(...incoming);
            autoAllow(def);
            persist(def.key);
            renderSections();
            toast()?.success(t('import_scripts_ok', { n: incoming.length }));
        } catch (err) {
            console.error(LOG, 'script import failed', err);
            toast()?.error(t('import_bad'));
        }
    });

    listHost.addEventListener('change', (event) => {
        if (!event.target.classList.contains('rs-allow-toggle')) return;
        const head = event.target.closest('.rs-scope');
        const index = [...listHost.children].indexOf(head);
        const def = defs[index];
        if (!def?.allow) return;
        def.allow.set(event.target.checked);
        def.allow.value = event.target.checked;
        renderSections();
    });

    // ----------------------------------------------------------------- editor
    const renderEditor = () => {
        editorHost.textContent = '';
        const def = defs.find(d => d.key === selectedScope);
        const script = def ? data[def.key]?.find(s => s.id === selectedId) : null;
        if (!def || !script) {
            editorHost.innerHTML = `<div class="rs-empty" data-rs-i18n="select_script_hint"></div>`;
            localize(editorHost);
            renderCheatsheet(editorHost);
            return;
        }
        const enums = regexEnums();
        const wrap = document.createElement('div');
        wrap.className = 'rs-form';
        wrap.innerHTML = `
            <div class="rs-form-top">
                <input type="text" class="text_pole rs-f-name" data-rs-i18n="[placeholder]script_name" value="${escapeHtml(script.scriptName ?? '')}">
                <div class="menu_button rs-btn rs-act-dup" data-rs-i18n="[title]duplicate_script"><i class="fa-solid fa-clone"></i></div>
                <div class="menu_button rs-btn rs-act-export" data-rs-i18n="[title]export_script"><i class="fa-solid fa-file-export"></i></div>
                <div class="menu_button rs-btn rs-act-totpl" data-rs-i18n="[title]save_to_my"><i class="fa-solid fa-bookmark"></i></div>
                <div class="menu_button rs-btn rs-danger rs-act-delete" data-rs-i18n="[title]delete_script"><i class="fa-solid fa-trash"></i></div>
            </div>
            <label class="rs-fld-block">
                <span data-rs-i18n="rx_find"></span> <span class="rs-validity"></span>
                <input type="text" class="text_pole rs-f-find rs-mono" value="${escapeHtml(script.findRegex ?? '')}" placeholder="/pattern/flags">
            </label>
            <label class="rs-fld-block">
                <span data-rs-i18n="rx_replace"></span>
                <textarea class="text_pole rs-f-replace rs-mono" rows="2"></textarea>
                <small class="rs-muted" data-rs-i18n="rx_replace_hint"></small>
            </label>
            <label class="rs-fld-block">
                <span data-rs-i18n="rx_trim"></span>
                <textarea class="text_pole rs-f-trim rs-mono" rows="2"></textarea>
            </label>
            <div class="rs-fld-block">
                <span data-rs-i18n="rx_placement"></span>
                <div class="rs-checks">
                    ${PLACEMENTS.map(p => `
                        <label class="checkbox_label">
                            <input type="checkbox" class="rs-f-pl" data-value="${enums.placement[p.field]}"
                                ${Array.isArray(script.placement) && script.placement.includes(enums.placement[p.field]) ? 'checked' : ''}>
                            <span data-rs-i18n="${p.key}"></span>
                        </label>`).join('')}
                </div>
            </div>
            <div class="rs-checks">
                <label class="checkbox_label"><input type="checkbox" class="rs-f-flag" data-field="disabled" ${script.disabled ? 'checked' : ''}><span data-rs-i18n="rx_disabled"></span></label>
                <label class="checkbox_label"><input type="checkbox" class="rs-f-flag" data-field="markdownOnly" ${script.markdownOnly ? 'checked' : ''}><span data-rs-i18n="rx_md_only"></span></label>
                <label class="checkbox_label"><input type="checkbox" class="rs-f-flag" data-field="promptOnly" ${script.promptOnly ? 'checked' : ''}><span data-rs-i18n="rx_prompt_only"></span></label>
                <label class="checkbox_label"><input type="checkbox" class="rs-f-flag" data-field="runOnEdit" ${script.runOnEdit ? 'checked' : ''}><span data-rs-i18n="rx_run_on_edit"></span></label>
            </div>
            <div class="rs-checks">
                <label class="rs-fld">
                    <span data-rs-i18n="rx_substitute"></span>
                    <select class="text_pole rs-f-substitute">
                        <option value="${enums.substituteMode.NONE}" data-rs-i18n="rx_sub_none"></option>
                        <option value="${enums.substituteMode.RAW}" data-rs-i18n="rx_sub_raw"></option>
                        <option value="${enums.substituteMode.ESCAPED}" data-rs-i18n="rx_sub_escaped"></option>
                    </select>
                </label>
                <label class="rs-fld">
                    <span data-rs-i18n="rx_min_depth"></span>
                    <input type="number" class="text_pole rs-f-mindepth" min="0" value="${escapeHtml(script.minDepth ?? '')}">
                </label>
                <label class="rs-fld">
                    <span data-rs-i18n="rx_max_depth"></span>
                    <input type="number" class="text_pole rs-f-maxdepth" min="0" value="${escapeHtml(script.maxDepth ?? '')}">
                </label>
            </div>
            <div class="rs-tester-host"></div>
        `;
        localize(wrap);
        editorHost.appendChild(wrap);
        renderCheatsheet(editorHost);

        wrap.querySelector('.rs-f-replace').value = script.replaceString ?? '';
        wrap.querySelector('.rs-f-trim').value = Array.isArray(script.trimStrings) ? script.trimStrings.join('\n') : '';
        wrap.querySelector('.rs-f-substitute').value = String(script.substituteRegex ?? enums.substituteMode.NONE);

        const updateValidity = bindValidity(wrap.querySelector('.rs-validity'));
        const tester = renderTester(wrap.querySelector('.rs-tester-host'), () => script);

        const applyField = () => {
            script.scriptName = wrap.querySelector('.rs-f-name').value;
            script.findRegex = wrap.querySelector('.rs-f-find').value;
            script.replaceString = wrap.querySelector('.rs-f-replace').value;
            script.trimStrings = wrap.querySelector('.rs-f-trim').value.split('\n').filter(Boolean);
            script.placement = Array.from(wrap.querySelectorAll('.rs-f-pl:checked')).map(el => Number(el.dataset.value));
            for (const flag of wrap.querySelectorAll('.rs-f-flag')) script[flag.dataset.field] = flag.checked;
            script.substituteRegex = Number(wrap.querySelector('.rs-f-substitute').value);
            const minDepth = wrap.querySelector('.rs-f-mindepth').value;
            const maxDepth = wrap.querySelector('.rs-f-maxdepth').value;
            script.minDepth = minDepth === '' ? null : Number(minDepth);
            script.maxDepth = maxDepth === '' ? null : Number(maxDepth);
            updateValidity(script.findRegex);
            tester.update();
            autoAllow(def);
            persist(def.key);
            renderSections();
        };
        for (const el of wrap.querySelectorAll('.rs-f-name, .rs-f-find, .rs-f-replace, .rs-f-trim, .rs-f-substitute, .rs-f-mindepth, .rs-f-maxdepth')) {
            el.addEventListener('input', applyField);
        }
        for (const el of wrap.querySelectorAll('.rs-f-pl, .rs-f-flag')) {
            el.addEventListener('change', applyField);
        }

        wrap.querySelector('.rs-act-dup').addEventListener('click', () => {
            const copy = structuredClone(script);
            copy.id = newUuid();
            copy.scriptName = `${script.scriptName ?? ''} (copy)`.trim();
            const scripts = data[def.key];
            scripts.splice(scripts.indexOf(script) + 1, 0, copy);
            selectedId = copy.id;
            persist(def.key);
            renderSections();
            renderEditor();
        });
        wrap.querySelector('.rs-act-export').addEventListener('click', () => {
            download(JSON.stringify(script, null, 4), `regex-${sanitizeFileName(script.scriptName)}.json`);
        });
        wrap.querySelector('.rs-act-totpl').addEventListener('click', async () => {
            const name = await callGenericPopup(t('tpl_name_prompt'), POPUP_TYPE.INPUT ?? 3, script.scriptName ?? '');
            if (!name || typeof name !== 'string' || !name.trim()) return;
            addMyTemplate(scriptToTemplate(script, name.trim(), ''));
            toast()?.success(t('tpl_saved'));
        });
        wrap.querySelector('.rs-act-delete').addEventListener('click', async () => {
            if (getSettings().ui.confirmDelete) {
                const ok = await callGenericPopup(t('confirm_delete_script'), POPUP_TYPE.CONFIRM ?? 2);
                if (ok !== (POPUP_RESULT?.AFFIRMATIVE ?? 1)) return;
            }
            const scripts = data[def.key];
            const index = scripts.indexOf(script);
            if (index !== -1) scripts.splice(index, 1);
            selectedId = scripts[0]?.id ?? null;
            persist(def.key);
            renderSections();
            renderEditor();
        });

        updateValidity(script.findRegex);
    };

    renderSections();
    renderEditor();
    void nav;
}
