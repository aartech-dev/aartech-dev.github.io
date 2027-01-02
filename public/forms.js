// The stay-in-touch and sponsorship forms: <form data-send="contact"> and <form data-send="sponsor">.
// The answers go to the shop's public service, and from there to the AART admin site. If that fails,
// the page offers to write them as an email instead, so nobody's answers are lost.
(() => {
    const SERVICE = "https://aart-shop.a10y.workers.dev", LISTS = ["channels", "wants", "topics"];
    const T = (s, ...a) => window.aartT ? window.aartT(s, ...a) : s;
    const start = () => document.querySelectorAll("form[data-send]").forEach(f => {
        const $ = s => f.querySelector(s), err = $(".err"), button = $("[type=submit]");
        // One reference for each visit, so sending again corrects the first one.
        const ref = crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
        const answers = () => {
            const d = new FormData(f), b = {};
            for (const k of new Set(d.keys())) b[k] = LISTS.includes(k) ? d.getAll(k) : k === "agree" ? true : String(d.get(k)).trim();
            return b;
        };
        const asText = () => Object.entries(answers()).filter(([k, v]) => k !== "extra" && v && v.length !== 0).map(([k, v]) => k.replace(/_/g, " ") + ": " + (v === true ? "yes" : [v].flat().join(", "))).join("\n");
        const say = (where, focus) => { [$(".sent"), $(".instead")].forEach(x => x.hidden = x !== where); if (where) { where.scrollIntoView({ block: "nearest" }); if (focus) where.focus(); } };
        $("[data-copy]").onclick = async e => { try { await navigator.clipboard.writeText(f.dataset.subject + "\n\n" + asText()); e.target.textContent = T("Copied"); } catch { /* they can still use the email button */ } };
        f.addEventListener("submit", async e => {
            e.preventDefault();
            err.textContent = ""; say(null);
            const bad = [...f.querySelectorAll("[required]")].find(i => !i.checkValidity() || (i.type !== "checkbox" && !i.value.trim()));
            const noTopic = f.dataset.send === "contact" && !$("[name=topics]:checked");
            if (bad || noTopic) {
                err.textContent = T(noTopic && !bad ? "Please tick at least one thing to hear about." : bad.type === "email" && bad.value ? "Please check your email address." : bad.type === "checkbox" ? "Please tick the box to agree." : "Please fill in the fields marked *.");
                (bad || $("[name=topics]")).focus(); return;
            }
            const label = button.textContent;
            button.disabled = true; button.textContent = T("Sending…");
            const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
            const ok = await fetch(`${SERVICE}/${f.dataset.send}`, { method: "POST", signal: stop.signal, body: JSON.stringify({ ...answers(), ref, lang: window.AART_LANG || "en" }) }).then(r => r.ok, () => false);
            clearTimeout(timer);
            button.disabled = false; button.textContent = label;
            if (!ok) $("[data-email]").href = `mailto:sales@aart.dev?subject=${encodeURIComponent(f.dataset.subject)}&body=${encodeURIComponent(asText())}`;
            if (ok) $(".row").hidden = true;
            say($(ok ? ".sent" : ".instead"), true);
        });
    });
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
