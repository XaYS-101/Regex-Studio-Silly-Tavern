// EN/RU locale tables and the localization helpers. Russian is the default;
// 'auto' follows ST's UI language. Every user-facing string lives here — both
// locales are edited together in the same commit as the feature.

import { extension_settings } from '../../../../extensions.js';
import { MODULE } from './state.js';

const I18N = {
    en: {
        ext_name: 'Regex Studio',
        close: 'Close',
        toast_error: 'Something went wrong — check the console for [RS] errors.',
        st_incompatible: 'Regex Studio: the regex engine APIs are unavailable in this SillyTavern version.',
        rx_unavailable: 'The built-in Regex extension APIs are unavailable in this ST version.',

        // Header / tabs
        tab_scripts: 'Scripts',
        tab_catalog: 'Catalog',
        tab_constructor: 'Constructor',
        hdr_character: 'Character',
        hdr_preset: 'Preset',

        // Scopes
        scope_global: 'Global',
        scope_scoped: 'Character',
        scope_preset: 'Preset',
        scoped_none_note: 'Select a single character to edit the scripts stored in their card.',
        scoped_group_note: 'Group chat: character-card scripts can only be edited with a single character open.',
        preset_none_note: 'The active API has no selected preset that can hold regex scripts.',
        allow_toggle: 'Allow scripts',
        allow_off_note: 'Scripts are stored but INACTIVE — enable “Allow scripts” for them to run.',
        scope_empty: 'No scripts here yet.',
        scope_unavailable: 'This scope is unavailable right now.',

        // Scripts manager
        new_script: 'New script',
        import_here: 'Import JSON into this scope (native Regex exports work too)',
        export_all: 'Export all scripts of this scope',
        toggle_enabled: 'Enable / disable',
        script_name: 'Script name',
        select_script_hint: 'Select a script on the left — or add one from the Catalog.',
        duplicate_script: 'Duplicate',
        export_script: 'Export this script (native-compatible JSON)',
        save_to_my: 'Save to My templates',
        delete_script: 'Delete script',
        confirm_delete_script: 'Delete this regex script? This cannot be undone.',
        save_failed: 'Saving failed — the scripts were reloaded from ST.',
        import_scripts_ok: 'Imported scripts: ${n}',
        import_bad: 'Import failed: unsupported or corrupted file.',
        import_use_settings: 'This is a Regex Studio data file — import it in the extension settings.',

        // Script fields
        rx_find: 'Find regex',
        rx_replace: 'Replace with',
        rx_replace_hint: 'Use {{match}} for the whole match and $1…$9 for capture groups.',
        rx_trim: 'Trim out (one per line)',
        rx_placement: 'Affects',
        pl_user: 'User input',
        pl_ai: 'AI output',
        pl_slash: 'Slash commands',
        pl_wi: 'World Info',
        pl_reason: 'Reasoning',
        rx_disabled: 'Disabled',
        rx_md_only: 'Only format display (markdown)',
        rx_prompt_only: 'Only format prompt',
        rx_run_on_edit: 'Run on edit',
        rx_substitute: 'Macros in Find Regex',
        rx_sub_none: "Don't substitute",
        rx_sub_raw: 'Substitute (raw)',
        rx_sub_escaped: 'Substitute (escaped)',
        rx_min_depth: 'Min depth',
        rx_max_depth: 'Max depth',
        rx_valid: 'Regex is valid',
        rx_invalid: 'Invalid regex',

        // Tester / cheatsheet
        tester_title: 'Tester',
        tester_placeholder: 'Paste a sample text to test the script on…',
        tester_result: 'Result',
        tester_matches: '${n} match(es)',
        tester_no_match: 'No matches',
        cheatsheet_title: 'Regex cheatsheet',
        cs_anchors_title: 'Anchors',
        cs_anchors_body: '^ start of line · $ end of line · \\b word boundary · \\B not a word boundary',
        cs_classes_title: 'Character classes',
        cs_classes_body: '. any char · \\d digit · \\D not digit · \\w word char · \\W not word char · \\s whitespace · \\S not whitespace · [abc] set · [^abc] negated set · [a-z] range',
        cs_quant_title: 'Quantifiers',
        cs_quant_body: '* 0+ · + 1+ · ? 0 or 1 · {3} exactly 3 · {2,5} 2 to 5 · {2,} 2 or more · add ? for lazy (e.g. .*?)',
        cs_groups_title: 'Groups & references',
        cs_groups_body: '(abc) capture group ($1 in replace) · (?:abc) non-capturing · (?<name>abc) named · \\1 backreference · a|b alternation',
        cs_look_title: 'Lookarounds',
        cs_look_body: '(?=abc) lookahead · (?!abc) negative lookahead · (?<=abc) lookbehind · (?<!abc) negative lookbehind',
        cs_flags_title: 'Flags (after the closing /)',
        cs_flags_body: 'g all matches · i ignore case · m multiline ^$ · s dot matches newline · u unicode',
        cs_st_title: 'SillyTavern specifics',
        cs_st_body: 'Find Regex is stored as /pattern/flags. "Affects" picks where the script runs (user input, AI output, …). "Macros in Find Regex" substitutes {{macros}} before matching. Min/Max depth limit which messages are processed. In Replace, {{match}} is the whole match and $1…$9 are capture groups.',

        // Catalog
        catalog_search: 'Search templates…',
        catalog_loading: 'Loading…',
        catalog_empty: 'Nothing found.',
        browse_online: 'Browse online packs',
        online_failed: 'Online catalog is unavailable — showing bundled packs only.',
        online_empty: 'No extra online packs yet.',
        online_pack_failed: 'failed to load',
        badge_bundled: 'bundled',
        badge_online: 'online',
        badge_my: 'mine',
        add_one: 'Add to the selected scope',
        add_checked: 'Add checked',
        nothing_checked: 'Nothing is checked.',
        added_to_scope: 'Added scripts: ${n}',
        tpl_name_prompt: 'Template name',
        tpl_saved: 'Saved to My templates',
        tpl_rename: 'Rename template',
        tpl_delete: 'Delete template',
        confirm_delete_tpl: 'Delete this template? This cannot be undone.',
        group_cleanup: 'cleanup',
        group_formatting: 'formatting',
        group_visual: 'visual',
        group_token: 'tokens',
        group_custom: 'custom',

        // Constructor
        ctor_mode_visual: 'Visuals (display only)',
        ctor_mode_cleanup: 'Cleanup / replace',
        ctor_output: 'Generated script',
        ctor_sample: 'Sample text',
        ctor_save_script: 'Save as script',
        ctor_saved: 'Script saved',
        ctor_trigger: 'Trigger',
        ctor_trig_prefix: 'Line starting with “Word:”',
        ctor_trig_fence: 'Fenced ```block',
        ctor_trig_wrapper: 'Inline wrapper (||…||)',
        ctor_words: 'Trigger words (comma-separated)',
        ctor_words_ph: 'weather, погода',
        ctor_tag: 'Block tag',
        ctor_wrapper: 'Wrapper',
        ctor_wrapper_custom: 'Custom…',
        ctor_open: 'Opening',
        ctor_close: 'Closing',
        ctor_emoji: 'Emoji / label (optional)',
        ctor_style: 'Style',
        style_frame: 'Frame',
        style_pill: 'Pill',
        style_mono: 'Terminal box',
        style_note: 'Letter / note',
        style_bubble: 'Phone bubble',
        style_faded: 'Faded italic',
        style_spoiler: 'Spoiler (collapsible)',
        style_custom: 'Custom CSS…',
        ctor_bold: 'Bold content',
        ctor_custom_css: 'Custom inline CSS',
        ctor_css_warn: 'Only safe HTML survives ST sanitization: div/span/details and style attributes.',
        ctor_visual_note: 'Visual scripts are display-only (markdownOnly): the stored chat text and the prompt are never modified.',
        ctor_match: 'What to match',
        ctor_m_literal: 'Literal text',
        ctor_m_word: 'Whole word',
        ctor_m_line: 'Line starting with',
        ctor_m_between: 'Between two markers',
        ctor_m_raw: 'Raw regex (advanced)',
        ctor_text: 'Text',
        ctor_raw: 'Regex',
        ctor_action: 'Action',
        ctor_a_remove: 'Remove',
        ctor_a_replace: 'Replace with text',
        ctor_a_keep: 'Keep only the inner part',
        ctor_replacement: 'Replacement text',
        ctor_flag_i: 'Ignore case (i)',
        ctor_flag_m: 'Multiline ^$ (m)',
        ctor_flag_s: 'Dot matches newline (s)',
        ctor_also_user: 'Also apply to user input',
        ctor_prompt_only: 'Prompt only (chat display untouched)',
        ctor_need_words: 'Enter at least one trigger word.',
        ctor_need_tag: 'Enter a block tag (letters/digits only).',
        ctor_need_wrapper: 'Enter both opening and closing markers.',
        ctor_need_text: 'Enter the text to match.',
        ctor_spoiler_summary: 'Spoiler',
        ctor_preview: 'Display preview',
        ctor_preview_sample: 'sample content',

        // Settings drawer
        language: 'Language',
        lang_auto: 'Auto (follow ST)',
        open_studio: 'Open Regex Studio',
        opt_auto_allow: 'Auto-allow character/preset scripts on save',
        opt_confirm_delete: 'Confirm before deleting scripts',
        storage_usage: 'My templates: ${n} (~${kb} KB)',
        export_btn: 'Export data',
        import_btn: 'Import data',
        import_ok: 'Data imported.',
        clear_all_btn: 'Clear all data…',
        confirm_clear_all: 'Delete ALL Regex Studio data (My templates, settings)? ST\'s own regex scripts, characters and presets are NOT touched. This cannot be undone — export first if unsure.',
        clear_done: 'Regex Studio data cleared.',
    },
    ru: {
        ext_name: 'Regex Studio',
        close: 'Закрыть',
        toast_error: 'Что-то пошло не так — проверьте консоль на ошибки [RS].',
        st_incompatible: 'Regex Studio: API движка regex недоступны в этой версии SillyTavern.',
        rx_unavailable: 'API встроенного расширения Regex недоступны в этой версии ST.',

        // Header / tabs
        tab_scripts: 'Скрипты',
        tab_catalog: 'Каталог',
        tab_constructor: 'Конструктор',
        hdr_character: 'Персонаж',
        hdr_preset: 'Пресет',

        // Scopes
        scope_global: 'Глобальные',
        scope_scoped: 'Персонаж',
        scope_preset: 'Пресет',
        scoped_none_note: 'Откройте одиночного персонажа, чтобы редактировать скрипты его карточки.',
        scoped_group_note: 'Групповой чат: скрипты карточки можно править только с открытым одиночным персонажем.',
        preset_none_note: 'У активного API нет выбранного пресета, способного хранить regex-скрипты.',
        allow_toggle: 'Разрешить скрипты',
        allow_off_note: 'Скрипты сохранены, но НЕ АКТИВНЫ — включите «Разрешить скрипты», чтобы они работали.',
        scope_empty: 'Здесь пока нет скриптов.',
        scope_unavailable: 'Эта область сейчас недоступна.',

        // Scripts manager
        new_script: 'Новый скрипт',
        import_here: 'Импортировать JSON в эту область (родные экспорты Regex тоже подходят)',
        export_all: 'Экспортировать все скрипты этой области',
        toggle_enabled: 'Включить / выключить',
        script_name: 'Название скрипта',
        select_script_hint: 'Выберите скрипт слева — или добавьте из Каталога.',
        duplicate_script: 'Дублировать',
        export_script: 'Экспортировать этот скрипт (совместимо с родным Regex)',
        save_to_my: 'Сохранить в мои шаблоны',
        delete_script: 'Удалить скрипт',
        confirm_delete_script: 'Удалить этот regex-скрипт? Отменить будет нельзя.',
        save_failed: 'Сохранение не удалось — скрипты перечитаны из ST.',
        import_scripts_ok: 'Импортировано скриптов: ${n}',
        import_bad: 'Импорт не удался: неподдерживаемый или повреждённый файл.',
        import_use_settings: 'Это файл данных Regex Studio — импортируйте его в настройках расширения.',

        // Script fields
        rx_find: 'Найти (regex)',
        rx_replace: 'Заменить на',
        rx_replace_hint: 'Используйте {{match}} для всего совпадения и $1…$9 для групп захвата.',
        rx_trim: 'Вырезать (по строке на каждое)',
        rx_placement: 'Применяется к',
        pl_user: 'Ввод пользователя',
        pl_ai: 'Ответ ИИ',
        pl_slash: 'Slash-команды',
        pl_wi: 'World Info',
        pl_reason: 'Рассуждения (reasoning)',
        rx_disabled: 'Отключён',
        rx_md_only: 'Только отображение (markdown)',
        rx_prompt_only: 'Только промпт',
        rx_run_on_edit: 'Запускать при редактировании',
        rx_substitute: 'Макросы в Find Regex',
        rx_sub_none: 'Не подставлять',
        rx_sub_raw: 'Подставлять (как есть)',
        rx_sub_escaped: 'Подставлять (экранированно)',
        rx_min_depth: 'Мин. глубина',
        rx_max_depth: 'Макс. глубина',
        rx_valid: 'Регулярка корректна',
        rx_invalid: 'Некорректная регулярка',

        // Tester / cheatsheet
        tester_title: 'Тестер',
        tester_placeholder: 'Вставьте образец текста для проверки скрипта…',
        tester_result: 'Результат',
        tester_matches: 'Совпадений: ${n}',
        tester_no_match: 'Совпадений нет',
        cheatsheet_title: 'Шпаргалка по regex',
        cs_anchors_title: 'Якоря',
        cs_anchors_body: '^ начало строки · $ конец строки · \\b граница слова · \\B не граница слова',
        cs_classes_title: 'Классы символов',
        cs_classes_body: '. любой символ · \\d цифра · \\D не цифра · \\w символ слова · \\W не символ слова · \\s пробельный · \\S не пробельный · [abc] набор · [^abc] отрицание · [a-z] диапазон',
        cs_quant_title: 'Квантификаторы',
        cs_quant_body: '* 0+ · + 1+ · ? 0 или 1 · {3} ровно 3 · {2,5} от 2 до 5 · {2,} 2 и больше · добавьте ? для ленивого (например .*?)',
        cs_groups_title: 'Группы и ссылки',
        cs_groups_body: '(abc) группа захвата ($1 в замене) · (?:abc) без захвата · (?<name>abc) именованная · \\1 обратная ссылка · a|b альтернатива',
        cs_look_title: 'Просмотр вперёд/назад',
        cs_look_body: '(?=abc) lookahead · (?!abc) отрицательный lookahead · (?<=abc) lookbehind · (?<!abc) отрицательный lookbehind',
        cs_flags_title: 'Флаги (после закрывающего /)',
        cs_flags_body: 'g все совпадения · i без учёта регистра · m многострочные ^$ · s точка включает перенос строки · u юникод',
        cs_st_title: 'Особенности SillyTavern',
        cs_st_body: 'Find Regex хранится как /шаблон/флаги. «Применяется к» выбирает, где работает скрипт (ввод пользователя, ответ ИИ, …). «Макросы в Find Regex» подставляет {{макросы}} перед поиском. Мин./макс. глубина ограничивают обрабатываемые сообщения. В замене {{match}} — всё совпадение, $1…$9 — группы захвата.',

        // Catalog
        catalog_search: 'Поиск по шаблонам…',
        catalog_loading: 'Загрузка…',
        catalog_empty: 'Ничего не найдено.',
        browse_online: 'Обзор онлайн-паков',
        online_failed: 'Онлайн-каталог недоступен — показаны только встроенные паки.',
        online_empty: 'Дополнительных онлайн-паков пока нет.',
        online_pack_failed: 'не удалось загрузить',
        badge_bundled: 'встроенный',
        badge_online: 'онлайн',
        badge_my: 'мои',
        add_one: 'Добавить в выбранную область',
        add_checked: 'Добавить отмеченные',
        nothing_checked: 'Ничего не отмечено.',
        added_to_scope: 'Добавлено скриптов: ${n}',
        tpl_name_prompt: 'Название шаблона',
        tpl_saved: 'Сохранено в мои шаблоны',
        tpl_rename: 'Переименовать шаблон',
        tpl_delete: 'Удалить шаблон',
        confirm_delete_tpl: 'Удалить этот шаблон? Отменить будет нельзя.',
        group_cleanup: 'очистка',
        group_formatting: 'формат',
        group_visual: 'визуал',
        group_token: 'токены',
        group_custom: 'свой',

        // Constructor
        ctor_mode_visual: 'Оформление (только отображение)',
        ctor_mode_cleanup: 'Очистка / замена',
        ctor_output: 'Сгенерированный скрипт',
        ctor_sample: 'Образец текста',
        ctor_save_script: 'Сохранить как скрипт',
        ctor_saved: 'Скрипт сохранён',
        ctor_trigger: 'Триггер',
        ctor_trig_prefix: 'Строка, начинающаяся со «Слово:»',
        ctor_trig_fence: 'Кодовый ```блок',
        ctor_trig_wrapper: 'Обёртка в тексте (||…||)',
        ctor_words: 'Слова-триггеры (через запятую)',
        ctor_words_ph: 'weather, погода',
        ctor_tag: 'Тег блока',
        ctor_wrapper: 'Обёртка',
        ctor_wrapper_custom: 'Своя…',
        ctor_open: 'Открывающий',
        ctor_close: 'Закрывающий',
        ctor_emoji: 'Эмодзи / метка (необязательно)',
        ctor_style: 'Стиль',
        style_frame: 'Рамка',
        style_pill: 'Плашка',
        style_mono: 'Терминальный бокс',
        style_note: 'Письмо / записка',
        style_bubble: 'Пузырь сообщения',
        style_faded: 'Приглушённый курсив',
        style_spoiler: 'Спойлер (раскрывашка)',
        style_custom: 'Свой CSS…',
        ctor_bold: 'Содержимое жирным',
        ctor_custom_css: 'Свой inline-CSS',
        ctor_css_warn: 'Санитайзер ST пропускает только безопасный HTML: div/span/details и атрибуты style.',
        ctor_visual_note: 'Визуальные скрипты работают только на отображение (markdownOnly): текст чата и промпт не меняются.',
        ctor_match: 'Что искать',
        ctor_m_literal: 'Точный текст',
        ctor_m_word: 'Целое слово',
        ctor_m_line: 'Строку, начинающуюся с',
        ctor_m_between: 'Между двумя маркерами',
        ctor_m_raw: 'Сырой regex (продвинутое)',
        ctor_text: 'Текст',
        ctor_raw: 'Регулярка',
        ctor_action: 'Действие',
        ctor_a_remove: 'Удалить',
        ctor_a_replace: 'Заменить текстом',
        ctor_a_keep: 'Оставить только внутренность',
        ctor_replacement: 'Текст замены',
        ctor_flag_i: 'Без учёта регистра (i)',
        ctor_flag_m: 'Многострочные ^$ (m)',
        ctor_flag_s: 'Точка включает перенос (s)',
        ctor_also_user: 'Применять и к вводу пользователя',
        ctor_prompt_only: 'Только промпт (чат не трогается)',
        ctor_need_words: 'Введите хотя бы одно слово-триггер.',
        ctor_need_tag: 'Введите тег блока (только буквы/цифры).',
        ctor_need_wrapper: 'Введите открывающий и закрывающий маркеры.',
        ctor_need_text: 'Введите текст для поиска.',
        ctor_spoiler_summary: 'Спойлер',
        ctor_preview: 'Превью отображения',
        ctor_preview_sample: 'пример содержимого',

        // Settings drawer
        language: 'Язык',
        lang_auto: 'Авто (как в ST)',
        open_studio: 'Открыть Regex Studio',
        opt_auto_allow: 'Авторазрешать скрипты персонажа/пресета при сохранении',
        opt_confirm_delete: 'Подтверждать удаление скриптов',
        storage_usage: 'Моих шаблонов: ${n} (~${kb} КБ)',
        export_btn: 'Экспорт данных',
        import_btn: 'Импорт данных',
        import_ok: 'Данные импортированы.',
        clear_all_btn: 'Очистить все данные…',
        confirm_clear_all: 'Удалить ВСЕ данные Regex Studio (мои шаблоны, настройки)? Родные regex-скрипты ST, персонажи и пресеты НЕ трогаются. Отменить будет нельзя — если сомневаетесь, сначала сделайте экспорт.',
        clear_done: 'Данные Regex Studio очищены.',
    },
};

function stLanguage() {
    try {
        const lang = localStorage.getItem('language') || navigator.language || 'en';
        return lang.toLowerCase().startsWith('ru') ? 'ru' : 'en';
    } catch {
        return 'en';
    }
}

export function getLang() {
    const setting = extension_settings[MODULE]?.language ?? 'ru';
    if (setting === 'auto') return stLanguage();
    return setting === 'en' ? 'en' : 'ru';
}

/** t('key', { n: 3 }) — ${n} interpolation, lang → en → key fallback. */
export function t(key, vars = null) {
    const lang = getLang();
    let text = I18N[lang]?.[key] ?? I18N.en[key] ?? key;
    if (vars) {
        for (const [name, value] of Object.entries(vars)) {
            text = text.replaceAll('${' + name + '}', String(value));
        }
    }
    return text;
}

/**
 * Walk [data-rs-i18n] under root. Spec: "key" sets textContent;
 * "[attr]key" sets an attribute; multiple specs separated by ";".
 */
export function localize(root) {
    const nodes = root.querySelectorAll('[data-rs-i18n]');
    for (const node of nodes) {
        const spec = node.getAttribute('data-rs-i18n');
        if (!spec) continue;
        for (const part of spec.split(';')) {
            const trimmed = part.trim();
            if (!trimmed) continue;
            const match = trimmed.match(/^\[(.+?)\](.+)$/);
            if (match) node.setAttribute(match[1], t(match[2]));
            else node.textContent = t(trimmed);
        }
    }
    if (root.matches?.('[data-rs-i18n]')) {
        const spec = root.getAttribute('data-rs-i18n');
        const match = spec?.match(/^\[(.+?)\](.+)$/);
        if (spec && !match) root.textContent = t(spec);
        else if (match) root.setAttribute(match[1], t(match[2]));
    }
}
