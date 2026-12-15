// Ephemeral cues belong to a single screen. No free text leaves the input.
const Study=(()=>{
  let turn=null,release=null,exposed=[];
  function begin(id){
    release?.(true);
    turn=id?{id,mode:id[0],hints:0,words:[],factor:1}:null;
    if(id&&/^[rp]:/.test(id)){
      const rows=Object.entries(S.cards).filter(([k])=>k[0]===id[0]).flatMap(([,c])=>c.trace||[]);
      turn.factor=Adaptive.calibrate(rows).factor;
    }
  }
  function medium(id,r,hand){
    const i=Adaptive.medium(S.cards[id],MEDIA.length,r);
    if(turn?.id===id&&!turn.graded){turn.media=i;turn.hand=hand;}
    return MEDIA[i];
  }
  function ticket(){if(turn&&!turn.graded){turn.media=11;turn.hand='';}}
  function answer(id,suggestion){
    if(turn?.id===id&&!turn.graded){turn.ok=suggestion>=2;turn.graded=true;}
  }
  function mistake(x){
    if(turn&&!turn.graded&&WMAP[x]&&x!==turn.id.slice(2))turn.wrong??=x;
  }
  function help(bit){if(turn&&!turn.graded)turn.hints|=bit;}
  function show(id,mode,words=[]){
    if(turn?.id!==id||turn.graded)begin(id);
    turn.mode=mode;turn.words=words;
  }
  function remember(id,old,g){
    if(turn?.id!==id)return;
    const c=S.cards[id];
    Adaptive.record(c,old,{...turn,ok:turn.ok??(g>=2)});
    Progress.trimTrace(S);
    expose(turn.words);
  }
  function expose(words){exposed=[new Set(words),...exposed.slice(0,1)];}
  function clear(id){return !exposed.some(set=>set.has(id.slice(2)));}
  function factor(id){return turn?.id===id&&!turn.hints?turn.factor:1;}
  function revealChoices(el,id){
    release?.(true);
    const panel=el.querySelector('#mch,#hst'),c=S.cards[id];
    if(!panel||!c?.reps||c.lapses&&c.reps===1||SESSION||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    // The existing card transition runs concurrently. Reserve layout from the start.
    const delay=4000;
    panel.dataset.prompt=tr('Voir les choix','Show choices');
    panel.style.setProperty('--think-time',delay+'ms');
    panel.classList.add('thinking');
    const skip=e=>{
      const shortcut=e.type==='keydown'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
        (KEYMAP[e.key]!=null||e.key===' '||e.key==='Enter');
      if(shortcut||(e.type==='click'&&panel.contains(e.target))){
        e.preventDefault();e.stopImmediatePropagation();
      }
      finish(true);
    };
    const finish=instant=>{
      clearTimeout(timer);
      el.removeEventListener('click',skip,true);
      document.removeEventListener('keydown',skip,true);
      el.removeEventListener('focusin',skip,true);
      panel.classList.remove('thinking');
      delete panel.dataset.prompt;
      panel.style.removeProperty('--think-time');
      if(!instant&&panel.isConnected)panel.animate([{opacity:0,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:140,easing:'ease-out'});
      release=null;
    };
    const timer=setTimeout(()=>finish(false),delay);
    release=finish;
    el.addEventListener('click',skip,true);
    el.addEventListener('focusin',skip,true);
    document.addEventListener('keydown',skip,true);
  }
  function reading(w,input,res,note){
    if(!input.trim()||input.length>120)return '';
    if(note){
      return '<p class="ink-note">'+(w[0]==='ビール'?tr('ビル désigne un immeuble. Dans ビール, le trait ー prolonge le i.','ビル means building. In ビール, ー lengthens the i sound.'):tr('Écoute la voyelle longue dans ','Listen for the long vowel in ')+esc(toRomaji(w[1]))+'.')+'</p>';
    }
    if(res)return '';
    const matches=WORDS.filter(x=>x[0]!==w[0]&&checkAnswer(input,x[0],x[1])===true);
    if(matches.length===1){mistake(matches[0][0]);return confusion(w[0],matches[0][0]);}
    const typed=toHira(input.trim()),rd=toHira(w[1]);
    if(rd.includes('っ')&&(typed===rd.replace('っ','')||normRo(input)===normRo(romaji1(rd.replace('っ','')))))
      return '<p class="ink-note">'+tr('Le petit っ marque une brève pause avant la consonne suivante.','Small っ marks a brief pause before the next consonant.')+'</p>';
    const small='ゃゅょぁぃぅぇぉ';
    for(const ch of small)if(rd.includes(ch)&&typed===rd.replace(ch,String.fromCharCode(ch.charCodeAt(0)+1)))
      return '<p class="ink-note">'+tr('Observe la taille du kana dans ','Notice the small kana in ')+esc(w[1])+' · '+esc(toRomaji(w[1]))+'</p>';
    return '';
  }
  function stamp(key=turn?.id.slice(2)){
    if(!turn?.ok||turn.hints||!key||!['r','p','order','k','m','hunt'].includes(turn.mode))return '';
    const scores=Adaptive.pairs(S.cards,key);
    return [...scores.values()].some(n=>n>=1.2)?'<span class="ink-seal" lang="ja">正</span>':'';
  }
  return {begin,medium,ticket,answer,help,show,remember,expose,clear,factor,revealChoices,reading,mistake,stamp};
})();
document.addEventListener('click',e=>{
  if(!e.target.closest('#card'))return;
  if(e.target.closest('#rprint'))Study.help(1);
  if(e.target.closest('#rwatch,#worder'))Study.help(2);
  if(e.target.closest('#whint'))Study.help(4);
  if(e.target.closest('[data-say]'))Study.help(8);
  if(e.target.closest('#ragain'))Study.help(16);
},true);
document.addEventListener('focusin',e=>{if(e.target.closest('#card details,#card .answer button,#card .confusion'))cancelAuto();});
