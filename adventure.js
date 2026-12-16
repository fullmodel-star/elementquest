/* Nine-chapter campaign; shared knowledge, per-chapter quests, backwards-compatible saves. */
(() => {
  'use strict';
  const root=document.getElementById('adventureRoot');
  const {chapters,applications}=ADVENTURE_CONTENT;
  const painted=new Set(["boron","boss-flame","boss-stone","guardian","iron","neodymium","scene-flame","scene-stone","spirit-mg","spirit-na","spirit-o","workshop"]);
  const art=name=>painted.has(name)?`assets/adventure/art-a/${name}.webp`:`assets/adventure/${name}.svg`;
  const el=sym=>ELEMENTS.find(e=>e.sym===sym);
  const image=(name,alt='')=>`<img class="${painted.has(name)?'eq-illustration':''}" src="${art(name)}" alt="${alt}" width="160" height="160">`;
  const button=(id,label,disabled=false,cls='')=>`<button type="button" class="adv-btn ${cls}" data-adv="${id}" ${disabled?'disabled':''}>${label}</button>`;
  const shuffle=items=>{const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function campaign(){
    if(!isPlainObject(state.adventure))state.adventure={};
    const a=state.adventure;
    if(!isPlainObject(a.certificates))a.certificates={};
    if(!isPlainObject(a.chapters))a.chapters={};
    if(!isPlainObject(a.reviews))a.reviews={};
    chapters.forEach(c=>{
      c.team.forEach(m=>{if(!isPlainObject(a.certificates[m.sym]))a.certificates[m.sym]={};});
      if(c.number>1&&!isPlainObject(a.chapters[c.id]))a.chapters[c.id]={};
    });
    return a;
  }
  // First chapter flags remain at their original location; no reset or duplicate reward migration.
  const chapterProgress=c=>c.number===1?campaign():campaign().chapters[c.id];
  const unlocked=i=>i===0||chapters.slice(0,i).every(c=>chapterProgress(c).boss===true);
  let selected=chapters.findIndex(c=>c.id===campaign().selectedChapter);
  if(selected<0||!unlocked(selected))selected=0;
  let run=null,lesson=null,result=null,mission=null;
  const chapter=()=>chapters[selected];
  const progress=()=>chapterProgress(chapter());
  const members=()=>run?run.team:chapter().team;
  // Chapter lessons stay local. Only patrol and boss battles use the saved formation.
  const roster=[...new Map(chapters.flatMap(c=>c.team.map(m=>[m.sym,m]))).values()];
  const eligible=m=>recruited(m.sym)&&cert(m.sym).category===true;
  let draft=null;
  function formation(){
    const ids=progress().formation;
    if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3)return chapter().team;
    const team=ids.map(id=>roster.find(m=>m.sym===id));
    return team.every(m=>m&&eligible(m))?team:chapter().team;
  }
  // Name, direct damage, guard, healing, energy. Each skill can be used once per fight.
  const arts={
    Fe:['磁力壁壘',15,34,0,1],Nd:['磁極牽引',32,6,0,0],B:['硼晶守護',17,18,10,0],
    Na:['鈉焰閃光',22,10,0,2],K:['翠芽回春',12,12,22,0],Cl:['鹽晶封印',19,24,0,1],
    Mg:['白光脈衝',30,10,0,0],Ca:['磐石復甦',16,18,14,0],O:['助燃增幅',24,0,0,3],
    F:['晶霜結界',12,34,10,0],Br:['赤影突進',33,0,5,0],I:['靛藍印記',20,14,0,2],
    He:['浮空迴避',10,34,0,2],Ne:['霓光閃耀',28,0,0,2],Ar:['星幕守護',16,28,6,0],
    H:['輕羽飛躍',24,14,0,1],C:['鑽石鎧甲',20,28,0,0],Cu:['電流連鎖',26,6,0,2],
    Zn:['鍍鋅屏障',14,30,8,0],Al:['輕翼疾行',23,8,10,1],Cr:['鉻光反射',25,18,0,0],
    Ni:['鎳匠重鑄',18,12,12,1],U:['星核回響',35,0,0,1],Pb:['沉星庇護',18,34,0,0],Rn:['星霧移形',21,20,6,0]
  };
  const links={
    '釹鐵硼磁鐵':['磁力風暴',40,12,0,0],NaCl:['鹽晶結界',22,34,0,1],
    MgO:['白焰照明',34,14,0,1],'H₂O':['水之祝福',15,14,30,0],
    '黃銅':['黃銅共鳴',30,12,0,3],'不鏽鋼':['不鏽鋼聖盾',28,34,12,0]
  };
  const linkArt=r=>links[r.product]||[r.product+'共鳴',28,14,8,0];
  const effects=([,d,b,h,e])=>[d+' 傷害',b&&'抵擋 '+b,h&&'回血 '+h,e&&'能量 +'+e].filter(Boolean).join(' · ');
  function combos(team){
    return RECIPES.filter(r=>state.crafted[r.product]&&r.r.length>=2&&r.r.every(s=>team.some(m=>m.sym===s)));
  }
  function preview(team){
    const matches=combos(team);
    return matches.length?matches.map(r=>`<div class="eq-link"><b>✦ ${linkArt(r)[0]}</b> · ${r.r.join(' + ')}<small>${effects(linkArt(r))}</small></div>`).join(''):
      '<p class="adv-muted">尚無連攜。完成合成，再把配方中的元素編入同一隊。</p>';
  }
  function lineup(){
    const team=formation();
    return `<div class="adv-growth"><strong>巡邏與關主出戰</strong><p>${team.map(m=>el(m.sym).zh+' '+m.sym).join('　')}</p>
      ${button('edit-team','自由組隊',!trained())}${trained()?'':'完成本章三位夥伴的辨識與分類後開放'}${preview(team)}</div>`;
  }
  function drawTeam(){
    const pool=roster.filter(eligible);
    root.innerHTML=`<div class="adv-card"><div class="adv-toolbar"><h2>${chapter().title} · 自由組隊</h2>${button('map','取消')}</div>
    <p>選三位已通過辨識與分類的夥伴。點選已上陣者可移除，依點選順序出戰。遠征與營地仍使用本章夥伴。</p>
    <div class="eq-squad"><strong>${draft.map(m=>m.sym).join('　·　')||'尚未選擇'}　${draft.length}/3</strong>
    ${button('save-team','儲存出戰陣容',draft.length!==3,'primary')}${button('default-team','本章原隊')}</div>
    ${preview(draft)}
    <div class="eq-pool">${pool.map(m=>{
      const index=draft.findIndex(x=>x.sym===m.sym);
      return `<button type="button" data-adv="pick:${m.sym}" aria-pressed="${index>=0}" ${index<0&&draft.length===3?'disabled':''}>
        ${image(m.art)}<span><b>${index>=0?'✓ '+(index+1)+' · ':''}${el(m.sym).zh} ${m.sym} · ${m.role}</b><small>${arts[m.sym][0]} · ${effects(arts[m.sym])}</small></span></button>`;
    }).join('')}</div></div>`;
  }
  function editTeam(cmd,arg){
    if(run||lesson||mission||result||!trained())return;
    if(cmd==='edit-team')draft=formation().slice();
    if(!draft)return;
    if(cmd==='default-team')draft=chapter().team.slice();
    if(cmd==='pick'){
      const m=roster.find(x=>x.sym===arg);
      if(!m||!eligible(m))return;
      if(draft.some(x=>x.sym===arg))draft=draft.filter(x=>x.sym!==arg);
      else if(draft.length<3)draft.push(m);
    }
    if(cmd==='save-team'&&draft.length===3&&draft.every(eligible)){
      progress().formation=draft.map(m=>m.sym);draft=null;save();
    }
    render();
  }
  function specialActions(m){
    if(run.kind==='expedition')return '';
    const skill=arts[m.sym],used=run.used.includes(m.sym);
    return button('action:unique',`${skill[0]}<small>${used?'本場已使用':effects(skill)+' · 每場一次'}</small>`,used)+
      run.links.map((r,i)=>button('action:link'+i,`✦ ${linkArt(r)[0]}<small>${run.linked?'本場已連攜':effects(linkArt(r))+' · 1 能量，答配方題'}</small>`,run.linked||run.energy<1,'eq-combo')).join('');
  }
  function linkQuestion(r){
    const missing=shuffle(r.r)[0],others=r.r.filter(s=>s!==missing);
    const wrong=shuffle(roster.map(m=>m.sym).filter(s=>!r.r.includes(s))).slice(0,3);
    return {type:'link',ref:r.product,text:`依圖鑑的${r.product}配方，已有 ${others.join('、')}，還缺哪個元素？`,
      answer:missing,opts:shuffle([missing,...wrong]),explain:`圖鑑配方為 ${r.r.join('、')}。${r.type==='alloy'?'這是遊戲指定的材料組合。':'這裡只辨認組成元素。'}`};
  }
  // A chapter bonus is optional and never grants a phase certificate.
  function opportunity(){
    const slot=(run.turn-1)%3,act=run.action;
    const rotation=['防護反擊','普通攻擊','共鳴技'];
    const options=[
      ['磁力校準 · 重擊時防護，能量 +2',intent()>=28&&act==='guard',0,0,0,2],
      ['急襲截斷 · 重擊時施放專屬技，抵擋 28',intent()>=28&&act==='unique',0,28,0,0],
      ['岩縫追擊 · 破甲期間換人普攻，傷害 +8',run.turn<=run.exposedUntil&&act==='attack'&&run.last!==run.member,8,0,0,0],
      ['稜鏡折返 · 偶數回合使用共鳴技，抵擋 20',run.turn%2===0&&act==='synth',0,20,0,0],
      [`星燈接力 · 第 ${slot+1} 位行動，回血 8`,run.member===slot,0,0,8,0],
      ['驅散迷霧 · 連擊達 2 且換人，抵擋 14',run.streak>=2&&run.last!==run.member,0,14,0,0],
      ['鍛造節拍 · 防護蓄勢後施放專屬技，傷害 +10',run.charged&&act==='unique',10,0,0,0],
      ['熔爐淬鍊 · 配方連攜時回滿能量',act==='link',0,0,0,3],
      [`王座輪轉 · 本回合用${rotation[slot]}，抵擋 14、傷害 +5`,act===['guard','attack','synth'][slot],5,14,0,0]
    ];
    return options[selected];
  }
  const recipe=()=>RECIPES.find(r=>r.product===chapter().recipe);
  const cert=sym=>campaign().certificates[sym];
  const recruited=sym=>cert(sym).symbol===true;
  const trained=()=>members().every(m=>['symbol','category'].every(t=>cert(m.sym)[t]===true));
  const save=()=>{saveState();updateHeaderStats();};
  function question(sym,type,reverse=false){
    const e=el(sym);
    if(type==='symbol'){
      const other=shuffle(ELEMENTS.filter(x=>x.sym!==sym)).slice(0,3);
      return {sym,type,text:reverse?`「${e.zh}」的元素符號是？`:`${sym} 是哪一個元素？`,answer:reverse?sym:e.zh,opts:shuffle([reverse?sym:e.zh,...other.map(x=>reverse?x.sym:x.zh)]),explain:`${e.zh}的元素符號是 ${sym}。`};
    }
    if(type==='category'){
      const q=makeCategoryQuestion([e]);
      return {sym,type,text:reverse?`請為${e.zh}（${sym}）選擇正確的分類標籤。`:`${e.zh}（${sym}）在遊戲週期表中屬於哪一類？`,answer:q.answer,opts:shuffle(q.opts),explain:q.explain};
    }
    const a=applications[sym];
    return {sym,type,text:a[reverse?1:0],answer:a[2],opts:shuffle(a.slice(2)),explain:e.fact};
  }
  // Calendar days follow the device's local date, even across daylight saving changes.
  function today(){
    const d=new Date();
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  }
  const types=['symbol','category','application'], labels=['辨識','分類','應用'];
  const ranks=['未相遇','相遇','契約','精通','覺醒','傳說'];
  function rank(sym){
    const a=cert(sym);
    if(!a.symbol)return a.met||state.known[sym]?1:0;
    if(!a.category)return 2;
    if(!a.application)return 3;
    return a.legend===true?5:4;
  }
  function growth(m){
    const n=rank(m.sym),a=cert(m.sym);
    const next=['閱讀資料並完成辨識','完成辨識','完成分類','完成應用',
      a.awakeDay===today()?'明天起完成三題綜合認證':'完成跨日三題綜合認證','已完成所有認證'][n];
    return `<div class="adv-growth"><strong>${ranks[n]} · ${n}/5 ★</strong>　${next}<br>
      ${m.perk}。<br>專屬技 · ${arts[m.sym][0]}（${effects(arts[m.sym])}）。精通起，獨立答對時${skillText(m)}。</div>`;
  }
  const power=m=>Math.max(0,rank(m.sym)-2);
  function skillText(m){
    const n=power(m)||1;
    return m.skill==='guard'?`防護回血 +${3*n}`:m.skill==='strike'?`普攻傷害 +${2*n}`:`共鳴傷害 +${3*n}`;
  }
  // Optional progression. Claiming rewards is always separate from campaign completion.
  let panel='',trial=null,notice='';
  const costs=[3,6,10];
  const relics=[
    ['鐵衛胸甲','每次受擊減傷',2],
    ['銅弦護環','開場能量增加',1],
    ['星光稜鏡','獨立普攻傷害增加',2]
  ];
  const boons=['守護 · 多一次容錯','洞察 · 每層排除一個錯項','轉機 · 每層可換題一次'];
  const encounters=['迷路的元素精靈','失落的分類卷軸','工坊的神祕委託'];
  // Store compact records only. Rebuild practice prompts from the current question bank.
  const topics={symbol:'符號辨識',category:'元素分類',application:'性質應用',link:'配方組成',balance:'係數配平',case:'情境推理'};
  const cases=ADVENTURE_CONTENT.cases;
  let drill=null;
  function historyLog(){
    const a=campaign();
    if(!Array.isArray(a.attempts))a.attempts=[];
    return a.attempts;
  }
  function track(q,index,assisted=false){
    const log=historyLog();
    log.push({type:q.type,sym:q.sym,ref:q.ref,ok:q.opts[index]===q.answer,help:assisted,day:today()});
    if(log.length>100)log.splice(0,log.length-100);
    save();
  }
  function why(q,index){
    const choice=q.opts[index];
    if(choice===q.answer)return q.explain;
    if(q.type==='case')return q.notes[choice]+' 正解是「'+q.answer+'」。'+q.explain;
    let note='';
    if(q.type==='symbol'){
      const other=ELEMENTS.find(e=>e.sym===choice||e.zh===choice);
      if(other)note=other.zh+'的符號是 '+other.sym+'。';
    }
    if(q.type==='category'){
      const other=ELEMENTS.find(e=>e.zh+' '+e.sym===choice||e.cat===choice);
      if(other)note=other.zh+'（'+other.sym+'）屬於'+other.cat+'。';
    }
    if(q.type==='link')note=el(choice).zh+'不在這張指定配方內。';
    if(q.type==='balance')note=Number(choice)>Number(q.answer)?'這個係數太大。':'這個係數太小。';
    return '你選了「'+choice+'」。'+note+'正解是「'+q.answer+'」。'+q.explain;
  }
  function scenario(ref){
    const [sym,title,context,text,correct,...others]=cases[ref];
    const notes=Object.fromEntries([correct,...others]);
    return {type:'case',ref,sym,title,context,text,answer:correct[0],explain:correct[1],notes,opts:shuffle(Object.keys(notes))};
  }
  function reconstruct(r){
    if(r.type==='case'&&Number.isInteger(r.ref)&&cases[r.ref])return scenario(r.ref);
    if(r.type==='link'){
      const recipe=RECIPES.find(x=>x.product===r.ref&&state.crafted[x.product]);
      if(recipe)return linkQuestion(recipe);
    }
    if(r.type==='balance'&&Number.isInteger(r.ref)&&r.ref>=0&&r.ref<BALANCE_PUZZLES.length)return coefficient(r.ref,0);
    if(types.includes(r.type)&&roster.some(m=>m.sym===r.sym))return question(r.sym,r.type,true);
    return null;
  }
  const point=r=>r.type+'-'+(r.ref??r.sym);
  function weakPoints(log){
    const pending=new Map();
    for(const r of log){
      if(r.help)continue;
      if(r.ok)pending.delete(point(r));
      else pending.set(point(r),r);
    }
    return [...pending.values()].reverse();
  }
  function studyPage(){
    const log=historyLog(),solo=log.filter(r=>!r.help),weak=weakPoints(log);
    const right=solo.filter(r=>r.ok).length;
    const bars=Object.entries(topics).map(([type,label])=>{
      const group=solo.filter(r=>r.type===type),n=group.filter(r=>r.ok).length;
      return `<div class="eq-stat"><span>${label}</span><progress aria-label="${label}答對題數" value="${n}" max="${group.length||1}"></progress><b>${group.length?n+' / '+group.length:'尚無'}</b></div>`;
    }).join('');
    const todo=weak.slice(0,4).map(r=>{
      const name=r.type==='case'?cases[r.ref]?.[1]:r.type==='link'?RECIPES.find(x=>x.product===r.ref)?.product:el(r.sym)?.zh;
      return button('redo:'+log.indexOf(r),`${topics[r.type]} · ${name||'係數練習'}　→`);
    }).join('');
    return `<div class="adv-card eq-panel"><div class="adv-toolbar"><h2>學習報表</h2>${button('map','返回地圖')}</div>
      <p class="adv-muted">本機最近 100 次冒險作答，從本次更新開始記錄。重練計入，提示題另列。</p>
      <div class="eq-summary"><div><small>獨立答對</small><b>${right} / ${solo.length}</b></div><div><small>正確率</small><b>${solo.length?Math.round(100*right/solo.length)+'%':'—'}</b></div><div><small>有提示</small><b>${log.length-solo.length} 題</b></div></div>
      ${bars}
      <h3>優先補強 · ${weak.length}</h3>
      <p class="adv-muted">${todo?'顯示最近答錯、尚未獨立答對的知識點，最多四項。點選即可練習同類題。':'目前沒有待補強項目。可從本章情境題開始。'}</p>
      <div class="eq-redo">${todo}</div>
      ${caseLinks()}</div>`;
  }
  function caseLinks(){
    return `<div class="eq-cases"><h3>${chapter().title} · 情境推理</h3><small>原創會考風格練習 · 不影響主線通關</small>
      ${[selected*2,selected*2+1].map(ref=>{
        const r=historyLog().slice().reverse().find(x=>x.type==='case'&&x.ref===ref);
        return button('case:'+ref,(r?r.ok?'✓ ':'再試 · ':'')+cases[ref][1]+'　→');
      }).join('')}</div>`;
  }
  function showStudy(){
    if(!drill){root.innerHTML=studyPage();return;}
    const {q,feedback}=drill;
    const next=q.type==='case'&&q.ref%2===0&&Math.floor(q.ref/2)===selected;
    root.innerHTML=`<div class="adv-card eq-panel"><div class="adv-toolbar"><h2>${q.title||topics[q.type]}</h2>${button('report','回報表')}</div>
      ${q.context?`<div class="eq-evidence">${image(chapters[Math.floor(q.ref/2)].item)}<p>${q.context}</p></div>`:''}
      <p class="adv-question">${q.text}</p>${options(q,feedback)}
      ${feedback?`<div class="adv-feedback ${feedback.ok?'':'wrong'}" role="status">${feedback.ok?'答對了！':`你選了「${q.opts[feedback.index]}」。`}${why(q,feedback.index)}</div>
      ${!feedback.ok?button('repeat','換個順序再試',false,'primary'):next?button('case:'+(q.ref+1),'下一個情境',false,'primary'):button('report','查看更新後的報表',false,'primary')}
      ${button('map','返回地圖')}`:''}</div>`;
  }
  function studyAction(cmd,arg){
    if(run||lesson||mission||draft||result||trial)return;
    const i=Number(arg);
    if(cmd==='report')drill=null;
    if(cmd==='case'&&Number.isInteger(i)&&Math.floor(i/2)===selected)drill={q:scenario(i)};
    if(cmd==='redo'&&panel==='study'&&Number.isInteger(i)){
      const r=historyLog()[i],q=r&&reconstruct(r);
      if(q)drill={q};
    }
    if(cmd==='repeat'&&drill?.feedback){
      const q=drill.q;
      drill={q:{...q,opts:shuffle(q.opts)}};
    }
    panel='study';render();
  }
  function journal(){
    const a=campaign();
    if(!isPlainObject(a.journal))a.journal={};
    const j=a.journal;
    const int=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
    j.floor=int(j.floor,100);
    j.chests=int(j.chests,100000);
    j.gear=relics.map((_,i)=>int(j.gear?.[i],3));
    if(!j.gear[j.slot]||!Number.isInteger(j.slot))j.slot=-1;
    if(!isPlainObject(j.daily)||j.daily.day!==today()){
      // Derive the daily task from the date instead of saving here: rendering must not
      // overwrite an unreadable save before the player acts. Same day, same task.
      const pool=roster.filter(m=>recruited(m.sym)).concat(chapter().team);
      const h=Math.imul(today(),2654435761)>>>0;
      j.daily={day:today(),event:h%3,sym:pool[(h>>>8)%pool.length].sym,hits:0,seen:[],done:false,paid:false};
    }
    const d=j.daily;
    d.event=int(d.event,2);
    if(!roster.some(m=>m.sym===d.sym))d.sym=chapter().team[0].sym;
    d.hits=int(d.hits,3);
    if(!Array.isArray(d.seen))d.seen=[];
    return j;
  }
  function recordStudy(q){
    const d=journal().daily;
    d.hits=Math.min(3,d.hits+1);
    if(!d.seen.includes(q.sym))d.seen.push(q.sym);
  }
  const dailyCount=d=>Number(d.hits===3)+Number(d.seen.length>=2)+Number(!!d.done);
  const bossCount=()=>chapters.filter(c=>chapterProgress(c).boss===true).length;
  function medals(j){
    return [
      ['初代召喚師','完成三位夥伴的分類與辨識',roster.filter(eligible).length>=3],
      ['探路者','擊敗首位關主',bossCount()>0],
      ['尋寶家','開啟三個每日寶箱',j.chests>=3],
      ['鍛造大師','將任一裝備升到三級',j.gear.includes(3)],
      ['星階行者','登上第 10 層',j.floor>=10],
      ['傳說導師','取得一位傳說夥伴',roster.some(m=>rank(m.sym)===5)],
      ['九國守護者','集齊九枚遠征徽章',chapters.every(c=>chapterProgress(c).expedition)],
      ['元素之王','通過第 100 層',j.floor===100]
    ];
  }
  function outpost(){
    const j=journal(),d=j.daily,t=medals(j)[j.title];
    return `<div class="eq-outpost"><div><strong>${t?.[2]?t[0]:'冒險營地'}</strong>
      <small>${j.slot>=0?relics[j.slot][0]+' Lv.'+j.gear[j.slot]:'尚未裝備'} · 塔高 ${j.floor}/100</small></div>
      ${button('hub:daily',d.paid?'今日已領取':dailyCount(d)===3?'開啟今日寶箱':'每日任務 '+dailyCount(d)+'/3')}
      ${button('hub:tower','試煉之塔')}${button('hub:gear','裝備強化')}${button('hub:medals','成就圖鑑')}${button('report','學習報表與補強',false,'eq-report')}</div>`;
  }
  function gearPage(j){
    return `<p>持有 ${state.crystals} 顆結晶 · 可穿戴一件，巡邏和關主戰生效。強化後自動穿戴。</p>`+
      relics.map(([name,desc,base],i)=>{
        const n=j.gear[i],cost=costs[n],worn=i===j.slot;
        return `<div class="eq-item ${worn?'worn':''}"><div><b>${name} · ${n?'Lv.'+n:'未製作'}</b>
          <small>${desc} ${base*n}${n<3?' → '+base*(n+1):' · 已滿級'}</small></div>
          ${n?button('wear:'+i,worn?'卸下':'穿戴'):''}
          ${n<3?button('improve:'+i,(n?'強化':'製作')+' · '+cost+' 結晶',state.crystals<cost):''}</div>`;
      }).join('');
  }
  function dailyPage(j){
    const d=j.daily;
    return `<p>完成三項任務可領取 3 顆結晶，依裝置日期於午夜更新。營地認證、戰鬥獨立答對與試煉塔都能累積進度。</p>
      <div class="eq-item">獨立答對三題 <b>${d.hits}/3</b></div>
      <div class="eq-item">答對兩種不同元素的題目 <b>${Math.min(2,d.seen.length)}/2</b></div>
      <div class="eq-item"><div>今日探索 · ${encounters[d.event]}<small>${labels[d.event]}挑戰</small></div>
      ${button('explore',d.done?'✓ 探索完成':'前往探索',d.done)}</div>
      ${button('chest',d.paid?'✓ 今日已領取':'打開今日寶箱',d.paid||dailyCount(d)!==3,'primary')}`;
  }
  const themes=['符號辨識','元素分類','生活應用','配方補全','交叉辨識','證據判讀','係數配平','混合試煉','高階判讀','王座考驗'];
  function towerPage(j){
    const f=j.floor;
    if(!campaign().boss)return '<p>完成第一章磁力工坊關主戰，即可登塔。</p>';
    if(f===100)return '<h3>百層制霸</h3><p>已取得「元素之王」，可到成就圖鑑佩戴稱號。</p>'+button('hub:medals','查看稱號');
    const choose=f>0&&f%5===0&&j.chosenAt!==f;
    return `<div class="eq-tower">${image('crown')}<div><h3>第 ${f+1} 層 · ${themes[Math.floor(f/10)]}</h3>
      <progress max="100" value="${f}" aria-label="已完成樓層"></progress><p>已完成 ${f} / 100 層</p></div></div>
      <p>每層答對 3 題，每十層的守門戰需答對 5 題。愛心用完重試本層。每五層獲得 2 結晶並重選祝福，通關樓層自動保存。</p>
      ${choose?'<h3>選擇未來五層的祝福</h3>'+boons.map((x,i)=>button('boon:'+i,x)).join(''):
        `<p>${boons[j.boon]||'第 5 層通關後開放祝福'}</p>${button('climb','挑戰第 '+(f+1)+' 層',false,'primary')}`}`;
  }
  function showPanel(){
    const j=journal(),names={daily:'每日任務',tower:'百層試煉塔',gear:'裝備工坊',medals:'成就圖鑑'};
    const body=trial?trialView():panel==='daily'?dailyPage(j):panel==='gear'?gearPage(j):panel==='tower'?towerPage(j):
      medals(j).map(([t,desc,ok],i)=>`<div class="eq-item ${ok?'worn':''}"><div><b>${ok?'✦':'◇'} ${t}</b><small>${desc}</small></div>
      ${button('title:'+i,!ok?'未達成':j.title===i?'佩戴中':'佩戴稱號',!ok||j.title===i)}</div>`).join('');
    root.innerHTML=`<div class="adv-card eq-panel"><div class="adv-toolbar"><h2>${names[panel]}</h2>
      ${button(trial?'leave-trial':'map',trial?'退出挑戰':'返回地圖')}</div>
      ${notice?`<div role="status" class="adv-feedback eq-flash">${notice}</div>`:''}${body}</div>`;
  }
  function towerQuestion(f,k){
    const band=Math.floor((f-1)/10);
    const pool=roster.filter(eligible);
    const source=pool.length>=3?pool:roster;
    const m=source[(f*3+Math.floor(f/3)+k)%source.length];
    // Alternate recall, interpreting evidence and applying formulas in the top floors.
    const rotations=[[0,1,2,3,4,5,6],[4,5,6,3,2],[6,4,5,3,6,2,5]];
    const rotation=rotations[band-7];
    const mode=rotation?rotation[(f+k)%rotation.length]:band;
    if(mode===4){
      const e=el(m.sym);
      const other=shuffle(ELEMENTS.filter(x=>!categoryAlsoFits(x.cat,e.cat))).slice(0,3);
      if(e.cat&&other.length===3)return {sym:m.sym,type:'category',
        text:'依遊戲週期表，哪張元素卡屬於「'+e.cat+'」？',
        opts:shuffle([e,...other].map(x=>x.zh+' '+x.sym)),answer:e.zh+' '+e.sym,
        explain:e.zh+'（'+e.sym+'）的分類是'+e.cat+'。'};
      return question(m.sym,'category',true);
    }
    if(mode<3)return question(m.sym,types[mode],(f+k)%2===0);
    if(mode===3){
      const recipes=RECIPES.filter(r=>state.crafted[r.product]&&r.r.length>=2);
      if(recipes.length)return linkQuestion(recipes[(f+k)%recipes.length]);
      return question(m.sym,'application',true);
    }
    if(mode===5){
      const qs=chapters.filter(c=>chapterProgress(c).boss).flatMap(c=>c.mission);
      const q=qs[(f+k)%qs.length];
      if(q)return {...q,opts:shuffle(q.opts)};
    }
    return coefficient((f*3+k)%BALANCE_PUZZLES.length,f+k);
  }
  function coefficient(ref,offset){
    const p=BALANCE_PUZZLES[ref];
    const formulas=p.lhs.concat(p.rhs),pos=offset%formulas.length,answer=String(p.ans[pos]);
    const term=(x,i)=>(i===pos?'□':p.ans[i]===1?'':p.ans[i])+x;
    const left=p.lhs.map(term),right=p.rhs.map((x,i)=>term(x,i+p.lhs.length));
    const wrong=shuffle(['1','2','3','4','5','6'].filter(x=>x!==answer)).slice(0,3);
    return {type:'balance',ref,text:`最簡整數比下，□ 應填多少？ ${left.join(' + ')} → ${right.join(' + ')}`,
      answer,opts:shuffle([answer,...wrong]),explain:'左右原子數須相等，依序填入 '+p.ans.join('、')+'。'};
  }
  function trialView(){
    const t=trial,q=t.q;
    const title=t.floor?`第 ${t.floor} 層 · 答對 ${t.hits}/${t.goal} · 剩餘愛心 ${t.life}`:'探索 · '+encounters[t.event];
    const action=t.feedback?`<div role="status" class="adv-feedback ${t.ok?'':'wrong'}">${t.feedback}</div>
      ${button('advance',t.win?'查看成果':t.life?'下一題':'返回整備',false,'primary')}`:
      t.boon===1&&!t.used?button('assist','洞察 · 排除一個選項'):t.boon===2&&!t.used?button('assist','轉機 · 換一題'):'';
    return `<h3>${title}</h3><p class="adv-question">${q.text}</p>${options(q,t.feedback)}${action}`;
  }
  function trialAnswer(index){
    const t=trial,j=journal(),q=t.q;
    if(t.feedback||!Number.isInteger(index)||index<0||index>=q.opts.length)return;
    if(t.floor?t.floor!==j.floor+1:t.day!==j.daily.day||j.daily.done){
      trial=null;notice='任務已更新，請重新挑戰。';render();return;
    }
    track(q,index,!!t.hinted);
    t.ok=q.opts[index]===q.answer;
    if(t.ok){
      t.hits++;
      if(q.sym&&!t.hinted)recordStudy(q);
      if(!q.sym&&!t.hinted)j.daily.hits=Math.min(3,j.daily.hits+1);
    }else{
      t.life--;
      if(q.sym&&types.includes(q.type))remember(q);
    }
    t.win=t.hits===t.goal;
    t.feedback=(t.ok?'答對了！':'')+why(q,index);
    if(t.win&&t.floor){
      j.floor=t.floor;
      t.feedback+=' 通關成功！';
      if(j.floor%5===0){state.crystals+=2;t.feedback+=' 取得 2 顆結晶。';}
    }else if(t.win){j.daily.done=true;t.feedback+=' 探索完成！';}
    else if(!t.life)t.feedback+=' 本次挑戰結束，可以再試一次。';
    save();render();
  }
  function hubAction(cmd,arg){
    if(run||lesson||mission||result||draft)return;
    const j=journal(),d=j.daily,i=Number(arg);
    notice='';
    if(cmd==='hub'&&['daily','gear','tower','medals'].includes(arg)){panel=arg;trial=null;}
    else if(trial){
      const t=trial;
      if(cmd==='leave-trial')trial=null;
      if(cmd==='advance'&&t.feedback){
        if(t.win||!t.life)trial=null;
        else{t.feedback='';t.hinted=false;t.q=towerQuestion(t.floor,++t.index);}
      }
      if(cmd==='assist'&&!t.feedback&&!t.used){
        if(t.boon===1){
          const bad=t.q.opts.findIndex(x=>x!==t.q.answer);
          t.q.opts.splice(bad,1);t.hinted=true;
        }
        if(t.boon===2)t.q=towerQuestion(t.floor,++t.index);
        t.used=true;
      }
    }else if(panel==='gear'&&Number.isInteger(i)&&relics[i]){
      if(cmd==='wear'&&j.gear[i])j.slot=j.slot===i?-1:i;
      if(cmd==='improve'){
        const price=costs[j.gear[i]];
        if(price&&state.crystals>=price){
          state.crystals-=price;j.gear[i]++;j.slot=i;
          notice=relics[i][0]+' 已穿戴 · Lv.'+j.gear[i];
        }
      }
    }else if(cmd==='title'&&panel==='medals'&&medals(j)[i]?.[2])j.title=i;
    else if(cmd==='chest'&&panel==='daily'&&!d.paid&&dailyCount(d)===3){
      d.paid=true;j.chests++;state.crystals+=3;notice='✦ 寶箱開啟 · 獲得 3 顆結晶';
    }else if(cmd==='explore'&&panel==='daily'&&!d.done){
      trial={event:d.event,day:d.day,hits:0,goal:1,life:1,q:question(d.sym,types[d.event],true)};
    }else if(panel==='tower'&&campaign().boss&&j.floor<100){
      const choose=j.floor>0&&j.floor%5===0&&j.chosenAt!==j.floor;
      if(cmd==='boon'&&choose&&boons[i]){j.chosenAt=j.floor;j.boon=i;}
      if(cmd==='climb'&&!choose){
        const f=j.floor+1;
        trial={floor:f,goal:f%10?3:5,hits:0,life:j.boon===0?3:2,boon:j.boon,index:0,q:towerQuestion(f,0)};
      }
    }
    save();render();
  }

  function certify(q){
    recordStudy(q);
    cert(q.sym)[q.type]=true;state.known[q.sym]=true;state.inventory[q.sym]=true;
    const a=cert(q.sym);
    if(rank(q.sym)===4&&!Number.isInteger(a.awakeDay))a.awakeDay=today();
    state.mastery[q.sym]=Math.min(MASTERY_MAX,(state.mastery[q.sym]||0)+1);save();
  }
  const reviewKey=q=>q.sym+'-'+q.type;
  function remember(q){
    const list=campaign().reviews,key=reviewKey(q);
    list[key]={due:today(),step:0,paid:list[key]?.paid===true};
    save();
  }
  function reviewList(){
    const list=campaign().reviews;
    return Object.keys(applications).flatMap(sym=>types.map(type=>({sym,type})))
      .map(q=>({...q,entry:list[reviewKey(q)]}))
      .filter(({entry:e})=>e&&Number.isInteger(e.due)&&Number.isInteger(e.step)&&e.step>=0&&e.step<4)
      .sort((a,b)=>a.entry.due-b.entry.due);
  }
  function reviewCard(){
    const list=reviewList(),due=list.filter(x=>x.entry.due<=today());
    if(!list.length)return '';
    const q=list[0];
    return `<div class="adv-growth"><strong>錯題復仇 · 今日待解 ${due.length}</strong>
      <p>${el(q.sym).zh} ${q.sym} · ${labels[types.indexOf(q.type)]} · 第 ${q.entry.step+1}/4 次
      ${due.length?'':` · ${q.entry.due-today()} 天後再戰`}</p>
      ${due.length?button('review','挑戰知識魔物',false,'primary'):''}
      <small>當天、第 1、3、7 天各答對一次。每個知識點首次解封獲得 2 結晶。</small></div>`;
  }
  function startReview(){
    const q=reviewList()[0];
    if(!q||q.entry.due>today())return render();
    lesson={review:true,asked:true,q:question(q.sym,q.type,q.entry.step%2===0)};
    render();
  }
  function legendReady(sym){
    return rank(sym)===4&&Number.isInteger(cert(sym).awakeDay)&&cert(sym).awakeDay<today();
  }
  function challengeView(){
    const {q,feedback,review,round}=lesson;
    const next=review?(reviewList()[0]?.entry.due<=today()?button('review','繼續復仇'):button('map','完成今日複習')):
      feedback?.correct&&round<2?button('legend-next','下一題'):button('map','回到營地');
    root.innerHTML=`<div class="adv-card"><div class="adv-toolbar"><h2>${review?'錯題復仇':'傳說認證 · '+(round+1)+'/3'}</h2>${button('map','返回地圖')}</div>
      <p class="adv-question">${q.text}</p>${options(q,feedback)}
      ${feedback?`<div role="status" class="adv-feedback ${feedback.correct?'':'wrong'}">${feedback.text}</div>${next}`:''}</div>`;
  }
  function challengeAnswer(q,correct,index){
    let text='';
    if(!correct){
      remember(q);
      text='已加入今日復仇。';
    }else{
      if(lesson.review){
        const e=campaign().reviews[reviewKey(q)];
        if(!e||e.due>today()||e.step>=4)return;
        const gap=[1,2,4,0][e.step++];
        e.due=today()+gap;
        text=gap?`逆轉成功，${gap} 天後再戰。`:'魔物已解封！';
        if(!gap&&!e.paid){state.crystals+=2;e.paid=true;text+=' 首次獲得 2 結晶。';}
      }else if(lesson.round===2){
        cert(q.sym).legend=true;
        text='★ 傳說認證完成！技能已升至最高階。';
      }else text='答對了！';
      certify(q);
    }
    lesson.feedback={correct,text:text+' '+why(q,index)};render();
  }
  function resetScreen(){drill=null;panel=notice="";trial=null;draft=null;run=null;lesson=null;result=null;mission=null;}
  function selectChapter(i){if(!Number.isInteger(i)||!chapters[i]||!unlocked(i)||run)return;resetScreen();selected=i;campaign().selectedChapter=chapter().id;save();render();}
  function party(selectable=false){return `<div class="adv-party">${members().map((m,i)=>`<button type="button" class="adv-member ${run&&run.member===i?'selected':''}" data-adv="${selectable?'member:':'learn:'}${i}" ${selectable&&(!recruited(m.sym)||run.q||run.feedback)?'disabled':''} ${selectable?`aria-pressed="${run.member===i}"`:''}>${image(m.art,m.name)}<b>${m.name}</b><small>${m.sym} · ${m.role}</small><small>${recruited(m.sym)?`${ranks[rank(m.sym)]} ★${rank(m.sym)} · 熟練度 ${state.mastery[m.sym]||0}/5`:'點擊認識夥伴'}</small></button>`).join('')}</div>`;}
  function nextStep(){
    const c=chapter(),p=progress(),i=c.team.findIndex(m=>!eligible(m));
    if(i>=0){
      const m=c.team[i],label=el(m.sym).zh+' '+m.sym;
      const count=c.team.filter(eligible).length;
      return [0,'learn:'+i,(recruited(m.sym)?'完成分類 · ':'認識 ')+label,
        `已認證 ${count}/3 位。每位答對辨識和分類各一題，就能帶隊巡邏。`];
    }
    if(!p.patrol)return [1,'patrol','開始巡邏','先選一位夥伴出招。看到重擊預告，切換守護者防護。'];
    if(!p.repaired)return [2,'forge','繼續委託',c.task];
    if(!p.boss)return [3,'boss','挑戰'+c.boss,'依序破解辨識、分類和應用三道護盾。'];
    if(!p.expedition)return [4,'expedition','挑戰遠征徽章','五題中獨立答對四題，取得「'+c.badge+'」。'];
    if(selected<chapters.length-1)return [5,'chapter:'+(selected+1),'前往'+chapters[selected+1].title,'本章任務和遠征已完成。'];
    return [5,'hub:tower','前往試煉塔','本章已完成，試試跨章綜合挑戰。'];
  }
  function guide(){
    const c=chapter(),p=progress(),[n,,label,hint]=nextStep();
    return `<div class="adv-banner adv-guide ${painted.has(c.scene)?"eq-painted":""} ${p.boss?'restored':''}" style="background-image:url('${art(c.scene)}')">
      <div class="adv-kicker">第 ${c.number} 章　/　${ZONES.find(z=>z.key===c.zone).name}</div>
      <h2>${c.title}</h2>
      <div class="eq-steps" aria-label="本章完成 ${n} / 5 步">${['認證','巡邏','委託','關主','遠征'].map((name,i)=>`<span ${i===n?'aria-current="step"':''} class="${i<n?'cleared':''}">${i<n?'✓ ':''}${name}</span>`).join('')}</div>
      <p>${hint}</p><div class="eq-next">${button('guide',label+'　→',false,'primary')}
      ${p.boss&&!p.expedition&&selected<8?button('chapter:'+(selected+1),'前往下一章'):''}</div>
      <details><summary>章節故事 · 約 10–15 分鐘</summary><p>${p.boss?c.ending:c.story}</p></details></div>`;
  }
  function lessonButtons(m){
    if(!lesson.feedback.correct)return button('lesson-next','換個問法再試一次',false,'primary');
    if(!eligible(m))return button('lesson-next','下一題 · 分類認證',false,'primary');
    const [,,label]=nextStep();
    return button('guide',label+'　→',false,'primary')+button('lesson-next','繼續練習'+el(m.sym).zh);
  }
  function battleParty(){
    return `<div class="eq-switch" role="group" aria-label="選擇出戰夥伴">${members().map((m,i)=>
      `<button type="button" data-adv="member:${i}" aria-pressed="${run.member===i}" ${recruited(m.sym)?'':'disabled'}>
      ${image(m.art)}<span><b>${m.sym}</b><small>${m.role}</small></span></button>`).join('')}</div>`;
  }
  function chapterMap(){
    const done=chapters.filter(c=>chapterProgress(c).boss===true).length;
    const badges=chapters.filter(c=>chapterProgress(c).expedition===true).length;
    return `<div class="adv-campaign"><div class="adv-toolbar"><div><span class="adv-kicker">THE NINE KINGDOMS</span><h2>九國遠征・${done}/9 章通關</h2></div><span class="adv-chip">遠征徽章 ${badges}/9</span></div><div class="adv-chapters">${chapters.map((c,i)=>`<button type="button" class="adv-chapter ${selected===i?'selected':''} ${chapterProgress(c).boss?'done':''}" data-adv="chapter:${i}" aria-pressed="${selected===i}" ${unlocked(i)?'':`disabled title="先完成第 ${i} 章關主"`}>${image(c.item)}<span><small>CHAPTER ${String(i+1).padStart(2,'0')} ${chapterProgress(c).boss?'✓':''}</small><b>${c.title}</b><small>${unlocked(i)?chapterProgress(c).expedition?'徽章已收集':'可前往':`先完成第 ${i} 章關主`}</small></span></button>`).join('')}</div>${done===9?`<div class="adv-ending">${image('crown','九國星冠')}<div><h3>九國星圖完整點亮</h3><p>你完成了九章的關主與知識任務。各章遠征仍可重玩，集齊九枚徽章，完成全遠征認證。</p>${badges===9?'<b class="adv-success">✦ 九國全遠征認證達成</b>':''}</div></div>`:''}</div>`;
  }
  function node(id,n,title,desc,enabled,done,current,icon){return `<button type="button" class="adv-node ${done?'done':''} ${current?'current':''}" data-adv="${id}" ${enabled?'':'disabled'}>${image(icon)}<span><b>${done?'✓':n}　${title}</b><small>${desc}</small></span></button>`;}
  function render(){
    const c=chapter(),p=progress();root.style.setProperty('--adv-mint',c.color);
    if(panel==='study')return showStudy();if(panel)return showPanel();if(draft)return drawTeam();if(run){renderBattle();return;}if(lesson){renderLesson();return;}if(mission){renderMission();return;}
    if(result){root.innerHTML=`<div class="adv-card adv-result">${image(result.win?c.item:'hero',result.win?'完成挑戰':'勇者休息')}<h2>${result.title}</h2><p>${result.text}</p>${button('map','回到冒險地圖',false,'primary')}${result.win&&p.boss&&selected<8?button(`chapter:${selected+1}`,'前往下一章'):''}</div>`;return;}
    root.innerHTML=`${guide()}${chapterMap()}${outpost()}
    <div class="adv-layout"><div class="adv-card"><h3>第 ${c.number} 章・${c.title}</h3><div class="adv-route">
    ${node('learn:0','01','旅人營地','認識三位夥伴，完成辨識與分類認證',true,trained(),!trained(),'hero')}
    ${node('patrol','02',c.patrol,'預判敵方攻擊，練習本章戰鬥規則',trained(),p.patrol,trained()&&!p.patrol,c.scout)}
    ${node('forge','03',c.title,c.task,!!p.patrol,p.repaired,p.patrol&&!p.repaired,c.item)}
    ${node('boss','04',c.boss,'辨識 → 分類 → 應用，每階段至少一次獨立答對',!!p.repaired,p.boss,p.repaired&&!p.boss,c.enemy)}
    ${node('expedition','05',selected===0?'山谷遠征':'王國遠征',`五題至少獨立答對四題，取得「${c.badge}」徽章`,!!p.boss,p.expedition,false,'compass')}
    </div><p class="adv-rule">${c.ruleText}</p>${p.boss&&selected<8?button(`chapter:${selected+1}`,'前往下一章',false,'primary'):''}</div><aside class="adv-card"><h3>本章學習夥伴</h3>${party()}${caseLinks()}${reviewCard()}${lineup()}<p class="adv-muted">點擊夥伴可學習或補強熟練度。三位夥伴共享生命，每回合選一位行動。重複登場的元素保留認證與熟練度。</p><div class="adv-npc">${image('mentor','工坊導師')}<p>「先理解元素，再讓知識成為冒險的力量。」</p></div><p class="adv-muted">戰鬥技能是幻想設定，並非化學相剋。任務沿用元素圖鑑與配方資料。戰鬥切換分頁可繼續；重新整理會返回地圖，已取得的學習與任務進度保留。</p>${p.expedition?`<span class="adv-chip">✦ ${c.badge}認證</span>`:''}</aside></div>`;
  }
  function learn(i){
    if(members()[i]){
      const sym=members()[i].sym;
      cert(sym).met=true; // 只看介紹＝相遇；答對（certify）才算收服並進庫存
      if(rank(sym)===4&&!Number.isInteger(cert(sym).awakeDay))cert(sym).awakeDay=today();
      save();
    }
    if(!members()[i])return;
    const m=members()[i],a=cert(m.sym),type=!a.symbol?'symbol':!a.category?'category':(state.mastery[m.sym]||0)<TRIPLE_MASTERY?'symbol':'application';
    lesson={i,q:question(m.sym,type,Math.random()<.5),asked:false,feedback:null};render();
  }
  function options(q,feedback){
    return '<div class="adv-options">'+q.opts.map((o,i)=>{
      const marked=Number.isInteger(feedback?.index);
      const right=marked&&o===q.answer,wrong=marked&&!right&&i===feedback.index;
      return button('answer:'+i,(right?'✓ 正解 · ':wrong?'你的選擇 · ':'')+o,!!feedback,right?'eq-right':wrong?'eq-wrong':'');
    }).join('')+'</div>';
  }
  function renderLesson(){
    if(lesson.review||lesson.round!==undefined)return challengeView();
    const m=members()[lesson.i],e=el(m.sym),a=cert(m.sym);
    if(!lesson.asked){
      const what={symbol:'記住元素名稱和符號',category:'記住元素的分類',application:'讀完介紹，判斷生活中的用途或性質'}[lesson.q.type];
      root.innerHTML=`<div class="adv-card eq-study">
        <div class="adv-toolbar"><h3>旅人營地 · ${labels[types.indexOf(lesson.q.type)]}認證</h3>${button('map','返回地圖')}</div>
        <div class="eq-id" data-role="${m.skill}">${image(m.art,m.name)}<div><small>${m.name} · ${m.role}</small><h2>${e.zh} <em>${e.sym}</em></h2><b>${e.cat}</b></div></div>
        <p class="eq-tip">本題重點 · ${what}</p><p>${e.fact}</p>
        <p class="adv-muted">${a.symbol?'✓':'○'} 辨識　${a.category?'✓':'○'} 分類　${a.application?'✓':'○'} 應用</p>
        ${button('lesson-start','收起資料，開始挑戰',false,'primary')}
        ${legendReady(m.sym)?button('legend','挑戰傳說 · 三題全對'):''}
        <details><summary>${ranks[rank(m.sym)]} · 查看升階條件與技能</summary>${growth(m)}</details>
      </div>`;
      return;
    }
    root.innerHTML=`<div class="adv-card"><div class="adv-toolbar"><h3>${m.name}・知識認證</h3>${button('map','返回地圖')}</div><p class="adv-question">${lesson.q.text}</p>${options(lesson.q,lesson.feedback)}${lesson.feedback?`<div class="adv-feedback ${lesson.feedback.correct?"eq-flash":""} ${lesson.feedback.correct?'':'wrong'}" role="status">${lesson.feedback.text}</div>${lessonButtons(m)}`:''}</div>`;
  }
  function start(kind){
    const p=progress();if((kind==='patrol'&&!trained())||(kind==='boss'&&!p.repaired)||(kind==='expedition'&&!p.boss))return;
    const team=kind==='expedition'?chapter().team:formation();
    const j=journal(),slot=kind==='expedition'?-1:j.slot;
    const boost=i=>slot===i?relics[i][2]*j.gear[i]:0;
    result=null;run={kind,team,armor:boost(0),attackBuff:boost(2),equipped:relics[slot]?.[0],links:combos(team),used:[],linked:false,last:null,hp:100,enemy:kind==='boss'?120:60,max:kind==='boss'?120:60,energy:Math.min(3,boost(1)+(chapter().rule==='resonance'&&kind==='boss'?1:0)),turn:1,member:0,q:null,feedback:null,action:null,pending:[],rewarded:[],correct:0,independent:0,questions:0,proof:[false,false,false],streak:0,weakUntil:0,ultimate:false,exposedUntil:0,charged:false,finalPool:shuffle(Array.from(new Set(chapters.flatMap(c=>c.team.map(m=>m.sym)))))};render();
  }
  const phase=()=>run.kind==='boss'?Math.min(2,Math.floor((run.max-run.enemy)/40)):0;
  function intent(){const rule=chapter().rule;return run.turn%(rule==='rush'?2:3)===0?(rule==='charge'&&run.kind==='boss'?34:28):14;}
  function selectAction(action){
    if(!run||run.q||run.feedback)return;
    const m=members()[run.member],cost=m.skill==='synth'?1:2;
    if(action==='unique'){
      if(run.kind==='expedition'||run.used.includes(m.sym))return;
      run.used.push(m.sym);
    }
    if(/^link[0-9]+$/.test(action)){
      const r=run.links[Number(action.slice(4))];
      if(!r||run.kind==='expedition'||run.linked||run.energy<1)return;
      run.energy--;run.linked=true;run.action='link';run.combo=linkArt(r);
      run.q=linkQuestion(r);render();return;
    }
    if(action==='ultimate'){
      if(!run.ultimate||run.kind!=='boss')return;
      run.ultimate=false;
    }
    if(action==='synth'&&(!progress().repaired||run.energy<cost))return;
    if(action==='synth')run.energy-=cost;
    const ri=run.pending.findIndex(x=>x.due<=run.turn),retry=ri>=0?run.pending.splice(ri,1)[0]:null;
    const type=retry?retry.type:run.kind==='boss'?['symbol','category','application'][phase()]:run.kind==='expedition'?['symbol','category','application'][run.questions%3]:action==='guard'?'category':action==='synth'?'application':'symbol';
    const all=run.finalPool;
    const sym=retry?retry.sym:chapter().rule==='final'&&run.kind==='boss'?all[run.questions%all.length]:run.kind==='expedition'?members()[run.questions%3].sym:
      run.kind==='boss'?chapter().team[run.member].sym:m.sym;
    run.q=question(sym,type,!!retry||run.turn%2===0);run.q.retry=!!retry;run.action=action;render();
  }
  function renderBattle(){
    const c=chapter(),m=members()[run.member],boss=run.kind==='boss',exp=run.kind==='expedition',p=phase(),cost=m.skill==='synth'?1:2;
    const q=run.q,fb=run.feedback,heavy=intent()>=28;
    const title=exp?(selected===0?'山谷遠征':'王國遠征'):boss?c.boss:c.patrol;
    const stage=boss?['第一階段','第二階段','第三階段'][p]+' · '+labels[p]+'盾':exp?'複習 '+Math.min(5,run.questions+1)+'/5':c.patrol;
    const weak=Math.max(0,run.weakUntil-run.turn+1);
    const lead=boss?(run.proof[p]?'盾已破':'獨立答對'+labels[p]+'題破盾'):exp?'獨立答對 4 題獲徽章':'答對出招，答錯仍會受傷';
    const tip=heavy?'重擊將至，守護者防護可完全抵擋。':boss?opportunity()[0]:exp?'使用觀察不計入獨立答對。':'普攻累積能量，觀察可看線索。';
    const controls=`<div class="adv-actions">${button('action:attack',`普通攻擊<small>${m.skill==='strike'?25:20} 基礎傷害 · 能量 +1</small>`)}${button('action:guard',`防護反擊<small>10 傷害 · ${m.skill==='guard'?'完全擋下攻擊':'擋下 20 傷害'}</small>`)}${button('action:observe','觀察<small>看線索 · 不計認證</small>')}${button('action:synth',`${selected===0?'合成技':'共鳴技'}<small>${c.rule==='resonance'&&boss?40:30} 傷害 · 消耗 ${cost} 能量${progress().repaired?'':' · 委託後解鎖'}</small>`,!progress().repaired||run.energy<cost)}${specialActions(m)}${run.ultimate?button('action:ultimate','★ 覺醒必殺<small>40 傷害 · 完全防禦 · 答對生效</small>',false,'primary'):''}</div>`;
    root.innerHTML=`<div class="eq-fight"><div class="adv-toolbar"><h2>${title}</h2>${button('retreat','撤回營地')}</div>
    <div class="eq-field"><div class="eq-stage">
    <div class="adv-arena eq-scene-${c.id} ${painted.has(c.scene)?"eq-painted":""} ${fb?.guard?"eq-protected":""} ${fb?.correct&&["link","ultimate","synth"].includes(run.action)?"eq-combo-cast":""} ${boss?`eq-phase-${p}`:''} ${fb?(fb.correct?'eq-strike':'eq-hit'):''}" style="--scene:url('${art(c.scene)}')">
      ${fb?.damage?`<span aria-hidden="true" class="eq-pop dealt">−${fb.damage}</span>`:""}
      ${fb?.hit?`<span aria-hidden="true" class="eq-pop taken">−${fb.hit}</span>`:fb?.guard?'<span aria-hidden="true" class="eq-pop block">防護成功</span>':""}
      ${fb?.fx?`<span class="eq-burst" role="status">${fb.fx}</span>`:''}
      <div class="eq-ally" data-role="${m.skill}"><div class="eq-portrait">${image(m.art,m.name)}<span>${m.sym}</span></div><b>${m.name}</b><p>隊伍生命 ${run.hp}/100</p><progress class="adv-hp" max="100" value="${run.hp}" aria-label="隊伍生命"></progress></div>
      <div class="eq-foe"><div class="eq-portrait">${image(boss?c.enemy:c.scout,title)}${boss?`<span class="eq-seal">${image(c.item)}</span>`:''}</div><b>${stage}</b><p>${exp?`獨立答對 ${run.independent} 題`:`敵方生命 ${run.enemy}/${run.max}`}</p>
      <progress class="adv-hp" max="${exp?5:run.max}" value="${exp?run.independent:run.enemy}" aria-label="${exp?'獨立答對題數':'敵方生命'}"></progress></div>
    </div>
    <div class="adv-intent ${heavy?'eq-danger':''}"><span>第 ${run.turn} 回合</span><b>${heavy?'蓄力重擊':'普通攻擊'} · ${intent()} 傷害</b><span>能量 ${run.energy}/3</span></div>
    ${!fb?`<div class="eq-readout"><b>${lead}</b>${weak?'弱點 ×1.5 · '+weak+' 回合':''}${exp?'':`<span>連擊 ×${run.streak}</span>`}</div>`:''}
    </div>
    <div class="eq-deck">
    ${q?`<p class="adv-question">${q.retry?'✦ 逆轉機會：':''}${q.text}</p>
      ${run.action==='observe'&&!fb?`<div class="adv-feedback">觀察線索：${q.explain}<br>協助作答不增加熟練度或認證。</div>`:''}
      ${fb?`<div class="adv-feedback ${fb.correct?'':'wrong'}" role="status">${fb.text}</div>
        ${button('continue',fb.ended?'查看結果':'準備下一回合　→',false,'primary')}`:options(q,null)}`:
      `${battleParty()}<p class="eq-tip">${tip}</p>${controls}`}
    </div></div>
    <div class="eq-help">${boss?`<p>本階段獨立認證：${run.proof[p]?'已達成':'尚未達成'}。${!q&&heavy?opportunity()[0]:''}</p>`:''}
    ${run.pending.length?'<p>錯題已加入後續逆轉挑戰</p>':''}
    <details><summary>戰術說明 · ${m.role}${run.equipped?' · '+run.equipped:''}</summary>
      <p>${m.perk}${power(m)?' · '+skillText(m):''}。${c.ruleText}</p>
      ${boss&&c.rule!=='final'?`<p>三個站位依序考 ${c.team.map(x=>x.sym).join('、')}，更換出戰者仍考本章元素。</p>`:''}
      ${exp?'':`<p>連擊達 2 起傷害 +10%，達 3 時能量 +1。${boss?'5 連擊開啟必殺。':''}專屬技每人一次，連攜全隊一次，選用即消耗。</p>`}
      <p>逆轉題獨立答對回復 12 生命，每項知識每場一次。戰鬥技能是幻想設定。重整會返回地圖，切換分頁可以續戰。</p>
    </details></div></div>`;
  }
  function answer(index){
    if(drill){
      if(drill.feedback||!drill.q.opts[index])return;
      const q=drill.q;
      drill.feedback={ok:q.opts[index]===q.answer,index};
      track(q,index);render();return;
    }
    if(trial)return trialAnswer(index);
    if(lesson){if(!lesson.asked||lesson.feedback)return;const q=lesson.q,correct=q.opts[index]===q.answer;track(q,index);if(lesson.review||lesson.round!==undefined)return challengeAnswer(q,correct,index);
      const before=rank(q.sym);if(correct)certify(q);else remember(q);
      lesson.feedback={correct,text:`${rank(q.sym)>before?'★ 升階 · '+ranks[rank(q.sym)]+'！':''}${correct?'認證成功！':'已加入錯題復仇。'} ${why(q,index)}`};render();return;}
    if(mission){answerMission(index);return;}
    if(!run||!run.q||run.feedback)return;
    const q=run.q,prior=q.sym?rank(q.sym):0,correct=q.opts[index]===q.answer,m=members()[run.member],assisted=run.action==='observe',c=chapter(),boss=run.kind==='boss',currentPhase=phase();
    track(q,index,assisted);
    let damage=0,blocked=0,heal=0,bonus='';
    const weak=run.turn<=run.weakUntil;
    if(correct){
      if(!assisted&&q.type!=='link'){certify(q);run.independent++;if(boss&&!run.proof[currentPhase]&&q.type===types[currentPhase]){
        run.proof[currentPhase]=true;
        run.weakUntil=run.turn+2;
        bonus+='破盾！接下來兩回合獨立答對傷害 ×1.5。';
      }}
      run.correct++;run.streak=assisted?0:run.streak+1;
      damage=run.action==='synth'?(c.rule==='resonance'&&boss?40:30):run.action==='attack'?20+(m.skill==='strike'?5:0):10;
      if(run.action==='attack')run.energy=Math.min(3,run.energy+1);
      if(run.action==='guard'){
        blocked=m.skill==='guard'?intent():20;
        if(c.rule==='rush'){run.energy=Math.min(3,run.energy+1);bonus+='防護蓄能 +1。';}
        if(c.rule==='rest'){const n=Math.min(6,100-run.hp);run.hp+=n;heal+=n;if(n)bonus+=`其中休整回復 ${n} 生命。`;}
        if(c.rule==='armor'&&boss){run.exposedUntil=run.turn+2;bonus+='岩甲已擊碎兩回合。';}
      }
      if(!assisted&&run.kind!=='expedition'){
        const special=run.action==='unique'?arts[m.sym]:run.action==='link'?run.combo:null;
        const event=boss?opportunity():null;
        if(special)damage=special[1];
        if(event?.[1]){
          damage+=event[2];
          if(c.rule==='charge')run.charged=false;
        }
        for(const effect of [special,event?.[1]?event.slice(1):null]){
          if(!effect)continue;
          const gain=Math.min(effect[3],100-run.hp);
          heal+=gain;run.hp+=gain;blocked+=effect[2];run.energy=Math.min(3,run.energy+effect[4]);
          bonus+=(effect===special?special[0]:event[0].split(' · ')[0])+'發動！';
        }
      }
      if(c.rule==='armor'&&boss&&run.turn>run.exposedUntil){damage=Math.max(1,damage-8);bonus+='岩甲減少 8 傷害。';}
      if(c.rule==='mirror'&&boss&&run.turn%2===0&&run.action==='attack'){damage=Math.floor(damage/2);bonus+='稜鏡使普通攻擊減半。';}
      if(c.rule==='flow'&&run.streak>0&&run.streak%2===0){damage+=10;bonus+='知識連擊 +10 傷害。';}
      if(c.rule==='charge'&&run.charged&&run.action==='attack'){damage+=10;run.charged=false;bonus+='防護蓄勢 +10 傷害。';}
      if(c.rule==='charge'&&run.action==='guard')run.charged=true;
      if(!assisted&&run.kind!=='expedition'){
        const n=power(m);
        if(run.action==='ultimate'){damage=40;blocked=intent();bonus+='★ 覺醒必殺！';}
        if(run.action==='attack')damage+=run.attackBuff+(m.skill==='strike'?2*n:0);
        if(m.skill==='synth'&&run.action==='synth')damage+=3*n;
        if(m.skill==='guard'&&run.action==='guard'){
          const gain=Math.min(100-run.hp,3*n);run.hp+=gain;heal+=gain;
        }
        if(run.streak>=2)damage=Math.round(damage*1.1);
        if(run.streak===3)run.energy=Math.min(3,run.energy+1);
        if(run.streak===5&&boss){run.ultimate=true;bonus+='覺醒必殺已就緒！';}
        if(weak)damage=Math.round(damage*1.5);
      }
      const key=q.sym+q.type;
      if(q.retry&&!assisted&&!run.rewarded.includes(key)){const n=Math.min(12,100-run.hp);heal+=n;run.hp+=n;run.rewarded.push(key);bonus+='逆轉成功。';}
      if(run.kind!=='expedition'){
        const floor=boss?Math.max(0,80-currentPhase*40)+(run.proof[currentPhase]?0:1):0;
        const old=run.enemy;run.enemy=Math.max(floor,run.enemy-damage);damage=old-run.enemy;
        if(boss&&!run.proof[currentPhase]&&run.enemy===floor)bonus+='需要本階段獨立答對，才能解除最後一道封印。';
      }
    }else{
      run.streak=Math.max(0,run.streak-2);
      if(q.type!=='link'){bumpErrorType(q.sym,q.type==='application'?'equation':q.type);remember(q);}
    }
    if(q.type!=='link'&&(!correct||(q.retry&&assisted)))if(!run.pending.some(x=>x.sym===q.sym&&x.type===q.type))run.pending.push({sym:q.sym,type:q.type,due:run.turn+3});
    run.questions++;
    const won=run.kind==='expedition'?run.questions>=5&&run.independent>=4:run.enemy<=0;
    const hit=won?0:Math.max(0,intent()-blocked-run.armor);run.hp=Math.max(0,run.hp-hit);
    const ended=won||run.hp===0||(run.kind==='expedition'&&run.questions>=5);
    const fx=correct&&!assisted?(run.action==='ultimate'?'覺醒必殺':bonus.includes('破盾！')?'護盾擊破':''):'';
    const upgrade=q.sym&&rank(q.sym)>prior?el(q.sym).zh+' · '+ranks[rank(q.sym)]:'';
    run.feedback={correct,ended,won,damage,hit,guard:blocked>0&&correct,fx:[fx,upgrade].filter(Boolean).join(' / '),text:`${correct?'答對了！':'這次沒有成功。'} ${why(q,index)} ${correct?(run.kind==='expedition'?(assisted?'本題協助完成。':'本題獨立完成。'):`造成 ${damage} 傷害。${assisted?'本題為協助完成。':''}`):q.type==='link'?'連攜失敗，本場已消耗連攜機會。':'已加入錯題復仇，三回合後可在本場逆轉。'} ${hit?`隊伍受到 ${hit} 傷害。`:'這回合沒有受到傷害。'} ${heal?`回復 ${heal} 生命。`:''} ${bonus}`};render();
  }
  function finish(){
    const p=progress(),win=run.feedback.won,kind=run.kind,c=chapter();let reward=0;
    if(win){const flag=kind==='patrol'?'patrol':kind==='boss'?'boss':'expedition';if(p[flag]!==true){p[flag]=true;reward=kind==='boss'?5:2;state.crystals+=reward;}save();}
    result={win,title:win?(kind==='boss'?(selected===0?'工坊重新亮起！':c.ending):kind==='expedition'?`${c.badge}認證！`:`${c.patrol}已打通！`):'回營地整備，再出發',text:win?`${reward?`首次完成，獲得 ${reward} 顆結晶。`:'複習完成，學習成果已保留。'} ${kind==='boss'?(selected===8?'九章主線全部完成！回地圖查看九國星冠。':`本章遠征與第 ${c.number+1} 章已開放。`):kind==='patrol'?`前往${c.title}，完成「${c.task}」。`:'徽章已記入九國星圖。'}`:`${kind==='expedition'?'遠征需五題至少獨立答對四題。':''}熟練度與認證保留；可以先回營地閱讀介紹，再來挑戰。`};run=null;render();
  }
  function missionIndex(){return progress().repaired?chapter().mission.length:Math.min(chapter().mission.length-1,toNonNegInt(progress().missionStep));}
  function openMission(){if(!progress().patrol)return;const n=missionIndex();mission={step:n,q:n<chapter().mission.length?{...chapter().mission[n],opts:shuffle(chapter().mission[n].opts)}:null,feedback:null,correct:false};render();}
  function renderMission(){
    const c=chapter(),r=recipe(),crafted=r?!!state.crafted[r.product]:true;
    const short=r?tripleShortfall(r):[],missing=r?r.r.filter(s=>!state.inventory[s]):[];
    const ready=r?recipeReady(r)&&missing.length===0:true;
    const explanation=r?(r.type==='alloy'?'這是遊戲中的製造抽象。合金配比與製程有差異，不代表把材料放在一起就會自動形成。':'這是虛擬配方學習，元素卡片代表組成，不是可自行照做的實驗步驟。'):'本章以圖鑑與觀察記錄判讀完成，不需要合成物或實體操作。';
    root.innerHTML=`<div class="adv-card"><div class="adv-toolbar"><h2>${c.title}</h2>${button('map','返回地圖')}</div><div class="adv-forge">${image(c.item,c.task)}<div><h3>${c.task}</h3><p>${c.story}</p>${r?`<p class="adv-muted">配方：${r.name} · ${r.r.join(' + ')}${r.r.length===3?' · 材料熟練度各達 2/5':''}</p>`:'<p class="adv-muted">依序回答觀察判斷與證據，完成研究委託。</p>'}</div></div>${members().map((m,i)=>button(`learn:${i}`,`${el(m.sym).zh} ${m.sym} · 熟練度 ${state.mastery[m.sym]||0}/5`)).join(' ')}
    ${!crafted?`<p>${short.length?'還需要補強：'+short.map(s=>el(s).zh).join('、'):missing.length?'還需要認識材料：'+missing.join('、'):'材料已準備好。'}</p>${button('craft-magnet',selected===0?'製作磁鐵':'完成虛擬配方',!ready,'primary')}`:progress().repaired?`<div class="adv-feedback" role="status">✓ 本章委託已完成，${c.boss}的道路已開放。${mission.feedback?`<p>${mission.feedback}</p>`:""}</div>${button('map','前往核心試煉',false,'primary')}`:`<p class="adv-success">${r?'✓ 產物已收錄合成圖鑑':'研究記錄已開啟'} · 判讀 ${mission.step+1}/${c.mission.length}</p><p class="adv-question">${mission.q.text}</p>${options(mission.q,mission.feedback)}${mission.feedback?`<div class="adv-feedback ${mission.correct?'':'wrong'}" role="status">${mission.feedback}</div>${button('mission-next',mission.correct?'繼續下一份記錄':'換個順序重新判斷',false,'primary')}`:''}`}
    <p class="adv-muted">${explanation}</p></div>`;
  }
  function answerMission(index){
    const r=recipe();if((r&&!state.crafted[r.product])||mission.feedback||!mission.q||progress().repaired)return;
    track(mission.q,index);
    const correct=mission.q.opts[index]===mission.q.answer;mission.correct=correct;
    if(correct){progress().missionStep=mission.step+1;if(progress().missionStep>=chapter().mission.length)progress().repaired=true;certify(mission.q);}
    if(!correct)remember(mission.q);
    mission.feedback=(correct?'證據判斷正確。':'先閱讀解析再試一次。')+why(mission.q,index);render();
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('[data-adv]');if(!b||b.disabled)return;let [cmd,arg]=b.dataset.adv.split(':');
    if(cmd==='guide'){
      const target=nextStep()[1];
      resetScreen();[cmd,arg]=target.split(':');
    }
    if(['report','case','redo','repeat'].includes(cmd))studyAction(cmd,arg);
    else if(['hub','title','wear','improve','boon','chest','climb','advance','leave-trial','assist','explore'].includes(cmd))hubAction(cmd,arg);
    else if(cmd==='chapter')selectChapter(Number(arg));
    else if(cmd==='map'||cmd==='retreat'){resetScreen();render();}
    else if(['edit-team','pick','default-team','save-team'].includes(cmd))editTeam(cmd,arg);
    else if(cmd==='learn'){if(run)return;mission=null;result=null;learn(Number(arg));}
    else if(cmd==='review'&&!run)startReview();
    else if(cmd==='legend'&&lesson&&!lesson.asked&&legendReady(lesson.q.sym)){
      lesson={round:0,asked:true,q:question(lesson.q.sym,types[0],true)};render();
    }
    else if(cmd==='legend-next'&&lesson?.feedback?.correct&&lesson.round<2){
      lesson.q=question(lesson.q.sym,types[++lesson.round],true);lesson.feedback=null;render();
    }
    else if(cmd==='lesson-start'&&lesson){lesson.asked=true;render();}
    else if(cmd==='lesson-next'&&lesson&&lesson.feedback){if(lesson.feedback.correct)learn(lesson.i);else{lesson.q=question(members()[lesson.i].sym,lesson.q.type,true);lesson.feedback=null;render();}}
    else if(cmd==='member'&&run&&!run.q&&!run.feedback&&members()[Number(arg)]){run.member=Number(arg);render();}
    else if(cmd==='action')selectAction(arg);
    else if(cmd==='answer')answer(Number(arg));
    else if(cmd==='continue'&&run&&run.feedback){if(run.feedback.ended)finish();else{run.last=run.member;run.turn++;run.q=null;run.feedback=null;render();}}
    else if(['patrol','boss','expedition'].includes(cmd))start(cmd);
    else if(cmd==='forge'||cmd==='mission-next')openMission();
    else if(cmd==='craft-magnet'){
      const r=recipe();if(!progress().patrol||!r||!recipeReady(r)||r.r.some(s=>!state.inventory[s])||state.crafted[r.product])return;
      state.crafted[r.product]=true;save();render();
    }
    if(cmd==='edit-team'||cmd==='pick'){
      if(cmd==='edit-team'){root.scrollIntoView?.({block:'start'});return;}
      root.querySelector('[data-adv="pick:'+arg+'"]')?.focus({preventScroll:true});return;
    }
    if(cmd==='member'){
      root.querySelector('[data-adv="member:'+arg+'"]')?.focus({preventScroll:true});return;
    }
    if(!['wear','improve','title','chest','assist','boon','default-team'].includes(cmd)){
      root.scrollIntoView?.({block:'start'});
    }
    if(cmd==='chapter'||cmd==='map'||cmd==='retreat'){
      alignChapter();
    }
    const focus=root.querySelector('[role="status"]')||root.querySelector('.adv-question')||root.querySelector('h2,h3');if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
  });
  function alignChapter(){
    const item=root.querySelector('.adv-chapter.selected');
    if(item){
      const list=item.parentElement;
      list.scrollLeft=item.offsetLeft-list.offsetLeft-(list.clientWidth-item.offsetWidth)/2;
    }
  }
  // Keep the active encounter visible when rotating a phone or crossing the two-column breakpoint.
  if(typeof window!=='undefined'){
    let width=window.innerWidth;
    window.addEventListener('resize',()=>{
      if(width===window.innerWidth)return;
      width=window.innerWidth;
      if(run&&root.getClientRects().length&&root.getBoundingClientRect().top<0)root.scrollIntoView({block:'start'});
    });
  }
  const previousSwitch=switchTab;switchTab=function(name){previousSwitch(name);if(name==='adventure'){
    render();
    if(run||lesson||panel||draft||mission||result)root.scrollIntoView?.({block:'start'});
    else alignChapter();
  }};render();
})();
