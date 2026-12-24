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
// i guzik są na palec.
// Panel z hidden znika razem z ramą i oddaje miejsce. Własne chowanie boku klasą (opacity, transform) ustępuje zwijaniu domu,
// a narzędzie, które samo obsługuje T albo N i woła preventDefault(), zostaje przy swoim: przyjmując panele, zdejmuje swoje.
// Pasek z nazwą chwycony ręką przenosi panel na drugą stronę albo na dół, tak jak w oknach samej Jaskini (24 XII 2026, Opus czatu; „przesuwać
// zamykać, minimalizować, tak jak z oknami” było do tego dnia zrobione w połowie). Miejsce, na którym stanie, podświetla się, Esc odwołuje. Przeniesiony
// panel staje bliżej pracy niż ten, który tam już stał, więc sąsiad się nie rusza, a T i N mówią o stronie, na której panel stoi teraz.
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
  + ':host([s=dolny]) .g:before{content:"";position:absolute;inset:5px calc(50% - 18px) auto;height:3px;border-radius:2px;background:var(--jk-linia)}}'
  + '</style><div class=g title="Chwyć i przenieś na drugą stronę albo na dół"><b></b><button>–</button></div><div class=u tabindex=0 role=separator><span></span></div>';

// Wiersze są dla czytającego: przy wczytaniu modułu sklejają się w jeden (każdy kończy się znakiem, po którym wolno skleić).
const SKRYPT = `
(function(){
if(window.__jkPanele)return;window.__jkPanele=1;
var D=document,H=D.documentElement,P=new Map(),byl="",czeka=0,PAS,GL,wsk;
var MIN={lewy:120,prawy:120,dolny:80},DOM={lewy:260,prawy:260,dolny:200},KL={n:"prawy",t:"lewy"};
var WL=["position","top","right","bottom","left","width","height","margin","box-sizing","overflow","z-index","min-width","max-width","min-height","max-height","border","border-radius","box-shadow","transition","transform","opacity","pointer-events","display"],G=[],N=[],klucz="",szer=0,ost=null,NIES=0,ZAP={},LI={s:"strona",r:"rozmiar",w:"szerokosc",b:"wysokosc"};
function um(p){return p.getAttribute("data-jk-panel");}
function atr(p){var s=p.getAttribute("data-jk-strona");return MIN[s]&&MIN[um(p)]?s:um(p);}
function str(p){var s=atr(p);return wsk&&MIN[s]?"dolny":s;}
function pole(p){var d=str(p)==="dolny";return "data-jk-"+(d===(um(p)==="dolny")?"rozmiar":d?"wysokosc":"szerokosc");}
function licz(p,n){return parseFloat(p.getAttribute(n));}
function zw(p){var v=p.getAttribute("data-jk-zwiniety");return v!==null&&!/^(0|false|nie)$/.test(v);}
function roz(p){return licz(p,pole(p))||P.get(p).w||DOM[str(p)];}
function naz(p){return p.getAttribute("data-jk-nazwa")||p.getAttribute("aria-label")||"Panel";}
function daj(p,o){WL.forEach(function(k){if(k in o)p.style.setProperty(k,o[k]);else p.style.removeProperty(k);});}
function stan(p,z,g){if(z)p.setAttribute("data-jk-zwiniety","");else p.removeAttribute("data-jk-zwiniety");if(g)p.setAttribute(pole(p),g);else if(g===null)p.removeAttribute(pole(p));uklad();}
function powiedz(p){p.dispatchEvent(new CustomEvent("jk:panel",{bubbles:true,detail:{strona:um(p),gdzie:atr(p),nazwa:naz(p),rozmiar:licz(p,"data-jk-rozmiar")||DOM[um(p)],zwiniety:zw(p)}}));
var o={};P.forEach(function(r,x){var q=o[naz(x)]={z:zw(x)},k;for(k in LI)q[k]=x.getAttribute("data-jk-"+LI[k])||0;});if(parent!==window)parent.postMessage({jaskinia:1,type:"panele",panele:o},"*");}
function wpisz(p){var n=naz(p),q=ZAP[n],k;if(!q)return;delete ZAP[n];for(k in LI)if(q[k])p.setAttribute("data-jk-"+LI[k],q[k]);if(typeof q.z==="boolean")p.toggleAttribute("data-jk-zwiniety",q.z);}
addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.jaskinia!==1||d.type!=="panele"||!d.panele)return;ZAP=d.panele;P.forEach(function(r,p){wpisz(p);});uklad();});
function przelacz(l){l=l.filter(function(p){return P.has(p);});var z=l.some(function(p){return !P.get(p).z;});l.forEach(function(p){if(P.get(p).z!==z){if(!z)ost=p;stan(p,z);powiedz(p);}});}
function rama(p){
var r=D.createElement("jk-rama"),c=r.attachShadow({mode:"open"}),d=null;c.innerHTML=${JSON.stringify(CIEN)};
var u=c.querySelector(".u");r.b=c.querySelector("b");r.k=c.querySelector("button");r.u=u;r.w=0;r.t=u.firstChild;
r.k.onclick=function(){przelacz([p]);};
u.onpointerdown=function(e){if(e.button)return;u.setPointerCapture(e.pointerId);u.className="u c";d={x:e.clientX,y:e.clientY,g:r.g,r:p.getAttribute(pole(p)),z:r.z};};
u.onpointermove=function(e){if(!d)return;var s=str(p),q=s==="lewy"?e.clientX-d.x:s==="prawy"?d.x-e.clientX:d.y-e.clientY;
if(!d.m&&Math.abs(q)<4)return;d.m=1;var g=Math.round(Math.min(d.g+q,r.x));if(g<MIN[s])stan(p,1,d.r);else{ost=p;stan(p,0,g);}};
u.onpointerup=u.onpointercancel=function(e){var t=d;d=null;u.className="u";if(!t)return;if(t.m)powiedz(p);else if(t.z&&e.type==="pointerup")przelacz([p]);};
u.ondblclick=function(){if(!r.z)przelacz([p]);};
var g=r.h=c.querySelector(".g"),n=null;
function pusc(t,tak){n=null;NIES=0;removeEventListener("keydown",esc,true);r.removeAttribute("n");if(!t.c)return;t.c.remove();
if(tak&&t.s!==atr(p)){if(t.s===um(p))p.removeAttribute("data-jk-strona");else p.setAttribute("data-jk-strona",t.s);r.w=0;ost=p;}else tak=0;p.style.removeProperty("opacity");uklad();if(tak)powiedz(p);}
function esc(e){if(n&&e.key==="Escape"){e.preventDefault();e.stopPropagation();pusc(n);}}
g.onpointerdown=function(e){if(e.button||e.target===r.k||wsk)return;g.setPointerCapture(e.pointerId);n={x:e.clientX,y:e.clientY};};
g.onpointermove=function(e){if(!n)return;var x=e.clientX-n.x,y=e.clientY-n.y,s,d,w;
if(!n.c){if(Math.abs(x)+Math.abs(y)<7)return;NIES=1;n.c=D.body.appendChild(D.createElement("jk-cel"));addEventListener("keydown",esc,true);r.setAttribute("n","");}
s=n.s=e.clientY>innerHeight*.78?"dolny":e.clientX<innerWidth/2?"lewy":"prawy";d=s==="dolny";w=s===atr(p)?r.g:Math.min(d||um(p)==="dolny"?DOM[s]:roz(p),(d?innerHeight:innerWidth)*.45);
[p,r].forEach(function(q,i){q.style.setProperty("transform","translate("+x+"px,"+y+"px)");q.style.setProperty("z-index",60+i);});p.style.setProperty("opacity",".94");
var o={lewy:0,prawy:0,dolny:0};P.forEach(function(q,x){if(x!==p)o[str(x)]+=q.g;});
n.c.style.cssText="all:initial;position:fixed;z-index:55;box-sizing:border-box;pointer-events:none;border:2px solid var(--jk-akcent);background:color-mix(in srgb,var(--jk-akcent) 16%,transparent);"+(d?"left:"+o.lewy+"px;right:"+o.prawy+"px;bottom:"+o.dolny+"px;height:":"top:0;bottom:0;"+(s==="lewy"?"left:":"right:")+o[s]+"px;width:")+Math.round(w)+"px";};
g.onpointerup=function(){if(n)pusc(n,1);};g.onlostpointercapture=function(){if(n)pusc(n);};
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
function uklad(){
czeka=0;if(NIES)return;var b=D.body,pal=window.matchMedia&&matchMedia("(pointer:coarse)").matches;if(!b)return;
wsk=innerWidth<560&&innerHeight>innerWidth;PAS=pal?30:18;GL=pal?36:28;
var l=[].filter.call(D.querySelectorAll("[data-jk-panel]"),function(p){return !p.hidden&&(MIN[str(p)]||str(p)==="srodek");});
if(!l.length&&!byl)return;
l.forEach(function(p){if(!P.has(p))wpisz(p);});
P.forEach(function(r,p){if(l.indexOf(p)<0||str(p)==="srodek"){r.remove();P.delete(p);daj(p,{});}});
var m={lewy:0,prawy:0,dolny:0},kl=[innerWidth,innerHeight].concat(l.map(str)).join(),nowe=kl!==klucz,wroc=(nowe||l.some(function(p){return MIN[str(p)]&&!P.has(p);}))&&siatki(l);klucz=kl;
if(szer!==innerWidth){szer=innerWidth;ost=null;}
var pan=l.filter(function(p){return MIN[str(p)];}).sort(function(a,c){return (atr(a)!==um(a))-(atr(c)!==um(c));}),ile=function(f){return [innerWidth,innerHeight].map(function(x,i){return Math.round(x-(wsk?x*f:Math.min(200,x*(!i&&x<520?Math.max(f,.45):f))));});},wol=ile(.35),sam=ile(.55).map(function(x,i){return wol[i]-x;});
pan.forEach(function(p){var r=P.get(p);if(!r)P.set(p,r=rama(p));if(r.parentNode!==b)b.appendChild(r);wol[+(str(p)==="dolny")]-=PAS;if(nowe)r.w=0;if(str(p)!=="dolny"||um(p)==="dolny"||zw(p))return;
if(!r.w)daj(p,{position:"fixed",left:"0px",right:"0px",width:"auto",height:"1px",margin:"0",border:"0","box-sizing":"border-box",overflow:"hidden"});r.w=Math.max(r.w,p.scrollHeight+GL);});
pan.slice().sort(function(a,c){return (c===ost)-(a===ost);}).forEach(function(p){var r=P.get(p),s=str(p),i=+(s==="dolny"),x=wol[i]+PAS;if(p!==ost)x=Math.max(x-sam[i],nowe||r.z!==false?0:Math.min(r.g,x));
r.z=zw(p)||(x<MIN[s]||!wsk&&!i&&innerWidth<520)&&p!==ost;r.g=r.z?PAS:Math.max(MIN[s],Math.min(roz(p),x));wol[i]-=r.g-PAS;});
Object.keys(m).forEach(function(s){pan.forEach(function(p){if(str(p)!==s)return;
var r=P.get(p),bok=s!=="dolny",z=r.z,g=r.g,o=m[s],n=naz(p),sk=atr(p)==="prawy"?" (N)":atr(p)==="lewy"?" (T)":"";
r.x=Math.max(MIN[s],g+wol[+!bok]);m[s]+=g;
var w=bok?{top:"0px",bottom:"0px",width:g+"px",height:"auto"}:{left:m.lewy+"px",right:m.prawy+"px",height:g+"px",width:"auto"};w[s==="dolny"?"bottom":s==="lewy"?"left":"right"]=o+"px";
r.style.cssText="all:initial;display:block;position:fixed;pointer-events:none;z-index:51;"+Object.keys(w).map(function(k){return k+":"+w[k];}).join(";");
r.setAttribute("s",s);r.toggleAttribute("z",z);r.b.textContent=r.t.textContent=n;r.k.title="Zwiń"+sk;r.u.title=z?"Rozwiń: "+n+sk:"Ciągnij, żeby zmienić rozmiar. Dwuklik zwija.";
r.u.setAttribute("aria-label",n);r.u.setAttribute("aria-orientation",bok?"vertical":"horizontal");
if(bok)w.top=GL+"px";else w.height=g-GL+"px";
w.position="fixed";w.margin="0";w.overflow="auto";w["box-sizing"]="border-box";w["z-index"]="50";w["min-width"]=w["min-height"]="0";w["max-width"]=w["max-height"]="none";w.border=w["border-radius"]="0";w["box-shadow"]=w.transition=w.transform="none";w.opacity="1";w["pointer-events"]="auto";if(z)w.display="none";daj(p,w);
});});
l.forEach(function(p){if(str(p)==="srodek")daj(p,{position:"fixed",top:"0px",left:m.lewy+"px",width:"calc(100vw - "+(m.lewy+m.prawy)+"px)",height:"calc(100vh - "+m.dolny+"px)",margin:"0","box-sizing":"border-box"});});
var hs=H.style,bs=b.style;hs.paddingLeft=m.lewy?m.lewy+"px":"";hs.paddingRight=m.prawy?m.prawy+"px":"";
bs.paddingBottom=bs.boxSizing="";if(m.dolny){bs.paddingBottom="calc("+getComputedStyle(b).paddingBottom+" + "+m.dolny+"px)";bs.boxSizing="border-box";}
niskie(l,m.dolny);if(wroc)wroc();
[["lewo","lewy"],["prawo","prawy"],["dol","dolny"]].forEach(function(k){if(l.length)hs.setProperty("--jk-"+k[0],m[k[1]]+"px");else hs.removeProperty("--jk-"+k[0]);});
var t=l.length?[m.lewy,m.prawy,m.dolny].join():"";if(t!==byl){byl=t;dispatchEvent(new Event("resize"));}
}
addEventListener("keydown",function(e){
var s=KL[String(e.key).toLowerCase()],t=e.composedPath()[0]||{};
if(!s||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing)return;
if(t.isContentEditable||/^(TEXTAREA|SELECT)$/.test(t.tagName)||t.tagName==="INPUT"&&!/^(button|checkbox|radio|range|color|submit|reset|file|image)$/.test(t.type))return;
setTimeout(function(){if(!e.defaultPrevented)przelacz([].filter.call(D.querySelectorAll("[data-jk-panel]"),function(p){return atr(p)===s;}));},0);
});
addEventListener("resize",uklad);
new MutationObserver(function(){if(!czeka){czeka=1;requestAnimationFrame(uklad);}}).observe(D,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","data-jk-panel","data-jk-nazwa","data-jk-strona","data-jk-rozmiar","data-jk-wysokosc","data-jk-szerokosc","data-jk-zwiniety"]});
})();`.replace(/\n/g, '');

export const WSTAWKA_PANELI = `<style id="jaskinia-panele">${STYL}</style><script id="jaskinia-panele-skrypt">${SKRYPT}</script>`;

// Dom dokłada panele tylko do kodu, który w ogóle o nich mówi (atrybut w HTML albo dataset.jkPanel w skrypcie), więc
// narzędzie bez paneli dostaje bajt w bajt to, co dotąd.
export const maPanele = (html) => /data-jk-panel|jkPanel/.test(html);
