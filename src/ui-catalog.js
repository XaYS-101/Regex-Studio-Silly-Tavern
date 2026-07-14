// Catalog tab: My templates, bundled packs and the online catalog. Templates
// are added into a chosen scope (converted to real ST scripts) or saved to
// My templates. Search filters across every loaded pack in both languages.

import { callGenericPopup, POPUP_TYPE, POPUP_RESULT } from '../../../../popup.js';
import { t, localize, getLang } from './i18n.js';
import { LOG, escapeHtml, debounce } from './util.js';
import {
    scriptTypes, listScripts, saveScripts, scopedContext, presetContext,
    setScopedAllowed, setPresetAllowed,
} from './st-bridge.js';
import { getSettings, listMyTemplates, addMyTemplate, updateMyTemplate, deleteMyTemplate } from './state.js';
import { loadAllBundledPacks, fetchOnlineIndex, fetchOnlinePack, templateToScript, packText, BUNDLED } from './packs.js';

const toast = () => globalThis.toastr;

let searchValue = '';

function scopeOptions() {
    const scoped = scopedContext();
    const preset = presetContext();
    return [
        { key: 'global', ok: true, labelKey: 'scope_global' },
        { key: 'scoped', ok: scoped.ok, labelKey: 'scope_scoped', ctx: scoped },
        { key: 'preset', ok: preset.ok, labelKey: 'scope_preset', ctx: preset },
    ];
}

async function addTemplatesToScope(templates, scopeKey) {
    const types = scriptTypes();
    const lang = getLang();
    const option = scopeOptions().find(o => o.key === scopeKey);
    if (!option?.ok) {
        toast()?.warning(t('scope_unavailable'));
        return false;
    }
    const type = scopeKey === 'scoped' ? types.SCOPED : scopeKey === 'preset' ? types.PRESET : types.GLOBAL;
    const scripts = structuredClone(listScripts(type) ?? []);
    for (const tpl of templates) {
        scripts.push(templateToScript(tpl, packText(tpl.name, lang) || tpl.key || 'template'));
    }
    const ok = await saveScripts(scripts, type);
    if (!ok) {
        toast()?.error(t('save_failed'));
        return false;
    }
    if (getSettings().ui.autoAllowOnSave) {
        if (scopeKey === 'scoped') setScopedAllowed(option.ctx.character, true);
        if (scopeKey === 'preset') setPresetAllowed(option.ctx.apiId, option.ctx.presetName, true);
    }
    toast()?.success(t('added_to_scope', { n: templates.length }));
    return true;
}

function scopeSelectHtml() {
    return `
        <select class="text_pole rs-scope-select">
            ${scopeOptions().map(o => `
                <option value="${o.key}" ${o.ok ? '' : 'disabled'} data-rs-i18n="${o.labelKey}"></option>`).join('')}
        </select>`;
}

function templateMatches(tpl, query) {
    if (!query) return true;
    const haystack = [
        packText(tpl.name, 'en'), packText(tpl.name, 'ru'),
        packText(tpl.desc, 'en'), packText(tpl.desc, 'ru'),
        tpl.group, ...(tpl.tags ?? []),
    ].join(' ').toLowerCase();
    return haystack.includes(query);
}

export async function renderCatalogTab(body, nav) {
    body.innerHTML = `
        <div class="rs-catalog">
            <div class="rs-catalog-toolbar">
                <input type="search" class="text_pole rs-catalog-search" data-rs-i18n="[placeholder]catalog_search">
                <div class="menu_button rs-btn rs-online-btn"><i class="fa-solid fa-cloud-arrow-down"></i> <span data-rs-i18n="browse_online"></span></div>
            </div>
            <div class="rs-catalog-list"></div>
        </div>
    `;
    localize(body);
    const list = body.querySelector('.rs-catalog-list');
    const searchEl = body.querySelector('.rs-catalog-search');
    searchEl.value = searchValue;
    list.innerHTML = `<div class="rs-empty" data-rs-i18n="catalog_loading"></div>`;
    localize(list);

    const lang = getLang();
    let bundledPacks = [];
    let onlineEntries = null; // null until the user asks
    const onlineLoaded = new Map(); // id -> pack | 'error'

    try {
        bundledPacks = await loadAllBundledPacks();
    } catch (err) {
        console.error(LOG, 'bundled packs failed', err);
    }
    if (!body.isConnected) return; // tab switched away during the fetch

    const templateRow = (tpl, packEl, actions) => {
        const row = document.createElement('div');
        row.className = 'rs-tpl-row';
        row.innerHTML = `
            <input type="checkbox" class="rs-tpl-check">
            <div class="rs-tpl-info">
                <div class="rs-tpl-name">${escapeHtml(packText(tpl.name, lang))}
                    <span class="rs-badge">${escapeHtml(t(`group_${tpl.group}`) === `group_${tpl.group}` ? tpl.group : t(`group_${tpl.group}`))}</span>
                </div>
                <small class="rs-muted">${escapeHtml(packText(tpl.desc, lang))}</small>
            </div>
            <div class="rs-tpl-actions"></div>
        `;
        const actionsHost = row.querySelector('.rs-tpl-actions');
        for (const action of actions) {
            const btn = document.createElement('div');
            btn.className = `menu_button rs-btn ${action.cls ?? ''}`;
            btn.innerHTML = `<i class="fa-solid ${action.icon}"></i>`;
            btn.setAttribute('title', t(action.titleKey));
            btn.addEventListener('click', () => action.run(tpl, row, packEl));
            actionsHost.appendChild(btn);
        }
        return row;
    };

    const packSection = (pack, badgeKey, templates) => {
        const details = document.createElement('details');
        details.className = 'rs-pack';
        details.innerHTML = `
            <summary>
                <b>${escapeHtml(packText(pack.name, lang))}</b>
                <span class="rs-badge" data-rs-i18n="${badgeKey}"></span>
                <span class="rs-badge">${templates.length}</span>
                <small class="rs-muted rs-pack-desc">${escapeHtml(packText(pack.desc, lang))}</small>
            </summary>
            <div class="rs-pack-body">
                <div class="rs-pack-bar">
                    ${scopeSelectHtml()}
                    <div class="menu_button rs-btn rs-add-checked"><i class="fa-solid fa-plus"></i> <span data-rs-i18n="add_checked"></span></div>
                </div>
                <div class="rs-pack-items"></div>
            </div>
        `;
        const items = details.querySelector('.rs-pack-items');
        const scopeSel = details.querySelector('.rs-scope-select');
        const addAction = {
            icon: 'fa-plus', titleKey: 'add_one',
            run: async (tpl) => { await addTemplatesToScope([tpl], scopeSel.value); },
        };
        const toMyAction = {
            icon: 'fa-bookmark', titleKey: 'save_to_my',
            run: (tpl) => {
                addMyTemplate(structuredClone(tpl));
                toast()?.success(t('tpl_saved'));
            },
        };
        for (const tpl of templates) {
            items.appendChild(templateRow(tpl, details, [addAction, toMyAction]));
        }
        items.querySelectorAll('.rs-tpl-row').forEach((row, i) => { row._tpl = templates[i]; });
        details.querySelector('.rs-add-checked').addEventListener('click', async () => {
            const picked = [...items.querySelectorAll('.rs-tpl-row')]
                .filter(row => row.querySelector('.rs-tpl-check').checked)
                .map(row => row._tpl);
            if (!picked.length) {
                toast()?.warning(t('nothing_checked'));
                return;
            }
            await addTemplatesToScope(picked, scopeSel.value);
        });
        localize(details);
        return details;
    };

    const myTemplatesSection = (templates) => {
        const pack = {
            name: { en: 'My templates', ru: 'Мои шаблоны' },
            desc: { en: '', ru: '' },
        };
        const details = packSection(pack, 'badge_my', templates);
        details.open = true;
        // Extra per-row actions: rename + delete.
        const items = details.querySelector('.rs-pack-items');
        items.querySelectorAll('.rs-tpl-row').forEach((row) => {
            const tpl = row._tpl;
            const actionsHost = row.querySelector('.rs-tpl-actions');
            const renameBtn = document.createElement('div');
            renameBtn.className = 'menu_button rs-btn';
            renameBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
            renameBtn.setAttribute('title', t('tpl_rename'));
            renameBtn.addEventListener('click', async () => {
                const name = await callGenericPopup(t('tpl_name_prompt'), POPUP_TYPE.INPUT ?? 3, packText(tpl.name, lang));
                if (!name || typeof name !== 'string' || !name.trim()) return;
                updateMyTemplate(tpl.id, { name: name.trim() });
                renderList();
            });
            const deleteBtn = document.createElement('div');
            deleteBtn.className = 'menu_button rs-btn rs-danger';
            deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
            deleteBtn.setAttribute('title', t('tpl_delete'));
            deleteBtn.addEventListener('click', async () => {
                const ok = await callGenericPopup(t('confirm_delete_tpl'), POPUP_TYPE.CONFIRM ?? 2);
                if (ok !== (POPUP_RESULT?.AFFIRMATIVE ?? 1)) return;
                deleteMyTemplate(tpl.id);
                renderList();
            });
            actionsHost.append(renameBtn, deleteBtn);
        });
        return details;
    };

    const onlinePackSection = (entry) => {
        const details = document.createElement('details');
        details.className = 'rs-pack';
        details.innerHTML = `
            <summary>
                <b>${escapeHtml(packText(entry.name, lang))}</b>
                <span class="rs-badge" data-rs-i18n="badge_online"></span>
                ${Number.isFinite(entry.count) ? `<span class="rs-badge">${entry.count}</span>` : ''}
                <small class="rs-muted rs-pack-desc">${escapeHtml(packText(entry.desc, lang))}</small>
            </summary>
            <div class="rs-pack-body"><div class="rs-empty rs-empty-small" data-rs-i18n="catalog_loading"></div></div>
        `;
        localize(details);
        details.addEventListener('toggle', async () => {
            if (!details.open || onlineLoaded.has(entry.id)) return;
            try {
                const pack = await fetchOnlinePack(entry);
                onlineLoaded.set(entry.id, pack);
            } catch (err) {
                console.error(LOG, 'online pack failed', err);
                onlineLoaded.set(entry.id, 'error');
            }
            renderList();
        }, { once: true });
        return details;
    };

    const renderList = () => {
        const query = searchValue.trim().toLowerCase();
        list.textContent = '';

        const my = listMyTemplates().filter(tpl => templateMatches(tpl, query));
        if (my.length) list.appendChild(myTemplatesSection(my));

        for (const pack of bundledPacks) {
            const templates = pack.templates.filter(tpl => templateMatches(tpl, query));
            if (!templates.length) continue;
            list.appendChild(packSection(pack, 'badge_bundled', templates));
        }

        if (onlineEntries) {
            for (const entry of onlineEntries) {
                if (BUNDLED.includes(entry.id)) continue;
                const loaded = onlineLoaded.get(entry.id);
                if (loaded && loaded !== 'error') {
                    const templates = loaded.templates.filter(tpl => templateMatches(tpl, query));
                    if (!templates.length) continue;
                    list.appendChild(packSection(loaded, 'badge_online', templates));
                } else if (loaded === 'error') {
                    const note = document.createElement('div');
                    note.className = 'rs-note rs-note-warn';
                    note.textContent = `${packText(entry.name, lang)}: ${t('online_pack_failed')}`;
                    list.appendChild(note);
                } else if (!query) {
                    list.appendChild(onlinePackSection(entry));
                }
            }
        }

        if (!list.children.length) {
            list.innerHTML = `<div class="rs-empty" data-rs-i18n="catalog_empty"></div>`;
            localize(list);
        }
    };

    body.querySelector('.rs-online-btn').addEventListener('click', async (event) => {
        const btn = event.currentTarget;
        btn.classList.add('rs-busy');
        try {
            onlineEntries = await fetchOnlineIndex();
            if (!onlineEntries.length) toast()?.info(t('online_empty'));
        } catch (err) {
            console.error(LOG, 'online catalog failed', err);
            toast()?.warning(t('online_failed'));
            onlineEntries = onlineEntries ?? [];
        } finally {
            btn.classList.remove('rs-busy');
        }
        renderList();
    });

    searchEl.addEventListener('input', debounce(() => {
        searchValue = searchEl.value;
        renderList();
    }, 200));

    renderList();
    void nav;
}
