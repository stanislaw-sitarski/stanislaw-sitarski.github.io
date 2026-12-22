const $ = id => document.getElementById(id);
const form = $('settings'), svg = $('drawing'), result = $('result');
const scale = $('scale'), fitScale = $('fit-scale'), orientation = $('orientation');
const download = $('download-outline'), downloadHint = $('download-hint');
let recommended = null, rotateTo = null, exportData = null;
const nf = new Intl.NumberFormat('pl-PL', {maximumFractionDigits: 2});
const n = v => nf.format(v);
const number = el => {
  const value = el.value.trim();
  return /^(?:\d+(?:[,.]\d+)?|[,.]\d+)$/.test(value) ? Number(value.replace(',', '.')) : NaN;
};
const good = v => Number.isFinite(v) && v >= 0.1 && v <= 1000;
const el = (name, attributes, children = []) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k,v] of Object.entries(attributes)) element.setAttribute(k, v);
  element.append(...children);
  return element;
};
function render(){
  const w = number($('w')), h = number($('h'));
  const scaleValue = /^(?:1\s*:\s*)?(\d+)$/.exec(scale.value.trim());
  const denominator = scaleValue ? Number(scaleValue[1]) : NaN;
  recommended = rotateTo = null;
  exportData = null;
  download.hidden = downloadHint.hidden = true;
  fitScale.hidden = true;
  const scaleOk = Number.isInteger(denominator) && denominator >= 1 && denominator <= 10000;
  scale.setAttribute('aria-invalid', String(!scaleOk));
  $('w').setAttribute('aria-invalid', String(!good(w)));
  $('h').setAttribute('aria-invalid', String(!good(h)));
  if (!good(w) || !good(h)) {
    result.textContent = 'Wpisz oba wymiary od 0,1 do 1000 m. Możesz użyć przecinka lub kropki.';
    result.classList.add('bad');
    svg.setAttribute('hidden','');
    return;
  }
  if (!scaleOk) {
    result.textContent = 'Wpisz mianownik skali od 1 do 10 000, np. 75 dla skali 1:75.';
    result.classList.add('bad');
    svg.setAttribute('hidden','');
    return;
  }
  svg.removeAttribute('hidden');
  const format = $('size').value;
  const [short,long] = format === 'A3' ? [297,420] : [210,297];
  const portrait = orientation.value === 'portrait';
  const [pw,ph] = portrait ? [short,long] : [long,short];
  const margin = 10, aw = pw - 2*margin, ah = ph - 2*margin;
  const rw = w * 1000 / denominator, rh = h * 1000 / denominator;
  const fw = Math.min(rw, aw), fh = Math.min(rh, ah);
  const x = (pw - rw)/2, y = (ph - rh)/2;
  const fitsInside = (width, height) => rw <= width + 1e-8 && rh <= height + 1e-8;
  const fits = fitsInside(aw, ah);
  const turned = portrait ? 'landscape' : 'portrait';
  const turnedLabel = portrait ? 'poziomo' : 'pionowo';
  const fittingDenominator = (width, height) => {
    const minimum = Math.max(w * 1000 / width, h * 1000 / height);
    const step = minimum <= 25 ? 5 : minimum <= 100 ? 10 : minimum <= 250 ? 25 : minimum <= 1000 ? 50 : 100;
    return Math.ceil(minimum / step) * step;
  };
  // Prefer changing paper orientation over reducing the requested scale.
  if (!fits && fitsInside(ah, aw)) {
    rotateTo = turned;
    fitScale.textContent = portrait ? 'Zmień arkusz na poziomy' : 'Zmień arkusz na pionowy';
    fitScale.hidden = false;
  } else if (!fits) {
    // If both orientations need rescaling, suggest the larger drawing.
    recommended = fittingDenominator(aw, ah);
    const turnedScale = fittingDenominator(ah, aw);
    if (turnedScale < recommended) {
      rotateTo = turned;
      recommended = turnedScale;
    }
    fitScale.textContent = rotateTo
      ? `Ustaw arkusz ${turnedLabel} i skalę 1:${recommended}`
      : `Ustaw skalę 1:${recommended}`;
    fitScale.hidden = false;
  }
  const footprint = `${n(rw)} × ${n(rh)} mm`;
  if (fits) {
    exportData = {format, pw, ph, rw, rh, x, y, denominator, footprint};
    download.hidden = downloadHint.hidden = false;
  }
  result.textContent = fits
    ? `${footprint}. Mieści się na ${format} (pole ${aw} × ${ah} mm).`
    : `${footprint}. Nie mieści się na ${format} (pole ${aw} × ${ah} mm). ${rotateTo ? (recommended === null ? `Zmieści się ${turnedLabel} bez zmiany skali.` : `Po obróceniu arkusza ${turnedLabel} zmieści się mniej pomniejszony: 1:${recommended}.`) : 'Zmień skalę lub arkusz.'}`;
  result.classList.toggle('bad', !fits);
  svg.setAttribute('viewBox', `-1 -1 ${pw+2} ${ph+2}`);
  const color = fits ? '#78e1dd' : '#ffc782';
  const page = el('rect',{x:0,y:0,width:pw,height:ph,rx:2,fill:'#091b32',stroke:'#9bcced','stroke-width':0.9});
  const grid = el('pattern',{id:'sheetGrid',width:10,height:10,patternUnits:'userSpaceOnUse'},[
    el('path',{d:'M10 0H0V10',fill:'none',stroke:'#254764','stroke-width':0.55})
  ]);
  const clip = el('clipPath',{id:'sheetClip'},[el('rect',{x:margin,y:margin,width:aw,height:ah})]);
  const paper = el('rect',{x:1,y:1,width:pw-2,height:ph-2,fill:'url(#sheetGrid)'});
  const limit = el('rect',{x:margin,y:margin,width:aw,height:ah,fill:'none',stroke:'#90b2d2','stroke-width':0.8,'stroke-dasharray':'3 2'});
  const drawing = el('g',{'clip-path':'url(#sheetClip)'},[
    el('rect',{id:'outline',x,y,width:rw,height:rh,fill:color,'fill-opacity':0.22,stroke:color,'stroke-width':1.4})
  ]);
  const dimText = el('text',{x:pw/2,y:ph/2,'text-anchor':'middle','dominant-baseline':'central','font-size':Math.max(4,Math.min(11,fw/8,fh/4)),fill:'#edf7ff'});
  dimText.textContent = footprint;
  const title = el('title',{id:'drawing-title'});
  title.textContent = `${format}, skala 1:${denominator}. Obrys ${footprint}${fits ? '' : ', ucięty przy marginesach'}.`;
  svg.replaceChildren(title,el('defs',{},[grid,clip]),page,paper,drawing,limit,...(fw >= 32 && fh >= 13 ? [dimText] : []));
}
download.addEventListener('click',()=>{
  if (!exportData) return;
  const {format, pw, ph, rw, rh, x, y, denominator, footprint} = exportData;
  const rulerY = ph - 5;
  const sheet = el('svg',{xmlns:'http://www.w3.org/2000/svg',width:`${pw}mm`,height:`${ph}mm`,viewBox:`0 0 ${pw} ${ph}`});
  const label = (text,x,y) => {
    const node=el('text',{x,y,fill:'#000','font-family':'sans-serif','font-size':3});
    node.textContent=text;
    return node;
  };
  sheet.append(
    el('rect',{x:0,y:0,width:pw,height:ph,fill:'#fff'}),
    label(`${format} · 1:${denominator} · ${footprint}`,10,6),
    el('rect',{x,y,width:rw,height:rh,fill:'none',stroke:'#000','stroke-width':0.35}),
    el('path',{d:`M10 ${rulerY}h50m-50 -1.5v3m50 -3v3`,fill:'none',stroke:'#000','stroke-width':0.25}),
    label('50 mm',64,rulerY + 1)
  );
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sheet)],{type:'image/svg+xml;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=`obrys-${format.toLowerCase()}-1-${denominator}.svg`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30_000);
});
fitScale.addEventListener('click',()=>{
  if (fitScale.hidden) return;
  if (!rotateTo && recommended === null) return;
  const changedOrientation = rotateTo !== null;
  if (changedOrientation) orientation.value = rotateTo;
  if (recommended !== null) scale.value = String(recommended);
  render();
  (changedOrientation ? orientation : scale).focus();
});
form.addEventListener('input',render);
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('reset',()=>requestAnimationFrame(render));
render();
