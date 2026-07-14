// Studio popup shell: fullscreen dialog with a header (character / preset
// context), a tab bar and a single body that tab modules render into through
// the `nav` object — tab modules never import this one (cycle-free graph).

import { Popup, POPUP_TYPE, callGenericPopup } from '../../../../popup.js';
import { t, localize } from './i18n.js';
import { debounce, LOG, escapeHtml } from './util.js';
import { getSettings, save } from './state.js';
import { isSelfWrite, subscribe, scopedContext, presetContext } from './st-bridge.js';
import { renderScriptsTab } from './ui-scripts.js';
import { renderCatalogTab } from './ui-catalog.js';
import { renderConstructorTab } from './ui-constructor.js';

const TABS = ['scripts', 'catalog', 'constructor'];

let current = null; // { root, body, dlg, tab, cleanups }

export function isOpen() {
    return !!current;
}

function buildRoot() {
    const root = document.createElement('div');
    root.className = 'rs-root';
    root.innerHTML = `
        <div class="rs-header">
            <div class="rs-title" data-rs-i18n="ext_name"></div>
            <div class="rs-context rs-muted"></div>
        </div>
        <div class="rs-tabbar">
            ${TABS.map(tab => `<div class="rs-tab" data-tab="${tab}" data-rs-i18n="tab_${tab}"></div>`).join('')}
        </div>
        <div class="rs-body"></div>
    `;
    localize(root);
    return root;
}

function updateHeader() {
    if (!current) return;
    const scoped = scopedContext();
    const preset = presetContext();
    const parts = [];
    if (scoped.ok) parts.push(`${t('hdr_character')}: ${escapeHtml(scoped.name)}`);
    if (preset.ok) parts.push(`${t('hdr_preset')}: ${escapeHtml(preset.apiId)} / ${escapeHtml(preset.presetName)}`);
    current.root.querySelector('.rs-context').innerHTML = parts.join(' · ');
}

async function showTab(tab) {
    if (!current) return;
    current.tab = tab;
    const s = getSettings();
    if (TABS.includes(tab) && s.ui.lastTab !== tab) {
        s.ui.lastTab = tab;
        save();
    }
    for (const el of current.root.querySelectorAll('.rs-tab')) {
        el.classList.toggle('rs-tab-active', el.dataset.tab === tab);
    }
    // Fresh body node per render: stale async renders write into a detached
    // node instead of racing the new view for the same DOM.
    const body = current.body.cloneNode(false);
    current.body.replaceWith(body);
    current.body = body;
    const nav = {
        openTab: (next) => showTab(next),
        rerender: () => rerenderNow(),
        get root() { return current?.root; },
    };
    try {
        if (tab === 'catalog') await renderCatalogTab(body, nav);
        else if (tab === 'constructor') await renderConstructorTab(body, nav);
        else await renderScriptsTab(body, nav);
    } catch (err) {
        console.error(LOG, `render tab "${tab}" failed`, err);
        body.textContent = t('toast_error');
    }
}

function rerenderNow() {
    if (!current) return;
    updateHeader();
    showTab(current.tab);
}

const externalChange = debounce(() => {
    if (!current || isSelfWrite()) return;
    // Never yank the DOM out from under an actively typing user; the next
    // external event (or tab switch) catches the panel up.
    const active = document.activeElement;
    if (active && current.root.contains(active) && active.matches('textarea, input, select')) return;
    rerenderNow();
}, 250);

export async function openStudio() {
    if (current) return;
    const root = buildRoot();
    const body = root.querySelector('.rs-body');
    const tab = TABS.includes(getSettings().ui.lastTab) ? getSettings().ui.lastTab : 'scripts';
    current = { root, body, dlg: null, tab, cleanups: [] };

    for (const el of root.querySelectorAll('.rs-tab')) {
        el.addEventListener('click', () => showTab(el.dataset.tab));
    }

    current.cleanups.push(subscribe(
        ['SETTINGS_UPDATED', 'CHAT_CHANGED', 'CHARACTER_EDITED', 'PRESET_CHANGED', 'MAIN_API_CHANGED'],
        () => externalChange(),
    ));

    updateHeader();

    const popupOptions = { okButton: t('close'), wide: true, large: true, allowVerticalScrolling: true };
    let closedPromise;
    try {
        const popup = new Popup(root, POPUP_TYPE.TEXT, '', popupOptions);
        current.dlg = popup.dlg ?? null;
        closedPromise = popup.show();
    } catch (err) {
        console.error(LOG, 'Popup class failed, falling back to callGenericPopup', err);
        closedPromise = callGenericPopup(root, POPUP_TYPE.TEXT ?? 1, '', popupOptions);
    }
    // Tag the dialog so our CSS makes it fullscreen (fallback path attaches it
    // a tick later).
    requestAnimationFrame(() => {
        if (!current) return;
        current.dlg = current.dlg || root.closest('dialog');
        current.dlg?.classList.add('rs-dialog');
    });
    current.dlg?.classList.add('rs-dialog');

    showTab(tab);

    try {
        await closedPromise;
    } finally {
        for (const fn of current?.cleanups ?? []) {
            try { fn(); } catch { /* already gone */ }
        }
        externalChange.cancel();
        current = null;
    }
}
