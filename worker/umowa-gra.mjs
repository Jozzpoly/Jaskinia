// Druga część umowy okna (/umowa-okna): świat 3D z fizyką w jednym pliku (24 XII 2026, Opus Code). Przykład jest całym plikiem i działa tak, jak stoi:
// test (biblioteki.test.mjs, BI6) wycina go stąd i sprawdza składnię i nazwy, a ręka (proby/okna/gra-w-domu.mjs) nim jeździ.

export const PRZYKLAD_GRY = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><title>Auto z pudełka</title>
<style>html,body{height:100%;margin:0;overflow:hidden}canvas{display:block;width:100%;height:100%}</style></head>
<body class="jk">
<script type="module">
import * as THREE from 'three';
import Box3D from 'box3d';
import { sterowanie } from 'jaskinia/sterowanie';

// scena: to, co człowiek może zmienić, cofnąć i zostawić. Suwaki, kroki, link i drugie okno przychodzą same
const kolo = (id, nazwa, x, z, skreca) => ({ id, nazwa, x, z, r: 0.42, skreca });
const p = await jk.praca({
  nazwa: 'Auto z pudełka', format: 'auto-z-pudelka/1',
  poczatek: { moc: 400, obroty: 45, sprezyny: 4, przyczepnosc: 1.4, barwa: '#d9534a', 
    kola: [kolo('lp', 'lewe przednie', -0.95, -1.2, true), kolo('pp', 'prawe przednie', 0.95, -1.2, true), kolo('lt', 'lewe tylne', -0.95, 1.2, false), kolo('pt', 'prawe tylne', 0.95, 1.2, false)] },
  opis: { moc: { nazwa: 'Moc', od: 0, do: 2000, jedn: 'Nm', poza: true }, obroty: { nazwa: 'Obroty kół', od: 5, do: 120, jedn: 'rad/s', poza: true }, sprezyny: { nazwa: 'Sprężyny', od: 0.5, do: 12, jedn: 'Hz' },
    przyczepnosc: { nazwa: 'Przyczepność', od: 0, do: 3 }, barwa: { nazwa: 'Barwa' }, kola: { nazwa: 'Koła' }, 'kola.r': { nazwa: 'Promień', od: 0.15, do: 1.2, jedn: 'm' }, 'kola.x': { nazwa: 'W bok', od: -2, do: 2, jedn: 'm' }, 'kola.z': { nazwa: 'Wzdłuż', od: -3, do: 3, jedn: 'm' }, 'kola.skreca': { nazwa: 'Skręca' } }
});

const b = await Box3D(), def = b.b3DefaultWorldDef(); def.gravity = { x: 0, y: -9.8, z: 0 };
const swiat = b.b3CreateWorld(def), { b3_staticBody: STOI, b3_dynamicBody: RUSZA } = b.b3BodyType;
const cialo = (typ, x, y, z, czuwa, kolem) => { const d = b.b3DefaultBodyDef(); d.type = typ; d.enableSleep = !czuwa; d.allowFastRotation = !!kolem; d.position = { x, y, z }; return b.b3CreateBody(swiat, d); };
const ksztalt = (gestosc, tarcie) => { const s = b.b3DefaultShapeDef(); s.density = gestosc; s.baseMaterial = { ...s.baseMaterial, friction: tarcie }; return s; };

const obraz = new THREE.WebGLRenderer({ antialias: true }); document.body.append(obraz.domElement); obraz.shadowMap.enabled = true;
const scena = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(60, 1, 0.1, 500); scena.background = new THREE.Color('#9db4c8'); scena.fog = new THREE.Fog('#9db4c8', 60, 220);
const slonce = new THREE.DirectionalLight('#fff4e0', 3); slonce.castShadow = true; slonce.shadow.camera.left = slonce.shadow.camera.bottom = -25; slonce.shadow.camera.right = slonce.shadow.camera.top = 25; slonce.shadow.mapSize.set(2048, 2048);
scena.add(slonce, slonce.target, new THREE.HemisphereLight('#dfefff', '#6b6257', 1.4), new THREE.GridHelper(400, 200, '#6d7a86', '#8794a0'));
const pudlo = (x, y, z, barwa) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), new THREE.MeshStandardMaterial({ color: barwa, roughness: 0.7 })); m.castShadow = m.receiveShadow = true; scena.add(m); return m; };

b.b3CreateBoxShape(cialo(STOI, 0, -0.5, 0), ksztalt(1, 1), 200, 0.5, 200); pudlo(400, 1, 400, '#93a08f').position.y = -0.51;
const skrzynki = Array.from({ length: 40 }, (_, i) => { const g = { x: (i % 8 - 3.5) * 1.05, y: 0.5 + Math.floor(i / 8) * 1.02, z: -30 }, c = cialo(RUSZA, g.x, g.y, g.z); b.b3CreateBoxShape(c, ksztalt(20, 0.6), 0.5, 0.5, 0.5); return { c, g, q: b.b3Body_GetRotation(c), m: pudlo(1, 1, 1, '#c9a26b') }; });

let auto = null; // nadwozie, koła i ich obrazy; budowane ze sceny
const OS = { v: { x: 0.5, y: 0.5, z: 0.5 }, s: 0.5 }; // koło: x ramy w górę (sprężyna i skręt), z ramy w bok (oś)
function zbuduj(s, gdzie = { x: 0, y: 1.2, z: 0 }, obrot = null) {
  if (auto) { for (const k of auto.kola) { b.b3DestroyBody(k.c); scena.remove(k.m); } b.b3DestroyBody(auto.c); scena.remove(auto.m); }
  const c = cialo(RUSZA, gdzie.x, gdzie.y, gdzie.z, true), m = pudlo(1.5, 0.5, 3.2, s.barwa); b.b3CreateBoxShape(c, ksztalt(120, 0.5), 0.75, 0.25, 1.6); if (obrot) b.b3Body_SetTransform(c, gdzie, obrot);
  auto = { c, m, kola: s.kola.map((k) => {
    const p0 = { x: k.x, y: -0.2, z: k.z }, w = b.b3Body_GetWorldPoint(c, p0), q = cialo(RUSZA, w.x, w.y, w.z, true, true), j = b.b3DefaultWheelJointDef(); if (obrot) b.b3Body_SetTransform(q, w, obrot);
    b.b3CreateSphereShape(q, ksztalt(60, s.przyczepnosc), { center: { x: 0, y: 0, z: 0 }, radius: k.r });
    j.base = { ...j.base, bodyIdA: c, bodyIdB: q, localFrameA: { p: p0, q: OS }, localFrameB: { p: { x: 0, y: 0, z: 0 }, q: OS } };
    Object.assign(j, { enableSuspensionSpring: true, suspensionHertz: s.sprezyny, suspensionDampingRatio: 0.7, enableSuspensionLimit: true, lowerSuspensionLimit: -0.25, upperSuspensionLimit: 0.25, enableSpinMotor: true, maxSpinTorque: s.moc, enableSteering: k.skreca, steeringHertz: 8, steeringDampingRatio: 1, maxSteeringTorque: 2000 });
    const g = new THREE.CylinderGeometry(k.r, k.r, 0.3, 20).rotateZ(Math.PI / 2), o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.9, flatShading: true })); o.castShadow = true; scena.add(o);
    return { c: q, m: o, j: b.b3CreateWheelJoint(swiat, j), skreca: k.skreca };
  }) };
}
// inny kształt auta: buduj w tym samym miejscu; sama liczba: przestaw, a auto jedzie dalej
let ksztaltAuta = ''; p.na((s) => {
  const k = JSON.stringify([s.kola, s.przyczepnosc, s.barwa]);
  if (k !== ksztaltAuta) { ksztaltAuta = k; auto ? zbuduj(s, b.b3Body_GetPosition(auto.c), b.b3Body_GetRotation(auto.c)) : zbuduj(s); }
  for (const x of auto.kola) { b.b3WheelJoint_SetMaxSpinTorque(x.j, s.moc); b.b3WheelJoint_SetSuspensionHertz(x.j, s.sprezyny); }
});

// co się w tej grze robi: z tego są klawisze i ich zmiana, podpowiedź, drążek i guziki na telefonie, pad, a z odNowa i S.krok() „Powtórz”
const zero = { x: 0, y: 0, z: 0 }, start = () => { for (const s of skrzynki) { b.b3Body_SetTransform(s.c, s.g, s.q); b.b3Body_SetLinearVelocity(s.c, zero); b.b3Body_SetAngularVelocity(s.c, zero); } zbuduj(p.stan); };
const S = sterowanie({ gaz: { nazwa: 'Gaz i wstecz', os: ['KeyW', 'KeyS'] }, skret: { nazwa: 'Skręt', os: ['KeyD', 'KeyA'] }, hamulec: { nazwa: 'Hamulec', klawisz: 'Space' } },
  { odNowa: start, sygnaly: () => { const v = b.b3Body_GetLinearVelocity(auto.c); return { 'prędkość km/h': Math.round(Math.hypot(v.x, v.y, v.z) * 36) / 10 }; } });
const poloz = (m, c) => { m.position.copy(b.b3Body_GetPosition(c)); const q = b.b3Body_GetRotation(c); m.quaternion.set(q.v.x, q.v.y, q.v.z, q.s); };
function krok() {
  S.krok(); const { gaz, skret, hamulec } = S;
  for (const k of auto.kola) { b.b3WheelJoint_SetSpinMotorSpeed(k.j, hamulec ? 0 : -gaz * p.stan.obroty); b.b3WheelJoint_SetMaxSpinTorque(k.j, gaz || hamulec ? p.stan.moc : 12); if (k.skreca) b.b3WheelJoint_SetTargetSteeringAngle(k.j, -skret * 0.5); }
  b.b3World_Step(swiat, 1 / 60, 4);
}
let ost = 0, zapas = 0; const cel = new THREE.Vector3(), za = new THREE.Vector3(0, 3, 8);
obraz.setAnimationLoop((t) => {
  zapas = Math.min(0.1, zapas + (t - ost) / 1000); ost = t; while (zapas > 1 / 60) { krok(); zapas -= 1 / 60; } // zawsze ten sam krok fizyki, niezależnie od ekranu
  poloz(auto.m, auto.c); for (const k of [...auto.kola, ...skrzynki]) poloz(k.m, k.c);
  cel.lerp(auto.m.position, 0.2); kamera.position.lerp(za.set(0, 3, 8).applyQuaternion(auto.m.quaternion).setY(3).add(auto.m.position), 0.08); kamera.lookAt(cel.x, cel.y + 0.6, cel.z); slonce.position.copy(auto.m.position).add({ x: 14, y: 26, z: 10 }); slonce.target.position.copy(auto.m.position);
  const { clientWidth: sz, clientHeight: wy } = obraz.domElement; if (obraz.domElement.width !== Math.floor(sz * devicePixelRatio) || obraz.domElement.height !== Math.floor(wy * devicePixelRatio)) { obraz.setPixelRatio(devicePixelRatio); obraz.setSize(sz, wy, false); kamera.aspect = sz / wy; kamera.updateProjectionMatrix(); }
  obraz.render(scena, kamera);
});
</script></body></html>`;

// Gra, która już jest (worker/klocki-podepnij.mjs). Tekst dopisany po próbie ze ślepymi rękami, 24 XII 2026: przed nim słaby agent podłączał laboratorium postaci
// 311 wierszami i bez suwaków Jaskini, z nim 24 i ze wszystkim. Zdanie o tym, że zmiany wpisują się same, jest stąd, że jedna ręka napisała tę pętlę drugi raz.
export const UMOWA_GRY_KTORA_JEST = `GRA, KTÓRA JUŻ JEST: JEDNA LINIJKA (jk.podepnij, od 24 XII 2026)
Gra zostaje tam, gdzie stoi, i trzyma swoje liczby po swojemu. Suwaki Jaskini, kroki, Ctrl+Z, pamięć, link, drugie okno i ręka agenta przychodzą same. Mostu, pętli, zapisu ani własnego panelu nie pisz:
zmiana z suwaka jest w grze od razu, a zmiana zrobiona w grze sama wraca do Jaskini. W kodzie gry:
  if (parent !== window) import('https://jaskinia.jozzpoly.workers.dev/jaskinia/jk.js').then(() => jk.podepnij(), () => {});
Tyle wystarczy grze, która ma na stronie suwaki, przełączniki, barwy albo listy: wchodzą wszystkie, z nazwami i zakresami. jk.podepnij('#panel') bierze tylko te z jednego miejsca.
Gra ma liczby w kodzie? Podaj funkcję, która oddaje ich obiekt: może go jeszcze nie być, a po „od nowa” może być nowy. Wpisz to tam, gdzie obiekt widać:
  jk.podepnij(() => postac, { nazwa: "Postać", format: "postac/1", opis: { jumpSpeed: { nazwa: "Skok", od: 0, do: 40, jedn: "m/s" }, "cialo.masa": { nazwa: "Masa", od: 1, do: 2000, jedn: "kg" } } })
  Kilka obiektów: () => ({ postac, swiat }), a w opisie "postac.jumpSpeed", "swiat.gravity"; albo osobne jk.podepnij dla każdego, wtedy następne stają w tej samej scenie jako grupy pod swoją nazwą.
  Liczba, którą gra ustawia funkcją: daj w obiekcie parę { get pitch() { return os.pitch; }, set pitch(v) { ustawOs('pitch', v); } }.
  Z opisem wchodzą tylko pola, które wymienia. Bez opisu wszystkie proste pola obiektu, a te, które gra zmienia sama, po chwili schodzą. Pole strony z data-jk-pomin zostaje w grze.
  Niekonieczne: poZmianie: (pola, bylo) => …  gdy po zmianie trzeba coś zbudować od nowa albo przeliczyć (bylo['cechy.sila']: ile gra miała przed zmianą); sygnaly: () => ({ "prędkość m/s": v })  liczby na żywo; odNowa: () => …  porównywane okna ruszają razem;
    zaWczesnie: () => stan !== "gra" && "Najpierw wybierz postać. Zmiany wejdą razem z nią."  jedno zdanie nad suwakami, dopóki gra nie ma na kim ich pokazać (null albo false: już widać).
Obietnica oddaje pracę, tę samą co jk.praca (p.tu, p.naObecnych, p.drugieOkno…), a poza Jaskinią null. Gra otwarta poza Jaskinią niczego stąd nie wczytuje.
Gra w jednym pliku, która leży w domu, mówi samo jk.podepnij(…), bez importu. Karta gry pod własnym adresem: {"nazwa", "opis", "adres": "https://…", "umowa": "okno/3", "format": "postac/1"}.

GRA CZEKA, GDY ON PISZE (od 24 XII 2026; nic o tym nie piszesz)
Póki pisze słowo albo uwagę w Jaskini, każda gra, którą widać, stoi: klatki, performance.now, setTimeout, setInterval, animacje strony i AudioContext. Wyśle, wyjdzie z pola albo kliknie grę, a ona rusza od tej samej chwili, bez skoku i z puszczonymi klawiszami.
  Dotyczy gry z domu i gry, która bierze jk.js, gdy stoi na półce światów (w karcie "polka": "swiat") albo pod „Zagraj”. Narzędzie idzie dalej.
  Ruch licz z czasu klatki albo z performance.now; Date.now zostaje prawdziwe i w postoju biegnie. Gra z innymi ludźmi albo z serwerem mówi window.jkCzeka = false, a narzędzie, które ma czekać, window.jkCzeka = true.
  Workera, gniazda i (pod własnym adresem) zegarów założonych przed wczytaniem jk.js nie zatrzymamy: posłuchaj window.addEventListener('jk-postoj', (e) => e.detail.stoi).
  Gra z własnym mostem zamiast jk.js dostaje { jaskinia: 1, type: 'postoj', stoi }: niech stanie i odpowie tym samym typem ze swoim stoi, wtedy okno powie, że gra czeka.
`.split('\n');

export const UMOWA_GRY = `ŚWIAT 3D Z FIZYKĄ, TEŻ W JEDNYM PLIKU (od 24 XII 2026)
Gra mieszka w domu tak samo jak każde okno: kładziesz ją dwoma żądaniami (niżej), a jej nowa wersja wchodzi w otwarte okno po paru sekundach i zostawia pracę.
Biblioteki podaje dom, więc w pliku jest tylko Twój kod:
  import * as THREE from 'three';                                            three.js 0.180
  import { OrbitControls } from 'three/addons/controls/OrbitControls.js';    dodatki pod ścieżkami z dokumentacji three.js; które są: worker/biblioteki.mjs
    Ta kamera trzyma od razu rękę Jozza: lewy obraca, wciśnięte kółko i prawy przesuwają obraz, kręcenie przybliża do kursora. Własna kamera ma robić to samo; spacja z lewym też przesuwa, Home pokazuje całość.
    W środku świata chodzi się jak w domowym „Wejdź”: mysz patrzy sama, W S A D idzie, spacja skacze, Shift biegnie, F lata, kółko zmienia prędkość, Esc puszcza mysz. Cyfry 1–9, N, T i Ctrl+Z należą do Jaskini.
  import Box3D from 'box3d';                                                 Box3D 0.0.2: const b = await Box3D(), dalej nazwy jak w C (b.b3CreateWorld, b.b3World_Step…); teren niżej
  const plik = await jk.plik('<id>');                                        plik z domu (plik/1: model, obraz, dźwięk, do 5 MB) jako Blob
  import { model, czesci, wDomu } from 'jaskinia/modele';                           jego modele: .bbmodel prosto z zapisu Blockbencha, .glb, .gltf, .obj; await model(plik) to THREE.Group w metrach, a await model(plik, { czesc }) jedna grupa z pliku (które są: await czesci(plik)); { kosci: true } oddaje kości po nazwach z Blockbencha; .obj wchodzi samym kształtem; wDomu() mówi, które jego modele leżą w domu
  import { zycie } from 'jaskinia/mieszkancy';                                mieszkańcy mapy w Twojej grze: const Z = zycie(mapa), gdzie mapa to jk.praca (własna albo druga scena) w formacie mapa-klockow/2
    Z.ludzie(obecni) w każdej klatce oddaje wszystkich, którzy są teraz na mapie: [{ id, nazwa, barwa, x, y, h, k, co, plynie, mowi, mowiOd, prowadzi }]; x, y w kolumnach mapy (środek kolumny 3 to 3.5), h: wysokość stóp w klockach od dołu mapy,
    k: kierunek (przód to sin k po x, cos k po y; null: bez zmian), co: 'idzie' | 'stoi' | 'siedzi', obecni: ostatnia lista z mapa.naObecnych (Twojego okna w niej nie ma: kogo sam prowadzisz, tego z wyniku pomiń).
    mowi zostaje w scenie na długo, więc dymek pokaż kilkanaście sekund od mowiOd (ms, null: nie wiadomo) albo gdy ktoś stoi blisko. Z.pora() to godzina na tej mapie, Z.wysoko(x, y): wysokość ziemi w klockach.
    Prowadzisz kogoś? mapa.tu({ m: '<id mieszkańca>', p: [x, y, h, k, 0 stoi | 1 idzie | 2 siedzi], t: 'co mówi' }) pokaże go tak wszystkim oknom; mapa.tu(null) go puszcza. Gość ma własną postać: m: 'gosc', n: imię, b: barwa.
    Gdzie kto jest, wynika z mapy i godziny, więc Fable stoi w Twojej grze tam, gdzie na wyspie. Wyjątek: tuż po poleceniu okno otwarte później może widzieć go w innym miejscu drogi do tego samego celu. Rysujesz ich po swojemu: pieszo, w gokarcie, z lotu ptaka.
  import { wyspa } from 'jaskinia/wyspa';                                     ta sama wyspa co w edytorze map i w aucie: ziemia, woda, drzewa, latarnie, mury, niebo, pora dnia i fizyka gruntu, zamiast rysować mapę od nowa
    const W = wyspa({ scena, obraz, b, swiat }); await W.zPracy(p);            obraz: Twój WebGLRenderer; b i swiat (Box3D) tylko, gdy masz fizykę; p: praca Twojej gry. Bierze mapę z p.stan.swiat.mapa, a gdy jej tam nie ma, pierwszą, którą zna dom; W.zPracy(p, { bez: 'piach' }) stawia wtedy na piachu próbnym
    W.klatka(dt, { kamera, cel }) w każdej klatce, po kroku fizyki; cel: pozycja, za którą idą słońce i cienie. W.krok() przed b.b3World_Step: drzewo i latarnia, które wpadły do morza, pływają; W.plywa(cialo) robi to z Twoim ciałem.
    Klocek postawiony w edytorze jest w Twojej grze od razu, a W.naZmiane((pierwsza, przed) => …) mówi, że mapa się zmieniła: pierwsza to inna ziemia, więc stań na W.start; w przeciwnym razie przed.teren(x, z) to wysokość sprzed zmiany.
    W.start { x, z, kat } skąd ruszyć, W.teren(x, z) wysokość ziemi w metrach, W.WODA poziom morza, W.naCzym(x, z) litera klocka pod nogami, W.wierzch(x, z) po czym się tu chodzi (ziemia, mur, pomost, woda), W.ludzie() to samo co Z.ludzie wyżej, W.praca: praca tej mapy.
    W.wybierz(x, y) menu map Jaskini, z „Buduj tę mapę w oknie obok”. Kolumna ma 5 m, klocek 1,5 m, środek mapy to 0, 0. Powtórka od pierwszego kroku, własne filtry zderzeń, hak na drzewa: W.wSwiecie, ksztalt i rusz na początku twarz/wyspa.mjs.
    Maszyna zmienia wyspę: wyspa({ …, zmieniam: true }), a w odpowiedzi na klawisz W.podnies(x, z) zdejmuje klocek z wierzchu i oddaje, co podniosła ({ c, x, y, z, bok, wys, barwa, kolumna, bylo } albo null), a W.poloz(x, z, c) kładzie go na ziemi albo w morzu.
  import { sterowanie } from 'jaskinia/sterowanie';                           co się w grze robi, a z tego samego opisu: klawisze i ich zmiana, podpowiedź na dole, drążek i guziki na telefonie, pad, „Powtórz”. Własnych nasłuchów klawiszy, guzików i podpowiedzi nie pisz
    const S = sterowanie({ gaz: { nazwa: 'Gaz i wstecz', os: ['KeyW', 'KeyS'] }, skret: { nazwa: 'Skręt', os: ['KeyD', 'KeyA'] }, skok: { nazwa: 'Skok', klawisz: 'Space' }, kamera: { nazwa: 'Kamera', klawisz: 'KeyC', rob: () => zmienKamere() } }, { odNowa: start });
    os: [plus, minus]; S.gaz i S.skret od -1 do 1, S.skok 0 albo 1, S.wcisnieto('skok') raz na naciśnięcie, rob robi się samo. Strzałki dochodzą same, a R i guzik „Od nowa” z opcji odNowa. Gdy grę zaczyna od nowa sama gra (spadł, przegrał), niech woła S.odNowa(), nie start().
    S.krok() na początku każdego kroku fizyki (60 na sekundę, zawsze ten sam krok): wtedy okno ma „Powtórz”, a dwa auta z innymi suwakami jadą tym samym przejazdem. start() ma ustawić cały świat tak samo jak za pierwszym razem.
    Czynności nazwij gaz, skret, hamulec, jeżeli to pojazd: telefon dostaje dwa drążki, pad spusty, a Jaskinia gotowe przejazdy. Osie z W/S i A/D trafiają na jeden drążek, reszta na guziki. Nazwy są dla człowieka: „Skok”, nie „jump”.
    Niekonieczne: sygnaly: () => ({ 'prędkość km/h': v }) na żywo i na wykres powtórki; miejsce: () => ({ x, z, kat }), a wtedy odNowa(od) dostaje, skąd ruszyć; S.klawisz('skok') słowo do napisu w grze („spacja”, na telefonie „Skok”); S.zmien({ … }) nowe czynności w biegu.
    Napisy gry na dole po lewej? Podnieś podpowiedź: :root { --jk-ster-dol: 60px }. N, T, cyfry i Shift+R zostaw Jaskini. Klawisze, które człowiek sobie zmienił, zostają u niego, nie w scenie.
  import { tekstury, tablica, oblep } from 'jaskinia/tekstury';              kafle, które człowiek maluje w oknie „Tekstury” obok: piksel postawiony tam jest w Twojej grze w następnej klatce. Własnego formatu tekstur nie wymyślaj
    const T = await tekstury({ scena: p.stan.tekstury }); T.nr('deski') numer warstwy, T.warstwy RGBA 32×32 jedna za drugą, T.odmiana('deski', x, y, z) zawsze ta sama w tym miejscu świata, T.naZmiane((nry, inne) => …), T.patrze('deski') na co celuje gracz: edytor podsuwa ten kafel.
    three.js: const tab = tablica(THREE, T); oblep(THREE, material, tab, { kafel: T.nr('deski') }) kładzie kafel na zwykły materiał bez UV, 32 piksele na metr, razem z reliefem, połyskiem i światłem, które człowiek namalował. Własny shader bierze tab.tekstura (barwy) i tab.cechy (normalna w r i g, połysk w b, światło w a): dwie DataArrayTexture, ostre piksele.
    Agent maluje tekstem: wiersz to napis, znak to barwa z palety kafla. GET /api/praca/<id>, potem POST z zmiany: [{ czesc: 'kafle/:deski/px/07', na: 'aabbb…' }]. Tak samo pisze wys, polysk i swiatlo: cyfra 0–f na piksel, 7 w wys to równo. Kafel z warstwami nie ma px, tylko warstwy: [{ id, n, px }], więc maluj kafle/:deski/warstwy/:w1/px/07. Zestaw zakłada okno „Tekstury” (praca tekstury/1), a jego id trzymaj w swojej scenie.
    Kafel z klatkami (ogień, woda, lampka) rusza się sam, u każdego tak samo: tab.zegar() raz na klatkę obrazu, a własny shader pyta T.ruch(nr). Klatki to zwykłe kafle z klatkaZ: 'ogien', stojące za nim. Pierwsza trzyma tempo (takt w ms) i ruch: 'wahadlo' tam i z powrotem, 'wstecz', bez niego w koło; klatka z trwa: 6 stoi sześć taktów. Pierwszą człowiek może przestawić: wtedy pod jej id staje inny obraz, więc przed zapisem czytaj zestaw jeszcze raz.
    Jego model z Blockbencha w teksturach malowanych na żywo: import { ubierz, gdzieModelu, plikBb } from 'jaskinia/blockbench'; praca trzyma modele: [{ id, nazwa, ksztalt, tekstury: [{ i, kafel }] }], więc const m = T.praca.stan.modele[0], o = await model(await plikBb(m, jk)), u = ubierz(THREE, o, gdzieModelu(m)); a w pętli u.odswiez(T.praca.stan, gdzieModelu(m, T.praca.stan, T.praca.teraz())): piksel, który ktoś maluje, i klatki animacji; bez zmian nie kosztuje. Model miewa skórki (inny lakier, błoto, śnieg): m.skorki = [{ id, nazwa }], a gdzieModelu(m, st, ms, id) ubiera go w tę jedną, więc z jednego pliku stoi obok siebie dziesięć różnych. Guzik „Maluj” przy modelu w grze: trzymaj go w scenie jako modele: { klucz: { nazwa, nazwaPliku, plik albo ksztalt } } i w kliknięciu: await p.zostaw(); await jk.pytaj('open', { typ: 'g-' + id „Tekstur” ze spisu gosc/1, obok: true, ostatnia: true, mowi: { model: klucz } }); „Tekstury” biorą go stąd i odpowiadają: jk.na('otwarte-z', (d) => …), gdzie d.rzecz to ich praca, a d.mowi.plik nazwa tego pliku.
  const [id] = await jk.wgraj(e.dataTransfer.files);                          plik upuszczony na okno zostaje w domu (Jaskinia pyta o to człowieka); id trzymaj w scenie
    Najwyżej 12 naraz. null stoi przy pliku, którego dom nie wziął (ponad 5 MB, koniec dobowej puli). Gdy człowiek powie „nie”, gdy to gość albo poprzednie pytanie jeszcze stoi,
    wgraj odrzuca obietnicę, więc łap to (try, catch) i pokaż plik tylko u niego. Plik zobaczy każdy, kto widzi pracę, a gdy praca nie leży w domu: każdy, kto wejdzie do Jaskini.
  const mam = await jk.skrytka.daj('swiat');                                  co to narzędzie policzyło tu ostatnio (gotowy świat, siatka, atlas) albo null; await jk.skrytka.poloz('swiat', { rok, pola: Float32Array… }) zostawia, a poloz('swiat', null) zabiera
    Dla rzeczy, na które człowiek czeka przy każdym otwarciu. Jedna do 48 MB, całe narzędzie do 96 MB, najstarsza ustępuje. Leży tylko w tej przeglądarce i może zniknąć w każdej chwili, więc gra umie policzyć to sama; obok trzymaj odcisk praw, z których powstało. Praca człowieka zostaje w jk.praca.
Spod żadnego innego adresu nic nie wejdzie: okno nie ma sieci. Brakuje Ci biblioteki, dołóż ją w worker/biblioteki.mjs.

Cały plik, gotowy do użycia. Suwak każdego koła, kroki, cofanie, link i drugie okno na to samo auto przychodzą same:
${PRZYKLAD_GRY}

GRA Z MODUŁÓW: KILKA LINII PISZE JEDNĄ GRĘ NARAZ
Strona gry (index.html) bierze moduły zwykłym importem: import { sila } from 'gra/kola.js'. ./kola.js znaczy to samo, więc ten sam folder działa też u Ciebie z dysku. Moduł bierze tak samo inne moduły i biblioteki domu.
  z czego gra się składa i kto co pisze:   jaskinia_moduly { rzecz: '<gra>' }, a z nazwa: 'kola.js' tekst jednego modułu
  zmiana:                                  jaskinia_modul-zmien { rzecz, nazwa: 'kola.js', zamien: [{ stare: '…', nowe: '…' }], powod: 'mocniejsza opona' }
  Zamiast zamien: tresc (cały tekst; nowa nazwa zakłada nowy moduł), cofnij: true z po: zapisem, który cofasz (wraca poprzednia treść tego modułu, reszta gry zostaje), usun: true. Kilka modułów w jednym kroku: zmiany: [{ nazwa, … }].
Dwie linie mogą to robić w tej samej chwili: każda zmiana trafia na dzisiejszą grę. Gdy wysyłasz cały tekst modułu, który napisał kto inny, podaj po: zapis, który czytałeś; fragmenty tego nie potrzebują.
Pierwszy moduł dołożysz tak samo do każdej gry, która leży w domu jako jeden plik. Moduł niech robi jedną rzecz i zaczyna się komentarzem w jednym zdaniu: to zdanie stoi na liście modułów. Do 15 000 znaków czyta się go jednym wywołaniem.

Moduł z linijką   export const zywy = true;   wchodzi w otwarte okna w biegu, po paru sekundach: auto jedzie dalej, a silnik liczy już inaczej.
  - Wystawia nazwane funkcje i stałe (bez export * i bez export let: zmienną podaj funkcją, export const ile = () => n), te same co przedtem: nowa albo zdjęta nazwa wchodzi dopiero z „wczytaj”. Z modułem, który bierze jego, nie bierze się w kółko.
  - Pamięta coś między klatkami? Niech to przejmie od poprzednika: export const przejmij = (stary) => { n = stary.ile(); };
  - Liczbę przepisaną raz przy starcie (const R = PROMIEN * 2) gra zobaczy po staremu. Czytaj ją z modułu tam, gdzie jej używasz, albo przelicz na słowo window: addEventListener('jk-moduly', (e) => …), w e.detail są nazwy z końcówką: ['silnik.js'].
  - Nasłuch (addEventListener) zakładaj na stronie albo w module, który nie jest żywy, i niech woła funkcję z żywego: addEventListener('keydown', (e) => klawisz(e)). Założony w żywym module zostałby przy starym kodzie.
Moduł bez tej linijki, nowy moduł i zmiana strony wchodzą z całą nową wersją gry: człowiek dostaje „nowa wersja: wczytaj”, a w oknie z własnym miejscem w menu wchodzi ona sama, gdy skończy grać. Żywe moduły wchodzą dalej, także wtedy, gdy reszta na to czeka.
Każda podmiana ma półtorej sekundy próby. Gdy gra sypnie wtedy błędem, którego przedtem nie było, okno samo wraca do poprzedniego modułu, jedzie dalej i mówi pod grą, gdzie to było (silnik.js:3). Poprawiony moduł wchodzi tak samo. A gdy przez jeden moduł nie wstaje gra otwarta od nowa, okno bierze go w poprzedniej treści i mówi, który i dlaczego. W oknie, na które nikt nie patrzy, żywe moduły czekają, aż ktoś spojrzy. Gość z linkiem dostaje nowe po odświeżeniu.
jk jest w każdym module, bez importu. Próbuj u siebie, nie na wspólnej grze: npm run dom -- --gra <folder> stawia folder z modułami w domu próbnym, a zapisany plik po chwili jest w otwartym oknie. Do prawdziwego domu wyślij to, co działa.

Wspólne liczby gry. Każda linia dopisuje swoje do jednego modułu, a suwaki i scena mają je od razu, w środku jazdy:
  // nastawy.js
  export const zywy = true;
  export const POCZATEK = { silnik: { moment: 420 }, kamera: { daleko: 9 } };
  export const OPIS = { 'silnik.moment': { nazwa: 'Moment', od: 0, do: 3000, jedn: 'Nm' }, 'kamera.daleko': { nazwa: 'Kamera daleko', od: 2, do: 60, jedn: 'm' } };
  // strona (<script type="module">)
  import { POCZATEK, OPIS } from 'gra/nastawy.js';
  const p = await jk.praca({ nazwa: 'Gra', format: 'gra/1', poczatek: POCZATEK, opis: OPIS });
  addEventListener('jk-moduly', (e) => { if (e.detail.includes('nastawy.js')) p.dopisz({ poczatek: POCZATEK, opis: OPIS }); });
  // każdy inny moduł dostaje scenę jako argument i czyta liczbę w chwili użycia: krok(cialo, p.stan)
  Nowa liczba jest w p.stan od razu, a w scenie i na suwakach po próbie, gdy moduł zostaje.
  Rządzi scena (p.stan). POCZATEK daje tylko to, czego w niej jeszcze nie ma: nowa liczba w module nie przestawi suwaka, który człowiek już ruszył. Chcesz ją zmienić w trwającej grze: jaskinia_praca-zmien albo p.zmien.

Teren w Box3D (ta sama siatka dla obrazu i dla fizyki):
  const siatka = b.b3CreateMesh(new Float32Array([x, y, z, …]), new Int32Array([a, b, c, …]));    dwie tablice, nie obiekt; null znaczy, że jej nie przyjął
  b.b3CreateMeshShape(b.b3CreateBody(swiat, b.b3DefaultBodyDef()), b.b3DefaultShapeDef(), siatka, { x: 1, y: 1, z: 1 });
  Trójkąt trzyma tylko z jednej strony: patrząc z góry, jego wierzchołki idą przeciwnie do zegara. W drugą stronę wszystko przez niego przelatuje, bez słowa.

Dwie sceny w jednym oknie: auto stoi na mapie, którą ktoś układa w oknie obok.
  const mapa = await jk.praca({ scena: '<id pracy z domu>' });   na żywo i do czytania: mapa.na(s => …), mapa.stan, mapa.teraz(), mapa.tu({ … }) (gdzie w niej jestem), mapa.naObecnych(…)
  Maszyna może też zmieniać świat, po którym jeździ (hak bierze klocek z wyspy): jk.praca({ scena, czyta: ['mapa-klockow/2'], zmieniam: true }), a potem mapa.zmien('Hak: klocek w górę', (s) => { … }) w odpowiedzi na klawisz albo klik.
    To krok tej mapy: edytor obok widzi go od razu, dom go trzyma, a Ctrl+Z w Twojej grze cofa to, co było ostatnie, klocek albo część maszyny. mapa.zmieniam mówi, czy wolno; zegar gry i ktoś, kto tylko patrzy, mapy nie ruszą.
    mapa.zmien oddaje false, gdy od razu wiadomo, że nic z tego. true to zmiana u Ciebie: gdy dom odmówi chwilę później (zerwane połączenie, za często), mapa wraca sama, a Ty widzisz to w mapa.na, więc klocek z haka zdejmij wtedy.
  Klocek postawiony w edytorze przychodzi od razu. Bez zmieniam mapę zmienia się tam, gdzie się ją buduje, a Ctrl+Z w grze cofa grę, nie mapę. id wybranej mapy trzymaj w swojej scenie, jako osobny tekst.
  Nic więcej nie piszesz: dom sam czyta ze sceny id rzeczy, których praca używa (mapy, modelu, innej pracy). W menu okna mapy stoi wtedy, co na niej jeździ, a z Twojej gry wraca się na mapę.
  Obietnica odrzuca, gdy id jest puste albo złe i gdy dom nie oddał pracy: złap to (catch) i stań na własnej ziemi. Zmieniasz mapę: stara.zamknij(). Najwyżej 8 scen naraz.
  Co leży w domu: (await jk.pytaj('read', { what: 'spis', rodzaj: 'siedlisko/1' })).rzeczy, kształt mówi cechy.format. Otwórz ją obok po kliknięciu: jk.pytaj('open', { rzecz: '<id>' }), a w innym narzędziu, które ten format czyta: { rzecz, narzedzie: '<id>' }
  (które umieją: spis z rodzaj: 'gosc/1' i cechy.czyta).

Co warto wiedzieć:
  - W scenie (jk.praca) trzymaj to, z czego świat jest zbudowany. Położeń z każdej klatki tam nie wkładaj: liczy je fizyka w oknie, a innym pokazuje je p.tu.
  - Fizyka idzie stałym krokiem, niezależnie od ekranu. Wtedy ten sam przejazd daje się powtórzyć co do kroku.
  - Zmieniła się liczba: przestaw ją na żywym złączu, a auto jedzie dalej. Zmienił się kształt: zbuduj ciało od nowa w tym samym miejscu.
  - Ciało, które zasnęło, nie słyszy silnika w kole. To, co prowadzi człowiek, ma enableSleep: false.
  - Obroty każdego ciała Box3D tnie na 47 rad/s (przy 60 krokach). Koło, śmigło i wał mają allowFastRotation: true.
  - Koło auta: kapsuła w poprzek, szeroka jak bieżnik, tylko dla gruntu (filter.categoryBits), i walec bez gęstości dla całej reszty. Sama kula przewraca auto na krawędzi rampy i odpycha się od słupka, którego opona nie dotyka; sam walec (32 boki) drży i 99% czasu nie dotyka ziemi.
  - Podaj w opisie od i do, nawet bardzo szeroko: z nich biorą się suwaki, los i cztery wersje obok siebie.
  - Osobny wątek: new Worker(URL.createObjectURL(new Blob([kod]))), zwykły, bez type: 'module' (tego piaskownica nie puszcza). W środku await import(adres); adres daj mu z okna: import.meta.resolve('box3d').
  - Kilka rdzeni naraz: import Box3D from 'box3d.js/mt-inline', dalej wszystko tak samo, a świat dostaje wd.workerCount = 4 (najwyżej 8). Dom odgradza wtedy samo to okno i nic poza nim się nie zmienia. 3000 spadających kostek na jego komputerze: 10,9 ms na jednym rdzeniu, 3,8 na czterech. W Firefoksie i Safari ta sama nazwa liczy na jednym. Własny silnik na wątkach też wstanie: wystarczy, że w kodzie stoi SharedArrayBuffer.
`.split('\n');
