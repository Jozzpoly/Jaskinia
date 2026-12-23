// Pokój na prawdziwym Cloudflare (podgląd gałęzi): czy obiekt poznaje swoją nazwę, czy połączenia działają i czy budzik kładzie wersję w domu
// node proby/wspolna/podglad.mjs https://<gałąź>-jaskinia.jozzpoly.workers.dev   (tylko podgląd: kładzie tam próbną pracę jawnym kluczem podglądu)
import { uczestnik, lacznik } from '../../public/praca-wspolna.mjs';
const D = process.argv[2], klucz = (await (await fetch(D + '/api/srodowisko/opis?czesci=klucz_probny')).json()).klucz_probny; // jawny klucz podglądu
console.log('klucz próbny:', !!klucz); const H = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
const api = async (u, c, h = H) => { const o = await fetch(D + u, { method: c ? 'POST' : 'GET', headers: h, body: c ? JSON.stringify(c) : undefined }); return { status: o.status, ...(await o.json().catch(() => ({}))) }; };
const op = () => 'podglad-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const g = await api('/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Próba pokoju', opis: 'x', adres: D + '/x' } }), p = await api('/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Praca próbna', gosc: g.rzecz, stan: { a: 1, l: [{ id: 'x', v: 1 }] } } });
console.log('praca', p.status, p.rzecz, (p.blad || '').slice(0, 200)); const id = p.rzecz;
const r = await api('/api/praca/' + id); console.log('GET', r.status, JSON.stringify(r.stan), r.obecni && r.obecni.length, (r.blad || '').slice(0, 200));
const okno = (k, h) => { const u = uczestnik({ k }), X = { u, nie: [] }; X.l = lacznik({ k, u, gniazdo: () => new WebSocket(D.replace('http', 'ws') + '/api/praca/' + id, h ? { headers: h } : {}), na: { nie: (d) => X.nie.push(d.powod), punkt: (x) => { X.p = x; } } }); return X; };
const A = okno('podglad00001', { authorization: H.authorization }), G = okno('podglad00002'), pauza = (ms) => new Promise((o) => setTimeout(o, ms)); for (let i = 0; i < 60 && !(A.l.gotowe && G.l.gotowe); i++) await pauza(100);
console.log('weszli', A.l.gotowe, G.l.gotowe, 'obecnych', A.l.obecni.length); const t0 = Date.now(); A.u.zmien({ nowy: { ...A.u.stan, a: 2 }, ciag: 'g', nazwa: 'dwa' }); A.l.pchnij(); while (G.u.stan.a !== 2 && Date.now() - t0 < 5000) await pauza(5); console.log('ruch doszedł do gościa w', Date.now() - t0, 'ms', G.u.stan.a);
const z = await api('/api/praca/' + id + '/l/:x/v', { na: 9, nazwa: 'dziewięć' }); await pauza(400); console.log('agent bez okna', z.ok, G.u.stan.l[0].v, A.nie.join()); await pauza(24000);
const w = await api('/api/srodowisko/rzecz?historia=3&id=' + id, null, {}); console.log('po 24 s ciszy w domu wersja nr', w.rzecz && w.rzecz.numer, JSON.stringify(w.rzecz && w.rzecz.cechy.stan)); A.l.zamknij(); G.l.zamknij(); process.exit(0);
