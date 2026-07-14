// Small shared helpers. Leaf module — imports nothing from the extension.

export const LOG = '[RS]';

/** Escape a string for safe interpolation into HTML. Script names, patterns
 * and pack descriptions may come from imported files — treat everything as
 * hostile. */
export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Escape a literal string so it matches itself inside a RegExp. */
export function escapeRegexLiteral(value) {
    return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Trailing-edge debounce. */
export function debounce(fn, ms) {
    let timer = null;
    const wrapped = (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => { timer = null; fn(...args); }, ms);
    };
    wrapped.cancel = () => { clearTimeout(timer); timer = null; };
    return wrapped;
}

/** Trigger a browser download of a text payload. */
export function download(data, fileName, mime = 'application/json') {
    const blob = new Blob([data], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
}

/** A file-name-safe version of a script name. */
export function sanitizeFileName(name) {
    return String(name ?? 'script').replace(/[^a-zA-Z0-9а-яА-ЯёЁ _-]/g, '').trim() || 'script';
}

/** Human size of a JSON payload in KB. */
export function jsonKb(value) {
    try {
        return Math.round(JSON.stringify(value).length / 1024);
    } catch {
        return 0;
    }
}

/** Await-able pause. */
export function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
