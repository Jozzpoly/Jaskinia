// Kto może tu rosnąć. Nikt nie jest nigdzie posłany: każdy sieje wszędzie po równo, a o miejscu decyduje światło, woda, ziemia i zęby.
// susza, podtop: ile kto znosi, w skali 0–5 (Niinemets i Valladares 2006, dodatek A; liczby przepisane, nie strojone).
// wzor: czyj sposób rośnięcia. Prawo uczyło się na pięciu gatunkach z „Nasiona” (0 dąb, 1 brzoza, 2 świerk, 3 sosna, 4 leszczyna); reszta pożycza, to jest przybliżenie.
// wys: poprawka wysokości; w „Nasionie” dąb kończył na 16 m, a stuletni ma ok. 25 (bez tego brzoza i świerk zawsze go zacienią)
// moc: poprawka na to, ile zarabia, strojona ręką na polską równinę: prawo z „Nasiona” robi ze świerka trzy razy za dużo drewna, a grab pożycza zwyczaj od dębu, choć znosi cień dużo lepiej
// swiatlo: poniżej tego światła liść nie zarabia; siewka: ile światła potrzebuje, żeby wzejść; mokra: siewka przyjmie się tylko nad płytką wodą (olsza: McVean 1956)
// smak: jak chętnie zgryza go jeleń; bobr: jak chętnie ścina bóbr; sciolka: jak bardzo jego liście poprawiają ziemię (0 świerk, 1 lipa; wysycenie zasadami po 30 latach w Siemianicach, Reich i in. 2005; leszczyny, olszy, osiki, wierzby i jałowca tam nie było, te liczby są moim domysłem); zada: ile dobrej ziemi potrzebuje; ptak: jaka część nasion leci daleko z sójką albo wiatrem
export const GAT = [
  { id: 'dab', nazwa: 'dąb', wys: 1.6, moc: 1.2, wzor: 0, susza: 2.95, podtop: 1.89, swiatlo: 0.13, koszt: 0.55, soki: 4.2, naj: 28, wiek: 400, trzyma: 1.6, od: 7, ile: 0.8, dal: 17, siewka: 0.3, smak: 0.9, bobr: 0.35, sciolka: 0.48, zada: 0.45, ptak: 0.2 },
  { id: 'brzoza', nazwa: 'brzoza', wys: 1.02, moc: 1.0, wzor: 1, susza: 1.85, podtop: 1.67, swiatlo: 0.24, koszt: 1.5, soki: 3.6, naj: 27, wiek: 95, trzyma: 0.9, od: 5, ile: 1.8, dal: 26, siewka: 0.55, smak: 0.45, bobr: 0.7, sciolka: 0.3, zada: 0.1, ptak: 0.25 },
  { id: 'swierk', nazwa: 'świerk', wys: 0.92, moc: 0.88, wzor: 2, susza: 1.75, podtop: 1.22, swiatlo: 0.055, koszt: 0.8, soki: 1.9, naj: 38, wiek: 260, trzyma: 0.55, od: 9, ile: 0.55, dal: 16, siewka: 0.17, smak: 0.12, bobr: 0, sciolka: 0.02, zada: 0.2, ptak: 0.05 },
  { id: 'sosna', nazwa: 'sosna', wys: 1.15, moc: 1.0, wzor: 3, susza: 4.34, podtop: 2.63, swiatlo: 0.21, koszt: 0.8, soki: 3.4, naj: 30, wiek: 240, trzyma: 1.35, od: 7, ile: 1.1, dal: 22, siewka: 0.46, smak: 0.5, bobr: 0.02, sciolka: 0.04, zada: 0, ptak: 0.1 },
  { id: 'leszczyna', nazwa: 'leszczyna', wys: 1.2, moc: 1.15, wzor: 4, susza: 3.04, podtop: 1.68, swiatlo: 0.09, koszt: 0.35, soki: 4, naj: 4.6, wiek: 80, trzyma: 1, od: 1.8, ile: 0.5, dal: 9, siewka: 0.2, smak: 0.7, bobr: 0.6, sciolka: 0.75, zada: 0.7, ptak: 0.15 },
  { id: 'olsza', nazwa: 'olsza', wys: 1.0, moc: 0.92, wzor: 1, susza: 2.22, podtop: 3.9, swiatlo: 0.13, koszt: 1.5, soki: 3.6, naj: 26, wiek: 110, trzyma: 1.1, od: 5, ile: 1.6, dal: 22, siewka: 0.5, mokra: 1, smak: 0.15, bobr: 0.3, sciolka: 0.8, zada: 0.15, ptak: 0.05 },
  { id: 'grab', nazwa: 'grab', wys: 2.0, moc: 1.35, wzor: 0, susza: 2.66, podtop: 1.65, swiatlo: 0.068, koszt: 0.6, soki: 3.5, naj: 23, wiek: 170, trzyma: 1.2, od: 6, ile: 1, dal: 18, siewka: 0.16, smak: 1, bobr: 0.6, sciolka: 0.54, zada: 0.75, ptak: 0.05 },
  { id: 'osika', nazwa: 'osika', wys: 1.06, moc: 0.97, wzor: 1, susza: 2.85, podtop: 2.07, swiatlo: 0.17, koszt: 1.5, soki: 3.8, naj: 27, wiek: 85, trzyma: 0.85, od: 4, ile: 1.4, dal: 14, siewka: 0.52, smak: 0.95, bobr: 1, sciolka: 0.6, zada: 0.4, ptak: 0.15 },
  { id: 'wierzba', nazwa: 'wierzba', wys: 1.1, moc: 1.25, wzor: 1, susza: 2.24, podtop: 2.84, swiatlo: 0.17, koszt: 1.6, soki: 3.8, naj: 13, wiek: 60, trzyma: 0.8, od: 3, ile: 1.8, dal: 24, siewka: 0.55, mokra: 1.15, smak: 0.95, bobr: 1, sciolka: 0.6, zada: 0.35, ptak: 0.3 },
  { id: 'jalowiec', nazwa: 'jałowiec', wys: 0.55, moc: 1.0, wzor: 2, susza: 4.41, podtop: 2.07, swiatlo: 0.2, koszt: 0.9, soki: 1.7, naj: 6, wiek: 150, trzyma: 2, od: 1.2, ile: 0.7, dal: 12, siewka: 0.5, smak: 0.15, bobr: 0, sciolka: 0.15, zada: 0, ptak: 0.4 },
];
export const NG = GAT.length;
