// Amerikano çok oyunculu sunucu. Bağımlılık yok: `node server.js`
"use strict";
const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto'), os=require('os');
const E=require('./public/engine.js');

const PORT=+process.env.PORT||3000;
const DATA_FILE=process.env.DATA_FILE||path.join(__dirname,'rooms.json');
const PUB=path.join(__dirname,'public');
const ROOM_TTL=24*3600*1000;

/* ---------- Odalar ---------- */
let rooms={};                 // code -> room (kaydedilir)
const clients=new Map();      // code -> Set<{token,res}>
const timers=new Map();       // code -> bot zamanlayıcısı
const claimTimers=new Map();  // code -> {c,t} yerdeki kart penceresi

try{ rooms=JSON.parse(fs.readFileSync(DATA_FILE,'utf8'))||{}; console.log(`${Object.keys(rooms).length} oda yüklendi.`);}catch(e){}
let saveT=null;
function saveSoon(){ clearTimeout(saveT); saveT=setTimeout(()=>{ fs.writeFile(DATA_FILE,JSON.stringify(rooms),()=>{}); },800); }

const DEFAULT_CFG={n:4,decks:2,jokers:2,handSize:11,startHand:0,speed:900,jokerIsle:true};
function cleanCfg(c,old){
  const o={...(old||DEFAULT_CFG)}; c=c||{};
  const pick=(k,allowed)=>{ if(allowed.includes(+c[k])) o[k]=+c[k]; };
  pick('n',[4,5,6,7,8]); pick('decks',[2,3]); pick('jokers',[2,4,6]); pick('handSize',[10,11,12,13,14]);
  pick('startHand',[0,1,2,3,4,5,6,7,8,9,10]); pick('speed',[400,900,1500]);
  if(typeof c.jokerIsle==='boolean') o.jokerIsle=c.jokerIsle;
  return o;
}
function newCode(){ const A='ABCDEFGHJKLMNPRSTUVYZ'; let c; do{ c=Array.from({length:4},()=>A[crypto.randomInt(A.length)]).join(''); }while(rooms[c]); return c; }
const newToken=()=>crypto.randomBytes(16).toString('hex');
const cleanName=n=>String(n||'').replace(/[<>&"]/g,'').trim().slice(0,16)||'Oyuncu';
function uniqueName(room,name){ const taken=new Set(room.seats.map(s=>s.name.toLocaleLowerCase('tr'))); let n=name,i=2; while(taken.has(n.toLocaleLowerCase('tr'))) n=`${name} ${i++}`; return n; }
const online=(code,token)=>{ const set=clients.get(code); if(!set||!token) return false; for(const c of set) if(c.token===token) return true; return false; };

/* ---------- Oyuncuya özel görünüm (başkasının eli asla gönderilmez) ---------- */
function view(room,token){
  const S=room.S;
  const v={code:room.code,isHost:token===room.host,cfg:room.cfg,
    seats:room.seats.map(s=>({name:s.name,host:s.token===room.host,online:online(room.code,s.token),me:s.token===token}))};
  if(!S) return v;
  const me=S.players.findIndex(p=>p.token===token);
  v.game={me,handIdx:S.handIdx,firstHand:S.firstHand,cur:S.cur,phase:S.phase,turnsTaken:S.turnsTaken,
    takenId:S.cur===me?S.takenId:null,drawnId:S.cur===me?S.drawnId:null,hl:S.hl||null,stock:S.stock.length,discardTop:S.discard[S.discard.length-1]||null,discardRecent:S.discard.slice(-4),isleCnt:S.isleCnt||{},
    melds:S.melds,log:S.log.slice(0,40),result:S.result,gameOver:S.gameOver,jokerIsle:S.cfg.jokerIsle,
    kasa:S.kasa||0,pen:S.pen||[],final:S.final||null,
    claim:S.claim?{cardId:S.claim.cardId,from:S.claim.from,left:Math.max(0,S.claim.until-Date.now()),dec:S.claim.dec}:null,
    players:S.players.map(p=>({name:p.name,bot:p.bot,takeover:p.takeover,online:p.bot?true:online(room.code,p.token),
      count:p.hand.length,opened:p.opened,openedAt:p.openedAt,scores:p.scores,chips:p.chips??0})),
    hand:me>=0?S.players[me].hand:[]};
  return v;
}
function broadcast(room){
  const set=clients.get(room.code); if(!set) return;
  for(const c of set){ try{ c.res.write(`data: ${JSON.stringify(view(room,c.token))}\n\n`); }catch(e){} }
}
function sendClosed(c,reason){ try{ c.res.write(`event: closed\ndata: ${JSON.stringify({reason})}\n\n`); c.res.end(); }catch(e){} }
// Tek bir oyuncunun bağlantılarını kapatır (ayrıldı ya da çıkarıldı)
function kickClient(code,token,reason){ const set=clients.get(code); if(!set) return; for(const c of [...set]) if(c.token===token){ sendClosed(c,reason); set.delete(c); } }
// Odayı herkes için kapatır ve siler
function closeRoom(code,reason){
  const set=clients.get(code); if(set) for(const c of set) sendClosed(c,reason);
  clients.delete(code); clearTimeout(timers.get(code)); timers.delete(code); stopClaimTimer(code);
  delete rooms[code]; saveSoon();
}
function stopClaimTimer(code){ const o=claimTimers.get(code); if(o){ clearTimeout(o.t); claimTimers.delete(code); } }
// 5 sn dolunca yerdeki kart penceresini kapatır
function scheduleClaim(room){
  const c=room.S&&room.S.claim, old=claimTimers.get(room.code);
  if(!c){ stopClaimTimer(room.code); return; }
  if(old&&old.c===c) return;
  stopClaimTimer(room.code);
  const t=setTimeout(()=>{
    claimTimers.delete(room.code);
    const R=rooms[room.code]; if(!R||!R.S||R.S.claim!==c) return;
    E.resolveClaim(R.S,Date.now()); changed(R);
  },Math.max(0,c.until-Date.now())+30);
  claimTimers.set(room.code,{c,t});
}
function changed(room){
  room.touched=Date.now();
  if(room.S&&room.S.claim){ try{ E.botClaim(room.S); }catch(e){ console.error('Bot kararı hatası',e); } }
  broadcast(room); saveSoon(); scheduleClaim(room); scheduleBot(room);
}

function scheduleBot(room){
  const S=room.S;
  if(!S||S.phase==='over'||timers.has(room.code)) return;
  if(!E.isAI(S.players[S.cur])) return;
  timers.set(room.code,setTimeout(()=>{
    timers.delete(room.code);
    const R=rooms[room.code]; if(!R||R.S!==S||S.phase==='over'||!E.isAI(S.players[S.cur])) return;
    try{ E.botStep(S); }catch(e){ console.error('Bot hatası',e); }
    changed(R);
  },room.cfg.speed));
}

/* ---------- Eylemler ---------- */
function handleAct(room,token,b){
  const isHost=token===room.host, S=room.S;
  switch(b.type){
    case 'cfg':
      if(!isHost) return {err:'Sadece odayı kuran ayar değiştirebilir.'};
      if(S&&!S.gameOver) return {err:'Oyun sürerken ayar değişmez.'};
      room.cfg=cleanCfg(b.cfg,room.cfg);
      if(room.seats.length>room.cfg.n) room.cfg.n=Math.min(8,room.seats.length);
      return {ok:true};
    case 'kick': {
      if(!isHost) return {err:'Yetkin yok.'};
      if(S&&!S.gameOver) return {err:'Oyun sürerken çıkarılamaz. "Bota devret" kullan.'};
      const i=+b.seat; if(!(i>0&&i<room.seats.length)) return {err:'Geçersiz oyuncu.'};
      const [gone]=room.seats.splice(i,1); kickClient(room.code,gone.token,'Oda sahibi seni odadan çıkardı.'); return {ok:true};
    }
    case 'leave': {
      if(isHost) return {err:'Oda sahibi ayrılamaz. Odayı kapatmak için "Mevcut oturumu sonlandır"ı kullan.'};
      if(S&&!S.gameOver){
        const p=S.players.find(p=>p.token===token);
        if(p){ p.bot=true; p.takeover=false; p.token=null; S.log.unshift(`${p.name} oyundan ayrıldı, yerine bilgisayar oynuyor.`); }
      }
      room.seats=room.seats.filter(s=>s.token!==token);
      kickClient(room.code,token,'Odadan ayrıldın.');
      return {ok:true};
    }
    case 'close':
      if(!isHost) return {err:'Oturumu sadece oda sahibi sonlandırabilir.'};
      closeRoom(room.code,'Oda sahibi oturumu sonlandırdı. Oda kapatıldı.');
      return {ok:true,gone:true};
    case 'abort':
      if(!isHost) return {err:'Oyunu sadece oda sahibi bitirebilir.'};
      if(!S||S.gameOver) return {err:'Süren bir oyun yok.'};
      clearTimeout(timers.get(room.code)); timers.delete(room.code); stopClaimTimer(room.code);
      room.S=null; return {ok:true};
    case 'start': {
      if(!isHost) return {err:'Oyunu odayı kuran başlatır.'};
      if(S&&!S.gameOver) return {err:'Oyun zaten sürüyor.'};
      const c=room.cfg, total=c.decks*52+c.jokers;
      if(c.n*c.handSize+1+c.n>total) return {err:`${c.n} oyuncu × ${c.handSize} kart için ${total} kart yetmez. Deste sayısını artır.`};
      const bots=E.shuffle(E.BOT_NAMES.filter(n=>!room.seats.some(s=>s.name===n)));
      const players=room.seats.map(s=>({name:s.name,token:s.token,bot:false}));
      while(players.length<c.n) players.push({name:bots.pop()+' (bot)',bot:true});
      room.S=E.newGame(c,players); return {ok:true};
    }
    case 'next':
      if(!S||S.phase!=='over') return {err:'El bitmedi.'};
      if(!isHost) return {err:'Sonraki eli odayı kuran başlatır.'};
      if(S.gameOver) return {err:'Oyun bitti.'};
      E.nextHand(S); return {ok:true};
    case 'lobby':
      if(!isHost) return {err:'Yetkin yok.'};
      if(S&&!S.gameOver) return {err:'Oyun sürüyor.'};
      room.S=null; return {ok:true};
    case 'takeover': {
      if(!isHost||!S) return {err:'Yetkin yok.'};
      const p=S.players[+b.seat]; if(!p||p.bot) return {err:'Geçersiz oyuncu.'};
      if(online(room.code,p.token)) return {err:'Bu oyuncu bağlı.'};
      p.takeover=true; S.log.unshift(`${p.name} bağlı değil, bilgisayar onun yerine oynuyor.`); return {ok:true};
    }
    default: {
      if(!S) return {err:'Oyun başlamadı.'};
      const pi=S.players.findIndex(p=>p.token===token);
      if(pi<0) return {err:'Bu oyunda oyuncu değilsin.'};
      if(S.players[pi].takeover) return {err:'Şu an yerine bilgisayar oynuyor.'};
      return E.act(S,pi,b);
    }
  }
}

/* ---------- HTTP ---------- */
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
function send(res,code,obj){ res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(obj)); }
function body(req){ return new Promise((ok,no)=>{ let d=''; req.on('data',ch=>{ d+=ch; if(d.length>65536){ no(new Error('büyük')); req.destroy(); } }); req.on('end',()=>{ try{ ok(d?JSON.parse(d):{}); }catch(e){ no(e); } }); }); }

const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');
  try{
    if(req.method==='GET'&&url.pathname==='/api/events'){
      const code=String(url.searchParams.get('code')||'').toUpperCase(), token=url.searchParams.get('token');
      const room=rooms[code];
      if(!room||!room.seats.some(s=>s.token===token)){ res.writeHead(404); res.end(); return; }
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Accel-Buffering':'no'});
      res.write('retry: 2000\n\n');
      const c={token,res}; if(!clients.has(code)) clients.set(code,new Set()); clients.get(code).add(c);
      // Geri dönen oyuncu bottan kontrolü geri alır
      if(room.S){ const p=room.S.players.find(p=>p.token===token); if(p&&p.takeover){ p.takeover=false; room.S.log.unshift(`${p.name} geri döndü.`); } }
      changed(room);
      const ka=setInterval(()=>{ try{ res.write(': ka\n\n'); }catch(e){} },20000);
      req.on('close',()=>{ clearInterval(ka); clients.get(code)?.delete(c); const r=rooms[code]; if(r) broadcast(r); });
      return;
    }
    if(req.method==='POST'&&url.pathname.startsWith('/api/')){
      const b=await body(req);
      if(url.pathname==='/api/create'){
        const code=newCode(), token=newToken();
        rooms[code]={code,host:token,cfg:cleanCfg(b.cfg),seats:[{token,name:cleanName(b.name)}],S:null,touched:Date.now()};
        saveSoon(); return send(res,200,{code,token});
      }
      const code=String(b.code||'').toUpperCase().trim(), room=rooms[code];
      if(!room) return send(res,404,{err:'Bu kodla bir oda yok. Kodu kontrol et.'});
      if(url.pathname==='/api/join'){
        if(b.token&&room.seats.some(s=>s.token===b.token)) return send(res,200,{code,token:b.token});
        if(room.S&&!room.S.gameOver) return send(res,409,{err:'Bu odada oyun başladı. Yeni oyuncu bir sonraki oyunda katılabilir.'});
        if(room.seats.length>=8) return send(res,409,{err:'Oda dolu (8 kişi).'});
        const token=newToken(); room.seats.push({token,name:uniqueName(room,cleanName(b.name))});
        if(room.seats.length>room.cfg.n) room.cfg.n=room.seats.length;
        changed(room); return send(res,200,{code,token});
      }
      if(url.pathname==='/api/act'){
        if(!room.seats.some(s=>s.token===b.token)) return send(res,403,{err:'Bu odada değilsin.'});
        const r=handleAct(room,b.token,b);
        if(r.err) return send(res,400,r);
        if(r.gone) return send(res,200,{ok:true});
        changed(room); return send(res,200,{ok:true});
      }
      return send(res,404,{err:'Bulunamadı'});
    }
    if(req.method==='GET'){
      let p=url.pathname==='/'?'/index.html':url.pathname;
      const f=path.normalize(path.join(PUB,p));
      if(!f.startsWith(PUB)){ res.writeHead(403); res.end(); return; }
      fs.readFile(f,(err,data)=>{
        if(err){ res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}); res.end('Bulunamadı'); return; }
        res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'}); res.end(data);
      });
      return;
    }
    res.writeHead(405); res.end();
  }catch(e){ console.error(e); send(res,400,{err:'Geçersiz istek.'}); }
});

// Eski odaları temizle
setInterval(()=>{ const now=Date.now(); for(const c in rooms) if(now-(rooms[c].touched||0)>ROOM_TTL&&!clients.get(c)?.size){ delete rooms[c]; } saveSoon(); },3600*1000);
// Yeniden başlatmada yarım kalan bot sıralarını sürdür
for(const c in rooms){ scheduleClaim(rooms[c]); scheduleBot(rooms[c]); }

server.listen(PORT,()=>{
  console.log(`Amerikano sunucusu çalışıyor: http://localhost:${PORT}`);
  for(const list of Object.values(os.networkInterfaces())) for(const a of list||[])
    if(a.family==='IPv4'&&!a.internal) console.log(`Aynı Wi-Fi'daki telefonlar için: http://${a.address}:${PORT}`);
});
