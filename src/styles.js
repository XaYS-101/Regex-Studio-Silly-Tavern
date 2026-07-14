// Inline-style constants for visual regex scripts, built on ST theme
// variables so the boxes match any user theme. Shared by the bundled packs'
// authoring (kept in sync manually) and the constructor. Leaf module.

export const STYLE_PRESETS = {
    frame: 'border:1px solid var(--SmartThemeBorderColor);border-left:3px solid var(--SmartThemeQuoteColor);border-radius:8px;padding:6px 12px;margin:6px 0;background-color:var(--SmartThemeBlurTintColor);',
    pill: 'display:inline-block;border:1px solid var(--SmartThemeBorderColor);border-radius:999px;padding:1px 10px;margin:2px 6px 2px 0;background-color:var(--SmartThemeBlurTintColor);',
    mono: 'font-family:monospace;font-size:.95em;border:1px solid var(--SmartThemeBorderColor);border-radius:6px;padding:6px 10px;margin:6px 0;background-color:rgba(0,0,0,.25);',
    note: 'font-style:italic;border:1px solid var(--SmartThemeBorderColor);border-radius:4px;padding:10px 14px;margin:6px 0;background-color:var(--SmartThemeBlurTintColor);white-space:pre-wrap;',
    bubble: 'display:inline-block;border:1px solid var(--SmartThemeBorderColor);border-radius:14px;padding:8px 12px;margin:6px 0;max-width:75%;background-color:var(--SmartThemeBlurTintColor);white-space:pre-wrap;',
    faded: 'opacity:.65;font-style:italic;',
};

/** Which HTML wrapper a style preset uses. */
export const STYLE_TAGS = {
    frame: 'div',
    pill: 'span',
    mono: 'div',
    note: 'div',
    bubble: 'div',
    faded: 'span',
};

/** Style keys that keep line breaks (fenced-block content). */
export const PRE_WRAP_STYLES = new Set(['note', 'bubble']);
