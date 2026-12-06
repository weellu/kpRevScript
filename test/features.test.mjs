// Savutesti muille ominaisuuksille: alapalkin piilotus ja oma Query Radius,
// koordinaattipoiminta (etaisyys + suuntima katkolta), listan etaisyydet,
// vapaiden paikkojen ehdotus ja maastotarkistuksen Overpass-kysely.
import { boot, tick, okXhr, DATA, reporter } from './harness.mjs';

const { ok, done } = reporter();

console.log('[1] Sivun alapalkki ja oma tyokalurivi');
const base = boot(DATA, { xhr: okXhr });
await tick(base.window, 200);
{
    const doc = base.doc;
    const bar = doc.querySelector('.footerbar');
    ok(bar.closest('.kp-bar-hidden') !== null || bar.classList.contains('kp-bar-hidden'),
        'sivun oma alapalkki piilotettu');
    const toolbar = doc.querySelector('.kp-toolbar');
    ok(toolbar && toolbar.style.display !== 'none', 'oma tyokalurivi nakyy');
    ok(/Query Radius|Sadenta|Säde/i.test(toolbar.textContent), 'tyokalurivilla on sadevalinta',
        JSON.stringify(toolbar.textContent.slice(0, 60)));
    ok(doc.getElementById('kp-map') !== null, 'oma kartta luotiin');
}

console.log('\n[2] Koordinaattipoiminta: etaisyys ja suuntima katkolta');
{
    const L = base.window.L, map = base.map();
    base.doc.querySelector('a[title="Poimi koordinaatit"]')
        .dispatchEvent(new base.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    // Klikkaus 500 m katkosta pohjoiseen.
    map.fire('click', { latlng: L.latLng(61.50450, 23.80000) });
    await tick(base.window, 20);
    const meta = base.doc.querySelector('.kp-coord-meta');
    ok(meta !== null && /Kätköltä/.test(meta.textContent), 'koordinaattilaatikko kertoo etaisyyden katkolta');
    ok(/50[01] m|0,5 km/.test(meta.textContent), 'etaisyys on noin 500 m', JSON.stringify(meta.textContent));
    ok(/\b0°\s*N|\bN\b/.test(meta.textContent), 'suuntima on pohjoinen', JSON.stringify(meta.textContent));
    const input = base.doc.querySelector('.kp-coord-input');
    ok(/^N 61° \d\d\.\d\d\d' E 023° \d\d\.\d\d\d'$/.test(input.value), 'koordinaatti DDM-muodossa', input.value);
    let dashed = 0;
    map.eachLayer(l => { if (l instanceof L.Polyline && !(l instanceof L.Polygon) && l.options.dashArray) { dashed++; } });
    ok(dashed === 1, 'katkolta piirretaan katkoviiva', dashed);
    const dist = base.doc.querySelector('#kp-list .kp-dist');
    ok(dist !== null && /m|km/.test(dist.textContent), 'lista nayttaa etaisyydet poimittuun pisteeseen',
        dist && JSON.stringify(dist.textContent));
}

console.log('\n[3] Vapaiden paikkojen ehdotus ja maastotarkistus');
{
    const queries = [];
    const spy = o => { queries.push(decodeURIComponent(o.data || '')); okXhr(o); };
    const s = boot(DATA, { xhr: spy });
    await tick(s.window, 200);
    s.doc.querySelector('a[title="Ehdota vapaita paikkoja"]')
        .dispatchEvent(new s.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await tick(s.window, 40);
    const L = s.window.L;
    const pins = [];
    s.map().eachLayer(l => { if (l instanceof L.Marker && l.options.draggable) { pins.push(l); } });
    ok(pins.length > 0, 'ehdotuksia syntyi', pins.length + ' kpl');
    ok(pins.every(p => p.options.draggable), 'nastat ovat raahattavia');
    const nb = L.latLng(DATA.otherCaches[92].latLng);
    ok(pins.every(p => p.getLatLng().distanceTo(nb) >= 161), 'kaikki ehdotukset naapurin ulkopuolella',
        pins.map(p => Math.round(p.getLatLng().distanceTo(nb))).join(' / ') + ' m');
    ok(queries.length > 0, 'maastotarkistus kysyi Overpassilta');
    ok(/is_in\(/.test(queries[0]) && /area\.a/.test(queries[0]),
        'kysely kayttaa is_in + area.a -muotoa (way.a ei loyda jarvia)');
    ok(/out count/.test(queries[0]), 'kysely pyytaa vain lukumaaran, ei geometriaa');
    const box = s.doc.querySelector('.kp-spotbox');
    ok(box !== null && !/ei vastannut/.test(box.textContent), 'maastoa ei ilmoiteta epaonnistuneeksi',
        JSON.stringify((box ? box.textContent : '').slice(0, 60)));
    ok(s.errors.length === 0, 'ei virheita', JSON.stringify(s.errors));
}

ok(base.errors.length === 0, '\nperusistunnossa ei virheita', JSON.stringify(base.errors));
done();
