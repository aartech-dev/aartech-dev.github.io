// Talks to the shop's public service: prices out, notes of expected orders in.
//
// Shop prices are set in the AART admin site. They come from a small public list, by product id.
// If the list can't be read within 3 seconds, the page keeps the prices it was published with.
//   aartPriced(products)        put the current prices into a list of products, then go on
//   aartGbp(27.5)               "£27.50"
//   <span data-price="remora2"> filled in on the page
//
// When a buyer makes an order file, aartNote() tells AART to expect their email: reference, name,
// email, country and items, never the address or phone. The order file works even if this fails.
(() => {
    const SERVICE = "https://aart-shop.a10y.workers.dev";
    window.aartGbp = n => "£" + (Number.isInteger(+n) ? +n : (+n).toFixed(2));
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 3000);
    const prices = fetch(SERVICE + "/prices.json", { signal: stop.signal })
        .then(r => r.ok ? r.json() : {})
        .then(d => Object.fromEntries(Object.entries(d.prices || {}).filter(([, v]) => typeof v === "number" && v > 0)))
        .catch(() => ({}))
        .finally(() => clearTimeout(timer));
    // One reference for each visit, so pressing the button again corrects the note.
    const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    window.aartOrderRef = "AART-" + [...crypto.getRandomValues(new Uint8Array(6))].map(n => LETTERS[n % 32]).join("");
    window.aartNote = note => fetch(SERVICE + "/expected", { method: "POST", keepalive: true, body: JSON.stringify({ ...note, ref: window.aartOrderRef, lang: document.documentElement.lang }) }).catch(() => {});
    window.aartPriced = list => prices.then(p => {
        list.forEach(x => { if (Object.hasOwn(p, x.id)) x.price_gbp = p[x.id]; });
        return list;
    });
    const ready = new Promise(go => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go());
    Promise.all([prices, ready]).then(([p]) => document.querySelectorAll("[data-price]").forEach(el => {
        // Keep the page's own style: £30 stays £30, £30.00 stays £30.00.
        const v = p[el.dataset.price];
        if (v) el.textContent = /\.\d\d$/.test(el.textContent) ? "£" + v.toFixed(2) : window.aartGbp(v);
    }));
})();
