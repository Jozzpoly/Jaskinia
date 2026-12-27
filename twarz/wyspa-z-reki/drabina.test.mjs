import test from 'node:test';
import assert from 'node:assert/strict';
import { utworzDrabine, DRABINA } from './drabina.mjs';

test('DR1. spóźniony rAF bez czekania na GPU (pewny=false) nigdy nie zbija jakości ani nie nakłada kary', () => {
  const d = utworzDrabine();
  let t = 0;
  // Wspinaczka mocnej karty na szczyt [0, 1]
  for (let i = 0; i < 40; i++) d.krok(6, 2, { pewny: false, teraz: (t += 16) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1], 'mocna karta wchodzi na pełną jakość');
  // Pięć spóźnionych rAF-ów po 450 ms (np. start, pointerup, przełączona karta), ale GPU już było gotowe
  for (let i = 0; i < 5; i++) d.krok(450, 0, { pewny: false, teraz: (t += 450) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1], 'jakość i skala stoją nietknięte');
  assert.equal(d.sufit, 99, 'bez fałszywego sufitu');
});

test('DR2. chwilowa fala dostaw z murarza (do 11 cięższych klatek) nie degraduje mocnej karty, ale trwała agonia już schodzi', () => {
  const d = utworzDrabine();
  let t = 0;
  for (let i = 0; i < 40; i++) d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1]);
  // 8 ciężkich klatek podczas napływu kawałków 6,25 cm (pewny=true, dostawa=true) -> nie zbija
  for (let i = 0; i < 8; i++) d.krok(85, 3, { pewny: true, dostawa: true, teraz: (t += 85) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1], 'fala 8 klatek z murarza nie zrzuca GTX 1080');
  // Spokojna klatka zeruje licznik
  d.krok(8, 2, { pewny: false, dostawa: false, teraz: (t += 16) });
  // Ale 12 ciężkich klatek z rzędu nawet przy dostawie (prawdziwie słaba karta) już schodzi w dół
  for (let i = 0; i < 12; i++) d.krok(110, 2, { pewny: true, dostawa: true, teraz: (t += 110) });
  assert.deepEqual([d.oszcz, d.skala], [1, 1], 'ciągłe przeciążenie podczas dostawy uczciwie obniża szczebel');
});

test('DR3. słaba karta (async TIMEOUT_EXPIRED lub programowy SwiftShader: pewny=true) schodzi w dół i wraca dopiero po karze', () => {
  const zmiany = [];
  const d = utworzDrabine({ naZmiane: (z) => zmiany.push(z) });
  let t = 0;
  // Przejdź pierwsze 2 klatki rozruchowe (nowy = 2)
  d.krok(100, 0, { pewny: true, teraz: (t += 100) });
  d.krok(100, 0, { pewny: true, teraz: (t += 100) });
  assert.equal(d.szczebel, 2, 'pierwsze 2 klatki nowego szczebla nie obniżają');
  // 3 klatki po 90 ms -> schodzi o 1 szczebel (z 2 na 1: skala 0.35)
  for (let i = 0; i < 3; i++) d.krok(90, 2, { pewny: true, teraz: (t += 90) });
  assert.equal(d.szczebel, 1);
  assert.equal(d.skala, 0.35);
  assert.equal(d.sufit, 2);
  // 2 klatki nowego szczebla + 2 klatki po 350 ms -> schodzi w dół (do 0: skala 0.25)
  d.krok(350, 0, { pewny: true, teraz: (t += 350) });
  d.krok(350, 0, { pewny: true, teraz: (t += 350) });
  d.krok(350, 0, { pewny: true, teraz: (t += 350) });
  d.krok(350, 0, { pewny: true, teraz: (t += 350) });
  assert.equal(d.szczebel, 0);
  assert.equal(d.skala, 0.25);
  assert.ok(zmiany.length >= 2);
  // 4 szybkie klatki natychmiast po karze: może wrócić tylko poniżej sufitu, nie ponad sufit przed sufitDo
  d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  for (let i = 0; i < 12; i++) d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  assert.equal(d.szczebel, 0, 'sufit=1 wstrzymuje powrót przed końcem kary');
  // Po minięciu kary wraca aż na samą górę
  t = d.sufitDo + 100;
  for (let i = 0; i < 60; i++) d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  assert.equal(d.szczebel, DRABINA.length - 1);
  assert.deepEqual([d.oszcz, d.skala], [0, 1]);
});

test('DR4. tryb stały (WYSPA_PELNA / WYSPA_SKALA) nigdy nie zmienia jakości ani skali', () => {
  const pelna = utworzDrabine({ pelna: true });
  for (let i = 0; i < 20; i++) pelna.krok(500, 0, { pewny: true, teraz: i * 500 });
  assert.deepEqual([pelna.oszcz, pelna.skala], [0, 1]);
  const st = utworzDrabine({ stalaSkala: 0.75 });
  for (let i = 0; i < 20; i++) st.krok(500, 0, { pewny: true, teraz: i * 500 });
  assert.deepEqual([st.oszcz, st.skala], [2, 0.75]);
});

test('DR5. poprawki drugiej linii Kornika: !pewny przerywa serię zle, a na dnie (szczebel=0) kara nie rośnie do 60 s', () => {
  const d = utworzDrabine();
  let t = 0;
  for (let i = 0; i < 40; i++) d.krok(5, 1, { pewny: false, teraz: (t += 16) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1]);
  // 2 pewne wolne klatki, potem 1 niepewna (spóźniony rAF), potem znów 2 pewne wolne -> seria przerwana, brak zbicia
  d.krok(90, 1, { pewny: true, teraz: (t += 90) });
  d.krok(90, 1, { pewny: true, teraz: (t += 90) });
  d.krok(90, 0, { pewny: false, teraz: (t += 90) });
  d.krok(90, 1, { pewny: true, teraz: (t += 90) });
  d.krok(90, 1, { pewny: true, teraz: (t += 90) });
  assert.deepEqual([d.oszcz, d.skala], [0, 1], 'niepewna próbka wyzerowała serię zle');

  // Zejście na samo dno (szczebel=0) i dalsze ciężkie klatki nie powinny windować kary do 60 s
  const d2 = utworzDrabine();
  let t2 = 0;
  d2.krok(400, 0, { pewny: true, teraz: (t2 += 400) });
  d2.krok(400, 0, { pewny: true, teraz: (t2 += 400) });
  d2.krok(400, 0, { pewny: true, teraz: (t2 += 400) });
  d2.krok(400, 0, { pewny: true, teraz: (t2 += 400) });
  assert.equal(d2.szczebel, 0);
  const karaNaDnie = d2.kara, sufitNaDnie = d2.sufit;
  for (let i = 0; i < 20; i++) d2.krok(400, 0, { pewny: true, teraz: (t2 += 400) });
  assert.equal(d2.kara, karaNaDnie, 'na samym dnie kara nie rośnie dalej');
  assert.equal(d2.sufit, sufitNaDnie, 'na samym dnie sufit nie spada na 0');
});

test('DR6. na starcie (szczebel <= 2, już oszcz=2) słaba maszyna/SwiftShader schodzi od razu nawet podczas dostawy', () => {
  const d = utworzDrabine();
  let t = 0;
  d.krok(350, 0, { pewny: true, dostawa: true, teraz: (t += 350) });
  d.krok(350, 0, { pewny: true, dostawa: true, teraz: (t += 350) });
  // 2 klatki po 350 ms mimo dostawa=true -> natychmiast spada z szczebel=2 na szczebel=0 (skala 0.25)
  d.krok(350, 0, { pewny: true, dostawa: true, teraz: (t += 350) });
  d.krok(350, 0, { pewny: true, dostawa: true, teraz: (t += 350) });
  assert.equal(d.szczebel, 0, 'SwiftShader spada na 0.25 bez zwłoki na starcie');
  assert.equal(d.skala, 0.25);
});
