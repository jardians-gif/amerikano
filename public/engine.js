/* Amerikano kural motoru. Hem sunucu (Node) hem tarayıcı kullanır. */
(function(root){
"use strict";
const SUITS=['S','H','C','D'];
const SUIT_SYM={S:'♠',H:'♥',D:'♦',C:'♣'};
const RANK_LBL=r=>({1:'A',11:'J',12:'Q',13:'K',14:'A'}[r]||String(r));
const set3={t:'set',n:3}, run3={t:'run',n:3}, set4={t:'set',n:4}, run4={t:'run',n:4};
const TASKS=[
  {name:"1 adet 3'lü küt + 1 adet 3'lü seri", req:[set3,run3]},
  {name:"2 adet 3'lü küt", req:[set3,set3]},
  {name:"2 adet 3'lü seri", req:[run3,run3]},
  {name:"1 adet 3'lü küt + 1 adet 3'lü seri", req:[set3,run3]},
  {name:"1 adet 4'lü küt (kare)", req:[set4]},
  {name:"1 adet 4'lü seri", req:[run4]},
  {name:"2 adet 4'lü küt", req:[set4,set4]},
  {name:"2 adet 4'lü seri", req:[run4,run4]},
  {name:"1 adet 4'lü küt + 1 adet 4'lü seri", req:[set4,run4]},
  {name:"1 adet 5'li seri", req:[{t:'run',n:5}]},
  {name:"Final: elden bitme", req:null, final:true},
];
const BOT_NAMES=['Ayşe','Mehmet','Zeynep','Can','Elif','Burak','Deniz','Selin'];

const pts=c=>c.j?25:(c.r===1?11:(c.r>=11?10:c.r));
const sumPts=h=>h.reduce((a,c)=>a+pts(c),0);
const jc=g=>g.filter(c=>c.j).length;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function combos(arr,k){const out=[];(function rec(s,cur){if(cur.length===k){out.push(cur.slice());return}for(let i=s;i<arr.length;i++){cur.push(arr[i]);rec(i+1,cur);cur.pop()}})(0,[]);return out}
const cardName=c=>c.j?'Joker':RANK_LBL(c.r)+SUIT_SYM[c.s];
function buildDeck(decks,jokers){let id=0;const d=[];for(let k=0;k<decks;k++)for(const s of SUITS)for(let r=1;r<=13;r++)d.push({id:id++,r,s,j:false});for(let k=0;k<jokers;k++)d.push({id:id++,r:0,s:null,j:true});return shuffle(d)}

/* ---------- Gruplar ---------- */
function asSet(cards,minN=3){
  const real=cards.filter(c=>!c.j), jk=cards.filter(c=>c.j);
  if(cards.length<minN||cards.length>4||real.length<2) return null;
  const r=real[0].r; if(real.some(c=>c.r!==r)) return null;
  if(new Set(real.map(c=>c.s)).size!==real.length) return null;
  return {type:'set',rank:r,items:[...real.map(c=>({c,r,s:c.s})),...jk.map(c=>({c,r,s:null}))]};
}
function asRun(cards,minN=3){
  const real=cards.filter(c=>!c.j), jk=cards.filter(c=>c.j);
  if(cards.length<minN||real.length<2||cards.length>14) return null;
  const s=real[0].s; if(real.some(c=>c.s!==s)) return null;
  for(const aceHigh of [false,true]){
    if(aceHigh&&!real.some(c=>c.r===1)) continue;
    const m=real.map(c=>({c,r:(c.r===1&&aceHigh)?14:c.r})).sort((a,b)=>a.r-b.r);
    if(m.some((x,i)=>i&&x.r===m[i-1].r)) return null;
    let lo=m[0].r, hi=m[m.length-1].r;
    const gaps=hi-lo+1-m.length; if(gaps>jk.length) continue;
    let extra=jk.length-gaps;
    while(extra>0&&hi<14){hi++;extra--} while(extra>0&&lo>1){lo--;extra--}
    if(extra>0) continue;
    const byR=new Map(m.map(x=>[x.r,x.c])); const items=[]; let ji=0;
    for(let r=lo;r<=hi;r++) items.push(byR.has(r)?{c:byR.get(r),r,s}:{c:jk[ji++],r,s});
    return {type:'run',suit:s,items};
  }
  return null;
}
const asAny=(cards,minN=3)=>asSet(cards,minN)||asRun(cards,minN);
function tryAdd(meld,card){
  const it=meld.items;
  if(meld.type==='set'){
    if(it.length>=4) return null;
    if(card.j) return [...it,{c:card,r:meld.rank,s:null}];
    if(card.r!==meld.rank) return null;
    if(it.some(x=>!x.c.j&&x.c.s===card.s)) return null;
    return [...it,{c:card,r:meld.rank,s:card.s}];
  }
  const lo=it[0].r, hi=it[it.length-1].r, s=meld.suit;
  if(card.j){ if(hi<14) return [...it,{c:card,r:hi+1,s}]; if(lo>1) return [{c:card,r:lo-1,s},...it]; return null; }
  if(card.s!==s) return null;
  for(const r of (card.r===1?[1,14]:[card.r])){
    if(r===hi+1) return [...it,{c:card,r,s}];
    if(r===lo-1) return [{c:card,r,s},...it];
  }
  return null;
}
function genGroups(avail,t,n,allowJ){
  const jokers=avail.filter(c=>c.j), real=avail.filter(c=>!c.j);
  const maxJ=allowJ?Math.min(jokers.length,n-2):0; const out=[];
  if(t==='set'){
    const by={}; for(const c of real){(by[c.r]??={}); by[c.r][c.s]??=c;}
    for(const r in by){const cs=Object.values(by[r]);
      for(let k=0;k<=maxJ;k++){const need=n-k; if(need<2||need>cs.length) continue;
        for(const cb of combos(cs,need)) out.push({jk:k,pts:sumPts(cb),cards:[...cb,...jokers.slice(0,k)]});}}
  } else {
    const map={}; for(const c of real) map[c.s+':'+c.r]??=c;
    for(const s of SUITS) for(let st=1;st+n-1<=14;st++){
      const cards=[]; let miss=0;
      for(let r=st;r<st+n;r++){const c=map[s+':'+(r===14?1:r)]; if(c&&!cards.includes(c)) cards.push(c); else miss++;}
      if(miss<=maxJ&&cards.length>=2) out.push({jk:miss,pts:sumPts(cards),cards:[...cards,...jokers.slice(0,miss)]});
    }
  }
  return out.sort((a,b)=>a.jk-b.jk||b.pts-a.pts);
}
function findTask(hand,reqs,allowJ){
  let nodes=0;
  function rec(i,avail){
    if(i===reqs.length) return [];
    if(++nodes>20000) return null;
    for(const g of genGroups(avail,reqs[i].t,reqs[i].n,allowJ)){
      const ids=new Set(g.cards.map(c=>c.id));
      const rest=rec(i+1,avail.filter(c=>!ids.has(c.id)));
      if(rest) return [{t:reqs[i].t,n:reqs[i].n,cards:g.cards},...rest];
    }
    return null;
  }
  return rec(0,hand);
}
function groupsWith(c,others,jokers){
  const out=[];
  const bySuit={}; for(const o of others) if(o.r===c.r&&o.s!==c.s&&!bySuit[o.s]) bySuit[o.s]=o;
  const cs=Object.values(bySuit);
  for(let size=3;size<=4;size++) for(let k=0;k<=Math.min(jokers.length,size-2);k++){
    const need=size-1-k; if(need<1||need>cs.length) continue;
    for(const cb of combos(cs,need)) out.push([c,...cb,...jokers.slice(0,k)]);
  }
  for(const cr of (c.r===1?[1,14]:[c.r]))
    for(let lo=Math.max(1,cr-12);lo<=cr;lo++)
      for(let hi=Math.max(lo+2,cr);hi<=Math.min(14,lo+12);hi++){
        const g=[c], used=new Set([c.id]); let miss=0;
        for(let r=lo;r<=hi;r++){ if(r===cr) continue; const rr=r===14?1:r;
          const o=others.find(x=>x.s===c.s&&x.r===rr&&!used.has(x.id));
          if(o){g.push(o);used.add(o.id)} else if(++miss>jokers.length) break; }
        if(miss>jokers.length||g.length<2) continue;
        out.push([...g,...jokers.slice(0,miss)]);
      }
  return out.sort((a,b)=>jc(a)-jc(b)||b.length-a.length);
}
function findPartition(cards){
  let nodes=0;
  const real=cards.filter(c=>!c.j).sort((a,b)=>a.s.localeCompare(b.s)||a.r-b.r), jk=cards.filter(c=>c.j);
  function rec(rl,jl){
    if(++nodes>40000) return null;
    if(!rl.length) return jl.length?null:[];
    const c=rl[0], others=rl.slice(1);
    for(const g of groupsWith(c,others,jl)){
      const ids=new Set(g.map(x=>x.id));
      const res=rec(others.filter(x=>!ids.has(x.id)),jl.filter(x=>!ids.has(x.id)));
      if(res) return [g,...res];
    }
    return null;
  }
  if(!cards.length) return null;
  return rec(real,jk);
}

/* ---------- Oyun durumu (sunucuda çalışır) ---------- */
const task=S=>TASKS[S.handIdx];
const isFinal=S=>!!task(S).final;
const allowJTask=S=>S.handIdx>=4;
const allowJIsle=S=>!!S.cfg.jokerIsle||S.handIdx>=4;
const canMeldNow=S=>S.turnsTaken>=S.players.length;
const canLayNew=(S,p)=>!isFinal(S)&&p.opened&&S.turnsTaken>p.openedAt;
const isAI=p=>p.bot||p.takeover;
function log(S,t){S.log.unshift(t); if(S.log.length>60) S.log.length=60;}

function newGame(cfg,players){
  const S={cfg,players:players.map(p=>({name:p.name,token:p.token||null,bot:!!p.bot,takeover:false,scores:[],hand:[],opened:false,openedAt:-1})),
    handIdx:cfg.startHand||0,firstHand:cfg.startHand||0,log:[],melds:[],stock:[],discard:[],meldSeq:1,gameOver:false,seq:0};
  startHand(S); return S;
}
function startHand(S){
  const deck=buildDeck(S.cfg.decks,S.cfg.jokers);
  for(const p of S.players){p.hand=deck.splice(0,S.cfg.handSize);p.opened=false;p.openedAt=-1;}
  S.discard=[deck.pop()]; S.stock=deck; S.melds=[]; S.turnsTaken=0;
  S.cur=S.handIdx%S.players.length; S.phase='draw'; S.takenId=null; S.result=null;
  log(S,`El ${S.handIdx+1} başladı: ${task(S).name}. İlk sıra ${S.players[S.cur].name}.`);
}
function reshuffle(S){
  if(S.discard.length<=1) return;
  const top=S.discard.pop(); S.stock=shuffle(S.discard); S.discard=[top];
  log(S,'Deste bitti, yerdeki kartlar karıştırılıp yeni deste yapıldı.');
}
function removeFromHand(p,ids){const set=new Set(ids); const out=p.hand.filter(c=>set.has(c.id)); p.hand=p.hand.filter(c=>!set.has(c.id)); return out;}
function pushMeld(S,pi,a){
  removeFromHand(S.players[pi],a.items.map(x=>x.c.id));
  S.melds.push({id:S.meldSeq++,owner:pi,type:a.type,rank:a.rank,suit:a.suit,items:a.items});
}
function endTurn(S){S.turnsTaken++; S.cur=(S.cur+1)%S.players.length; S.phase='draw'; S.takenId=null;}
function endHand(S,winner,lastCard){
  const dbl=winner!=null&&!!(lastCard&&lastCard.j);
  const rows=S.players.map((p,i)=>{const base=sumPts(p.hand); const v=i===winner?0:base*(dbl?2:1); p.scores.push(v); return {i,hand:p.hand.slice(),base,v};});
  S.phase='over'; S.result={winner,dbl,rows,handIdx:S.handIdx};
  if(S.handIdx>=10) S.gameOver=true;
  log(S,winner==null?'Deste tükendi, el kazanansız bitti.':`${S.players[winner].name} eli bitirdi${dbl?' (jokerle! cezalar 2 katı)':''}.`);
}
function nextHand(S){ if(S.phase!=='over'||S.gameOver) return; S.handIdx++; startHand(S); }

/* İnsan ve bot ortak eylemleri. Sonuç: {ok:true} ya da {err:'...'} */
function act(S,pi,a){
  if(S.phase==='over') return {err:'El bitti.'};
  if(S.cur!==pi) return {err:'Sıra sende değil.'};
  const p=S.players[pi];
  const fail=err=>({err});
  const cardsByIds=ids=>{
    if(!Array.isArray(ids)) return null;
    const out=[]; const seen=new Set();
    for(const id of ids){ if(seen.has(id)) return null; seen.add(id); const c=p.hand.find(x=>x.id===id); if(!c) return null; out.push(c); }
    return out;
  };
  switch(a.type){
    case 'draw': {
      if(S.phase!=='draw') return fail('Zaten kart çektin.');
      if(!S.stock.length) reshuffle(S);
      if(!S.stock.length){
        if(S.discard.length) return fail('Deste boş. Yerdeki kartı alman gerekiyor.');
        endHand(S,null,null); return {ok:true};
      }
      p.hand.push(S.stock.pop()); S.phase='play'; S.takenId=null;
      log(S,`${p.name} desteden çekti.`); return {ok:true};
    }
    case 'take': {
      if(S.phase!=='draw') return fail('Zaten kart çektin.');
      const c=S.discard.pop(); if(!c) return fail('Yerde kart yok.');
      p.hand.push(c); S.phase='play'; S.takenId=c.id;
      log(S,`${p.name} yerden ${cardName(c)} aldı.`); return {ok:true};
    }
    case 'open': {
      if(S.phase!=='play') return fail('Önce kart çek.');
      if(!canMeldNow(S)) return fail('İlk turda kimse yere kart açamaz.');
      if(!Array.isArray(a.groups)||!a.groups.length) return fail('Grup yok.');
      const all=a.groups.flat(); if(!cardsByIds(all)) return fail('Kartlar elinde değil.');
      const groups=a.groups.map(g=>cardsByIds(g));
      if(isFinal(S)){
        const left=p.hand.length-all.length;
        if(left>1) return fail(`Finalde elden bitmen gerek: en fazla 1 kart (atacağın) kalabilir. Şu an ${left} kart dışarıda.`);
        const an=groups.map(g=>asAny(g)); if(an.some(x=>!x)) return fail('Geçersiz grup var.');
        const rest=p.hand.filter(c=>!all.includes(c.id));
        if(rest.length===1&&rest[0].id===S.takenId) return fail('Yerden aldığın kartı atarak bitemezsin.');
        for(const x of an) pushMeld(S,pi,x);
        p.opened=true; p.openedAt=S.turnsTaken;
        log(S,`${p.name} elini yere açtı!`);
        if(!p.hand.length){endHand(S,pi,null);return {ok:true}}
        const last=p.hand.pop(); S.discard.push(last); log(S,`${p.name} ${cardName(last)} attı.`);
        endHand(S,pi,last); return {ok:true};
      }
      if(!p.opened){
        const reqs=task(S).req;
        if(groups.length!==reqs.length) return fail(`Bu elin görevi: ${task(S).name}. Tam ${reqs.length} grup hazırlamalısın (ilk açılışta ek grup açılamaz).`);
        if(!allowJTask(S)&&all.some(id=>p.hand.find(c=>c.id===id).j)) return fail("Bu elde görev jokerle tamamlanamaz. Joker 5. elden (4'lü küt) itibaren serbest.");
        const perms=reqs.length===1?[[0]]:[[0,1],[1,0]];
        for(const pm of perms){
          const res=[]; let ok=true;
          for(let i=0;i<groups.length;i++){const q=reqs[pm[i]]; const x=q.t==='set'?asSet(groups[i],q.n):asRun(groups[i],q.n); if(!x){ok=false;break} res.push(x);}
          if(ok){
            for(const x of res) pushMeld(S,pi,x);
            p.opened=true; p.openedAt=S.turnsTaken;
            log(S,`${p.name} görevi yaptı ve yere açtı: ${task(S).name}.`);
            return {ok:true};
          }
        }
        return fail(`Gruplar görevle uyuşmuyor. Gereken: ${task(S).name}.`);
      }
      if(!canLayNew(S,p)) return fail('Açtığın tur yeni grup açamazsın. Bir sonraki turundan itibaren açabilirsin.');
      const an=groups.map(g=>asAny(g)); if(an.some(x=>!x)) return fail('Geçersiz grup var.');
      if(!allowJIsle(S)&&groups.flat().some(c=>c.j)) return fail('Bu ayarda ilk 4 elde joker yere konamaz.');
      let lastC=null;
      for(const x of an){ pushMeld(S,pi,x); lastC=x.items[x.items.length-1].c; log(S,`${p.name} yere yeni ${x.type==='set'?'küt':'seri'} açtı.`); }
      if(!p.hand.length) endHand(S,pi,lastC);
      return {ok:true};
    }
    case 'isle': {
      if(S.phase!=='play') return fail('Önce kart çek.');
      if(!p.opened||isFinal(S)) return fail('İşlemek için önce görevi yapıp yere açmalısın.');
      const card=p.hand.find(c=>c.id===a.cardId); const m=S.melds.find(x=>x.id===a.meldId);
      if(!card||!m) return fail('Kart ya da per bulunamadı.');
      if(card.j&&!allowJIsle(S)) return fail('Bu ayarda ilk 4 elde joker işlenemez.');
      const ni=tryAdd(m,card); if(!ni) return fail(`${cardName(card)} bu pere uymuyor.`);
      m.items=ni; removeFromHand(p,[card.id]);
      log(S,`${p.name}, ${S.players[m.owner].name} perine ${cardName(card)} işledi.`);
      if(!p.hand.length) endHand(S,pi,card);
      return {ok:true};
    }
    case 'discard': {
      if(S.phase!=='play') return fail('Önce kart çek.');
      const card=p.hand.find(c=>c.id===a.cardId); if(!card) return fail('Kart elinde değil.');
      if(card.id===S.takenId&&p.hand.length>1) return fail('Yerden aldığın kartı aynı tur geri atamazsın.');
      removeFromHand(p,[card.id]); S.discard.push(card); log(S,`${p.name} ${cardName(card)} attı.`);
      if(!p.hand.length){endHand(S,pi,card);return {ok:true}}
      endTurn(S); return {ok:true};
    }
  }
  return fail('Bilinmeyen eylem.');
}

/* ---------- Bilgisayar oyuncu ---------- */
function rankDist(a,b){const A=[a,a===1?14:a],B=[b,b===1?14:b];let m=99;for(const x of A)for(const y of B)m=Math.min(m,Math.abs(x-y));return m}
function weights(S){
  if(isFinal(S)) return {ws:1,wr:1};
  const r=task(S).req; return {ws:r.some(x=>x.t==='set')?1:.25, wr:r.some(x=>x.t==='run')?1:.25};
}
function usefulness(S,c,hand){
  if(c.j) return 100;
  const {ws,wr}=weights(S); let u=0;
  for(const o of hand){ if(o.id===c.id||o.j) continue;
    if(o.r===c.r) u+= o.s!==c.s?3*ws:.2;
    if(o.s===c.s){const d=rankDist(c.r,o.r); if(d===1)u+=3*wr; else if(d===2)u+=1.4*wr;}
  }
  return u;
}
function nearTable(S,c){
  let u=0;
  for(const m of S.melds){
    if(m.type==='run'&&m.suit===c.s){const lo=m.items[0].r,hi=m.items[m.items.length-1].r;
      for(const r of (c.r===1?[1,14]:[c.r])){ if(r===hi+2||r===lo-2) u+=1.5; }}
  }
  return u;
}
function finalPlan(hand,takenId){
  const all=findPartition(hand); if(all) return {groups:all,discard:null};
  const order=hand.slice().sort((a,b)=>(b.j-a.j)||pts(b)-pts(a));
  for(const d of order){ if(d.id===takenId) continue;
    const g=findPartition(hand.filter(c=>c.id!==d.id)); if(g) return {groups:g,discard:d};
  }
  return null;
}
function botWantsDiscard(S,p,d){
  if(!d) return false;
  if(d.j) return true;
  const hand=p.hand;
  if(isFinal(S)) return !!finalPlan([...hand,d],d.id)||usefulness(S,d,hand)>=3;
  if(p.opened&&S.melds.some(m=>tryAdd(m,d))) return true;
  const reqs=task(S).req, aj=allowJTask(S);
  if(!p.opened&&!findTask(hand,reqs,aj)&&findTask([...hand,d],reqs,aj)) return true;
  if(hand.some(o=>!o.j&&o.r===d.r&&o.s===d.s)) return false;
  return usefulness(S,d,hand)>=3;
}
function botChooseDiscard(S,p){
  let cand=p.hand.filter(c=>c.id!==S.takenId); if(!cand.length) cand=p.hand.slice();
  const nonJ=cand.filter(c=>!c.j); if(nonJ.length) cand=nonJ;
  const danger=S.players.some(o=>o!==p&&o.hand.length<=3);
  let best=null,bk=Infinity;
  for(const c of cand){
    let k;
    if(p.opened&&!isFinal(S)) k=nearTable(S,c)*3+usefulness(S,c,p.hand)*.6-pts(c)/(danger?4:10);
    else k=usefulness(S,c,p.hand)-pts(c)/(danger?5:20);
    k+=Math.random()*.05;
    if(k<bk){bk=k;best=c}
  }
  return best;
}
/* Botun sırasında TEK bir eylem yapar. true: aynı bot devam edecek. */
function botStep(S){
  const pi=S.cur, p=S.players[pi];
  if(S.phase==='over') return false;
  if(S.phase==='draw'){
    const top=S.discard[S.discard.length-1];
    let r=(top&&botWantsDiscard(S,p,top))?act(S,pi,{type:'take'}):act(S,pi,{type:'draw'});
    if(r.err&&top) r=act(S,pi,{type:'take'});
    return S.phase==='play'&&S.cur===pi;
  }
  if(canMeldNow(S)){
    if(isFinal(S)){
      const plan=finalPlan(p.hand,S.takenId);
      if(plan){ act(S,pi,{type:'open',groups:plan.groups.map(g=>g.map(c=>c.id))}); return false; }
    } else if(!p.opened){
      const g=findTask(p.hand,task(S).req,allowJTask(S));
      if(g&&!act(S,pi,{type:'open',groups:g.map(x=>x.cards.map(c=>c.id))}).err) return S.phase!=='over';
    } else {
      if(canLayNew(S,p)){
        for(const q of [{t:'run',n:3},{t:'set',n:3}]){
          const c=genGroups(p.hand,q.t,q.n,allowJIsle(S));
          if(c.length&&!act(S,pi,{type:'open',groups:[c[0].cards.map(x=>x.id)]}).err) return S.phase!=='over';
        }
      }
      const order=p.hand.slice().sort((a,b)=>a.j-b.j);
      for(const c of order){
        if(c.j&&(!allowJIsle(S)||p.hand.length<=2)) continue;
        const m=S.melds.find(m=>tryAdd(m,c));
        if(m&&!act(S,pi,{type:'isle',cardId:c.id,meldId:m.id}).err) return S.phase!=='over';
      }
    }
  }
  const d=botChooseDiscard(S,p); if(d) act(S,pi,{type:'discard',cardId:d.id});
  return false;
}

const E={SUITS,SUIT_SYM,RANK_LBL,TASKS,BOT_NAMES,pts,sumPts,cardName,shuffle,
  asSet,asRun,asAny,tryAdd,genGroups,findTask,findPartition,finalPlan,
  task,isFinal,allowJTask,allowJIsle,canMeldNow,canLayNew,isAI,
  newGame,startHand,nextHand,act,botStep};
if(typeof module!=='undefined'&&module.exports) module.exports=E; else root.Engine=E;
})(typeof self!=='undefined'?self:this);
