// AART languages: translates a page in place, from English, using one dictionary per language.
//
// A dictionary (i18n/<lang>.json beside this script, or window.AART_I18N[lang] set before it) maps
// English to the translation. A key is either an element's text, or, for an element that holds
// inline markup (a paragraph with a link or bold word), its whole inner HTML. Whitespace in keys
// and in the page is collapsed before matching. A key may hold {0}, {1}... to match numbers or
// names inside a sentence: "{0} motors catalogued" → "{0} katalogisierte Motoren".
//
// Content added later by the page's own scripts is translated as it appears. Anything inside
// translate="no" or .notranslate is left alone: use that on names, places and data people typed.
// English is the source, so no English dictionary is needed. A missing key simply stays English.
//
// The language comes from: the switcher (saved as "aart-lang", shared by every AART site), else the
// browser's languages, else English. Any element with [data-lang-switch] gets the switcher.
(() => {
    const LANGS = { en: "English", de: "Deutsch", fr: "Français", it: "Italiano", cs: "Čeština", es: "Español", pt: "Português" };
    const KEY = "aart-lang";
    const script = document.currentScript;
    const base = (script && script.dataset.dict) || (script ? script.src.replace(/[^/]*$/, "") : "") ;
    const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
    const browser = (navigator.languages || [navigator.language || "en"]).map(l => l.slice(0, 2).toLowerCase()).find(l => LANGS[l]);
    const lang = LANGS[saved] ? saved : (browser || "en");
    window.AART_LANG = lang;
    document.documentElement.lang = lang;

    // Changing language reloads the page. Remember what was in view (the nearest element with an id,
    // and how far down the screen it sat) so the reloaded page comes back to the same place, even
    // though its text, photos and products take a moment to arrive and change the page's height.
    const PLACE = "aart-lang-place";
    function reloadKeepingPlace() {
        try {
            let el = document.elementFromPoint(innerWidth / 2, Math.min(120, innerHeight / 3));
            while (el && el !== document.body && !el.id) el = el.parentElement;
            const id = el && el !== document.body ? el.id : "";
            sessionStorage.setItem(PLACE, JSON.stringify({ path: location.pathname + location.search + location.hash, id,
                top: id ? el.getBoundingClientRect().top : 0, y: scrollY }));
        } catch { /* best effort */ }
        location.reload();
    }
    window.aartReload = reloadKeepingPlace;
    (() => {
        let place = null;
        try { place = JSON.parse(sessionStorage.getItem(PLACE)); sessionStorage.removeItem(PLACE); } catch { /* none */ }
        if (!place || place.path !== location.pathname + location.search + location.hash) return;
        if ("scrollRestoration" in history) history.scrollRestoration = "manual";
        let stop = false;
        const quit = () => { stop = true; };
        ["wheel", "touchstart", "keydown", "mousedown"].forEach(e => addEventListener(e, quit, { once: true, passive: true }));
        const put = () => {
            if (stop) return;
            const el = place.id && document.getElementById(place.id);
            scrollTo(0, el ? el.getBoundingClientRect().top + scrollY - place.top : place.y);
        };
        const later = () => [0, 300, 900, 1800].forEach(ms => setTimeout(put, ms));
        document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", later) : later();
        addEventListener("load", later);
        document.addEventListener("aart-lang", later);
        setTimeout(() => { if ("scrollRestoration" in history) history.scrollRestoration = "auto"; }, 4000);
    })();

    const norm = s => s.replace(/\s+/g, " ").trim();
    const BLOCK = new Set("P,LI,TD,TH,DT,DD,H1,H2,H3,H4,H5,H6,FIGCAPTION,CAPTION,LABEL,BUTTON,A,OPTION,SUMMARY,LEGEND,SPAN,DIV,EM,STRONG,B,SMALL,TEXT,TSPAN,TITLE".split(","));
    const isBlock = el => BLOCK.has(el.tagName.toUpperCase());
    const skip = el => el.closest && el.closest('[translate="no"],.notranslate,script,style,code,pre,textarea,[contenteditable="true"]');
    let dict = null, pats = [];

    // Translate a string; also used by page scripts as window.aartT("English {0}", value).
    function t(s, ...args) {
        const out = look(norm(String(s)));
        let r = out == null ? String(s) : out;
        args.forEach((a, i) => { r = r.split("{" + i + "}").join(a); });
        return r;
    }
    window.aartT = t;
    const look = k => {
        if (!dict || !k) return null;
        if (k in dict) return dict[k];
        for (const [re, to] of pats) { const m = k.match(re); if (m) return to.replace(/\{(\d)\}/g, (_, i) => m[+i + 1]); }
        return null;
    };

    function attrs(el) {
        for (const a of ["placeholder", "title", "aria-label", "alt"]) {
            const v = el.getAttribute(a);
            if (v) { const o = look(norm(v)); if (o != null && o !== norm(v)) el.setAttribute(a, o); }
        }
        if (el.tagName === "INPUT" && /^(button|submit|reset)$/.test(el.type) && el.value) { const o = look(norm(el.value)); if (o != null && o !== norm(el.value)) el.value = o; }
    }

    function walk(node) {
        if (node.nodeType === 3) {
            const k = norm(node.nodeValue);
            if (!k || !/[A-Za-z]/.test(k)) return;
            const o = look(k);
            if (o != null && o !== k) { const m = node.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/); node.nodeValue = m[1] + o + m[2]; }
            return;
        }
        if (node.nodeType !== 1 || skip(node)) return;
        attrs(node);
        if (isBlock(node) && node.children.length) {
            const o = look(norm(node.innerHTML));
            if (o != null) { if (o !== norm(node.innerHTML)) node.innerHTML = o; return; }
        }
        for (const c of [...node.childNodes]) walk(c);
    }

    let busy = false;
    function run(root) {
        if (!dict || busy) return;
        busy = true;
        try { walk(root); } finally { busy = false; }
    }

    function switcher() {
        document.querySelectorAll("[data-lang-switch]:not([data-done])").forEach(box => {
            box.dataset.done = "1";
            const sel = document.createElement("select");
            sel.className = "lang-select";
            sel.id = "lang-select" + (box.id ? "-" + box.id : "");
            sel.setAttribute("aria-label", "Language");
            sel.setAttribute("translate", "no");
            sel.innerHTML = Object.entries(LANGS).map(([c, n]) => `<option value="${c}"${c === lang ? " selected" : ""}>${n}</option>`).join("");
            sel.addEventListener("change", () => { try { localStorage.setItem(KEY, sel.value); } catch { /* best effort */ } reloadKeepingPlace(); });
            box.append(sel);
        });
    }

    async function load() {
        if (lang === "en") return null;
        const inline = window.AART_I18N && window.AART_I18N[lang];
        if (inline) return inline;
        try { const r = await fetch(base + "i18n/" + lang + ".json"); if (r.ok) return await r.json(); } catch { /* stay English */ }
        return null;
    }

    const ready = new Promise(r => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r) : r());
    ready.then(switcher);
    Promise.all([load(), ready]).then(([d]) => {
        if (!d) return;
        dict = {};
        for (const [k, v] of Object.entries(d)) {
            const nk = norm(k);
            if (/\{\d\}/.test(nk)) pats.push([new RegExp("^" + nk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{\d\\\}/g, "(.+?)") + "$"), v]);
            else dict[nk] = v;
        }
        const tt = look(norm(document.title)); if (tt != null) document.title = tt;
        run(document.body);
        // Translate what the page adds later. Our own edits are dropped with takeRecords(), so the
        // observer never reacts to itself.
        const mo = new MutationObserver(ms => {
            for (const m of ms) {
                if (m.type === "characterData") run(m.target);
                else if (m.type === "attributes") { if (!skip(m.target)) attrs(m.target); }
                else for (const n of m.addedNodes) if (n.isConnected) run(n);
            }
            mo.takeRecords();
            switcher();
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label", "alt"] });
        // Pages that set document.title later (a track's name, say) are translated too.
        const te = document.querySelector("title");
        if (te) {
            const to = new MutationObserver(() => {
                const v = look(norm(document.title));
                if (v != null && v !== document.title) document.title = v;
                to.takeRecords();
            });
            to.observe(te, { childList: true, subtree: true, characterData: true });
        }
        document.dispatchEvent(new CustomEvent("aart-lang", { detail: lang }));
    });
})();
