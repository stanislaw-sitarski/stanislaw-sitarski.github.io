import {startCourseSync} from './kurs-synchronizacja.mjs?v=1';
import {checkParagraphs} from './kurs-praktyka.mjs?v=1';

const courses=Object.freeze({
  html:{name:'HTML i CSS',blurb:'Od otwarcia pierwszego pliku HTML do czytelnej, dostępnej strony na telefon i komputer.',load:()=>import('./kurs-html.mjs?v=1'),links:[['Studio HTML','./studio/']]},
  cpp:{name:'C++',blurb:'Od pierwszego tekstu w konsoli do programów, które korzystają z funkcji, danych i testów.',load:()=>import('./kurs-cpp.mjs?v=1'),links:[['Studio C++','./studio/cpp.html']]},
  sql:{name:'Bazy i SQL',blurb:'Od pierwszej tabeli do pytań o dane, relacji i raportów na przykładowych bazach.',load:()=>import('./kurs-sql.mjs?v=1'),links:[['Database Studio · tryb ćwiczenia','./access.html?lesson=code']]},
  mixed:{name:'Technik programista',blurb:'Łącz stronę, kod i bazę na wspólnych danych. Ćwicz też sprawdzanie i opisywanie własnego projektu.',load:()=>import('./kurs-mixed.mjs?v=1'),links:[['Studio HTML','./studio/'],['Studio C++','./studio/cpp.html'],['Database Studio · tryb ćwiczenia','./access.html?lesson=code']]}
});
const $=id=>document.getElementById(id);
const storageKey='s8-nauka-pelne-kursy-v1';
const partial={};
const cache=new Map();
let readOnly=false,view=null,rendering=0,passed=false,courseSync;
let copyFallback=null,copyAttempt=0;
const validNumber=n=>Number.isInteger(n)&&n>=1&&n<=100;
function element(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function link(text,href,cls){
  const node=element('a',text,cls);
  node.href=href;
  return node;
}
function readProgress(){
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
    if(!saved||typeof saved!=='object'||Array.isArray(saved))return;
    for(const id of Object.keys(courses))delete partial[id];
    for(const id of Object.keys(courses)){
      const item=saved[id];
      if(!item||typeof item!=='object')continue;
      const out={done:Array.isArray(item.done)?Array.from(new Set(item.done.filter(validNumber))):[],last:validNumber(item.last)?item.last:null,drafts:{}};
      if(item.drafts&&typeof item.drafts==='object')for(const [n,value] of Object.entries(item.drafts)){
        if(/^([1-9][0-9]?|100)$/.test(n)&&typeof value==='string')out.drafts[n]=value.slice(0,8000);
      }
      partial[id]=out;
    }
  }catch{readOnly=true;}
}
// Refresh before writes so an older browser tab does not erase another lesson's work.
// If a write already failed, keep this tab's in-memory progress instead.
function refreshProgress(){
  if(!readOnly)readProgress();
}
function progress(id){
  return partial[id]??(partial[id]={done:[],drafts:{},last:null});
}
function save(){
  try{
    localStorage.setItem(storageKey,JSON.stringify(partial));
    readOnly=false;
  }catch{readOnly=true;}
}
function show(scene){
  for(const id of ['home','course','lesson'])$(id).hidden=id!==scene;
  $('loading').hidden=true;
}
function focusTop(id){
  window.scrollTo(0,0);
  $(id).focus({preventScroll:true});
}
function makeCards(){
  const cards=Object.entries(courses).map(([id,c])=>{
    const p=progress(id),item=element('article',undefined,'course-card');
    const heading=element('h2',c.name);
    const blurb=element('p',c.blurb,'muted');
    const sub=element('p',p.done.length?p.done.length+' / 100 ukończonych':'10 modułów · 100 lekcji','small');
    item.append(heading,blurb,sub,link('Zobacz kurs: '+c.name,'#'+id,'button primary'));
    return item;
  });
  $('courseCards').replaceChildren(...cards);
}
async function load(id){
  if(cache.has(id))return cache.get(id);
  const items=(await courses[id].load()).default;
  if(!Array.isArray(items)||items.length!==10||!items.every(unit=>typeof unit?.title==='string'&&unit.lessons?.length===10))throw Error('Invalid syllabus');
  cache.set(id,items);
  return items;
}
function renderCourse(id,items,{focus=true}={}){
  refreshProgress();
  const c=courses[id],p=progress(id);
  $('courseTitle').textContent=c.name;
  $('courseBlurb').textContent=c.blurb;
  $('courseProgress').value=p.done.length;
  $('courseCount').textContent=p.done.length+' / 100 ukończonych lekcji';
  const first=Array.from({length:100},(_,i)=>i+1).find(n=>!p.done.includes(n));
  const pending=p.last&&!p.done.includes(p.last)?p.last:first;
  const resume=$('courseResume');
  resume.href='#'+id+'/'+(pending??100);
  resume.textContent=pending===undefined?'Powtórz ostatnią lekcję →':pending===1&&!p.last?'Zacznij od podstaw →':'Otwórz lekcję '+pending+' →';
  const modules=$('modules');
  if(focus){
    modules.replaceChildren(...items.map((unit,u)=>{
      const section=element('details');
      section.open=Boolean(pending&&Math.floor((pending-1)/10)===u);
      const list=element('ol');
      unit.lessons.forEach((lesson,i)=>{
        const n=u*10+i+1,row=element('li'),a=link(undefined,'#'+id+'/'+n);
        a.append(element('span',String(n)),element('span',lesson.title));
        row.append(a);
        list.append(row);
      });
      section.append(element('summary'),list);
      return section;
    }));
  }
  // Update progress in place during sync, so open modules and keyboard focus survive.
  const done=new Set(p.done);
  items.forEach((unit,u)=>{
    const [summary,list]=modules.children[u].children;
    let count=0;
    unit.lessons.forEach((_,i)=>{
      const a=list.children[i].firstElementChild,badge=a.children[2];
      if(done.has(u*10+i+1)){
        count++;
        if(!badge)a.append(element('span','Ukończona','done'));
      }else if(badge)badge.remove();
    });
    summary.textContent=(u+1)+'. '+unit.title+' · '+count+'/10';
  });
  show('course');if(focus)focusTop('courseTitle');
}
function setNote(message){
  $('savedNote').textContent=message+(readOnly?' Zapis w przeglądarce jest niedostępny.':'');
}
function setOptional(box,label,value){
  $(box).open=false;
  $(label).textContent=value||'';
  $(box).hidden=!value;
}
function updateComplete(){
  if(!view)return;
  const done=progress(view.id).done.includes(view.n);
  $('complete').disabled=done||!passed||!$('selfCheck').checked;
  $('complete').textContent=done?'Lekcja ukończona':'Zakończ lekcję';
  $('lessonDone').hidden=!done;
}
function isParagraphPractice(){return view?.id==='html'&&view.n===1;}
function draftNote(){
  $('draftNote').textContent=readOnly?'Zapis w przeglądarce jest niedostępny. Skopiuj kod przed zamknięciem.':isParagraphPractice()?'Szkic zapisuje się tylko tutaj. W podglądzie pojawia się wyłącznie tekst z par <p> i </p>.':'Szkic zapisuje się tutaj. Kurs nie uruchamia ani nie ocenia Twojego kodu.';
}
function updateParagraphPreview(){
  const {blocks}=checkParagraphs($('draft').value);
  $('paragraphPreview').replaceChildren(...(blocks.filter(Boolean).length?blocks.filter(Boolean).map(line=>element('p',line)):[element('p','Tutaj pojawią się Twoje zdania.','muted')]));
}
function renderLesson(id,items,n){
  refreshProgress();
  const data=items[Math.floor((n-1)/10)].lessons[(n-1)%10],p=progress(id),c=courses[id];
  view={id,n,data};p.last=n;save();courseSync?.schedule();
  passed=false;
  $('lessonIndex').textContent='LEKCJA '+n+' Z 100';
  $('courseBack').href='#'+id;
  $('courseBack').textContent=c.name;
  $('lessonTitle').textContent=data.title;
  $('lessonUnit').textContent=items[Math.floor((n-1)/10)].title;
  $('theory').textContent=data.theory;
  const separator='\n\n-- Przykład\n',position=data.example.startsWith('-- Dane')?data.example.indexOf(separator):-1;
  $('fixtureBox').hidden=position<0;
  $('fixtureBox').open=false;
  $('fixture').textContent=position<0?'':data.example.slice(0,position);
  $('example').textContent=position<0?data.example:data.example.slice(position+separator.length);
  $('copyExample').textContent=position<0?'Kopiuj przykład':'Kopiuj przykład z danymi';
  $('copyStatus').textContent='';
  $('prompt').textContent=data.question;
  $('choices').replaceChildren(...data.choices.map((choice,i)=>{
    const label=element('label',undefined,'choice'),input=element('input');
    input.type='radio';input.name='answer';input.value=String(i);
    label.append(input,element('span',choice));
    return label;
  }));
  $('check').disabled=true;
  $('feedback').hidden=true;
  $('feedback').textContent='';
  const lab=isParagraphPractice();
  $('practice').textContent=lab?'Napisz dwa zdania o swoim pomyśle na stronę. Każde umieść w osobnym akapicie: między <p> a </p>. Naciśnij „Sprawdź kod”, a potem zmień drugie zdanie i porównaj podgląd.':data.practice;
  $('draft').value=p.drafts[n]??'';
  $('draftLabel').textContent=lab?'Twój kod HTML':'Twój szkic (opcjonalnie)';
  $('paragraphPractice').hidden=!lab;
  $('paragraphFeedback').hidden=true;
  $('paragraphFeedback').textContent='';
  if(lab)updateParagraphPreview();
  draftNote();
  $('draft').setAttribute('aria-describedby','draftNote');
  $('solution').textContent=data.solution;
  $('solutionBox').open=false;
  setOptional('hintBox','hint',data.hint);
  setOptional('challengeBox','challenge',data.challenge);
  $('practiceLinks').replaceChildren(...c.links.map(([label,href])=>link(label,href,'button quiet')));
  $('selfCheck').checked=p.done.includes(n);
  $('prev').href=n>1?'#'+id+'/'+(n-1):'#'+id;
  $('prev').textContent=n>1?'← Poprzednia':'← Plan kursu';
  $('next').href=n<100?'#'+id+'/'+(n+1):'#'+id;
  $('next').textContent=n<100?'Następna →':'Plan kursu →';
  setNote(p.done.includes(n)?'Ta lekcja jest już ukończona. Możesz do niej wrócić i poćwiczyć.':'Odpowiedz poprawnie na pytanie i sprawdź samodzielne zadanie.');
  updateComplete();
  show('lesson');focusTop('lessonTitle');
}
function clearCopyFallback(){
  if(!copyFallback)return;
  copyFallback.remove();
  copyFallback=null;
}
async function route(){
  clearCopyFallback();
  const ticket=++rendering;
  const match=location.hash.match(/^#([a-z]+)(?:\/([1-9][0-9]?|100))?$/);
  view=null;
  if(!match||!Object.hasOwn(courses,match[1])){
    refreshProgress();makeCards();show('home');
    if(location.hash!=='#main')focusTop('homeTitle');
    return;
  }
  const id=match[1];
  $('loading').hidden=false;
  $('loading').textContent='Wczytywanie kursu…';
  for(const scene of ['home','course','lesson'])$(scene).hidden=true;
  try{
    const items=await load(id);
    if(ticket!==rendering)return;
    if(match[2])renderLesson(id,items,Number(match[2]));else renderCourse(id,items);
  }catch{
    if(ticket!==rendering)return;
    makeCards();show('home');
    $('loading').textContent='Nie udało się teraz wczytać tej ścieżki. Spróbuj odświeżyć stronę.';
    $('loading').hidden=false;
  }
}
$('copyExample').addEventListener('click',async()=>{
  if(!view)return;
  const snapshot=view,startFocus=document.activeElement,ticket=++copyAttempt;
  const stillHere=()=>view===snapshot&&ticket===copyAttempt;
  try{
    await navigator.clipboard.writeText(snapshot.data.example);
    if(!stillHere())return;
    if(document.activeElement===copyFallback)$('copyExample').focus({preventScroll:true});
    clearCopyFallback();
    $('copyStatus').textContent='Przykład skopiowany.';
  }catch{
    if(!stillHere())return;
    const hint=$('copyStatus');
    hint.textContent='Schowek niedostępny. Zaznacz i skopiuj tekst z pola poniżej: Ctrl+C lub menu Kopiuj na telefonie.';
    if(!copyFallback){
      copyFallback=element('textarea');
      copyFallback.readOnly=true;
      copyFallback.rows=7;
      copyFallback.spellcheck=false;
      copyFallback.setAttribute('aria-describedby','copyStatus');
      hint.after(copyFallback);
    }
    const label=$('fixtureBox').hidden?'Przykład do skopiowania':'Przykład i dane testowe do skopiowania';
    copyFallback.setAttribute('aria-label',label);
    copyFallback.value=snapshot.data.example;
    if(document.activeElement===startFocus){
      copyFallback.focus({preventScroll:true});
      copyFallback.select();
    }
  }
});
$('choices').addEventListener('change',()=>{
  passed=false;
  $('check').disabled=false;
  $('feedback').hidden=true;
  $('feedback').textContent='';
  updateComplete();
});
$('quizForm').addEventListener('submit',e=>{
  e.preventDefault();
  const choice=$('choices').querySelector('input:checked');
  if(!view||!choice)return;
  passed=Number(choice.value)===view.data.correct;
  const out=$('feedback');
  out.classList.toggle('retry',!passed);
  out.textContent=passed?'Dobrze. '+view.data.feedback:'Jeszcze nie. Wróć do przykładu i spróbuj ponownie.';
  out.hidden=false;
  updateComplete();
});
$('selfCheck').addEventListener('change',updateComplete);
$('draft').addEventListener('input',()=>{
  if(!view)return;
  refreshProgress();
  const p=progress(view.id),value=$('draft').value.slice(0,8000);
  if(value)p.drafts[view.n]=value;else delete p.drafts[view.n];
  save();
  draftNote();
  if(isParagraphPractice()){
    updateParagraphPreview();
    $('paragraphFeedback').hidden=true;
  }
});
$('insertParagraph').addEventListener('click',()=>{
  if(!isParagraphPractice())return;
  const draft=$('draft'),at=draft.value.length,before=at&&!draft.value.endsWith('\n')?'\n':'';
  const snippet=before+'<p></p>';
  if(at+snippet.length>draft.maxLength)return;
  draft.setRangeText(snippet,at,at,'end');
  draft.focus();
  draft.setSelectionRange(at+before.length+3,at+before.length+3);
  draft.dispatchEvent(new Event('input',{bubbles:true}));
});
$('checkParagraphs').addEventListener('click',()=>{
  if(!isParagraphPractice())return;
  const {message,correct}=checkParagraphs($('draft').value);
  const out=$('paragraphFeedback');
  out.classList.toggle('retry',!correct);
  out.hidden=false;
  out.textContent=message;
});
$('complete').addEventListener('click',()=>{
  if(!view||!passed||!$('selfCheck').checked)return;
  refreshProgress();
  const p=progress(view.id);
  if(!p.done.includes(view.n))p.done.push(view.n);
  save();
  updateComplete();
  setNote(readOnly?'Lekcja ukończona w tej karcie.':'Lekcja ukończona. Postęp zapisany tutaj.');
  courseSync?.schedule();
  $('next').focus({preventScroll:true});
});
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();$('main').focus();});
window.addEventListener('hashchange',route);
readProgress();
courseSync=startCourseSync({read:()=>{refreshProgress();return partial;},merge(remote){
  refreshProgress();
  let changed=false;
  for(const id of Object.keys(courses)){
    const p=progress(id),r=remote[id];
    const additions=r.done.filter(n=>!p.done.includes(n));
    const last=Math.max(p.last??0,r.last??0)||null;
    if(additions.length||last!==p.last){
      p.done.push(...additions);p.last=last;changed=true;
    }
  }
  if(!changed)return;
  save();
  if(view){
    const done=progress(view.id).done.includes(view.n);
    if(done&&!$('selfCheck').checked)$('selfCheck').checked=true;
    updateComplete();
  }else if(!$('home').hidden)makeCards();
  else if(!$('course').hidden){
    const id=location.hash.slice(1);
    if(cache.has(id))renderCourse(id,cache.get(id),{focus:false});
  }
}});
route();
