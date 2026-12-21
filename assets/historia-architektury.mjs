import {levels} from './historia-architektury-dane.mjs';
const $=id=>document.getElementById(id);
const slot=$('lesson'), list=$('levels'), storage='s8-history-architecture:v1';
const records={}, sessionScores={}, badges=new Map(); let state;
const node=(tag,text,klass)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(klass)a.className=klass;return a;};
const btn=(text,fn,klass)=>{const a=node('button',text,klass);a.type='button';a.addEventListener('click',fn);return a;};
const link=(text,href)=>{const a=node('a',text);a.href=href;return a;};
// Keep a separate key for each level so open tabs cannot replace other levels.
const scoreKey=id=>storage+':level:'+id;
const validScore=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;
const knownScoreKeys=new Set(levels.map(([id])=>scoreKey(id)));
function readRecords() {
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(storage)||'{}')||{};}catch{}
 for(const [id,,,,,,questions] of levels){
  const max=questions.length;
  let best=validScore(saved[id],max)?saved[id]:undefined;
  try {
   const value=localStorage.getItem(scoreKey(id));
   if(value!==null&&/^\d+$/.test(value)&&validScore(Number(value),max))
    best=Math.max(best??0,Number(value));
  }catch{}
  if(sessionScores[id]!==undefined)best=Math.max(best??0,sessionScores[id]);
  if(best===undefined)delete records[id];else records[id]=best;
 }
}
readRecords();
const shapes={
 grecja:['M25 42 100 8l75 34zM35 42h130M42 43v58m24-58v58m22-58v58m24-58v58m22-58v58m24-58v58M25 103h150','Trójkątny fronton nad rzędem kolonad. Schemat formy, nie wierna elewacja.'],
 roman:['M42 100V58a28 28 0 0 1 56 0v42m0 0V58a28 28 0 0 1 56 0v42M31 100h135','Dwa otwory o półkolistych łukach.'],
 gotyk:['M44 103V65Q44 38 100 10q56 28 56 55v38m-89 0V67q0-16 33-37 33 21 33 37v36','Przykład ostrołuku: dwa krzywe boki spotykają się u góry.'],
 barok:['M20 105h160M32 105V56h33V36h70v20h33v49M61 36Q82 12 100 22Q118 12 139 36M80 105V82q20-22 40 0v23M44 72h11v18H44zM145 72h11v18h-11z','Schemat elewacji: zaakcentowany środek, symetria, dekoracyjne zwieńczenie.'],
 modern:['M16 103V38h105v65zM121 64h63v39h-63zM16 57h105m-105 22h105M38 38v65m20-65v65m20-65v65m20-65v65','Uproszczone zestawienie brył z dużą przeszkloną płaszczyzną.']
};
function sketch(type){
 const info=shapes[type];if(!info)return null;
 const fig=node('figure'), svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 200 116',width:200,height:116,class:'scheme','aria-hidden':'true'}))svg.setAttribute(k,v);
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',info[0]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width',3);path.setAttribute('stroke-linejoin','round');svg.append(path);
 fig.append(svg,node('figcaption',info[1],'caption'));return fig;
}
function drawMap(){
 list.replaceChildren();badges.clear();
 for(const [i,[id,title,period]] of levels.entries()){
  const li=node('li'), card=btn('',()=>open(i),'level');card.id='level-'+id;
  const badge=node('span','','state');badges.set(id,badge);
  card.append(node('span',String(i+1).padStart(2,'0')+' / '+period,'num'),node('strong',title),badge);
  li.append(card);list.append(li);
 }
 updateMapScores();
}
function updateMapScores(){
 let completed=0, xp=0;
 for(const [id,,,,,,questions] of levels){
  const score=records[id];if(score>=2)completed++;xp+=(score||0)*10;
  badges.get(id).textContent=score===undefined?'Rozpocznij':score>=2?'Zaliczone · '+score+'/'+questions.length:'Do powtórki · '+score+'/'+questions.length;
 }
 $('xp').textContent=xp+' XP';$('progress').max=levels.length;$('progress').value=completed;
 $('progress-label').textContent='Postęp: '+completed+' z '+levels.length;
}
function open(i){
 state={i,pos:0,correct:0};render('intro');
}
function back(){
 const id=levels[state.i][0];
 slot.hidden=true; slot.replaceChildren();list.hidden=false;$('map-title').parentElement.parentElement.hidden=false;
 $('level-'+id).focus();
}
function render(mode){
 const [id,title,period,note,art,source,questions]=levels[state.i];
 list.hidden=true;$('map-title').parentElement.parentElement.hidden=true;slot.hidden=false;slot.className='lesson-panel';slot.replaceChildren();
 const heading=node('h2',title);heading.id='lesson-title';heading.tabIndex=-1;
 slot.append(heading);
 const actions=node('div','', 'actions');
 if(mode==='intro'){
  slot.append(node('p',period,'eyebrow'),node('p',note));
  const figure=sketch(art);if(figure)slot.append(figure);
  if(source)slot.append(link(...source));
  actions.append(btn('Zacznij ćwiczenie',()=>render('question'),'primary'),btn('Wróć do mapy',back));
 }else if(mode==='question'){
  const [question,answers,winner,feedback]=questions[state.pos];
  const prompt=node('h3',question);prompt.tabIndex=-1;
  slot.append(node('p','Pytanie '+(state.pos+1)+' z '+questions.length,'eyebrow'),prompt);
  const items=node('div','','answers');
  const message=node('p','','feedback');message.setAttribute('role','status');
  const next=btn(state.pos+1===questions.length?'Pokaż wynik':'Następne pytanie',()=>{
   if(++state.pos===questions.length){save(id,state.correct);render('result');}else render('question');
  },'primary');next.hidden=true;
  const offset=(state.i+state.pos)%answers.length;
  for(let k=0;k<answers.length;k++){
   const j=(k+offset)%answers.length;
   items.append(btn(answers[j],()=>{
    if(!next.hidden)return;
    const good=j===winner;if(good)state.correct++;
    [...items.children].forEach((a,i)=>{a.disabled=true;if((i+offset)%answers.length===winner)a.classList.add('correct');else if(i===k)a.classList.add('wrong');});
    message.dataset.state=good?'ok':'wrong';message.textContent=(good?'Dobrze! ':'Nie tym razem. Poprawna odpowiedź: '+answers[winner]+'. ')+feedback;
    next.hidden=false;next.focus();
   }));
  }
  slot.append(items,message);actions.append(next,btn('Wróć do mapy',back));
 }else{
  slot.append(node('p',(state.correct>=2?'Poziom zaliczony. ':'Warto powtórzyć. ')+'Wynik: '+state.correct+' z '+questions.length+'. Najlepszy wynik: '+records[id]+' z '+questions.length+'.', 'feedback'));
  if(state.i+1<levels.length)actions.append(btn('Następny poziom',()=>open(state.i+1),'primary'));
  actions.append(btn('Powtórz poziom',()=>open(state.i)),btn('Wróć do mapy',back));
 }
 slot.append(actions);heading.focus();
}
function save(id,score){
 records[id]=Math.max(records[id]||0,score);
 try {
  const max=levels[state.i][6].length;
  const previous=localStorage.getItem(scoreKey(id));
  if(previous!==null&&/^\d+$/.test(previous)&&validScore(Number(previous),max))
   records[id]=Math.max(records[id],Number(previous));
  localStorage.setItem(scoreKey(id),String(records[id]));
  delete sessionScores[id];
 }
 catch {sessionScores[id]=records[id];$('storage-status').textContent='Nie można zapisać postępu w tej przeglądarce. Będzie widoczny do zamknięcia strony.';}
 updateMapScores();
}
for(const [,,,,,source] of levels)if(source){const li=node('li');li.append(link(...source));$('source-list').append(li);}
drawMap();
window.addEventListener('storage',event=>{
 try{if(event.storageArea!==localStorage)return;}catch{return;}
 if(event.key!==null&&event.key!==storage&&!knownScoreKeys.has(event.key))return;
 readRecords();updateMapScores();
});
