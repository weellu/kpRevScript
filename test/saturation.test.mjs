// 161 m:n saturaatiosaanto koskee katkojen valista etaisyytta, ei saman
// katkon omien pisteiden valista. Taman testin pitaa kaatua, jos
// tarkastettavan katkon omat pisteet palaavat estelistaan (bugi 1.07:ssa).
import { boot, tick, okXhr, at, reporter } from './harness.mjs';

const { ok, done } = reporter();

// Tarkastettava multi. Omat pisteet ovat tahallaan kaukana ainoasta
// naapurista, joten mika tahansa varoitus niiden lahella voi tulla vain
// omien pisteiden laskemisesta.
const CACHE  = [61.5000, 23.8000];
const STAGE2 = at(CACHE, 300, 90);    // oma etappi 300 m itaan
const FINAL  = at(CACHE, 500, 0);     // oma final 500 m pohjoiseen
const NB     = at(FINAL, 100, 0);     // naapuri 100 m finalista -> aito ristiriita

const MULTI = {
    ourCache: { id: 1, name: 'Multi', gcCode: 'GC00001', latLng: CACHE, typeID: 3 },
    ourWaypoints: [
        { id: 11, name: 'Etappi', parentCacheGCCode: 'GC00001', latLng: STAGE2, typeID: 219 },
        { id: 12, name: 'Final', parentCacheGCCode: 'GC00001', latLng: FINAL, typeID: 220 }
    ],
    otherCaches: { 92: { id: 92, name: 'Naapuri', gcCode: 'GC00092', latLng: NB, typeID: 2, css: '' } },
    otherWaypoints: {},
    resultItems: [{ ourCacheID: 1, ourWaypointID: 12, otherCacheID: 92, level: 2, levelLabel: 'WARNING' }]
};

async function session() {
    const s = boot(MULTI, { xhr: okXhr });
    await tick(s.window, 200);
    const L = s.window.L, map = s.map();
    s.doc.querySelector('a[title="Ehdota vapaita paikkoja"]')
        .dispatchEvent(new s.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await tick(s.window, 20);
    const pins = [];
    map.eachLayer(l => { if (l instanceof L.Marker && l.options.draggable) { pins.push(l); } });
    return { ...s, L, map, pins, box: () => (s.doc.querySelector('.kp-spotbox') || {}).textContent || '' };
}

function dragTo(marker, ll) { marker.fire('dragstart'); marker.setLatLng(ll); marker.fire('drag'); marker.fire('dragend'); }
const clearTxt = html => (html.match(/Lähin[^<]*<span[^>]*>([^<]*)/) || [])[1];

console.log('[1] 30 m tarkastettavan katkon omista nollakoordinaateista');
{
    const s = await session();
    const pin = s.pins[0];
    dragTo(pin, s.L.latLng(at(CACHE, 30, 90)));
    await tick(s.window, 20);
    const html = String(pin.getPopup().getContent());
    ok(!/alle 161 m/.test(html), 'ei saturaatiota', clearTxt(html));
    ok(/kp-pin-ok/.test(pin.getElement().innerHTML), 'nasta pysyy vihreana');
    ok(!/alle 161 m/.test(s.box()), 'laatikko sanoo samaa');
}

console.log('\n[2] 25 m katkon omasta toisesta fyysisesta pisteesta');
{
    const s = await session();
    const pin = s.pins[0];
    dragTo(pin, s.L.latLng(at(STAGE2, 25, 180)));
    await tick(s.window, 20);
    const html = String(pin.getPopup().getContent());
    ok(!/alle 161 m/.test(html), 'oma etappi ei estä', clearTxt(html));
}

console.log('\n[3] 30 m NAAPURIKATKOSTA saturoi yha');
{
    const s = await session();
    const pin = s.pins[0];
    dragTo(pin, s.L.latLng(at(NB, 30, 90)));
    await tick(s.window, 20);
    const html = String(pin.getPopup().getContent());
    ok(/alle 161 m/.test(html), 'naapuri estaa', clearTxt(html));
    ok(/kp-pin-over/.test(pin.getElement().innerHTML), 'nasta muuttuu punaiseksi');
    ok(/GC00092/.test(html), 'nimeaa katkon johon ollaan liian lahella');
}

console.log('\n[4] Sanamuoto ja itse ehdotukset');
{
    const s = await session();
    ok(/Lähin muun kätkön piste/.test(String(s.pins[0].getPopup().getContent())), 'teksti vastaa saantoa');
    const nb = s.L.latLng(NB);
    s.pins.forEach((p, i) => ok(p.getLatLng().distanceTo(nb) >= 166,
        `ehdotus ${i + 1} on naapurin ulkopuolella`, Math.round(p.getLatLng().distanceTo(nb)) + ' m'));
    // Final on 100 m naapurista; laillinen paikka saa olla aivan katkon oman
    // finalin vieressa, ja omia pisteita laskien ei koskaan olisi.
    const fin = s.L.latLng(FINAL);
    const nearest = Math.min(...s.pins.map(p => p.getLatLng().distanceTo(fin)));
    ok(nearest < 161, 'ehdotus saa osua 161 m sisaan katkon omasta finalista', Math.round(nearest) + ' m');
    ok(s.errors.length === 0, 'ei virheita', JSON.stringify(s.errors));
}

done();
