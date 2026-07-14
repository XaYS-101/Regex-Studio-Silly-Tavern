// Shared UI pieces used by the Scripts editor and the Constructor: the live
// tester (matchAll highlight + ST engine ground truth), the regex cheatsheet
// and the find-pattern validity indicator.

import { t, localize } from './i18n.js';
import { LOG, escapeHtml, debounce } from './util.js';
import { runRegex, parseRegex } from './st-bridge.js';
import { getSettings, save } from './state.js';

const CHEATSHEET = ['anchors', 'classes', 'quant', 'groups', 'look', 'flags', 'st'];

/**
 * Validity indicator for a "/pattern/flags" input.
 * @returns {(findRegex: string) => boolean} update function, returns validity
 */
export function bindValidity(el) {
    return (findRegex) => {
        if (!findRegex) {
            el.textContent = '';
            el.className = 'rs-validity';
            return true;
        }
        const ok = parseRegex(findRegex) !== undefined;
        el.textContent = ok ? '✓ ' + t('rx_valid') : '✗ ' + t('rx_invalid');
        el.className = 'rs-validity ' + (ok ? 'rs-ok' : 'rs-bad');
        return ok;
    };
}

/**
 * Live tester block. `getScript()` must return the current script object;
 * the tester always runs it with disabled:false through ST's own engine.
 * @returns {{ update: () => void }}
 */
export function renderTester(host, getScript) {
    const wrap = document.createElement('div');
    wrap.className = 'rs-tester';
    wrap.innerHTML = `
        <b data-rs-i18n="tester_title"></b>
        <textarea class="text_pole rs-tester-sample rs-mono" rows="3" data-rs-i18n="[placeholder]tester_placeholder"></textarea>
        <div class="rs-tester-info rs-muted"></div>
        <div class="rs-tester-highlight"></div>
        <span data-rs-i18n="tester_result"></span>
        <pre class="rs-tester-result"></pre>
    `;
    localize(wrap);
    host.appendChild(wrap);

    const sampleEl = wrap.querySelector('.rs-tester-sample');
    const infoEl = wrap.querySelector('.rs-tester-info');
    const highlightEl = wrap.querySelector('.rs-tester-highlight');
    const resultEl = wrap.querySelector('.rs-tester-result');
    sampleEl.value = getSettings().ui.testerSample ?? '';

    const update = () => {
        const sample = sampleEl.value;
        infoEl.textContent = '';
        highlightEl.textContent = '';
        resultEl.textContent = '';
        const script = getScript();
        if (!sample || !script?.findRegex) return;
        const re = parseRegex(script.findRegex);
        if (re === undefined) {
            infoEl.textContent = t('rx_invalid');
            return;
        }
        try {
            const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
            const matches = [...sample.matchAll(global)];
            infoEl.textContent = matches.length ? t('tester_matches', { n: matches.length }) : t('tester_no_match');
            let html = '';
            let last = 0;
            for (const match of matches) {
                if (match[0] === '') continue; // zero-length matches render nothing
                html += escapeHtml(sample.slice(last, match.index));
                html += `<mark>${escapeHtml(match[0])}</mark>`;
                last = match.index + match[0].length;
            }
            html += escapeHtml(sample.slice(last));
            highlightEl.innerHTML = html;
            // ST's engine is the ground truth for the final result.
            resultEl.textContent = runRegex({ ...structuredClone(script), disabled: false }, sample);
        } catch (err) {
            console.error(LOG, 'tester failed', err);
            infoEl.textContent = t('rx_invalid');
        }
    };

    const saveSample = debounce(() => {
        getSettings().ui.testerSample = sampleEl.value;
        save();
    }, 800);
    const updateDebounced = debounce(update, 300);
    sampleEl.addEventListener('input', () => {
        updateDebounced();
        saveSample();
    });

    update();
    return { update: updateDebounced };
}

export function renderCheatsheet(host) {
    const details = document.createElement('details');
    details.className = 'rs-cheatsheet';
    details.innerHTML = `
        <summary data-rs-i18n="cheatsheet_title"></summary>
        ${CHEATSHEET.map(section => `
            <div class="rs-cs-section">
                <b data-rs-i18n="cs_${section}_title"></b>
                <div class="rs-cs-body rs-mono" data-rs-i18n="cs_${section}_body"></div>
            </div>`).join('')}
    `;
    localize(details);
    host.appendChild(details);
    return details;
}
