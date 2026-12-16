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
// Stan żyje w atrybutach samego panelu (data-jk-rozmiar, data-jk-zwiniety): narzędzie czyta je i wpisuje, kiedy chce, także
// później, gdy gospodarz odda mu zapisany stan. Po geście człowieka na panelu idzie CustomEvent „jk:panel” (bąbelkuje).
// Pasek i uchwyt są osobnym elementem <jk-rama> z własnym cieniem: style narzędzia ich nie psują, a przerysowanie wnętrza
// panelu (innerHTML) ich nie kasuje. Bez oznaczonych elementów skrypt nie dodaje nic i nie rusza żadnego stylu.

export const STYL_PANELI = ':where([data-jk-panel=lewy],[data-jk-panel=prawy],[data-jk-panel=dolny])'
  + '{background:var(--jk-plyta);color:var(--jk-tekst);padding:10px 12px}';

const CIEN = '<style>'
  + '.g{position:absolute;inset:0 0 auto;height:28px;box-sizing:border-box;display:flex;align-items:center;padding:0 3px 0 12px;'
  + 'background:var(--jk-plyta);color:var(--jk-ciche);border-bottom:1px solid var(--jk-linia);font:600 12px/1 var(--jk-kroj);pointer-events:auto;user-select:none}'
  + 'b{flex:1;font:inherit;line-height:1.6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  + 'button{all:unset;cursor:pointer;width:24px;height:22px;line-height:22px;text-align:center;border-radius:4px}'
  + 'button:hover,button:focus-visible{color:var(--jk-tekst);background:var(--jk-linia)}'
  + '.u{position:absolute;pointer-events:auto;touch-action:none;user-select:none;outline:0;box-sizing:border-box;inset:0 -5px 0 auto;width:11px;cursor:ew-resize}'
  + '.u:before{content:"";position:absolute;inset:0 5px;background:var(--jk-linia)}'
  + '.u:hover:before,.u:focus-visible:before,.u.c:before{background:var(--jk-akcent);inset:0 4px}'
  + '.u span{display:none}'
  + ':host([s=prawy]) .u{inset:0 auto 0 -5px}'
  + ':host([s=dolny]) .u{inset:-5px 0 auto;width:auto;height:11px;cursor:ns-resize}'
  + ':host([s=dolny]) .u:before{inset:5px 0}'
  + ':host([z]) .g,:host([z]) .u:before{display:none}'
  + ':host([z]) .u{inset:0;width:auto;height:auto;cursor:pointer;display:flex;align-items:center;justify-content:center;overflow:hidden;'
  + 'background:var(--jk-plyta);border:1px solid var(--jk-linia);color:var(--jk-ciche);font:600 11px/1 var(--jk-kroj);letter-spacing:.04em}'
  + ':host([z]) .u:hover,:host([z]) .u:focus-visible{color:var(--jk-tekst);border-color:var(--jk-akcent)}'
  + ':host([z]) .u span{display:block;white-space:nowrap;writing-mode:vertical-rl}'
  + ':host([z][s=dolny]) .u span{writing-mode:horizontal-tb}'
  + '</style><div class=g><b></b><button>–</button></div><div class=u tabindex=0 role=separator><span></span></div>';

// Wiersze są dla czytającego: przy wczytaniu modułu sklejają się w jeden (każdy kończy się znakiem, po którym wolno skleić).
export const SKRYPT_PANELI = `
(function(){
if(window.__jkPanele)return;window.__jkPanele=1;
var D=document,H=D.documentElement,P=new Map(),byl="",czeka=0,PAS=18,GL=28;
var MIN={lewy:120,prawy:120,dolny:80},DOM={lewy:260,prawy:260,dolny:200},KL={n:"prawy",t:"lewy"};
var WL=["position","top","right","bottom","left","width","height","margin","box-sizing","overflow","z-index","min-width","max-width","min-height","max-height","display"];
function str(p){return p.getAttribute("data-jk-panel");}
function zw(p){var v=p.getAttribute("data-jk-zwiniety");return v!==null&&!/^(0|false|nie)$/.test(v);}
function roz(p){return parseFloat(p.getAttribute("data-jk-rozmiar"))||DOM[str(p)];}
function naz(p){return p.getAttribute("data-jk-nazwa")||p.getAttribute("aria-label")||"Panel";}
function daj(p,o){WL.forEach(function(k){if(k in o)p.style.setProperty(k,o[k]);else p.style.removeProperty(k);});}
function stan(p,z,g){if(z)p.setAttribute("data-jk-zwiniety","");else p.removeAttribute("data-jk-zwiniety");if(g)p.setAttribute("data-jk-rozmiar",g);uklad();}
function powiedz(p){p.dispatchEvent(new CustomEvent("jk:panel",{bubbles:true,detail:{strona:str(p),nazwa:naz(p),rozmiar:roz(p),zwiniety:zw(p)}}));}
function przelacz(l){var z=l.some(function(p){return !zw(p);});l.forEach(function(p){if(zw(p)!==z){stan(p,z);powiedz(p);}});}
function rama(p){
var r=D.createElement("jk-rama"),c=r.attachShadow({mode:"open"}),d=null;c.innerHTML=${JSON.stringify(CIEN)};
var u=c.querySelector(".u");r.b=c.querySelector("b");r.k=c.querySelector("button");r.u=u;r.t=u.firstChild;
r.k.onclick=function(){przelacz([p]);};
u.onpointerdown=function(e){if(e.button)return;e.preventDefault();u.setPointerCapture(e.pointerId);u.className="u c";d={x:e.clientX,y:e.clientY,g:r.g,r:roz(p),z:zw(p)};};
u.onpointermove=function(e){if(!d)return;var s=str(p),q=s==="lewy"?e.clientX-d.x:s==="prawy"?d.x-e.clientX:d.y-e.clientY;
if(!d.m&&Math.abs(q)<4)return;d.m=1;var g=Math.round(Math.min(d.g+q,r.x));if(g<MIN[s])stan(p,1,d.r);else stan(p,0,g);};
u.onpointerup=u.onpointercancel=function(e){var t=d;d=null;u.className="u";if(!t)return;if(t.m)powiedz(p);else if(t.z&&e.type==="pointerup")przelacz([p]);};
u.ondblclick=function(){if(!zw(p))przelacz([p]);};
u.onkeydown=function(e){var s=str(p),q={ArrowLeft:s==="prawy"?1:-1,ArrowRight:s==="prawy"?-1:1,ArrowUp:1,ArrowDown:-1}[e.key];
if(e.key==="Enter")przelacz([p]);else if(q&&/Up|Down/.test(e.key)===(s==="dolny")&&!zw(p)){stan(p,0,Math.max(MIN[s],Math.min(r.g+q*16,r.x)));powiedz(p);}else return;e.preventDefault();};
return r;}
function uklad(){
czeka=0;var b=D.body;if(!b)return;
var l=[].filter.call(D.querySelectorAll("[data-jk-panel]"),function(p){return MIN[str(p)]||str(p)==="srodek";});
if(!l.length&&!byl)return;
P.forEach(function(r,p){if(l.indexOf(p)<0||str(p)==="srodek"){r.remove();P.delete(p);daj(p,{});}});
var m={lewy:0,prawy:0,dolny:0};
Object.keys(m).forEach(function(s){l.forEach(function(p){if(str(p)!==s)return;
var r=P.get(p),bok=s!=="dolny",z=zw(p),o=m[s],n=naz(p),sk=s==="prawy"?" (N)":s==="lewy"?" (T)":"";if(!r)P.set(p,r=rama(p));if(r.parentNode!==b)b.appendChild(r);
r.x=Math.max(MIN[s],(bok?innerWidth-m.lewy-m.prawy:innerHeight-m.dolny)-80);
var g=r.g=z?PAS:Math.max(MIN[s],Math.min(roz(p),r.x));m[s]+=g;
var w=bok?{top:"0px",bottom:"0px",width:g+"px"}:{left:m.lewy+"px",right:m.prawy+"px",height:g+"px"};w[s==="dolny"?"bottom":s==="lewy"?"left":"right"]=o+"px";
r.style.cssText="all:initial;display:block;position:fixed;pointer-events:none;z-index:51;"+Object.keys(w).map(function(k){return k+":"+w[k];}).join(";");
r.setAttribute("s",s);r.toggleAttribute("z",z);r.b.textContent=r.t.textContent=n;r.k.title="Zwiń"+sk;r.u.title=z?"Rozwiń: "+n+sk:"Ciągnij, żeby zmienić rozmiar. Dwuklik zwija.";
r.u.setAttribute("aria-label",n);r.u.setAttribute("aria-orientation",bok?"vertical":"horizontal");
if(bok)w.top=GL+"px";else w.height=g-GL+"px";
w.position="fixed";w.margin="0";w.overflow="auto";w["box-sizing"]="border-box";w["z-index"]="50";w["min-width"]=w["min-height"]="0";w["max-width"]=w["max-height"]="none";if(z)w.display="none";daj(p,w);
});});
l.forEach(function(p){if(str(p)==="srodek")daj(p,{position:"fixed",top:"0px",left:m.lewy+"px",width:"calc(100vw - "+(m.lewy+m.prawy)+"px)",height:"calc(100vh - "+m.dolny+"px)",margin:"0","box-sizing":"border-box"});});
var hs=H.style,bs=b.style;hs.paddingLeft=m.lewy?m.lewy+"px":"";hs.paddingRight=m.prawy?m.prawy+"px":"";
bs.paddingBottom=bs.boxSizing="";if(m.dolny){bs.paddingBottom="calc("+getComputedStyle(b).paddingBottom+" + "+m.dolny+"px)";bs.boxSizing="border-box";}
[["lewo","lewy"],["prawo","prawy"],["dol","dolny"]].forEach(function(k){if(l.length)hs.setProperty("--jk-"+k[0],m[k[1]]+"px");else hs.removeProperty("--jk-"+k[0]);});
var t=l.length?[m.lewy,m.prawy,m.dolny].join():"";if(t!==byl){byl=t;dispatchEvent(new Event("resize"));}
}
addEventListener("keydown",function(e){
var s=KL[String(e.key).toLowerCase()],t=e.composedPath()[0]||{};
if(!s||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.repeat||e.isComposing)return;
if(t.isContentEditable||/^(TEXTAREA|SELECT)$/.test(t.tagName)||t.tagName==="INPUT"&&!/^(button|checkbox|radio|range|color|submit|reset|file|image)$/.test(t.type))return;
setTimeout(function(){if(!e.defaultPrevented)przelacz([].slice.call(D.querySelectorAll("[data-jk-panel="+s+"]")));},0);
});
addEventListener("resize",uklad);
new MutationObserver(function(){if(!czeka){czeka=1;requestAnimationFrame(uklad);}}).observe(D,{childList:true,subtree:true,attributes:true,attributeFilter:["data-jk-panel","data-jk-nazwa","data-jk-rozmiar","data-jk-zwiniety"]});
})();`.replace(/\n/g, '');
