// Extensions-panel drawer: language, open-studio button, behaviour toggles,
// export/import of the extension's own data, and the clear-all danger button.

import { callGenericPopup, POPUP_TYPE, POPUP_RESULT } from '../../../../popup.js';
import { t, localize } from './i18n.js';
import { LOG, jsonKb, download } from './util.js';
import {
    getSettings, save, resetAllData, buildExportPayload, applyImportPayload, listMyTemplates,
} from './state.js';
import { openStudio } from './ui-popup.js';

const toast = () => globalThis.toastr;

const PANEL_HTML = `
<div id="rs_settings" class="rs-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Regex Studio</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <div class="rs-set-row">
                <label for="rs_language" data-rs-i18n="language"></label>
                <select id="rs_language" class="text_pole">
                    <option value="auto" data-rs-i18n="lang_auto"></option>
                    <option value="en">English</option>
                    <option value="ru">Русский</option>
                </select>
            </div>
            <div class="rs-set-row">
                <div id="rs_open_studio" class="menu_button rs-open-btn">
                    <i class="fa-solid fa-registered"></i>
                    <span data-rs-i18n="open_studio"></span>
                </div>
            </div>
            <label class="checkbox_label">
                <input id="rs_opt_auto_allow" type="checkbox">
                <span data-rs-i18n="opt_auto_allow"></span>
            </label>
            <label class="checkbox_label">
                <input id="rs_opt_confirm_delete" type="checkbox">
                <span data-rs-i18n="opt_confirm_delete"></span>
            </label>
            <hr>
            <div class="rs-set-row">
                <small class="rs-muted rs-storage-usage"></small>
            </div>
            <div class="rs-set-row">
                <div id="rs_export" class="menu_button"><i class="fa-solid fa-file-export"></i> <span data-rs-i18n="export_btn"></span></div>
                <div id="rs_import" class="menu_button"><i class="fa-solid fa-file-import"></i> <span data-rs-i18n="import_btn"></span></div>
                <input id="rs_import_file" type="file" accept=".json" hidden>
            </div>
            <hr>
            <div class="rs-set-row">
                <div id="rs_clear_all" class="menu_button rs-danger"><i class="fa-solid fa-triangle-exclamation"></i> <span data-rs-i18n="clear_all_btn"></span></div>
            </div>
        </div>
    </div>
</div>`;

function updateStorageLine(panel) {
    panel.querySelector('.rs-storage-usage').textContent = t('storage_usage', {
        n: listMyTemplates().length,
        kb: jsonKb(getSettings().myTemplates),
    });
}

function syncControls(panel) {
    const s = getSettings();
    panel.querySelector('#rs_language').value = s.language;
    panel.querySelector('#rs_opt_auto_allow').checked = !!s.ui.autoAllowOnSave;
    panel.querySelector('#rs_opt_confirm_delete').checked = !!s.ui.confirmDelete;
    updateStorageLine(panel);
}

async function importData(event, panel) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
        applyImportPayload(JSON.parse(await file.text()));
        syncControls(panel);
        localize(panel);
        toast()?.success(t('import_ok'));
    } catch (err) {
        console.error(LOG, 'import failed', err);
        toast()?.error(t('import_bad'));
    }
}

async function clearAll(panel) {
    const ok = await callGenericPopup(t('confirm_clear_all'), POPUP_TYPE.CONFIRM ?? 2);
    if (ok !== (POPUP_RESULT?.AFFIRMATIVE ?? 1)) return;
    resetAllData();
    syncControls(panel);
    localize(panel);
    toast()?.success(t('clear_done'));
}

export function mountSettingsPanel() {
    const host = document.getElementById('extensions_settings2')
        ?? document.getElementById('extensions_settings')
        ?? document.body;
    const wrap = document.createElement('div');
    wrap.innerHTML = PANEL_HTML;
    const panel = wrap.firstElementChild;
    localize(panel);
    syncControls(panel);
    host.appendChild(panel);

    panel.querySelector('#rs_language').addEventListener('change', (e) => {
        const s = getSettings();
        s.language = ['en', 'ru', 'auto'].includes(e.target.value) ? e.target.value : 'ru';
        save();
        localize(panel);
        updateStorageLine(panel);
    });
    panel.querySelector('#rs_open_studio').addEventListener('click', () => openStudio());

    const bindToggle = (id, apply) => {
        panel.querySelector(id).addEventListener('change', (e) => {
            apply(getSettings(), !!e.target.checked);
            save();
        });
    };
    bindToggle('#rs_opt_auto_allow', (s, v) => { s.ui.autoAllowOnSave = v; });
    bindToggle('#rs_opt_confirm_delete', (s, v) => { s.ui.confirmDelete = v; });

    panel.querySelector('#rs_export').addEventListener('click', () => {
        download(JSON.stringify(buildExportPayload(), null, 2), 'regex-studio-data.json');
    });
    panel.querySelector('#rs_import').addEventListener('click', () => panel.querySelector('#rs_import_file').click());
    panel.querySelector('#rs_import_file').addEventListener('change', (e) => importData(e, panel));
    panel.querySelector('#rs_clear_all').addEventListener('click', () => clearAll(panel));
}
