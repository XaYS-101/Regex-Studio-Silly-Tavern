// Regex Studio — entry point.
// Client-only extension: a fullscreen manager for SillyTavern regex scripts
// across all three scopes (global / character card / preset), with a template
// catalog (bundled + online packs), a no-regex-needed constructor and a live
// tester. Entry point: the button in the extension's settings drawer only.

import { eventSource, event_types } from '../../../../script.js';
import { LOG } from './src/util.js';
import { t } from './src/i18n.js';
import { getSettings } from './src/state.js';
import { initBridge, caps } from './src/st-bridge.js';
import { mountSettingsPanel } from './src/settings-panel.js';

async function init() {
    try {
        getSettings();
        await initBridge();
        mountSettingsPanel();

        if (!caps.regex) {
            console.error(LOG, 'regex engine APIs are missing');
            globalThis.toastr?.warning(t('st_incompatible'));
        }

        console.log(LOG, 'initialized');
    } catch (err) {
        console.error(LOG, 'init failed', err);
    }
}

jQuery(async () => {
    let started = false;
    const start = () => {
        if (started) return;
        started = true;
        init();
    };
    if (event_types?.APP_READY) {
        eventSource.on(event_types.APP_READY, start);
        // Fallback in case APP_READY already fired or never comes.
        setTimeout(start, 1500);
    } else {
        setTimeout(start, 800);
    }
});
