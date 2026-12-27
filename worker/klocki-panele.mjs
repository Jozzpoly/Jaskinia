// Panele wewnątrz narzędzi (16 XII 2026, pomocnik Opusa Code). Jozz, 15 XII 23:28: „tak jak mogę przesuwać i zmieniac
// rozmiary okien, tak powinienem wewnątrz okien też móc dostosowywać rozmiary struktur i paneli (…) narzedzia wszystkie
// stare i nowe powinny muc bardzo łątwo to adaptować”. Dlatego narzędzie tylko OZNACZA swój element, a resztę robi dom:
//   <aside data-jk-panel="prawy" data-jk-nazwa="Paleta">…</aside>      strony: lewy, prawy, dolny
//   <canvas data-jk-panel="srodek">                                    płótno na cały ekran: dostaje to, co zostawią panele
// Znaczenie gestów jest to samo co w oknach samej Jaskini: T = lewy, N = prawy; granicę ciągnie ręka; ściśnięcie poniżej
// minimum zwija panel do cienkiego uchwytu na krawędzi; dwuklik w granicę zwija; klik w uchwyt (albo wyciągnięcie go)
// rozwija; klawisze milczą, gdy ktoś pisze, gdy wciśnięty jest Ctrl/Alt/Meta/Shift i gdy narzędzie obsłużyło klawisz samo.
//
// Skąd to miejsce dla reszty narzędzia: panel staje na brzegu (position:fixed), a strona dostaje odstęp tej samej grubości
// (html z lewej i prawej, body na dole), więc zwykły układ się przesuwa. Kto liczy rozmiar w skrypcie, dostaje zwykłe
// zdarzenie resize, a w stylu ma --jk-lewo, --jk-prawo i --jk-dol.
// Stare narzędzia (Stół Materii, GIF Maker i prawie każde „bok + praca”) trzymają boki w siatce CSS albo w ramie na 100vh.
// Samo wyjęcie panelu zostawiłoby tam pustą kolumnę albo wepchnęło płótno w wąską, a dół schowałby pod panelem. Dlatego:
//   siatki():  tor siatki, w którym stał sam panel, znika (gdy reszta układa się sama) albo ma 0 px (gdy stoi na numerach
//              linii lub nazwanych polach). Liczone od nowa, gdy zmieni się okno albo zestaw paneli, więc reguły @media żyją;
//   tory():    zapis torów tak, jak stoi w stylu („200px 1fr”). Siatka oddaje przez getComputedStyle same piksele, a element,
//              który siatką nie jest, oddaje zapis (CSS Grid, 7.2.6). Dlatego na jedno pytanie staje się zwykłym blokiem i wraca,
//              zanim przeglądarka cokolwiek narysuje. Jedna droga dla wszystkich: computedStyleMap miał Firefox dopiero od 161;
//   niskie():  element wysoki dokładnie na całe okno dostaje to okno bez dolnego panelu.
// Środek zostaje do pracy: 200 px, a w małym oknie 55% okna. Ręka, która panel otworzy albo pociągnie za granicę, może ścisnąć
// pracę do 35%. Okno węższe niż 520 px (Neon, 16 XII, #264) zaczyna od samej pracy: boczny panel czeka jako uchwyt, aż ktoś go
// otworzy, i wtedy zostawia jej 45%. Panel, który się nie mieści, sam staje się uchwytem i wraca, gdy okno urośnie. Jego zapisany stan się nie
// zmienia, a panel otwarty ręką albo klawiszem ma pierwszeństwo przed resztą. Sąsiad, który już stoi otworem, zostaje przy swoim,
// dopóki ręka ciągnąca drugi panel nie dojdzie do tych 35%: inaczej zwijałby się w połowie ruchu, a granica uciekałaby spod palca.
// Telefon i każde wąskie, wysokie okno (poniżej 560 px, wyższe niż szersze): boczne panele schodzą na dół, bo obok siebie nie
// zmieści się i panel, i praca (na 390 px panel brał 254, a pracy zostawało 136). Panel jest wtedy tak wysoki jak jego treść,
// a pracy zostaje 55% wysokości. Narzędzie niczego nie zmienia: strona w atrybucie i w „jk:panel” zostaje ta sama, zapisana
// szerokość też, a wysokość ustawioną ręką niesie osobny atrybut data-jk-wysokosc. Na dotyku (pointer:coarse) uchwyt, granica
// i guzik są na palec. Dotknięcie zakładki podnosi szufladę, zanim przeglądarka wyśle klik, więc ten klik trafiał w guzik, który właśnie
// wjechał pod palec („Podgląd” zostawiał pracę w Jaskini i otwierał wyspę; Opus czatu, 27 XII): polknij() go zatrzymuje. Kolumna, w której panel ma
// data-jk-telefon="zamkniete", zaczyna w telefonie od samych zakładek, cokolwiek stoi otwarte na komputerze.
// Panel z hidden znika razem z ramą i oddaje miejsce. Własne chowanie boku klasą (opacity, transform) ustępuje zwijaniu domu,
// a narzędzie, które samo obsługuje T albo N i woła preventDefault(), zostaje przy swoim: przyjmując panele, zdejmuje swoje.
// Pasek z nazwą chwycony ręką przenosi panel na drugą stronę albo na dół, tak jak w oknach samej Jaskini (24 XII 2026, Opus czatu; „przesuwać
// zamykać, minimalizować, tak jak z oknami” było do tego dnia zrobione w połowie). Miejsce, na którym stanie, podświetla się, Esc odwołuje. Przeniesiony
// panel staje bliżej pracy niż ten, który tam już stał, więc sąsiad się nie rusza, a T i N mówią o stronie, na której panel stoi teraz.
// Kolumna (26 XII 2026, Opus Code; „presety bedę robił ja sam”, 18 XI; „rozmiary struktur i paneli”, 15 XII): panele z tym samym data-jk-kolumna stoją na boku
// jeden pod drugim, każdy ze swoim paskiem. Panel jest tak wysoki jak jego treść, granicę między sąsiadami ciągnie ręka, a dwuklik w nią oddaje wysokość treści.
// Pasek puszczony nad cudzym panelem stawia swój w tej kolumnie, puszczony nad pracą daje osobną. Na dole i na telefonie kolumna to zakładki: otwarta jest jedna.
// Panel z data-jk-klucz pamięta się po kluczu, więc jego nazwę wolno zmienić. Tab (gdy nikt nie pisze ani nie chodzi klawiaturą po guzikach: Shift+Tab zaczyna takie chodzenie, mysz je kończy) chowa wszystko i oddaje
// tak, jak stało: <html data-jk-bez-paneli> i zdarzenie „jk:panele” mówią o tym pływającym paskom narzędzia. Prawy przycisk na pasku otwiera układy pod nazwą
// (wiadomość „panele?”, twarz/jaskinia/48-panele.js): należą do narzędzia, nie do okna. Układ, który przychodzi cały (caly), zaczyna od tego, co napisało narzędzie:
// panel, którego zapis nie zna, stoi po fabrycznemu, a zapis o panelu, którego już nie ma, nic nie psuje.
// Stan żyje w atrybutach samego panelu (data-jk-rozmiar, data-jk-zwiniety, a po przeniesieniu data-jk-strona): narzędzie czyta je i wpisuje, kiedy chce,
// także później, gdy gospodarz odda mu zapisany stan. Nie musi: to, jak ręka ustawiła panele, pamięta też okno Jaskini (wiadomość „panele” w obie
// strony, po nazwie panelu; twarz/jaskinia/48-panele.js) i oddaje je przy wczytaniu, na każdym jego urządzeniu. data-jk-panel zostaje takie, jak je napisano. Po geście człowieka na panelu idzie CustomEvent
// „jk:panel” (bąbelkuje); strona mówi w nim o stronie z umowy, a gdzie o tej, na której panel stoi.
// Pasek i uchwyt są osobnym elementem <jk-rama> z własnym cieniem: style narzędzia ich nie psują, a przerysowanie wnętrza
// panelu (innerHTML) ich nie kasuje. Narzędzie, którego kod nie wspomina o panelach, nie dostaje nawet tego skryptu.

const STYL = ':where([data-jk-panel=lewy],[data-jk-panel=prawy],[data-jk-panel=dolny])'
  + '{background:var(--jk-plyta);color:var(--jk-tekst);padding:10px 12px}';

const CIEN = '<style>:host{--k:5px}'
  + '.g{position:absolute;inset:0 0 auto;height:28px;box-sizing:border-box;display:flex;align-items:center;padding:0 3px 0 12px;'
  + 'background:var(--jk-plyta);color:var(--jk-ciche);border-bottom:1px solid var(--jk-linia);font:600 12px/1 var(--jk-kroj);pointer-events:auto;user-select:none;touch-action:none;cursor:grab}'
  + ':host([n]) .g{cursor:grabbing;box-shadow:0 0 0 1px var(--jk-akcent)}'
  + 'b{flex:1;font:inherit;line-height:1.6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  + 'button{all:unset;cursor:pointer;width:24px;height:22px;line-height:22px;text-align:center;border-radius:4px;position:relative;z-index:1}'
  + 'button:hover,button:focus-visible{color:var(--jk-tekst);background:var(--jk-linia)}'
  + '.u{position:absolute;pointer-events:auto;touch-action:none;user-select:none;outline:0;box-sizing:border-box;inset:0 calc(0px - var(--k)) 0 auto;width:calc(2*var(--k) + 1px);cursor:ew-resize}'
  + '.u:before{content:"";position:absolute;inset:0 var(--k);background:var(--jk-linia)}'
  + '.u:hover:before,.u:focus-visible:before,.u.c:before{background:var(--jk-akcent);inset:0 calc(var(--k) - 1px)}'
  + '.u span{display:none}'
  + '.v{display:none;position:absolute;z-index:2;inset:-4px 0 auto;height:9px;cursor:ns-resize;pointer-events:auto;touch-action:none}:host([v]) .v{display:block}'
  + '.v:before{content:"";position:absolute;inset:4px 0;background:var(--jk-linia)}.v:hover:before,.v.c:before{inset:3px 0;background:var(--jk-akcent)}'
  + ':host([p]) .g{cursor:pointer}:host([p]) .g:hover{color:var(--jk-tekst)}:host([a]) .g{color:var(--jk-tekst);box-shadow:inset 0 2px 0 var(--jk-akcent)}:host([t]) .g{border-right:1px solid var(--jk-linia);padding:0 5px;cursor:pointer}:host([t]) b{text-align:center}:host([t]) button{display:none}'
  + ':host([s=prawy]) .u{inset:0 auto 0 calc(0px - var(--k))}'
  + ':host([s=dolny]) .u{inset:calc(0px - var(--k)) 0 auto;width:auto;height:calc(2*var(--k) + 1px);cursor:ns-resize}'
  + ':host([s=dolny]) .u:before{inset:var(--k) 0}'
  + ':host([z]) .g,:host([z]) .u:before{display:none}'
  + ':host([z]) .u{inset:0;width:auto;height:auto;cursor:pointer;display:flex;align-items:center;justify-content:center;overflow:hidden;'
  + 'background:var(--jk-plyta);border:1px solid var(--jk-linia);color:var(--jk-ciche);font:600 11px/1 var(--jk-kroj);letter-spacing:.04em}'
  + ':host([z]) .u:hover,:host([z]) .u:focus-visible{color:var(--jk-tekst);border-color:var(--jk-akcent)}'
  + ':host([z]) .u span{display:block;white-space:nowrap;writing-mode:vertical-rl}'
  + ':host([z][s=dolny]) .u span{writing-mode:horizontal-tb}'
  + '@media(pointer:coarse){:host{--k:13px}.g{height:36px}button{width:46px;height:34px;line-height:34px;font-size:17px}:host([z]) .u{font-size:13px}'
  + ':host([s=dolny]:not([p])) .g:before{content:"";position:absolute;inset:5px calc(50% - 18px) auto;height:3px;border-radius:2px;background:var(--jk-linia)}}'
  + '</style><div class=g title="Chwyć i przenieś na drugą stronę albo na dół"><b></b><button>–</button></div><div class=u tabindex=0 role=separator><span></span></div><div class=v title="Ciągnij, żeby podzielić miejsce. Dwuklik: tyle, ile ma treść"></div>';

// Wiersze są dla czytającego: przy wczytaniu modułu sklejają się w jeden (każdy kończy się znakiem, po którym wolno skleić).
const SKRYPT = `
(function(){
if(window.__jkPanele)return;window.__jkPanele=1;
var D=document,H=D.documentElement,P=new Map(),byl="",czeka=0,PAS,GL,wsk;
var MIN={lewy:120,prawy:120,dolny:80},DOM={lewy:260,prawy:260,dolny:200},KL={n:"prawy",t:"lewy"};
var WL=["position","top","right","bottom","left","width","height","margin","box-sizing","overflow","z-index","min-width","max-width","min-height","max-height","border","border-radius","box-shadow","transition","transform","opacity","pointer-events","display"],G=[],N=[],klucz="",szer=0,ost=null,NIES=0,ZAP={},LI={s:"strona",r:"rozmiar",w:"szerokosc",b:"wysokosc"},LD={k:"kolumna",n:"miejsce",h:"czesc",o:"wroci",j:"karta"},K=new Map(),FAB=new WeakMap(),U=[],CALE=0,PION=90,MYSZ=1,WR=0,BYLO=0;
function um(p){return p.getAttribute("data-jk-panel");}
function atr(p){var s=p.getAttribute("data-jk-strona");return MIN[s]&&MIN[um(p)]?s:um(p);}
function str(p){var s=atr(p);return wsk&&MIN[s]?"dolny":s;}
function pole(p){var d=str(p)==="dolny";return "data-jk-"+(d===(um(p)==="dolny")?"rozmiar":d?"wysokosc":"szerokosc");}
function licz(p,n){return parseFloat(p.getAttribute(n));}
function zw(p){var v=p.getAttribute("data-jk-zwiniety");return v!==null&&!/^(0|false|nie)$/.test(v);}
function roz(p){return licz(p,pole(p))||P.get(p).w||DOM[str(p)];}
function naz(p){return p.getAttribute("data-jk-nazwa")||p.getAttribute("aria-label")||"Panel";}
function at(p,n,v){if(v===null||v===undefined||v===false)p.removeAttribute("data-jk-"+n);else p.setAttribute("data-jk-"+n,v===true?"":v);}
function klz(p){return p.getAttribute("data-jk-klucz")||naz(p);}
function kol(p){return p.getAttribute("data-jk-kolumna")||p;}
function rzad(p){var k=p.getAttribute("data-jk-kolumna"),f=FAB.get(p);return k&&f&&f.kolumna===k?0:licz(p,"data-jk-miejsce")||(k||atr(p)!==um(p)?1:0);}
function karta(u,p){u.r.t=p;if(!wsk){u.l.forEach(function(x){at(x,"karta",null);});at(p,"karta",1);}}
function mow(o){o.jaskinia=1;if(parent!==window)parent.postMessage(o,"*");}
function blok(p){return U.filter(function(u){return u.l.indexOf(p)>=0;})[0];}
function daj(p,o){WL.forEach(function(k){if(k in o)p.style.setProperty(k,o[k]);else p.style.removeProperty(k);});}
function stan(p,z,g){if(z)p.setAttribute("data-jk-zwiniety","");else{p.removeAttribute("data-jk-zwiniety");P.forEach(function(r,x){if(atr(x)===atr(p))at(x,"wroci",null);});}if(g)p.setAttribute(pole(p),g);else if(g===null)p.removeAttribute(pole(p));uklad();}
function powiedz(p){oglos(p);zapisz();}
function oglos(p){p.dispatchEvent(new CustomEvent("jk:panel",{bubbles:true,detail:{strona:um(p),gdzie:atr(p),nazwa:naz(p),rozmiar:licz(p,"data-jk-rozmiar")||DOM[um(p)],zwiniety:zw(p)}}));}
function zapisz(){
var o={},k;[].forEach.call(D.querySelectorAll("[data-jk-panel]"),function(x){if(!MIN[um(x)])return;var n=klz(x),c=ZAP[n]||ZAP[naz(x)],q,v;if(c){o[n]=c;return;}q=o[n]={z:zw(x)};for(k in LI)q[k]=x.getAttribute("data-jk-"+LI[k])||0;for(k in LD){v=x.getAttribute("data-jk-"+LD[k]);if(v!==null)q[k]=k==="o"?1:v;}});for(k in ZAP)if(!o[k])o[k]=ZAP[k];mow({type:"panele",panele:o});}
function fab(p,wroc){var f=FAB.get(p),n=["zwiniety"],k;for(k in LI)n.push(LI[k]);for(k in LD)n.push(LD[k]);if(!f){f={};n.forEach(function(x){f[x]=p.getAttribute("data-jk-"+x);});FAB.set(p,f);}else if(wroc)n.forEach(function(x){at(p,x,f[x]);});}
function wpisz(p){var n=ZAP[klz(p)]?klz(p):naz(p),q=ZAP[n],k;fab(p);if(!q)return;delete ZAP[n];for(k in LI)if(q[k])p.setAttribute("data-jk-"+LI[k],q[k]);for(k in LD)if(q[k])p.setAttribute("data-jk-"+LD[k],k==="o"?"":q[k]);if(typeof q.z==="boolean")p.toggleAttribute("data-jk-zwiniety",q.z);}
addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="panele"||!d.panele)return;ZAP=Object.assign({},d.panele);if(d.caly||!BYLO)K.clear();BYLO=1;if(d.caly){if(CALE)schowaj();ost=null;[].forEach.call(D.querySelectorAll("[data-jk-panel]"),function(p){if(FAB.has(p))fab(p,1);if(P.has(p))P.get(p).w=0;});}
P.forEach(function(r,p){wpisz(p);});uklad();if(d.reka)P.forEach(function(r,p){oglos(p);});});
function przelacz(l,klaw){if(CALE)return schowaj();
l=l.filter(function(p){return P.has(p);});var z=l.some(function(p){return !P.get(p).z;}),jak=l.map(function(p){return !P.get(p).z;}),ile=0,ma=l.map(function(p){return p.hasAttribute("data-jk-wroci");}),wr=klaw&&!z&&ma.some(Boolean),nic=1;
if(klaw&&z&&jak.some(function(x){return !x;}))l.forEach(function(p,i){at(p,"wroci",jak[i]);});
l.forEach(function(p,i){var u=blok(p);if(u&&u.t){if(!z&&!nic)return;u.r.t=z?0:p;ile=1;ost=p;nic=0;if(!wsk){u.l.forEach(function(x){at(x,"karta",null);});at(z?u.l[0]:p,"karta",z?2:1);powiedz(p);}return;}if(P.get(p).z!==z&&(!wr||ma[i])){if(!z)ost=p;stan(p,z);powiedz(p);nic=0;}});
if(ile)uklad();}
function polknij(e){if(!e||!e.pointerType||e.pointerType==="mouse")return;var f=function(x){x.preventDefault();x.stopPropagation();removeEventListener("click",f,true);};addEventListener("click",f,true);setTimeout(function(){removeEventListener("click",f,true);},400);}
function schowaj(){CALE=!CALE;H.toggleAttribute("data-jk-bez-paneli",!!CALE);if(WR)WR.remove();WR=0;
if(CALE){WR=D.createElement("jk-wroc");WR.title="Pokaż panele (Tab)";WR.style.cssText="all:initial;position:fixed;z-index:52;right:0;top:calc(50% - 32px);width:11px;height:64px;box-sizing:border-box;border-radius:7px 0 0 7px;cursor:pointer;background:var(--jk-plyta);border:1px solid var(--jk-linia);border-right:0";WR.onclick=schowaj;D.body.appendChild(WR);}
uklad();dispatchEvent(new CustomEvent("jk:panele",{detail:{schowane:!!CALE}}));}
function rama(p){
var r=D.createElement("jk-rama"),c=r.attachShadow({mode:"open"}),d=null;c.innerHTML=${JSON.stringify(CIEN)};
var u=c.querySelector(".u");r.b=c.querySelector("b");r.k=c.querySelector("button");r.u=u;r.w=0;r.t=u.firstChild;
r.k.onclick=function(){przelacz([p]);};
u.onpointerdown=function(e){if(e.button)return;u.setPointerCapture(e.pointerId);u.className="u c";d={x:e.clientX,y:e.clientY,g:r.g,r:p.getAttribute(pole(p)),z:r.hasAttribute("z"),l:r.l||[p]};};
u.onpointermove=function(e){if(!d)return;var s=str(p),q=s==="lewy"?e.clientX-d.x:s==="prawy"?d.x-e.clientX:d.y-e.clientY;
if(!d.m&&Math.abs(q)<4)return;d.m=1;var g=Math.round(Math.min(d.g+q,r.x));if(d.l.length<2){if(g<MIN[s])stan(p,1,d.r);else{ost=p;stan(p,0,g);}return;}
if(d.z&&g<MIN[s])return;if(g<MIN[s]*.7){d.l.forEach(function(x){at(x,pole(x).slice(8),d.g);});d=null;u.className="u";przelacz(r.l,1);return;}
if(g<MIN[s])g=MIN[s];ost=p;d.l.forEach(function(x){x.setAttribute(pole(x),g);});if(d.z){var ub=blok(p);if(ub.t)karta(ub,p);d.z=0;stan(p,0);}else uklad();};
u.onpointerup=u.onpointercancel=function(e){var t=d;d=null;u.className="u";if(!t)return;if(t.m)powiedz(p);else if(t.z&&e.type==="pointerup"){polknij(e);przelacz([p]);}};
u.ondblclick=function(){if(!r.z)przelacz(r.l||[p],1);};
var v=r.v=c.querySelector(".v"),a=null;
v.onpointerdown=function(e){var i=r.l.indexOf(p),j=i,k=i-1;if(e.button)return;while(j<r.l.length&&P.get(r.l[j]).z)j++;while(k>=0&&P.get(r.l[k]).z)k--;if(k<0||j>=r.l.length)return;
v.setPointerCapture(e.pointerId);v.className="v c";a={y:e.clientY,g:r.l[k],d:r.l[j],a:P.get(r.l[k]).h2,b:P.get(r.l[j]).h2};};
v.onpointermove=function(e){if(!a)return;var m=GL+34,g=Math.round(Math.max(m,Math.min(a.a+e.clientY-a.y,a.a+a.b-m)));if(!a.m&&r.l.some(function(x){var q=P.get(x);return !q.z&&(licz(x,"data-jk-czesc")||q.q)>q.h2+1;}))r.l.forEach(function(x){if(!P.get(x).z)at(x,"czesc",P.get(x).h2);});
a.m=1;at(a.g,"czesc",g);at(a.d,"czesc",a.a+a.b-g);uklad();};
v.onpointerup=v.onpointercancel=function(){var x=a;a=null;v.className="v";if(x&&x.m)powiedz(x.g);};
v.ondblclick=function(){r.l.forEach(function(x){at(x,"czesc",null);});uklad();powiedz(p);};
var g=r.h=c.querySelector(".g"),n=null;
function pusc(t,tak){n=null;NIES=0;removeEventListener("keydown",esc,true);r.removeAttribute("n");if(!t.c)return;t.c.remove();
if(tak&&!t.tu&&(t.u||t.s!==atr(p)||r.l&&r.l.length>1||U.indexOf(blok(p))<U.map(function(u){return u.s;}).lastIndexOf(t.s))){var l=t.u&&t.u.l.filter(function(x){return x!==p;}),z=l&&l[0],nk=z&&(z.getAttribute("data-jk-kolumna")||klz(z)),ko=0,b0=1,obok=0;
if(l&&t.u.l.indexOf(p)===t.i){p.style.removeProperty("opacity");uklad();return;}
at(p,"strona",t.s===um(p)?null:t.s);r.w=0;ost=p;at(p,"czesc",null);at(p,"karta",null);if(l)b0=Math.max(1,Math.min.apply(0,l.map(rzad)));
if(l){if(z.getAttribute(pole(z)))p.setAttribute(pole(p),z.getAttribute(pole(z)));l.splice(t.i,0,p);l.forEach(function(x,i){at(x,"kolumna",nk);at(x,"miejsce",b0+i);at(x,"czesc",null);});if(t.s==="dolny"){K.delete("dolny|"+nk);l.forEach(function(x){at(x,"karta",x===p?1:null);});}}
else{if(p.hasAttribute("data-jk-kolumna")){nk=("sam "+klz(p)).slice(0,50);while([].some.call(D.querySelectorAll("[data-jk-panel]"),function(x){return x!==p&&x.getAttribute("data-jk-kolumna")===nk+(ko||"");}))ko++;at(p,"kolumna",nk+(ko||""));}
ko=0;at(p,"miejsce",null);P.forEach(function(q,x){if(x!==p&&atr(x)===t.s){obok=1;ko=Math.max(ko,rzad(x));}});if(obok&&rzad(p)<=ko)at(p,"miejsce",ko+1);}}else tak=0;
p.style.removeProperty("opacity");uklad();if(tak)powiedz(p);}
function esc(e){if(n&&e.key==="Escape"){e.preventDefault();e.stopPropagation();pusc(n);}}
g.onpointerdown=function(e){if(e.button||e.target===r.k)return;g.setPointerCapture(e.pointerId);n={x:e.clientX,y:e.clientY,w:wsk};};
g.onpointermove=function(e){if(!n||n.w)return;var x=e.clientX-n.x,y=e.clientY-n.y,s,d,w;
if(!n.c){if(Math.abs(x)+Math.abs(y)<7)return;NIES=1;n.c=D.body.appendChild(D.createElement("jk-cel"));addEventListener("keydown",esc,true);r.setAttribute("n","");}
var cu=n.u=U.filter(function(u){return u.p&&e.clientX>=u.p[0]&&e.clientX<=u.p[2]&&e.clientY>=u.p[1]&&e.clientY<=u.p[3]&&u.l.some(function(x){return x!==p;});})[0];
n.tu=!cu&&r.p&&e.clientX>=r.p[0]&&e.clientX<=r.p[2]&&e.clientY>=r.p[1]&&e.clientY<=r.p[3];
s=n.s=cu?cu.s:e.clientY>innerHeight*.78?"dolny":e.clientX<innerWidth/2?"lewy":"prawy";d=s==="dolny";w=s===atr(p)?r.g:Math.min(d||um(p)==="dolny"?DOM[s]:roz(p),(d?innerHeight:innerWidth)*.45);
[p,r].forEach(function(q,i){q.style.setProperty("transform","translate("+x+"px,"+y+"px)");q.style.setProperty("z-index",60+i);});p.style.setProperty("opacity",".94");
var o={lewy:0,prawy:0,dolny:0};U.forEach(function(x){if(x.l.some(function(y){return y!==p;}))o[x.s]+=x.r.g;});
var poz="",q0;if(cu){var in1=cu.l.filter(function(x){return x!==p;}),pol;n.i=in1.length;q0=cu.p.slice();
in1.some(function(x,i){var b=P.get(x).p;if(!b)return 0;pol=cu.t||cu.z&&cu.s==="dolny"?e.clientX<(b[0]+b[2])/2:e.clientY<(b[1]+b[3])/2;if(pol){n.i=i;if(!cu.t)q0=[b[0],b[1],b[2],(b[1]+b[3])/2];return 1;}if(!cu.t)q0=[b[0],(b[1]+b[3])/2,b[2],b[3]];return 0;});
poz="left:"+q0[0]+"px;top:"+q0[1]+"px;width:"+(q0[2]-q0[0])+"px;height:"+(q0[3]-q0[1])+"px";}
n.c.style.cssText="all:initial;position:fixed;z-index:55;box-sizing:border-box;pointer-events:none;border:2px solid var(--jk-akcent);background:color-mix(in srgb,var(--jk-akcent) 16%,transparent);"+(cu?poz:(d?"left:"+o.lewy+"px;right:"+o.prawy+"px;bottom:"+o.dolny+"px;height:":"top:0;bottom:0;"+(s==="lewy"?"left:":"right:")+o[s]+"px;width:")+Math.round(w)+"px");};
g.onpointerup=function(e){if(!n)return;var byl=n.c,t=r.hasAttribute("p")||r.hasAttribute("a");pusc(n,1);if(!byl&&t){polknij(e);przelacz([p]);}};
g.oncontextmenu=function(e){e.preventDefault();mow({type:"panele?",x:e.clientX,y:e.clientY});};g.onlostpointercapture=function(){if(n)pusc(n);};
u.onkeydown=function(e){var s=str(p),q={ArrowLeft:s==="prawy"?1:-1,ArrowRight:s==="prawy"?-1:1,ArrowUp:1,ArrowDown:-1}[e.key];
if(e.key==="Enter")przelacz([p]);else if(q&&/Up|Down/.test(e.key)===(s==="dolny")&&!r.z){ost=p;stan(p,0,Math.max(MIN[s],Math.min(r.g+q*16,r.x)));powiedz(p);}else return;e.preventDefault();};
return r;}
function tory(s){var w=[],d=0,t="",i;for(i=0;i<s.length;i++){var c=s[i];d+=c==="("?1:c===")"?-1:0;if(c===" "&&!d){w.push(t);t="";}else t+=c;}w.push(t);
return [].concat.apply([],w.map(function(x){var m=/^repeat[(]([0-9]+), *(.*)[)]$/.exec(x),a=[];if(!m)return x;for(var n=+m[1];n--;)a=a.concat(tory(m[2]));return a;}));}
function zapis(g,n){var s=g.style,d=s.getPropertyValue("display"),i=s.getPropertyPriority("display"),t;s.setProperty("display","block","important");t=getComputedStyle(g).getPropertyValue(n);
if(d)s.setProperty("display",d,i);else s.removeProperty("display");return tory(t);}
function siatki(l){
G.forEach(function(g){g[0].style.removeProperty(g[1]);});G=[];
l=l.filter(function(p){return MIN[um(p)];});var y=l.map(function(p){return p.scrollTop;});l.forEach(function(p){daj(p,{});});
var plan=new Map();l.forEach(function(p){
var g=p.parentNode,c=getComputedStyle(g),w=um(p)==="dolny",a=w?"top":"left",z=w?"bottom":"right",n="grid-template-"+(w?"rows":"columns");
if(!/grid/.test(c.display)||/abs|fix/.test(getComputedStyle(p).position))return;
var px=c.getPropertyValue(n).split(" ").map(parseFloat),q=p.getBoundingClientRect(),s=(q[a]+q[z])/2,d=parseFloat(w?c.rowGap:c.columnGap)||0;
if(px.length<2||!q.width)return;
var o=g.getBoundingClientRect()[a]+parseFloat(c["border-"+a+"-width"])+parseFloat(c["padding-"+a]),inne=[].filter.call(g.children,function(x){var k=getComputedStyle(x);return l.indexOf(x)<0&&k.display!=="none"&&!/abs|fix/.test(k.position);});
px.forEach(function(v,i){if(s>=o&&s<=o+v&&q[z]-q[a]<=v+2&&!inne.some(function(x){var r=x.getBoundingClientRect();return r[a]>=o-1&&r[z]<=o+v+1;})){
var k=plan.get(g)||{};plan.set(g,k);k=k[n]=k[n]||{ile:px.length,i:[],auto:inne.some(function(x){return getComputedStyle(x)[w?"gridRowStart":"gridColumnStart"]==="auto";})};k.i.push(i);}
o+=v+d;});});
plan.forEach(function(k,g){Object.keys(k).forEach(function(n){var e=k[n],t=zapis(g,n);if(t.length!==e.ile)return;
g.style.setProperty(n,t.map(function(x,i){return e.i.indexOf(i)<0?x:e.auto?"":"0px";}).join(" ").trim()||"none");G.push([g,n]);});});
return function(){l.forEach(function(p,i){p.scrollTop=y[i];});};}
function niskie(l,dol){
N.forEach(function(e){e[0].style.removeProperty(e[1]);});N=[];if(!dol)return;
var k=[].slice.call(D.body.children);l.forEach(function(p){for(var e=p.parentNode;e&&e!==D.body;e=e.parentNode)k.push(e);});
k.forEach(function(e){if(l.indexOf(e)<0&&!/^JK-/.test(e.tagName)&&Math.abs(e.offsetHeight-innerHeight)<2)N.push([e,parseFloat(getComputedStyle(e).minHeight)>innerHeight-2?"min-height":"max-height"]);});
N.forEach(function(e){e[0].style.setProperty(e[1],"calc(100vh - "+dol+"px)");});}
function dziel(w,A){var l=w.slice().sort(function(a,c){return a-c;}),n=l.length,r=A,L=1/0;l.some(function(x){if(x*n<=r){r-=x;n--;return 0;}L=r/n;return 1;});return w.map(function(x){return Math.floor(Math.min(x,L));});}
function uklad(){
czeka=0;if(NIES)return;var b=D.body,pal=window.matchMedia&&matchMedia("(pointer:coarse)").matches;if(!b)return;
wsk=innerWidth<560&&innerHeight>innerWidth;PAS=pal?30:18;GL=pal?36:28;
var l=[].filter.call(D.querySelectorAll("[data-jk-panel]"),function(p){return !p.hidden&&(MIN[str(p)]||str(p)==="srodek");});
if(!l.length&&!byl)return;
l.forEach(function(p){if(!P.has(p))wpisz(p);});
P.forEach(function(r,p){if(l.indexOf(p)<0||str(p)==="srodek"){r.remove();P.delete(p);daj(p,{});}});
var m={lewy:0,prawy:0,dolny:0},kl=[innerWidth,innerHeight].concat(l.map(str)).join(),nowe=kl!==klucz,wroc=(nowe||l.some(function(p){return MIN[str(p)]&&!P.has(p);}))&&siatki(l);klucz=kl;
if(szer!==innerWidth){szer=innerWidth;ost=null;}
var pan=l.filter(function(p){return MIN[str(p)];}).sort(function(a,c){return rzad(a)-rzad(c);}),ile=function(f){return [innerWidth,innerHeight].map(function(x,i){return Math.round(x-(wsk?x*f:Math.min(200,x*(!i&&x<520?Math.max(f,.45):f))));});},wol=ile(.35),sam=ile(.55).map(function(x,i){return wol[i]-x;});
pan.forEach(function(p){var r=P.get(p);if(!r)P.set(p,r=rama(p));if(r.parentNode!==b)b.appendChild(r);if(nowe)r.w=0;});
U=[];if(CALE&&!pan.length){schowaj();return;}
if(CALE)pan.forEach(function(p){daj(p,{display:"none"});P.get(p).style.cssText="display:none";});else{
var ma=new Map();pan.forEach(function(p){var s=str(p),k=kol(p),u;if(typeof k==="string")k=s+"|"+k;u=ma.get(k);if(!u){u={s:s,l:[],k:k};ma.set(k,u);U.push(u);}u.l.push(p);});}
U.forEach(function(u){var n=u.l.length>1,d=u.s==="dolny",e,p;
if(n){u.l=u.l.map(function(x,i){return [licz(x,"data-jk-miejsce")||i+1,i,x];}).sort(function(a,c){return a[0]-c[0]||a[1]-c[1];}).map(function(x){return x[2];});e=K.get(u.k)||{};K.set(u.k,e);u.t=d;if(nowe)e.w=0;}
e=u.r=n?e:P.get(u.l[0]);wol[+d]-=PAS;p=u.l.filter(function(x){return !zw(x);})[0];
if(u.t){if(e.t===undefined||e.t&&u.l.indexOf(e.t)<0){e.t=wsk?(u.l.some(function(x){return x.getAttribute("data-jk-telefon")==="zamkniete";})?0:p||0):u.l.filter(function(x){return licz(x,"data-jk-karta")===1;})[0]||(u.l.some(function(x){return licz(x,"data-jk-karta")===2;})?0:p||0);}if(e.a!==e.t){e.a=e.t;e.w=0;}p=e.t;}
u.a=p;u.l.forEach(function(x){P.get(x).l=u.l;});if(!d||!p||um(p)==="dolny")return;
if(!e.w)daj(p,{position:"fixed",left:"0px",right:"0px",width:"auto",height:"1px",margin:"0",border:"0","box-sizing":"border-box",overflow:"hidden"});e.w=P.get(p).w=Math.max(e.w||0,p.scrollHeight+GL);});
U.slice().sort(function(a,c){return (c.l.indexOf(ost)>=0)-(a.l.indexOf(ost)>=0);}).forEach(function(u){var r=u.r,s=u.s,i=+(s==="dolny"),x=wol[i]+PAS,o=u.l.indexOf(ost)>=0;if(!o)x=Math.max(x-sam[i],nowe||r.z!==false?0:Math.min(r.g,x));
r.z=!u.a||(x<MIN[s]||!wsk&&!i&&innerWidth<520)&&!o;r.g=r.z?PAS:Math.max(MIN[s],Math.min(roz(u.a),x));wol[i]-=r.g-PAS;});
Object.keys(m).forEach(function(s){U.forEach(function(u){if(u.s!==s)return;
var e=u.r,bok=s!=="dolny",g=e.g,o=m[s],x=Math.max(MIN[s],g+wol[+!bok]),n=u.l.length,W=innerWidth,Y=innerHeight,x0=bok?(s==="lewy"?o:W-o-g):m.lewy,x1=bok?x0+g:W-m.prawy,b0=bok?s==="lewy"?"left":"right":"bottom";
m[s]+=g;u.z=e.z;u.p=bok?[x0,0,x1,Y]:[x0,Y-o-g,x1,Y-o];
function rob(p,z,ra,w,f){var r=P.get(p),nz=naz(p),sk=atr(p)==="prawy"?" (N)":atr(p)==="lewy"?" (T)":"";f=f||{};r.z=!!(z||f.p);r.g=g;r.x=x;
ra[b0]=ra[b0]||o+"px";r.style.cssText="all:initial;display:block;position:fixed;pointer-events:none;z-index:51;"+Object.keys(ra).map(function(k){return k+":"+ra[k];}).join(";");
r.setAttribute("s",s);r.toggleAttribute("z",!!z);["p","v","a","t"].forEach(function(k){r.toggleAttribute(k,!!f[k]);});r.b.textContent=r.t.textContent=nz;r.k.title="Zwiń"+(n>1&&bok?"":sk);r.u.title=z?"Rozwiń: "+nz+sk:"Ciągnij, żeby zmienić rozmiar. Dwuklik zwija.";
r.u.setAttribute("aria-label",nz);r.u.setAttribute("aria-orientation",bok?"vertical":"horizontal");
w.position="fixed";w.margin="0";w.overflow="auto";w["box-sizing"]="border-box";w["z-index"]="50";w["min-width"]=w["min-height"]="0";w["max-width"]=w["max-height"]="none";w.border=w["border-radius"]="0";w["box-shadow"]=w.transition=w.transform="none";w.opacity="1";w["pointer-events"]="auto";w[b0]=o+"px";if(r.z)w.display="none";daj(p,w);return r;}
if(n<2){var z=e.z,ra=bok?{top:"0px",bottom:"0px",width:g+"px",height:"auto"}:{left:m.lewy+"px",right:m.prawy+"px",height:g+"px",width:"auto"},w={},k;for(k in ra)w[k]=ra[k];if(bok)w.top=GL+"px";else w.height=g-GL+"px";
k=rob(u.l[0],z,ra,w);k.p=u.p;k.h2=Y;return;}
if(u.t){u.l.forEach(function(p,i){var sz=(x1-x0)/n,q=!e.z&&p===e.t;rob(p,e.z,{left:x0+i*sz+"px",width:sz+"px",bottom:(q||e.z?o:o+g-GL)+"px",height:(e.z?PAS:q?g:GL)+"px"},{left:m.lewy+"px",right:m.prawy+"px",height:g-GL+"px",width:"auto"},{p:!e.z&&!q,a:q,t:1}).p=[x0+i*sz,u.p[1],x0+(i+1)*sz,u.p[3]];});return;}
if(e.z){u.l.forEach(function(p,i){rob(p,1,{top:i*Y/n+"px",height:Y/n+"px",width:g+"px"},{}).p=[x0,i*Y/n,x1,(i+1)*Y/n];});return;}
var ot=u.l.filter(function(p){return !zw(p);}),A=Y-GL*(n-ot.length),prz=[];
ot.forEach(function(p){var r=P.get(p);if(r.d===0&&r.sz===g)return;prz.push([p,p.scrollTop]);rob(p,0,{top:"0px",height:"0px",width:g+"px"},{top:"0px",width:g+"px",height:"auto"});r.q=p.scrollHeight+GL;r.d=0;r.sz=g;});
function chce(p){return licz(p,"data-jk-czesc")||P.get(p).q;}
while(ot.length>1&&ot.reduce(function(a,p){return a+Math.min(PION,chce(p));},0)>A){var kt=ot.length-1;while(kt>0&&ot[kt]===ost)kt--;if(ot[kt]===ost)break;ot.splice(kt,1);A-=GL;}
var hs=dziel(ot.map(chce),A),y=0;hs[hs.length-1]+=A-hs.reduce(function(a,c){return a+c;},0);
u.l.forEach(function(p,i){var j=ot.indexOf(p),h=j<0?GL:hs[j],r=rob(p,0,{top:y+"px",height:h+"px",width:g+"px"},{top:y+GL+"px",height:h-GL+"px",width:g+"px"},{p:j<0,v:i>0&&ot.indexOf(u.l[i-1])>=0&&u.l.slice(i).some(function(q){return ot.indexOf(q)>=0;})});r.h2=h;r.p=[x0,y,x1,y+h];y+=h;});
prz.forEach(function(q){q[0].scrollTop=q[1];});
});});
l.forEach(function(p){if(str(p)==="srodek")daj(p,{position:"fixed",top:"0px",left:m.lewy+"px",width:"calc(100vw - "+(m.lewy+m.prawy)+"px)",height:"calc(100vh - "+m.dolny+"px)",margin:"0","box-sizing":"border-box"});});
var hs=H.style,bs=b.style;hs.paddingLeft=m.lewy?m.lewy+"px":"";hs.paddingRight=m.prawy?m.prawy+"px":"";
bs.paddingBottom=bs.boxSizing="";if(m.dolny){bs.paddingBottom="calc("+getComputedStyle(b).paddingBottom+" + "+m.dolny+"px)";bs.boxSizing="border-box";}
niskie(l,m.dolny);if(wroc)wroc();
[["lewo","lewy"],["prawo","prawy"],["dol","dolny"]].forEach(function(k){if(l.length)hs.setProperty("--jk-"+k[0],m[k[1]]+"px");else hs.removeProperty("--jk-"+k[0]);});
var t=l.length?[m.lewy,m.prawy,m.dolny].join():"";if(t!==byl){byl=t;dispatchEvent(new Event("resize"));}
}
addEventListener("pointerdown",function(){MYSZ=1;},true);
addEventListener("keydown",function(e){
if(e.key==="Tab"&&e.shiftKey)MYSZ=0;var s=KL[String(e.key).toLowerCase()],t=e.composedPath()[0]||{},tab=e.key==="Tab"&&(P.size||CALE);
if(!s&&!tab||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing)return;
if(t.isContentEditable||/^(TEXTAREA|SELECT)$/.test(t.tagName)||t.tagName==="INPUT"&&!/^(button|checkbox|radio|range|color|submit|reset|file|image)$/.test(t.type)){if(tab)MYSZ=0;return;}
if(tab){if(e.defaultPrevented||!MYSZ)return;e.preventDefault();schowaj();return;}
var lp=[].filter.call(D.querySelectorAll("[data-jk-panel]"),function(p){return atr(p)===s;});if(CALE||lp.some(function(p){return P.has(p);}))e.jkPanel=1;
setTimeout(function(){if(!e.defaultPrevented)przelacz(lp,1);},0);
});
addEventListener("resize",uklad);
new MutationObserver(function(z){if(z){z=z.filter(function(q){if(q.type==="attributes")return q.oldValue!==q.target.getAttribute(q.attributeName);var e=q.target;if(e===D.body||e===D||e.closest&&e.closest("[data-jk-panel]"))return 1;
return [].concat([].slice.call(q.addedNodes),[].slice.call(q.removedNodes)).some(function(x){return x.nodeType===1&&(x.hasAttribute("data-jk-panel")||x.querySelector("[data-jk-panel]"));});});if(!z.length)return;
z.forEach(function(q){var e=q.target.closest&&q.target.closest("[data-jk-panel]");if(P.has(e))P.get(e).d=1;});}else P.forEach(function(r){r.d=1;});if(!czeka){czeka=1;requestAnimationFrame(uklad);}}).observe(D,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:["hidden","data-jk-panel","data-jk-nazwa","data-jk-strona","data-jk-rozmiar","data-jk-wysokosc","data-jk-szerokosc","data-jk-zwiniety","data-jk-kolumna","data-jk-miejsce","data-jk-czesc"]});
})();`.replace(/\n/g, '');

export const WSTAWKA_PANELI = `<style id="jaskinia-panele">${STYL}</style><script id="jaskinia-panele-skrypt">${SKRYPT}</script>`;

// Dom dokłada panele tylko do kodu, który w ogóle o nich mówi (atrybut w HTML albo dataset.jkPanel w skrypcie), więc
// narzędzie bez paneli dostaje bajt w bajt to, co dotąd.
export const maPanele = (html) => /data-jk-panel|jkPanel/.test(html);
