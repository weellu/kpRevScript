// Testiymparisto EnhancedLitmusView.user.js:lle.
//
// Oikealle Litmus-sivulle ei paase ilman tarkastajan tunnuksia, joten koko
// userscript ajetaan jsdomissa: aito Leaflet, synteettinen Litmus-DOM ja
// LitmusTest.jsonData, ja GM_*-rajapinnat tynkina. Testit katsovat sen
// jalkeen mita skripti oikeasti tuotti -- DOM:ia, Leaflet-tasoja, popupeja
// ja lahteneita Overpass-kyselyita.
import { JSDOM } from 'jsdom';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = fs.readFileSync(path.join(ROOT, 'EnhancedLitmusView.user.js'), 'utf8');
const LEAFLET = fs.readFileSync(require.resolve('leaflet/dist/leaflet.js'), 'utf8');

// Kaksi katkoa 30 m paassa toisistaan -> saturaatio.
export const DATA = {
    ourCache: { id: 1, name: 'Saturoiva', gcCode: 'GC00001', latLng: [61.5000, 23.8000], typeID: 2 },
    ourWaypoints: [],
    otherCaches: {
        92: { id: 92, name: 'Liian lahella', gcCode: 'GC00092', latLng: [61.50027, 23.80000], typeID: 2, css: '' },
        93: { id: 93, name: 'Pohjoinen', gcCode: 'GC00093', latLng: [61.5020, 23.8000], typeID: 2, css: '' }
    },
    otherWaypoints: {},
    resultItems: [{ ourCacheID: 1, otherCacheID: 92, level: 2, levelLabel: 'WARNING' }]
};

// Sivun oma alapalkki, jonka skriptin pitaa loytaa ja piilottaa.
const BAR = radius => `
  <div class="litmus-footer"><div class="footerbar">
    <span>Filters:</span><button>Archived</button>
    <span>Query Radius:</span>
    <div class="btn-group dropup">
      <button type="button" class="dropdown-toggle">${radius} <span class="caret"></span></button>
      <ul class="dropdown-menu"><li><a data-v="161">161 m</a></li><li><a data-v="804.7">804.7 m</a></li></ul>
    </div>
    <span>Lat/Lng:</span><input placeholder="N 61 30.000 E 023 48.000">
  </div></div>`;

export function boot(data = DATA, opts = {}) {
    const dom = new JSDOM(
        `<!doctype html><html><body><div class="ProximityMap"><div id="map">google</div></div>${BAR(opts.radius || '804.7 m')}</body></html>`,
        { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://admin.geocaching.com/LitmusTest/1' });
    const { window } = dom;
    // Leaflet tarvitsee kartalle mitat; jsdomissa kaikki on nollan kokoista.
    for (const prop of ['clientWidth', 'offsetWidth']) {
        Object.defineProperty(window.HTMLElement.prototype, prop, { get() { return 600; } });
    }
    for (const prop of ['clientHeight', 'offsetHeight']) {
        Object.defineProperty(window.HTMLElement.prototype, prop, { get() { return 500; } });
    }
    window.HTMLElement.prototype.getBoundingClientRect = () =>
        ({ x: 0, y: 0, top: 0, left: 0, right: 600, bottom: 500, width: 600, height: 500 });

    const store = { mml_api_key_prompted: true };
    Object.assign(window, {
        GM_getValue: (k, d) => (k in store ? store[k] : d),
        GM_setValue: (k, v) => { store[k] = v; },
        GM_deleteValue: k => { delete store[k]; },
        GM_registerMenuCommand: () => {},
        GM_getResourceText: () => '',
        GM_addStyle: () => {},
        GM_setClipboard: v => { window.__clip = v; },
        unsafeWindow: window
    });
    if (opts.xhr) { window.GM_xmlhttpRequest = opts.xhr; }
    window.prompt = () => null;
    window.LitmusTest = { jsonData: data };

    window.eval(LEAFLET);
    // Nappaa skriptin luoma karttaolio talteen.
    const origMap = window.L.map;
    window.L.map = function (...a) { const m = origMap.apply(this, a); window.__kpMap = m; return m; };

    const errors = [];
    window.addEventListener('error', e => errors.push(String(e.message)));
    window.eval(SCRIPT);
    return { window, doc: window.document, map: () => window.__kpMap, store, errors };
}

export const tick = (window, ms = 60) => new Promise(r => window.setTimeout(r, ms));

// Overpass-tynka: vastaa "maalla, ei rakennusta" jokaiseen kysyttyyn pisteeseen.
export const okXhr = o => {
    const n = (decodeURIComponent(o.data).match(/is_in/g) || []).length;
    setTimeout(() => o.onload({
        status: 200,
        responseText: JSON.stringify({ elements: Array.from({ length: n }, () => ({ tags: { total: '0' } })) })
    }), 0);
};

// Pikku apureita testeille.
export const R = 6371000;
const rad = Math.PI / 180;

// Piste metrien ja suuntiman paassa lahtopisteesta (sama kaava kuin skriptissa).
export function at(base, metres, deg) {
    const d = metres / R, t = deg * rad, f1 = base[0] * rad, l1 = base[1] * rad;
    const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(t));
    const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
    return [f2 / rad, ((l2 / rad + 540) % 360) - 180];
}

export function reporter() {
    const state = { fails: 0 };
    state.ok = (cond, msg, extra) => {
        console.log((cond ? '  PASS ' : '  FAIL ') + msg + (extra !== undefined ? '  ' + extra : ''));
        if (!cond) { state.fails++; }
    };
    state.done = () => {
        console.log(state.fails ? '\n' + state.fails + ' FAILURES' : '\nALL PASS');
        process.exit(state.fails ? 1 : 0);
    };
    return state;
}
