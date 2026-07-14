// Constructor tab: build visual (display-only) and cleanup regex scripts
// without writing regex. A pure buildFindReplace(config) powers the live
// preview and both save paths (script in a scope / My templates).

import { callGenericPopup, POPUP_TYPE } from '../../../../popup.js';
import { t, localize } from './i18n.js';
import { escapeHtml, escapeRegexLiteral, debounce } from './util.js';
import { regexEnums, scriptTypes, listScripts, saveScripts, scopedContext, presetContext, setScopedAllowed, setPresetAllowed, newUuid, runRegex, parseRegex } from './st-bridge.js';
import { getSettings, addMyTemplate } from './state.js';
import { STYLE_PRESETS, STYLE_TAGS } from './styles.js';

const toast = () => globalThis.toastr;

const WRAPPERS = {
    pipes: { open: '||', close: '||' },
    percents: { open: '%%', close: '%%' },
    parens: { open: '((', close: '))' },
};

// --- pure generator -----------------------------------------------------------

/**
 * @param {object} c constructor config
 * @returns {{ findRegex: string, replaceString: string, error?: string }}
 */
export function buildFindReplace(c) {
    if (c.mode === 'visual') {
        let find = '';
        let inner = '$1';
        if (c.trigger === 'prefix') {
            const words = String(c.words ?? '').split(',').map(w => w.trim()).filter(Boolean);
            if (!words.length) return { findRegex: '', replaceString: '', error: 'ctor_need_words' };
            find = `/^\\s*(?:${words.map(escapeRegexLiteral).join('|')})\\s*:\\s*(.+)$/gim`;
        } else if (c.trigger === 'fence') {
            const tag = String(c.tag ?? '').trim();
            if (!/^[a-zA-Z0-9_-]+$/.test(tag)) return { findRegex: '', replaceString: '', error: 'ctor_need_tag' };
            find = `/\`\`\`${escapeRegexLiteral(tag)}\\s*\\n([\\s\\S]*?)\\n?\`\`\`/gi`;
        } else {
            const open = c.wrapper === 'custom' ? String(c.open ?? '') : WRAPPERS[c.wrapper]?.open;
            const close = c.wrapper === 'custom' ? String(c.close ?? '') : WRAPPERS[c.wrapper]?.close;
            if (!open || !close) return { findRegex: '', replaceString: '', error: 'ctor_need_wrapper' };
            find = `/${escapeRegexLiteral(open)}([\\s\\S]+?)${escapeRegexLiteral(close)}/g`;
        }
        if (c.bold) inner = `<b>${inner}</b>`;
        const label = String(c.emoji ?? '').trim();
        const content = label ? `${label} ${inner}` : inner;
        let replace;
        if (c.style === 'spoiler') {
            replace = `<details><summary>${label || t('ctor_spoiler_summary')}</summary>$1</details>`;
        } else if (c.style === 'custom') {
            const css = String(c.customCss ?? '').replaceAll('"', "'");
            replace = `<div style="${css}">${content}</div>`;
        } else {
            const tag = STYLE_TAGS[c.style] ?? 'div';
            let css = STYLE_PRESETS[c.style] ?? STYLE_PRESETS.frame;
            if (c.trigger === 'fence' && !css.includes('white-space')) css += 'white-space:pre-wrap;';
            replace = `<${tag} style="${css}">${content}</${tag}>`;
        }
        return { findRegex: find, replaceString: replace };
    }

    // cleanup mode
    let find = '';
    const flags = `g${c.flagI ? 'i' : ''}${c.flagM ? 'm' : ''}${c.flagS ? 's' : ''}`;
    if (c.match === 'literal') {
        const text = String(c.text ?? '');
        if (!text) return { findRegex: '', replaceString: '', error: 'ctor_need_text' };
        find = `/${escapeRegexLiteral(text)}/${flags}`;
    } else if (c.match === 'word') {
        const word = String(c.text ?? '').trim();
        if (!word) return { findRegex: '', replaceString: '', error: 'ctor_need_text' };
        // \b only works for ASCII; use letter-boundary lookarounds so Cyrillic
        // words match too (needs the u flag; flags must not repeat).
        const wordFlags = ['g', 'm', 'u', c.flagI ? 'i' : '', c.flagS ? 's' : ''].filter(Boolean).join('');
        find = `/(?<=^|[^\\p{L}\\p{N}_])${escapeRegexLiteral(word)}(?=$|[^\\p{L}\\p{N}_])/${wordFlags}`;
    } else if (c.match === 'line') {
        const prefix = String(c.text ?? '');
        if (!prefix) return { findRegex: '', replaceString: '', error: 'ctor_need_text' };
        find = `/^\\s*${escapeRegexLiteral(prefix)}.*$\\n?/${flags.includes('m') ? flags : flags + 'm'}`;
    } else if (c.match === 'between') {
        const open = String(c.open ?? '');
        const close = String(c.close ?? '');
        if (!open || !close) return { findRegex: '', replaceString: '', error: 'ctor_need_wrapper' };
        find = `/${escapeRegexLiteral(open)}([\\s\\S]*?)${escapeRegexLiteral(close)}/${flags}`;
    } else { // raw
        const raw = String(c.raw ?? '');
        if (!raw) return { findRegex: '', replaceString: '', error: 'ctor_need_text' };
        find = raw;
    }
    let replace = '';
    if (c.action === 'replace') replace = String(c.replacement ?? '');
    else if (c.action === 'keep') replace = '$1';
    return { findRegex: find, replaceString: replace };
}

/** Assemble the full script object for the current config. */
function buildScript(c, name) {
    const enums = regexEnums();
    const generated = buildFindReplace(c);
    const visual = c.mode === 'visual';
    return {
        id: newUuid(),
        scriptName: name,
        findRegex: generated.findRegex,
        replaceString: generated.replaceString,
        trimStrings: [],
        placement: visual
            ? [enums.placement.AI_OUTPUT]
            : [enums.placement.AI_OUTPUT, ...(c.alsoUser ? [enums.placement.USER_INPUT] : [])],
        disabled: false,
        markdownOnly: visual,
        promptOnly: !visual && !!c.promptOnly,
        runOnEdit: visual,
        substituteRegex: enums.substituteMode.NONE,
        minDepth: null,
        maxDepth: null,
    };
}

const DEFAULT_SAMPLES = {
    prefix: 'Weather: sunny, +25°C\nПогода: дождь',
    fence: '```status\nHP: 10/10\nMood: happy\n```',
    wrapper: 'Text ||hidden|| more text',
    literal: 'Some sample text with the target inside.',
};

// --- tab ------------------------------------------------------------------------

export async function renderConstructorTab(body, nav) {
    const config = {
        mode: 'visual',
        trigger: 'prefix', words: '', tag: 'status', wrapper: 'pipes', open: '', close: '',
        emoji: '', style: 'frame', bold: true, customCss: '',
        match: 'literal', text: '', raw: '', replacement: '', action: 'remove',
        flagI: true, flagM: false, flagS: false, alsoUser: false, promptOnly: false,
    };

    body.innerHTML = `
        <div class="rs-ctor">
            <div class="rs-ctor-modes">
                <label class="checkbox_label"><input type="radio" name="rs_ctor_mode" value="visual" checked><span data-rs-i18n="ctor_mode_visual"></span></label>
                <label class="checkbox_label"><input type="radio" name="rs_ctor_mode" value="cleanup"><span data-rs-i18n="ctor_mode_cleanup"></span></label>
            </div>
            <div class="rs-ctor-cols">
                <div class="rs-ctor-form"></div>
                <div class="rs-ctor-out">
                    <b data-rs-i18n="ctor_output"></b>
                    <div class="rs-ctor-error rs-note rs-note-warn" style="display:none"></div>
                    <label class="rs-fld-block"><span data-rs-i18n="rx_find"></span>
                        <code class="rs-ctor-find rs-mono"></code></label>
                    <label class="rs-fld-block"><span data-rs-i18n="rx_replace"></span>
                        <code class="rs-ctor-replace rs-mono"></code></label>
                    <div class="rs-ctor-preview-host"></div>
                    <label class="rs-fld-block"><span data-rs-i18n="ctor_sample"></span>
                        <textarea class="text_pole rs-ctor-sample rs-mono" rows="3"></textarea></label>
                    <span data-rs-i18n="tester_result"></span>
                    <pre class="rs-ctor-result"></pre>
                    <div class="rs-ctor-actions">
                        <div class="menu_button rs-btn rs-ctor-save"><i class="fa-solid fa-floppy-disk"></i> <span data-rs-i18n="ctor_save_script"></span></div>
                        <select class="text_pole rs-ctor-scope"></select>
                        <div class="menu_button rs-btn rs-ctor-tpl"><i class="fa-solid fa-bookmark"></i> <span data-rs-i18n="save_to_my"></span></div>
                    </div>
                </div>
            </div>
        </div>
    `;
    localize(body);

    const formHost = body.querySelector('.rs-ctor-form');
    const errorEl = body.querySelector('.rs-ctor-error');
    const findEl = body.querySelector('.rs-ctor-find');
    const replaceEl = body.querySelector('.rs-ctor-replace');
    const previewHost = body.querySelector('.rs-ctor-preview-host');
    const sampleEl = body.querySelector('.rs-ctor-sample');
    const resultEl = body.querySelector('.rs-ctor-result');
    const scopeSel = body.querySelector('.rs-ctor-scope');

    const fillScopeSelect = () => {
        const scoped = scopedContext();
        const preset = presetContext();
        scopeSel.innerHTML = `
            <option value="global" data-rs-i18n="scope_global"></option>
            <option value="scoped" ${scoped.ok ? '' : 'disabled'} data-rs-i18n="scope_scoped"></option>
            <option value="preset" ${preset.ok ? '' : 'disabled'} data-rs-i18n="scope_preset"></option>
        `;
        localize(scopeSel);
    };
    fillScopeSelect();

    const renderForm = () => {
        if (config.mode === 'visual') {
            formHost.innerHTML = `
                <label class="rs-fld-block"><span data-rs-i18n="ctor_trigger"></span>
                    <select class="text_pole" data-cfg="trigger">
                        <option value="prefix" data-rs-i18n="ctor_trig_prefix"></option>
                        <option value="fence" data-rs-i18n="ctor_trig_fence"></option>
                        <option value="wrapper" data-rs-i18n="ctor_trig_wrapper"></option>
                    </select></label>
                <label class="rs-fld-block rs-cfg-prefix"><span data-rs-i18n="ctor_words"></span>
                    <input type="text" class="text_pole" data-cfg="words" data-rs-i18n="[placeholder]ctor_words_ph"></label>
                <label class="rs-fld-block rs-cfg-fence" style="display:none"><span data-rs-i18n="ctor_tag"></span>
                    <input type="text" class="text_pole rs-mono" data-cfg="tag"></label>
                <div class="rs-cfg-wrapper" style="display:none">
                    <label class="rs-fld-block"><span data-rs-i18n="ctor_wrapper"></span>
                        <select class="text_pole" data-cfg="wrapper">
                            <option value="pipes">||…||</option>
                            <option value="percents">%%…%%</option>
                            <option value="parens">((…))</option>
                            <option value="custom" data-rs-i18n="ctor_wrapper_custom"></option>
                        </select></label>
                    <div class="rs-checks rs-cfg-customwrap" style="display:none">
                        <label class="rs-fld"><span data-rs-i18n="ctor_open"></span><input type="text" class="text_pole rs-mono" data-cfg="open"></label>
                        <label class="rs-fld"><span data-rs-i18n="ctor_close"></span><input type="text" class="text_pole rs-mono" data-cfg="close"></label>
                    </div>
                </div>
                <label class="rs-fld-block"><span data-rs-i18n="ctor_emoji"></span>
                    <input type="text" class="text_pole" data-cfg="emoji" placeholder="🌤️"></label>
                <label class="rs-fld-block"><span data-rs-i18n="ctor_style"></span>
                    <select class="text_pole" data-cfg="style">
                        <option value="frame" data-rs-i18n="style_frame"></option>
                        <option value="pill" data-rs-i18n="style_pill"></option>
                        <option value="mono" data-rs-i18n="style_mono"></option>
                        <option value="note" data-rs-i18n="style_note"></option>
                        <option value="bubble" data-rs-i18n="style_bubble"></option>
                        <option value="faded" data-rs-i18n="style_faded"></option>
                        <option value="spoiler" data-rs-i18n="style_spoiler"></option>
                        <option value="custom" data-rs-i18n="style_custom"></option>
                    </select></label>
                <label class="checkbox_label"><input type="checkbox" data-cfg="bold" checked><span data-rs-i18n="ctor_bold"></span></label>
                <label class="rs-fld-block rs-cfg-customcss" style="display:none"><span data-rs-i18n="ctor_custom_css"></span>
                    <textarea class="text_pole rs-mono" rows="2" data-cfg="customCss"></textarea>
                    <small class="rs-muted" data-rs-i18n="ctor_css_warn"></small></label>
                <div class="rs-note" data-rs-i18n="ctor_visual_note"></div>
            `;
        } else {
            formHost.innerHTML = `
                <label class="rs-fld-block"><span data-rs-i18n="ctor_match"></span>
                    <select class="text_pole" data-cfg="match">
                        <option value="literal" data-rs-i18n="ctor_m_literal"></option>
                        <option value="word" data-rs-i18n="ctor_m_word"></option>
                        <option value="line" data-rs-i18n="ctor_m_line"></option>
                        <option value="between" data-rs-i18n="ctor_m_between"></option>
                        <option value="raw" data-rs-i18n="ctor_m_raw"></option>
                    </select></label>
                <label class="rs-fld-block rs-cfg-text"><span data-rs-i18n="ctor_text"></span>
                    <input type="text" class="text_pole rs-mono" data-cfg="text"></label>
                <div class="rs-checks rs-cfg-between" style="display:none">
                    <label class="rs-fld"><span data-rs-i18n="ctor_open"></span><input type="text" class="text_pole rs-mono" data-cfg="open"></label>
                    <label class="rs-fld"><span data-rs-i18n="ctor_close"></span><input type="text" class="text_pole rs-mono" data-cfg="close"></label>
                </div>
                <label class="rs-fld-block rs-cfg-raw" style="display:none"><span data-rs-i18n="ctor_raw"></span>
                    <input type="text" class="text_pole rs-mono" data-cfg="raw" placeholder="/pattern/flags">
                    <span class="rs-validity"></span></label>
                <label class="rs-fld-block"><span data-rs-i18n="ctor_action"></span>
                    <select class="text_pole" data-cfg="action">
                        <option value="remove" data-rs-i18n="ctor_a_remove"></option>
                        <option value="replace" data-rs-i18n="ctor_a_replace"></option>
                        <option value="keep" data-rs-i18n="ctor_a_keep"></option>
                    </select></label>
                <label class="rs-fld-block rs-cfg-replacement" style="display:none"><span data-rs-i18n="ctor_replacement"></span>
                    <input type="text" class="text_pole" data-cfg="replacement"></label>
                <div class="rs-checks">
                    <label class="checkbox_label"><input type="checkbox" data-cfg="flagI" checked><span data-rs-i18n="ctor_flag_i"></span></label>
                    <label class="checkbox_label"><input type="checkbox" data-cfg="flagM"><span data-rs-i18n="ctor_flag_m"></span></label>
                    <label class="checkbox_label"><input type="checkbox" data-cfg="flagS"><span data-rs-i18n="ctor_flag_s"></span></label>
                </div>
                <div class="rs-checks">
                    <label class="checkbox_label"><input type="checkbox" data-cfg="alsoUser"><span data-rs-i18n="ctor_also_user"></span></label>
                    <label class="checkbox_label"><input type="checkbox" data-cfg="promptOnly"><span data-rs-i18n="ctor_prompt_only"></span></label>
                </div>
            `;
        }
        localize(formHost);
        // sync controls with config + wire
        for (const el of formHost.querySelectorAll('[data-cfg]')) {
            const key = el.dataset.cfg;
            if (el.type === 'checkbox') el.checked = !!config[key];
            else el.value = String(config[key] ?? '');
            el.addEventListener('input', () => {
                config[key] = el.type === 'checkbox' ? el.checked : el.value;
                syncVisibility();
                updateOutput();
            });
        }
        syncVisibility();
    };

    const syncVisibility = () => {
        const show = (selector, on) => {
            const el = formHost.querySelector(selector);
            if (el) el.style.display = on ? '' : 'none';
        };
        if (config.mode === 'visual') {
            show('.rs-cfg-prefix', config.trigger === 'prefix');
            show('.rs-cfg-fence', config.trigger === 'fence');
            show('.rs-cfg-wrapper', config.trigger === 'wrapper');
            show('.rs-cfg-customwrap', config.wrapper === 'custom');
            show('.rs-cfg-customcss', config.style === 'custom');
        } else {
            show('.rs-cfg-text', ['literal', 'word', 'line'].includes(config.match));
            show('.rs-cfg-between', config.match === 'between');
            show('.rs-cfg-raw', config.match === 'raw');
            show('.rs-cfg-replacement', config.action === 'replace');
        }
    };

    const defaultSample = () => {
        if (config.mode === 'visual') {
            if (config.trigger === 'fence') return '```' + (config.tag || 'status') + '\nHP: 10/10\n```';
            if (config.trigger === 'wrapper') return DEFAULT_SAMPLES.wrapper;
            return DEFAULT_SAMPLES.prefix;
        }
        return DEFAULT_SAMPLES.literal;
    };

    let sampleTouched = false;
    sampleEl.value = defaultSample();
    sampleEl.addEventListener('input', () => { sampleTouched = true; updateOutput(); });

    const updateOutput = () => {
        const generated = buildFindReplace(config);
        if (generated.error) {
            errorEl.textContent = t(generated.error);
            errorEl.style.display = '';
        } else {
            errorEl.style.display = 'none';
        }
        findEl.textContent = generated.findRegex;
        replaceEl.textContent = generated.replaceString;
        if (!sampleTouched) sampleEl.value = defaultSample();

        // Themed HTML preview for visual mode: our own generated wrapper with a
        // SAFE, escaped sample inside — never raw replace output as HTML.
        previewHost.textContent = '';
        if (config.mode === 'visual' && !generated.error) {
            const sampleText = escapeHtml(t('ctor_preview_sample'));
            const inner = config.bold ? `<b>${sampleText}</b>` : sampleText;
            const html = generated.replaceString
                .replaceAll('<b>$1</b>', inner)
                .replaceAll('$1', sampleText);
            const box = document.createElement('div');
            box.className = 'rs-ctor-preview';
            box.innerHTML = `<small class="rs-muted" data-rs-i18n="ctor_preview"></small><div class="rs-ctor-preview-body">${html}</div>`;
            localize(box);
            previewHost.appendChild(box);
        }

        // Plain-text ground truth via ST's engine.
        resultEl.textContent = '';
        if (!generated.error && generated.findRegex) {
            if (config.match === 'raw' && parseRegex(generated.findRegex) === undefined) {
                resultEl.textContent = t('rx_invalid');
            } else {
                const script = buildScript(config, 'preview');
                resultEl.textContent = runRegex({ ...script, disabled: false }, sampleEl.value);
            }
        }
        const rawValidity = formHost.querySelector('.rs-validity');
        if (rawValidity && config.match === 'raw') {
            bindValidityLocal(rawValidity, config.raw);
        }
    };
    const bindValidityLocal = (el, value) => {
        if (!value) { el.textContent = ''; el.className = 'rs-validity'; return; }
        const ok = parseRegex(value) !== undefined;
        el.textContent = ok ? '✓ ' + t('rx_valid') : '✗ ' + t('rx_invalid');
        el.className = 'rs-validity ' + (ok ? 'rs-ok' : 'rs-bad');
    };
    for (const radio of body.querySelectorAll('input[name="rs_ctor_mode"]')) {
        radio.addEventListener('change', () => {
            config.mode = radio.value;
            sampleTouched = false;
            renderForm();
            updateOutput();
        });
    }

    body.querySelector('.rs-ctor-save').addEventListener('click', async () => {
        const generated = buildFindReplace(config);
        if (generated.error || !generated.findRegex) {
            toast()?.warning(t(generated.error ?? 'ctor_need_text'));
            return;
        }
        const name = await callGenericPopup(t('script_name'), POPUP_TYPE.INPUT ?? 3, '');
        if (!name || typeof name !== 'string' || !name.trim()) return;
        const types = scriptTypes();
        const scopeKey = scopeSel.value;
        const type = scopeKey === 'scoped' ? types.SCOPED : scopeKey === 'preset' ? types.PRESET : types.GLOBAL;
        const scripts = structuredClone(listScripts(type) ?? []);
        scripts.push(buildScript(config, name.trim()));
        if (!await saveScripts(scripts, type)) {
            toast()?.error(t('save_failed'));
            return;
        }
        if (getSettings().ui.autoAllowOnSave) {
            if (scopeKey === 'scoped') setScopedAllowed(scopedContext().character, true);
            if (scopeKey === 'preset') {
                const preset = presetContext();
                setPresetAllowed(preset.apiId, preset.presetName, true);
            }
        }
        toast()?.success(t('ctor_saved'));
    });

    body.querySelector('.rs-ctor-tpl').addEventListener('click', async () => {
        const generated = buildFindReplace(config);
        if (generated.error || !generated.findRegex) {
            toast()?.warning(t(generated.error ?? 'ctor_need_text'));
            return;
        }
        const name = await callGenericPopup(t('tpl_name_prompt'), POPUP_TYPE.INPUT ?? 3, '');
        if (!name || typeof name !== 'string' || !name.trim()) return;
        const visual = config.mode === 'visual';
        addMyTemplate({
            key: '', group: visual ? 'visual' : 'cleanup', tags: [],
            name: name.trim(), desc: '',
            findRegex: generated.findRegex,
            replaceString: generated.replaceString,
            trimStrings: [],
            placement: visual ? ['AI_OUTPUT'] : ['AI_OUTPUT', ...(config.alsoUser ? ['USER_INPUT'] : [])],
            markdownOnly: visual,
            promptOnly: !visual && !!config.promptOnly,
            runOnEdit: visual,
            disabled: false,
            substitute: 'NONE',
            minDepth: null,
            maxDepth: null,
        });
        toast()?.success(t('tpl_saved'));
    });

    renderForm();
    updateOutput();
    void nav;
}
