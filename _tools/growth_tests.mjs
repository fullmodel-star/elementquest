// Run with node _tools/growth_tests.mjs. Fake the local calendar, not the review rules.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
let day=1,saves=0;
class Clock extends Date { constructor(){super(2026,11,day,12);} }
const state={crafted:{},adventure:{repaired:true},known:{},inventory:{},mastery:{},crystals:0};
const root={style:{setProperty(){}},addEventListener(_,fn){this.click=fn},querySelector(){}};
const context={RECIPES:[],Date:Clock,document:{getElementById:()=>root},state,
  isPlainObject:x=>!!x&&typeof x==='object',saveState(){saves++},updateHeaderStats(){},
  switchTab(){},bumpErrorType(){},MASTERY_MAX:5,TRIPLE_MASTERY:2,
  categoryAlsoFits:(a,b)=>a===b,makeCategoryQuestion:()=>({answer:'metal',opts:['metal','other'],explain:'metal'})};
const source=read('adventure-data.js')+`
const ELEMENTS=Object.keys(ADVENTURE_CONTENT.applications).map(sym=>({sym,zh:'name'+sym}));
const ZONES=ADVENTURE_CONTENT.chapters.map(c=>({key:c.zone}));\n`+
  read('adventure.js').replace('const previousSwitch=', 'globalThis.inspect=()=>({run,lesson,rank,reviewList,trial,drill,today});const previousSwitch=');
function boot(){runInNewContext(source,{...context,globalThis:context});}
const click=adv=>root.click({target:{closest:()=>({dataset:{adv}})}});
function answer(ok=true){
  const {lesson,run}=context.inspect(),q=(lesson||run).q;
  click('answer:'+q.opts.findIndex(o=>(o===q.answer)===ok));
}
boot();
// 只打開夥伴介紹＝相遇，不算收服；答對才同時記收服與庫存。
click('learn:0');click('map');
assert.equal(state.known.Fe,undefined);assert.equal(context.inspect().rank('Fe'),1);
click('learn:0');click('lesson-start');answer(false);click('map');
assert.match(root.innerHTML,/今日待解 1/);
for(const d of [1,2,4,8]){
  day=d;boot();assert.match(root.innerHTML,/挑戰知識魔物/);
  click('review');answer();answer();click('map');
  assert.doesNotMatch(root.innerHTML,/挑戰知識魔物/);
}
assert.equal(state.crystals,2);
for(let i=0;i<2;i++){click('learn:0');click('lesson-start');answer();click('map');}
assert.equal(context.inspect().rank('Fe'),4);
click('learn:0');assert.doesNotMatch(root.innerHTML,/挑戰傳說/);
day++;boot();click('learn:0');click('legend');
answer();click('legend-next');answer();click('legend-next');answer();
assert.equal(context.inspect().rank('Fe'),5);
click('map');click('boss');
const run=context.inspect().run;
click('action:observe');answer();assert.equal(run.proof[0],false);click('continue');
for(let i=0;i<5;i++){click('action:guard');answer();click('continue');}
assert.ok(run.proof[0]&&run.ultimate);
assert.match(root.innerHTML,/action:ultimate/);
click('action:ultimate');answer();
assert.equal(run.ultimate,false);
assert.equal(run.enemy,40);
assert.equal(run.hp,100);
click('retreat');click('boss');click('action:attack');answer(false);click('retreat');
for(const d of [10,11,13,17]){day=d;boot();click('review');answer();click('map');}
assert.equal(state.crystals,2);
console.log('PASS spaced reviews, reward deduplication, legend, shield, combo and ultimate');
// Drive the real chapter selection and battle handlers for all nine chapters.
for(let i=0;i<9;i++){
  click('chapter:'+i);
  const campaign=state.adventure;
  const p=i===0?campaign:Object.values(campaign.chapters)[i-1];
  p.repaired=true;
  click('boss');
  const battle=context.inspect().run;
  for(let turn=1;turn<=20;turn++){
    const guard=root.innerHTML.includes('蓄力重擊')||(i===2&&turn%3===1);
    click('member:'+(guard?0:1));
    click('action:'+(guard?'guard':'attack'));
    answer();
    const ended=battle.feedback.ended;
    click('continue');
    if(ended)break;
  }
  assert.ok(battle.proof.every(Boolean)&&p.boss,'chapter '+(i+1));
  click('map');click('expedition');
  for(let j=0;j<5;j++){click('action:attack');answer();click('continue');}
  assert.ok(p.expedition);
  click('map');
}
assert.equal(state.crystals,2+9*7);
console.log('PASS nine boss fights, 27 proof gates, nine expeditions, first-clear crystals');

// Field teams are independent of chapter curriculum and stored separately per chapter.
const a=state.adventure;
for(const cert of Object.values(a.certificates))Object.assign(cert,{symbol:true,category:true});
context.RECIPES.push({product:'H₂O',r:['H','O'],type:'reaction'});
click('chapter:0');click('edit-team');
click('pick:Fe');click('pick:Nd');click('pick:H');click('pick:O');click('save-team');
assert.deepEqual([...a.formation],['B','H','O']);
boot();click('boss');
assert.equal(context.inspect().run.links.length,0);
click('retreat');state.crafted['H₂O']=true;
click('boss');click('member:1');click('action:link0');
assert.equal(context.inspect().run.q,null);
click('action:attack');assert.equal(context.inspect().run.q.sym,'Nd');
answer();click('continue');click('action:link0');
const fight=context.inspect().run;
assert.equal(fight.q.type,'link');assert.equal(fight.energy,0);
answer();assert.equal(fight.hp,100);assert.equal(fight.proof[1],false);
click('continue');click('action:link0');assert.equal(fight.q,null);
click('retreat');click('boss');click('action:attack');answer();click('continue');
const reviews=JSON.stringify(a.reviews);
click('action:link0');answer(false);
assert.equal(JSON.stringify(a.reviews),reviews);assert.equal(context.inspect().run.pending.length,0);
click('retreat');click('expedition');assert.equal(context.inspect().run.team[0].sym,'Fe');
click('action:unique');assert.equal(context.inspect().run.q,null);click('retreat');
click('chapter:1');click('boss');assert.equal(context.inspect().run.team[0].sym,'Na');click('retreat');
click('chapter:0');click('edit-team');click('default-team');click('save-team');
const seen=new Set();
for(let i=0;i<9;i++){
  click('chapter:'+i);
  for(let j=0;j<3;j++){
    click('boss');click('member:'+j);click('action:unique');answer();
    const r=context.inspect().run;
    assert.ok(r.enemy<120&&Number.isFinite(r.hp)&&Number.isFinite(r.energy));
    assert.equal(r.used[0],r.team[j].sym);seen.add(r.used[0]);
    click('continue');click('action:unique');assert.equal(r.q,null);
    click('retreat');
  }
}
assert.equal(seen.size,25);
a.formation=['Fe','Fe','unknown'];click('chapter:0');click('boss');
assert.equal(context.inspect().run.team[1].sym,'Nd');
console.log('PASS 25 signature skills, formations, chapter questions, combo cost and failed combo isolation');

// Optional systems have their own reward ledger. Exercise every floor and blessing.
click('retreat');
context.BALANCE_PUZZLES=[{lhs:['H₂','O₂'],rhs:['H₂O'],ans:[2,1,2]}];
day=18;boot();
function solve(ok=true){
  const q=context.inspect().trial.q;
  assert.equal(q.opts.filter(x=>x===q.answer).length,1);
  click('answer:'+q.opts.findIndex(x=>(x===q.answer)===ok));
}
click('hub:daily');click('chest');
assert.equal(a.journal.daily.paid,false);
click('explore');solve();click('advance');click('map');
click('boss');click('action:observe');answer();click('continue');
assert.equal(a.journal.daily.hits,1);
for(const i of [0,1]){click('member:'+i);click('action:attack');answer();click('continue');}
click('retreat');click('hub:daily');
const cash=state.crystals;
click('chest');click('chest');boot();click('hub:daily');click('chest');
assert.equal(state.crystals,cash+3);assert.equal(a.journal.chests,1);
// A new day's task appears on screen without writing the save (an unreadable save must survive until the player acts).
day++;saves=0;boot();assert.equal(a.journal.daily.hits,0);assert.equal(a.journal.daily.day,context.inspect().today());assert.equal(saves,0);
const sameDay=JSON.stringify(a.journal.daily);delete a.journal.daily;boot();assert.equal(JSON.stringify(a.journal.daily),sameDay);
click('hub:gear');
for(let i=0;i<3;i++){
  for(let k=0;k<4;k++)click('improve:'+i);
  assert.equal(a.journal.gear[i],3);
  click('map');click('boss');
  const r=context.inspect().run;
  assert.equal([r.armor,r.energy,r.attackBuff][i],[6,3,6][i]);
  click('retreat');click('hub:gear');
}
assert.equal(state.crystals,cash+3-57);
click('map');click('hub:tower');click('climb');
solve(false);click('advance');solve(false);click('advance');
assert.equal(a.journal.floor,0);
const towerCash=state.crystals;
for(let f=1;f<=100;f++){
  if(f%5===1&&f>1){
    const choice=((f-1)/5)%3;click('boon:'+choice);
    click('boon:'+((choice+1)%3));assert.equal(a.journal.boon,choice);
  }
  click('climb');
  const t=context.inspect().trial;
  assert.equal(t.floor,f);
  if(t.boon===1){const n=t.q.opts.length;click('assist');click('assist');assert.equal(t.q.opts.length,n-1);}
  if(t.boon===2){click('assist');click('assist');assert.equal(t.index,1);}
  if(t.boon===0)assert.equal(t.life,3);
  for(let k=0;k<(f%10?3:5);k++){solve();solve();click('advance');}
  assert.equal(a.journal.floor,f);
  if(f%5===0){boot();click('hub:tower');}
}
assert.equal(state.crystals,towerCash+40);click('climb');assert.equal(context.inspect().trial,null);
click('hub:medals');click('title:7');boot();assert.match(root.innerHTML,/元素之王/);
console.log('PASS daily rollover, chest, gear, 100 tower floors, boons, rewards and title persistence');
// Check all shuffled explanations, the 100-attempt window and the independent retry path.
a.attempts=[];
boot();
for(let ref=0;ref<18;ref++){
  click('chapter:'+Math.floor(ref/2));
  click('case:'+ref);
  for(let i=0;i<3;i++){
    const {q}=context.inspect().drill;
    assert.equal(q.ref,ref);
    assert.equal(new Set(q.opts).size,4);
    const wrong=q.opts.filter(x=>x!==q.answer).sort()[i];
    const note=q.notes[wrong];
    assert.ok(note&&note!==q.explain);
    click('answer:'+q.opts.indexOf(wrong));
    assert.ok(root.innerHTML.includes(note)&&root.innerHTML.includes(q.explain));
    click('repeat');
  }
  click('report');
  assert.match(root.innerHTML,/優先補強 · 1/);
  click('redo:'+(a.attempts.length-1));
  const {q}=context.inspect().drill;
  assert.equal(q.ref,ref);
  click('answer:'+q.opts.indexOf(q.answer));
  click('report');
  assert.match(root.innerHTML,/優先補強 · 0/);
  click('map');
}
assert.equal(a.attempts.length,72);
for(let i=0;i<30;i++){
  click('case:17');
  const {q}=context.inspect().drill;
  click('answer:'+q.opts.indexOf(q.answer));click('map');
}
assert.equal(a.attempts.length,100);
boot();click('report');assert.match(root.innerHTML,/48%/);
click('map');click('boss');click('action:observe');answer();
assert.equal(a.attempts.at(-1).help,true);
click('retreat');click('report');assert.match(root.innerHTML,/48 \/ 99/);
console.log('PASS 18 scenarios, 54 distractor notes, targeted retry, rolling report and hint exclusion');

// 試煉塔「哪張元素卡屬於某分類」：用正式的元素資料窮舉，四張卡只能有一張說得通。
// 判斷規則在這裡另寫一份：鹵素、鈍氣也是非金屬；各種金屬都是金屬；類金屬歸屬有爭議，不可和金屬／非金屬並列。
{
  const html=read('index.html');
  const cut=(from,to)=>{const i=html.indexOf(from),j=html.indexOf(to,i);assert.ok(i>=0&&j>i,from);return html.slice(i,j);};
  const real={...context,state:{crafted:{},known:{},inventory:{},mastery:{},crystals:0,
    adventure:{boss:true,certificates:Object.fromEntries([...seen].map(s=>[s,{symbol:true,category:true}]))}}};
  real.globalThis=real;
  runInNewContext(cut('const ELEMENTS = [','const CAT_COLOR')+cut('const CATEGORY_CONFUSABLE','function makeCategoryQuestion')+
    read('adventure-data.js')+'\nconst ZONES=ADVENTURE_CONTENT.chapters.map(c=>({key:c.zone}));\n'+
    read('adventure.js').replace('const previousSwitch=','globalThis.tower={towerQuestion,ELEMENTS};const previousSwitch='),real);
  const {towerQuestion,ELEMENTS}=real.tower;
  const metals=['金屬','過渡金屬','放射性金屬','鹼金屬','鹼土金屬','鑭系'];
  const fits=(cat,label)=>cat===label||
    (['金屬','過渡金屬','放射性金屬'].includes(label)&&metals.includes(cat))||
    (label==='非金屬'&&['鹵素','鈍氣','類金屬'].includes(cat))||
    (label==='金屬'&&cat==='類金屬')||(label==='類金屬'&&['金屬','非金屬'].includes(cat));
  let checked=0;const labels=new Set();
  for(let round=0;round<60;round++)for(let f=41;f<=100;f++)for(let k=0;k<8;k++){
    const q=towerQuestion(f,k),m=q.text.match(/哪張元素卡屬於「(.+)」/);
    if(!m)continue;
    const cards=q.opts.map(o=>ELEMENTS.find(e=>e.zh+' '+e.sym===o));
    const ok=cards.filter(e=>fits(e.cat,m[1]));
    assert.equal(cards.length,4);
    assert.equal(ok.length,1,q.text+' '+q.opts.join('、'));
    assert.equal(ok[0].zh+' '+ok[0].sym,q.answer);
    checked++;labels.add(m[1]);
  }
  assert.ok(checked>1000&&labels.size>=8,'tower category sample '+checked+'/'+labels.size);
  console.log('PASS tower category cards have exactly one valid answer: '+checked+' questions, '+labels.size+' categories');
}
