
function filterHomeGames(){const q=(document.getElementById('homeSearchInput')?.value||'').toLowerCase().trim();document.querySelectorAll('#home .game-card').forEach(card=>{card.style.display=card.innerText.toLowerCase().includes(q)?'flex':'none'});}
/* SIDE MENU & SEARCH FUNCTIONS */
function openSideMenu(){
 document.getElementById('sideMenu').classList.add('open');
 document.getElementById('sideOverlay').classList.add('open');
}
function closeSideMenu(){
 document.getElementById('sideMenu').classList.remove('open');
 document.getElementById('sideOverlay').classList.remove('open');
}
function navigateFromMenu(pageId){
 closeSideMenu();
 showPage(pageId);
 if(pageId==='searchPage'){
  const input=document.getElementById('gameSearchInput');
  if(input){input.value='';filterGames();setTimeout(()=>input.focus(),150);}
 }
}
function filterGames(){
 const query=(document.getElementById('gameSearchInput').value||'').toLowerCase().trim();
 const cards=document.querySelectorAll('.searchable-game');
 let visibleCount=0;
 cards.forEach(card=>{
  const text=(card.getAttribute('data-name')||'')+' '+card.textContent.toLowerCase();
  if(!query || text.includes(query)){
   card.style.display='';
   visibleCount++;
  }else{
   card.style.display='none';
  }
 });
 const noRes=document.getElementById('noSearchResult');
 if(noRes) noRes.style.display=visibleCount===0?'block':'none';
}

/* UNIVERSAL GAME SCREEN + BACK BUTTON */
function ensureUniversalGameBack(target){
 if(!target || target.querySelector(':scope > .apex-home-btn')) return;
 const back=document.createElement('button');
 back.type='button';
 back.className='action-btn apex-home-btn';
 back.textContent='← BACK';
 back.setAttribute('aria-label','Back and quit game');
 back.addEventListener('click',()=>{
  const frame=target.querySelector(':scope > iframe');
  if(frame && frame.id) activeExternalFrame=frame.id;
  const id=target.id;
  const action=id==='apexGame'?'apex':id==='colorShiftGame'?'colorShift':id==='carWashGame'?'carWash':frame?'external':'home';
  askQuitGame(action);
 });
 target.appendChild(back);
}

/* GLOBAL GAME BACK BUTTON: stays above every old and new game iframe */
function ensureGlobalGameBackButton(){
 let back=document.getElementById('shivagameGlobalBack');
 if(back) return back;
 back=document.createElement('button');
 back.id='shivagameGlobalBack';
 back.type='button';
 back.textContent='← BACK';
 back.setAttribute('aria-label','Back and quit game');
 back.style.cssText='display:none;position:fixed!important;top:max(12px,env(safe-area-inset-top))!important;left:max(12px,env(safe-area-inset-left))!important;z-index:2800!important;padding:10px 16px!important;border:1px solid #ff8a3d!important;border-radius:10px!important;background:#252044!important;color:#fff!important;font-weight:800!important;box-shadow:0 3px 15px #0009!important;cursor:pointer!important;';
 back.addEventListener('click',()=>{
  const page=document.querySelector('.page.active');
  if(!page || !/Game$/i.test(page.id)) return;
  const frame=page.querySelector(':scope > iframe');
  if(frame && frame.id && !['apexFrame','colorShiftFrame','carWashFrame'].includes(frame.id)) activeExternalFrame=frame.id;
  const action=page.id==='apexGame'?'apex':page.id==='colorShiftGame'?'colorShift':page.id==='carWashGame'?'carWash':frame?'external':'home';
  askQuitGame(action);
 });
 document.body.appendChild(back);
 return back;
}

/* NAVIGATION */
function showPage(id){
 document.querySelectorAll('.page').forEach(p=>{
  p.classList.remove('active');
  p.classList.remove('game-fullscreen');
 });
 const target=document.getElementById(id);
 const isGamePage=/Game$/i.test(String(id));
 if(target){
  target.classList.toggle('game-fullscreen',isGamePage);
  if(isGamePage){
   ensureUniversalGameBack(target);
   const frame=target.querySelector(':scope > iframe');
   if(frame && frame.id && !['apexFrame','colorShiftFrame','carWashFrame'].includes(frame.id)) activeExternalFrame=frame.id;
  }
  target.classList.add('active');
 }
 const header=document.getElementById('siteHeader');
 const footer=document.querySelector('footer');
 if(header)header.style.display=isGamePage?'none':'';
 if(footer)footer.style.display=isGamePage?'none':'';
 document.body.classList.toggle('game-open',isGamePage);
 const globalBack=ensureGlobalGameBackButton();
 globalBack.style.display=isGamePage?'block':'none';
}
function openChess(){showPage('chessMenu');changeChessMode();}
function openTTT(){showPage('tttMenu');changeTTTMode();}

/* ONLINE MULTIPLAYER SYSTEM (STUN + TURN, Unique 4-digit codes per game) */
const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ]
  }
};

let onlinePeer = null;
let onlineConn = null;
let onlineHost = false;
let onlineGame = null;
let onlineRoomCode = '';
let onlineApplying = false;
let chessPlayerColorOnline = 'w';
let tttPlayerSymbolOnline = 'X';

function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function getPeerId(kind, code) {
  return 'shivagame-' + kind.toLowerCase() + '-' + code;
}

function onlineStatus(msg, kind) {
  const target = kind || onlineGame;
  if (target === 'CAR') {
    carFrameMessage('status', msg);
    return;
  }
  const keys = target ? [target] : ['CHESS', 'TTT'];
  keys.forEach(k => {
    const a = document.getElementById(k + '_STATUS');
    const b = document.getElementById(k + '_GAME_STATUS');
    if (a) a.textContent = msg;
    if (b) b.textContent = msg;
  });
}

function createOnlineRoom(kind, retryCount) {
  const tries = retryCount || 0;
  const mode = document.getElementById(kind === 'CHESS' ? 'chessMode' : 'tttMode');
  if (mode) mode.value = 'online';
  if (kind === 'CHESS') changeChessMode();
  if (kind === 'TTT') changeTTTMode();
  if (typeof Peer === 'undefined') {
    alert('Online service (PeerJS) load nahi hui. Internet check karke page reload karein.');
    return;
  }
  disconnectOnline();
  onlineGame = kind;
  onlineHost = true;
  if (kind === 'CHESS') chessPlayerColorOnline = 'w';
  if (kind === 'TTT') tttPlayerSymbolOnline = 'X';

  const roomCode = generateRoomCode();
  onlineRoomCode = roomCode;
  const inputEl = document.getElementById(kind + '_CODE');
  if (inputEl) inputEl.value = roomCode;

  onlineStatus('Room ban raha hai... Code: ' + roomCode, kind);
  const peerId = getPeerId(kind, roomCode);
  const peer = new Peer(peerId, PEER_CONFIG);
  onlinePeer = peer;

  peer.on('open', () => {
    onlineStatus('✅ Room Ready! Code: ' + roomCode + ' — Dost ko yeh code bhejein.', kind);
  });

  peer.on('connection', conn => {
    if (onlineConn && onlineConn.open) {
      conn.close();
      return;
    }
    onlineConn = conn;
    wireOnline(conn);
  });

  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 5) {
      createOnlineRoom(kind, tries + 1);
    } else if (e.type === 'unavailable-id') {
      onlineStatus('Code busy tha, dobara CREATE ROOM dabayein.', kind);
    } else {
      onlineStatus('Connection error: ' + e.type + '. Dobara koshish karein.', kind);
    }
  });
}

function joinOnlineRoom(kind) {
  const mode = document.getElementById(kind === 'CHESS' ? 'chessMode' : 'tttMode');
  if (mode) mode.value = 'online';
  if (kind === 'CHESS') changeChessMode();
  if (kind === 'TTT') changeTTTMode();
  if (typeof Peer === 'undefined') {
    alert('Online service (PeerJS) load nahi hui. Internet check karke page reload karein.');
    return;
  }
  const inputEl = document.getElementById(kind + '_CODE');
  const code = ((inputEl && inputEl.value) || '').replace(/\D/g, '').slice(0, 4);
  if (!/^\d{4}$/.test(code)) {
    onlineStatus('⚠️ Kripya sahi 4-digit Friend Code daalein.', kind);
    return;
  }
  if (inputEl) inputEl.value = code;

  disconnectOnline();
  onlineGame = kind;
  onlineHost = false;
  onlineRoomCode = code;
  if (kind === 'CHESS') chessPlayerColorOnline = 'b';
  if (kind === 'TTT') tttPlayerSymbolOnline = 'O';

  onlineStatus('Dost ke room (' + code + ') se jud rahe hain...', kind);
  const peer = new Peer(PEER_CONFIG);
  onlinePeer = peer;

  peer.on('open', () => {
    const conn = peer.connect(getPeerId(kind, code), { reliable: true });
    onlineConn = conn;
    wireOnline(conn);
  });

  peer.on('error', e => {
    if (e.type === 'peer-unavailable') {
      onlineStatus('❌ Room ' + code + ' nahi mila. Code check karein ya pehle dost se CREATE karwayein.', kind);
    } else {
      onlineStatus('Connection error: ' + e.type + '. Dobara koshish karein.', kind);
    }
  });
}

function wireOnline(conn) {
  conn.on('open', () => {
    if (onlineGame === 'CHESS') {
      chessMode = 'online';
      playerColor = onlineHost ? 'w' : 'b';
      chessPlayerColorOnline = playerColor;
      const roleText = onlineHost ? 'Aap WHITE hain' : 'Aap BLACK hain';
      onlineStatus('🟢 Connected! ' + roleText + ' (Code: ' + onlineRoomCode + ')', 'CHESS');
      if (game) { game.reset(); selected = null; targets = []; renderChess(); }
    } else if (onlineGame === 'TTT') {
      tttMode = 'online';
      tttPlayer = onlineHost ? 'X' : 'O';
      tttPlayerSymbolOnline = tttPlayer;
      const roleText = onlineHost ? 'Aap X hain' : 'Aap O hain';
      onlineStatus('🟢 Connected! ' + roleText + ' (Code: ' + onlineRoomCode + ')', 'TTT');
      if (onlineHost) {
        restartTTT();
        conn.send({ type: 'ttt-state', cells: cells.slice(), turn: tttTurn, over: false });
      }
    } else if (onlineGame === 'CAR') {
      carFrameMessage('status', '🟢 Friend connected! Start race together (Code: ' + onlineRoomCode + ')');
      carFrameMessage('connected', true);
    }
    try { conn.send({ type: 'hello', game: onlineGame, host: onlineHost }); } catch (e) {}
  });

  conn.on('data', d => {
    if (!d || onlineApplying) return;
    onlineApplying = true;
    try {
      if (d.type === 'chess-move' && onlineGame === 'CHESS' && game) {
        game.move({ from: d.from, to: d.to, promotion: d.promotion || 'q' });
        selected = null;
        targets = [];
        renderChess();
      }
      if (d.type === 'chess-reset' && onlineGame === 'CHESS' && game) {
        game.reset();
        selected = null;
        targets = [];
        renderChess();
      }
      if (d.type === 'ttt-state' && onlineGame === 'TTT') {
        cells = d.cells.slice();
        tttTurn = d.turn;
        tttOver = !!d.over;
        renderTTT();
        const stEl = document.getElementById('tttStatus');
        if (stEl) {
          const w = getTTTWinner(cells);
          stEl.textContent = tttOver ? (w ? w + ' WINS!' : 'GAME DRAW!') : tttTurn + ' TURN';
        }
      }
      if (d.type === 'car-state' && onlineGame === 'CAR') {
        const f = document.getElementById('apexFrame');
        if (f && f.contentWindow) {
          f.contentWindow.postMessage({ shivagameCar: true, type: 'state', state: d.state }, '*');
        }
      }
    } catch (e) {
      console.warn('Online sync issue', e);
    } finally {
      onlineApplying = false;
    }
  });

  conn.on('close', () => {
    onlineStatus('🔴 Friend disconnected. Naya room banayein ya dobara juden.');
    if (onlineGame === 'CAR') carFrameMessage('connected', false);
  });

  conn.on('error', () => {
    onlineStatus('⚠️ Connection interrupted.');
  });
}

function sendOnline(data) {
  if (onlineConn && onlineConn.open && !onlineApplying) {
    try { onlineConn.send(data); } catch (e) { console.warn('Send failed', e); }
  }
}

function disconnectOnline() {
  try {
    if (onlineConn) onlineConn.close();
    if (onlinePeer) onlinePeer.destroy();
  } catch (e) {}
  onlineConn = null;
  onlinePeer = null;
  onlineGame = null;
  onlineRoomCode = '';
}

/* CAR RACING ONLINE */
function carFrameMessage(type, text) {
  const f = document.getElementById('apexFrame');
  if (f && f.contentWindow) {
    f.contentWindow.postMessage({ shivagameCar: true, type: type, text: text }, '*');
  }
}

function createCarOnlineRoom(retryCount) {
  const tries = retryCount || 0;
  if (typeof Peer === 'undefined') {
    carFrameMessage('status', 'PeerJS load nahi hui. Internet check karein.');
    return;
  }
  disconnectOnline();
  onlineGame = 'CAR';
  onlineHost = true;

  const roomCode = generateRoomCode();
  onlineRoomCode = roomCode;
  carFrameMessage('code', roomCode);
  carFrameMessage('status', 'Room ban raha hai... Code: ' + roomCode);

  const peer = new Peer(getPeerId('CAR', roomCode), PEER_CONFIG);
  onlinePeer = peer;

  peer.on('open', () => {
    carFrameMessage('status', '✅ Room Ready! Code: ' + roomCode + ' — Dost ko yeh code bhejein.');
  });

  peer.on('connection', conn => {
    if (onlineConn && onlineConn.open) { conn.close(); return; }
    onlineConn = conn;
    wireOnline(conn);
  });

  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 5) {
      createCarOnlineRoom(tries + 1);
    } else {
      carFrameMessage('status', 'Connection error: ' + e.type);
    }
  });
}

function joinCarOnlineRoom(code) {
  if (typeof Peer === 'undefined') {
    carFrameMessage('status', 'PeerJS load nahi hui. Internet check karein.');
    return;
  }
  const cleanCode = String(code || '').replace(/\D/g, '').slice(0, 4);
  if (!/^\d{4}$/.test(cleanCode)) {
    carFrameMessage('status', '⚠️ Kripya sahi 4-digit Car Racing code daalein.');
    return;
  }
  disconnectOnline();
  onlineGame = 'CAR';
  onlineHost = false;
  onlineRoomCode = cleanCode;
  carFrameMessage('status', 'Dost ke room (' + cleanCode + ') se jud rahe hain...');

  const peer = new Peer(PEER_CONFIG);
  onlinePeer = peer;

  peer.on('open', () => {
    const conn = peer.connect(getPeerId('CAR', cleanCode), { reliable: true });
    onlineConn = conn;
    wireOnline(conn);
  });

  peer.on('error', e => {
    if (e.type === 'peer-unavailable') {
      carFrameMessage('status', '❌ Room ' + cleanCode + ' nahi mila. Code check karein.');
    } else {
      carFrameMessage('status', 'Connection error: ' + e.type);
    }
  });
}

window.addEventListener('message', function(ev) {
  const d = ev.data;
  if (!d || !d.shivagameCar) return;
  if (d.action === 'create') createCarOnlineRoom();
  if (d.action === 'join') joinCarOnlineRoom(d.code);
  if (d.action === 'state') sendOnline({ type: 'car-state', state: d.state });
});

/* CAR RACING IFRAME (CLEAN TEMPLATE LITERAL) */
const apexSource = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body><title>Car Racing</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600&display=swap"> <style>
:root{--ink:#0e1126;--panel:rgba(14,18,40,.68);--line:rgba(255,255,255,.14);--fg:#f4efe9;--dim:#b8b2c8;--accent:#ff8a3d;--boost:#3fe0ff;--good:#62e8a2;--warn:#ffd24d;--bad:#ff6b6b;--display:'Chakra Petch','Arial Narrow',system-ui,sans-serif;--body:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;color-scheme:dark}
html,body{height:100%}
body{margin:0;position:relative;background:var(--ink);color:var(--fg);font:14px/1.45 var(--body);overflow:hidden;-webkit-user-select:none;user-select:none;touch-action:none}
#c{position:absolute;inset:0;width:100%;height:100%;display:block}
#lines,#glow{position:absolute;inset:0;pointer-events:none;opacity:0}
#lines{background:repeating-conic-gradient(from 0deg at 50% 50%,transparent 0 2.6deg,rgba(255,255,255,.16) 2.6deg 3deg);-webkit-mask-image:radial-gradient(circle at 50% 50%,transparent 38%,#000 85%);mask-image:radial-gradient(circle at 50% 50%,transparent 38%,#000 85%)}
#glow{background:radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(63,224,255,.35) 100%)}
#ui{position:absolute;inset:0;padding-block:14px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));pointer-events:none;display:none;flex-direction:column;justify-content:space-between}
body.live #ui{display:flex}
.top,.bottom{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.bottom{align-items:flex-end}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:10px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.stack{display:flex;flex-direction:column;gap:8px;min-width:0}
.race{display:flex;gap:18px;padding:8px 14px}
.cell{display:flex;flex-direction:column}
.k{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}
.cell b{font:700 22px/1.1 var(--display);font-variant-numeric:tabular-nums}
.tasks{padding:8px 12px;display:flex;flex-direction:column;gap:7px;width:min(230px,52vw)}
.task{display:grid;grid-template-columns:14px 1fr auto;gap:3px 8px;align-items:center;font-size:12px}
.chk{width:12px;height:12px;border:1.5px solid var(--dim);border-radius:3px;box-sizing:border-box}
.task .val{font:600 12px var(--display);color:var(--dim);font-variant-numeric:tabular-nums}
.bar{grid-column:2/4;height:3px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden}
.bar>i{display:block;height:100%;width:0;background:var(--accent)}
.task.done .chk{background:var(--good);border-color:var(--good)}
.task.done .bar>i{background:var(--good)}
.task.done .val{color:var(--good)}
.task.fail .chk{border-color:var(--bad)}
.task.fail .val{color:var(--bad)}
#mini{width:140px;height:140px;display:block;border-radius:10px}
.speedo{padding:10px 14px;display:grid;grid-template-columns:auto auto;gap:2px 14px;align-items:end;min-width:190px}
.spd{display:flex;align-items:baseline;gap:6px}
.spd b{font:700 44px/1 var(--display);font-variant-numeric:tabular-nums}
.spd span{font-size:11px;color:var(--dim);letter-spacing:.1em}
.gear{font:700 26px var(--display);color:var(--accent);text-align:right}
.nitro{grid-column:1/3;height:7px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:6px}
.nitro i{display:block;height:100%;width:0;background:linear-gradient(90deg,#1aa3ff,var(--boost))}
.nlabel{grid-column:1/3;display:flex;justify-content:space-between}
.hints{padding:8px 12px;font-size:11px;color:var(--dim);line-height:1.7}
.hints b{color:var(--fg);font-weight:600}
#toast,#count,#wrong{position:absolute;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;font-family:var(--display);font-weight:700;text-transform:uppercase;white-space:nowrap}
#toast{top:20%;font-size:clamp(20px,4.6vw,38px);letter-spacing:.06em;opacity:0;text-shadow:0 2px 14px rgba(0,0,0,.6)}
#toast.show{animation:pop 1.5s ease-out}
#toast.good{color:var(--good)}#toast.boost{color:var(--boost)}#toast.warn{color:var(--warn)}#toast.bad{color:var(--bad)}
#count{top:30%;font-size:clamp(64px,16vw,140px);color:#fff;text-shadow:0 4px 30px rgba(0,0,0,.6);opacity:0}
#count.show{animation:cd .9s ease-out}
#wrong{top:36%;color:var(--bad);font-size:26px;display:none;letter-spacing:.1em}
@keyframes pop{0%{opacity:0;transform:translateX(-50%) scale(.7)}12%{opacity:1;transform:translateX(-50%) scale(1.08)}20%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-14px)}}
@keyframes cd{0%{opacity:0;transform:translateX(-50%) scale(1.6)}25%{opacity:1;transform:translateX(-50%) scale(1)}100%{opacity:0;transform:translateX(-50%) scale(.85)}}
.overlay{position:absolute;inset:0;display:none;align-items:center;justify-content:center;overflow:auto;padding-block:20px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:linear-gradient(180deg,rgba(10,12,30,.55),rgba(10,12,30,.82));touch-action:auto}
.overlay.on{display:flex}
.card{width:min(460px,100%);margin:auto;background:rgba(18,22,46,.9);border:1px solid var(--line);border-radius:14px;padding:22px 22px 20px;display:flex;flex-direction:column;gap:14px;min-width:0}
.eyebrow{margin:0;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--accent);font-weight:600}
h1{margin:0;font:700 clamp(34px,9vw,52px)/1 var(--display);letter-spacing:.01em;text-wrap:balance}
.lede{margin:0;color:var(--dim)}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.row .k{min-width:64px}
.sw{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
.sw.on{border-color:#fff;box-shadow:0 0 0 2px var(--ink) inset}
.seg{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.seg button{background:transparent;color:var(--fg);border:0;padding:6px 16px;font:600 14px var(--display);cursor:pointer}
.seg button.on{background:var(--accent);color:#1a1020}
.btn{pointer-events:auto;cursor:pointer;border:0;border-radius:9px;padding:12px 18px;font:700 16px var(--display);letter-spacing:.06em;text-transform:uppercase;background:var(--accent);color:#1a1020}
.btn.alt{background:transparent;color:var(--fg);border:1px solid var(--line)}
.btn:focus-visible,.sw:focus-visible,.seg button:focus-visible{outline:2px solid var(--boost);outline-offset:2px}
.keys{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;font-size:12px;color:var(--dim)}
.keys b{color:var(--fg);font-weight:600}
.small{font-size:12px;color:var(--dim);margin:0}
.res{display:flex;flex-direction:column;gap:6px}
.stats{display:flex;gap:22px;flex-wrap:wrap}
.stats .cell b{font-size:24px}
#touch{display:none;justify-content:space-between;align-items:flex-end;width:100%;pointer-events:none}
.cl{display:flex;gap:10px;pointer-events:auto}
.tb{width:68px;height:68px;border-radius:50%;border:1px solid var(--line);background:var(--panel);color:var(--fg);font:700 12px var(--display);letter-spacing:.06em;touch-action:none;display:flex;align-items:center;justify-content:center}
.tb.on{background:var(--accent);color:#1a1020}
.tb-arrow{font-size:28px;font-weight:700;line-height:1}
.tb-icon{font-size:26px;line-height:1}
.tb-up{transform:translateY(-18px)}
.cr{display:grid;grid-template-columns:auto auto;gap:10px;pointer-events:auto;align-items:end}
.tb-pedal{width:62px;height:94px;border-radius:12px;padding:6px 4px;flex-direction:column;gap:4px;background:linear-gradient(180deg,#252a3d,#121524);border:1.5px solid rgba(255,255,255,.22);box-shadow:0 6px 14px rgba(0,0,0,.55)}
.tb-pedal svg{width:34px;height:52px;display:block}
.tb-pedal span{font:700 9px var(--display);letter-spacing:.08em;color:var(--dim)}
.tb-pedal.on{background:linear-gradient(180deg,var(--accent),#d6621c);color:#1a1020;border-color:#fff}
.tb-pedal.on span{color:#1a1020}
.wheel-wrap{display:none;pointer-events:auto;width:142px;height:142px;align-items:center;justify-content:center;touch-action:none;filter:drop-shadow(0 8px 18px rgba(0,0,0,.65))}
.steer-wheel{width:134px;height:134px;display:flex;align-items:center;justify-content:center;will-change:transform;touch-action:none}
.steer-wheel svg{width:100%;height:100%;display:block}
.touch-wheel .cl{display:none}
.touch-wheel .wheel-wrap{display:flex}
.touch-off #touch{display:none!important}
.set-btn{background:transparent;border:1px solid var(--line);color:var(--fg);border-radius:8px;padding:7px 12px;font:600 12px var(--display);letter-spacing:.08em;text-transform:uppercase;cursor:pointer;pointer-events:auto}
.set-btn:hover{border-color:var(--accent);color:var(--accent)}
.set-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.07)}
.set-row:last-child{border-bottom:0}
@media (pointer:coarse){#touch{display:flex}.hints{display:none}.bottom{align-items:flex-end}}
@media (max-width:560px){#mini{width:100px;height:100px}.race{gap:12px;padding:6px 10px}.cell b{font-size:18px}.spd b{font-size:34px}.speedo{min-width:150px}}
@media (max-height:520px){.tasks{display:none}}
@media (prefers-reduced-motion:reduce){#toast.show,#count.show{animation-duration:.01s}}
</style> <canvas id="c"></canvas><div id="lines"></div><div id="glow"></div><div id="ui"><div class="top"><div class="stack"><div class="panel race"><div class="cell"><span class="k">Lap</span><b id="lap">1/3</b></div><div class="cell"><span class="k">Pos</span><b id="pos">3/4</b></div><div class="cell"><span class="k">Time</span><b id="time">0:00.00</b></div></div><div class="panel tasks" id="tasks"></div></div><div class="panel"><canvas id="mini" width="280" height="280"></canvas></div></div><div id="toast"></div><div id="count"></div><div id="wrong">Wrong way</div><div class="bottom"><div class="panel hints"><b>W / ↑</b> gas &nbsp; <b>S / ↓</b> brake<br><b>A D / ← →</b> steer<br><b>Space</b> drift &nbsp; <b>Shift</b> nitro<br><b>C</b> camera &nbsp; <b>P</b> pause &nbsp; <b>M</b> mute</div><div id="touch"><div class="cl"><button class="tb tb-arrow" data-k="left" aria-label="Left">◀</button><button class="tb tb-arrow" data-k="right" aria-label="Right">▶</button></div><div class="wheel-wrap" id="wheelWrap"><div class="steer-wheel" id="steerWheel"><svg viewBox="0 0 160 160" aria-label="Steering Wheel"><defs><radialGradient id="hubGrad" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#3c4356"/><stop offset="100%" stop-color="#141824"/></radialGradient><linearGradient id="spokeGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#c9d1df"/><stop offset="50%" stop-color="#7c879b"/><stop offset="100%" stop-color="#404859"/></linearGradient></defs><circle cx="80" cy="80" r="64" fill="none" stroke="#181c28" stroke-width="18"/><circle cx="80" cy="80" r="64" fill="none" stroke="#2d3447" stroke-width="13" stroke-dasharray="14 6"/><circle cx="80" cy="80" r="71.5" fill="none" stroke="#535d75" stroke-width="1.5" opacity="0.6"/><circle cx="80" cy="80" r="56.5" fill="none" stroke="#0c0f17" stroke-width="2"/><rect x="75" y="7" width="10" height="18" rx="3" fill="#ff5e3a"/><path d="M22 76 L62 72 L62 88 L22 88 Z" fill="url(#spokeGrad)" stroke="#1b202e" stroke-width="1.5"/><path d="M138 76 L98 72 L98 88 L138 88 Z" fill="url(#spokeGrad)" stroke="#1b202e" stroke-width="1.5"/><path d="M68 96 L92 96 L87 142 L73 142 Z" fill="url(#spokeGrad)" stroke="#1b202e" stroke-width="1.5"/><circle cx="80" cy="80" r="24" fill="url(#hubGrad)" stroke="#8b95a8" stroke-width="2.5"/><circle cx="80" cy="80" r="14" fill="#181d2b" stroke="#ff8a3d" stroke-width="2.2"/><path d="M74 84 L80 71 L86 84" fill="none" stroke="#ff8a3d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><div class="cr"><button class="tb tb-icon tb-up" data-k="nitro" aria-label="Nitro"><svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><rect x="26" y="6" width="12" height="8" rx="2" fill="#d0d7e2"/><rect x="22" y="13" width="20" height="6" rx="2" fill="#8b97a8"/><rect x="19" y="18" width="26" height="38" rx="9" fill="#00b4ff" stroke="#e6f7ff" stroke-width="2.5"/><rect x="19" y="29" width="26" height="14" fill="#0a2540" opacity="0.88"/><text x="32" y="39.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11" fill="#3fe0ff">N₂O</text><rect x="23" y="21" width="4" height="30" rx="2" fill="#ffffff" opacity="0.35"/></svg></button><button class="tb tb-icon tb-up" data-k="drift" aria-label="Drift"><svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#1b1e28" stroke="#4a5163" stroke-width="4"/><circle cx="32" cy="32" r="20" fill="none" stroke="#2c3140" stroke-width="4" stroke-dasharray="6 4"/><circle cx="32" cy="32" r="13" fill="#cfd6e3" stroke="#7d8799" stroke-width="2"/><circle cx="32" cy="32" r="4.5" fill="#232836"/><path d="M32 19 L32 27.5 M32 36.5 L32 45 M19 32 L27.5 32 M36.5 32 L45 32 M22.8 22.8 L28.8 28.8 M35.2 35.2 L41.2 41.2 M41.2 22.8 L35.2 28.8 M28.8 35.2 L22.8 41.2" stroke="#2b3140" stroke-width="2.4" stroke-linecap="round"/></svg></button><button class="tb tb-pedal" data-k="brake" aria-label="Brake"><svg viewBox="0 0 48 76" aria-hidden="true"><rect x="6" y="4" width="36" height="68" rx="8" fill="#1b1f2e" stroke="#8e98ad" stroke-width="2.5"/><line x1="12" y1="18" x2="36" y2="18" stroke="#687287" stroke-width="3" stroke-linecap="round"/><line x1="12" y1="30" x2="36" y2="30" stroke="#687287" stroke-width="3" stroke-linecap="round"/><line x1="12" y1="42" x2="36" y2="42" stroke="#687287" stroke-width="3" stroke-linecap="round"/><line x1="12" y1="54" x2="36" y2="54" stroke="#687287" stroke-width="3" stroke-linecap="round"/></svg><span>BRAKE</span></button><button class="tb tb-pedal" data-k="gas" aria-label="Accelerate"><svg viewBox="0 0 48 76" aria-hidden="true"><rect x="8" y="3" width="32" height="70" rx="7" fill="#1b1f2e" stroke="#ff8a3d" stroke-width="2.5"/><path d="M16 18 L32 18 M16 30 L32 30 M16 42 L32 42 M16 54 L32 54" stroke="#ff8a3d" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/></svg><span>GAS</span></button></div></div><div class="panel speedo"><div class="spd"><b id="kmh">0</b><span>KM/H</span></div><div class="gear" id="gear">1</div><div class="nitro"><i id="nfill"></i></div><div class="nlabel"><span class="k">Nitro</span><span class="k" id="boostTag"></span></div></div></div></div><div id="menu" class="overlay on"><div class="card"><p class="eyebrow">Sunset sprint</p><h1>Car Racing</h1><p class="lede" id="lede">Race three rivals around a fast, winding circuit and clear six tasks on the way.</p><div class="row"><span class="k">Car</span><div class="row" id="swatches"></div></div><div class="row"><span class="k">Laps</span><div class="seg" id="lapSeg"><button data-n="2">2</button><button data-n="3" class="on">3</button><button data-n="5">5</button></div></div><div class="panel" style="padding:12px;display:flex;flex-direction:column;gap:8px"><b>🌐 ONLINE FRIEND RACE (CAR)</b><p class="small" id="carOnlineStatus">CREATE ROOM दबाएं (नया 4-अंकों का कोड बनेगा) या दोस्त का कोड डालकर JOIN करें।</p><div class="row"><button class="btn" id="carCreateRoom" type="button">Create room</button><input id="carRoomCode" type="tel" inputmode="numeric" maxlength="4" value="" placeholder="4 digit code" style="width:110px;padding:10px;border-radius:8px;border:1px solid #777;background:#20243d;color:white" oninput="this.value=this.value.replace(/\D/g,'').slice(0,4)"></div><button class="btn alt" id="carJoinRoom" type="button">Join room</button></div><div class="keys"><span><b>W / ↑</b> accelerate</span><span><b>S / ↓</b> brake, reverse</span><span><b>A D / ← →</b> steer</span><span><b>Space</b> handbrake drift</span><span><b>Shift</b> nitro</span><span><b>C</b> camera view</span></div><div class="row" style="gap:10px"><button class="btn" id="startBtn" style="flex:1">Start race</button><button class="btn alt" id="settingsBtn" type="button">⚙ Settings</button></div><p class="small" id="bestLine"></p></div></div><div id="pause" class="overlay"><div class="card"><h1>Paused</h1><button class="btn" id="resumeBtn">Resume</button><button class="btn alt" id="pauseSettingsBtn" type="button">⚙ Settings</button><button class="btn alt" id="quitBtn">Quit to menu</button></div></div><div id="settingsOverlay" class="overlay"><div class="card"><p class="eyebrow">Car Racing</p><h1>Settings</h1><div class="set-row"><span class="k">Controls</span><div class="seg" id="ctrlSeg"><button type="button" data-c="arrows" class="on">Arrows</button><button type="button" data-c="wheel">Steering</button></div></div><div class="set-row"><span class="k">Sensitivity</span><div class="seg" id="sensSeg"><button type="button" data-s="0.75">Low</button><button type="button" data-s="1" class="on">Med</button><button type="button" data-s="1.3">High</button></div></div><div class="set-row"><span class="k">Sound</span><div class="seg" id="soundSeg"><button type="button" data-m="on" class="on">On</button><button type="button" data-m="off">Mute</button></div></div><button class="btn" id="closeSettingsBtn" type="button">Done</button></div></div><div id="results" class="overlay"><div class="card" id="resCard"></div></div> <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>
<script>
(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
var carOnline=false,remoteCarState=null,lastCarSend=0;
function carSend(msg){try{parent.postMessage(Object.assign({shivagameCar:true},msg),'*');}catch(e){}}
$('carCreateRoom').onclick=function(){carSend({action:'create'});};
$('carJoinRoom').onclick=function(){var code=$('carRoomCode').value.replace(/\D/g,'').slice(0,4);$('carRoomCode').value=code;carSend({action:'join',code:code});};
window.addEventListener('message',function(ev){var d=ev.data;if(!d||!d.shivagameCar)return;if(d.type==='status')$('carOnlineStatus').textContent=d.text;if(d.type==='code')$('carRoomCode').value=d.text;if(d.type==='connected'){carOnline=!!d.text;if(!carOnline)remoteCarState=null;}if(d.type==='state'){carOnline=true;remoteCarState=d.state;}});

if(!window.THREE){$('lede').textContent='Three.js failed to load. Check your connection and reload.';return;}
var clamp=function(v,a,b){return Math.max(a,Math.min(b,v));},lerp=function(a,b,t){return a+(b-a)*t;};
var mod=function(a,n){return((a%n)+n)%n;},approach=function(v,t,s){return v<t?Math.min(v+s,t):Math.max(v-s,t);};
var angDiff=function(a,b){return mod(b-a+Math.PI,Math.PI*2)-Math.PI;};
var st=function(el,v){if(el._v!==v){el.textContent=v;el._v=v;}};
function fmtT(t){t=Math.max(0,t);var m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2);}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

var canvas=$('c'),renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
var FOG=0xe0966a;renderer.setClearColor(FOG);
var scene=new THREE.Scene();scene.fog=new THREE.Fog(FOG,160,1500);
var camera=new THREE.PerspectiveCamera(62,1,1,3200);
var maxAniso=renderer.capabilities.getMaxAnisotropy();
function resize(){var w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();partScale=h*(renderer.getPixelRatio())*0.9;if(pm)pm.uniforms.uS.value=partScale;if(pa)pa.uniforms.uS.value=partScale;}
var partScale=800,pm=null,pa=null;

var sunDir=new THREE.Vector3(-0.45,0.42,-0.8).normalize();
scene.add(new THREE.HemisphereLight(0xffc9a0,0x2a3a2a,0.8));
var sun=new THREE.DirectionalLight(0xffb27a,1.05);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);var sc=sun.shadow.camera;sc.left=-55;sc.right=55;sc.top=55;sc.bottom=-55;sc.near=1;sc.far=400;
scene.add(sun);scene.add(sun.target);

var skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
uniforms:{top:{value:new THREE.Color(0x121a44)},mid:{value:new THREE.Color(0x7a4585)},hor:{value:new THREE.Color(0xf6a064)},sd:{value:sunDir}},
vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
fragmentShader:'uniform vec3 top;uniform vec3 mid;uniform vec3 hor;uniform vec3 sd;varying vec3 vP;void main(){float h=clamp(vP.y,0.0,1.0);vec3 c=mix(hor,mid,smoothstep(0.0,0.22,h));c=mix(c,top,smoothstep(0.18,0.75,h));float s=max(dot(normalize(vP),sd),0.0);c+=vec3(1.0,0.62,0.3)*pow(s,24.0)*0.6+vec3(1.0,0.92,0.75)*pow(s,500.0)*1.6;gl_FragColor=vec4(c,1.0);}'});
var sky=new THREE.Mesh(new THREE.SphereGeometry(1500,32,16),skyMat);scene.add(sky);

function canvasTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=maxAniso;return t;}

var grassTex=canvasTex(128,128,function(g,w,h){g.fillStyle='#2f5d36';g.fillRect(0,0,w,h);var r=mulberry(3);for(var i=0;i<900;i++){g.fillStyle='rgba('+(30+r()*40|0)+','+(80+r()*50|0)+',40,.35)';g.fillRect(r()*w,r()*h,2,2);}});
grassTex.repeat.set(300,300);
var ground=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),new THREE.MeshLambertMaterial({map:grassTex}));
ground.rotation.x=-Math.PI/2;ground.position.y=-0.15;ground.receiveShadow=true;scene.add(ground);

var TRACK_W=20,WALL_D=TRACK_W/2+9;
var ctrl=[[0,0],[120,-10],[220,60],[240,170],[170,250],[60,230],[20,300],[-90,330],[-190,270],[-200,150],[-130,90],[-90,20]].map(function(p){return new THREE.Vector3(p[0],0,p[1]);});
var curve=new THREE.CatmullRomCurve3(ctrl,true,'centripetal');
var N=640,pts=curve.getSpacedPoints(N),L=curve.getLength(),dsAvg=L/N;
var C=[],T=[],Lf=[],Hd=[],i;
for(i=0;i<N;i++)C.push(pts[i].clone());
for(i=0;i<N;i++){var a=C[(i+1)%N],b=C[(i-1+N)%N];var t=new THREE.Vector3(a.x-b.x,0,a.z-b.z).normalize();T.push(t);Lf.push(new THREE.Vector3(t.z,0,-t.x));Hd.push(Math.atan2(t.x,t.z));}
var vlook=[],vc=[];
for(i=0;i<N;i++){var k=Math.abs(angDiff(Hd[i],Hd[(i+6)%N]))/(6*dsAvg);vc.push(clamp(Math.sqrt(36/Math.max(k,1e-4)),20,80));}
for(i=0;i<N;i++){var m=999;for(var j=0;j<30;j++)m=Math.min(m,vc[(i+j)%N]);vlook.push(m);}

var roadTex=canvasTex(256,512,function(g,w,h){g.fillStyle='#34363e';g.fillRect(0,0,w,h);var r=mulberry(5);for(var i=0;i<2500;i++){var v=40+r()*30|0;g.fillStyle='rgba('+v+','+v+','+(v+6)+',.5)';g.fillRect(r()*w,r()*h,2,2);}g.fillStyle='#e9e6df';g.fillRect(14,0,6,h);g.fillRect(w-20,0,6,h);g.fillStyle='#f0c24a';g.fillRect(w/2-3,40,6,150);g.fillRect(w/2-3,296,6,150);});
var kerbTex=canvasTex(32,128,function(g,w,h){for(var y=0;y<4;y++){g.fillStyle=y%2?'#f4efe9':'#d8392f';g.fillRect(0,y*32,w,32);}});
function strip(offA,offB,y,mat,rep){
  var pos=[],uv=[],nor=[],idx=[],dist=0,n=Math.max(1,Math.round(L/rep)),vr=L/n;
  for(var i=0;i<=N;i++){var k=i%N,c=C[k],l=Lf[k];if(i>0)dist+=C[k].distanceTo(C[(i-1)%N]);
    pos.push(c.x+l.x*offA,y,c.z+l.z*offA,c.x+l.x*offB,y,c.z+l.z*offB);
    uv.push(0,dist/vr,1,dist/vr);nor.push(0,1,0,0,1,0);
    if(i<N){var q=2*i;idx.push(q,q+1,q+2,q+1,q+3,q+2);}}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
  var m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;
}
var roadMat=new THREE.MeshLambertMaterial({map:roadTex,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
var kerbMat=new THREE.MeshLambertMaterial({map:kerbTex,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
strip(TRACK_W/2,-TRACK_W/2,0,roadMat,24);
strip(TRACK_W/2+2,TRACK_W/2,0.02,kerbMat,4);
strip(-TRACK_W/2,-TRACK_W/2-2,0.02,kerbMat,4);

(function(){
  var cnt=Math.floor(N/2)*2,geo=new THREE.BoxGeometry(0.8,1.3,dsAvg*2.1);geo.translate(0,0.65,0);
  var im=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:0xffffff}),cnt);
  var d=new THREE.Object3D(),col=new THREE.Color(),n=0;
  for(var s=-1;s<=1;s+=2)for(var i=0;i<N;i+=2){var l=Lf[i];d.position.set(C[i].x+l.x*WALL_D*s,0,C[i].z+l.z*WALL_D*s);d.rotation.set(0,Hd[i],0);d.updateMatrix();im.setMatrixAt(n,d.matrix);col.set((i/2)%2?0xf4efe9:0xd8392f);im.setColorAt(n,col);n++;}
  im.count=n;im.castShadow=false;im.receiveShadow=true;scene.add(im);
})();

(function(){
  var r=mulberry(7),list=[],tries=0;
  while(list.length<420&&tries<7000){tries++;var x=(r()*2-1)*540+20,z=(r()*2-1)*540+160,ok=true;
    for(var i=0;i<N;i+=2){var dx=x-C[i].x,dz=z-C[i].z;if(dx*dx+dz*dz<900){ok=false;break;}}
    if(ok)list.push([x,z,0.8+r()*1.1,r()*6.28]);}
  var tg=new THREE.CylinderGeometry(0.35,0.5,3,6);tg.translate(0,1.5,0);
  var c1=new THREE.ConeGeometry(2.6,5.5,7);c1.translate(0,5,0);var c2=new THREE.ConeGeometry(1.9,4,7);c2.translate(0,8.2,0);
  var a=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({color:0x4a3322}),list.length);
  var b=new THREE.InstancedMesh(c1,new THREE.MeshLambertMaterial({color:0x2f6b3d}),list.length);
  var c=new THREE.InstancedMesh(c2,new THREE.MeshLambertMaterial({color:0x3d8148}),list.length);
  var d=new THREE.Object3D();
  list.forEach(function(t,i){d.position.set(t[0],0,t[1]);d.scale.setScalar(t[2]);d.rotation.set(0,t[3],0);d.updateMatrix();a.setMatrixAt(i,d.matrix);b.setMatrixAt(i,d.matrix);c.setMatrixAt(i,d.matrix);});
  scene.add(a,b,c);
  var mm=new THREE.MeshLambertMaterial({color:0x4a3f73});
  for(var k=0;k<26;k++){var an=k/26*Math.PI*2,rad=950+r()*200,h=140+r()*170;
    var m=new THREE.Mesh(new THREE.ConeGeometry(130+r()*120,h,5),mm);m.position.set(20+Math.sin(an)*rad,h/2-5,160+Math.cos(an)*rad);m.rotation.y=r()*3;scene.add(m);}
})();

var lamps=[];
(function(){
  var g=new THREE.Group();g.position.copy(C[0]);g.rotation.y=Hd[0];scene.add(g);
  var chk=canvasTex(128,32,function(c,w,h){for(var y=0;y<2;y++)for(var x=0;x<8;x++){c.fillStyle=(x+y)%2?'#10131f':'#f4efe9';c.fillRect(x*16,y*16,16,16);}});
  var cp=new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W,2.4),new THREE.MeshBasicMaterial({map:chk,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  cp.rotation.x=-Math.PI/2;cp.position.y=0.04;g.add(cp);
  var dk=new THREE.MeshLambertMaterial({color:0x1a1d33});
  [-1,1].forEach(function(s){var p=new THREE.Mesh(new THREE.BoxGeometry(1.2,10,1.2),dk);p.position.set(s*12.3,5,0);p.castShadow=true;g.add(p);});
  var ban=canvasTex(1024,128,function(c,w,h){c.fillStyle='#10132b';c.fillRect(0,0,w,h);for(var y=0;y<4;y++)for(var x=0;x<32;x++)if((x+y)%2===0&&(x<3||x>=29)){c.fillStyle='#f4efe9';c.fillRect(x*32,y*32,32,32);}c.fillStyle='#ff8a3d';c.font='700 70px "Chakra Petch",Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('START / FINISH',w/2,h/2+4);});
  ban.repeat.set(1,1);ban.wrapS=ban.wrapT=THREE.ClampToEdgeWrapping;
  var bm=new THREE.Mesh(new THREE.PlaneGeometry(24,3),new THREE.MeshBasicMaterial({map:ban,side:THREE.DoubleSide}));bm.position.set(0,9.5,0);bm.rotation.y=Math.PI;g.add(bm);
  var bar=new THREE.Mesh(new THREE.BoxGeometry(25,3.2,0.5),dk);bar.position.set(0,9.5,0.3);g.add(bar);
  for(var i=0;i<3;i++){var m=new THREE.MeshBasicMaterial({color:0x331111});var s=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,8),m);s.position.set((i-1)*2.2,7.4,-0.4);g.add(s);lamps.push(m);}
})();

function makeParticles(max,additive,drag,grav){
  var geo=new THREE.BufferGeometry(),pos=new Float32Array(max*3),col=new Float32Array(max*3),sz=new Float32Array(max),al=new Float32Array(max);
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('pcolor',new THREE.BufferAttribute(col,3));geo.setAttribute('size',new THREE.BufferAttribute(sz,1));geo.setAttribute('alpha',new THREE.BufferAttribute(al,1));
  var mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{uS:{value:partScale}},
    vertexShader:'attribute vec3 pcolor;attribute float size;attribute float alpha;uniform float uS;varying vec3 vC;varying float vA;void main(){vC=pcolor;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*uS/(-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord-0.5)*2.0;float a=smoothstep(1.0,0.15,r)*vA;if(a<0.01)discard;gl_FragColor=vec4(vC,a);}'});
  var pts=new THREE.Points(geo,mat);pts.frustumCulled=false;scene.add(pts);
  var P=[],head=0;for(var i=0;i<max;i++)P.push({life:0,max:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,s0:1,s1:1,a:1});
  return{mat:mat,
    emit:function(x,y,z,vx,vy,vz,life,s0,s1,r,g,b,a0){var p=P[head],q=head;head=(head+1)%max;p.life=p.max=life;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.s0=s0;p.s1=s1;p.a=a0;col[q*3]=r;col[q*3+1]=g;col[q*3+2]=b;},
    update:function(dt){for(var i=0;i<max;i++){var p=P[i];if(p.life<=0)continue;p.life-=dt;if(p.life<=0){al[i]=0;sz[i]=0;continue;}
      var d=Math.max(0,1-drag*dt);p.vx*=d;p.vy=p.vy*d+grav*dt;p.vz*=d;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      var t=1-p.life/p.max;pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;sz[i]=p.s0+(p.s1-p.s0)*t;al[i]=p.a*(1-t);}
      geo.attributes.position.needsUpdate=geo.attributes.size.needsUpdate=geo.attributes.alpha.needsUpdate=true;},
    clear:function(){for(var i=0;i<max;i++){P[i].life=0;al[i]=0;sz[i]=0;}}};
}
var smoke=makeParticles(450,false,1.5,0.6),fxp=makeParticles(320,true,1.0,-6);pm=smoke.mat;pa=fxp.mat;
function sparks(x,y,z,n,r,g,b,spd){for(var i=0;i<n;i++){var a=Math.random()*6.28,s=spd*(0.4+Math.random());fxp.emit(x,y,z,Math.cos(a)*s,Math.random()*spd*0.7,Math.sin(a)*s,0.35+Math.random()*0.35,0.7,0.1,r,g,b,1);}}

function makeCar(color){
  var g=new THREE.Group(),body=new THREE.Group();g.add(body);
  var paint=new THREE.MeshPhongMaterial({color:color,specular:0x888888,shininess:60}),dark=new THREE.MeshLambertMaterial({color:0x14161b}),glass=new THREE.MeshPhongMaterial({color:0x0b1626,specular:0xaaaaaa,shininess:90}),white=new THREE.MeshLambertMaterial({color:0xf4efe9});
  function box(w,h,d,m,x,y,z){var b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);body.add(b);return b;}
  box(1.9,0.45,4.4,paint,0,0.55,0);box(1.5,0.26,1.4,paint,0,0.42,2.6);box(1.25,0.4,1.7,glass,0,0.98,-0.2);box(1.1,0.07,1.2,paint,0,1.2,-0.2);
  box(0.3,0.03,4.3,white,0,0.79,0);box(0.3,0.3,1.8,dark,1.02,0.45,-0.1);box(0.3,0.3,1.8,dark,-1.02,0.45,-0.1);
  box(2.0,0.08,0.7,dark,0,0.3,3.1);box(2.1,0.08,0.7,paint,0,1.25,-2.25);box(0.08,0.55,0.15,dark,0.6,0.95,-2.2);box(0.08,0.55,0.15,dark,-0.6,0.95,-2.2);
  var hl=new THREE.MeshBasicMaterial({color:0xfff4cf});box(0.4,0.14,0.08,hl,0.6,0.6,2.21);box(0.4,0.14,0.08,hl,-0.6,0.6,2.21);
  var tail=new THREE.MeshBasicMaterial({color:0x992020});box(0.55,0.12,0.06,tail,0.55,0.66,-2.21);box(0.55,0.12,0.06,tail,-0.55,0.66,-2.21);
  var wheels=[],tire=new THREE.MeshLambertMaterial({color:0x101114}),rim=new THREE.MeshLambertMaterial({color:0xb9bcc6}),tg=new THREE.CylinderGeometry(0.42,0.42,0.38,22),rg=new THREE.CylinderGeometry(0.26,0.26,0.4,12);
  tg.rotateZ(Math.PI/2);rg.rotateZ(Math.PI/2);
  [[1,1.45,true],[-1,1.45,true],[1,-1.4,false],[-1,-1.4,false]].forEach(function(w){
    var pivot=new THREE.Group(),spin=new THREE.Group();pivot.position.set(w[0]*1.02,0.42,w[1]);pivot.add(spin);spin.add(new THREE.Mesh(tg,tire));spin.add(new THREE.Mesh(rg,rim));
    var mk=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.07,0.32),dark);spin.add(mk);body.add(pivot);wheels.push({pivot:pivot,spin:spin,front:w[2]});});
  g.traverse(function(o){if(o.isMesh)o.castShadow=true;});
  scene.add(g);return{g:g,body:body,paint:paint,tail:tail,wheels:wheels};
}
var PALETTE=['#2f7bff','#ff4d4d','#ffc233','#38d6a3','#e8e8f0','#b06cff'];
var settings={laps:3,color:PALETTE[0],ctrl:'arrows',touch:'on',sens:1,muted:false};
try{var sv=JSON.parse(localStorage.getItem('apex-set')||'null');if(sv){settings.laps=sv.laps||3;settings.color=sv.color||PALETTE[0];settings.ctrl=sv.ctrl||'arrows';settings.touch=sv.touch||'on';settings.sens=sv.sens||1;settings.muted=!!sv.muted;}}catch(e){}
var player={x:0,z:0,h:0,vx:0,vz:0,steer:0,P:0,lastS:0,idx:0,lat:0,s:0,boost:0,nitro:0,nitroOn:false,finished:false,finishT:0,car:makeCar(settings.color),slip:0,acc:0,pitch:0,roll:0};
var AIS=[],skills=[0.93,0.97,0.89],aiCols=[];
function pickAICols(){aiCols=PALETTE.filter(function(c){return c!==settings.color;}).slice(0,3);}
pickAICols();
for(i=0;i<3;i++)AIS.push({car:makeCar(aiCols[i]),skill:skills[i],name:'Rival '+(i+1),P:0,off:0,target:0,laneT:0,speed:0,x:0,z:0,h:0,finished:false,finishT:0,st:false,prevOff:0});
function recolor(){pickAICols();player.car.paint.color.set(settings.color);AIS.forEach(function(a,i){a.car.paint.color.set(aiCols[i]);});}

function locate(c){
  var best=1e18,bi=c.idx;
  for(var k=-14;k<=14;k++){var j=(c.idx+k+N)%N,dx=c.x-C[j].x,dz=c.z-C[j].z,d=dx*dx+dz*dz;if(d<best){best=d;bi=j;}}
  c.idx=bi;var dx2=c.x-C[bi].x,dz2=c.z-C[bi].z;
  c.lat=dx2*Lf[bi].x+dz2*Lf[bi].z;c.s=bi+clamp((dx2*T[bi].x+dz2*T[bi].z)/dsAvg,-0.5,0.5);
}
function progress(c){var d=c.s-c.lastS;if(d>N/2)d-=N;if(d<-N/2)d+=N;c.P+=d;c.lastS=c.s;}

var padTex=canvasTex(128,256,function(g,w,h){g.shadowColor='#3fe0ff';g.shadowBlur=10;g.fillStyle='rgba(63,224,255,.95)';[8,93,178].forEach(function(y){g.beginPath();g.moveTo(10,y);g.lineTo(64,y+46);g.lineTo(118,y);g.lineTo(118,y+24);g.lineTo(64,y+70);g.lineTo(10,y+24);g.closePath();g.fill();});});
var pads=[],padFr=[0.14,0.33,0.52,0.70,0.88],padOff=[0,4,-4,0,3];
padFr.forEach(function(f,k){var ix=Math.round(N*f),m=new THREE.Mesh(new THREE.PlaneGeometry(10,12),new THREE.MeshBasicMaterial({map:padTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  m.rotation.order='YXZ';m.rotation.x=-Math.PI/2;m.rotation.y=0;var grp=new THREE.Group();grp.add(m);var px=C[ix].x+Lf[ix].x*padOff[k],pz=C[ix].z+Lf[ix].z*padOff[k];grp.position.set(px,0.06,pz);grp.rotation.y=Hd[ix];scene.add(grp);pads.push({x:px,z:pz,cd:0});});
var orbs=[],orbMat=new THREE.MeshBasicMaterial({color:0x3fe0ff}),haloMat=new THREE.MeshBasicMaterial({color:0x3fe0ff,transparent:true,opacity:0.22,depthWrite:false,blending:THREE.AdditiveBlending});
var orbGeo=new THREE.OctahedronGeometry(0.85,0),haloGeo=new THREE.SphereGeometry(1.7,12,8),offs=[0,-5,5,0,5,-5,0];
for(i=0;i<14;i++){var oi=Math.round(N*(0.02+(i+0.5)/14*0.96))%N,og=new THREE.Group();og.add(new THREE.Mesh(orbGeo,orbMat),new THREE.Mesh(haloGeo,haloMat));
  var ox=C[oi].x+Lf[oi].x*offs[i%7],oz=C[oi].z+Lf[oi].z*offs[i%7];og.position.set(ox,1.5,oz);scene.add(og);orbs.push({g:og,x:ox,z:oz,alive:true,ph:i});}
function respawnOrbs(){orbs.forEach(function(o){o.alive=true;o.g.visible=true;});}

var tasks=[],raceT=0,simT=0,lastLap=0,lapStart=0,bestLap=0,state='menu',cdT=0,cdLast=-1,view=0,camAng=0,shake=0,fovNow=62,wrongOn=false;
function parTime(){return Math.round(settings.laps*L/46);}
function buildTasks(){
  tasks=[{k:'orbs',label:'Collect 12 energy orbs',t:12,v:0},{k:'pads',label:'Hit 4 boost pads',t:4,v:0},{k:'drift',label:'Drift for 8 seconds',t:8,v:0,dec:1},
    {k:'pass',label:'Overtake rivals 4 times',t:4,v:0},{k:'par',label:'Finish under '+fmtT(parTime()).replace(/\.\d+$/,''),t:1,v:0,fin:true},{k:'pod',label:'Finish on the podium',t:1,v:0,fin:true}];
  var el=$('tasks');el.innerHTML='';
  tasks.forEach(function(t){var d=document.createElement('div');d.className='task';d.innerHTML='<span class="chk"></span><span class="lbl"></span><span class="val"></span><span class="bar"><i></i></span>';d.children[1].textContent=t.label;el.appendChild(d);t.el=d;t.done=false;});
}
function taskAdd(k,n){var t=tasks.filter(function(x){return x.k===k;})[0];if(!t||t.done)return;t.v=Math.min(t.t,t.v+n);if(t.v>=t.t-1e-6){t.done=true;t.el.classList.add('done');toast('Task complete: '+t.label.replace(/^(Collect|Hit|Drift for|Overtake)\s/,''),'good');beep(880,0.12,'triangle',0.15,1320);}}
function renderTasks(){tasks.forEach(function(t){var v=t.el.children[2],b=t.el.children[3].firstChild;
  if(t.fin){st(v,t.done?'✓':(t.failed?'✗':'—'));b.style.width=t.done?'100%':'0';}
  else{st(v,t.done?'✓':(t.dec?t.v.toFixed(1):Math.floor(t.v))+'/'+t.t);b.style.width=(t.v/t.t*100)+'%';}});}

var AC=null,master=null,eng=null,skid=null,muted=false;
function initAudio(){
  if(AC){if(AC.resume)AC.resume();return;}
  try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=muted?0:0.5;master.connect(AC.destination);
    var o1=AC.createOscillator(),o2=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain();o1.type='sawtooth';o2.type='square';f.type='lowpass';f.frequency.value=700;g.gain.value=0;o1.connect(f);o2.connect(f);f.connect(g);g.connect(master);o1.start();o2.start();eng={o1:o1,o2:o2,f:f,g:g};
    var buf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate),d=buf.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    var ns=AC.createBufferSource();ns.buffer=buf;ns.loop=true;var nf=AC.createBiquadFilter();nf.type='bandpass';nf.frequency.value=1800;nf.Q.value=0.8;var ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(master);ns.start();skid={ng:ng};
  }catch(e){AC=null;}
}
function beep(freq,dur,type,vol,slide){if(!AC)return;try{var o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.type=type||'sine';o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);g.gain.setValueAtTime(vol||0.2,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.02);}catch(e){}}
function engineSound(speed,thr,drift){if(!AC||!eng)return;var t=AC.currentTime,gear=Math.min(5,Math.floor(speed/15)),rpm=clamp((speed-gear*15)/15,0,1),fr=60+rpm*100+gear*14;
  eng.o1.frequency.setTargetAtTime(fr,t,0.05);eng.o2.frequency.setTargetAtTime(fr/2,t,0.05);eng.f.frequency.setTargetAtTime(500+rpm*700+thr*500,t,0.05);eng.g.gain.setTargetAtTime(state==='racing'||state==='countdown'?0.05+thr*0.06:0,t,0.08);skid.ng.gain.setTargetAtTime(drift?0.07:0,t,0.05);}
function silence(){if(AC&&eng){eng.g.gain.value=0;skid.ng.gain.value=0;}}

function toast(t,kind){var e=$('toast');e.textContent=t;e.className='';void e.offsetWidth;e.className='show '+(kind||'');}
function countShow(t){var e=$('count');e.textContent=t;e.className='';void e.offsetWidth;e.className='show';}
var keys={},tch={};
addEventListener('keydown',function(e){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code)>=0)e.preventDefault();
  keys[e.code]=true;if(e.repeat)return;
  if(e.code==='KeyC')view=(view+1)%3;if(e.code==='KeyM'){muted=!muted;if(master)master.gain.value=muted?0:0.5;}
  if(e.code==='KeyP'||e.code==='Escape')togglePause();});
addEventListener('keyup',function(e){keys[e.code]=false;});
addEventListener('blur',function(){keys={};tch={};});
document.addEventListener('visibilitychange',function(){if(document.hidden&&(state==='racing'||state==='countdown'))togglePause(true);});
document.querySelectorAll('.tb').forEach(function(b){var k=b.dataset.k;function on(e){e.preventDefault();tch[k]=true;b.classList.add('on');}function off(){tch[k]=false;b.classList.remove('on');}
  b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off);b.addEventListener('contextmenu',function(e){e.preventDefault();});});
var wheelSteer=0,wheelTarget=0,wheelAngle=0,wheelLastAng=0,wheelActive=false,wheelCx=0,wheelCy=0;
function setWheelVisual(val){var w=$('steerWheel');if(w)w.style.transform='rotate('+(val*78).toFixed(1)+'deg)';}
(function(){
  var wrap=$('wheelWrap');if(!wrap)return;
  wrap.addEventListener('pointerdown',function(e){
    e.preventDefault();var r=wrap.getBoundingClientRect();
    wheelCx=r.left+r.width/2;wheelCy=r.top+r.height/2;
    wheelLastAng=Math.atan2(e.clientY-wheelCy,e.clientX-wheelCx);
    wheelActive=true;
    try{wrap.setPointerCapture(e.pointerId);}catch(err){}
  });
  wrap.addEventListener('pointermove',function(e){
    if(!wheelActive)return;
    var a=Math.atan2(e.clientY-wheelCy,e.clientX-wheelCx);
    var d=a-wheelLastAng;
    while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
    wheelLastAng=a;
    wheelAngle=clamp(wheelAngle+d,-1.45,1.45);
    var norm=wheelAngle/1.15;
    if(Math.abs(norm)<0.04)norm=0;
    wheelTarget=clamp(norm*(settings.sens||1),-1,1);
  });
  function endWheel(){wheelActive=false;wheelTarget=0;}
  wrap.addEventListener('pointerup',endWheel);
  wrap.addEventListener('pointercancel',endWheel);
  wrap.addEventListener('lostpointercapture',endWheel);
})();
function getInput(){
  var keyboardSteer=clamp(((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0))*(settings.sens||1),-1,1);
  var touchSteer=clamp(((tch.right?1:0)-(tch.left?1:0))*(settings.sens||1),-1,1);
  var stVal=settings.ctrl==='wheel'&&wheelActive?wheelSteer:
    (keys.KeyA||keys.KeyD||keys.ArrowLeft||keys.ArrowRight?keyboardSteer:touchSteer);
  return{gas:!!(keys.KeyW||keys.ArrowUp||tch.gas),brake:!!(keys.KeyS||keys.ArrowDown||tch.brake),steer:stVal,drift:!!(keys.Space||tch.drift),nitro:!!(keys.ShiftLeft||keys.ShiftRight||keys.KeyN||tch.nitro)};
}

var sw=$('swatches');PALETTE.forEach(function(c){var b=document.createElement('button');b.className='sw';b.style.background=c;b.setAttribute('aria-label','Car colour '+c);b.onclick=function(){settings.color=c;recolor();syncMenu();saveSet();};sw.appendChild(b);});
function syncMenu(){[].forEach.call(sw.children,function(b,i){b.classList.toggle('on',PALETTE[i]===settings.color);});[].forEach.call($('lapSeg').children,function(b){b.classList.toggle('on',+b.dataset.n===settings.laps);});
  var best=null;try{best=localStorage.getItem('apex-best-'+settings.laps);}catch(e){}$('bestLine').textContent=best?'Best '+settings.laps+'-lap time: '+fmtT(+best):'Track length '+(L/1000).toFixed(2)+' km. Par time for '+settings.laps+' laps is '+fmtT(parTime()).replace(/\.\d+$/,'')+'.';}
function saveSet(){try{localStorage.setItem('apex-set',JSON.stringify(settings));}catch(e){}}
[].forEach.call($('lapSeg').children,function(b){b.onclick=function(){settings.laps=+b.dataset.n;syncMenu();saveSet();};});
function applySettings(){
  document.body.classList.toggle('touch-wheel',settings.ctrl==='wheel');
  document.body.classList.remove('touch-off');
  muted=!!settings.muted;if(master)master.gain.value=muted?0:0.5;
  [].forEach.call($('ctrlSeg').children,function(b){b.classList.toggle('on',b.dataset.c===settings.ctrl);});
  [].forEach.call($('sensSeg').children,function(b){b.classList.toggle('on',+b.dataset.s===+(settings.sens||1));});
  [].forEach.call($('soundSeg').children,function(b){b.classList.toggle('on',(b.dataset.m==='off')===muted);});
}
var settingsReturn='menu';
function openSettings(from){settingsReturn=from;$('settingsOverlay').classList.add('on');applySettings();}
function closeSettings(){$('settingsOverlay').classList.remove('on');saveSet();}
$('settingsBtn').onclick=function(){openSettings('menu');};
$('pauseSettingsBtn').onclick=function(){openSettings('pause');};
$('closeSettingsBtn').onclick=closeSettings;
[].forEach.call($('ctrlSeg').children,function(b){b.onclick=function(){settings.ctrl=b.dataset.c;applySettings();saveSet();};});
[].forEach.call($('sensSeg').children,function(b){b.onclick=function(){settings.sens=+b.dataset.s;applySettings();saveSet();};});
[].forEach.call($('soundSeg').children,function(b){b.onclick=function(){settings.muted=b.dataset.m==='off';applySettings();saveSet();};});
applySettings();
$('startBtn').onclick=startRace;$('resumeBtn').onclick=function(){togglePause(false);};$('quitBtn').onclick=showMenu;

var GRID=[{r:0,s:-1},{r:0,s:1},{r:1,s:-1},{r:1,s:1}];
function placeOnGrid(c,slot,isAI){var g=GRID[slot],back=8+g.r*9,ix=mod(N-Math.round(back/dsAvg),N),off=g.s*4.2;
  c.x=C[ix].x+Lf[ix].x*off;c.z=C[ix].z+Lf[ix].z*off;c.h=Hd[ix];c.idx=ix;c.vx=c.vz=0;locate(c);c.lastS=c.s;c.P=-(back/dsAvg);if(isAI){c.off=off;c.target=off;c.speed=0;c.finished=false;c.laneT=2;}}
function resetRace(){
  settings.laps=settings.laps||3;buildTasks();smoke.clear();fxp.clear();respawnOrbs();pads.forEach(function(p){p.cd=0;});
  placeOnGrid(player,2,false);player.steer=0;player.boost=0;player.nitro=0;player.nitroOn=false;player.finished=false;player.slip=0;
  var s=[0,1,3];AIS.forEach(function(a,i){placeOnGrid(a,s[i],true);});
  raceT=0;simT=0;lastLap=0;lapStart=0;bestLap=0;shake=0;camAng=player.h;wrongOn=false;$('wrong').style.display='none';
  lamps.forEach(function(m){m.color.setHex(0x331111);});
  syncCars();renderTasks();
}
function startRace(){initAudio();resetRace();state='countdown';cdT=0;cdLast=-1;document.body.classList.add('live');$('menu').classList.remove('on');$('results').classList.remove('on');$('pause').classList.remove('on');}
function showMenu(){state='menu';document.body.classList.remove('live');['pause','results'].forEach(function(i){$(i).classList.remove('on');});$('menu').classList.add('on');silence();resetRace();syncMenu();}
var pausedFrom=null;
function togglePause(force){
  if(state==='paused'&&force!==true){state=pausedFrom;$('pause').classList.remove('on');return;}
  if((state==='racing'||state==='countdown')&&force!==false){pausedFrom=state;state='paused';$('pause').classList.add('on');silence();}
}
function finishRace(){
  state='finished';player.finished=true;player.finishT=raceT;
  var place=1;AIS.forEach(function(a){if(a.finished)place++;});
  var par=tasks.filter(function(t){return t.k==='par';})[0],pod=tasks.filter(function(t){return t.k==='pod';})[0];
  if(raceT<=parTime()){par.v=1;par.done=true;par.el.classList.add('done');}else{par.failed=true;par.el.classList.add('fail');}
  if(place<=3){pod.v=1;pod.done=true;pod.el.classList.add('done');}else{pod.failed=true;pod.el.classList.add('fail');}
  renderTasks();toast(place===1?'Victory!':'Finished P'+place,place<=3?'good':'warn');beep(660,0.5,'triangle',0.2,990);
  var best=null,isNew=false;try{best=+localStorage.getItem('apex-best-'+settings.laps)||null;if(!best||raceT<best){localStorage.setItem('apex-best-'+settings.laps,String(raceT));isNew=true;}}catch(e){}
  setTimeout(function(){if(state!=='finished')return;showResults(place,isNew);},2600);
}
function showResults(place,isNew){
  var ord=['1st','2nd','3rd','4th'],done=tasks.filter(function(t){return t.done;}).length;
  var h='<p class="eyebrow">'+(isNew?'New best time':'Race complete')+'</p><h1>'+ord[place-1]+' place</h1><div class="stats"><div class="cell"><span class="k">Total</span><b>'+fmtT(player.finishT)+'</b></div><div class="cell"><span class="k">Best lap</span><b>'+fmtT(bestLap)+'</b></div><div class="cell"><span class="k">Tasks</span><b>'+done+'/6</b></div></div><div class="res">';
  tasks.forEach(function(t){h+='<div class="task'+(t.done?' done':'')+(t.failed?' fail':'')+'"><span class="chk"></span><span>'+t.label+'</span><span class="val">'+(t.done?'✓':(t.fin?'✗':(t.dec?t.v.toFixed(1):Math.floor(t.v))+'/'+t.t))+'</span></div>';});
  h+='</div><button class="btn" id="againBtn">Race again</button><button class="btn alt" id="menuBtn">Menu</button>';
  $('resCard').innerHTML=h;$('results').classList.add('on');$('againBtn').onclick=startRace;$('menuBtn').onclick=showMenu;silence();
}

function hit(vn,nx,nz,p){shake=Math.max(shake,Math.min(1,vn/30));if(vn>4){sparks(p.x+nx*1.1,0.6,p.z+nz*1.1,10,1,0.8,0.3,7);beep(90,0.18,'square',0.25,40);}}
function stepPlayer(dt,inp){
  var p=player,fx=Math.sin(p.h),fz=Math.cos(p.h),lx=Math.cos(p.h),lz=-Math.sin(p.h);
  var vlon=p.vx*fx+p.vz*fz,vlat=p.vx*lx+p.vz*lz;
  var tgt=inp.steer;p.steer=lerp(p.steer,tgt,1-Math.exp(-dt*(settings.ctrl==='wheel'?14:10)));
  var nOn=inp.nitro&&p.nitro>0&&vlon>5;if(nOn)p.nitro=Math.max(0,p.nitro-0.3*dt);p.nitroOn=nOn;
  var bst=p.boost>0;if(bst)p.boost-=dt;
  var acc=0;if(inp.gas)acc+=30*(1-clamp(vlon/84,0,1));
  if(inp.brake)acc-=vlon>1?58:20;
  if(nOn)acc+=34;if(bst)acc+=40;
  acc-=Math.sign(vlon)*(2.5+0.0013*vlon*vlon);
  var v2=vlon+acc*dt;if(!inp.gas&&!inp.brake&&Math.abs(v2)<0.6)v2=0;
  if(!inp.gas&&inp.brake&&vlon>0&&v2<0)v2=0;
  vlon=v2;p.acc=lerp(p.acc,acc,1-Math.exp(-dt*6));
  if(inp.drift)vlon-=Math.sign(vlon)*Math.min(Math.abs(vlon),9*dt);
  var off=Math.abs(p.lat)>TRACK_W/2+2.2,cap=off?30:(nOn||bst?98:72);
  if(vlon>cap)vlon=Math.max(cap,vlon-(off?60:25)*dt);if(vlon<-16)vlon=-16;
  var sp=clamp(Math.abs(vlon)/72,0,1),rev=vlon<0?-1:1;
  var steerRate=(2.05-1.15*sp)*clamp(Math.abs(vlon)/6.5,0,1);
  var yaw=p.steer*steerRate*rev*(inp.drift?1.35:1);
  p.h-=yaw*dt;
  var latForce=-p.steer*Math.abs(vlon)*(inp.drift?8.5:1.6)*rev;
  vlat+=latForce*dt;
  var grip=inp.drift?2.4:(16.5-4.0*sp);if(off)grip*=0.68;
  vlat*=Math.exp(-grip*dt);
  vlat=clamp(vlat,inp.drift?-24:-(5.5+4.5*sp),inp.drift?24:(5.5+4.5*sp));
  fx=Math.sin(p.h);fz=Math.cos(p.h);lx=Math.cos(p.h);lz=-Math.sin(p.h);
  p.vx=fx*vlon+lx*vlat;p.vz=fz*vlon+lz*vlat;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vlon=vlon;p.vlat=vlat;p.off=off;
  locate(p);
  var lim=WALL_D-1.4;
  if(Math.abs(p.lat)>lim){var sg=Math.sign(p.lat),ov=Math.abs(p.lat)-lim,nx=Lf[p.idx].x*sg,nz=Lf[p.idx].z*sg;p.x-=nx*ov;p.z-=nz*ov;var vn=p.vx*nx+p.vz*nz;
    if(vn>0){p.vx-=nx*vn*1.6;p.vz-=nz*vn*1.6;p.vx*=0.9;p.vz*=0.9;hit(vn,nx,nz,p);}locate(p);}
  progress(p);
  if(inp.drift&&Math.abs(vlat)>4.5&&Math.abs(vlon)>20&&!off){taskAdd('drift',dt);}
  pads.forEach(function(pd){pd.cd=Math.max(0,pd.cd-dt);if(pd.cd===0){var dx=p.x-pd.x,dz=p.z-pd.z;if(dx*dx+dz*dz<42){pd.cd=2.5;p.boost=1.8;taskAdd('pads',1);toast('Boost!','boost');beep(300,0.5,'sawtooth',0.18,900);}}});
  orbs.forEach(function(o){if(!o.alive)return;var dx=p.x-o.x,dz=p.z-o.z;if(dx*dx+dz*dz<12){o.alive=false;o.g.visible=false;p.nitro=Math.min(1,p.nitro+0.14);taskAdd('orbs',1);sparks(o.x,1.5,o.z,14,0.25,0.88,1,6);beep(1000,0.1,'sine',0.14,1500);}});
}
function aiStep(a,dt){
  var i0=mod(Math.floor(a.P),N),fr=a.P-Math.floor(a.P);
  var tv=Math.min(62*a.skill,vlook[i0]*a.skill),rb=clamp(1+(player.P-a.P)*0.0009,0.93,1.07);tv=Math.min(tv*rb,70);
  a.speed=a.speed<tv?Math.min(tv,a.speed+24*dt):Math.max(tv,a.speed-34*dt);a.P+=a.speed*dt/dsAvg;
  a.laneT-=dt;if(a.laneT<=0){a.target=(Math.random()*2-1)*6;a.laneT=3+Math.random()*4;}
  var dP=(player.P-a.P)*dsAvg;if(dP>0&&dP<16&&Math.abs(player.lat-a.off)<3.2)a.target=clamp(a.off+(player.lat>a.off?-4:4),-7,7);
  a.prevOff=a.off;a.off=approach(a.off,a.target,4.2*dt);
  placeAI(a);
  if(!a.finished&&a.P>=settings.laps*N){a.finished=true;a.finishT=simT;}
}
function placeAIVisual(a){a.car.g.position.set(a.x,0,a.z);a.car.g.rotation.y=a.h;}
function placeAI(a){
  var i0=mod(Math.floor(a.P),N),i1=(i0+1)%N,fr=a.P-Math.floor(a.P);
  var lx=lerp(Lf[i0].x,Lf[i1].x,fr),lz=lerp(Lf[i0].z,Lf[i1].z,fr),ln=Math.hypot(lx,lz)||1;lx/=ln;lz/=ln;
  a.x=lerp(C[i0].x,C[i1].x,fr)+lx*a.off;a.z=lerp(C[i0].z,C[i1].z,fr)+lz*a.off;
  a.h=Math.atan2(lerp(T[i0].x,T[i1].x,fr),lerp(T[i0].z,T[i1].z,fr))+clamp(a.target-a.off,-3,3)*0.03;
  a.turn=angDiff(Hd[i0],Hd[(i0+4)%N]);
}
function carCollide(){
  var p=player,fx=Math.sin(p.h),fz=Math.cos(p.h);
  AIS.forEach(function(a){var afx=Math.sin(a.h),afz=Math.cos(a.h);
    for(var m=-1;m<=1;m+=2)for(var n=-1;n<=1;n+=2){
      var px=p.x+fx*1.2*m,pz=p.z+fz*1.2*m,ax=a.x+afx*1.2*n,az=a.z+afz*1.2*n,dx=px-ax,dz=pz-az,d=Math.hypot(dx,dz);
      if(d<2.3&&d>0.001){var nx=dx/d,nz=dz/d,ov=2.3-d;p.x+=nx*ov*0.6;p.z+=nz*ov*0.6;
        var vn=p.vx*nx+p.vz*nz;if(vn<0){p.vx-=nx*vn*1.2;p.vz-=nz*vn*1.2;p.vx*=0.97;p.vz*=0.97;hit(-vn*1.5,nx,nz,p);}
        a.speed*=0.995;a.off+=clamp((a.x-p.x)*Lf[mod(Math.floor(a.P),N)].x+(a.z-p.z)*Lf[mod(Math.floor(a.P),N)].z,-1,1)*0.05;}}
  });
}
function rankOf(){var r=1,p=player;AIS.forEach(function(a){if(p.finished){if(a.finished&&a.finishT<p.finishT)r++;}else if(a.finished||a.P>p.P)r++;});return r;}

function syncCars(){
  var c=player.car;c.g.position.set(player.x,0,player.z);c.g.rotation.y=player.h;
  AIS.forEach(function(a){placeAI(a);a.car.g.position.set(a.x,0,a.z);a.car.g.rotation.y=a.h;});
}
function animCar(car,speed,steer,dt,roll,pitch,brake){
  car.wheels.forEach(function(w){w.spin.rotation.x+=speed/0.42*dt;if(w.front)w.pivot.rotation.y=-steer*0.45;});
  car.body.rotation.z=lerp(car.body.rotation.z,roll,1-Math.exp(-dt*10));car.body.rotation.x=lerp(car.body.rotation.x,pitch,1-Math.exp(-dt*10));
  car.tail.color.setHex(brake?0xff3030:0x992020);
}
function effects(dt,inp){
  var p=player,fx=Math.sin(p.h),fz=Math.cos(p.h),lx=Math.cos(p.h),lz=-Math.sin(p.h),spd=Math.hypot(p.vx,p.vz),i;
  var drifting=!!inp.drift&&Math.abs(p.vlat||0)>4.5&&spd>18&&!p.off;
  for(i=-1;i<=1;i+=2){var wx=p.x-fx*1.4+lx*i,wz=p.z-fz*1.4+lz*i;
    if(drifting||(inp.brake&&p.vlon>30)){smoke.emit(wx,0.25,wz,(Math.random()-0.5)*1.5,0.8,(Math.random()-0.5)*1.5,0.8,1.0,3.6,0.86,0.86,0.88,drifting?0.5:0.3);}
    if(p.off&&spd>8){smoke.emit(wx,0.2,wz,(Math.random()-0.5)*3,1.5,(Math.random()-0.5)*3,0.7,0.9,3,0.55,0.42,0.28,0.55);}}
  if(p.nitroOn||p.boost>0){for(i=0;i<3;i++){var ex=p.x-fx*2.4+lx*(Math.random()-0.5)*0.8,ez=p.z-fz*2.4+lz*(Math.random()-0.5)*0.8;fxp.emit(ex,0.65,ez,-p.vx*0.2-fx*6,(Math.random()-0.5),-p.vz*0.2-fz*6,0.25,1.0,0.2,p.boost>0?0.4:0.3,p.boost>0?0.9:0.7,1,0.9);}}
}
function updateCamera(dt){
  var p=player,spd=Math.hypot(p.vx,p.vz),sp=clamp(spd/72,0,1),tgt=p.h;
  if(spd>8)tgt=p.h+angDiff(p.h,Math.atan2(p.vx,p.vz))*0.35;
  camAng+=angDiff(camAng,tgt)*Math.min(1,dt*(view===0?5.5:4));
  var dist=view===0?8.5+spd*0.03:13.5+spd*0.04,hg=view===0?3.4:6.2,fa=Math.sin(camAng),fb=Math.cos(camAng);
  if(view===2){camera.position.set(p.x+Math.sin(p.h)*0.3,1.5,p.z+Math.cos(p.h)*0.3);camera.lookAt(p.x+Math.sin(p.h)*30,1.2,p.z+Math.cos(p.h)*30);camera.rotateZ(p.steer*0.045*sp);}
  else{camera.position.set(p.x-fa*dist,hg,p.z-fb*dist);camera.lookAt(p.x+fa*10,1.3,p.z+fb*10);}
  shake=Math.max(0,shake-dt*2.2);if(shake>0){camera.position.x+=(Math.random()-0.5)*shake*0.7;camera.position.y+=(Math.random()-0.5)*shake*0.5;}
  var tf=62+sp*14+((p.boost>0||p.nitroOn)?9:0);fovNow=lerp(fovNow,tf,1-Math.exp(-dt*4));if(Math.abs(camera.fov-fovNow)>0.05){camera.fov=fovNow;camera.updateProjectionMatrix();}
}
var miniBase=null,mb={};
function buildMini(){
  var c=document.createElement('canvas');c.width=c.height=280;var g=c.getContext('2d'),minx=1e9,maxx=-1e9,minz=1e9,maxz=-1e9;
  C.forEach(function(q){minx=Math.min(minx,q.x);maxx=Math.max(maxx,q.x);minz=Math.min(minz,q.z);maxz=Math.max(maxz,q.z);});
  var s=Math.min(252/(maxx-minx),252/(maxz-minz));mb={s:s,ox:(280-(maxx-minx)*s)/2,oz:(280-(maxz-minz)*s)/2,minx:minx,minz:minz};
  g.lineJoin='round';g.lineCap='round';g.beginPath();C.forEach(function(q,i){var x=mb.ox+(q.x-minx)*s,y=mb.oz+(q.z-minz)*s;i?g.lineTo(x,y):g.moveTo(x,y);});g.closePath();
  g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=14;g.stroke();g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=5;g.stroke();
  g.fillStyle='#fff';g.fillRect(mb.ox+(C[0].x-minx)*s-8,mb.oz+(C[0].z-minz)*s-2,16,4);miniBase=c;
}
function drawMini(){
  var g=$('mini').getContext('2d');g.clearRect(0,0,280,280);g.drawImage(miniBase,0,0);
  function mp(x,z){return[mb.ox+(x-mb.minx)*mb.s,mb.oz+(z-mb.minz)*mb.s];}
  AIS.forEach(function(a,i){var m=mp(a.x,a.z);g.fillStyle=aiCols[i];g.beginPath();g.arc(m[0],m[1],7,0,6.283);g.fill();});
  var m=mp(player.x,player.z);g.save();g.translate(m[0],m[1]);g.rotate(Math.PI-player.h);g.fillStyle=settings.color;g.strokeStyle='#fff';g.lineWidth=2.5;g.beginPath();g.moveTo(0,-11);g.lineTo(8,8);g.lineTo(-8,8);g.closePath();g.fill();g.stroke();g.restore();
}
function updateHUD(){
  var p=player,spd=Math.hypot(p.vx,p.vz),lap=clamp(Math.floor(p.P/N)+1,1,settings.laps);
  st($('lap'),lap+'/'+settings.laps);st($('pos'),rankOf()+'/4');st($('time'),fmtT(raceT));st($('kmh'),String(Math.round(spd*3.4)));st($('gear'),String(Math.min(6,1+Math.floor(spd/13))));
  $('nfill').style.width=(p.nitro*100)+'%';st($('boostTag'),p.boost>0?'BOOST':(p.nitroOn?'NITRO':''));
  var sp=clamp((spd-45)/50,0,1);$('lines').style.opacity=(sp*0.55).toFixed(2);$('glow').style.opacity=(p.boost>0||p.nitroOn)?'1':'0';
  var wrong=spd>6&&(Math.sin(p.h)*T[p.idx].x+Math.cos(p.h)*T[p.idx].z)<-0.4&&p.vlon>0;if(wrong!==wrongOn){wrongOn=wrong;$('wrong').style.display=wrong?'block':'none';}
  renderTasks();drawMini();
}

var last=performance.now(),tm=0,menuAng=0;
function step(dt){
  tm+=dt;
  padTex.offset.y+=dt*1.1;
  orbs.forEach(function(o){if(o.alive){o.g.rotation.y+=dt*2;o.g.position.y=1.5+Math.sin(tm*3+o.ph)*0.25;}});
  sun.position.set(player.x+sunDir.x*150,sunDir.y*150,player.z+sunDir.z*150);sun.target.position.set(player.x,0,player.z);
  sky.position.copy(camera.position);
  if(!wheelActive){
    wheelAngle=lerp(wheelAngle,0,1-Math.exp(-dt*13));
    wheelTarget=lerp(wheelTarget,0,1-Math.exp(-dt*15));
  }
  wheelSteer=lerp(wheelSteer,wheelTarget,1-Math.exp(-dt*22));
  if(settings.ctrl==='wheel')setWheelVisual(wheelSteer);
  var inp=getInput(),p=player;
  if(state==='menu'){menuAng+=dt*0.35;camera.position.set(p.x+Math.sin(menuAng)*12,3.4,p.z+Math.cos(menuAng)*12);camera.lookAt(p.x,0.9,p.z);
    syncCars();animCar(p.car,0,0,dt,0,0,false);AIS.forEach(function(a){animCar(a.car,0,0,dt,0,0,false);});}
  else if(state==='countdown'){
    cdT+=dt;var sec=Math.floor(cdT);if(sec!==cdLast){cdLast=sec;if(sec<3){countShow(String(3-sec));beep(440,0.2,'square',0.15);for(var q=0;q<=sec;q++)lamps[q].color.setHex(0xff2a2a);}}
    if(cdT>=3){state='racing';countShow('GO');beep(880,0.5,'square',0.18);lamps.forEach(function(m){m.color.setHex(0x30ff7a);});AIS.forEach(function(a){a.st=p.P>a.P;});}
    syncCars();updateCamera(dt);engineSound(cdT>2.4?20:5,inp.gas?1:0.2,false);
    animCar(p.car,0,0,dt,0,0,false);AIS.forEach(function(a){animCar(a.car,0,0,dt,0,0,false);});updateHUD();
  }
  else if(state==='racing'||state==='finished'){
    simT+=dt;var fin=state==='finished';if(!fin)raceT+=dt;
    stepPlayer(dt,fin?{gas:false,brake:true,steer:0,drift:false,nitro:false}:inp);
    AIS.forEach(function(a,i){if(carOnline&&i===0&&remoteCarState){a.x=remoteCarState.x;a.z=remoteCarState.z;a.h=remoteCarState.h;a.P=remoteCarState.P||0;a.speed=remoteCarState.speed||0;placeAIVisual(a);}else{aiStep(a,dt);}});
    carCollide();locate(p);
    if(!fin){
      var lapNow=Math.floor(p.P/N)+1;
      if(lapNow>lastLap&&lapNow>=2){var lt=raceT-lapStart;if(lastLap>=1){if(!bestLap||lt<bestLap)bestLap=lt;}lapStart=raceT;respawnOrbs();
        if(lapNow<=settings.laps){toast(lapNow===settings.laps?'Final lap':'Lap '+lapNow,'warn');beep(660,0.2,'triangle',0.18);}}
      if(lapNow>lastLap)lastLap=lapNow;
      AIS.forEach(function(a){var d=p.P-a.P;if(d>1.5&&!a.st){a.st=true;if(raceT>3){taskAdd('pass',1);toast('Overtake','good');}}else if(d<-1.5&&a.st)a.st=false;});
      if(p.P>=settings.laps*N){if(!bestLap||raceT-lapStart<bestLap)bestLap=raceT-lapStart;finishRace();}
    }
    var spd=Math.hypot(p.vx,p.vz),sp=clamp(spd/72,0,1);
    p.car.g.position.set(p.x,0,p.z);p.car.g.rotation.y=p.h;
    p.car.body.position.y=p.off?(Math.random()-0.5)*0.08:Math.sin(tm*70)*0.004*(inp.gas?1:0);
    animCar(p.car,p.vlon||0,p.steer,dt,p.steer*sp*0.07,-clamp(p.acc,-60,40)*0.0035,inp.brake&&!fin);
    AIS.forEach(function(a){a.car.g.position.set(a.x,0,a.z);a.car.g.rotation.y=a.h;var tv=clamp(a.turn*5,-0.5,0.5);animCar(a.car,a.speed,tv,dt,tv*0.1,0,false);});
    effects(dt,inp);updateCamera(dt);
    if(carOnline&&performance.now()-lastCarSend>50){lastCarSend=performance.now();carSend({action:'state',state:{x:p.x,z:p.z,h:p.h,P:p.P,speed:spd}});}
    engineSound(spd,inp.gas?1:0.15,inp.drift&&Math.abs(p.vlat||0)>4.5&&spd>18&&!p.off);updateHUD();
  }
  else if(state==='paused'){updateCamera(0);}
  smoke.update(dt);fxp.update(dt);
}
function loop(now){requestAnimationFrame(loop);var dt=Math.min((now-last)/1000,0.05);last=now;if(dt<=0)dt=0.001;step(state==='paused'?0:dt);renderer.render(scene,camera);}
addEventListener('resize',resize);
buildMini();syncMenu();resetRace();resize();
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(loop);
})();
<\/script>
</body></html>`;

let apexLoaded = false;
function openApex(){
 showPage("apexGame");
 const frame=document.getElementById("apexFrame");
 if(frame && (!apexLoaded || !frame.srcdoc)){frame.srcdoc=apexSource;apexLoaded=true;}
}
let pendingQuitAction = null;
function destroyIframeCompletely(frameId){
 const f = document.getElementById(frameId);
 if(!f) return;
 try{
  const win = f.contentWindow;
  if(win){
   if(typeof win.stop === "function"){
    try{ win.stop(); }catch(e){}
   }
   const doc = win.document;
   if(doc){
    doc.querySelectorAll("audio, video").forEach(el=>{
     try{
      el.pause();
      el.currentTime = 0;
      el.removeAttribute("src");
      el.load();
     }catch(e){}
    });
   }
  }
 }catch(e){}
 f.removeAttribute("srcdoc");
 f.removeAttribute("src");
 const parent = f.parentNode;
 if(parent){
  const clone = f.cloneNode(false);
  parent.replaceChild(clone, f);
 }
}
function askQuitGame(action){
 pendingQuitAction = action;
 const ov = document.getElementById("quitGameOverlay");
 if(ov) ov.classList.add("open");
}
function cancelQuitGame(){
 pendingQuitAction = null;
 const ov = document.getElementById("quitGameOverlay");
 if(ov) ov.classList.remove("open");
}
function confirmQuitGame(){
 const action = pendingQuitAction;
 cancelQuitGame();
 if(action === "apex"){
  disconnectOnline();
  destroyIframeCompletely("apexFrame");
  apexLoaded = false;
  showPage("home");
 } else if(action === "colorShift"){
  destroyIframeCompletely("colorShiftFrame");
  colorShiftLoaded = false;
  showPage("home");
 } else if(action === "carWash"){
  destroyIframeCompletely("carWashFrame");
  carWashLoaded = false;
  showPage("home");
 } else if(action === "external"){
  if(activeExternalFrame){
   destroyIframeCompletely(activeExternalFrame);
   activeExternalFrame = null;
  }
  showPage("home");
 } else if(action === "home"){
  showPage("home");
 }
}

/* EMBEDDED EXTERNAL GAMES (SINGLE-FILE FIX) */
const EMBEDDED_GAMES = {
  "bubbleShooterFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<title>BUBBLE SHOOTER | SHIVAGAME</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}\nhtml,body{position:fixed;inset:0;overflow:hidden;overscroll-behavior:none;touch-action:none;font-family:\"Trebuchet MS\",system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}\nbody{background:linear-gradient(135deg,#170b45,#5b1a8c,#0b4f8a,#8c1a62,#170b45);background-size:400% 400%;animation:bg 20s ease infinite}\n@keyframes bg{50%{background-position:100% 100%}}\n.glow{position:fixed;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 35% 30%,#ffffff55,#7ad7ff22 45%,transparent 70%);animation:rise linear infinite}\n@keyframes rise{from{transform:translateY(110vh)}to{transform:translateY(-40vh)}}\n#app{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding:max(6px,env(safe-area-inset-top)) 6px max(6px,env(safe-area-inset-bottom))}\n#hud{display:flex;gap:6px;align-items:stretch;width:100%;max-width:460px}\n.stat{flex:1;min-width:0;background:#0006;border:1px solid #ffffff33;border-radius:12px;text-align:center;font-size:10px;text-transform:uppercase;padding:4px 2px}\n.stat b{display:block;font-size:17px;color:#ffe45c}\nbutton{font:inherit;font-weight:800;color:#fff;border:0;border-radius:14px;padding:12px 18px;cursor:pointer;background:linear-gradient(180deg,#53d5ff,#2569e6);box-shadow:0 5px 0 #143a8a,0 8px 18px #0007}\nbutton:active{transform:translateY(3px);box-shadow:0 2px 0 #143a8a}\n.pink{background:linear-gradient(180deg,#ff77c2,#d91f86);box-shadow:0 5px 0 #861052,0 8px 18px #0007}\n.green{background:linear-gradient(180deg,#7dff9b,#12a852);box-shadow:0 5px 0 #0a6330,0 8px 18px #0007;font-size:22px}\n.ico{padding:0 12px;min-width:44px;font-size:18px}\n#stage{flex:1;min-height:0;width:100%;display:flex;justify-content:center;align-items:center}\ncanvas{display:block;border-radius:18px;box-shadow:0 0 30px #49c8ff77;touch-action:none;background:#0a0a2acc}\n.modal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#0a0526bb;padding:12px;z-index:5}\n.modal.show{display:flex}\n.card{width:min(360px,100%);max-height:100%;overflow:auto;text-align:center;background:linear-gradient(170deg,#3c2386f2,#190c46f7);border:2px solid #ffffff44;border-radius:26px;padding:22px 18px;box-shadow:0 0 50px #b45cff88;animation:pop .3s ease}\n@keyframes pop{from{transform:scale(.7);opacity:0}}\n.card h2{font-size:30px;margin-bottom:12px}\n.col{display:flex;flex-direction:column;gap:13px}\nh1{font-size:clamp(36px,12vw,52px);line-height:1;font-style:italic;margin-bottom:6px;text-shadow:0 4px 0 #7a1fa8,0 0 26px #ff66d9;animation:float 2.6s ease-in-out infinite}\n@keyframes float{50%{transform:translateY(-8px)}}\n.balls{display:flex;justify-content:center;gap:6px;margin:14px 0}\n.balls i{width:30px;height:30px;border-radius:50%;animation:hop 1.2s ease-in-out infinite;background:radial-gradient(circle at 35% 30%,#fff,var(--c) 40%,#0006 110%),var(--c)}\n@keyframes hop{50%{transform:translateY(-10px)}}\np{line-height:1.6;margin-bottom:12px}\n</style>\n</head>\n<body>\n<div id=\"app\">\n <div id=\"hud\">\n <div class=\"stat\">Score<b id=\"score\">0</b></div>\n <div class=\"stat\">Best<b id=\"best\">0</b></div>\n <div class=\"stat\">Level<b id=\"level\">1</b></div>\n <div class=\"stat\">Shots<b id=\"shots\">0</b></div>\n <button class=\"ico\" data-a=\"pause\" aria-label=\"Pause\">\u275a\u275a</button>\n <button class=\"ico pink\" data-a=\"settings\" aria-label=\"Settings\">\u2699</button>\n </div>\n <div id=\"stage\"><canvas id=\"c\" aria-label=\"Game board\"></canvas></div>\n</div>\n\n<div class=\"modal show\" id=\"start\"><div class=\"card\">\n <h1>BUBBLE<br>SHOOTER</h1><div style=\"letter-spacing:5px;font-size:12px\">SHIVAGAME</div>\n <div class=\"balls\"><i style=\"--c:#ff3b5c\"></i><i style=\"--c:#ffc400;animation-delay:.15s\"></i><i style=\"--c:#2fd966;animation-delay:.3s\"></i><i style=\"--c:#22a7ff;animation-delay:.45s\"></i><i style=\"--c:#b04dff;animation-delay:.6s\"></i></div>\n <div class=\"col\"><button class=\"green\" data-a=\"start\">\u25b6 Start Game</button><button class=\"pink\" data-a=\"settings\">\u2699 Settings</button></div>\n <p style=\"font-size:13px;margin:16px 0 0\">Match 3 or more of one colour.<br>Drag or move to aim, release or click to shoot.</p>\n</div></div>\n<div class=\"modal\" id=\"pause\"><div class=\"card\"><h2>Paused</h2><div class=\"col\">\n <button class=\"green\" data-a=\"resume\">\u25b6 Resume</button><button data-a=\"restart\">\u27f3 Restart level</button><button class=\"pink\" data-a=\"settings\">\u2699 Settings</button><button data-a=\"menu\">\u2302 Main menu</button>\n</div></div></div>\n<div class=\"modal\" id=\"settings\"><div class=\"card\"><h2>Settings</h2><div class=\"col\">\n <button data-a=\"sound\" id=\"soundBtn\"></button><button data-a=\"guide\" id=\"guideBtn\"></button><button class=\"pink\" data-a=\"reset\" id=\"resetBtn\">Reset high score</button><button class=\"green\" data-a=\"closeSettings\">Done</button>\n</div></div></div>\n<div class=\"modal\" id=\"win\"><div class=\"card\"><h2>\ud83c\udf89 You Win!</h2><p id=\"winText\"></p><div class=\"col\"><button class=\"green\" data-a=\"next\">Next level \u25b6</button><button data-a=\"menu\">\u2302 Main menu</button></div></div></div>\n<div class=\"modal\" id=\"over\"><div class=\"card\"><h2>Game Over</h2><p id=\"overText\"></p><div class=\"col\"><button class=\"green\" data-a=\"restart\">\u27f3 Try level again</button><button data-a=\"menu\">\u2302 Main menu</button></div></div></div>\n\n<script>\n'use strict';\nconst $=id=>document.getElementById(id);\n/* board measurements in game units; the canvas is scaled to fit any screen */\nconst W=400,H=660,R=20,D=40,ROW=34.64,COLS=10,SX=200,SY=610,LINE=540,SPEED=900;\nconst COLORS=['#ff3b5c','#22a7ff','#2fd966','#ffc400','#b04dff','#ff8a1f'];\n\nconst store={get(k,d){try{const v=localStorage.getItem('shiva_bubble_'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('shiva_bubble_'+k,JSON.stringify(v))}catch(e){}}};\nlet best=store.get('best',0),soundOn=store.get('sound',true),guideOn=store.get('guide',true);\n\nlet grid=[],state='menu',level=1,score=0,startScore=0,shots=0,misses=0,missLimit=6,ceil=0;\nlet current=0,next=0,ball=null,angle=Math.PI/2,popping=[],falling=[],sparks=[],texts=[],endDelay=0,result=null;\n\n/* ---------- sound ---------- */\nlet ac=null;\nfunction initAudio(){const A=window.AudioContext||window.webkitAudioContext;if(!ac&&A)ac=new A();if(ac&&ac.state==='suspended')ac.resume()}\nfunction tone(f,end,d,type,vol,delay){\n  if(!soundOn||!ac)return;\n  const t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();\n  o.type=type||'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);\n  g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.001,t+d);\n  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d);\n}\nconst SFX={\n  shoot(){tone(300,700,.12,'triangle')},\n  bounce(){tone(500,350,.07)},\n  stick(){tone(220,140,.1,'sine',.15)},\n  pop(n){for(let i=0;i<Math.min(n,8);i++)tone(500+i*90,900+i*90,.09,'sine',.14,i*.05)},\n  drop(){tone(700,120,.5,'sawtooth',.06)},\n  win(){[523,659,784,1047].forEach((f,i)=>tone(f,f,.3,'triangle',.15,i*.12))},\n  over(){[400,300,200].forEach((f,i)=>tone(f,f*.8,.35,'square',.07,i*.2))},\n  click(){tone(600,800,.06,'triangle',.08)}\n};\n\n/* ---------- hex grid ---------- */\nconst colsIn=r=>r%2?COLS-1:COLS;\nconst cellX=(r,c)=>R+c*D+(r%2?R:0);\nconst cellY=r=>ceil+R+r*ROW;\nconst get=(r,c)=>grid[r]&&grid[r][c]!==undefined?grid[r][c]:null;\nfunction neighbours(r,c){\n  const s=r%2?0:-1;\n  return [[r,c-1],[r,c+1],[r-1,c+s],[r-1,c+s+1],[r+1,c+s],[r+1,c+s+1]].filter(([a,b])=>a>=0&&b>=0&&b<colsIn(a));\n}\nfunction setCell(r,c,v){while(grid.length<=r)grid.push(new Array(colsIn(grid.length)).fill(null));grid[r][c]=v}\nfunction allCells(){const out=[];grid.forEach((row,r)=>row.forEach((v,c)=>{if(v!==null)out.push([r,c])}));return out}\n/* all cells joined to the starting cells, limited to one colour if given */\nfunction flood(starts,colour){\n  const seen=new Set(),out=[],todo=starts.slice();\n  while(todo.length){\n    const [r,c]=todo.pop(),k=r+','+c,v=get(r,c);\n    if(seen.has(k)||v===null||(colour!==undefined&&v!==colour))continue;\n    seen.add(k);out.push([r,c]);todo.push(...neighbours(r,c));\n  }\n  return out;\n}\n\n/* ---------- levels ---------- */\nfunction settings(n){return{colors:Math.min(6,3+Math.floor((n-1)/2)),rows:Math.min(9,4+Math.floor(n/2)),misses:Math.max(3,7-Math.floor((n+1)/3))}}\nfunction loadLevel(n){\n  const s=settings(n);\n  level=n;grid=[];ceil=0;misses=0;missLimit=s.misses;ball=null;popping=[];falling=[];sparks=[];texts=[];endDelay=0;result=null;angle=Math.PI/2;\n  for(let r=0;r<s.rows;r++)for(let c=0;c<colsIn(r);c++){\n    /* copy a neighbour now and then so that groups form */\n    const near=neighbours(r,c).map(([a,b])=>get(a,b)).filter(v=>v!==null);\n    setCell(r,c,near.length&&Math.random()<.55?near[Math.random()*near.length|0]:Math.random()*s.colors|0);\n  }\n  shots=Math.round(allCells().length*.75)+18;\n  current=pick();next=pick();\n  state='playing';startScore=score;showModal(null);hud();\n}\nfunction present(){return[...new Set(allCells().map(([r,c])=>grid[r][c]))]}\nfunction pick(){const p=present();return p.length?p[Math.random()*p.length|0]:0}\n\n/* ---------- shooting ---------- */\nfunction move(b,dist){\n  b.x+=b.dx*dist;b.y+=b.dy*dist;\n  let bounced=false;\n  if(b.x<R){b.x=2*R-b.x;b.dx=-b.dx;bounced=true}\n  if(b.x>W-R){b.x=2*(W-R)-b.x;b.dx=-b.dx;bounced=true}\n  return bounced;\n}\nfunction touches(b){\n  if(b.y<=ceil+R)return true;\n  return allCells().some(([r,c])=>(cellX(r,c)-b.x)**2+(cellY(r)-b.y)**2<(D*.86)**2);\n}\n/* nearest free cell that hangs from the ceiling or from another bubble */\nfunction snapCell(x,y){\n  let bestCell=null,bd=Infinity;\n  const mid=Math.max(0,Math.round((y-ceil-R)/ROW));\n  for(let r=Math.max(0,mid-2);r<=mid+2;r++)for(let c=0;c<colsIn(r);c++){\n    if(get(r,c)!==null||!(r===0||neighbours(r,c).some(([a,b])=>get(a,b)!==null)))continue;\n    const d=(cellX(r,c)-x)**2+(cellY(r)-y)**2;\n    if(d<bd){bd=d;bestCell=[r,c]}\n  }\n  return bestCell;\n}\nfunction shoot(){\n  if(state!=='playing'||ball||endDelay||shots<=0)return;\n  ball={x:SX,y:SY,dx:Math.cos(angle),dy:-Math.sin(angle),c:current};\n  shots--;current=next;next=pick();SFX.shoot();hud();\n}\nfunction swap(){if(state==='playing'&&!ball&&!endDelay){[current,next]=[next,current];SFX.click()}}\nfunction land(){\n  const cell=snapCell(ball.x,ball.y),colour=ball.c;ball=null;\n  if(!cell)return;\n  const [r,c]=cell;setCell(r,c,colour);\n  const group=flood([cell],colour);\n  if(group.length>=3){\n    group.forEach(([a,b],i)=>{popping.push({x:cellX(a,b),y:cellY(a),c:colour,t:-i*.04,done:false});grid[a][b]=null});\n    SFX.pop(group.length);\n    /* anything no longer joined to the top row falls */\n    const top=(grid[0]||[]).map((v,i)=>[0,i]);\n    const held=new Set(flood(top).map(String));\n    const loose=allCells().filter(p=>!held.has(String(p)));\n    loose.forEach(([a,b])=>{falling.push({x:cellX(a,b),y:cellY(a),c:grid[a][b],vx:Math.random()*160-80,vy:-Math.random()*150});grid[a][b]=null});\n    if(loose.length)SFX.drop();\n    const gain=group.length*10+loose.length*20;\n    score+=gain;texts.push({x:cellX(r,c),y:Math.max(30,cellY(r)),s:'+'+gain,t:1});\n  }else{\n    SFX.stick();\n    if(++misses>=missLimit){misses=0;ceil+=ROW;texts.push({x:SX,y:LINE-30,s:'Ceiling drops!',t:1.2})}\n  }\n  while(grid.length&&grid[grid.length-1].every(v=>v===null))grid.pop();\n  const left=present();\n  if(left.length){\n    if(!left.includes(current))current=pick();\n    if(!left.includes(next))next=pick();\n  }\n  saveBest();\n  if(!left.length)finish(true);\n  else if(allCells().some(([a])=>cellY(a)+R>=LINE))finish(false,'The bubbles reached the line.');\n  else if(shots<=0)finish(false,'You are out of shots.');\n  hud();\n}\nfunction saveBest(){if(score>best){best=score;store.set('best',best)}}\nfunction finish(won,why){\n  if(won){const bonus=shots*50;score+=bonus;saveBest();result={won,html:'Level '+level+' cleared<br>Shot bonus: '+bonus+'<br>Score: <b>'+score+'</b><br>High score: '+best}}\n  else result={won,html:why+'<br>Score: <b>'+score+'</b><br>High score: '+best};\n  endDelay=1;\n}\n\n/* ---------- screens and buttons ---------- */\nlet back=null;\nfunction showModal(id){document.querySelectorAll('.modal').forEach(m=>m.classList.toggle('show',m.id===id))}\nfunction hud(){$('score').textContent=score;$('best').textContent=best;$('level').textContent=level;$('shots').textContent=shots}\nfunction labels(){$('soundBtn').textContent=(soundOn?'\ud83d\udd0a Sound: ON':'\ud83d\udd07 Sound: OFF');$('guideBtn').textContent='\ud83c\udfaf Aim guide: '+(guideOn?'ON':'OFF')}\nlet resetAt=0;\nconst actions={\n  start(){score=0;loadLevel(1)},\n  pause(){if(state==='playing'){state='paused';showModal('pause')}else if(state==='paused')actions.resume()},\n  resume(){state='playing';showModal(null)},\n  restart(){score=startScore;loadLevel(level)},\n  next(){loadLevel(level+1)},\n  menu(){state='menu';showModal('start')},\n  settings(){\n    if(state==='settings')return;\n    back={state,modal:document.querySelector('.modal.show')?.id||null};\n    state='settings';$('resetBtn').textContent='Reset high score';showModal('settings');\n  },\n  closeSettings(){state=back.state;showModal(back.modal)},\n  sound(){soundOn=!soundOn;store.set('sound',soundOn);labels();initAudio();SFX.click()},\n  guide(){guideOn=!guideOn;store.set('guide',guideOn);labels()},\n  reset(){\n    if(Date.now()-resetAt>3000){resetAt=Date.now();$('resetBtn').textContent='Tap again to reset';return}\n    resetAt=0;best=0;store.set('best',0);hud();$('resetBtn').textContent='High score cleared';\n  }\n};\ndocument.addEventListener('click',e=>{\n  const b=e.target.closest('button[data-a]');if(!b)return;\n  initAudio();b.blur();SFX.click();actions[b.dataset.a]();\n});\n\n/* ---------- aiming input ---------- */\nconst canvas=$('c'),ctx=canvas.getContext('2d');\nlet scale=1,aimId=null;\nfunction point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}\nfunction aim(p){angle=Math.max(.14,Math.min(Math.PI-.14,Math.atan2(Math.max(1,SY-p.y),p.x-SX)))}\nconst onNext=p=>Math.hypot(p.x-95,p.y-622)<32;\ncanvas.addEventListener('pointerdown',e=>{\n  initAudio();\n  if(state!=='playing'||(e.pointerType==='mouse'&&e.button!==0))return;\n  const p=point(e);\n  if(onNext(p))return swap();\n  aimId=e.pointerId;canvas.setPointerCapture(e.pointerId);aim(p);\n});\ncanvas.addEventListener('pointermove',e=>{if(state==='playing'&&(e.pointerType==='mouse'||e.pointerId===aimId))aim(point(e))});\ncanvas.addEventListener('pointerup',e=>{\n  if(e.pointerId!==aimId)return;\n  aimId=null;const p=point(e);\n  if(p.y<SY+10){aim(p);shoot()}   /* release below the cannon to cancel */\n});\ncanvas.addEventListener('pointercancel',()=>{aimId=null});\ncanvas.addEventListener('contextmenu',e=>{e.preventDefault();swap()});\ndocument.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});\ndocument.addEventListener('wheel',e=>e.preventDefault(),{passive:false});\naddEventListener('keydown',e=>{\n  const k=e.key.toLowerCase();\n  if(k==='p'||k==='escape'){if(state==='settings')actions.closeSettings();else actions.pause();return}\n  if(state!=='playing')return;\n  if(k==='arrowleft')angle=Math.min(Math.PI-.14,angle+.04);\n  if(k==='arrowright')angle=Math.max(.14,angle-.04);\n  if(k===' '&&!e.repeat){e.preventDefault();initAudio();shoot()}\n  if(k==='s')swap();\n  if(k==='r')actions.restart();\n});\ndocument.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')actions.pause()});\n\n/* ---------- drawing ---------- */\n/* each bubble colour is drawn once and then reused, which is fast on phones */\nlet sprites=[];\nfunction makeSprites(){\n  const px=Math.ceil(D*scale);\n  sprites=COLORS.map(col=>{\n    const s=document.createElement('canvas');s.width=s.height=px;\n    const g=s.getContext('2d');g.scale(px/D,px/D);\n    let gr=g.createRadialGradient(14,12,2,20,20,20);\n    gr.addColorStop(0,'#fff');gr.addColorStop(.28,col);gr.addColorStop(.82,col);gr.addColorStop(1,'#1a0b33');\n    g.fillStyle=gr;g.beginPath();g.arc(20,20,19,0,7);g.fill();\n    g.fillStyle='#ffffffaa';g.beginPath();g.ellipse(13,11,6,3.5,-.6,0,7);g.fill();\n    return s;\n  });\n}\nfunction bubble(x,y,c,size){const d=size||D;ctx.drawImage(sprites[c],x-d/2,y-d/2,d,d)}\nfunction resize(){\n  const box=$('stage').getBoundingClientRect(),fit=Math.min(box.width/W,box.height/H),dpr=Math.min(devicePixelRatio||1,2);\n  canvas.style.width=W*fit+'px';canvas.style.height=H*fit+'px';\n  canvas.width=Math.round(W*fit*dpr);canvas.height=Math.round(H*fit*dpr);\n  scale=fit*dpr;makeSprites();\n}\naddEventListener('resize',resize);\nconst stars=Array.from({length:35},()=>[Math.random()*W,Math.random()*H,Math.random()*1.6+.4,Math.random()*6]);\nfunction drawGuide(){\n  if(!guideOn||ball||endDelay||state!=='playing')return;\n  const b={x:SX,y:SY,dx:Math.cos(angle),dy:-Math.sin(angle)};\n  let i=0;\n  for(;i<400;i++){\n    move(b,6);if(touches(b))break;\n    if(i>6&&i%3===0){ctx.fillStyle=COLORS[current];ctx.beginPath();ctx.arc(b.x,b.y,3.2,0,7);ctx.fill()}\n  }\n  const cell=snapCell(b.x,b.y);\n  if(cell){ctx.strokeStyle=COLORS[current];ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.arc(cellX(...cell),cellY(cell[0]),R-2,0,7);ctx.stroke();ctx.setLineDash([])}\n}\nfunction draw(t){\n  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);\n  ctx.clearRect(0,0,W,H);\n  ctx.fillStyle='#fff';\n  stars.forEach(s=>{ctx.globalAlpha=.25+.25*Math.sin(t*2+s[3]);ctx.beginPath();ctx.arc(s[0],s[1],s[2],0,7);ctx.fill()});\n  ctx.globalAlpha=1;\n  /* ceiling and danger line */\n  if(ceil){ctx.fillStyle='#8b6bff55';ctx.fillRect(0,0,W,ceil)}\n  ctx.fillStyle='#8fe4ff';ctx.fillRect(0,ceil-3,W,4);\n  ctx.strokeStyle='#ff4d7a';ctx.lineWidth=2;ctx.setLineDash([9,7]);ctx.beginPath();ctx.moveTo(0,LINE);ctx.lineTo(W,LINE);ctx.stroke();ctx.setLineDash([]);\n  allCells().forEach(([r,c])=>bubble(cellX(r,c),cellY(r),grid[r][c]));\n  drawGuide();\n  popping.forEach(p=>{if(p.t<0)bubble(p.x,p.y,p.c);else if(p.t<.18){ctx.globalAlpha=1-p.t/.18;bubble(p.x,p.y,p.c,D*(1+p.t*3));ctx.globalAlpha=1}});\n  falling.forEach(f=>bubble(f.x,f.y,f.c));\n  sparks.forEach(s=>{ctx.globalAlpha=Math.max(0,s.t*2);ctx.fillStyle=COLORS[s.c];ctx.beginPath();ctx.arc(s.x,s.y,3,0,7);ctx.fill()});\n  ctx.globalAlpha=1;\n  /* cannon */\n  ctx.save();ctx.translate(SX,SY);ctx.rotate(Math.PI/2-angle);\n  const g=ctx.createLinearGradient(-16,0,16,0);g.addColorStop(0,'#5a3fd1');g.addColorStop(.5,'#b9a6ff');g.addColorStop(1,'#4a2fb8');\n  ctx.fillStyle=g;ctx.fillRect(-15,-52,30,52);ctx.fillStyle='#ffd84d';ctx.fillRect(-18,-56,36,8);ctx.restore();\n  ctx.fillStyle='#3a2390';ctx.strokeStyle='#8fe4ff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(SX,SY,28,0,7);ctx.fill();ctx.stroke();\n  if(!ball&&shots>0)bubble(SX,SY,current);\n  if(ball)bubble(ball.x,ball.y,ball.c);\n  /* next bubble preview and ceiling meter */\n  ctx.fillStyle='#ffffff18';ctx.beginPath();ctx.arc(95,622,27,0,7);ctx.fill();bubble(95,622,next,32);\n  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 11px sans-serif';ctx.fillText('NEXT  \u21c4',95,590);\n  ctx.fillText('CEILING DROPS IN',310,605);\n  for(let i=0;i<missLimit;i++){ctx.fillStyle=i<missLimit-misses?'#ffd84d':'#ffffff22';ctx.beginPath();ctx.arc(310+(i-(missLimit-1)/2)*15,625,5.5,0,7);ctx.fill()}\n  ctx.font='bold 24px sans-serif';\n  texts.forEach(x=>{ctx.globalAlpha=Math.min(1,x.t*2);ctx.fillStyle='#fff176';ctx.fillText(x.s,Math.max(60,Math.min(W-60,x.x)),x.y)});\n  ctx.globalAlpha=1;\n}\n\n/* ---------- loop ---------- */\nfunction update(dt){\n  if(ball){\n    let dist=SPEED*dt;\n    while(ball&&dist>0){\n      const step=Math.min(5,dist);dist-=step;\n      if(move(ball,step))SFX.bounce();\n      if(touches(ball))land();\n    }\n  }\n  popping.forEach(p=>{p.t+=dt;if(p.t>=0&&!p.done){p.done=true;for(let i=0;i<6;i++){const a=i/6*7;sparks.push({x:p.x,y:p.y,vx:Math.cos(a)*140,vy:Math.sin(a)*140,c:p.c,t:.5})}}});\n  popping=popping.filter(p=>p.t<.18);\n  falling.forEach(f=>{f.vy+=1100*dt;f.x+=f.vx*dt;f.y+=f.vy*dt});\n  falling=falling.filter(f=>f.y<H+D);\n  sparks.forEach(s=>{s.t-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt});\n  sparks=sparks.filter(s=>s.t>0);\n  texts.forEach(x=>{x.t-=dt;x.y-=30*dt});\n  texts=texts.filter(x=>x.t>0);\n  if(endDelay&&(endDelay-=dt)<=0){\n    endDelay=0;state=result.won?'won':'over';\n    $(result.won?'winText':'overText').innerHTML=result.html;\n    showModal(result.won?'win':'over');hud();SFX[result.won?'win':'over']();\n  }\n}\nlet last=0;\nfunction loop(now){\n  requestAnimationFrame(loop);\n  const dt=Math.min(.04,(now-last)/1000||0);last=now;\n  if(state==='playing')update(dt);\n  draw(now/1000);\n}\nfor(let i=0;i<10;i++){\n  const d=document.createElement('div'),s=30+Math.random()*90;d.className='glow';\n  d.style.cssText=`width:${s}px;height:${s}px;left:${Math.random()*100}vw;top:0;animation-duration:${14+Math.random()*18}s;animation-delay:-${Math.random()*30}s`;\n  document.body.insertBefore(d,$('app'));\n}\nlabels();hud();resize();\nrequestAnimationFrame(loop);\n<\/script>\n</body>\n</html>\n",
  "fruitFarmFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>Fruit Farm</title>\n<link href=\"https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&display=swap\" rel=\"stylesheet\">\n<style>\n*{box-sizing:border-box;margin:0;padding:0}\nbody{font-family:Fredoka,\"Trebuchet MS\",sans-serif;color:#3b2412;background:linear-gradient(#63c4f5,#d5f3ff 45%,#8fd25a 45%,#4f9e35) fixed;min-height:100vh;touch-action:manipulation;user-select:none}\nbutton{font:inherit;font-weight:600;color:#3b2412;border:0;cursor:pointer;background:#ffd23f;border-radius:14px;padding:10px 14px;min-height:44px;box-shadow:0 4px 0 #b9771b}\nbutton:active{transform:translateY(3px);box-shadow:0 1px 0 #b9771b}\nbutton:disabled{filter:grayscale(1);opacity:.6;cursor:default}\nbutton:focus-visible{outline:3px solid #1d4ed8}\n.sun{position:fixed;top:70px;right:8%;width:70px;height:70px;border-radius:50%;background:#ffe45c;box-shadow:0 0 40px #ffe45c}\n.cloud{position:fixed;width:120px;height:36px;border-radius:40px;background:#fff;animation:drift 45s linear infinite;pointer-events:none}\n.cloud:before{content:\"\";position:absolute;width:60px;height:60px;border-radius:50%;background:#fff;top:-28px;left:28px}\n@keyframes drift{from{left:-160px}to{left:110vw}}\n#hud,#nav,main{position:relative;z-index:1}\n#hud,#nav{position:sticky;z-index:3;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:8px;background:#8b5a2b}\n#hud{top:0;color:#fff;align-items:center}\n#hud span{background:#0004;border-radius:20px;padding:6px 12px}\n#nav{bottom:0;padding-bottom:calc(10px + env(safe-area-inset-bottom))}\n#nav button{padding:8px 10px;font-size:.85rem}\nbutton.on{background:#ff8a3d}\nmain{max-width:860px;margin:auto;padding:12px;min-height:76vh}\n.panel{background:#fff8e7;border:4px solid #c98b45;border-radius:22px;padding:14px;margin-bottom:12px}\nh1{font-size:clamp(3rem,14vw,6rem);text-align:center;color:#ffd23f;line-height:1;-webkit-text-stroke:2px #9a3f12;text-shadow:0 6px 0 #9a3f12;margin:40px 0 20px}\nh2,h3{margin:6px 0 10px}\n.menu{display:flex;flex-direction:column;gap:14px;max-width:280px;margin:auto}\n.big{font-size:3rem;text-align:center;animation:bob 2s ease-in-out infinite;margin-bottom:20px}\n@keyframes bob{50%{translate:0 -8px}}\n.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}\n.card{background:#fff;border-radius:18px;padding:10px;text-align:center;display:flex;flex-direction:column;gap:6px;justify-content:space-between}\n.card b{font-size:2.2rem}\n.tools{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 10px}\n.tools button{flex:none}\n.scene{display:flex;justify-content:space-between;align-items:flex-end;font-size:2.4rem;margin-bottom:8px}\n.water{width:40%;height:40px;border-radius:50%;background:repeating-linear-gradient(100deg,#35a7e8 0 18px,#6cc8f7 18px 30px);border:4px solid #d9b877;animation:flow 3s linear infinite;font-size:1.3rem;text-align:center}\n@keyframes flow{to{background-position:61px 0}}\n.area{background:#76bd45;border:5px dashed #c98b45;border-radius:20px;padding:10px;margin-bottom:12px}\n.plots{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}\n.plot{position:relative;height:140px;padding:0;overflow:hidden;box-shadow:0 5px 0 #4b7d2a;background:repeating-linear-gradient(#a86b38 0 12px,#945a2c 12px 18px)}\n.plot.wet{background:repeating-linear-gradient(#7a4a28 0 12px,#653b1f 12px 18px)}\n.plot i{position:absolute;font-style:normal;pointer-events:none}\n.trunk{width:14px;height:46px;background:#6d3b12;bottom:20px;left:calc(50% - 7px);border-radius:6px}\n.leaf{width:80px;height:72px;left:calc(50% - 40px);bottom:50px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#b4ee6e,#26802c);transform-origin:bottom;animation:sway 3s ease-in-out infinite alternate}\n.young .leaf{scale:.65}\n.young .trunk{height:36px}\n@keyframes sway{from{rotate:-3deg}to{rotate:3deg}}\n.fr{font-size:1.4rem}\n.ready .fr{animation:bob 1s infinite}\n.sprout{left:0;right:0;bottom:30px;font-size:2.2rem}\n.tag{top:4px;left:0;right:0;font-size:.75rem;color:#fff;text-shadow:0 1px 3px #000;z-index:2}\n.bar{left:8px;right:8px;bottom:6px;height:9px;background:#0007;border-radius:9px;overflow:hidden}\n.bar s{display:block;height:100%;background:#ffd23f}\n.d{inset:0;display:grid;place-items:center;font-size:2.8rem;background:#76bd45}\n.pond{background:radial-gradient(ellipse,#4bb7ee 45%,#d9b877 48% 56%,#76bd45 58%)}\n.path{background:radial-gradient(circle,#d8cbb0 40%,#a89a80 45%,#76bd45 50%) 0 0/34px 34px}\n.fence{background:linear-gradient(transparent 40%,#f4e3c1 40% 50%,transparent 50% 65%,#f4e3c1 65% 75%,transparent 75%),repeating-linear-gradient(90deg,#fff1d0 0 12px,#76bd45 12px 26px)}\n#toast{position:fixed;left:50%;top:40%;translate:-50% 0;background:#3b2412;color:#fff;padding:12px 20px;border-radius:20px;z-index:9;pointer-events:none;opacity:0;transition:.3s;width:max-content;max-width:90vw;text-align:center}\n#toast.show{opacity:1;translate:-50% -20px}\n@media(max-width:420px){.plot{height:125px}main{padding:8px}}\n@media(prefers-reduced-motion:reduce){*{animation:none!important}}\n</style>\n</head>\n<body>\n<div class=\"sun\"></div><div class=\"cloud\" style=\"top:90px\"></div><div class=\"cloud\" style=\"top:190px;animation-delay:-22s\"></div>\n<header id=\"hud\"></header>\n<main id=\"app\"></main>\n<nav id=\"nav\"></nav>\n<div id=\"toast\" role=\"status\"></div>\n<script>\nconst F={apple:{n:'Apple',i:'\ud83c\udf4e',cost:10,sell:6,time:30,lv:1},orange:{n:'Orange',i:'\ud83c\udf4a',cost:20,sell:11,time:50,lv:2},banana:{n:'Banana',i:'\ud83c\udf4c',cost:35,sell:18,time:80,lv:3},mango:{n:'Mango',i:'\ud83e\udd6d',cost:60,sell:30,time:120,lv:4},grapes:{n:'Grapes',i:'\ud83c\udf47',cost:90,sell:45,time:180,lv:5}};\nconst D={fence:{n:'Fence',i:'',cost:15},flowers:{n:'Flowers',i:'\ud83c\udf37\ud83c\udf3c',cost:20},path:{n:'Garden path',i:'',cost:12},pond:{n:'Pond',i:'\ud83e\udd86',cost:50}};\nconst A=[['Home Meadow',1,0],['East Orchard',2,150],['River Field',3,350],['Sunny Terrace',5,800],['Golden Valley',7,1500]];\nconst M=[['plant','Plant 3 trees',3,30],['water','Water plants 5 times',5,30],['harvest','Harvest 9 fruits',9,50],['earn','Earn 50 coins by selling',50,40]];\nconst KEY='fruitFarmSave';\nconst fresh=()=>({coins:60,xp:0,lv:1,seeds:{apple:3},sap:{},fruit:{},dec:{},areas:[1,0,0,0,0],plots:Array(30).fill(null),m:{day:'',p:{},c:{}},music:true,sfx:true,last:Date.now()});\nlet S=fresh();\ntry{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.plots)S=Object.assign(S,s)}catch(e){}\nlet screen='menu',tool='seed:apple',armed=null,ac,note=0,tt;\nconst $=id=>document.getElementById(id);\nconst save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};\nconst toast=t=>{const e=$('toast');e.textContent=t;e.className='show';clearTimeout(tt);tt=setTimeout(()=>e.className='',1800)};\n\nfunction audio(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}}\nfunction tone(f,len=.15,type='sine',vol=.12,delay=0){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len)}\nfunction sfx(k){if(!S.sfx)return;({plant:[220,330],water:[700,600,800],harvest:[523,659,784],coin:[988,1319],no:[160],level:[523,659,784,1047]}[k]||[440]).forEach((f,i)=>tone(f,.18,'triangle',.15,i*.08))}\nsetInterval(()=>{if(S.music&&ac&&!document.hidden){const n=[262,330,392,440,392,330,294,0,330,392,523,440,392,294,330,0][note++%16];if(n){tone(n,.6,'sine',.05);if(note%4===1)tone(n/2,1.2,'triangle',.04)}}},420);\n\nfunction day(){const d=new Date().toDateString();if(S.m.day!==d)S.m={day:d,p:{},c:{}}}\nfunction prog(k,n=1){day();S.m.p[k]=(S.m.p[k]||0)+n}\nfunction xp(n){S.xp+=n;while(S.xp>=S.lv*40){S.xp-=S.lv*40;S.lv++;S.coins+=25;toast('Level '+S.lv+'! +25 coins');sfx('level')}}\nfunction tick(){const now=Date.now(),dt=Math.max(0,(now-S.last)/1000);S.last=now;S.plots.forEach(p=>{if(p&&p.t&&p.g<1){const u=Math.min(dt,p.w);p.w-=u;p.g=Math.min(1,p.g+u/F[p.t].time)}})}\nfunction rescue(){const has=o=>Object.values(o).some(v=>v>0);if(S.coins<10&&!has(S.seeds)&&!has(S.sap)&&!has(S.fruit)&&!S.plots.some(p=>p&&p.t)){S.seeds.apple=2;toast('A neighbor gave you 2 apple seeds')}}\n\nfunction plotView(p){\nif(!p)return['','<i class=\"tag\">Empty soil</i>'];\nif(p.d)return['',`<i class=\"d ${p.d}\">${D[p.d].i}</i>`];\nconst f=F[p.t],ready=p.g>=1,dry=!ready&&p.w<=0;\nlet art;\nif(p.g<.25)art='<i class=\"sprout\">\ud83c\udf31</i>';\nelse{art=`<i class=\"trunk\"></i><i class=\"leaf\"></i>`;\nif(p.g>=.75)art+=[[22,62],[46,82],[64,58]].map(([x,y])=>`<i class=\"fr\" style=\"left:calc(${x}% - 6px);bottom:${y}px;${ready?'':'scale:.6;filter:hue-rotate(50deg)'}\">${f.i}</i>`).join('')}\nconst label=ready?'Harvest '+f.n+'!':dry?'\ud83d\udca7 Needs water':f.n+(p.g<.25?' seed':p.g<.5?' sapling':p.g<.75?' tree':' ripening');\nreturn[(ready?'ready':p.g<.5?'young':'')+(p.w>0&&!ready?' wet':''),`<i class=\"tag\">${label}</i>${art}<i class=\"bar\"><s></s></i>`]}\n\nfunction paint(){document.querySelectorAll('.plot').forEach(e=>{const p=S.plots[+e.dataset.v],[c,h]=plotView(p);if(e._h!==c+h){e._h=c+h;e.className='plot '+c;e.innerHTML=h}const s=e.querySelector('s');if(s)s.style.width=p.g*100+'%'})}\n\nconst btn=(a,v,t,off,cls='')=>`<button data-a=\"${a}\" data-v=\"${v}\" class=\"${cls}\" ${off?'disabled':''}>${t}</button>`;\nconst card=(i,t,sub,b)=>`<div class=\"card\"><b>${i}</b><strong>${t}</strong><small>${sub}</small>${b}</div>`;\nconst wrap=(t,h)=>`<div class=\"panel\"><h2>${t}</h2>${h}</div>`;\nconst grid=a=>a.length?`<div class=\"cards\">${a.join('')}</div>`:'<p>Nothing here yet.</p>';\n\nconst V={\nmenu:()=>`<h1>FRUIT<br>FARM</h1><div class=\"big\">\ud83c\udf4e \ud83e\udd6d \ud83c\udf4a \ud83c\udf4c \ud83c\udf47</div><div class=\"menu\">${btn('go','farm','\u25b6 Play Game')}${btn('go','inv','\ud83c\udf92 Inventory')}${btn('go','set','\u2699\ufe0f Settings')}</div>`,\nfarm:()=>{\nlet t=btn('tool','water','\ud83d\udca7 Water',0,tool==='water'?'on':'')+btn('tool','hand','\ud83e\uddfa Harvest',0,tool==='hand'?'on':'')+btn('tool','dig','\u26cf\ufe0f Remove',0,tool==='dig'?'on':'');\n[['seed',S.seeds,F,'seed'],['sap',S.sap,F,'sapling'],['dec',S.dec,D,'']].forEach(([k,o,src,w])=>{for(const x in o)if(o[x]>0)t+=btn('tool',k+':'+x,`${src[x].i||'\ud83e\udeb5'} ${src[x].n} ${w} \u00d7${o[x]}`,0,tool===k+':'+x?'on':'')});\nreturn`<div class=\"tools\">${t}</div><div class=\"scene\"><span>\ud83c\udf33\ud83c\udf32</span><div class=\"water\">\ud83d\udc1f</div><span>\ud83c\udfe1\ud83c\udf3b</span></div>`+A.map((a,i)=>S.areas[i]?`<div class=\"area\"><h3>${a[0]}</h3><div class=\"plots\">${[0,1,2,3,4,5].map(j=>`<button class=\"plot\" data-a=\"plot\" data-v=\"${i*6+j}\" aria-label=\"Plot ${i*6+j+1}\"></button>`).join('')}</div></div>`:wrap('\ud83d\udd12 '+a[0],`<p>Needs level ${a[1]}</p><br>${btn('land',i,`Unlock for ${a[2]} \ud83e\ude99`,S.lv<a[1]||S.coins<a[2])}`)).join('')},\nshop:()=>wrap('Seed Shop',grid(Object.entries(F).map(([k,f])=>card(f.i,f.n,S.lv<f.lv?'Unlocks at level '+f.lv:`Grows in ${f.time}s, sells ${f.sell} \ud83e\ude99 each`,btn('buy','seeds:'+k,`Seed ${f.cost} \ud83e\ude99`,S.lv<f.lv||S.coins<f.cost)+btn('buy','sap:'+k,`Young tree ${f.cost*2} \ud83e\ude99`,S.lv<f.lv||S.coins<f.cost*2)))))+wrap('Decorations',grid(Object.entries(D).map(([k,d])=>card(d.i||(k==='fence'?'\ud83e\udeb5':'\ud83e\udea8'),d.n,'Place on empty soil',btn('buy','dec:'+k,d.cost+' \ud83e\ude99',S.coins<d.cost)))))+wrap('Land',grid(A.map((a,i)=>card('\ud83d\uddfa\ufe0f',a[0],S.areas[i]?'Owned':'Level '+a[1],btn('land',i,S.areas[i]?'Owned':a[2]+' \ud83e\ude99',S.areas[i]||S.lv<a[1]||S.coins<a[2]))))),\nmarket:()=>wrap('Fruit Market',grid(Object.entries(F).map(([k,f])=>{const n=S.fruit[k]||0;return card(f.i,`${f.n} \u00d7${n}`,f.sell+' \ud83e\ude99 each',btn('sell',k+':1','Sell 1',!n)+btn('sell',k+':'+n,'Sell all',!n))}))),\ninv:()=>wrap('Fruit',grid(Object.keys(F).filter(k=>S.fruit[k]>0).map(k=>card(F[k].i,F[k].n,'\u00d7'+S.fruit[k],''))))+wrap('Seeds and young trees',grid(['seeds','sap'].flatMap(o=>Object.keys(S[o]).filter(k=>S[o][k]>0).map(k=>card(F[k].i,F[k].n+(o==='sap'?' tree':' seed'),'\u00d7'+S[o][k],'')))))+wrap('Decorations',grid(Object.keys(S.dec).filter(k=>S.dec[k]>0).map(k=>card(D[k].i||'\ud83e\udeb5',D[k].n,'\u00d7'+S.dec[k],'')))),\nquest:()=>{day();return wrap('Daily Missions',grid(M.map(([k,n,goal,r])=>{const v=Math.min(goal,S.m.p[k]||0);return card('\ud83c\udfaf',n,`${v}/${goal}`,btn('claim',k,S.m.c[k]?'Claimed':`Claim ${r} \ud83e\ude99`,v<goal||S.m.c[k]))})))},\nset:()=>wrap('Settings',`<div class=\"menu\">${btn('toggle','music','\ud83c\udfb5 Music: '+(S.music?'On':'Off'))}${btn('toggle','sfx','\ud83d\udd0a Sounds: '+(S.sfx?'On':'Off'))}${btn('reset',0,armed==='reset'?'Tap again to erase farm':'Reset farm')}</div><br><p>Choose a seed and tap empty soil. Select Water and tap the plant (bigger fruits need watering more than once). Tap a ripe tree to harvest, then sell at the Market. Trees regrow after harvest.</p>`)};\n\nfunction hud(){$('hud').innerHTML=`<span>\ud83e\ude99 ${S.coins}</span><span>\u2b50 Level ${S.lv}</span><span>XP ${S.xp}/${S.lv*40}</span>${btn('mute',0,S.music||S.sfx?'\ud83d\udd0a':'\ud83d\udd07')}`}\nfunction render(){const old=document.querySelector('.tools'),x=old?old.scrollLeft:0;rescue();hud();$('app').innerHTML=V[screen]();\n$('nav').innerHTML=[['menu','\ud83c\udfe0 Menu'],['farm','\ud83c\udf33 Farm'],['shop','\ud83c\udf31 Shop'],['market','\ud83c\udf4e Market'],['inv','\ud83c\udf92 Inventory'],['quest','\ud83c\udfaf Missions'],['set','\u2699\ufe0f Settings']].map(([k,n])=>btn('go',k,n,0,screen===k?'on':'')).join('');\nconst t=document.querySelector('.tools');if(t)t.scrollLeft=x;paint()}\n\nfunction no(t){toast(t);sfx('no')}\nfunction harvest(p){const f=F[p.t];S.fruit[p.t]=(S.fruit[p.t]||0)+3;prog('harvest',3);toast('+3 '+f.n+' '+f.i);sfx('harvest');p.g=.55;p.w=0;xp(5+f.lv*5)}\nfunction usePlot(i){\nconst p=S.plots[i],[kind,k]=tool.split(':');\nif(p&&p.t&&p.g>=1&&tool!=='dig')return harvest(p);\nif(tool==='dig'){if(!p)return no('Nothing to remove');\nif(p.d){S.dec[p.d]=(S.dec[p.d]||0)+1;S.plots[i]=null;return toast('Decoration returned to inventory')}\nif(armed!==i){armed=i;return toast('Tap again to remove this tree')}\nS.plots[i]=null;armed=null;return toast('Tree removed')}\nif(tool==='water'){if(!p||!p.t)return no('Water a planted tree');const max=F[p.t].time*.6;if(p.w>max*.5)return no('Soil is still wet');p.w=max;prog('water');sfx('water');toast('\ud83d\udca7 Watered');return xp(2)}\nif(k){const stock=kind==='seed'?S.seeds:kind==='sap'?S.sap:S.dec;\nif(p)return no(p.t?'Use Water on this plant':'This spot is taken');\nif(!(stock[k]>0))return no('Out of stock, visit the Shop');\nstock[k]--;sfx('plant');\nif(kind==='dec')S.plots[i]={d:k};else{S.plots[i]={t:k,g:kind==='sap'?.5:0,w:0};prog('plant');xp(3)}\nif(!stock[k])tool='water';return}\nno(p?'Not ripe yet':'Choose a seed first')}\n\ndocument.addEventListener('click',e=>{\nconst b=e.target.closest('button[data-a]');if(!b)return;audio();tick();\nconst a=b.dataset.a,v=b.dataset.v;\nif(a!=='plot'&&a!=='reset')armed=null;\nif(a==='go'){screen=v;sfx();scrollTo(0,0)}\nif(a==='tool'){tool=v;sfx()}\nif(a==='plot')usePlot(+v);\nif(a==='buy'){const[o,k]=v.split(':'),cost=o==='dec'?D[k].cost:F[k].cost*(o==='sap'?2:1);if(S.coins<cost)return no('Not enough coins');S.coins-=cost;S[o][k]=(S[o][k]||0)+1;tool=(o==='seeds'?'seed':o)+':'+k;sfx('coin');toast('Bought! Go to your farm')}\nif(a==='sell'){let[k,n]=v.split(':');n=Math.min(+n,S.fruit[k]||0);if(!n)return;const c=n*F[k].sell;S.fruit[k]-=n;S.coins+=c;prog('earn',c);sfx('coin');toast('+'+c+' coins')}\nif(a==='land'&&!S.areas[v]&&S.lv>=A[v][1]&&S.coins>=A[v][2]){S.coins-=A[v][2];S.areas[v]=1;sfx('level');toast(A[v][0]+' unlocked!')}\nif(a==='claim'){const m=M.find(x=>x[0]===v);if(!S.m.c[v]&&(S.m.p[v]||0)>=m[2]){S.m.c[v]=1;S.coins+=m[3];sfx('coin');xp(15)}}\nif(a==='toggle')S[v]=!S[v];\nif(a==='mute'){const on=!(S.music||S.sfx);S.music=S.sfx=on}\nif(a==='reset'){if(armed==='reset'){S=fresh();tool='seed:apple';armed=null;toast('New farm started')}else armed='reset'}\nsave();render()});\n\nsetInterval(()=>{tick();if(screen==='farm')paint();save()},500);\naddEventListener('pagehide',()=>{tick();save()});\ntick();render();\n<\/script>\n</body>\n</html>\n",
  "jellyBlastFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>Jelly Blast</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0}\nbody{font-family:\"Trebuchet MS\",sans-serif;min-height:100vh;color:#4a1650;background:radial-gradient(circle at 20% 15%,#ffe3f4 0 8%,transparent 9%),radial-gradient(circle at 85% 70%,#d8f8ff 0 12%,transparent 13%),linear-gradient(160deg,#ff9ad5,#b69cff 50%,#72d6ff) fixed;user-select:none;-webkit-user-select:none}\n#app{max-width:580px;margin:auto;padding:12px;text-align:center}\nbutton{font:bold 1rem \"Trebuchet MS\",sans-serif;color:#fff;border:0;border-radius:30px;padding:11px 18px;min-height:44px;cursor:pointer;background:linear-gradient(#ff7ac0,#e8338f);box-shadow:0 5px 0 #a81763;touch-action:manipulation}\nbutton:active{transform:translateY(3px);box-shadow:0 2px 0 #a81763}\nbutton:disabled{filter:grayscale(.8);opacity:.55}\nbutton.on{background:linear-gradient(#ffd64d,#ff9f1c)}\nh1{font-size:clamp(3rem,15vw,5.5rem);line-height:1;color:#fff;text-shadow:0 5px 0 #d12c84,0 10px 18px #0004;margin:30px 0}\nh2{margin:8px 0;font-size:1.6rem}\n.col{display:flex;flex-direction:column;gap:14px;max-width:270px;margin:auto}\n.row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}\n.box{background:#fffa;border-radius:24px;padding:14px;margin:10px 0}\n.pill{background:#fff;border-radius:20px;padding:7px 12px;font-weight:bold}\n.map{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 8px;padding:10px}\n.map button{aspect-ratio:1;border-radius:50%;padding:0;max-width:78px;width:100%;margin:auto;font-size:1.1rem}\n.map button:nth-child(even){translate:0 14px}\n.map small{display:block;font-size:.7rem;color:#ffe45c}\n#board{position:relative;width:min(100%,calc(100vh - 235px),560px);min-width:280px;aspect-ratio:1;margin:auto;border-radius:18px;background:#5b247acc;box-shadow:0 0 0 6px #fff9,0 12px 30px #0005;overflow:hidden;touch-action:none}\n.t{position:absolute;width:12.5%;height:12.5%;padding:.6%;transition:top .28s cubic-bezier(.4,1.4,.6,1),left .2s}\n.t b{display:grid;place-items:center;width:100%;height:100%;font-style:normal;font-size:min(5vw,28px);color:#fff;position:relative;background:var(--c);border-radius:35%;box-shadow:inset 0 -6px 8px #0004,inset 0 4px 6px #fff8}\n.t b:before{content:\"\";position:absolute;left:18%;top:12%;width:34%;height:20%;border-radius:50%;background:#fffc}\n.c0{--c:#ff3b6b}.c1{--c:#ff9f1c}.c2{--c:#ffd60a}.c3{--c:#38c94f}.c4{--c:#2196ff}.c5{--c:#a64dff}\n.c1 b{border-radius:50%}.c2 b{border-radius:50% 50% 30% 30%}.c3 b{border-radius:20%}.c4 b{border-radius:50% 15%}.c5 b{border-radius:15% 50%}\n.h b:after,.v b:after{content:\"\";position:absolute;inset:12%;background:repeating-linear-gradient(0deg,#fff 0 3px,transparent 3px 9px);opacity:.85;border-radius:30%}\n.v b:after{background:repeating-linear-gradient(90deg,#fff 0 3px,transparent 3px 9px)}\n.bm b{box-shadow:0 0 0 3px #fff,0 0 14px 5px var(--c),inset 0 -6px 8px #0004}\n.bm b:after{content:\"\u2738\";position:absolute;font-size:1.3em}\n.r b{background:conic-gradient(#f36,#fa2,#fd0,#3c5,#29f,#a4f,#f36);border-radius:50%;animation:spin 2s linear infinite}\n@keyframes spin{to{rotate:360deg}}\n.gem b{clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);border-radius:0}\n.face b{font-size:min(4vw,22px)}\n.face .t:not(.bm,.r) b{text-shadow:0 1px 2px #000}\n.neon b{box-shadow:inset 0 0 0 3px #fff,inset 0 0 12px 6px #0006}\n.t.sel b{outline:4px solid #fff;scale:1.1}\n.pop b{animation:pop .25s forwards}\n@keyframes pop{40%{scale:1.3}to{scale:0;opacity:0}}\n.fx{position:fixed;width:10px;height:10px;border-radius:50%;pointer-events:none;z-index:20}\n.msg{position:fixed;left:0;right:0;top:40%;font-size:2.4rem;font-weight:bold;color:#fff;text-shadow:0 3px 0 #d12c84,0 0 12px #000;pointer-events:none;z-index:21;animation:rise 1s forwards}\n@keyframes rise{from{scale:.4}40%{scale:1.15}to{translate:0 -60px;opacity:0}}\n#ov{position:fixed;inset:0;background:#3a0a50bb;display:none;place-items:center;z-index:10;padding:16px}\n#ov>div{background:#fff4fb;border-radius:28px;padding:22px;width:min(340px,100%);text-align:center}\n.stars{font-size:3rem;color:#ffb300}\n</style>\n</head>\n<body>\n<main id=\"app\"></main><div id=\"ov\"></div>\n<script>\nconst $=id=>document.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms)),rnd=n=>Math.random()*n|0;\nconst NAMES=['Red','Orange','Yellow','Green','Blue','Purple'],DOT=['\ud83d\udd34','\ud83d\udfe0','\ud83d\udfe1','\ud83d\udfe2','\ud83d\udd35','\ud83d\udfe3'];\nconst BOOST={hammer:['\ud83d\udd28','Hammer',60],blast:['\ud83c\udfa8','Color Blast',120],row:['\u27a1\ufe0f','Row Clear',90],moves:['\u2795','+5 Moves',80]};\nconst DESIGN={classic:['Classic',0],gem:['Gem Cut',300],face:['Happy Faces',500],neon:['Neon Ring',800]};\nlet S={coins:150,top:1,stars:{},best:{},inv:{hammer:2,blast:1,row:2,moves:2},own:['classic'],design:'classic',daily:'',streak:0,fails:{},music:true,sfx:true};\ntry{Object.assign(S,JSON.parse(localStorage.jellyBlast||'{}'))}catch(e){}\nconst save=()=>{try{localStorage.jellyBlast=JSON.stringify(S)}catch(e){}};\nlet G=null,ac,beat=0;\n\nfunction audio(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}}\nfunction tone(f,d=.15,v=.1,type='sine',at=0){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}\nconst snd=(...f)=>S.sfx&&f.forEach((x,i)=>tone(x,.18,.12,'triangle',i*.07));\nsetInterval(()=>{if(S.music&&ac&&!document.hidden){const n=[523,659,784,659,587,698,880,698,494,587,784,587,523,659,1047,0][beat++%16];if(n)tone(n,.35,.035);if(beat%4==1)tone([131,147,98,131][(beat>>2)%4],1,.06,'triangle')}},260);\n\nfunction level(n){const t=n%3,cols=n<=8?4:(t===1&&n>60?6:5),goal={};\nif(t===0)goal[n%cols]=10+Math.floor(n/5);\nif(t===2){goal[n%cols]=6+Math.floor(n/8);goal[(n+2)%cols]=6+Math.floor(n/8)}\nreturn{n,cols,goal,score:t===1?600+n*17:0,moves:30-Math.floor(n/12)+Math.min(10,(S.fails[n]||0)*2),time:n%5===0?100-Math.floor(n/5):0}}\n\n/* screens */\nconst btn=(a,v,t,off,c='')=>`<button data-a=\"${a}\" data-v=\"${v}\" class=\"${c}\" ${off?'disabled':''}>${t}</button>`;\nconst header=t=>`<div class=\"row\">${btn('go','menu','\ud83c\udfe0')}<span class=\"pill\">\ud83e\ude99 ${S.coins}</span><span class=\"pill\">\u2b50 ${Object.values(S.stars).reduce((a,b)=>a+b,0)}</span></div><h2>${t}</h2>`;\nconst toggles=()=>`<div class=\"row\">${btn('toggle','music','\ud83c\udfb5 Music '+(S.music?'on':'off'))}${btn('toggle','sfx','\ud83d\udd0a Sound '+(S.sfx?'on':'off'))}</div>`;\nfunction show(s){G=null;$('ov').style.display='none';const today=new Date().toDateString();let h='';\nif(s==='menu')h=`<h1>JELLY<br>BLAST</h1><div class=\"col\">${btn('go','map','\u25b6 Play')}${btn('go','shop','\ud83d\uded2 Booster Shop')}${btn('daily','',S.daily===today?'\ud83c\udf81 Come back tomorrow':'\ud83c\udf81 Daily reward',S.daily===today)}${btn('go','set','\u2699\ufe0f Settings')}</div><p class=\"box\">\ud83c\udfc6 High score: ${Math.max(0,...Object.values(S.best))}</p>`;\nif(s==='map')h=header('Choose a level')+`<div class=\"box map\">${Array.from({length:100},(_,i)=>{const n=i+1,st=S.stars[n]||0;return btn('play',n,`${n>S.top?'\ud83d\udd12':n}<small>${'\u2605'.repeat(st)}</small>`,n>S.top,n===S.top?'on':'')}).join('')}</div>`;\nif(s==='shop')h=header('Booster Shop')+Object.entries(BOOST).map(([k,[i,nm,c]])=>`<div class=\"box\">${i} <b>${nm}</b> (you have ${S.inv[k]})<div class=\"row\">${btn('buy',k,'Buy for '+c+' \ud83e\ude99',S.coins<c)}</div></div>`).join('')+`<h2>Jelly designs</h2><div class=\"row\">${Object.entries(DESIGN).map(([k,[nm,c]])=>btn('design',k,nm+(S.design===k?' \u2713':S.own.includes(k)?'':' '+c+' \ud83e\ude99'),!S.own.includes(k)&&S.coins<c,S.design===k?'on':'')).join('')}</div>`;\nif(s==='set')h=header('Settings')+toggles()+`<p class=\"box\">Swipe or tap two neighbors to swap. Match 4 for a striped jelly, an L or T for a burst jelly, and 5 for a Rainbow Jelly. Swap two special jellies together for a big blast.</p>`+btn('reset','','Reset progress');\n$('app').innerHTML=h;scrollTo(0,0);if(s==='map')document.querySelector('.map .on')?.scrollIntoView({block:'center'})}\n\n/* game */\nfunction start(n){show('game');const L=level(n);G={L,B:Array(64).fill(null),moves:L.moves,time:L.time,score:0,got:{},busy:false,sel:null,tool:null,paused:false,done:false};\n$('app').innerHTML=`<div class=\"row\">${btn('pause','','\u23f8')}<span class=\"pill\">Level ${n}</span><span class=\"pill\" id=\"mv\"></span><span class=\"pill\" id=\"sc\"></span></div><div class=\"pill\" id=\"goal\"></div><div class=\"row\"></div><div id=\"board\" class=\"${S.design}\"></div><div class=\"row\" id=\"bar\"></div>`;\ndo{for(let i=0;i<64;i++){G.B[i]?.el.remove();let c;do{c=rnd(L.cols)}while((i%8>1&&G.B[i-1].c===c&&G.B[i-2].c===c)||(i>15&&G.B[i-8].c===c&&G.B[i-16].c===c));G.B[i]=make(c);place(i)}}while(!hasMove());\nhud()}\nfunction make(c){const el=document.createElement('div');el.innerHTML='<b></b>';const t={c,s:'',el};draw(t);$('board').append(el);return t}\nfunction draw(t){t.el.className=`t c${t.c} ${t.s}`;t.el.firstChild.textContent=S.design==='face'&&!t.s?['^\u203f^','\u2022\u1d17\u2022','\u25d5\u203f\u25d5','\u02d8\u1d55\u02d8','o\u203fo','>\u1d17<'][t.c]||'':''}\nfunction place(i,row){const e=G.B[i].el;e.style.left=i%8*12.5+'%';e.style.top=(row??i>>3)*12.5+'%';e.dataset.i=i}\nfunction met(){const L=G.L;return G.score>=L.score&&Object.entries(L.goal).every(([c,n])=>(G.got[c]||0)>=n)}\nfunction hud(){const L=G.L;$('mv').textContent=`Moves ${G.moves}`+(L.time?` \u23f1 ${G.time}s`:'');$('sc').textContent='Score '+G.score;\n$('goal').textContent='Goal: '+(L.score?`score ${L.score}`:Object.entries(L.goal).map(([c,n])=>`${DOT[c]} ${NAMES[c]} ${Math.min(n,G.got[c]||0)}/${n}`).join('  |  '));\n$('bar').innerHTML=Object.entries(BOOST).map(([k,[i]])=>btn('use',k,i+' '+S.inv[k],!S.inv[k],G.tool===k?'on':'')).join('')}\n\nfunction runs(){const out=[],B=G.B;for(const d of[0,1])for(let a=0;a<8;a++){let r=[];for(let b=0;b<=8;b++){const i=d?b*8+a:a*8+b,t=b<8?B[i]:null;if(t&&r.length&&t.c===B[r[0]].c)r.push(i);else{if(r.length>2)out.push({r,d});r=t&&t.c>=0?[i]:[]}}}return out}\nconst swapData=(a,b)=>{[G.B[a],G.B[b]]=[G.B[b],G.B[a]]};\nconst special=(a,b)=>G.B[a].s==='r'||G.B[b].s==='r'||!!(G.B[a].s&&G.B[b].s);\nfunction hasMove(){for(let i=0;i<64;i++)for(const j of[i%8<7?i+1:-1,i<56?i+8:-1]){if(j<0)continue;if(special(i,j))return true;swapData(i,j);const ok=runs().length;swapData(i,j);if(ok)return true}return false}\n\nfunction area(i,s){const x=i%8,y=i>>3,o=[];for(let j=0;j<64;j++){const a=j%8,b=j>>3;if(s==='h'&&b===y||s==='v'&&a===x||s==='bm'&&Math.abs(a-x)<2&&Math.abs(b-y)<2)o.push(j)}if(s==='r'){const c=rnd(G.L.cols);G.B.forEach((t,j)=>t&&t.c===c&&o.push(j))}return o}\nfunction burst(el,c){const r=el.getBoundingClientRect();for(let k=0;k<4;k++){const p=document.createElement('i');p.className='fx c'+c;p.style.cssText=`left:${r.x+r.width/2}px;top:${r.y+r.height/2}px;background:var(--c,#fff)`;document.body.append(p);p.animate([{},{transform:`translate(${rnd(90)-45}px,${rnd(90)-45}px) scale(0)`}],450).onfinish=()=>p.remove()}}\nfunction say(t){const m=document.createElement('div');m.className='msg';m.textContent=t;document.body.append(m);setTimeout(()=>m.remove(),1000)}\n\nasync function clear(set,spawn=new Map(),chain=1){const g=G;\nfor(const i of set){const t=g.B[i];if(t&&t.s&&!spawn.has(i))area(i,t.s).forEach(j=>set.add(j))}\nconst gone=[];for(const i of set){const t=g.B[i];if(!t)continue;if(t.c>=0)g.got[t.c]=(g.got[t.c]||0)+1;g.score+=20*chain;burst(t.el,t.c);\nif(spawn.has(i)){t.s=spawn.get(i);if(t.s==='r')t.c=-1;draw(t)}else{t.el.classList.add('pop');gone.push(t.el);g.B[i]=null}}\nsnd(400+chain*90,600+chain*90);if(chain>1)say(['Sweet!','Juicy!','Jelly-tastic!','BLAST!'][Math.min(3,chain-2)]);\nawait wait(260);gone.forEach(e=>e.remove());if(G===g)hud()}\nasync function fall(){const g=G;for(let x=0;x<8;x++){let y=7;for(let r=7;r>=0;r--){const t=g.B[r*8+x];if(t){g.B[r*8+x]=null;g.B[y*8+x]=t;place(y*8+x);y--}}for(let k=1;y>=0;y--,k++){g.B[y*8+x]=make(rnd(g.L.cols));place(y*8+x,-k)}}\n$('board').offsetHeight;g.B.forEach((t,i)=>place(i));await wait(300)}\nasync function settle(swapped=[]){const g=G;let chain=1,rs;\nwhile(G===g&&(rs=runs()).length){const set=new Set(),spawn=new Map(),seen=new Set(),cross=[];\nrs.forEach(({r})=>r.forEach(i=>{if(seen.has(i))cross.push(i);seen.add(i);set.add(i)}));\nrs.forEach(({r,d})=>{const p=swapped.find(i=>r.includes(i))??r[1];if(r.length>3&&!g.B[p].s)spawn.set(p,r.length>4?'r':d?'h':'v')});\ncross.forEach(i=>{if(!g.B[i].s&&spawn.get(i)!=='r')spawn.set(i,'bm')});\nawait clear(set,spawn,chain++);if(G!==g)return;await fall();swapped=[]}}\nfunction finish(){const g=G;if(!g)return;g.busy=false;hud();\nif(met())return win();if(g.moves<=0||(g.L.time&&g.time<=0))return lose();\nlet shuffled=false,tries=0;while((!hasMove()||runs().length)&&tries++<200){shuffled=true;g.B.forEach(t=>{if(!t.s){t.c=rnd(g.L.cols);draw(t)}})}\nif(shuffled)say('Shuffle!')}\n\nasync function move(a,b){const g=G;if(!g||g.busy||g.paused||g.done)return;g.busy=true;g.sel=null;document.querySelector('.sel')?.classList.remove('sel');\nconst sp=special(a,b);swapData(a,b);place(a);place(b);snd(330);await wait(220);if(G!==g)return;\nif(!sp&&!runs().length){swapData(a,b);place(a);place(b);snd(150);await wait(220);g.busy=false;return}\ng.moves--;\nif(sp){const x=g.B[b],y=g.B[a],set=new Set([a,b]),r=x.s==='r'?x:y.s==='r'?y:null;\nif(r){const o=r===x?y:x;r.s='';if(o.s==='r'){o.s='';g.B.forEach((t,i)=>set.add(i))}else g.B.forEach((t,i)=>{if(t.c===o.c){if(o.s){t.s=o.s;draw(t)}set.add(i)}})}\nelse{const n=[x.s,y.s].filter(s=>s==='bm').length;x.s=y.s='';const bx=b%8,by=b>>3;\ng.B.forEach((t,i)=>{const dx=Math.abs(i%8-bx),dy=Math.abs((i>>3)-by);if(n===2?dx<3&&dy<3:n===1?dx<2||dy<2:!dx||!dy)set.add(i)})}\nsay('Combo!');await clear(set,new Map(),2);if(G!==g)return;await fall()}\nawait settle([a,b]);if(G===g)finish()}\n\nasync function boost(i){const g=G,k=g.tool,t=g.B[i];g.tool=null;g.busy=true;S.inv[k]--;save();\nconst set=new Set();if(k==='hammer')set.add(i);if(k==='row')area(i,'h').forEach(j=>set.add(j));\nif(k==='blast'){const c=t.c<0?rnd(g.L.cols):t.c;set.add(i);g.B.forEach((u,j)=>u.c===c&&set.add(j))}\nawait clear(set);if(G!==g)return;await fall();await settle();if(G===g)finish()}\n\nconst modal=h=>{$('ov').innerHTML=`<div>${h}</div>`;$('ov').style.display='grid'};\nfunction win(){const g=G,n=g.L.n;g.done=true;const left=g.moves/g.L.moves,st=left>=.3?3:left>=.12?2:1,coins=20+st*10;g.score+=g.moves*50;\nS.coins+=coins;S.stars[n]=Math.max(st,S.stars[n]||0);S.best[n]=Math.max(g.score,S.best[n]||0);S.top=Math.max(S.top,Math.min(100,n+1));delete S.fails[n];save();snd(523,659,784,1047);\nmodal(`<h2>Level complete!</h2><div class=\"stars\">${'\u2605'.repeat(st)}${'\u2606'.repeat(3-st)}</div><p>Score ${g.score}<br>Best ${S.best[n]}<br>+${coins} \ud83e\ude99</p><div class=\"row\">${n<100?btn('play',n+1,'Next level'):''}${btn('play',n,'Replay')}${btn('go','map','Map')}</div>`)}\nfunction lose(){const g=G;g.done=true;snd(300,220,160);\nmodal(`<h2>Level failed</h2><p>Score ${g.score}. Each failed try adds 2 extra moves next time (up to 10).</p><div class=\"row\">${btn('cont','','+5 moves ('+S.inv.moves+')',!S.inv.moves)}${btn('retry',g.L.n,'Try again')}${btn('quit','','Map')}</div>`)}\nconst fail=()=>{if(G){S.fails[G.L.n]=(S.fails[G.L.n]||0)+1;save()}};\nfunction addMoves(){S.inv.moves--;G.moves+=5;if(G.L.time)G.time+=20;save()}\nfunction pause(){G.paused=true;modal(`<h2>Paused</h2>${toggles()}<div class=\"col\">${btn('resume','','Resume')}${btn('play',G.L.n,'Restart')}${btn('go','map','Quit to map')}</div>`)}\nsetInterval(()=>{const g=G;if(g&&g.time>0&&!g.paused&&!g.done&&!document.hidden){g.time--;hud();if(!g.time&&!g.busy)met()?win():lose()}},1000);\n\ndocument.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return;audio();const a=b.dataset.a,v=b.dataset.v;snd(520);\nif(a==='go')show(v);\nif(a==='play')start(+v);\nif(a==='retry'){fail();start(+v)}\nif(a==='quit'){fail();show('map')}\nif(a==='pause')pause();\nif(a==='resume'){G.paused=false;$('ov').style.display='none'}\nif(a==='cont'){addMoves();G.done=false;$('ov').style.display='none';hud()}\nif(a==='use'&&!G.busy&&!G.done){if(v==='moves'){addMoves();say('+5 moves')}else{G.tool=G.tool===v?null:v;if(G.tool)say('Tap a jelly')}hud()}\nif(a==='toggle'){S[v]=!S[v];save();b.textContent=(v==='music'?'\ud83c\udfb5 Music ':'\ud83d\udd0a Sound ')+(S[v]?'on':'off')}\nif(a==='buy'&&S.coins>=BOOST[v][2]){S.coins-=BOOST[v][2];S.inv[v]++;save();show('shop')}\nif(a==='design'){if(!S.own.includes(v)){if(S.coins<DESIGN[v][1])return;S.coins-=DESIGN[v][1];S.own.push(v)}S.design=v;save();show('shop')}\nif(a==='daily'){const y=new Date(Date.now()-864e5).toDateString();S.streak=S.daily===y?Math.min(7,S.streak+1):1;S.daily=new Date().toDateString();const c=50+S.streak*10,k=Object.keys(BOOST)[rnd(4)];S.coins+=c;S.inv[k]++;save();show('menu');say(`+${c} \ud83e\ude99 +1 ${BOOST[k][0]}`)}\nif(a==='reset'){if(b.dataset.sure){try{localStorage.removeItem('jellyBlast')}catch(x){}location.reload()}else{b.dataset.sure=1;b.textContent='Tap again to erase everything'}}});\n\nlet down=null;\ndocument.addEventListener('pointerdown',e=>{const t=e.target.closest('.t');if(!t||!G||G.busy||G.paused||G.done)return;audio();const i=+t.dataset.i;\nif(G.tool)return void boost(i);\nif(G.sel!==null){const d=Math.abs(i-G.sel);if(d===8||d===1&&(i>>3)===(G.sel>>3))return void move(G.sel,i)}\ndocument.querySelector('.sel')?.classList.remove('sel');G.sel=i;t.classList.add('sel');down={i,x:e.clientX,y:e.clientY}});\ndocument.addEventListener('pointermove',e=>{if(!down||!G)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.max(Math.abs(dx),Math.abs(dy))<$('board').clientWidth/22)return;\nconst i=down.i,h=Math.abs(dx)>Math.abs(dy),j=i+(h?Math.sign(dx):8*Math.sign(dy));down=null;if(j>=0&&j<64&&(!h||(j>>3)===(i>>3)))move(i,j)});\n['pointerup','pointercancel'].forEach(n=>document.addEventListener(n,()=>down=null));\ndocument.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&!G.done&&!G.paused)pause()});\nshow('menu');\n<\/script>\n</body>\n</html>\n",
  "recyclingTycoonFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<title>Recycling Tycoon</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0}\nbody{font-family:\"Trebuchet MS\",sans-serif;color:#173a33;background:linear-gradient(#9fe3f5,#e6f8e4 40%,#b9c6c9 40%,#8b9ca1) fixed;min-height:100vh;user-select:none;-webkit-user-select:none}\nbutton{font:bold .95rem \"Trebuchet MS\",sans-serif;color:#173a33;border:0;border-radius:12px;padding:9px 12px;min-height:44px;cursor:pointer;background:#ffcf3f;box-shadow:0 4px 0 #b8860b;touch-action:manipulation}\nbutton:active{transform:translateY(3px);box-shadow:0 1px 0 #b8860b}\nbutton:disabled{filter:grayscale(1);opacity:.55}\n#hud,#nav{position:sticky;z-index:3;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:8px;background:#176b57;color:#fff}\n#hud{top:0}#nav{bottom:0;padding-bottom:calc(10px + env(safe-area-inset-bottom))}\n#nav button{font-size:.8rem;padding:6px 9px}#nav .on{background:#7ee0a8}\n#hud span{background:#0003;border-radius:20px;padding:6px 12px;font-weight:bold}\nmain{max-width:900px;margin:auto;padding:10px;min-height:78vh}\n.card{background:#fff;border-radius:16px;padding:12px;box-shadow:0 4px 10px #0002;margin-bottom:10px}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}\n.grid .card{margin:0;text-align:center;display:flex;flex-direction:column;gap:6px;justify-content:space-between}\nh1{font-size:clamp(2.6rem,12vw,5rem);text-align:center;color:#176b57;text-shadow:0 4px 0 #ffcf3f;margin:30px 0}\nh2,h3{margin:4px 0 8px}\n.col{display:flex;flex-direction:column;gap:12px;max-width:290px;margin:auto}\n.big{font-size:2.4rem}\n#road{height:64px;background:#55626a;border-radius:14px;position:relative;overflow:hidden;margin-bottom:8px}\n#road:after{content:\"\";position:absolute;left:0;right:0;top:50%;border-top:4px dashed #fff8}\n.truck{position:absolute;bottom:8px;font-size:2.6rem;z-index:1;animation:drive 3.5s linear forwards}\n@keyframes drive{0%{left:100%}40%,60%{left:12%}100%{left:-20%}}\n#belt{display:flex;gap:6px;align-items:center;height:74px;padding:0 8px;overflow:hidden;border-radius:40px;border:6px solid #39444b;background:repeating-linear-gradient(90deg,#6b7880 0 20px,#7d8b93 20px 40px);animation:belt 1s linear infinite}\n@keyframes belt{to{background-position:-40px 0}}\n#belt i{font-style:normal;font-size:1.8rem;opacity:.75}\n#belt i:first-child{font-size:2.6rem;opacity:1;background:#fff;border-radius:14px;padding:0 6px}\n.bins{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:12px 0}\n.bins button{color:#fff;font-size:.72rem;padding:6px 2px;text-shadow:0 1px 2px #000}\n.bins b{display:block;font-size:1.5rem}\n.m{text-align:center}\n.art{height:70px;border-radius:12px;background:linear-gradient(#dfe9ec,#b4c4ca);position:relative;display:grid;place-items:center;font-size:2rem}\n.art u{position:absolute;right:6px;top:2px;text-decoration:none;font-size:1.4rem}\n.run .art u{animation:spin 1s linear infinite}\n.run .art s{text-decoration:none;animation:thump .5s ease-in-out infinite alternate}\n.art s{text-decoration:none}\n@keyframes spin{to{rotate:360deg}}\n@keyframes thump{to{transform:translateY(8px) scale(1.1,.85)}}\n.bar{height:10px;background:#ddd;border-radius:8px;overflow:hidden;margin:6px 0}\n.bar i{display:block;height:100%;width:0;background:#2fbf71}\n.coin{position:fixed;font-size:1.6rem;pointer-events:none;z-index:9}\n#toast{position:fixed;left:50%;bottom:130px;translate:-50% 0;width:max-content;max-width:90vw;background:#173a33;color:#fff;padding:10px 18px;border-radius:20px;opacity:0;pointer-events:none;transition:.3s;z-index:10;text-align:center}\n#toast.show{opacity:1}\n@media(prefers-reduced-motion:reduce){*{animation-duration:0s!important}}\n</style>\n</head>\n<body>\n<header id=\"hud\"></header><main id=\"app\"></main><nav id=\"nav\"></nav><div id=\"toast\"></div>\n<script>\n(()=>{\nconst $=id=>document.getElementById(id);\nconst MAT={plastic:['\ud83e\uddf4','Plastic','#2586e8','\ud83e\ude91','Chairs',8],paper:['\ud83d\udcf0','Paper','#8a63d2','\ud83d\udcd3','Notebooks',6],cardboard:['\ud83d\udce6','Cardboard','#a8743a','\ud83d\uddc3\ufe0f','Boxes',7],glass:['\ud83c\udf7e','Glass','#1fa05a','\ud83c\udffa','Vases',12],metal:['\ud83e\udd6b','Metal','#6b7785','\ud83d\udd29','Bolts',18]};\nconst KEYS=Object.keys(MAT);\n/* name, icon, price, area, inputs, info */\nconst MC={plastic:['Plastic Recycler','\ud83e\uddf4',100,0,['plastic'],'Turns plastic into chairs'],paper:['Paper Processor','\ud83d\udcf0',80,0,['paper','cardboard'],'Makes notebooks and boxes'],glass:['Glass Crusher','\ud83c\udf7e',200,1,['glass'],'Turns glass into vases'],metal:['Metal Press','\ud83e\udd6b',350,1,['metal'],'Presses metal into bolts'],sorter:['Sorting Machine','\ud83e\udd16',300,1,[],'Sorts the belt by itself'],packer:['Packaging Machine','\ud83c\udf81',500,2,[],'Packs goods: +50% value']};\nconst AREAS=[['Workshop',1,0],['East Wing',2,200],['Packing Hall',4,600]];\nconst UP={storage:['Storage','Bigger bins and warehouse',100,5],trucks:['Waste trucks','Trucks arrive more often',180,3],belt:['Conveyor belts','Longer yard and bigger loads',120,5],eff:['Efficiency','+10% chance of a bonus product',200,5]};\nconst MIS=[['sorted','Sort 30 items',30,60],['made','Make 15 products',15,80],['earned','Earn 200 coins from sales',200,100]];\nconst KEY='recyclingTycoon';\nconst day=()=>new Date().toDateString();\nconst zero=()=>Object.fromEntries(KEYS.map(k=>[k,0]));\nfunction fresh(mode){const f={coins:60,xp:0,lv:1,queue:['plastic','paper','plastic','cardboard','paper','plastic'],bins:zero(),goods:zero(),packed:zero(),mach:{plastic:1,paper:1},job:{},up:{storage:0,trucks:0,belt:0,eff:0},area:[1,0,0],stats:{sorted:0,wrong:0,made:0,sold:0,earned:0,trucks:0},mis:{day:day(),base:{},done:{}},truck:8,auto:0,pack:0,won:false};\nif(mode==='free')Object.assign(f,{coins:20000,lv:10});\nif(mode==='time')Object.assign(f,{coins:0,area:[1,1,1],mach:{plastic:2,paper:2,glass:2,metal:2},left:180,queue:[...KEYS,...KEYS]});\nreturn f}\nlet DB={career:null,free:null,best:0,music:true,sfx:true};\ntry{Object.assign(DB,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}\nlet G=null,mode='career',view='menu',ac,beat=0,tt,sure=0;\nconst save=()=>{if(G&&mode!=='time')DB[mode]=G;try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){}};\nconst toast=t=>{const e=$('toast');e.textContent=t;e.className='show';clearTimeout(tt);tt=setTimeout(()=>e.className='',2000)};\nfunction tone(f,d=.15,v=.08){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d)}\nconst snd=f=>DB.sfx&&tone(f);\nsetInterval(()=>{if(DB.music&&!document.hidden){const n=[262,330,392,330,294,349,440,349,330,392,494,392,294,330,262,0][beat++%16];if(n)tone(n,.4,.03)}},380);\n\nconst cap=()=>20+G.up.storage*15;\nconst yard=()=>18+G.up.belt*8;\nconst speed=k=>1+.4*((G.mach[k]||1)-1);\nconst stock=o=>KEYS.reduce((a,k)=>a+o[k],0);\nconst usable=()=>KEYS.filter(m=>Object.keys(G.mach).some(k=>MC[k][4].includes(m)));\nfunction addXp(n){G.xp+=n;while(G.xp>=G.lv*50){G.xp-=G.lv*50;G.lv++;G.coins+=30;toast('Level '+G.lv+'! +30 coins');snd(880)}}\nfunction coinFx(el){if(!el)return;const a=el.getBoundingClientRect(),b=$('hud').getBoundingClientRect(),c=document.createElement('div');c.className='coin';c.textContent='\ud83e\ude99';c.style.left=a.x+a.width/2+'px';c.style.top=a.y+'px';document.body.append(c);c.animate([{},{transform:`translate(${b.width/2-a.x}px,${20-a.y}px) scale(.5)`}],600).onfinish=()=>c.remove()}\n\nfunction truck(){const room=yard()-G.queue.length,u=usable(),n=Math.min(room,5+G.up.belt*2);for(let i=0;i<n;i++)G.queue.push(u[Math.random()*u.length|0]);G.stats.trucks++;\nconst r=$('road');if(r&&n>0){const t=document.createElement('div');t.className='truck';t.textContent='\ud83d\ude9b';r.append(t);setTimeout(()=>t.remove(),3500)}}\n\nfunction sort(m,auto){const item=G.queue[0];if(!item)return auto||toast('Wait for the next truck');\nif(!auto&&m!==item){G.stats.wrong++;G.coins=Math.max(0,G.coins-2);G.queue.push(G.queue.shift());snd(140);return toast('Wrong bin! \u22122 coins')}\nif(G.bins[item]>=cap()){if(auto)G.queue.push(G.queue.shift());else{G.queue.push(G.queue.shift());toast(MAT[item][1]+' bin is full')}return}\nG.queue.shift();G.bins[item]++;G.stats.sorted++;addXp(1);if(!auto){G.coins++;snd(520)}}\n\nfunction step(dt){\nG.truck-=dt;if(G.truck<=0){truck();G.truck=12-G.up.trucks*2.5}\nif(G.mach.sorter){G.auto+=dt*speed('sorter');if(G.auto>=2){G.auto=0;sort(null,true)}}\nfor(const k in G.mach){const inp=MC[k][4];if(!inp.length)continue;let j=G.job[k];\nif(!j){const m=[...inp].sort((a,b)=>G.bins[b]-G.bins[a])[0];if(G.bins[m]>0&&stock(G.goods)+stock(G.packed)<cap()*5){G.bins[m]--;j=G.job[k]={m,p:0}}}\nif(j){j.p+=dt*speed(k)/4;if(j.p>=1){const n=Math.random()<G.up.eff*.1?2:1;G.goods[j.m]+=n;G.stats.made+=n;delete G.job[k];addXp(2);\nif(Math.floor(G.stats.made/25)>Math.floor((G.stats.made-n)/25)){G.coins+=40;toast('Production reward +40 coins')}}}}\nif(G.mach.packer){G.pack+=dt*speed('packer');const m=KEYS.find(k=>G.goods[k]>0);if(G.pack>=1.5&&m){G.goods[m]--;G.packed[m]++;G.pack=0}}\nif(mode==='career'&&!G.won&&G.lv>=10&&Object.keys(MC).every(k=>G.mach[k])){G.won=true;G.coins+=1000;toast('\ud83c\udfc6 You are a Recycling Tycoon! +1000 coins')}}\n\nconst btn=(a,v,t,off,c='')=>`<button data-a=\"${a}\" data-v=\"${v}\" class=\"${c}\" ${off?'disabled':''}>${t}</button>`;\nconst card=(i,t,s,b)=>`<div class=\"card\"><div class=\"big\">${i}</div><b>${t}</b><small>${s}</small>${b}</div>`;\nconst price=(k,l)=>Math.round(MC[k][2]*(l?l*l*.8+.4:1));\nconst upCost=k=>UP[k][2]*(G.up[k]+1)**2;\nconst value=(o,m)=>Math.round(o[m]*MAT[m][5]*(o===G.packed?1.5:1));\nconst toggles=()=>btn('toggle','music','\ud83c\udfb5 Music: '+(DB.music?'On':'Off'))+btn('toggle','sfx','\ud83d\udd0a Sounds: '+(DB.sfx?'On':'Off'));\n\nconst V={\nmenu:()=>`<h1>\u267b\ufe0f RECYCLING<br>TYCOON</h1><div class=\"col\">${btn('mode','career','\ud83c\udfed Career Mode')}${btn('mode','free','\ud83d\udee0\ufe0f Free Factory')}${btn('mode','time','\u23f1\ufe0f Time Challenge')}${btn('go','settings','\u2699\ufe0f Settings')}<p class=\"card\">Time Challenge best: ${DB.best} coins</p></div>`,\nfactory:()=>`<div id=\"road\"></div><div id=\"belt\"></div><p id=\"info\"></p><div class=\"bins\">${KEYS.map(k=>`<button data-a=\"sort\" data-v=\"${k}\" style=\"background:${MAT[k][2]}\"><b>${MAT[k][0]}</b>${MAT[k][1]}<br><span id=\"b_${k}\"></span></button>`).join('')}</div><div class=\"grid\">${Object.keys(G.mach).map(k=>`<div class=\"card m\" id=\"m_${k}\"><div class=\"art\"><s>${MC[k][1]}</s><u>\u2699\ufe0f</u></div><b>${MC[k][0]}</b><br><small></small><div class=\"bar\"><i></i></div></div>`).join('')}</div>`,\nshop:()=>`<h2>Machine Shop</h2><div class=\"grid\">${Object.keys(MC).map(k=>{const [n,i,,a,,d]=MC[k],l=G.mach[k]||0,c=price(k,l),locked=!G.area[a];return card(i,n+(l?' Lv '+l:''),locked?'Needs '+AREAS[a][0]+' (see Upgrades)':d,btn('machine',k,l>=5?'Max level':(l?'Speed up ':'Buy ')+c+' \ud83e\ude99',locked||l>=5||G.coins<c))}).join('')}</div>`,\nupgrades:()=>`<h2>Upgrade Shop</h2><div class=\"grid\">${Object.entries(UP).map(([k,[n,d,,max]])=>card('\u2b06\ufe0f',`${n} ${G.up[k]}/${max}`,d,btn('up',k,G.up[k]>=max?'Max':upCost(k)+' \ud83e\ude99',G.up[k]>=max||G.coins<upCost(k)))).join('')}</div><h2>Factory areas</h2><div class=\"grid\">${AREAS.map(([n,l,c],i)=>card('\ud83c\udfd7\ufe0f',n,G.area[i]?'Open':'Needs level '+l,btn('area',i,G.area[i]?'Owned':c+' \ud83e\ude99',G.area[i]||G.lv<l||G.coins<c))).join('')}</div>`,\nwarehouse:()=>`<h2>Warehouse</h2><p class=\"card\">${stock(G.goods)+stock(G.packed)} / ${cap()*5} products ${btn('sellall','','Sell everything')}</p><div class=\"grid\">${KEYS.map(m=>card(MAT[m][3],MAT[m][4],`Loose ${G.goods[m]}, packed ${G.packed[m]}`,btn('sell',m,`Sell for ${value(G.goods,m)+value(G.packed,m)} \ud83e\ude99`,!(G.goods[m]+G.packed[m])))).join('')}</div>`,\nmissions:()=>`<h2>Daily missions</h2><div class=\"grid\">${MIS.map(([k,n,g,r])=>{const v=Math.min(g,G.stats[k]-(G.mis.base[k]||0));return card('\ud83c\udfaf',n,v+' / '+g,btn('claim',k,G.mis.done[k]?'Claimed':'Claim '+r+' \ud83e\ude99',G.mis.done[k]||v<g))}).join('')}</div><p class=\"card\">Production reward: 40 coins for every 25 products.<br>Career goal: reach level 10 and own all six machines.</p>`,\nstats:()=>`<h2>Statistics</h2><div class=\"card\">${[['Items sorted','sorted'],['Sorting mistakes','wrong'],['Products made','made'],['Products sold','sold'],['Coins from sales','earned'],['Trucks received','trucks']].map(([n,k])=>`<p>${n}: <b>${G.stats[k]}</b></p>`).join('')}<p>Level: <b>${G.lv}</b></p></div>`,\nsettings:()=>`<h2>Settings</h2><div class=\"col\">${toggles()}${G?btn('reset','',sure?'Tap again to restart':'Restart this factory'):btn('go','menu','Back')}</div><p class=\"card\">Tap the bin that matches the large item at the left of the belt. Machines use sorted waste automatically. Sell products in the Warehouse, then buy machines and upgrades.</p>`,\nresult:()=>`<h1>Time's up!</h1><div class=\"col\"><p class=\"card\">You earned <b>${G.final}</b> coins.<br>Best: ${DB.best}</p>${btn('mode','time','Play again')}${btn('go','menu','Main menu')}</div>`};\n\nfunction hud(){$('hud').innerHTML=!G||view==='menu'?'':`<span>\ud83e\ude99 ${Math.floor(G.coins)}</span><span>\u2b50 Lv ${G.lv} (${G.xp}/${G.lv*50})</span>${mode==='time'?`<span>\u23f1\ufe0f ${Math.ceil(G.left)}s</span><span>Sales ${G.stats.earned}</span>`:''}`}\nfunction render(){$('app').innerHTML=V[view]();\n$('nav').innerHTML=!G||view==='menu'||view==='result'?'':[['menu','\ud83c\udfe0 Menu'],['factory','\ud83c\udfed Factory'],['shop','\ud83e\udd16 Machines'],['upgrades','\u2b06\ufe0f Upgrades'],['warehouse','\ud83d\udce6 Warehouse'],['missions','\ud83c\udfaf Missions'],['stats','\ud83d\udcca Stats'],['settings','\u2699\ufe0f']].map(([k,n])=>btn('go',k,n,0,view===k?'on':'')).join('');\nhud();update()}\nfunction update(){if(view!=='factory')return;\nconst html=G.queue.slice(0,9).map(m=>`<i>${MAT[m][0]}</i>`).join('')||'<b>Belt is empty</b>';const b=$('belt');if(b._h!==html)b.innerHTML=b._h=html;\n$('info').textContent=`Yard ${G.queue.length}/${yard()}. Next truck in ${Math.ceil(G.truck)}s.`;\nKEYS.forEach(k=>$('b_'+k).textContent=G.bins[k]+'/'+cap());\nfor(const k in G.mach){const e=$('m_'+k);if(!e)continue;const j=G.job[k],run=!!j||k==='sorter'&&G.queue.length>0||k==='packer'&&stock(G.goods)>0;e.classList.toggle('run',run);\ne.querySelector('small').textContent=`Lv ${G.mach[k]}: ${run?'working':'waiting'}`;e.querySelector('.bar i').style.width=(j?j.p*100:k==='sorter'&&run?G.auto*50:k==='packer'&&run?Math.min(100,G.pack/1.5*100):0)+'%'}}\n\nfunction sell(m){const c=value(G.goods,m)+value(G.packed,m),n=G.goods[m]+G.packed[m];if(!n)return;G.coins+=c;G.stats.earned+=c;G.stats.sold+=n;G.goods[m]=G.packed[m]=0;addXp(n)}\n\ndocument.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;\ntry{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(x){}\nconst a=b.dataset.a,v=b.dataset.v;if(a!=='reset')sure=0;\nif(a==='sort'){sort(v);save();hud();update();return}\nsnd(600);\nif(a==='mode'){save();mode=v;G=v==='time'?fresh(v):DB[v]||fresh(v);view='factory'}\nif(a==='go'){save();view=v;if(v==='menu')G=null;scrollTo(0,0)}\nif(a==='machine'){const c=price(v,G.mach[v]||0);if(G.coins>=c){G.coins-=c;G.mach[v]=(G.mach[v]||0)+1;toast(MC[v][0]+' ready')}}\nif(a==='up'&&G.coins>=upCost(v)){G.coins-=upCost(v);G.up[v]++}\nif(a==='area'&&G.coins>=AREAS[v][2]){G.coins-=AREAS[v][2];G.area[v]=1;toast(AREAS[v][0]+' unlocked!')}\nif(a==='sell'){coinFx(b);sell(v)}\nif(a==='sellall'){coinFx(b);KEYS.forEach(sell)}\nif(a==='claim'){const m=MIS.find(x=>x[0]===v);G.mis.done[v]=1;G.coins+=m[3];addXp(30);coinFx(b)}\nif(a==='toggle')DB[v]=!DB[v];\nif(a==='reset'){if(sure){G=fresh(mode);sure=0;view='factory'}else sure=1}\nsave();render()});\n\nlet last=Date.now();\nsetInterval(()=>{const now=Date.now(),dt=Math.min(1,(now-last)/1000);last=now;\nif(!G||view==='menu'||view==='result'||document.hidden)return;\nif(G.mis.day!==day())G.mis={day:day(),base:{...G.stats},done:{}};\nstep(dt);\nif(mode==='time'){G.left-=dt;if(G.left<=0){KEYS.forEach(sell);G.final=G.stats.earned;DB.best=Math.max(DB.best,G.final);view='result';save();render();return}}\nhud();update()},200);\nsetInterval(save,3000);addEventListener('pagehide',save);\nrender();\n})();\n<\/script>\n</body>\n</html>\n",
  "sliceMasterFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#1a0633\">\n<meta name=\"description\" content=\"Slice Master - a colorful arcade fruit slicing game on SHIVAGAME.\">\n<title>Slice Master | SHIVAGAME</title>\n<style>\n*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body{width:100%;height:100%;overflow:hidden;overscroll-behavior:none;background:#1a0633}\nbody{position:fixed;inset:0;font-family:\"Trebuchet MS\",\"Segoe UI\",system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}\n#game{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}\n\n/* HUD */\n#hud{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;\n  padding:calc(10px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) 0 calc(12px + env(safe-area-inset-left));\n  pointer-events:none;opacity:0;visibility:hidden;transition:.3s}\n#hud.show{opacity:1;visibility:visible}\n.stat{text-shadow:0 3px 0 rgba(0,0,0,.35)}\n#score{font-size:clamp(34px,9vmin,58px);font-weight:900;line-height:1;color:#ffe14d;transform-origin:left center}\n#score.bump{animation:bump .22s}\n@keyframes bump{50%{transform:scale(1.22)}}\n#best{font-size:13px;font-weight:700;opacity:.85}\n#center{text-align:center;flex:1;min-width:0}\n#timer{font-size:clamp(28px,7vmin,46px);font-weight:900}\n#timer.low{color:#ff5470;animation:bump .5s infinite}\n#lives{font-size:clamp(22px,6vmin,34px);font-weight:900;letter-spacing:4px}\n#lives span{color:rgba(255,255,255,.22);display:inline-block}\n#lives span.lost{color:#ff3b5c;animation:bump .4s}\n#zen{font-size:18px;font-weight:800;color:#9fffd0}\n#buffs{font-size:13px;font-weight:800;color:#bdf3ff;min-height:18px}\n#tools{display:flex;gap:6px;pointer-events:auto}\n.icon{width:42px;height:42px;border-radius:13px;border:1px solid rgba(255,255,255,.3);background:rgba(20,4,45,.55);color:#fff;cursor:pointer;display:grid;place-items:center}\n.icon:active{transform:scale(.9)}\n.icon svg{width:21px;height:21px;fill:currentColor}\n.icon .off{display:none}\n.muted .icon .on{display:none}\n.muted .icon .off{display:block}\n\n/* Screens */\n.screen{position:absolute;inset:0;display:flex;overflow-y:auto;padding:16px;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .3s,visibility .3s;touch-action:pan-y}\n.screen.show{opacity:1;visibility:visible}\n.panel{margin:auto;width:min(420px,100%);text-align:center;transform:translateY(30px) scale(.94);transition:transform .4s cubic-bezier(.2,1.5,.4,1)}\n.screen.show .panel{transform:none}\n.show .panel button,.show .panel a{pointer-events:auto}\n.dim{background:rgba(12,2,30,.6);pointer-events:auto}\n.card{background:linear-gradient(160deg,rgba(75,25,130,.93),rgba(35,8,70,.95));border:2px solid rgba(255,255,255,.2);border-radius:26px;padding:22px 20px;box-shadow:0 20px 60px rgba(0,0,0,.5),0 0 40px rgba(190,80,255,.35)}\n.brand{font-size:14px;font-weight:900;letter-spacing:6px;color:#7ff6ff;text-shadow:0 0 12px #00d5ff}\nh1{font-size:clamp(50px,16vmin,88px);line-height:.92;font-style:italic;font-weight:900;margin:8px 0 14px;animation:float 3s ease-in-out infinite;filter:drop-shadow(0 6px 0 rgba(40,0,60,.65)) drop-shadow(0 0 20px rgba(255,90,180,.7))}\nh1 b,h1 i{display:block;-webkit-background-clip:text;background-clip:text;color:transparent;padding:0 .12em}\nh1 b{background-image:linear-gradient(#fff6a0,#ffb21e 55%,#ff5a1e)}\nh1 i{background-image:linear-gradient(#ffd0ee,#ff4fa8 55%,#b32cff)}\n@keyframes float{50%{transform:translateY(-8px) rotate(-1.5deg)}}\nh2{font-size:clamp(26px,7vmin,36px);margin-bottom:14px;text-shadow:0 4px 0 rgba(0,0,0,.35)}\n.btn{display:block;width:100%;margin-top:11px;padding:clamp(10px,2.4vmin,15px) 14px;border:0;border-radius:18px;font-family:inherit;font-size:clamp(17px,4.6vmin,21px);font-weight:900;color:#fff;cursor:pointer;\n  background:linear-gradient(#ffb52e,#ff5e2b);box-shadow:0 6px 0 #a9310f,0 10px 22px rgba(0,0,0,.35);text-shadow:0 2px 0 rgba(0,0,0,.25);transition:transform .12s,filter .12s}\n.btn:hover{filter:brightness(1.12);transform:translateY(-2px)}\n.btn:active{transform:translateY(4px);box-shadow:0 2px 0 #a9310f}\n.btn small{display:block;font-size:12px;font-weight:700;opacity:.92;margin-top:2px}\n.green{background:linear-gradient(#56e88a,#12a85b);box-shadow:0 6px 0 #08713a}\n.green:active{box-shadow:0 2px 0 #08713a}\n.blue{background:linear-gradient(#4fd2ff,#2563eb);box-shadow:0 6px 0 #173f9e}\n.blue:active{box-shadow:0 2px 0 #173f9e}\n.purple{background:linear-gradient(#c56bff,#7a2bd6);box-shadow:0 6px 0 #4d178e}\n.purple:active{box-shadow:0 2px 0 #4d178e}\n.hint{font-size:13px;font-weight:700;margin-top:16px;opacity:.9;text-shadow:0 2px 4px #000}\n.big{font-size:clamp(52px,15vmin,76px);font-weight:900;color:#ffe14d;line-height:1.05;text-shadow:0 5px 0 rgba(0,0,0,.35),0 0 25px rgba(255,200,0,.6)}\n.row{display:flex;justify-content:center;gap:10px;margin:8px 0}\n.box{flex:1;background:rgba(0,0,0,.28);border-radius:14px;padding:8px 4px;font-size:12px;font-weight:700}\n.box strong{display:block;font-size:24px}\n#newbest{color:#7dffb0;font-weight:900;font-size:19px;min-height:24px;animation:bump .8s infinite}\n@media (max-height:520px) and (orientation:landscape){\n  h1{font-size:19vh;margin:2px 0 6px}\n  h1 b,h1 i{display:inline-block}\n  .btn{margin-top:8px;padding:8px}\n  .btn small,.hint{display:none}\n  .card{padding:10px 18px}\n  h2{margin-bottom:4px;font-size:22px}\n  .big{font-size:40px}\n  .row{margin:2px 0}\n}\n</style>\n</head>\n<body>\n<canvas id=\"game\" aria-label=\"Slice Master game area\"></canvas>\n\n<div id=\"hud\">\n <div class=\"stat\"><div id=\"score\">0</div><div id=\"best\">BEST 0</div></div>\n <div id=\"center\" class=\"stat\"><div id=\"timer\"></div><div id=\"lives\"></div><div id=\"zen\"></div><div id=\"buffs\"></div></div>\n <div id=\"tools\">\n <button class=\"icon\" data-act=\"pause\" aria-label=\"Pause\"><svg viewBox=\"0 0 24 24\"><path d=\"M6 5h4v14H6zM14 5h4v14h-4z\"/></svg></button>\n <button class=\"icon\" data-act=\"restart\" aria-label=\"Restart\"><svg viewBox=\"0 0 24 24\"><path d=\"M12 5V1L6 6l6 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z\"/></svg></button>\n <button class=\"icon\" data-act=\"sound\" aria-label=\"Sound on or off\">\n <svg class=\"on\" viewBox=\"0 0 24 24\"><path d=\"M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.500 4.500 0 0 0 2.500-4z\"/></svg>\n <svg class=\"off\" viewBox=\"0 0 24 24\"><path d=\"M3 9v6h4l5 5V4L7 9zm12 0-1.400 1.400L15.200 12l-1.600 1.600L15 15l1.600-1.600L18.200 15l1.400-1.400L18 12l1.600-1.600L18.200 9l-1.600 1.600z\"/></svg>\n </button>\n </div>\n</div>\n\n<div id=\"menu\" class=\"screen show\"><div class=\"panel\">\n <div class=\"brand\">SHIVAGAME</div>\n <h1><b>SLICE</b><i>MASTER</i></h1>\n <button class=\"btn\" data-act=\"modes\">\u25b6 PLAY</button>\n <button class=\"btn purple soundBtn\" data-act=\"sound\">\ud83d\udd0a SOUND: ON</button>\n <div class=\"hint\">Swipe with your finger, or hold and drag the mouse.<br>Try slicing the fruit behind this menu!</div>\n</div></div>\n\n<div id=\"modes\" class=\"screen\"><div class=\"panel\">\n <h2>CHOOSE A MODE</h2>\n <button class=\"btn\" data-mode=\"classic\">\u2694\ufe0f CLASSIC<small>3 lives. Dropped fruit or a bomb costs one. <span id=\"bClassic\"></span></small></button>\n <button class=\"btn blue\" data-mode=\"time\">\u23f1\ufe0f TIME<small>60 seconds. Bombs cost 5s and 20 points. <span id=\"bTime\"></span></small></button>\n <button class=\"btn green\" data-mode=\"zen\">\ud83c\udf3f ZEN<small>No bombs, no timer. Just relax. <span id=\"bZen\"></span></small></button>\n <button class=\"btn purple\" data-act=\"menu\">\u2190 BACK</button>\n <div class=\"hint\">\u2b50 +50 points &nbsp; \u2744\ufe0f slow motion &nbsp; \ud83d\udd25 fruit frenzy &nbsp; \u00d72 double points</div>\n</div></div>\n\n<div id=\"pause\" class=\"screen dim\"><div class=\"panel card\">\n <h2>PAUSED</h2>\n <button class=\"btn green\" data-act=\"resume\">\u25b6 RESUME</button>\n <button class=\"btn\" data-act=\"restart\">\u21bb RESTART</button>\n <button class=\"btn purple soundBtn\" data-act=\"sound\">\ud83d\udd0a SOUND: ON</button>\n <button class=\"btn blue\" data-act=\"menu\">\u2302 MAIN MENU</button>\n</div></div>\n\n<div id=\"over\" class=\"screen dim\"><div class=\"panel card\">\n <h2 id=\"overTitle\">GAME OVER</h2>\n <div>FINAL SCORE</div>\n <div class=\"big\" id=\"final\">0</div>\n <div id=\"newbest\"></div>\n <div class=\"row\">\n <div class=\"box\">BEST<strong id=\"overBest\">0</strong></div>\n <div class=\"box\">SLICED<strong id=\"overFruit\">0</strong></div>\n <div class=\"box\">TOP COMBO<strong id=\"overCombo\">0</strong></div>\n </div>\n <button class=\"btn green\" data-act=\"restart\">\u21bb PLAY AGAIN</button>\n <button class=\"btn blue\" data-act=\"modes\">CHANGE MODE</button>\n <button class=\"btn purple\" data-act=\"menu\">\u2302 MAIN MENU</button>\n</div></div>\n\n<script>\n\"use strict\";\n(() => {\nconst $ = id => document.getElementById(id);\nconst canvas = $(\"game\");\nconst ctx = canvas.getContext(\"2d\", { alpha: false });\nconst TAU = Math.PI * 2;\nconst rand = (a, b) => a + Math.random() * (b - a);\nconst pick = list => list[Math.floor(Math.random() * list.length)];\nconst clamp = (v, a, b) => Math.max(a, Math.min(b, v));\n\n/* ---------- Storage (safe in private mode / iframes) ---------- */\nconst store = {\n  get(k, d) { try { const v = localStorage.getItem(\"shivagame_slicemaster_\" + k); return v === null ? d : v; } catch (e) { return d; } },\n  set(k, v) { try { localStorage.setItem(\"shivagame_slicemaster_\" + k, v); } catch (e) {} }\n};\nconst bestOf = mode => Number(store.get(\"best_\" + mode, 0)) || 0;\n\n/* ---------- Sound (synthesised, no files) ---------- */\nlet soundOn = store.get(\"sound\", \"1\") === \"1\";\nlet audio = null, noiseBuf = null;\nfunction unlockAudio() {\n  if (!soundOn) return;\n  const AC = window.AudioContext || window.webkitAudioContext;\n  if (!AC) return;\n  if (!audio) {\n    audio = new AC();\n    noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);\n    const d = noiseBuf.getChannelData(0);\n    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;\n  }\n  if (audio.state !== \"running\") audio.resume().catch(() => {});\n}\nfunction tone(freq, dur, type = \"sine\", vol = .15, endFreq = freq, delay = 0) {\n  if (!soundOn || !audio) return;\n  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();\n  o.type = type;\n  o.frequency.setValueAtTime(freq, t);\n  o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);\n  g.gain.setValueAtTime(vol, t);\n  g.gain.exponentialRampToValueAtTime(.001, t + dur);\n  o.connect(g).connect(audio.destination);\n  o.start(t); o.stop(t + dur);\n}\nfunction noise(dur, from, to, vol) {\n  if (!soundOn || !audio) return;\n  const t = audio.currentTime, s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();\n  s.buffer = noiseBuf;\n  f.type = \"bandpass\";\n  f.frequency.setValueAtTime(from, t);\n  f.frequency.exponentialRampToValueAtTime(to, t + dur);\n  g.gain.setValueAtTime(vol, t);\n  g.gain.exponentialRampToValueAtTime(.001, t + dur);\n  s.connect(f).connect(g).connect(audio.destination);\n  s.start(t); s.stop(t + dur);\n}\nconst sfx = {\n  swipe: () => noise(.12, 900, 4500, .16),\n  slice: () => { noise(.18, 3500, 500, .35); tone(rand(320, 440), .1, \"triangle\", .12, 100); },\n  combo: n => { for (let i = 0; i < Math.min(n, 6); i++) tone(520 * Math.pow(1.19, i), .14, \"square\", .07, undefined, i * .06); },\n  bonus: () => [660, 880, 1100, 1320].forEach((f, i) => tone(f, .2, \"sine\", .14, undefined, i * .07)),\n  bomb: () => { noise(.8, 800, 40, .9); tone(140, .7, \"sawtooth\", .25, 30); },\n  miss: () => tone(220, .3, \"sawtooth\", .12, 90),\n  launch: () => tone(180, .18, \"sine\", .06, 420),\n  click: () => tone(700, .07, \"square\", .06, 1000),\n  over: () => [520, 420, 330, 220].forEach((f, i) => tone(f, .28, \"triangle\", .14, undefined, i * .15))\n};\nfunction updateSoundUI() {\n  document.body.classList.toggle(\"muted\", !soundOn);\n  document.querySelectorAll(\".soundBtn\").forEach(b => b.textContent = soundOn ? \"\ud83d\udd0a SOUND: ON\" : \"\ud83d\udd07 SOUND: OFF\");\n}\n\n/* ---------- Fruit artwork ---------- */\nfunction ellipse(c, x, y, rx, ry, fill, rot = 0) {\n  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill();\n}\nfunction shade(c, r, light, mid, dark) {\n  const g = c.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r * 1.25);\n  g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark);\n  return g;\n}\nfunction shine(c, r, sx = 1, sy = 1) {\n  ellipse(c, -r * .4 * sx, -r * .45 * sy, r * .24, r * .13, \"rgba(255,255,255,.55)\", -.7);\n  ellipse(c, -r * .57 * sx, -r * .2 * sy, r * .05, r * .05, \"rgba(255,255,255,.6)\");\n}\nfunction leaf(c, x, y, len, angle, color) {\n  c.save(); c.translate(x, y); c.rotate(angle);\n  c.beginPath(); c.moveTo(0, 0);\n  c.quadraticCurveTo(len * .45, -len * .42, len, 0);\n  c.quadraticCurveTo(len * .45, len * .42, 0, 0);\n  c.fillStyle = color; c.fill();\n  c.beginPath(); c.moveTo(0, 0); c.lineTo(len * .8, 0);\n  c.strokeStyle = \"rgba(255,255,255,.35)\"; c.lineWidth = len * .05; c.stroke();\n  c.restore();\n}\nfunction stem(c, r, y) {\n  c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(r * .02, y - r * .25, r * .14, y - r * .34);\n  c.strokeStyle = \"#5b3515\"; c.lineWidth = r * .1; c.lineCap = \"round\"; c.stroke();\n}\nfunction dots(c, rx, ry, n, size, color) {\n  c.fillStyle = color;\n  for (let i = 0; i < n; i++) {\n    const a = i * 2.39996, d = Math.sqrt((i + .5) / n) * .9;\n    c.beginPath(); c.arc(Math.cos(a) * rx * d, Math.sin(a) * ry * d, size, 0, TAU); c.fill();\n  }\n}\n/* cut faces are drawn on a circle of radius 100 */\nfunction baseCut(c, rind, pith, flesh, core) {\n  ellipse(c, 0, 0, 100, 100, rind);\n  ellipse(c, 0, 0, 91, 91, pith);\n  const g = c.createRadialGradient(0, 0, 5, 0, 0, 80);\n  g.addColorStop(0, core); g.addColorStop(1, flesh);\n  ellipse(c, 0, 0, 80, 80, g);\n}\nfunction seeds(c, n, dist, rx, ry, color) {\n  for (let i = 0; i < n; i++) {\n    const a = i / n * TAU;\n    ellipse(c, Math.cos(a) * dist, Math.sin(a) * dist, rx, ry, color, a);\n  }\n}\nfunction segments(c, n, color) {\n  c.strokeStyle = color; c.lineWidth = 6;\n  for (let i = 0; i < n; i++) {\n    const a = i / n * TAU;\n    c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 82, Math.sin(a) * 82); c.stroke();\n  }\n  ellipse(c, 0, 0, 13, 13, color);\n}\n\nconst FRUITS = [\n  { name: \"watermelon\", size: 1.35, a: 1, b: .96, juice: \"#ff2d55\",\n    skin(c, r) {\n      ellipse(c, 0, 0, r, r * .96, shade(c, r, \"#7ee05a\", \"#249a3a\", \"#0b4b23\"));\n      c.save(); c.beginPath(); c.ellipse(0, 0, r, r * .96, 0, 0, TAU); c.clip();\n      c.strokeStyle = \"rgba(5,60,25,.75)\"; c.lineWidth = r * .11;\n      for (let i = -2; i <= 2; i++) {\n        c.beginPath(); c.moveTo(i * r * .14, -r);\n        for (let k = 1; k <= 10; k++) c.lineTo(i * r * (.14 + .34 * Math.sin(k / 10 * Math.PI)) + (k % 2 ? r * .05 : -r * .05), -r + k * r * .2);\n        c.stroke();\n      }\n      c.restore(); shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#177a30\", \"#e9ffd2\", \"#ff2d55\", \"#ff7a8c\"); seeds(c, 9, 48, 8, 4.5, \"#2a0b12\"); seeds(c, 4, 22, 6, 3.5, \"#2a0b12\"); } },\n  { name: \"orange\", size: 1, a: 1, b: 1, juice: \"#ff9a1f\",\n    skin(c, r) {\n      ellipse(c, 0, 0, r, r, shade(c, r, \"#ffd45c\", \"#ff9414\", \"#c95200\"));\n      dots(c, r, r, 90, r * .018, \"rgba(150,60,0,.35)\");\n      ellipse(c, 0, -r * .86, r * .09, r * .05, \"#5f7d1c\");\n      leaf(c, 0, -r * .88, r * .6, -.5, \"#2fae46\"); shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#ff8a00\", \"#fff0cf\", \"#ff9a14\", \"#ffd36a\"); segments(c, 10, \"#ffe9b8\"); } },\n  { name: \"apple\", size: 1, a: 1, b: .98, juice: \"#fff0a6\",\n    skin(c, r) {\n      c.beginPath(); c.moveTo(0, -r * .7);\n      c.bezierCurveTo(r * .55, -r * 1.12, r * 1.18, -r * .55, r * .98, r * .15);\n      c.bezierCurveTo(r * .82, r * .9, r * .35, r * 1.08, 0, r * .86);\n      c.bezierCurveTo(-r * .35, r * 1.08, -r * .82, r * .9, -r * .98, r * .15);\n      c.bezierCurveTo(-r * 1.18, -r * .55, -r * .55, -r * 1.12, 0, -r * .7);\n      c.fillStyle = shade(c, r, \"#ff9a8a\", \"#e8192f\", \"#85051b\"); c.fill();\n      stem(c, r, -r * .68); leaf(c, r * .05, -r * .85, r * .62, -.35, \"#3fbf4d\"); shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#d51530\", \"#fff6cf\", \"#fff1bd\", \"#fff9df\"); seeds(c, 5, 20, 11, 6, \"#5a2a0c\"); } },\n  { name: \"banana\", size: 1.15, a: 1.15, b: .4, juice: \"#ffe766\",\n    skin(c, r) {\n      c.beginPath(); c.moveTo(-r * 1.18, -r * .38);\n      c.quadraticCurveTo(0, r * .12, r * 1.1, -r * .46);\n      c.quadraticCurveTo(r * .75, r * .5, 0, r * .46);\n      c.quadraticCurveTo(-r * .8, r * .42, -r * 1.18, -r * .38);\n      const g = c.createLinearGradient(0, -r * .3, 0, r * .5);\n      g.addColorStop(0, \"#fff58a\"); g.addColorStop(.55, \"#ffd21c\"); g.addColorStop(1, \"#d28d00\");\n      c.fillStyle = g; c.fill();\n      c.beginPath(); c.moveTo(-r * .95, -r * .2); c.quadraticCurveTo(0, r * .35, r * .93, -r * .24);\n      c.strokeStyle = \"rgba(160,105,0,.55)\"; c.lineWidth = r * .05; c.stroke();\n      ellipse(c, -r * 1.15, -r * .37, r * .09, r * .08, \"#5d4310\");\n      ellipse(c, r * 1.07, -r * .44, r * .1, r * .07, \"#6d7d1c\", -.6);\n      ellipse(c, -r * .35, r * .02, r * .35, r * .05, \"rgba(255,255,255,.55)\", .12);\n    },\n    cut(c) { baseCut(c, \"#ffd21c\", \"#fff5c4\", \"#ffeeaa\", \"#fff8d5\"); seeds(c, 3, 18, 7, 5, \"#b68a3c\"); } },\n  { name: \"pineapple\", size: 1.2, a: .76, b: .98, juice: \"#ffd000\",\n    skin(c, r) {\n      [-2.5, -2.05, -1.57, -1.1, -.65].forEach((a, i) => leaf(c, 0, -r * .55, r * (i === 2 ? .85 : .7), a, i % 2 ? \"#36b34a\" : \"#1f8a38\"));\n      const y = r * .15;\n      ellipse(c, 0, y, r * .74, r * .86, shade(c, r, \"#ffe778\", \"#f2a910\", \"#a45a00\"));\n      c.save(); c.beginPath(); c.ellipse(0, y, r * .74, r * .86, 0, 0, TAU); c.clip();\n      c.strokeStyle = \"rgba(125,65,0,.6)\"; c.lineWidth = r * .045;\n      for (let i = -6; i <= 6; i++) {\n        c.beginPath(); c.moveTo(i * r * .28 - r, y - r); c.lineTo(i * r * .28 + r, y + r); c.stroke();\n        c.beginPath(); c.moveTo(i * r * .28 + r, y - r); c.lineTo(i * r * .28 - r, y + r); c.stroke();\n      }\n      c.restore(); shine(c, r, .75, .7);\n    },\n    cut(c) { baseCut(c, \"#b87200\", \"#ffd84a\", \"#ffdc33\", \"#fff2a0\"); segments(c, 16, \"rgba(255,250,200,.7)\"); ellipse(c, 0, 0, 23, 23, \"#fff0a0\"); } },\n  { name: \"kiwi\", size: .9, a: 1, b: .9, juice: \"#8ee22f\",\n    skin(c, r) {\n      ellipse(c, 0, 0, r, r * .9, shade(c, r, \"#c9a15a\", \"#8a6429\", \"#4b320f\"));\n      dots(c, r, r * .9, 120, r * .014, \"rgba(255,230,170,.45)\"); shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#7a5520\", \"#b6e63d\", \"#63c11f\", \"#e9ffc0\"); seeds(c, 22, 40, 6, 2.5, \"#17220a\"); ellipse(c, 0, 0, 20, 20, \"#f4ffd8\"); } },\n  { name: \"strawberry\", size: .9, a: .9, b: 1, juice: \"#ff1f4b\",\n    skin(c, r) {\n      c.beginPath(); c.moveTo(0, r);\n      c.bezierCurveTo(-r * .5, r * .82, -r * 1.05, r * .05, -r * .9, -r * .4);\n      c.bezierCurveTo(-r * .7, -r * .92, -r * .2, -r * .72, 0, -r * .64);\n      c.bezierCurveTo(r * .2, -r * .72, r * .7, -r * .92, r * .9, -r * .4);\n      c.bezierCurveTo(r * 1.05, r * .05, r * .5, r * .82, 0, r);\n      c.fillStyle = shade(c, r, \"#ff8c8c\", \"#f01843\", \"#96002a\"); c.fill();\n      dots(c, r * .72, r * .7, 30, r * .035, \"#ffe27a\");\n      [-3.0, -2.35, -1.57, -.8, -.15].forEach(a => leaf(c, 0, -r * .65, r * .55, a, \"#2ba342\"));\n      shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#e3133c\", \"#ff5570\", \"#ff6078\", \"#fff0f0\"); seeds(c, 14, 70, 4, 2.5, \"#ffd86a\"); segments(c, 8, \"rgba(255,225,225,.5)\"); } },\n  { name: \"mango\", size: 1.05, a: 1.05, b: .83, juice: \"#ffb400\",\n    skin(c, r) {\n      const g = c.createLinearGradient(-r, -r * .7, r, r * .7);\n      g.addColorStop(0, \"#ff4d3d\"); g.addColorStop(.45, \"#ffb31a\"); g.addColorStop(1, \"#8fc62c\");\n      ellipse(c, 0, 0, r * 1.05, r * .82, g, -.25);\n      ellipse(c, 0, 0, r * 1.05, r * .82, shade(c, r, \"rgba(255,255,255,.25)\", \"rgba(255,255,255,0)\", \"rgba(90,30,0,.45)\"), -.25);\n      stem(c, r, -r * .72); shine(c, r, 1, .8);\n    },\n    cut(c) { baseCut(c, \"#ff8a1a\", \"#ffd23a\", \"#ffb100\", \"#ffd95c\"); ellipse(c, 0, 0, 46, 30, \"#ffe9a8\"); } },\n  { name: \"lemon\", size: .9, a: 1.1, b: .8, juice: \"#fff23a\",\n    skin(c, r) {\n      const f = shade(c, r, \"#fffbb0\", \"#ffe21f\", \"#c39500\");\n      ellipse(c, 0, 0, r, r * .79, f);\n      ellipse(c, r * .98, 0, r * .16, r * .11, f); ellipse(c, -r * .98, 0, r * .16, r * .11, f);\n      dots(c, r, r * .79, 60, r * .016, \"rgba(170,120,0,.35)\"); shine(c, r, 1, .75);\n    },\n    cut(c) { baseCut(c, \"#f5d000\", \"#fffbe0\", \"#ffe93b\", \"#fff9a8\"); segments(c, 8, \"#fffbe0\"); } },\n  { name: \"peach\", size: 1, a: 1, b: .96, juice: \"#ffa45c\",\n    skin(c, r) {\n      ellipse(c, 0, 0, r, r * .96, shade(c, r, \"#ffe0a8\", \"#ff8a5c\", \"#c22d4b\"));\n      c.beginPath(); c.moveTo(0, -r * .9); c.quadraticCurveTo(r * .35, 0, 0, r * .85);\n      c.strokeStyle = \"rgba(160,30,50,.35)\"; c.lineWidth = r * .05; c.stroke();\n      stem(c, r, -r * .88); leaf(c, 0, -r * .96, r * .65, -2.7, \"#4ab548\"); shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#e8566a\", \"#ffc25c\", \"#ffb04a\", \"#ff6a55\"); ellipse(c, 0, 0, 29, 36, \"#8a3b20\"); dots(c, 25, 31, 18, 2.5, \"#5a2010\"); } },\n  { name: \"coconut\", size: 1.1, a: 1, b: 1, juice: \"#ffffff\",\n    skin(c, r) {\n      ellipse(c, 0, 0, r, r, shade(c, r, \"#b7804f\", \"#6e421f\", \"#33190a\"));\n      c.strokeStyle = \"rgba(230,190,140,.35)\"; c.lineWidth = r * .025;\n      for (let i = 0; i < 70; i++) {\n        const a = i * 2.39996, d = Math.sqrt((i + .5) / 70) * r * .85, x = Math.cos(a) * d, y = Math.sin(a) * d;\n        c.beginPath(); c.moveTo(x, y); c.lineTo(x + r * .09, y + r * .13); c.stroke();\n      }\n      [[-.18, -.45], [.18, -.45], [0, -.18]].forEach(p => ellipse(c, p[0] * r, p[1] * r, r * .09, r * .09, \"#2a1407\"));\n      shine(c, r);\n    },\n    cut(c) { baseCut(c, \"#5a3315\", \"#ffffff\", \"#f6f1e6\", \"#d9f4ff\"); ellipse(c, 0, 0, 46, 46, \"#dff5ff\"); } }\n];\n\n/* Bonus fruits: never cost a life if missed */\nfunction orbSkin(light, mid, dark, label) {\n  return (c, r) => {\n    ellipse(c, 0, 0, r, r, shade(c, r, light, mid, dark));\n    c.strokeStyle = \"rgba(255,255,255,.8)\"; c.lineWidth = r * .07;\n    c.beginPath(); c.arc(0, 0, r * .9, 0, TAU); c.stroke();\n    c.fillStyle = \"#fff\"; c.font = \"900 \" + r * .95 + \"px Trebuchet MS, sans-serif\";\n    c.textAlign = \"center\"; c.textBaseline = \"middle\";\n    c.shadowColor = \"rgba(0,0,0,.45)\"; c.shadowBlur = r * .15;\n    c.fillText(label, 0, r * .07); c.shadowBlur = 0;\n    leaf(c, 0, -r * .95, r * .6, -.6, \"#46c65a\"); shine(c, r);\n  };\n}\nconst orbCut = (rim, flesh) => c => { baseCut(c, rim, \"#ffffff\", flesh, \"#ffffff\"); segments(c, 6, \"rgba(255,255,255,.85)\"); };\nconst BONUS = [\n  { name: \"gold\",   size: 1,  a: 1, b: 1, juice: \"#ffd700\", glow: \"#ffd700\", skin: orbSkin(\"#fffbd0\", \"#ffc400\", \"#b06a00\", \"\u2605\"), cut: orbCut(\"#c98a00\", \"#ffd21c\") },\n  { name: \"frost\",  size: 1,  a: 1, b: 1, juice: \"#8ae8ff\", glow: \"#57d9ff\", skin: orbSkin(\"#e8fdff\", \"#38bdf8\", \"#1746a2\", \"\u2744\"), cut: orbCut(\"#2563eb\", \"#7dd3fc\") },\n  { name: \"frenzy\", size: 1,  a: 1, b: 1, juice: \"#ff5a36\", glow: \"#ff5a36\", skin: orbSkin(\"#ffd9a0\", \"#ff4d2e\", \"#8f0f22\", \"F\"), cut: orbCut(\"#c81e1e\", \"#ff7a45\") },\n  { name: \"double\", size: 1,  a: 1, b: 1, juice: \"#d06bff\", glow: \"#c44dff\", skin: orbSkin(\"#f6d5ff\", \"#a93cf0\", \"#4a148c\", \"\u00d72\"), cut: orbCut(\"#7e22ce\", \"#d8a4ff\") }\n];\n\n/* ---------- Sprite cache ---------- */\nlet W = 0, H = 0, DPR = 1, unit = 50, gravity = 800, bg = null;\nlet bombSprite = null;\nconst glowCache = {};\nfunction makeSprite(half, draw) {\n  const cv = document.createElement(\"canvas\");\n  cv.width = cv.height = Math.ceil(half * 2 * DPR);\n  const c = cv.getContext(\"2d\");\n  c.setTransform(DPR, 0, 0, DPR, cv.width / 2, cv.height / 2);\n  draw(c);\n  return cv;\n}\nfunction glow(color) {\n  if (!glowCache[color]) {\n    const cv = document.createElement(\"canvas\"); cv.width = cv.height = 128;\n    const c = cv.getContext(\"2d\"), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);\n    g.addColorStop(0, color); g.addColorStop(1, \"rgba(0,0,0,0)\");\n    c.fillStyle = g; c.fillRect(0, 0, 128, 128);\n    glowCache[color] = cv;\n  }\n  return glowCache[color];\n}\nfunction buildSprites() {\n  for (const f of FRUITS.concat(BONUS)) {\n    f.r = unit * f.size;\n    f.half = f.r * 1.55;\n    f.sprite = makeSprite(f.half, c => f.skin(c, f.r));\n    f.face = makeSprite(f.r * 1.05, c => { c.scale(f.r / 100, f.r / 100); f.cut(c); });\n  }\n  const r = unit * .95;\n  bombSprite = makeSprite(r * 1.8, c => {\n    ellipse(c, 0, 0, r, r, shade(c, r, \"#8b8fa8\", \"#252638\", \"#05050a\"));\n    c.strokeStyle = \"#ff2d55\"; c.lineWidth = r * .13;\n    c.beginPath(); c.arc(0, 0, r * .93, 0, TAU); c.stroke();\n    c.lineCap = \"round\"; c.lineWidth = r * .2;\n    c.beginPath(); c.moveTo(-r * .36, -r * .2); c.lineTo(r * .36, r * .5);\n    c.moveTo(r * .36, -r * .2); c.lineTo(-r * .36, r * .5); c.stroke();\n    c.fillStyle = \"#4b4d66\"; c.fillRect(-r * .25, -r * 1.18, r * .5, r * .3);\n    c.beginPath(); c.moveTo(0, -r * 1.15); c.quadraticCurveTo(r * .1, -r * 1.55, r * .5, -r * 1.45);\n    c.strokeStyle = \"#d9b77a\"; c.lineWidth = r * .11; c.stroke();\n    shine(c, r);\n  });\n}\nfunction buildBackground() {\n  bg = document.createElement(\"canvas\");\n  bg.width = canvas.width; bg.height = canvas.height;\n  const c = bg.getContext(\"2d\");\n  c.setTransform(DPR, 0, 0, DPR, 0, 0);\n  const g = c.createLinearGradient(0, 0, 0, H);\n  g.addColorStop(0, \"#12042e\"); g.addColorStop(.5, \"#3b0d69\"); g.addColorStop(.82, \"#8a1c72\"); g.addColorStop(1, \"#e2574c\");\n  c.fillStyle = g; c.fillRect(0, 0, W, H);\n  c.save(); c.translate(W / 2, H * .62);\n  const far = Math.hypot(W, H);\n  c.fillStyle = \"rgba(255,255,255,.035)\";\n  for (let i = 0; i < 18; i++) {\n    const a = i / 18 * TAU;\n    c.beginPath(); c.moveTo(0, 0);\n    c.lineTo(Math.cos(a) * far, Math.sin(a) * far);\n    c.lineTo(Math.cos(a + .14) * far, Math.sin(a + .14) * far);\n    c.fill();\n  }\n  c.restore();\n  const big = Math.max(W, H);\n  c.globalAlpha = .4;\n  c.drawImage(glow(\"#00c8ff\"), -big * .35, -big * .25, big * .8, big * .8);\n  c.drawImage(glow(\"#ff2fa0\"), W - big * .4, H * .25, big * .8, big * .8);\n  c.globalAlpha = 1;\n  for (let i = 0; i < 70; i++) ellipse(c, Math.random() * W, Math.random() * H * .75, rand(.5, 1.6), rand(.5, 1.6), \"rgba(255,255,255,\" + rand(.2, .7) + \")\");\n}\nfunction resize() {\n  const oldW = W, oldH = H, oldUnit = unit, oldDPR = DPR;\n  W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);\n  DPR = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000 / (W * H)));\n  DPR = Math.max(1, DPR);\n  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);\n  unit = clamp(Math.min(W, H) * .09, 30, 68);\n  gravity = H * 1.1;\n  if (oldW) {\n    const sx = W / oldW, sy = H / oldH;\n    for (const o of objects.concat(halves)) { o.x *= sx; o.y *= sy; o.vx *= sx; o.vy *= sy; o.r *= unit / oldUnit; }\n  }\n  if (unit !== oldUnit || DPR !== oldDPR || !bombSprite) buildSprites();\n  buildBackground();\n}\n\n/* ---------- Game state ---------- */\nlet state = \"menu\";            // menu | playing | paused | ending | over\nlet mode = \"classic\";\nlet score = 0, lives = 3, timeLeft = 60, elapsed = 0, spawnIn = .5, sliced = 0, topCombo = 0;\nlet slowT = 0, frenzyT = 0, doubleT = 0, bonusIn = 8, endT = 0, shake = 0, flash = 0, clock = 0;\nlet objects = [], halves = [], particles = [], splats = [], texts = [], queue = [];\nconst strokes = new Map();     // pointerId -> stroke\nlet fading = [];               // released trails\n\nfunction clearWorld() {\n  objects = []; halves = []; particles = []; splats = []; texts = []; queue = []; fading = [];\n  strokes.clear();\n  slowT = frenzyT = doubleT = shake = flash = 0;\n}\nfunction show(id) {\n  [\"menu\", \"modes\", \"pause\", \"over\"].forEach(s => $(s).classList.toggle(\"show\", s === id));\n  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();\n}\nfunction keepBest() {\n  if (state === \"playing\" || state === \"paused\" || state === \"ending\") saveBest();\n}\nfunction startGame(m) {\n  keepBest();\n  mode = m; clearWorld();\n  score = 0; lives = 3; timeLeft = 60; elapsed = 0; sliced = 0; topCombo = 0;\n  spawnIn = .7; bonusIn = rand(7, 11);\n  state = \"playing\"; show(null); $(\"hud\").classList.add(\"show\");\n  $(\"timer\").classList.remove(\"low\");\n  updateHUD();\n  popText(W / 2, H * .42, mode === \"zen\" ? \"RELAX & SLICE\" : \"GET SLICING!\", \"#fff\", 1.25);\n}\nfunction toMenu(screen) {\n  keepBest();\n  if (state !== \"menu\") { clearWorld(); state = \"menu\"; spawnIn = .3; }\n  $(\"hud\").classList.remove(\"show\");\n  $(\"bClassic\").textContent = \"Best \" + bestOf(\"classic\");\n  $(\"bTime\").textContent = \"Best \" + bestOf(\"time\");\n  $(\"bZen\").textContent = \"Best \" + bestOf(\"zen\");\n  show(screen);\n}\nfunction pauseGame() {\n  if (state !== \"playing\") return;\n  state = \"paused\"; strokes.clear(); fading = []; show(\"pause\");\n}\nfunction resumeGame() {\n  if (state !== \"paused\") return;\n  state = \"playing\"; show(null); last = performance.now();\n}\nfunction saveBest() {\n  if (score > bestOf(mode)) { store.set(\"best_\" + mode, score); return true; }\n  return false;\n}\nfunction endGame(title) {\n  if (state !== \"playing\") return;\n  for (const s of strokes.values()) finishCombo(s);\n  strokes.clear();\n  state = \"ending\"; endT = 1.1;\n  $(\"overTitle\").textContent = title;\n}\nfunction showGameOver() {\n  state = \"over\";\n  const isNew = score > 0 && saveBest();\n  $(\"final\").textContent = score;\n  $(\"overBest\").textContent = bestOf(mode) || score;\n  $(\"overFruit\").textContent = sliced;\n  $(\"overCombo\").textContent = topCombo;\n  $(\"newbest\").textContent = isNew ? \"\ud83c\udfc6 NEW BEST SCORE!\" : \"\";\n  $(\"hud\").classList.remove(\"show\");\n  show(\"over\"); sfx.over();\n}\nfunction updateHUD() {\n  $(\"score\").textContent = score;\n  $(\"best\").textContent = \"BEST \" + Math.max(score, bestOf(mode));\n  $(\"timer\").textContent = mode === \"time\" ? \"\u23f1 \" + Math.ceil(Math.max(0, timeLeft)) : \"\";\n  $(\"zen\").textContent = mode === \"zen\" ? \"\ud83c\udf3f ZEN\" : \"\";\n  const el = $(\"lives\");\n  if (mode !== \"classic\") el.textContent = \"\";\n  else {\n    if (el.children.length !== 3) el.innerHTML = \"<span>\u2716</span><span>\u2716</span><span>\u2716</span>\";\n    [...el.children].forEach((s, i) => s.classList.toggle(\"lost\", i < 3 - lives));\n  }\n}\nfunction addScore(n) {\n  score = Math.max(0, score + n);\n  if (mode === \"zen\") saveBest();       // zen has no game over, so save as you go\n  updateHUD();\n  const el = $(\"score\");\n  el.classList.remove(\"bump\"); void el.offsetWidth; el.classList.add(\"bump\");\n}\nfunction popText(x, y, text, color, scale = 1) {\n  texts.push({ x: clamp(x, W * .2, W * .8), y: Math.max(y, 110), text, color, scale, t: 0 });\n}\n\n/* ---------- Spawning ---------- */\nfunction launch(kind, type, xFrac) {\n  const r = kind === \"bomb\" ? unit * .95 : type.r;\n  const x = xFrac === undefined ? rand(W * .12, W * .88) : W * xFrac;\n  const y = H + r;\n  const apexY = rand(H * .16, H * .46);\n  const vy = -Math.sqrt(2 * gravity * (y - apexY));\n  const apexX = clamp(x + rand(-W * .22, W * .22) + (W / 2 - x) * .35, r, W - r);\n  const vx = (apexX - x) / (-vy / gravity);\n  objects.push({ kind, type, x, y, vx, vy, r, angle: rand(0, TAU), spin: rand(-2.4, 2.4), dead: false });\n  if (state === \"playing\") sfx.launch();\n}\nfunction spawnWave() {\n  const inMenu = state === \"menu\";\n  const level = inMenu ? 0 : Math.min(1, elapsed / 75);\n  let count;\n  if (inMenu) count = 1;\n  else if (mode === \"zen\") count = Math.floor(rand(1, 4.6));\n  else count = 1 + Math.floor(Math.random() * (1.6 + level * 3));\n  if (W < 500) count = Math.min(count, 4);\n\n  const slots = [];\n  for (let i = 0; i < count; i++) slots.push({ kind: \"fruit\", type: pick(FRUITS) });\n  const bombs = !inMenu && mode !== \"zen\" && elapsed > 6 && Math.random() < .22 + level * .25;\n  if (bombs) {\n    slots.splice(Math.floor(rand(0, slots.length + 1)), 0, { kind: \"bomb\" });\n    if (level > .7 && Math.random() < .2) slots.push({ kind: \"bomb\" });\n  }\n  // spread across the screen so bombs do not hide behind fruit\n  const n = slots.length, together = Math.random() < .55;\n  slots.forEach((s, i) => {\n    const xFrac = n === 1 ? undefined : .12 + .76 * (i + rand(.25, .75)) / n;\n    queue.push({ t: together ? 0 : i * .16, kind: s.kind, type: s.type, xFrac });\n  });\n  spawnIn = inMenu ? 1.3 : mode === \"zen\" ? rand(1.3, 2) : rand(1.5, 2.1) - level * .55;\n}\n\n/* ---------- Effects ---------- */\nfunction addParticle(p) { if (particles.length < 320) particles.push(p); }\nfunction burst(x, y, color, count, angle) {\n  for (let i = 0; i < count; i++) {\n    const along = angle !== undefined && i % 2;\n    const a = along ? angle + (Math.random() < .5 ? 0 : Math.PI) + rand(-.35, .35) : rand(0, TAU);\n    const sp = rand(.6, along ? 11 : 7) * unit;\n    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - unit, r: rand(.04, .13) * unit, color, life: rand(.45, .9), max: .9, g: 1 });\n  }\n}\nfunction addSplat(x, y, color) {\n  const blobs = [];\n  for (let i = 0; i < 11; i++) {\n    const a = rand(0, TAU), d = i < 3 ? rand(0, .4) : rand(.7, 2);\n    blobs.push([Math.cos(a) * d * unit, Math.sin(a) * d * unit, (i < 3 ? rand(.45, .75) : rand(.07, .24)) * unit]);\n  }\n  splats.push({ x, y, color, blobs, t: 0 });\n  if (splats.length > 14) splats.shift();\n}\n\n/* ---------- Slicing ---------- */\nfunction segDist(px, py, x1, y1, x2, y2) {\n  const dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy;\n  const t = len ? clamp(((px - x1) * dx + (py - y1) * dy) / len, 0, 1) : 0;\n  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);\n}\nfunction sliceSegment(x1, y1, x2, y2, stroke) {\n  const angle = Math.atan2(y2 - y1, x2 - x1);\n  for (const o of objects) {\n    if (o.dead || o.y - o.r > H) continue;\n    // bombs have a smaller hit area (forgiving), fruit a slightly larger one\n    let hit;\n    if (o.kind === \"bomb\") hit = segDist(o.x, o.y, x1, y1, x2, y2) < o.r * .82;\n    else {\n      // test in the fruit's own frame so long fruit like bananas are accurate\n      const c = Math.cos(-o.angle), s = Math.sin(-o.angle);\n      const ax = o.type.a * o.r * 1.1 + 4, by = o.type.b * o.r * 1.1 + 4;\n      const lx1 = ((x1 - o.x) * c - (y1 - o.y) * s) / ax, ly1 = ((x1 - o.x) * s + (y1 - o.y) * c) / by;\n      const lx2 = ((x2 - o.x) * c - (y2 - o.y) * s) / ax, ly2 = ((x2 - o.x) * s + (y2 - o.y) * c) / by;\n      hit = segDist(0, 0, lx1, ly1, lx2, ly2) < 1;\n    }\n    if (!hit) continue;\n    o.dead = true;\n    if (o.kind === \"bomb\") { hitBomb(o, stroke); if (state === \"ending\") break; }\n    else cutFruit(o, angle, stroke);\n  }\n}\nfunction cutFruit(o, angle, stroke) {\n  const f = o.type;\n  const local = angle - o.angle;\n  const chord = 1 / Math.hypot(Math.cos(local) / f.a, Math.sin(local) / f.b);   // cut face half-length\n  const nx = -Math.sin(angle), ny = Math.cos(angle);\n  for (const side of [-1, 1]) {\n    halves.push({ type: f, x: o.x + nx * side * 3, y: o.y + ny * side * 3,\n      vx: o.vx * .6 + nx * side * unit * 3.2, vy: o.vy * .4 + ny * side * unit * 3.2 - unit,\n      r: o.r, angle, rot: o.angle, spin: side * rand(1.2, 3.2), turn: 0, side, chord });\n  }\n  if (halves.length > 40) halves.splice(0, halves.length - 40);\n  burst(o.x, o.y, f.juice, 22, angle);\n  addSplat(o.x, o.y, f.juice);\n  addParticle({ flashLine: true, x: o.x, y: o.y, angle, life: .16, max: .16, r: o.r, vx: 0, vy: 0, g: 0 });\n  sfx.slice();\n  if (state !== \"playing\") return;    // menu practice: no scoring\n\n  sliced++;\n  const mult = doubleT > 0 ? 2 : 1;\n  let pts = 10;\n  if (f.name === \"gold\") { pts = 50; popText(o.x, o.y - o.r, \"GOLDEN!\", \"#ffe14d\"); }\n  else if (f.name === \"frost\") { slowT = 5; popText(o.x, o.y - o.r, \"SLOW MOTION\", \"#9ff0ff\"); }\n  else if (f.name === \"frenzy\") { frenzyT = 4.5; popText(o.x, o.y - o.r, \"FRUIT FRENZY!\", \"#ff9a5c\"); }\n  else if (f.name === \"double\") { doubleT = 8; popText(o.x, o.y - o.r, \"DOUBLE POINTS\", \"#e3a6ff\"); }\n  if (f.glow) { sfx.bonus(); burst(o.x, o.y, \"#ffffff\", 18); }\n  else popText(o.x, o.y, \"+\" + pts * mult, \"#fff\", .65);\n  addScore(pts * mult);\n  if (stroke) {\n    if (!stroke.combo) stroke.combo = { n: 0, x: 0, y: 0, t: 0 };\n    const k = stroke.combo;\n    k.n++; k.x = o.x; k.y = o.y; k.t = .22;\n  }\n}\nfunction finishCombo(stroke) {\n  const k = stroke.combo;\n  if (!k) return;\n  stroke.combo = null;\n  if (k.n < 2 || state !== \"playing\") return;\n  const bonus = (k.n - 1) * 10 * (doubleT > 0 ? 2 : 1);\n  topCombo = Math.max(topCombo, k.n);\n  addScore(bonus);\n  popText(k.x, k.y - unit, k.n + \" FRUIT COMBO +\" + bonus, \"#ffe14d\", 1.15);\n  sfx.combo(k.n);\n}\nfunction hitBomb(o, stroke) {\n  burst(o.x, o.y, \"#ffb020\", 40);\n  burst(o.x, o.y, \"#ff2d55\", 30);\n  shake = .5; flash = .8; sfx.bomb();\n  if (navigator.vibrate) { try { navigator.vibrate(180); } catch (e) {} }\n  if (stroke) stroke.combo = null;\n  if (state !== \"playing\") return;\n  if (mode === \"time\") {\n    timeLeft = Math.max(0, timeLeft - 5); addScore(-20);\n    popText(o.x, o.y, \"BOMB! \u22125s\", \"#ff6b81\", 1.2);\n  } else {\n    lives--; updateHUD();\n    popText(o.x, o.y, \"BOMB! \u22121 LIFE\", \"#ff6b81\", 1.2);\n    if (lives <= 0) endGame(\"GAME OVER\");\n  }\n}\n\n/* ---------- Input (mouse, touch, pen) ---------- */\nfunction pos(e) {\n  const b = canvas.getBoundingClientRect();\n  return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height, t: performance.now() };\n}\ncanvas.addEventListener(\"pointerdown\", e => {\n  e.preventDefault(); unlockAudio();\n  if (e.pointerType === \"mouse\" && e.button !== 0) return;\n  if (state !== \"playing\" && state !== \"menu\") return;\n  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}\n  const p = pos(e);\n  strokes.set(e.pointerId, { pts: [p], last: p, combo: null, swished: 0 });\n});\ncanvas.addEventListener(\"pointermove\", e => {\n  const s = strokes.get(e.pointerId);\n  if (!s) return;\n  e.preventDefault();\n  if (e.pointerType === \"mouse\" && !(e.buttons & 1)) { endStroke(e); return; }\n  if (state !== \"playing\" && state !== \"menu\") return;\n  let list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];\n  if (!list.length) list = [e];\n  for (const ev of list) {\n    const p = pos(ev), q = s.last;\n    const d = Math.hypot(p.x - q.x, p.y - q.y);\n    if (d < 2) continue;\n    s.last = p;\n    s.pts.push(p);\n    if (s.pts.length > 40) s.pts.shift();\n    if (d > unit * .35 && p.t - s.swished > 220) { s.swished = p.t; sfx.swipe(); }\n    sliceSegment(q.x, q.y, p.x, p.y, s);\n  }\n});\nfunction endStroke(e) {\n  const s = strokes.get(e.pointerId);\n  if (!s) return;\n  finishCombo(s);\n  fading.push(s);\n  strokes.delete(e.pointerId);\n}\n[\"pointerup\", \"pointercancel\", \"lostpointercapture\"].forEach(n => canvas.addEventListener(n, endStroke));\n[\"touchstart\", \"touchmove\"].forEach(n => canvas.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }));\ndocument.addEventListener(\"contextmenu\", e => e.preventDefault());\ndocument.addEventListener(\"gesturestart\", e => e.preventDefault());\nwindow.addEventListener(\"wheel\", e => { if (e.target === canvas) e.preventDefault(); }, { passive: false });\n\n/* ---------- Buttons ---------- */\ndocument.addEventListener(\"click\", e => {\n  const b = e.target.closest(\"button\");\n  if (!b) return;\n  unlockAudio();\n  const act = b.dataset.act;\n  if (act === \"sound\") {\n    soundOn = !soundOn; store.set(\"sound\", soundOn ? \"1\" : \"0\");\n    updateSoundUI(); unlockAudio(); b.blur();\n  }\n  sfx.click();\n  if (b.dataset.mode) startGame(b.dataset.mode);\n  else if (act === \"modes\") toMenu(\"modes\");\n  else if (act === \"menu\") toMenu(\"menu\");\n  else if (act === \"pause\") pauseGame();\n  else if (act === \"resume\") resumeGame();\n  else if (act === \"restart\") startGame(mode);\n});\nwindow.addEventListener(\"keydown\", e => {\n  if (e.code === \"Escape\" || e.code === \"KeyP\") state === \"paused\" ? resumeGame() : pauseGame();\n  if (e.code === \"Space\" && e.target === document.body) e.preventDefault();\n});\ndocument.addEventListener(\"visibilitychange\", () => { if (document.hidden) pauseGame(); });\nwindow.addEventListener(\"blur\", () => { pauseGame(); strokes.clear(); });\nwindow.addEventListener(\"resize\", resize);\nwindow.addEventListener(\"pagehide\", keepBest);\nwindow.addEventListener(\"orientationchange\", () => setTimeout(resize, 250));\n\n/* ---------- Update ---------- */\nfunction update(dt, real) {\n  clock += dt;\n  if (state === \"playing\") {\n    elapsed += real;\n    if (mode === \"time\") {\n      const before = Math.ceil(timeLeft);\n      timeLeft -= real;\n      const now = Math.ceil(timeLeft);\n      if (now !== before) {\n        updateHUD();\n        if (now <= 10 && now > 0) tone(900, .08, \"square\", .08);\n      }\n      $(\"timer\").classList.toggle(\"low\", timeLeft <= 10);\n      if (timeLeft <= 0) { timeLeft = 0; updateHUD(); endGame(\"TIME'S UP!\"); }\n    }\n    for (const s of strokes.values()) if (s.combo && (s.combo.t -= real) <= 0) finishCombo(s);\n    slowT = Math.max(0, slowT - real);\n    frenzyT = Math.max(0, frenzyT - real);\n    doubleT = Math.max(0, doubleT - real);\n    const buffs = [];\n    if (slowT > 0) buffs.push(\"\u2744 SLOW \" + Math.ceil(slowT));\n    if (frenzyT > 0) buffs.push(\"\ud83d\udd25 FRENZY \" + Math.ceil(frenzyT));\n    if (doubleT > 0) buffs.push(\"\u00d72 \" + Math.ceil(doubleT));\n    const text = buffs.join(\"  \");\n    if ($(\"buffs\").textContent !== text) $(\"buffs\").textContent = text;\n  }\n\n  const wdt = dt * (slowT > 0 ? .45 : 1);    // world time\n  if (state === \"playing\" || state === \"menu\") {\n    if ((spawnIn -= wdt) <= 0) spawnWave();\n    if (state === \"playing\") {\n      if ((bonusIn -= real) <= 0) {\n        launch(\"fruit\", pick(BONUS)); bonusIn = rand(10, 16);\n      }\n      if (frenzyT > 0 && Math.random() < dt * 6) launch(\"fruit\", pick(FRUITS));\n    }\n    for (let i = queue.length - 1; i >= 0; i--) {\n      const q = queue[i];\n      if ((q.t -= wdt) <= 0) { queue.splice(i, 1); launch(q.kind, q.type, q.xFrac); }\n    }\n  }\n\n  for (const o of objects) {\n    if (o.dead) continue;\n    o.vy += gravity * wdt;\n    o.x += o.vx * wdt; o.y += o.vy * wdt; o.angle += o.spin * wdt;\n    if ((o.x < o.r && o.vx < 0) || (o.x > W - o.r && o.vx > 0)) o.vx *= -.8;\n    if (o.kind === \"bomb\" && Math.random() < dt * 30) {\n      const a = o.angle - Math.PI / 2 + .32;\n      addParticle({ x: o.x + Math.cos(a) * o.r * 1.5, y: o.y + Math.sin(a) * o.r * 1.5, vx: rand(-2, 2) * unit, vy: rand(-2.5, .5) * unit, r: unit * .05, color: pick([\"#fff3a0\", \"#ff9f1c\", \"#ff4d2e\"]), life: .35, max: .35, g: .4 });\n    }\n    if (o.vy > 0 && o.y - o.r > H) {\n      o.dead = true;\n      if (state === \"playing\" && mode === \"classic\" && o.kind === \"fruit\" && !o.type.glow) {\n        lives--; updateHUD(); sfx.miss();\n        popText(o.x, H - 60, \"MISS!\", \"#ff6b81\");\n        if (lives <= 0) endGame(\"GAME OVER\");\n      }\n    }\n  }\n  objects = objects.filter(o => !o.dead);\n\n  for (const h of halves) {\n    h.vy += gravity * wdt; h.x += h.vx * wdt; h.y += h.vy * wdt; h.turn += h.spin * wdt;\n  }\n  halves = halves.filter(h => h.y < H + h.r * 3);\n  for (const p of particles) {\n    p.vy += gravity * p.g * wdt; p.x += p.vx * wdt; p.y += p.vy * wdt; p.life -= dt;\n  }\n  particles = particles.filter(p => p.life > 0);\n  splats.forEach(s => s.t += dt);\n  splats = splats.filter(s => s.t < 2.8);\n  texts.forEach(t => t.t += dt);\n  texts = texts.filter(t => t.t < 1.1);\n  shake = Math.max(0, shake - real);\n  flash = Math.max(0, flash - real * 1.6);\n  if (state === \"ending\" && (endT -= real) <= 0) showGameOver();\n}\n\n/* ---------- Render ---------- */\nfunction stamp(sprite, half) { ctx.drawImage(sprite, -half, -half, half * 2, half * 2); }\nfunction glowAt(color, x, y, r, alpha) {\n  ctx.globalAlpha = alpha; ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;\n}\nfunction render() {\n  ctx.setTransform(1, 0, 0, 1, 0, 0);\n  ctx.drawImage(bg, 0, 0);\n  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);\n\n  ctx.globalCompositeOperation = \"lighter\";\n  const orbs = [\"#3a1a8c\", \"#8c1a66\", \"#10608c\", \"#8c4a10\"];\n  for (let i = 0; i < 8; i++) {\n    const x = (i * .137 + .05 + Math.sin(clock * .2 + i) * .04) % 1 * W;\n    const y = H - ((clock * (10 + i * 3) + i * H * .19) % (H + 200)) + 100;\n    glowAt(orbs[i % 4], x, y, 30 + (i % 3) * 22, .5);\n  }\n  ctx.globalCompositeOperation = \"source-over\";\n\n  if (shake > 0) ctx.translate(rand(-1, 1) * shake * 24, rand(-1, 1) * shake * 24);\n\n  for (const s of splats) {\n    ctx.globalAlpha = .34 * Math.min(1, (2.8 - s.t) / 1.5);\n    ctx.fillStyle = s.color;\n    ctx.beginPath();\n    for (const [dx, dy, r] of s.blobs) { ctx.moveTo(s.x + dx + r, s.y + dy); ctx.arc(s.x + dx, s.y + dy, r, 0, TAU); }\n    ctx.fill();\n  }\n  ctx.globalAlpha = 1;\n\n  for (const h of halves) {\n    const f = h.type, scale = h.r / f.r, half = f.half * scale;\n    ctx.save();\n    ctx.translate(h.x, h.y);\n    ctx.rotate(h.angle + h.turn);          // x axis now runs along the cut\n    ctx.save();\n    ctx.beginPath();\n    ctx.rect(-half * 1.5, h.side < 0 ? -half * 1.5 : 0, half * 3, half * 1.5);\n    ctx.clip();\n    ctx.rotate(h.rot - h.angle);\n    stamp(f.sprite, half);\n    ctx.restore();\n    const L = h.chord * h.r * .96;         // juicy inner face\n    ctx.drawImage(f.face, -L * 1.05, -L * .42, L * 2.1, L * .84);\n    ctx.restore();\n  }\n\n  // bombs are drawn last so fruit can never hide them\n  for (const o of [...objects].sort((a, b) => (a.kind === \"bomb\") - (b.kind === \"bomb\"))) {\n    if (o.kind === \"bomb\") glowAt(\"#ff1744\", o.x, o.y, o.r * 2.1, .55 + Math.sin(clock * 10) * .25);\n    else if (o.type.glow) glowAt(o.type.glow, o.x, o.y, o.r * 2.3, .75 + Math.sin(clock * 8) * .2);\n    else glowAt(o.type.juice, o.x, o.y, o.r * 1.7, .22);\n    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.angle);\n    if (o.kind === \"bomb\") stamp(bombSprite, unit * .95 * 1.8 * (o.r / (unit * .95)));\n    else stamp(o.type.sprite, o.type.half * (o.r / o.type.r));\n    ctx.restore();\n  }\n\n  for (const p of particles) {\n    if (p.flashLine) {\n      const k = p.life / p.max, L = p.r * 2.6;\n      ctx.strokeStyle = \"rgba(255,255,255,\" + k + \")\"; ctx.lineWidth = 7 * k; ctx.lineCap = \"round\";\n      ctx.beginPath();\n      ctx.moveTo(p.x - Math.cos(p.angle) * L, p.y - Math.sin(p.angle) * L);\n      ctx.lineTo(p.x + Math.cos(p.angle) * L, p.y + Math.sin(p.angle) * L);\n      ctx.stroke();\n      continue;\n    }\n    ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1);\n    ctx.fillStyle = p.color;\n    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();\n  }\n  ctx.globalAlpha = 1;\n\n  drawTrails();\n\n  ctx.textAlign = \"center\"; ctx.textBaseline = \"middle\"; ctx.lineJoin = \"round\";\n  for (const t of texts) {\n    let size = unit * .62 * t.scale * Math.min(1, .5 + t.t * 5);\n    ctx.font = \"italic 900 \" + size + \"px Trebuchet MS, sans-serif\";\n    const wide = ctx.measureText(t.text).width;\n    if (wide > W * .9) ctx.font = \"italic 900 \" + size * W * .9 / wide + \"px Trebuchet MS, sans-serif\";\n    const x = wide > W * .5 ? W / 2 : t.x, y = t.y - t.t * unit;\n    ctx.globalAlpha = Math.min(1, (1.1 - t.t) * 3);\n    ctx.lineWidth = size * .18; ctx.strokeStyle = \"rgba(35,0,55,.85)\";\n    ctx.strokeText(t.text, x, y);\n    ctx.fillStyle = t.color; ctx.fillText(t.text, x, y);\n  }\n  ctx.globalAlpha = 1;\n\n  if (slowT > 0) { ctx.fillStyle = \"rgba(90,200,255,.12)\"; ctx.fillRect(-30, -30, W + 60, H + 60); }\n  if (flash > 0) { ctx.fillStyle = \"rgba(255,235,220,\" + flash * .7 + \")\"; ctx.fillRect(-30, -30, W + 60, H + 60); }\n}\nfunction drawTrails() {\n  const now = performance.now(), LIFE = 170;\n  const all = [...strokes.values(), ...fading];\n  ctx.globalCompositeOperation = \"lighter\";\n  ctx.lineCap = \"round\";\n  for (const s of all) {\n    while (s.pts.length && now - s.pts[0].t > LIFE) s.pts.shift();\n    const p = s.pts;\n    for (const [width, color] of [[24, \"rgba(0,190,255,.18)\"], [12, \"rgba(190,90,255,.55)\"], [5, \"rgba(255,255,255,.95)\"]]) {\n      ctx.strokeStyle = color;\n      for (let i = 1; i < p.length; i++) {\n        const k = i / p.length * (1 - (now - p[i].t) / LIFE);\n        ctx.lineWidth = Math.max(.5, width * (.25 + k));\n        ctx.beginPath(); ctx.moveTo(p[i - 1].x, p[i - 1].y); ctx.lineTo(p[i].x, p[i].y); ctx.stroke();\n      }\n    }\n  }\n  ctx.globalCompositeOperation = \"source-over\";\n  fading = fading.filter(s => s.pts.length > 1);\n}\n\n/* ---------- Main loop ---------- */\nlet last = performance.now();\nfunction frame(now) {\n  const real = clamp((now - last) / 1000, 0, .1);\n  last = now;\n  if (state !== \"paused\") update(Math.min(real, .034), real);\n  render();\n  requestAnimationFrame(frame);\n}\nresize();\nupdateSoundUI();\ntoMenu(\"menu\");\nrequestAnimationFrame(frame);\n\n// Read-only snapshot, handy for testing\nwindow.sliceMaster = {\n  snapshot: () => ({ state, mode, score, lives, timeLeft, sliced, topCombo,\n    objects: objects.map(o => ({ kind: o.kind, x: o.x, y: o.y, r: o.r, vy: o.vy })) })\n};\n})();\n<\/script>\n</body>\n</html>\n",
  "towerStackFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<title>TOWER STACK | SHIVAGAME</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}\nhtml,body{position:fixed;inset:0;overflow:hidden;overscroll-behavior:none;touch-action:none;background:#140b38;color:#fff;font-family:\"Trebuchet MS\",system-ui,sans-serif;user-select:none;-webkit-user-select:none}\ncanvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}\n#hud{position:fixed;left:0;right:0;top:0;display:none;justify-content:space-between;align-items:flex-start;padding:max(10px,env(safe-area-inset-top)) 12px 0;pointer-events:none}\n#hud.show{display:flex}\n#hud button{pointer-events:auto}\n#mid{text-align:center;text-shadow:0 3px 10px #000a}\n#score{font-size:56px;font-weight:900;line-height:1}\n#score.bump{animation:bump .3s ease}\n@keyframes bump{40%{transform:scale(1.35);color:#ffe45c}}\n#sub{font-size:13px;opacity:.85}\nbutton{font:inherit;font-weight:800;color:#fff;border:0;border-radius:16px;padding:13px 22px;cursor:pointer;background:linear-gradient(180deg,#55d8ff,#2868e8);box-shadow:0 5px 0 #153b8e,0 9px 20px #0007}\nbutton:active{transform:translateY(3px);box-shadow:0 2px 0 #153b8e}\n.ico{width:48px;height:46px;padding:0;font-size:19px}\n.green{background:linear-gradient(180deg,#72ff9d,#10a654);box-shadow:0 5px 0 #086231,0 9px 20px #0007;font-size:22px}\n.pink{background:linear-gradient(180deg,#ff7ac4,#da1f87);box-shadow:0 5px 0 #870f52,0 9px 20px #0007}\n.modal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#0b052499;padding:12px}\n.modal.show{display:flex}\n.card{width:min(350px,100%);max-height:100%;overflow:auto;text-align:center;background:linear-gradient(170deg,#3a2285ee,#170b44f5);border:2px solid #ffffff3d;border-radius:26px;padding:22px 20px;box-shadow:0 0 55px #b45cff88;animation:pop .35s ease}\n@keyframes pop{from{transform:scale(.75);opacity:0}}\nh1{font-size:clamp(38px,13vw,54px);line-height:1;font-style:italic;text-shadow:0 4px 0 #8a1f9e,0 0 26px #ff66d9;animation:float 2.6s ease-in-out infinite}\n@keyframes float{50%{transform:translateY(-8px)}}\nh2{font-size:32px;margin-bottom:10px}\n.col{display:flex;flex-direction:column;gap:13px;margin-top:16px}\n.big{font-size:52px;font-weight:900;color:#ffe45c;text-shadow:0 0 18px #ffaa00}\np{line-height:1.6}\n@media(max-height:480px){h1{font-size:32px}.card{padding:12px 18px}.col{gap:8px;margin-top:8px}button{padding:8px 18px}.big{font-size:34px}#score{font-size:38px}}\n</style>\n</head>\n<body>\n<canvas id=\"c\" aria-label=\"Tower Stack game\"></canvas>\n\n<div id=\"hud\">\n <button class=\"ico pink snd\" data-a=\"sound\" aria-label=\"Sound\"></button>\n <div id=\"mid\"><div id=\"score\">0</div><div id=\"sub\"></div></div>\n <button class=\"ico\" data-a=\"pause\" aria-label=\"Pause\">\u275a\u275a</button>\n</div>\n\n<div class=\"modal show\" id=\"start\"><div class=\"card\">\n <h1>TOWER<br>STACK</h1><div style=\"letter-spacing:5px;font-size:12px;margin-top:6px\">SHIVAGAME</div>\n <p style=\"margin-top:12px\">Best Score<br><span class=\"big\" id=\"startBest\">0</span></p>\n <div class=\"col\">\n <button class=\"green\" data-a=\"play\">\u25b6 Start Game</button>\n <button class=\"pink sndText\" data-a=\"sound\"></button>\n </div>\n <p style=\"font-size:13px;margin-top:14px\">Tap, click or press Space to drop the block.</p>\n</div></div>\n<div class=\"modal\" id=\"paused\"><div class=\"card\">\n <h2>Paused</h2>\n <div class=\"col\">\n <button class=\"green\" data-a=\"resume\">\u25b6 Resume</button>\n <button data-a=\"play\">\u27f3 Restart</button>\n <button class=\"pink sndText\" data-a=\"sound\"></button>\n <button data-a=\"menu\">\u2302 Main menu</button>\n </div>\n</div></div>\n<div class=\"modal\" id=\"over\"><div class=\"card\">\n <h2>Game Over</h2>\n <div class=\"big\" id=\"final\">0</div>\n <p id=\"details\"></p>\n <div class=\"col\">\n <button class=\"green\" data-a=\"play\">\u27f3 Play Again</button>\n <button data-a=\"menu\">\u2302 Main menu</button>\n </div>\n</div></div>\n\n<script>\n'use strict';\nconst $=id=>document.getElementById(id);\nconst BH=34,BASE=220,PERFECT=5,HOVER=30;   /* game units; the view is scaled to each screen */\nconst store={get(k,d){try{const v=localStorage.getItem('shiva_tower_'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('shiva_tower_'+k,JSON.stringify(v))}catch(e){}}};\nlet best=store.get('best',0),soundOn=store.get('sound',true);\n\nlet state='start',blocks=[],mover=null,drop=null,debris=[],sparks=[],rings=[],texts=[];\nlet score=0,combo=0,bestCombo=0,perfects=0,cam=0,shake=0,flash=0,overTimer=0,hue=230;\n\n/* ---------- sound ---------- */\nlet ac=null;\nfunction initAudio(){const A=window.AudioContext||window.webkitAudioContext;if(!ac&&A)ac=new A();if(ac&&ac.state==='suspended')ac.resume()}\nfunction tone(f,end,d,type,vol,delay){\n  if(!soundOn||!ac)return;\n  const t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();\n  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);\n  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);\n  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d);\n}\nconst sfx={\n  place(){tone(200,110,.14,'triangle',.2)},\n  cut(){tone(420,130,.22,'sawtooth',.07)},\n  perfect(n){const f=440*Math.pow(2,Math.min(n,14)/12);tone(f,f,.22,'sine',.18);tone(f*1.5,f*1.5,.3,'sine',.12,.07)},\n  over(){[380,290,190].forEach((f,i)=>tone(f,f*.7,.4,'square',.08,i*.18))},\n  click(){tone(600,850,.07,'triangle',.08)}\n};\n\n/* ---------- game ---------- */\nconst colourOf=i=>(200+i*11)%360;\nconst levelOf=()=>1+Math.floor((blocks.length-1)/10);\nconst speed=()=>Math.min(430,150+(blocks.length-1)*6);\nconst top1=()=>blocks[blocks.length-1];\nfunction reset(){\n  blocks=[{x:0,w:BASE,h:colourOf(0),squash:0}];\n  debris=[];sparks=[];rings=[];texts=[];drop=null;\n  score=0;combo=0;bestCombo=0;perfects=0;cam=0;shake=0;flash=0;overTimer=0;\n  spawn();hud();\n}\n/* how far to each side the moving block travels */\nconst range=w=>Math.max(60,200-w/2+40);\nfunction spawn(){\n  const i=blocks.length,w=top1().w,dir=i%2?1:-1;\n  mover={x:-dir*range(w),w,dir,h:colourOf(i)};\n}\nfunction tap(){\n  if(state!=='playing'||!mover||drop)return;\n  /* the position is fixed at the moment of the tap, then the block falls */\n  drop={x:mover.x,w:mover.w,h:mover.h,y:HOVER,v:0};\n  mover=null;\n}\nfunction land(){\n  const b=drop,t=top1(),level=blocks.length,diff=b.x-t.x,y=level*BH;\n  drop=null;\n  const overlap=Math.min(b.w,t.w)-Math.abs(diff);\n  if(overlap<=0){\n    debris.push({x:b.x,y,w:b.w,h:b.h,vx:Math.sign(diff)*80,vy:40,a:0,va:Math.sign(diff)*2.5});\n    return gameOver();\n  }\n  let gain=10;\n  if(Math.abs(diff)<=PERFECT){\n    combo++;perfects++;bestCombo=Math.max(bestCombo,combo);\n    let w=b.w;\n    if(combo%5===0){w=Math.min(BASE,w+18);texts.push({x:0,y:y+75,s:'BLOCK GROWS!',c:'#7dffb0',t:1.2})}\n    gain+=10+Math.min(combo,10)*5;\n    blocks.push({x:t.x,w,h:b.h,squash:1});\n    rings.push({x:t.x,y,w,t:0});\n    if(combo>2)rings.push({x:t.x,y,w,t:-.12});\n    burst(t.x,y,w,Math.min(60,14+combo*5),50);\n    texts.push({x:0,y:y+48,s:combo>1?'PERFECT x'+combo:'PERFECT!',c:'#ffe45c',t:1});\n    flash=Math.min(.45,.15+combo*.04);sfx.perfect(combo);\n  }else{\n    combo=0;\n    const nx=t.x+diff/2;\n    /* keep the shared part and drop the overhang */\n    const cutW=b.w-overlap,side=Math.sign(diff),cx=nx+side*(overlap/2+cutW/2);\n    debris.push({x:cx,y,w:cutW,h:b.h,vx:side*70,vy:30,a:0,va:side*3});\n    blocks.push({x:nx,w:overlap,h:b.h,squash:1});\n    burst(nx+side*overlap/2,y,0,10,b.h);\n    shake=6;sfx.place();sfx.cut();\n  }\n  score+=gain;\n  texts.push({x:Math.max(-150,Math.min(150,t.x+t.w/2+25)),y:y+18,s:'+'+gain,c:'#fff',t:.8});\n  if((blocks.length-1)%10===0){texts.push({x:0,y:y+105,s:'LEVEL '+levelOf(),c:'#8fe9ff',t:1.4});flash=.4}\n  if(score>best){best=score;store.set('best',best)}\n  spawn();hud(true);\n}\nfunction burst(x,y,w,n,h){\n  for(let i=0;i<n;i++){\n    const a=Math.random()*Math.PI*2,s=60+Math.random()*220;\n    sparks.push({x:x+(Math.random()-.5)*w,y:y+BH/2,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:.5+Math.random()*.5,h:h===50?50:h,r:1.5+Math.random()*3});\n  }\n  if(sparks.length>250)sparks.splice(0,sparks.length-250);\n}\nfunction gameOver(){\n  state='ending';overTimer=1.1;shake=10;sfx.over();\n  if(score>best){best=score;store.set('best',best)}\n}\n\n/* ---------- screens ---------- */\nfunction show(id){document.querySelectorAll('.modal').forEach(m=>m.classList.toggle('show',m.id===id))}\nfunction hud(bump){\n  $('score').textContent=score;\n  $('sub').textContent='Best '+best+' \u2022 Level '+levelOf()+(combo>1?' \u2022 Combo x'+combo:'');\n  $('startBest').textContent=best;\n  if(bump){const s=$('score');s.classList.remove('bump');void s.offsetWidth;s.classList.add('bump')}\n}\nfunction labels(){\n  document.querySelectorAll('.snd').forEach(b=>b.textContent=soundOn?'\ud83d\udd0a':'\ud83d\udd07');\n  document.querySelectorAll('.sndText').forEach(b=>b.textContent=soundOn?'\ud83d\udd0a Sound: ON':'\ud83d\udd07 Sound: OFF');\n}\nconst actions={\n  play(){reset();state='playing';show(null);$('hud').classList.add('show')},\n  pause(){if(state==='playing'){state='paused';show('paused')}else if(state==='paused')actions.resume()},\n  resume(){state='playing';show(null)},\n  menu(){reset();state='start';show('start');$('hud').classList.remove('show')},\n  sound(){soundOn=!soundOn;store.set('sound',soundOn);labels();initAudio();sfx.click()}\n};\ndocument.addEventListener('click',e=>{\n  const b=e.target.closest('button[data-a]');if(!b)return;\n  initAudio();b.blur();\n  if(b.dataset.a!=='sound')sfx.click();\n  actions[b.dataset.a]();\n});\n\n/* ---------- controls ---------- */\nconst canvas=$('c'),ctx=canvas.getContext('2d');\ncanvas.addEventListener('pointerdown',e=>{e.preventDefault();if(e.pointerType==='mouse'&&e.button!==0)return;initAudio();tap()});\naddEventListener('keydown',e=>{\n  if(e.code==='Space'){\n    e.preventDefault();if(e.repeat)return;initAudio();\n    if(state==='playing')tap();else if(state==='start'||state==='over')actions.play();else if(state==='paused')actions.resume();\n  }else if(e.code==='KeyP'||e.code==='Escape')actions.pause();\n  else if(e.code==='KeyR'&&state!=='start')actions.play();\n});\ndocument.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});\ndocument.addEventListener('wheel',e=>e.preventDefault(),{passive:false});\ndocument.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')actions.pause()});\n\n/* ---------- drawing ---------- */\nlet VW=0,VH=0,S=1,ratio=1;\nfunction resize(){\n  VW=innerWidth;VH=innerHeight;ratio=Math.min(devicePixelRatio||1,2);\n  canvas.width=Math.round(VW*ratio);canvas.height=Math.round(VH*ratio);\n  S=Math.min(VW/400,VH/560);\n}\naddEventListener('resize',resize);\nconst stars=Array.from({length:70},()=>[Math.random(),Math.random(),Math.random()*1.5+.4,Math.random()*6]);\nconst city=Array.from({length:24},(_,i)=>[i/24,.06+Math.random()*.14]);\n/* world to screen: x is measured from the centre, y upwards from the ground */\nconst sx=x=>VW/2+x*S;\nconst sy=y=>VH-95*S-(y-cam)*S;\nfunction block(x,y,w,h,squash){\n  const d=12*S,pw=w*S*(1+squash*.04),ph=BH*S*(1-squash*.12),l=sx(x)-pw/2,t=sy(y)-ph;\n  /* side and top faces give the 3D look */\n  ctx.fillStyle=`hsl(${h},75%,34%)`;ctx.beginPath();ctx.moveTo(l+pw,t);ctx.lineTo(l+pw+d,t-d*.7);ctx.lineTo(l+pw+d,t+ph-d*.7);ctx.lineTo(l+pw,t+ph);ctx.fill();\n  ctx.fillStyle=`hsl(${h},95%,76%)`;ctx.beginPath();ctx.moveTo(l,t);ctx.lineTo(l+d,t-d*.7);ctx.lineTo(l+pw+d,t-d*.7);ctx.lineTo(l+pw,t);ctx.fill();\n  const g=ctx.createLinearGradient(0,t,0,t+ph);g.addColorStop(0,`hsl(${h},90%,64%)`);g.addColorStop(1,`hsl(${h},80%,45%)`);\n  ctx.fillStyle=g;ctx.fillRect(l,t,pw,ph+.5);\n  ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(l+3*S,t+3*S,Math.max(0,pw-6*S),4*S);\n  ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(l,t+ph-3*S,pw,3*S);\n}\nfunction draw(time){\n  ctx.setTransform(ratio,0,0,ratio,0,0);\n  /* sky changes colour as the tower grows */\n  const bg=ctx.createLinearGradient(0,0,0,VH);\n  bg.addColorStop(0,`hsl(${hue},65%,10%)`);bg.addColorStop(.6,`hsl(${hue+35},60%,23%)`);bg.addColorStop(1,`hsl(${hue+80},70%,40%)`);\n  ctx.fillStyle=bg;ctx.fillRect(0,0,VW,VH);\n  ctx.fillStyle='#fff';\n  for(const s of stars){ctx.globalAlpha=.3+.3*Math.sin(time*2+s[3]);ctx.beginPath();ctx.arc(s[0]*VW,(s[1]*VH+cam*S*.08)%VH,s[2],0,7);ctx.fill()}\n  ctx.globalAlpha=1;\n  const glow=ctx.createRadialGradient(VW/2,VH*.45,10,VW/2,VH*.45,Math.max(VW,VH)*.5);\n  glow.addColorStop(0,`hsla(${hue+60},100%,70%,.22)`);glow.addColorStop(1,'transparent');\n  ctx.fillStyle=glow;ctx.fillRect(0,0,VW,VH);\n  /* distant city */\n  const down=cam*S*.3;\n  for(const [x,h] of city){\n    const bx=x*VW,bw=VW/24+1,top=VH-h*VH-60*S+down;\n    if(top>VH)continue;\n    ctx.fillStyle=`hsla(${hue},60%,8%,.75)`;ctx.fillRect(bx,top,bw,VH-top);\n    ctx.fillStyle='rgba(255,220,120,.45)';\n    for(let y=top+8;y<Math.min(VH,top+90);y+=14)if((x*240+y-top|0)%3)ctx.fillRect(bx+bw*.3,y,bw*.2,4);\n  }\n  ctx.save();\n  if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);\n  /* ground platform */\n  if(sy(0)<VH+60){\n    const gy=sy(0);\n    ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(VW/2,gy+26*S,180*S,16*S,0,0,7);ctx.fill();\n    ctx.shadowColor='#59e6ff';ctx.shadowBlur=22;ctx.fillStyle='#35207a';ctx.fillRect(sx(-150),gy,300*S,22*S);ctx.shadowBlur=0;\n    ctx.fillStyle='#59e6ff';ctx.fillRect(sx(-150),gy,300*S,4*S);\n  }\n  blocks.forEach((b,i)=>{const y=i*BH;if(sy(y)<VH+40&&sy(y)>-60)block(b.x,y,b.w,b.h,b.squash)});\n  const level=blocks.length*BH;\n  if(mover&&state!=='start')block(mover.x,level+HOVER,mover.w,mover.h,0);\n  if(drop)block(drop.x,level+drop.y,drop.w,drop.h,0);\n  for(const d of debris){\n    ctx.save();ctx.translate(sx(d.x),sy(d.y)-BH*S/2);ctx.rotate(d.a);\n    ctx.fillStyle=`hsl(${d.h},80%,52%)`;ctx.fillRect(-d.w*S/2,-BH*S/2,d.w*S,BH*S);ctx.restore();\n  }\n  for(const r of rings){\n    if(r.t<0)continue;\n    const k=r.t/.55,pad=k*34;\n    ctx.globalAlpha=1-k;ctx.strokeStyle='#fff';ctx.lineWidth=3;\n    ctx.strokeRect(sx(r.x-r.w/2-pad),sy(r.y+BH+pad*.5),(r.w+pad*2)*S,(BH+pad)*S);\n  }\n  for(const p of sparks){ctx.globalAlpha=Math.min(1,p.t*2);ctx.fillStyle=p.h===50?'#ffe45c':`hsl(${p.h},95%,70%)`;ctx.beginPath();ctx.arc(sx(p.x),sy(p.y),p.r*S,0,7);ctx.fill()}\n  ctx.textAlign='center';ctx.font=`900 ${Math.round(21*S)}px \"Trebuchet MS\",sans-serif`;\n  for(const t of texts){ctx.globalAlpha=Math.min(1,t.t*2);ctx.lineWidth=4;ctx.strokeStyle='rgba(0,0,0,.5)';ctx.strokeText(t.s,sx(t.x),sy(t.y));ctx.fillStyle=t.c;ctx.fillText(t.s,sx(t.x),sy(t.y))}\n  ctx.globalAlpha=1;ctx.restore();\n  if(flash>0){ctx.fillStyle=`rgba(255,255,255,${flash*.5})`;ctx.fillRect(0,0,VW,VH)}\n}\n\n/* ---------- loop ---------- */\nfunction update(dt){\n  if(state==='paused')return;\n  if(state==='playing'&&mover){\n    const r=range(mover.w);\n    mover.x+=mover.dir*speed()*dt;\n    if(mover.x>r){mover.x=2*r-mover.x;mover.dir=-1}\n    if(mover.x<-r){mover.x=-2*r-mover.x;mover.dir=1}\n  }\n  if(state==='playing'&&drop){\n    drop.v+=2600*dt;drop.y-=drop.v*dt;\n    if(drop.y<=0)land();\n  }\n  if(state==='ending'&&(overTimer-=dt)<=0){\n    state='over';$('final').textContent=score;\n    $('details').innerHTML=`Height: <b>${blocks.length-1}</b> blocks<br>Perfect drops: <b>${perfects}</b> \u2022 Best combo: <b>${bestCombo}</b><br>Best score: <b>${best}</b>`;\n    show('over');\n  }\n  /* camera follows the top of the tower */\n  const target=Math.max(0,blocks.length*BH-VH/S*.42);\n  cam+=(target-cam)*Math.min(1,dt*5);\n  hue+=(230+(levelOf()-1)*47-hue)*Math.min(1,dt*2);\n  blocks.forEach(b=>{if(b.squash)b.squash=Math.max(0,b.squash-dt*6)});\n  for(const d of debris){d.vy-=1100*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.a+=d.va*dt}\n  debris=debris.filter(d=>sy(d.y)<VH+200);\n  for(const p of sparks){p.t-=dt;p.vy-=380*dt;p.x+=p.vx*dt;p.y+=p.vy*dt}\n  sparks=sparks.filter(p=>p.t>0);\n  for(const r of rings)r.t+=dt;\n  rings=rings.filter(r=>r.t<.55);\n  for(const t of texts){t.t-=dt;t.y+=32*dt}\n  texts=texts.filter(t=>t.t>0);\n  shake=Math.max(0,shake-dt*30);flash=Math.max(0,flash-dt*1.6);\n}\nlet last=0;\nfunction loop(now){\n  requestAnimationFrame(loop);\n  const dt=Math.min(.033,(now-last)/1000||0);last=now;\n  update(dt);draw(now/1000);\n}\nresize();labels();reset();\nrequestAnimationFrame(loop);\n<\/script>\n</body>\n</html>\n",
  "tractorPlowingFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<title>Tractor Plowing Master \u2014 Realistic 3D</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0;user-select:none;-webkit-user-select:none;touch-action:manipulation}\nbody{overflow:hidden;font-family:\"Trebuchet MS\",system-ui,sans-serif;background:#8fd0f5;color:#3a2208}\ncanvas{display:block}\nbutton{font:bold 14px \"Trebuchet MS\",sans-serif;border:0;border-radius:12px;padding:9px 12px;background:#ffc53d;color:#3a2208;box-shadow:0 4px #a86a0b;cursor:pointer;transition:transform .08s}\nbutton:active,button.on{background:#5fbf4a;box-shadow:0 2px #2f7a22;transform:translateY(2px)}\nbutton:disabled{opacity:.5;cursor:not-allowed}\n#top{position:fixed;top:env(safe-area-inset-top,0);left:0;right:0;padding:8px;display:flex;gap:8px;justify-content:space-between;align-items:flex-start;z-index:5}\n.card{background:rgba(255,246,220,.92);border:3px solid #a86a0b;border-radius:14px;padding:6px 10px;font-weight:bold;font-size:13px;line-height:1.45;backdrop-filter:blur(4px)}\n#bar{height:9px;background:#d8b98a;border-radius:5px;overflow:hidden;margin-top:3px}#fill{height:100%;background:linear-gradient(90deg,#5fbf4a,#2f7a22);width:0;transition:width .2s}\n#acts{position:fixed;right:8px;top:92px;display:flex;flex-direction:column;gap:8px;z-index:5}\n#msg{position:fixed;top:96px;left:8px;right:128px;text-align:center;font-weight:bold;color:#fff;text-shadow:0 2px 4px #000;pointer-events:none;font-size:14px;z-index:5}\n#ov{position:fixed;inset:0;background:rgba(43,23,3,.85);overflow:auto;padding:14px;display:none;z-index:20;backdrop-filter:blur(4px)}\n#box{max-width:620px;margin:auto;background:#fff6dc;border:4px solid #a86a0b;border-radius:20px;padding:16px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.5)}\nh1{color:#b4400f;font-size:clamp(24px,6.5vw,38px);margin-bottom:6px}\n.tabs,.grid{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:12px 0}\n.grid button{min-width:105px}\n.item{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:2px dashed #d8b98a;padding:9px 0;text-align:left}\n.pad{position:fixed;bottom:calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:10px;align-items:flex-end;z-index:5;transform:scale(var(--k,1));transform-origin:bottom left}\n.pad.r{right:8px;transform-origin:bottom right}\n.pad.l{left:8px}\n.pad button{touch-action:none;width:64px;height:64px;font-size:22px;border-radius:50%}\n.pad .pedal{border-radius:14px 14px 22px 22px;width:66px;color:#fff;font-size:12px;border:3px solid #999;background:repeating-linear-gradient(0deg,#444 0 8px,#222 8px 13px);box-shadow:0 5px #111;letter-spacing:.5px}\n.pad .pedal.on{background:repeating-linear-gradient(0deg,#4caf35 0 8px,#2f7a22 8px 13px);border-color:#d8ffd0;box-shadow:0 2px #1c4e14}\n#gas{height:132px}\n#brk{height:94px}\n#gears{display:flex;flex-direction:column;gap:6px;background:rgba(30,20,10,.65);padding:6px;border-radius:12px;border:2px solid #a86a0b}\n#gears button{width:44px;height:40px;border-radius:9px;font-size:17px;padding:0}\n#wheel{width:136px;height:136px;border-radius:50%;border:14px solid #222;background:radial-gradient(circle,#444 0 18%,#0000 19%),linear-gradient(#0000 44%,#2e2e2e 44% 56%,#0000 56%),rgba(255,255,255,.15);touch-action:none;position:relative;box-shadow:0 4px 12px rgba(0,0,0,.45),inset 0 0 8px rgba(0,0,0,.6)}\n#wheel:after{content:\"\";position:absolute;left:46px;top:-13px;width:16px;height:13px;background:#ffc53d;border-radius:3px}\n@media(max-height:500px){#acts{flex-direction:row;top:68px}#msg{top:116px}}\n</style>\n</head>\n<body>\n<div id=\"top\">\n <div class=\"card\" id=\"info\"></div>\n <div class=\"card\" style=\"flex:1;max-width:240px\"><span id=\"prog\"></span><div id=\"bar\"><div id=\"fill\"></div></div></div>\n <button id=\"menuBtn\">\u2630 Menu</button>\n</div>\n<div id=\"msg\"></div>\n<div id=\"acts\">\n <button id=\"engine\">\ud83d\udd11 Start</button>\n <button id=\"attach\">\ud83d\udd17 Attach</button>\n <button id=\"plough\">\u2b07 Plough</button>\n <button id=\"camBtn\">\ud83c\udfa5 Camera</button>\n</div>\n<div class=\"pad l\">\n <div id=\"wheel\"></div>\n <button data-k=\"left\">\u25c0</button>\n <button data-k=\"right\">\u25b6</button>\n</div>\n<div class=\"pad r\">\n <div id=\"gears\">\n <button data-g=\"1\">F</button>\n <button data-g=\"0\">N</button>\n <button data-g=\"-1\">R</button>\n </div>\n <button class=\"pedal\" id=\"brk\" data-k=\"brake\">BRAKE</button>\n <button class=\"pedal\" id=\"gas\" data-k=\"gas\">ACCEL</button>\n</div>\n<div id=\"ov\"><div id=\"box\"></div></div>\n\n<script src=\"https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js\"><\/script>\n<script>\nconst $=s=>document.querySelector(s);\nif(!window.THREE){document.body.innerHTML='<h2 style=\"padding:30px\">Could not load 3D graphics. Check your internet connection and reload.</h2>';throw 0}\n\nconst TR=[\n  ['Red Tractor',0xd62d20,0,8,1.5,1],\n  ['Blue Tractor',0x1769c2,400,9,1.6,1],\n  ['Green Tractor',0x2e8b32,900,10,1.7,1],\n  ['Heavy Duty Tractor',0xe07b00,1800,11,1.65,1.15],\n  ['Premium Tractor',0x35254f,3500,13,1.9,1.1]\n];\nconst EQ=[\n  ['Basic Plough',0,2.4,.85],\n  ['Heavy Plough',300,3.2,.75],\n  ['Cultivator',800,3.8,.85],\n  ['Disc Harrow',1600,4.6,.9],\n  ['Advanced Seed-bed Combo',3200,5.8,1]\n];\nconst UP={engine:'Engine (acceleration)',speed:'Speed',steer:'Steering',plough:'Plough (width)'};\nconst ROOF=[0xffffff,0xffc53d,0xff5fa2,0x20c6c6,0x222222];\n\nlet S={coins:100,xp:0,unlock:1,tr:0,eq:0,trs:[0],eqs:[0],up:{engine:0,speed:0,steer:0,plough:0},roof:0,stars:{},day:'',m:[0,0,0],claimed:[0,0,0]};\ntry{Object.assign(S,JSON.parse(localStorage.getItem('tpm2')))}catch(e){}\nconst save=()=>{try{localStorage.setItem('tpm2',JSON.stringify(S))}catch(e){}};\nS.set=Object.assign({wheel:1,sens:1,size:1,music:1,sfx:1,vol:.6},S.set);\n\nlet AC,eng,eg,note=0,gear=1,wv=0,px=8,pz=0,ph=0,auto=true,SH=0,AX=1;\nfunction audio(){\n  if(!AC){\n    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;\n    AC=new A();\n    eng=AC.createOscillator();eng.type='sawtooth';\n    eg=AC.createGain();eg.gain.value=0;\n    const lp=AC.createBiquadFilter();lp.frequency.value=240;\n    eng.connect(lp);lp.connect(eg);eg.connect(AC.destination);eng.start();\n    setInterval(()=>{\n      if(!S.set.music||document.hidden||paused)return;\n      const M=[294,330,392,440,494,440,392,330,392,494,587,494,440,392,330,294];\n      if(note%2==0)beep(M[(note/2)%16],.48,'triangle',.08);\n      beep(note%4==0?75:150,.11,'sine',note%4==0?.24:.08);\n      note++;\n    },260);\n  }\n  AC.resume();\n}\nfunction beep(f,d,type,v){\n  if(!AC)return;\n  const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;\n  o.type=type;o.frequency.value=f;\n  g.gain.setValueAtTime(v*S.set.vol+.0001,t);\n  g.gain.exponentialRampToValueAtTime(.0001,t+d);\n  o.connect(g);g.connect(AC.destination);o.start();o.stop(t+d);\n}\naddEventListener('pointerdown',audio);\naddEventListener('keydown',audio);\n\nfunction apply(){\n  $('#wheel').style.display=S.set.wheel?'block':'none';\n  document.querySelectorAll('[data-k=left],[data-k=right]').forEach(b=>b.style.display=S.set.wheel?'none':'block');\n  document.querySelectorAll('.pad').forEach(p=>p.style.setProperty('--k',S.set.size*Math.min(1,innerWidth/430)));\n}\naddEventListener('resize',apply);\n\nfunction daily(){\n  const d=new Date().toDateString();\n  if(S.day!==d){S.day=d;S.m=[0,0,0];S.claimed=[0,0,0];save()}\n}\nconst MIS=[['Cultivate 600 m\u00b2 of soil',600,150],['Complete 2 fields',2,200],['Drive 800 m',800,120]];\nconst plv=()=>1+Math.floor(S.xp/300);\n\n/* Scene & Realistic Lighting */\nconst ren=new THREE.WebGLRenderer({antialias:true});\nren.setPixelRatio(Math.min(devicePixelRatio,1.8));\nren.shadowMap.enabled=true;\nren.shadowMap.type=THREE.PCFSoftShadowMap;\ndocument.body.prepend(ren.domElement);\n\nconst scene=new THREE.Scene();\nscene.background=new THREE.Color(0x8fd0f5);\nscene.fog=new THREE.Fog(0xbfe3f5,65,180);\n\nconst cam=new THREE.PerspectiveCamera(60,1,.1,400);\nfunction resize(){\n  ren.setSize(innerWidth,innerHeight);\n  cam.aspect=innerWidth/innerHeight;\n  cam.fov=cam.aspect<1?75:58;\n  cam.updateProjectionMatrix();\n}\naddEventListener('resize',resize);resize();\n\nscene.add(new THREE.HemisphereLight(0xe6f4ff,0x6e5b32,.8));\nconst sun=new THREE.DirectionalLight(0xfff1cc,.95);\nsun.castShadow=true;\nsun.shadow.mapSize.set(2048,2048);\nObject.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:90});\nsun.shadow.bias=-0.0005;\nscene.add(sun,sun.target);\n\nconst mats={},mat=c=>mats[c]||(mats[c]=new THREE.MeshStandardMaterial({color:c,roughness:.52,metalness:.2}));\nfunction mesh(geo,c,x,y,z,parent=scene){\n  const m=new THREE.Mesh(geo,mat(c));\n  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;\n  parent.add(m);return m;\n}\nconst box=(w,h,d,c,x,y,z,p)=>mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,p);\nconst cyl=(a,b,h,c,x,y,z,p,n=16)=>mesh(new THREE.CylinderGeometry(a,b,h,n),c,x,y,z,p);\nconst ball=(r,c,x,y,z,p)=>mesh(new THREE.SphereGeometry(r,10,8),c,x,y,z,p);\n\n/* Procedural Grass Texture */\nconst grassCanvas=document.createElement('canvas');grassCanvas.width=grassCanvas.height=256;\nconst gctx=grassCanvas.getContext('2d');\ngctx.fillStyle='#68a136';gctx.fillRect(0,0,256,256);\nfor(let i=0;i<2200;i++){\n  gctx.fillStyle=i%2?'#5b912e':'#78b342';\n  gctx.fillRect(Math.random()*256,Math.random()*256,3,6);\n}\nconst grassTex=new THREE.CanvasTexture(grassCanvas);\ngrassTex.wrapS=grassTex.wrapT=THREE.RepeatWrapping;\ngrassTex.repeat.set(36,36);\n\n/* Village & Environment */\nconst flat=(w,d,c,x,y,z,texMap=null)=>{\n  const m=new THREE.Mesh(new THREE.BoxGeometry(w,.1,d),texMap?new THREE.MeshStandardMaterial({map:texMap,roughness:.9}):mat(c));\n  m.position.set(x,y,z);m.castShadow=false;m.receiveShadow=true;scene.add(m);return m;\n};\nflat(360,360,0x6ea83c,0,-.12,0,grassTex);\nflat(360,7,0xb08554,0,-.05,-36);\nflat(7,360,0xb08554,-36,-.049,0);\nflat(360,4,0x3aa6d8,0,-.03,36);\nflat(360,.6,0x8d6b3f,0,0,33.8);\nflat(360,.6,0x8d6b3f,0,0,38.2);\n\nfunction tree(x,z,s){\n  cyl(.25*s,.4*s,2*s,0x6b4423,x,s,z,scene,7);\n  ball(1.5*s,0x2f7d32,x,2.8*s,z);\n  ball(1.1*s,0x44963a,x+s,2.4*s,z+.4*s);\n  ball(1*s,0x3c8a35,x-.8*s,2.5*s,z-.3*s);\n}\nfunction house(x,z,c){\n  box(5,3,4,c,x,1.5,z);\n  const r=cyl(0,4,2,0xa4452a,x,4,z,scene,4);r.rotation.y=Math.PI/4;\n  box(1,1.8,.1,0x5a3418,x,.9,z+2.05);\n  box(.9,.9,.1,0x2a6f97,x-1.6,1.7,z+2.05);\n  box(.9,.9,.1,0x2a6f97,x+1.6,1.7,z+2.05);\n}\nfor(let i=0;i<9;i++)house(-60+i*14+(i%2)*3,-48-(i%3)*5,[0xf3d9a4,0xf0b67f,0xd9e4ec,0xf5c6b8][i%4]);\nfor(let i=0;i<34;i++){\n  const a=-75+i*4.6;\n  tree(a,-42-(i*7)%3,.8+(i%3)*.2);\n  tree(a,43+(i*5)%9,1+(i%4)*.15);\n  if(i%2)tree(-44-(i*3)%10,a,1);\n  tree(36+(i*11)%14,a,.9);\n}\ncyl(1.6,1.8,1,0x999088,30,.5,-30);\nbox(.2,3,.2,0x6b4423,28.5,1.5,-30);\nbox(.2,3,.2,0x6b4423,31.5,1.5,-30);\nbox(3.4,.2,.2,0x6b4423,30,3,-30);\nfor(let i=0;i<7;i++){const h=ball(22,0x5c8f55,-150+i*50,-8,-135);h.scale.y=.8;h.castShadow=false}\nball(6,0xfff2a0,60,60,-140).material=new THREE.MeshBasicMaterial({color:0xfff2a0,fog:false});\n\nconst crop=new THREE.InstancedMesh(new THREE.ConeGeometry(.16,1,4),mat(0xc9b037),1800),o3=new THREE.Object3D();\nfor(let i=0;i<1800;i++){\n  o3.position.set((i<900?-33:30)+(i%12)*.55,.45,-30+Math.floor((i%900)/12)*.78);\n  o3.scale.setScalar(.7+Math.random()*.6);\n  o3.updateMatrix();crop.setMatrixAt(i,o3.matrix);\n}\nscene.add(crop);\n\nconst ring=new THREE.Mesh(new THREE.TorusGeometry(1.5,.12,8,36),new THREE.MeshBasicMaterial({color:0xffee00}));\nring.rotation.x=Math.PI/2;scene.add(ring);\n\nconst clouds=[];\nfor(let i=0;i<8;i++){\n  const g=new THREE.Group();\n  [0,3,6].forEach((x,j)=>ball(2.5+j%2,0xffffff,x,0,0,g).castShadow=false);\n  g.position.set(-100+i*28,30+i%3*5,-80+(i*37)%120);\n  scene.add(g);clouds.push(g);\n}\nconst others=[0,1].map(i=>{\n  const g=new THREE.Group();\n  box(1.4,1,2.6,i?0x1769c2:0xd62d20,0,1.2,0,g);\n  box(1.3,1.2,1,0xdddddd,0,2.2,-.5,g);\n  for(const x of[-.9,.9]){\n    cyl(.8,.8,.4,0x222222,x,.8,-.8,g).rotation.z=Math.PI/2;\n    cyl(.45,.45,.3,0x222222,x,.45,1,g).rotation.z=Math.PI/2;\n  }\n  g.rotation.y=Math.PI/2;g.position.z=-37.5+i*3;\n  scene.add(g);return g;\n});\n\n/* Dynamic Fields */\nconst tex=document.createElement('canvas');tex.width=tex.height=768;const cx=tex.getContext('2d');\nconst map=new THREE.CanvasTexture(tex);\nlet field,L=1,N=24,K,grid,total,done,obstacles=[],mud=[],props=new THREE.Group();scene.add(props);\nconst NAMES=['Small Farm','Medium Farm','Large Farm','Uneven Farm','Village Farm'];\n\nfunction inside(x,z){\n  const h=N/2,u=x/(h*AX),v=z/h,t=SH;\n  if(Math.abs(u)>1||Math.abs(v)>1)return false;\n  if(t==1)return !(u>0&&v>0);\n  if(t==2)return u*u+v*v<=1;\n  if(t==3)return Math.abs(u)<=.7+.3*v;\n  if(t==4)return Math.abs(u)<.5||Math.abs(v)<.5;\n  return true;\n}\nconst target=()=>Math.min(92,70+Math.floor(L*.75));\nconst limit=()=>L<6?0:Math.round(total*.25*target()/100/14*2.3+70);\n\nfunction build(n){\n  L=n;\n  N=Math.min(46,18+(n<4?n*5-5:8+n))+Math.floor(Math.random()*5)-2;\n  K=768/N;\n  SH=Math.floor(Math.random()*5); // Random shape every time\n  AX=.72+Math.random()*.28;\n  const soil=[['#c49a5c','#b98e50'],['#b5774a','#a86b40'],['#9c8260','#8f7554'],['#b08f62','#9e7e53']][Math.random()*4|0];\n  grid={};total=0;done=0;obstacles=[];mud=[];\n  cx.clearRect(0,0,768,768);\n  for(let x=-N/2+.25;x<N/2;x+=.5)for(let z=-N/2+.25;z<N/2;z+=.5)if(inside(x,z)){\n    grid[x+','+z]=0;total++;\n    cx.fillStyle=soil[Math.random()*2|0];\n    cx.fillRect((x-.25+N/2)*K,(z-.25+N/2)*K,K/2+1,K/2+1);\n    if(Math.random()<.05){cx.fillStyle='#7f9a35';cx.fillRect((x+N/2)*K,(z+N/2)*K,3,7)}\n  }\n  map.needsUpdate=true;\n  if(field)scene.remove(field);\n  field=new THREE.Mesh(new THREE.PlaneGeometry(N,N),new THREE.MeshStandardMaterial({map,alphaTest:.5,roughness:.95}));\n  field.rotation.x=-Math.PI/2;field.position.y=.02;field.receiveShadow=true;scene.add(field);\n  props.clear();\n  for(const k in grid){\n    const[x,z]=k.split(',').map(Number);\n    if(![[.5,0],[-.5,0],[0,.5],[0,-.5]].every(([a,b])=>inside(x+a,z+b))&&Math.random()<.3)ball(.18,0x8d6b3f,x,.1,z,props);\n  }\n  if(L>=3){\n    for(let i=0,tries=0;i<Math.min(8,1+(L>>2))&&tries<200;tries++){\n      const x=(Math.random()-.5)*N*.8,z=(Math.random()-.5)*N*.8;\n      if(!inside(x,z)||Math.hypot(x,z+N/2)<7)continue;i++;\n      if(i%2){obstacles.push([x,z,.8]);const r=ball(.8,0x8a8a82,x,.25,z,props);r.scale.y=.7}\n      else{mud.push([x,z,2]);const m=cyl(2,2,.04,0x5d4326,x,.05,z,props);m.castShadow=false}\n    }\n  }\n  for(const k in grid){\n    const[x,z]=k.split(',').map(Number);\n    if(obstacles.some(o=>Math.hypot(x-o[0],z-o[1])<1.3)){delete grid[k];total--}\n  }\n  reset();\n}\n\n/* Realistic Tractor & Exhaust Smoke */\nlet tractor,wheels=[],fronts=[],impl,tines=[];\nfunction wheel(r,w,x,y,z,parent){\n  const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);const s=new THREE.Group();g.add(s);\n  cyl(r*.86,r*.86,w,0x1d1d1d,0,0,0,s,28).rotation.z=Math.PI/2;\n  for(const e of[-w*.35,w*.35])mesh(new THREE.TorusGeometry(r*.84,r*.14,8,28),0x161616,e,0,0,s).rotation.y=Math.PI/2;\n  for(let i=0;i<8;i++){\n    const a=i*Math.PI/4;\n    ball(r*.05,0x888888,w/2+.04,Math.cos(a)*r*.32,Math.sin(a)*r*.32,s);\n    ball(r*.05,0x888888,-w/2-.04,Math.cos(a)*r*.32,Math.sin(a)*r*.32,s);\n  }\n  cyl(r*.55,r*.55,w+.04,0xffc53d,0,0,0,s).rotation.z=Math.PI/2;\n  box(w+.08,r*.9,.12,0x555555,0,0,0,s);\n  for(let i=0;i<14;i++){\n    for(const e of[-1,1]){\n      const a=i*(Math.PI*2/14)+(e>0?.12:0);\n      const t=box(w*.58,.1,r*.13,0x0d0d0d,e*w*.23,Math.cos(a)*r*.96,Math.sin(a)*r*.96,s);\n      t.rotation.order='XYZ';t.rotation.set(a,e*.45,0);\n    }\n  }\n  wheels.push([s,r]);return g;\n}\n\nfunction makeTractor(){\n  if(tractor)scene.remove(tractor);\n  const [,c,,,,sc]=TR[S.tr];\n  tractor=new THREE.Group();wheels=[];tines=[];\n  const b=new THREE.Group();b.scale.setScalar(sc);tractor.add(b);\n  // Chassis & Hood\n  box(.9,.5,3,0x2a2a2a,0,.85,.1,b);\n  box(1,.75,1.6,c,0,1.45,.9,b);\n  box(.85,.6,.08,0x222222,0,1.4,1.73,b);\n  // Headlights with glow\n  for(const x of[-.35,.35]){\n    const hl=ball(.13,0xfff7c0,x,1.65,1.76,b);\n    hl.material=new THREE.MeshBasicMaterial({color:0xfff7c0});\n  }\n  // Exhaust stack\n  cyl(.09,.09,1.2,0x444444,.38,2.3,.6,b);\n  cyl(.13,.13,.45,0x777777,.38,2.45,.6,b);\n  // Cabin & Driver\n  box(1.5,.25,1.4,c,0,1.25,-.7,b);\n  box(.6,.5,.4,0x222222,0,1.65,-1,b);\n  cyl(.3,.3,.05,0x111111,0,2.05,-.1,b).rotation.x=-.7;\n  ball(.24,0xc68642,0,2.45,-.65,b);\n  box(.55,.6,.35,0xffffff,0,1.95,-.75,b);\n  ball(.26,0xff8c1a,0,2.62,-.65,b).scale.y=.6;\n  for(const x of[-.7,.7])for(const z of[-1.25,0])box(.08,1.7,.08,0x222222,x,2.2,z,b);\n  box(1.7,.14,1.65,ROOF[S.roof],0,3.1,-.6,b);\n  // Radiator grille & Bumper\n  for(let i=0;i<6;i++)box(.7,.035,.03,0xcccccc,0,1.15+i*.1,1.78,b);\n  box(1.04,.08,1.66,c,0,1.86,.9,b);\n  box(.9,.3,.25,0x222222,0,.85,1.75,b);\n  box(.55,.2,.03,0xffdd33,0,.88,1.89,b);\n  // Side panels, mirrors, steps, tail lights\n  for(const x of[-.52,.52]){\n    box(.06,.4,1,0x555555,x,1.12,.8,b);\n    for(let i=0;i<4;i++)box(.04,.05,.6,0x111111,x*1.02,1.35+i*.11,.85,b);\n    box(.04,.7,.04,0x222222,x*1.7,2.2,.05,b);\n    box(.2,.28,.06,0x333333,x*1.8,2.6,.05,b);\n    box(.35,.08,.7,0x333333,x*1.3,.75,-.05,b);\n    ball(.1,0xff3300,x*1.8,2.15,-1.45,b);\n  }\n  // Curved fenders\n  for(const x of[-.95,.95])mesh(new THREE.CylinderGeometry(1.22,1.22,.6,18,1,true,0,Math.PI),c,x,1,-.8,b).rotation.z=Math.PI/2;\n  if(S.tr==4)for(const x of[-.52,.52])box(.05,.12,1.6,0xffd700,x,1.55,.9,b);\n  // Wheels\n  for(const x of[-.95,.95])wheel(1,.55,x,1,-.8,b);\n  fronts=[-.8,.8].map(x=>wheel(.55,.35,x,.55,1.35,b));\n  // Plough implement\n  if(impl)scene.remove(impl);\n  impl=new THREE.Group();scene.add(impl);\n  const w=width(),col=[0x8a2b1c,0x37474f,0x2e7d32,0x555555,0x1565c0][S.eq];\n  box(w,.2,.25,col,0,.85,-2.6,impl);\n  box(.15,.15,1.4,col,0,.85,-2,impl);\n  for(let x=-w/2+.25;x<w/2;x+=.55){\n    if(S.eq>=3){\n      const d=cyl(.38,.38,.08,0x9e9e9e,x,.45,-2.75,impl);\n      d.rotation.z=Math.PI/2;tines.push(d);\n    }else{\n      box(.1,.65,.12,col,x,.55,-2.65,impl);\n      const t=box(.22,.12,.5,0xcfd3d6,x,.2,-2.8,impl);t.rotation.x=.45;\n    }\n  }\n  if(S.eq==4)box(w*.8,.45,.5,0xffc53d,0,1.2,-2.5,impl);\n  scene.add(tractor);\n}\n\nconst width=()=>EQ[S.eq][2]*(1+S.up.plough*.07);\nconst dust=[...Array(55)].map(()=>{\n  const m=new THREE.Mesh(new THREE.SphereGeometry(.22,6,5),new THREE.MeshBasicMaterial({color:0xc9a474,transparent:true,opacity:.48}));\n  m.visible=false;scene.add(m);return{m,life:0};\n});\nconst smoke=[...Array(35)].map(()=>{\n  const m=new THREE.Mesh(new THREE.SphereGeometry(.18,6,5),new THREE.MeshBasicMaterial({color:0x444444,transparent:true,opacity:.4}));\n  m.visible=false;scene.add(m);return{m,life:0};\n});\n\n/* State & Controls */\nlet x=0,z=0,h=0,v=0,steer=0,on=false,att=false,low=false,view=0,paused=true,time=0,over=false,msgT=0,dirty=false,frame=0;\nconst keys={};\nconst say=t=>{$('#msg').textContent=t;msgT=4};\n\nfunction reset(){\n  x=0;z=-N/2-3;h=0;v=0;on=att=low=over=false;time=0;gear=1;auto=true;\n  px=(Math.random()<.5?-1:1)*(7+Math.random()*6);\n  pz=z+Math.random()*2;\n  ph=Math.random()-.5;\n  makeTractor();buttons();\n  say(`Field ${L}: Start engine, drive to the yellow ring to attach plough`);\n}\nfunction buttons(){\n  $('#engine').textContent=on?'\ud83d\udd11 Stop':'\ud83d\udd11 Start';$('#engine').classList.toggle('on',on);\n  $('#attach').textContent=att?'\ud83d\udd17 Detach':'\ud83d\udd17 Attach';$('#attach').classList.toggle('on',att);\n  $('#plough').textContent=low?'\u2b06 Lift':'\u2b07 Plough';$('#plough').classList.toggle('on',low);\n  document.querySelectorAll('[data-g]').forEach(b=>b.classList.toggle('on',+b.dataset.g==gear));\n}\nconst gap=()=>Math.hypot(x-Math.sin(h)*2-(px-Math.sin(ph)*2),z-Math.cos(h)*2-(pz-Math.cos(ph)*2));\nfunction shift(g){gear=g;buttons()}\ndocument.querySelectorAll('[data-g]').forEach(b=>b.onpointerdown=()=>shift(+b.dataset.g));\n\nconst W=$('#wheel');\nfunction turn(e){\n  const r=W.getBoundingClientRect();\n  wv=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(r.width*.4)));\n  W.style.transform=`rotate(${wv*120}deg)`;\n}\nfunction freeWheel(){wv=0;W.style.transform=''}\nW.onpointerdown=e=>{W.setPointerCapture(e.pointerId);turn(e)};\nW.onpointermove=e=>{if(W.hasPointerCapture(e.pointerId))turn(e)};\nW.onpointerup=W.onpointercancel=W.onlostpointercapture=freeWheel;\n\nconst act={\n  engine(){on=!on;if(!on)low=false},\n  attach(){\n    if(att){att=low=false;px=x;pz=z;ph=h;auto=false;say('Plough detached here')}\n    else if(gap()<3.6){att=true;say(EQ[S.eq][0]+' attached! Drive to the field & lower plough')}\n    else say(`Plough is ${Math.round(gap())} m away. Drive to the yellow ring`);\n  },\n  plough(){if(!att)return say('Attach the plough first');if(!on)return say('Start the engine first');low=!low},\n  camBtn(){view=(view+1)%3;say(['Third person view','Top view','Driver cabin view'][view])}\n};\nfor(const id in act)$('#'+id).onclick=e=>{e.currentTarget.blur();if(paused)return;act[id]();buttons()};\n\nconst KEY={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'brake'};\naddEventListener('keydown',e=>{\n  if(KEY[e.code]){keys[KEY[e.code]]=true;e.preventDefault()}\n  if(e.repeat||paused)return;\n  const a={KeyE:'engine',KeyH:'attach',KeyP:'plough',KeyC:'camBtn'}[e.code];\n  if(a){act[a]();buttons()}\n  const g={KeyF:1,KeyN:0,KeyR:-1}[e.code];if(g!==undefined)shift(g);\n  if(e.code=='Escape')menu();\n});\naddEventListener('keyup',e=>{if(KEY[e.code])keys[KEY[e.code]]=false});\nconst clearKeys=()=>{freeWheel();for(const k in keys)keys[k]=false};\naddEventListener('blur',clearKeys);\n\ndocument.querySelectorAll('[data-k]').forEach(b=>{\n  const k=b.dataset.k;\n  b.onpointerdown=e=>{e.preventDefault();keys[k]=true;b.classList.add('on')};\n  b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{keys[k]=false;b.classList.remove('on')};\n  b.oncontextmenu=e=>e.preventDefault();\n});\n\n/* Driving & Ploughing */\nfunction cultivate(){\n  const s=Math.sin(h),c=Math.cos(h),w=width(),off=-2.8;\n  let fresh=0;\n  for(let a=-w/2;a<=w/2;a+=.25)for(let d=-.4;d<=.4;d+=.4){\n    const fx=x+s*(off+d)+c*a,fz=z+c*(off+d)-s*a;\n    const k=(Math.floor(fx*2)/2+.25)+','+(Math.floor(fz*2)/2+.25);\n    if(grid[k]===0){grid[k]=1;fresh++}\n  }\n  done+=fresh;S.m[0]+=fresh*.25;\n  cx.save();cx.globalCompositeOperation='source-atop';\n  cx.translate((x+s*off+N/2)*K,(z+c*off+N/2)*K);cx.rotate(-h);\n  cx.fillStyle='#69401f';cx.fillRect(-w/2*K,-.4*K,w*K,.8*K);\n  for(let a=-w/2+.2;a<w/2;a+=.5){\n    cx.fillStyle='#43260f';cx.fillRect(a*K,-.4*K,.17*K,.8*K);\n    cx.fillStyle='#8b5a30';cx.fillRect((a+.17)*K,-.4*K,.1*K,.8*K);\n  }\n  cx.restore();dirty=true;\n}\nfunction puff(){\n  const d=dust.find(d=>d.life<=0);if(!d)return;\n  const a=(Math.random()-.5)*width();\n  d.life=1;d.m.visible=true;\n  d.m.position.set(x-Math.sin(h)*3+Math.cos(h)*a,.3,z-Math.cos(h)*3-Math.sin(h)*a);\n}\nfunction emitSmoke(){\n  const d=smoke.find(d=>d.life<=0);if(!d)return;\n  const sc=TR[S.tr][5];\n  d.life=1;d.m.visible=true;\n  d.m.position.set(x+Math.sin(h)*.6*sc+Math.cos(h)*.38*sc,2.95*sc,z+Math.cos(h)*.6*sc-Math.sin(h)*.38*sc);\n}\n\nfunction update(dt){\n  const tr=TR[S.tr],eq=EQ[S.eq],muddy=mud.some(m=>Math.hypot(x-m[0],z-m[1])<m[2]);\n  const max=tr[3]*(1+S.up.speed*.08)*(low?eq[3]*.85:1)*(muddy?.55:1),acc=5*(1+S.up.engine*.18);\n  if(keys.gas&&!on&&msgT<=0)say('Press Start to turn on the engine');\n  if(keys.brake)v-=Math.sign(v)*Math.min(Math.abs(v),16*dt);\n  else if(on&&keys.gas&&gear)v+=gear*acc*dt;\n  else v-=Math.sign(v)*Math.min(Math.abs(v),3*dt);\n  v=Math.max(-max*.5,Math.min(max,v));\n  // Auto-attract / attach when near yellow ring\n  if(!att){\n    if(gap()>4)auto=true;\n    if(auto&&gap()<1.9&&Math.abs(v)<4.5){act.attach();buttons()}\n  }\n  const want=S.set.wheel&&wv?wv:(keys.right?1:0)-(keys.left?1:0);\n  steer+=(want-steer)*Math.min(1,dt*8);\n  h-=steer*tr[4]*(1+S.up.steer*.1)*S.set.sens*Math.max(-1,Math.min(1,v/3))*dt;\n  x+=Math.sin(h)*v*dt;z+=Math.cos(h)*v*dt;\n  const lim=N/2+9;\n  if(Math.abs(x)>lim||Math.abs(z)>lim){x=Math.max(-lim,Math.min(lim,x));z=Math.max(-lim,Math.min(lim,z));v=0}\n  for(const[ox,oz,r]of obstacles){\n    const dx=x-ox,dz=z-oz,d=Math.hypot(dx,dz);\n    if(d<r+1.2&&d>0){x=ox+dx/d*(r+1.2);z=oz+dz/d*(r+1.2);v*=-.2}\n  }\n  if(on){\n    time+=dt;\n    if(Math.random()<(keys.gas?.45:.15))emitSmoke();\n  }\n  S.m[2]+=Math.abs(v)*dt;\n  if(low&&Math.abs(v)>.3){cultivate();if(Math.random()<.65)puff()}\n  if(!over){\n    if(done/total*100>=target())finish();\n    else if(limit()&&time>limit())fail();\n  }\n}\n\nfunction finish(){\n  over=true;\n  const t=limit(),stars=!t?3:time<t*.6?3:time<t*.8?2:1;\n  const coins=80+L*20+stars*30,xp=60+L*8;\n  S.coins+=coins;S.xp+=xp;\n  S.stars[L]=Math.max(stars,S.stars[L]||0);\n  S.unlock=Math.max(S.unlock,Math.min(30,L+1));\n  S.m[1]++;save();\n  show(`<h1>Field Complete!</h1><h2>${'\u2b50'.repeat(stars)}</h2><p>+${coins} coins &amp; +${xp} XP</p>`,\n    [...(L<30?[['Next Field',()=>play(L+1)]]:[]),['Replay',()=>play(L)],['Menu',menu]]);\n}\nfunction fail(){\n  over=true;save();\n  show('<h1>Time\u2019s Up!</h1><p>Lift the plough on turns and keep your lines straight.</p>',[['Try Again',()=>play(L)],['Menu',menu]]);\n}\n\n/* Menus & Settings */\nfunction btn(t,f,dis){const b=document.createElement('button');b.textContent=t;b.disabled=!!dis;b.onclick=f;return b}\nfunction show(html,list=[]){\n  paused=true;clearKeys();$('#ov').style.display='block';$('#box').innerHTML=html;\n  const d=document.createElement('div');d.className='tabs';\n  list.forEach(a=>d.append(btn(...a)));$('#box').append(d);\n}\nfunction close(){paused=false;$('#ov').style.display='none';buttons()}\nfunction play(n){build(n);close()}\nfunction row(label,text,fn,dis){\n  const d=document.createElement('div');d.className='item';\n  d.innerHTML=`<b>${label}</b>`;d.append(btn(text,fn,dis));$('#box').append(d);\n}\nfunction buy(cost,fn){if(S.coins<cost)return false;S.coins-=cost;fn();save();return true}\n\nfunction menu(tab='Fields'){\n  daily();save();\n  show(`<h1>Tractor Plowing Master</h1><p>\ud83e\ude99 ${Math.floor(S.coins)} &nbsp; Player Level ${plv()} (${S.xp%300}/300 XP)</p>`,\n    [['\u25b6 Resume',close,over],...['Fields','Tractors','Equipment','Upgrades','Missions','Settings','Help'].map(t=>[t,()=>menu(t)])]);\n  const again=()=>menu(tab);\n  if(tab=='Fields'){\n    const d=document.createElement('div');d.className='grid';$('#box').append(d);\n    for(let i=1;i<=30;i++)d.append(btn(`${i>S.unlock?'\ud83d\udd12':i+'.'} ${NAMES[i<6?i-1:(i-1)%5]} ${'\u2605'.repeat(S.stars[i]||0)}`,()=>play(i),i>S.unlock));\n  }\n  if(tab=='Tractors'||tab=='Equipment'){\n    const isT=tab=='Tractors',list=isT?TR:EQ,own=isT?S.trs:S.eqs,key=isT?'tr':'eq';\n    list.forEach((it,i)=>{\n      const price=isT?it[2]:it[1],has=own.includes(i);\n      row(`${it[0]}<br><small>${isT?'Speed '+it[3]+', turning '+it[4]:'Width '+it[2]+' m, pace '+Math.round(it[3]*100)+'%'}</small>`,\n        S[key]==i?'\u2714 In use':has?'Use':'\ud83e\ude99 '+price,\n        ()=>{const use=()=>{S[key]=i;save();makeTractor();buttons();again()};if(has)use();else if(buy(price,()=>own.push(i)))use()},\n        S[key]==i||(!has&&S.coins<price));\n    });\n  }\n  if(tab=='Upgrades'){\n    for(const k in UP){\n      const l=S.up[k],c=200*(l+1);\n      row(`${UP[k]}<br><small>Level ${l}/5</small>`,l>4?'Max':'\ud83e\ude99 '+c,()=>{buy(c,()=>S.up[k]++);makeTractor();buttons();again()},l>4||S.coins<c);\n    }\n    row('Canopy colour<br><small>'+['White','Yellow','Pink','Teal','Black'][S.roof]+'</small>','Change',()=>{S.roof=(S.roof+1)%5;save();makeTractor();buttons();again()});\n  }\n  if(tab=='Missions'){\n    MIS.forEach(([n,goal,pay],i)=>row(`${n}<br><small>${Math.min(goal,Math.floor(S.m[i]))}/${goal}, reward ${pay} coins</small>`,\n      S.claimed[i]?'Claimed':'Claim',()=>{S.coins+=pay;S.claimed[i]=1;save();again()},S.claimed[i]||S.m[i]<goal));\n  }\n  if(tab=='Settings'){\n    const set=(label,key,vals,names)=>row(label,names[vals.indexOf(S.set[key])],()=>{\n      S.set[key]=vals[(vals.indexOf(S.set[key])+1)%vals.length];save();apply();again();\n    });\n    set('Steering control','wheel',[1,0],['Steering wheel','Arrow buttons']);\n    set('Steering sensitivity','sens',[.7,1,1.4],['Low','Normal','High']);\n    set('Touch control size','size',[.8,1,1.2],['Small','Normal','Large']);\n    set('Music','music',[1,0],['On','Off']);\n    set('Engine sound','sfx',[1,0],['On','Off']);\n    set('Volume','vol',[.3,.6,1],['Low','Medium','High']);\n  }\n  if(tab=='Help'){\n    $('#box').insertAdjacentHTML('beforeend',\n      '<p style=\"line-height:1.7\">1. Press <b>Start</b> (or <b>E</b>) to turn on the engine.<br>2. Drive near the yellow ring; the plough auto-attaches (or press <b>Attach / H</b>).<br>3. Drive into the field and lower the plough (<b>P</b>).<br><br>Controls: <b>ACCEL / W / \u2191</b>, <b>BRAKE / S / \u2193 / Space</b>, <b>F / N / R</b> gears, <b>Wheel / A D / \u2190 \u2192</b> steer, <b>C</b> camera, <b>Esc</b> menu.</p>');\n  }\n}\n$('#menuBtn').onclick=e=>{e.currentTarget.blur();menu()};\n\n/* Main Render Loop */\nlet prev=0;\nfunction loop(ms){\n  requestAnimationFrame(loop);\n  const dt=Math.min((ms-prev)/1000,.05);prev=ms;frame++;\n  if(!paused){update(dt);msgT-=dt;if(msgT<=0)$('#msg').textContent=''}\n  const s=Math.sin(h),c=Math.cos(h),bump=L>=3&&Math.abs(v)>.5?Math.sin(ms/60)*.035:0;\n  tractor.position.set(x,bump,z);tractor.rotation.y=h;\n  if(!paused){\n    wheels.forEach(([w,r])=>w.rotation.x+=v*dt/r);\n    tines.forEach(t=>{if(low)t.rotation.x+=v*dt*2});\n    impl.position.y+=((low?-.12:att?.55:-.05)-impl.position.y)*Math.min(1,dt*6);\n    dust.forEach(d=>{if(d.life>0){d.life-=dt;d.m.position.y+=dt*1.2;d.m.scale.setScalar(2-d.life);d.m.visible=d.life>0}});\n    smoke.forEach(d=>{if(d.life>0){d.life-=dt*.9;d.m.position.y+=dt*2.4;d.m.position.x+=dt*.5;d.m.scale.setScalar(1.8-d.life*.8);d.m.visible=d.life>0}});\n    clouds.forEach(g=>{g.position.x+=dt;if(g.position.x>120)g.position.x=-120});\n    others.forEach((g,i)=>{g.position.x=((ms/1000*(i?3:4.5)+i*70)%180)-90});\n  }\n  impl.position.x=att?x:px;impl.position.z=att?z:pz;impl.rotation.y=att?h:ph;\n  ring.visible=!att;\n  ring.position.set(px-Math.sin(ph)*2.6,.25,pz-Math.cos(ph)*2.6);\n  ring.scale.setScalar(1+Math.sin(ms/200)*.14);\n  if(eg){\n    eg.gain.value=on&&S.set.sfx&&!paused?S.set.vol*(.12+.04*Math.sin(ms/28)):0;\n    eng.frequency.value=38+Math.abs(v)*7+(keys.gas&&on?14:0);\n  }\n  fronts.forEach(f=>f.rotation.y=-steer*.5);\n  cam.up.set(0,1,0);\n  if(view==0){cam.position.lerp(new THREE.Vector3(x-s*11,7,z-c*11),Math.min(1,dt*5));cam.lookAt(x+s*2,1,z+c*2)}\n  else if(view==1){cam.up.set(s,0,c);cam.position.set(x,30,z);cam.lookAt(x,0,z)}\n  else{const k=TR[S.tr][5];cam.position.set(x-s*.5*k,2.9*k,z-c*.5*k);cam.lookAt(x+s*8,1.2,z+c*8)}\n  sun.position.set(x+18,30,z+12);sun.target.position.set(x,0,z);\n  if(dirty&&frame%3==0){map.needsUpdate=true;dirty=false}\n  if(frame%8==0){\n    $('#info').innerHTML=`\ud83e\ude99 ${Math.floor(S.coins)}<br>Field ${L}/30<br>${Math.round(Math.abs(v)*3)} km/h`;\n    const pc=Math.floor(done/total*100),t=limit();\n    $('#prog').innerHTML=`Ploughed ${pc}% of ${target()}%<br>${t?'\u23f1 '+Math.max(0,Math.ceil(t-time))+'s left':'No time limit'}`;\n    $('#fill').style.width=Math.min(100,pc/target()*100)+'%';\n  }\n  ren.render(scene,cam);\n}\ndaily();apply();build(S.unlock);menu();requestAnimationFrame(loop);\n<\/script>\n</body>\n</html>",
  "harvester3DFrame": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<title>Harvester 3D \u2014 Ultra Realistic Farming Simulator</title>\n<style>\n*{box-sizing:border-box;margin:0;padding:0;user-select:none;-webkit-user-select:none;touch-action:manipulation}\nbody{overflow:hidden;font-family:\"Segoe UI\",system-ui,sans-serif;background:#8ec5e8;color:#fff}\ncanvas{display:block;width:100vw;height:100vh}\n\n/* Exact Reference HUD Layout */\n#hud-tl{position:fixed;top:12px;left:12px;z-index:10;display:flex;flex-direction:column;gap:6px;pointer-events:none}\n.hud-pill{background:rgba(20,24,18,0.68);border:1.5px solid rgba(255,255,255,0.25);border-radius:6px;padding:4px 12px 4px 8px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:17px;letter-spacing:.5px;backdrop-filter:blur(4px);min-width:118px;box-shadow:0 2px 8px rgba(0,0,0,0.35)}\n.coin-icon{width:20px;height:20px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff27a,#f4b400 65%,#b37400);border:1.5px solid #ffeb99;display:inline-block;flex-shrink:0}\n\n/* Left Horn Button (Exact Reference Circle) */\n.icon-btn{position:fixed;border-radius:50%;background:rgba(30,32,26,0.62);border:2px solid rgba(255,255,255,0.88);display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:15;box-shadow:0 3px 10px rgba(0,0,0,0.4);backdrop-filter:blur(3px);touch-action:none;transition:transform .08s,background .12s;padding:0;color:#fff}\n.icon-btn:active,.icon-btn.active{transform:scale(0.92);background:rgba(76,175,53,0.75)}\n.icon-btn svg{width:58%;height:58%;fill:#fff;stroke:#fff}\n\n#btn-horn{top:108px;left:18px;width:54px;height:54px}\n\n/* Top-Right Cluster (Exact Reference Positions) */\n#btn-pause{top:12px;right:148px;width:52px;height:52px}\n#btn-light{top:12px;right:88px;width:52px;height:52px}\n#btn-cam{top:12px;right:26px;width:52px;height:52px}\n#btn-reset{top:72px;right:88px;width:52px;height:52px}\n#btn-mode{top:72px;right:26px;width:52px;height:52px}\n#btn-harvest{top:198px;right:18px;width:auto;min-width:118px;height:48px;border-radius:24px;padding:0 14px;gap:8px;font-size:13px;font-weight:800;letter-spacing:.4px;background:rgba(30,32,26,0.78);border:2px solid rgba(255,255,255,0.75);box-shadow:0 4px 14px rgba(0,0,0,0.45)}\n#btn-harvest.active{background:linear-gradient(135deg,#2e7d32,#4caf50);border-color:#c8e6c9;box-shadow:0 0 18px rgba(76,175,80,0.75)}\n#btn-harvest svg{width:22px;height:22px;flex-shrink:0}\n#btn-harvest.active svg{animation:spinBlade 1.1s linear infinite}\n#btn-load{top:136px;right:18px;width:auto;min-width:136px;height:48px;border-radius:24px;padding:0 16px;gap:8px;font-size:13px;font-weight:800;letter-spacing:.5px;background:linear-gradient(135deg,#e6a100,#ffca28);color:#1f1600;border:2px solid #fff3c4;box-shadow:0 0 18px rgba(255,202,40,0.75);display:none}\n#btn-load.show{display:flex}\n#btn-load.loading{background:linear-gradient(135deg,#2e7d32,#66bb6a);color:#fff;border-color:#c8e6c9}\n@media(max-width:600px){#btn-load{top:120px;right:12px;height:40px !important;width:auto !important;min-width:118px;font-size:11px;padding:0 10px}}\n@keyframes spinBlade{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}\n\n/* Left Bottom Steering Wheel (Exact Reference Chrome 3-Spoke) */\n#steer-wrap{position:fixed;left:22px;bottom:22px;width:168px;height:168px;z-index:15;touch-action:none}\n#wheel{width:100%;height:100%;cursor:grab;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.55));transform-origin:center center}\n#steer-btns{display:none;position:fixed;left:20px;bottom:34px;gap:14px;z-index:15}\n.dir-btn{width:72px;height:72px;border-radius:50%;background:rgba(30,32,26,0.72);border:2.5px solid rgba(255,255,255,0.88);color:#fff;font-size:28px;font-weight:bold;display:flex;align-items:center;justify-content:center;touch-action:none}\n\n/* Right Bottom Pedals (Exact Reference Metallic Brake + Accelerator) */\n#pedals-wrap{position:fixed;right:20px;bottom:16px;display:flex;align-items:flex-end;gap:16px;z-index:15}\n.pedal{cursor:pointer;touch-action:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.5));transition:transform .07s,filter .1s}\n.pedal.pressed{transform:translateY(5px) scale(0.96);filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5)) brightness(1.18)}\n#pedal-brake{width:68px;height:72px}\n#pedal-gas{width:64px;height:142px}\n\n/* Compact Gear / Status Badge */\n#status-bar{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:rgba(20,24,18,0.68);border:1.5px solid rgba(255,255,255,0.28);border-radius:20px;padding:5px 14px;font-size:13px;font-weight:600;display:flex;align-items:center;gap:10px;z-index:10;backdrop-filter:blur(4px);white-space:nowrap}\n#grain-fill-wrap{width:74px;height:8px;background:rgba(255,255,255,0.2);border-radius:4px;overflow:hidden}\n#grain-fill{height:100%;width:0%;background:linear-gradient(90deg,#ffd54f,#ff9800);transition:width .15s}\n#gear-btn{background:rgba(255,197,61,0.92);color:#2b1a04;border:none;border-radius:6px;padding:2px 8px;font-weight:800;font-size:12px;cursor:pointer}\n#toast{position:fixed;bottom:195px;left:50%;transform:translateX(-50%);background:rgba(15,20,12,0.85);color:#ffe885;padding:7px 16px;border-radius:20px;font-size:13px;font-weight:600;z-index:12;pointer-events:none;opacity:0;transition:opacity .25s;border:1px solid rgba(255,232,133,0.4);text-align:center}\n#toast.show{opacity:1}\n\n/* Overlays: Main Menu, Pause, Stages, Settings, Shop */\n.overlay{position:fixed;inset:0;background:rgba(12,18,10,0.82);backdrop-filter:blur(6px);z-index:30;display:none;align-items:center;justify-content:center;padding:14px;overflow-y:auto}\n.overlay.open{display:flex}\n.panel{background:linear-gradient(160deg,#232c1d,#181f14);border:2px solid #8fa864;border-radius:18px;width:100%;max-width:720px;max-height:92vh;overflow-y:auto;padding:22px;box-shadow:0 18px 48px rgba(0,0,0,0.65);color:#f4f7ee}\n.panel h1{font-size:clamp(22px,5vw,32px);color:#ffd54f;text-align:center;margin-bottom:4px}\n.panel h2{font-size:18px;color:#aed581;margin:14px 0 8px;border-bottom:1px solid rgba(174,213,129,0.28);padding-bottom:4px}\n.panel p.sub{text-align:center;color:#cdd8bf;font-size:13px;margin-bottom:14px}\n.menu-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:12px 0}\n.btn{background:#4f8a28;color:#fff;border:none;border-radius:10px;padding:11px 16px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 3px 0 #2f5516;transition:transform .08s,background .12s;display:inline-flex;align-items:center;justify-content:center;gap:6px}\n.btn:hover{background:#5fa332}\n.btn:active{transform:translateY(2px);box-shadow:0 1px 0 #2f5516}\n.btn.gold{background:#e0a81c;color:#1e1604;box-shadow:0 3px 0 #946d0c}\n.btn.red{background:#b83b2e;box-shadow:0 3px 0 #752219}\n.btn.gray{background:#495243;box-shadow:0 3px 0 #2b3127}\n.btn:disabled{opacity:.45;cursor:not-allowed}\n\n.set-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 6px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:14px}\n.set-row label{flex:1;color:#e6eddc;font-weight:500}\n.set-ctrl{display:flex;align-items:center;gap:8px}\n.set-ctrl input[type=range]{width:130px;accent-color:#ffd54f}\n.set-ctrl select,.set-ctrl button.tog{background:#2d3826;color:#fff;border:1px solid #6b8052;border-radius:7px;padding:5px 10px;font-size:13px;font-weight:600;cursor:pointer}\n.set-ctrl button.tog.on{background:#4f8a28;border-color:#9ccc65}\n.val-badge{min-width:38px;text-align:right;font-size:12px;color:#ffd54f;font-weight:700}\n\n.shop-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:10px 0}\n.shop-card{background:rgba(255,255,255,0.06);border:1px solid rgba(174,213,129,0.28);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px}\n.shop-card b{color:#ffd54f;font-size:15px}\n.shop-card small{color:#c5d1b6;font-size:12px;line-height:1.4}\n\n@media(max-width:600px){\n  #steer-wrap{width:132px;height:132px;left:12px;bottom:14px}\n  #pedals-wrap{right:10px;bottom:12px;gap:10px}\n  #pedal-brake{width:56px;height:60px}\n  #pedal-gas{width:54px;height:118px}\n  .icon-btn{width:46px !important;height:46px !important}\n  #btn-pause{right:118px}#btn-light{right:66px}#btn-cam{right:14px}\n  #btn-reset{top:66px;right:66px}#btn-mode{top:66px;right:14px}\n  #btn-harvest{top:172px;right:12px;height:40px !important;width:auto !important;min-width:104px;font-size:11px;padding:0 10px}\n  #status-bar{display:none}\n}\n</style>\n</head>\n<body>\n\n\n<div id=\"hud-tl\">\n <div class=\"hud-pill\"><span class=\"coin-icon\"></span><span id=\"coin-txt\">4620</span></div>\n <div class=\"hud-pill\">\n <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\"><circle cx=\"12\" cy=\"13\" r=\"8\"/><path d=\"M12 9v4l2.5 2M9 2h6M12 2v3\"/></svg>\n <span id=\"time-txt\">00:00</span>\n </div>\n</div>\n\n\n<div id=\"status-bar\">\n <span id=\"stage-txt\">Stage 1: Wheat</span>\n <span style=\"opacity:.5\">|</span>\n <span id=\"veh-txt\">Combine</span>\n <div style=\"display:flex;align-items:center;gap:5px\"><span id=\"crop-ico\">\ud83c\udf3e</span><div id=\"grain-fill-wrap\"><div id=\"grain-fill\"></div></div><span id=\"grain-txt\">0%</span></div>\n <span id=\"spd-txt\">0 km/h</span>\n <button id=\"gear-btn\" title=\"Shift Gear (F/N/R)\">F</button>\n</div>\n\n\n<button class=\"icon-btn\" id=\"btn-horn\" title=\"Horn (H)\">\n <svg viewBox=\"0 0 24 24\"><path d=\"M3 10v4h4l5 4V6L7 10H3zm13.5 2c0-1.8-1-3.3-2.5-4v8c1.5-.7 2.5-2.2 2.5-4zM14 3.2v2.1c2.9.9 5 3.5 5 6.7s-2.1 5.8-5 6.7v2.1c4-.9 7-4.5 7-8.8s-3-7.9-7-8.8z\"/></svg>\n</button>\n\n\n<button class=\"icon-btn\" id=\"btn-pause\" title=\"Pause / Menu (Esc)\">\n <svg viewBox=\"0 0 24 24\"><rect x=\"6\" y=\"5\" width=\"4\" height=\"14\" rx=\"1\"/><rect x=\"14\" y=\"5\" width=\"4\" height=\"14\" rx=\"1\"/></svg>\n</button>\n<button class=\"icon-btn\" id=\"btn-light\" title=\"Headlights / Day-Night (L)\">\n <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M15 4l5 5-8 8-5-5 8-8z\" fill=\"#fff\"/><path d=\"M7 12l-3 3 5 5 3-3M18 3l3 3\"/></svg>\n</button>\n<button class=\"icon-btn\" id=\"btn-cam\" title=\"Camera View (C)\">\n <svg viewBox=\"0 0 24 24\"><path d=\"M4 7h3l2-2h6l2 2h3a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2zm8 3a4 4 0 100 8 4 4 0 000-8z\"/></svg>\n</button>\n<button class=\"icon-btn\" id=\"btn-reset\" title=\"Reset Position (Backspace)\">\n <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/></svg>\n</button>\n<button class=\"icon-btn\" id=\"btn-mode\" title=\"Switch Vehicle (V)\">\n <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke-width=\"2.2\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><path d=\"M12 14.5V21M3.5 10.5l6.5 1.5M20.5 10.5l-6.5 1.5\"/></svg>\n</button>\n<button class=\"icon-btn active\" id=\"btn-harvest\" title=\"Toggle Cutter Blade (E)\">\n <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"3\" fill=\"currentColor\"/><path d=\"M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.5 3.5M15.6 15.6l3.5 3.5M4.9 19.1l3.5-3.5M15.6 8.4l3.5-3.5\"/></svg>\n <span id=\"cutter-lbl\">CUTTER ON</span>\n</button>\n<button class=\"icon-btn\" id=\"btn-load\" title=\"Load / Transfer Grain (G)\">\n <span id=\"load-lbl\">\u2b07 LOAD GRAIN</span>\n</button>\n\n\n<div id=\"steer-wrap\">\n <svg id=\"wheel\" viewBox=\"0 0 200 200\">\n <defs>\n <linearGradient id=\"rimG\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n <stop offset=\"0%\" stop-color=\"#3a3a3a\"/><stop offset=\"30%\" stop-color=\"#0a0a0a\"/>\n <stop offset=\"55%\" stop-color=\"#4d4d4d\"/><stop offset=\"85%\" stop-color=\"#111\"/><stop offset=\"100%\" stop-color=\"#333\"/>\n </linearGradient>\n <linearGradient id=\"metalG\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n <stop offset=\"0%\" stop-color=\"#f2f2f2\"/><stop offset=\"45%\" stop-color=\"#a8adb3\"/><stop offset=\"100%\" stop-color=\"#5c6066\"/>\n </linearGradient>\n </defs>\n <path d=\"M88 94 L18 76 L24 98 L82 112 Z\" fill=\"url(#metalG)\" stroke=\"#222\" stroke-width=\"2\"/>\n <path d=\"M112 94 L182 76 L176 98 L118 112 Z\" fill=\"url(#metalG)\" stroke=\"#222\" stroke-width=\"2\"/>\n <path d=\"M86 116 L80 184 L120 184 L114 116 Z\" fill=\"url(#metalG)\" stroke=\"#222\" stroke-width=\"2\"/>\n <circle cx=\"48\" cy=\"91\" r=\"5\" fill=\"#1e2226\"/><circle cx=\"64\" cy=\"96\" r=\"4\" fill=\"#1e2226\"/>\n <circle cx=\"152\" cy=\"91\" r=\"5\" fill=\"#1e2226\"/><circle cx=\"136\" cy=\"96\" r=\"4\" fill=\"#1e2226\"/>\n <circle cx=\"100\" cy=\"150\" r=\"6\" fill=\"#1e2226\"/><circle cx=\"100\" cy=\"168\" r=\"4.5\" fill=\"#1e2226\"/>\n <circle cx=\"100\" cy=\"100\" r=\"88\" fill=\"none\" stroke=\"url(#rimG)\" stroke-width=\"18\"/>\n <circle cx=\"100\" cy=\"100\" r=\"88\" fill=\"none\" stroke=\"#666\" stroke-width=\"1.2\" opacity=\".6\"/>\n <circle cx=\"100\" cy=\"100\" r=\"28\" fill=\"url(#metalG)\" stroke=\"#222\" stroke-width=\"2.5\"/>\n <circle cx=\"100\" cy=\"100\" r=\"20\" fill=\"#1b1e21\"/>\n <rect x=\"89\" y=\"96\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#cfd6de\"/>\n </svg>\n</div>\n<div id=\"steer-btns\">\n <button class=\"dir-btn\" id=\"btn-left\">\u25c0</button>\n <button class=\"dir-btn\" id=\"btn-right\">\u25b6</button>\n</div>\n\n\n<div id=\"pedals-wrap\">\n <svg id=\"pedal-brake\" class=\"pedal\" viewBox=\"0 0 80 86\">\n <rect x=\"4\" y=\"4\" width=\"72\" height=\"78\" rx=\"10\" fill=\"#a8b0b8\" stroke=\"#3c4247\" stroke-width=\"3\"/>\n <rect x=\"10\" y=\"10\" width=\"60\" height=\"66\" rx=\"6\" fill=\"#cfd6dc\"/>\n <g fill=\"#5b636b\">\n <rect x=\"14\" y=\"15\" width=\"52\" height=\"7\" rx=\"3\"/>\n <rect x=\"14\" y=\"27\" width=\"52\" height=\"7\" rx=\"3\"/>\n <rect x=\"14\" y=\"39\" width=\"52\" height=\"7\" rx=\"3\"/>\n <rect x=\"14\" y=\"51\" width=\"52\" height=\"7\" rx=\"3\"/>\n <rect x=\"14\" y=\"63\" width=\"52\" height=\"7\" rx=\"3\"/>\n </g>\n </svg>\n <svg id=\"pedal-gas\" class=\"pedal\" viewBox=\"0 0 76 168\">\n <rect x=\"4\" y=\"4\" width=\"68\" height=\"160\" rx=\"12\" fill=\"#a8b0b8\" stroke=\"#3c4247\" stroke-width=\"3\"/>\n <rect x=\"10\" y=\"10\" width=\"56\" height=\"148\" rx=\"8\" fill=\"#d3dae0\"/>\n <g fill=\"#5b636b\">\n <rect x=\"16\" y=\"18\" width=\"44\" height=\"7\" rx=\"3\"/><rect x=\"16\" y=\"32\" width=\"44\" height=\"7\" rx=\"3\"/>\n <rect x=\"16\" y=\"46\" width=\"44\" height=\"7\" rx=\"3\"/><rect x=\"16\" y=\"60\" width=\"44\" height=\"7\" rx=\"3\"/>\n <rect x=\"16\" y=\"74\" width=\"44\" height=\"7\" rx=\"3\"/><rect x=\"16\" y=\"88\" width=\"44\" height=\"7\" rx=\"3\"/>\n <rect x=\"16\" y=\"102\" width=\"44\" height=\"7\" rx=\"3\"/><rect x=\"16\" y=\"116\" width=\"44\" height=\"7\" rx=\"3\"/>\n <rect x=\"16\" y=\"130\" width=\"44\" height=\"7\" rx=\"3\"/><rect x=\"16\" y=\"144\" width=\"44\" height=\"7\" rx=\"3\"/>\n </g>\n </svg>\n</div>\n\n<div id=\"toast\"></div>\n\n\n<div class=\"overlay open\" id=\"ov-menu\">\n <div class=\"panel\">\n <h1>\ud83d\ude9c Harvester 3D</h1>\n <p class=\"sub\">Ultra Realistic 3D Crops \u2022 Live Falling Grain Stream \u2022 Diesel Exhaust &amp; Night Lights</p>\n <div style=\"text-align:center;margin-bottom:10px;font-weight:700;color:#ffe082\">\n \ud83e\ude99 <span id=\"menu-coins\">4620</span> &nbsp;|&nbsp; Current: <span id=\"menu-lvl\">Stage 1 (Wheat)</span>\n </div>\n <div class=\"menu-btns\">\n <button class=\"btn gold\" onclick=\"startGame()\">\u25b6 Play / Resume</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-stages')\">\ud83d\uddfa Stages &amp; Crops</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-shop')\">\ud83d\ude9c Garage &amp; Shop</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-settings')\">\u2699 Settings</button>\n </div>\n <h2>How to Play</h2>\n <p style=\"font-size:13px;color:#cdd8bf;line-height:1.6\">\n 1. Drive the <b>Ultra-Realistic Combine Harvester</b> through the crop field to cut &amp; fill the grain tank.<br>\n 2. Bring the Combine near the <b>Tractor &amp; Trolley</b> \u2014 watch the <b>real-time falling grain stream</b> pour from the auger pipe right into the trolley!<br>\n 3. Switch to Tractor (<b>V</b> or top-right wheel icon) and drive to the <b>Village Silo</b> (yellow ring) to unload and earn coins.<br>\n 4. Unlock <b>5 Stages</b> with different crops: Wheat, Corn/Maize, Rice/Paddy, Mustard, and Sunflower.\n </p>\n </div>\n</div>\n\n\n<div class=\"overlay\" id=\"ov-stages\">\n <div class=\"panel\">\n <h1>\ud83d\uddfa Stages &amp; Crops</h1>\n <p class=\"sub\">Har stage mein alag crop aur zyada reward milta hai!</p>\n <div class=\"shop-grid\" id=\"stages-list\"></div>\n <div class=\"menu-btns\" style=\"margin-top:14px\">\n <button class=\"btn gold\" onclick=\"resumeGame()\">\u25c0 Back to Game</button>\n <button class=\"btn gray\" onclick=\"openOverlay('ov-menu')\">\ud83c\udfe0 Main Menu</button>\n </div>\n </div>\n</div>\n\n\n<div class=\"overlay\" id=\"ov-pause\">\n <div class=\"panel\" style=\"max-width:440px\">\n <h1>\u23f8 Paused</h1>\n <p class=\"sub\">Harvested: <span id=\"p-harv\">0%</span> | Tank: <span id=\"p-grain\">0%</span></p>\n <div class=\"menu-btns\">\n <button class=\"btn gold\" onclick=\"resumeGame()\">\u25b6 Resume</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-stages')\">\ud83d\uddfa Stages</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-settings')\">\u2699 Settings</button>\n <button class=\"btn\" onclick=\"openOverlay('ov-shop')\">\ud83d\ude9c Shop</button>\n <button class=\"btn red\" onclick=\"restartMission()\">\u21bb Restart</button>\n <button class=\"btn gray\" onclick=\"openOverlay('ov-menu')\">\ud83c\udfe0 Main Menu</button>\n </div>\n </div>\n</div>\n\n\n<div class=\"overlay\" id=\"ov-shop\">\n <div class=\"panel\">\n <h1>\ud83d\ude9c Garage &amp; Upgrades</h1>\n <p class=\"sub\">Coins: <b style=\"color:#ffd54f\" id=\"shop-coins\">4620</b></p>\n <h2>\ud83d\ude9c New Harvesters</h2>\n <div class=\"shop-grid\" id=\"harv-items\"></div>\n <h2>\u2699 Performance Upgrades</h2>\n <div class=\"shop-grid\" id=\"shop-items\"></div>\n <div class=\"menu-btns\" style=\"margin-top:14px\">\n <button class=\"btn gold\" onclick=\"resumeGame()\">\u25c0 Back to Game</button>\n <button class=\"btn gray\" onclick=\"openOverlay('ov-menu')\">\ud83c\udfe0 Main Menu</button>\n </div>\n </div>\n</div>\n\n\n<div class=\"overlay\" id=\"ov-settings\">\n <div class=\"panel\">\n <h1>\u2699 Settings</h1>\n <p class=\"sub\">All changes apply immediately and save automatically.</p>\n\n <h2>A. Touch Controls</h2>\n <div class=\"set-row\"><label>Touch Controls</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-touch\" onclick=\"toggleSet('touch')\">ON</button></div></div>\n <div class=\"set-row\"><label>Steering Mode</label><div class=\"set-ctrl\"><select id=\"s-steerMode\" onchange=\"updateSet('steerMode',this.value)\"><option value=\"wheel\">Steering Wheel</option><option value=\"buttons\">Left/Right Buttons</option></select></div></div>\n <div class=\"set-row\"><label>Left/Right Steering Sensitivity</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-steerSens\" min=\"0.4\" max=\"2.0\" step=\"0.1\" oninput=\"updateSet('steerSens',+this.value)\"><span class=\"val-badge\" id=\"v-steerSens\">1.0</span></div></div>\n <div class=\"set-row\"><label>Accelerator &amp; Brake Size</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-pedalSize\" min=\"0.7\" max=\"1.4\" step=\"0.05\" oninput=\"updateSet('pedalSize',+this.value)\"><span class=\"val-badge\" id=\"v-pedalSize\">100%</span></div></div>\n <div class=\"set-row\"><label>Control Button Opacity</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-btnOpacity\" min=\"0.25\" max=\"1.0\" step=\"0.05\" oninput=\"updateSet('btnOpacity',+this.value)\"><span class=\"val-badge\" id=\"v-btnOpacity\">100%</span></div></div>\n <div class=\"set-row\"><label>Control Vertical Position Offset</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-posOffset\" min=\"0\" max=\"60\" step=\"2\" oninput=\"updateSet('posOffset',+this.value)\"><span class=\"val-badge\" id=\"v-posOffset\">0px</span></div></div>\n <div class=\"set-row\"><label>Reset Controls Only</label><div class=\"set-ctrl\"><button class=\"btn gray\" style=\"padding:5px 10px;font-size:12px\" onclick=\"resetControls()\">Reset Controls</button></div></div>\n\n <h2>B. Graphics Settings</h2>\n <div class=\"set-row\"><label>Graphics Quality</label><div class=\"set-ctrl\"><select id=\"s-graphics\" onchange=\"updateSet('graphics',this.value)\"><option value=\"low\">Low</option><option value=\"medium\">Medium</option><option value=\"high\">High</option><option value=\"ultra\">Ultra</option></select></div></div>\n <div class=\"set-row\"><label>Shadows</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-shadows\" onclick=\"toggleSet('shadows')\">ON</button></div></div>\n <div class=\"set-row\"><label>Draw Distance</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-drawDist\" min=\"60\" max=\"240\" step=\"10\" oninput=\"updateSet('drawDist',+this.value)\"><span class=\"val-badge\" id=\"v-drawDist\">150m</span></div></div>\n <div class=\"set-row\"><label>Performance Mode</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-perf\" onclick=\"toggleSet('perf')\">OFF</button></div></div>\n\n <h2>C. Camera Settings</h2>\n <div class=\"set-row\"><label>Camera View</label><div class=\"set-ctrl\"><select id=\"s-camMode\" onchange=\"updateSet('camMode',+this.value)\"><option value=\"0\">Third-Person</option><option value=\"1\">First-Person (Cab)</option><option value=\"2\">Top Camera</option></select></div></div>\n <div class=\"set-row\"><label>Camera Sensitivity</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-camSens\" min=\"0.2\" max=\"1.5\" step=\"0.1\" oninput=\"updateSet('camSens',+this.value)\"><span class=\"val-badge\" id=\"v-camSens\">0.6</span></div></div>\n <div class=\"set-row\"><label>Camera Distance</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-camDist\" min=\"8\" max=\"24\" step=\"1\" oninput=\"updateSet('camDist',+this.value)\"><span class=\"val-badge\" id=\"v-camDist\">13m</span></div></div>\n\n <h2>D. Audio Settings</h2>\n <div class=\"set-row\"><label>Master Volume</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-masterVol\" min=\"0\" max=\"1\" step=\"0.05\" oninput=\"updateSet('masterVol',+this.value)\"><span class=\"val-badge\" id=\"v-masterVol\">80%</span></div></div>\n <div class=\"set-row\"><label>Engine Sound Volume</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-engineVol\" min=\"0\" max=\"1\" step=\"0.05\" oninput=\"updateSet('engineVol',+this.value)\"><span class=\"val-badge\" id=\"v-engineVol\">70%</span></div></div>\n <div class=\"set-row\"><label>Environment Sound Volume</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-envVol\" min=\"0\" max=\"1\" step=\"0.05\" oninput=\"updateSet('envVol',+this.value)\"><span class=\"val-badge\" id=\"v-envVol\">50%</span></div></div>\n <div class=\"set-row\"><label>Background Music</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-music\" onclick=\"toggleSet('music')\">ON</button></div></div>\n\n <h2>E. Gameplay Settings</h2>\n <div class=\"set-row\"><label>Steering Responsiveness</label><div class=\"set-ctrl\"><input type=\"range\" id=\"s-gameSteer\" min=\"0.5\" max=\"1.8\" step=\"0.1\" oninput=\"updateSet('gameSteer',+this.value)\"><span class=\"val-badge\" id=\"v-gameSteer\">1.0</span></div></div>\n <div class=\"set-row\"><label>Driving Assistance</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-assist\" onclick=\"toggleSet('assist')\">ON</button></div></div>\n <div class=\"set-row\"><label>Gear Transmission</label><div class=\"set-ctrl\"><select id=\"s-trans\" onchange=\"updateSet('trans',this.value)\"><option value=\"auto\">Automatic</option><option value=\"manual\">Manual (F/N/R)</option></select></div></div>\n <div class=\"set-row\"><label>Vibration (Mobile)</label><div class=\"set-ctrl\"><button class=\"tog\" id=\"s-vibe\" onclick=\"toggleSet('vibe')\">ON</button></div></div>\n\n <h2>F. Actions</h2>\n <div class=\"menu-btns\">\n <button class=\"btn gold\" onclick=\"saveSettingsManual()\">\ud83d\udcbe Save Settings</button>\n <button class=\"btn red\" onclick=\"resetAllSettings()\">\u21bb Reset All</button>\n <button class=\"btn\" onclick=\"resumeGame()\">\u25c0 Back to Game</button>\n <button class=\"btn gray\" onclick=\"openOverlay('ov-menu')\">\ud83c\udfe0 Main Menu</button>\n </div>\n </div>\n</div>\n\n<script src=\"https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js\"><\/script>\n<script>\nconst $=id=>document.getElementById(id);\n\n/* Stages & Crop Varieties */\nconst STAGES=[\n  {id:1,name:'Wheat (Gehun)',icon:'\ud83c\udf3e',color:0xe0b938,stubble:'#c49f54',grainColor:0xe6be3c,height:1.55,radius:0.28,value:18,targetPct:80},\n  {id:2,name:'Corn (Makka)',icon:'\ud83c\udf3d',color:0x6db33f,stubble:'#8f7a44',grainColor:0xf2c922,height:2.25,radius:0.32,value:24,targetPct:80},\n  {id:3,name:'Rice / Paddy (Dhaan)',icon:'\ud83c\udf5a',color:0x9fc23c,stubble:'#7d8f40',grainColor:0xf5ebd0,height:1.35,radius:0.26,value:28,targetPct:82},\n  {id:4,name:'Mustard (Sarso)',icon:'\ud83c\udf3c',color:0xf0d01a,stubble:'#9c8f42',grainColor:0x4a3b20,height:1.7,radius:0.3,value:32,targetPct:82},\n  {id:5,name:'Sunflower (Surajmukhi)',icon:'\ud83c\udf3b',color:0xf5a623,stubble:'#8a763a',grainColor:0x2b241d,height:2.4,radius:0.38,value:40,targetPct:85}\n];\n\n/* Persistent Settings & Game Progress */\nconst DEFAULT_SET={\n  touch:true,steerMode:'wheel',steerSens:1.0,pedalSize:1.0,btnOpacity:1.0,posOffset:0,\n  graphics:'high',shadows:true,drawDist:150,perf:false,\n  camMode:0,camSens:0.6,camDist:13,\n  masterVol:0.8,engineVol:0.7,envVol:0.5,music:true,\n  gameSteer:1.0,assist:true,trans:'auto',vibe:true\n};\nconst HARVESTERS=[\n  {id:'classic',name:'Green Classic 450',color:0x2b8c26,stripe:0xf7c625,rim:0xf7c625,price:0,speedBonus:0,cutterBonus:0,tankBonus:0,desc:'Balanced starter combine harvester'},\n  {id:'turbo_red',name:'Red Turbo 700',color:0xc92a2a,stripe:0xffffff,rim:0xe9ecef,price:1800,speedBonus:2.2,cutterBonus:0.8,tankBonus:30,desc:'Fast red harvester with wider cutter'},\n  {id:'titan_blue',name:'Blue Titan X9',color:0x1c7ed6,stripe:0xffd43b,rim:0xffd43b,price:3500,speedBonus:3.2,cutterBonus:1.5,tankBonus:80,desc:'Heavy-duty wide-header farm beast'},\n  {id:'gold_pro',name:'Gold Beast PRO',color:0xe6a100,stripe:0x1a1a1a,rim:0xffec99,price:6000,speedBonus:4.8,cutterBonus:2.2,tankBonus:150,desc:'Ultimate gold edition mega harvester'}\n];\nlet SAVE={coins:4620,stage:1,unlocked:5,harv:'classic',ownedHarv:['classic'],up:{engine:0,cutter:0,tank:0,speed:0},set:{...DEFAULT_SET}};\nconst curHarv=()=>HARVESTERS.find(h=>h.id===SAVE.harv)||HARVESTERS[0];\ntry{\n  const raw=JSON.parse(localStorage.getItem('whs3d_v2'));\n  if(raw){SAVE={...SAVE,...raw,ownedHarv:raw.ownedHarv||['classic'],harv:raw.harv||'classic',up:{...SAVE.up,...raw.up},set:{...DEFAULT_SET,...raw.set}}}\n}catch(e){}\nconst persist=()=>{try{localStorage.setItem('whs3d_v2',JSON.stringify(SAVE))}catch(e){}};\nconst S=SAVE.set;\nconst curStage=()=>STAGES[(SAVE.stage-1)%STAGES.length];\n\nlet toastTimer=null;\nfunction toast(msg){\n  const el=$('toast');el.textContent=msg;el.classList.add('show');\n  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);\n}\nfunction vibe(ms=25){if(S.vibe&&navigator.vibrate)try{navigator.vibrate(ms)}catch(e){}}\n\n/* Audio Engine (Web Audio API) */\nlet AC=null,engOsc=null,engGain=null,envGain=null,noteIdx=0;\nfunction initAudio(){\n  if(AC){if(AC.state==='suspended')AC.resume();return}\n  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;\n  AC=new Ctx();\n  engOsc=AC.createOscillator();engOsc.type='sawtooth';\n  const lp=AC.createBiquadFilter();lp.frequency.value=180;\n  engGain=AC.createGain();engGain.gain.value=0;\n  engOsc.connect(lp);lp.connect(engGain);engGain.connect(AC.destination);engOsc.start();\n  const buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);\n  const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*0.15;\n  const noise=AC.createBufferSource();noise.buffer=buf;noise.loop=true;\n  const nlp=AC.createBiquadFilter();nlp.frequency.value=380;\n  envGain=AC.createGain();envGain.gain.value=0;\n  noise.connect(nlp);nlp.connect(envGain);envGain.connect(AC.destination);noise.start();\n  setInterval(()=>{\n    if(!S.music||paused||document.hidden||!AC||AC.state!=='running')return;\n    const notes=[261.6,293.7,329.6,392,440,392,329.6,293.7];\n    const o=AC.createOscillator(),g=AC.createGain();\n    o.type='triangle';o.frequency.value=notes[noteIdx%notes.length];\n    const v=0.04*S.masterVol;\n    g.gain.setValueAtTime(v+0.0001,AC.currentTime);\n    g.gain.exponentialRampToValueAtTime(0.0001,AC.currentTime+0.55);\n    o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+0.56);\n    noteIdx++;\n  },620);\n}\nfunction playHorn(){\n  initAudio();if(!AC)return;\n  [280,350].forEach(f=>{\n    const o=AC.createOscillator(),g=AC.createGain();\n    o.type='sawtooth';o.frequency.value=f;\n    g.gain.setValueAtTime(0.14*S.masterVol,AC.currentTime);\n    g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+0.38);\n    o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+0.4);\n  });\n  vibe(40);toast('\ud83d\udcef Horn!');\n}\nfunction playCoin(){\n  if(!AC)return;\n  const o=AC.createOscillator(),g=AC.createGain();\n  o.type='sine';o.frequency.setValueAtTime(880,AC.currentTime);\n  o.frequency.exponentialRampToValueAtTime(1320,AC.currentTime+0.15);\n  g.gain.setValueAtTime(0.15*S.masterVol,AC.currentTime);\n  g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+0.25);\n  o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+0.26);\n}\naddEventListener('pointerdown',initAudio,{once:true});\naddEventListener('keydown',initAudio,{once:true});\n\n/* Three.js Realistic 3D Scene */\nconst renderer=new THREE.WebGLRenderer({antialias:true});\nrenderer.shadowMap.enabled=true;\nrenderer.shadowMap.type=THREE.PCFSoftShadowMap;\nrenderer.toneMapping=THREE.ACESFilmicToneMapping;\nrenderer.toneMappingExposure=1.08;\ndocument.body.prepend(renderer.domElement);\n\nconst scene=new THREE.Scene();\nscene.background=new THREE.Color(0x8bc9ee);\nscene.fog=new THREE.Fog(0xbadbf0,45,150);\n\nconst camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.2,400);\nfunction onResize(){\n  renderer.setSize(innerWidth,innerHeight);\n  camera.aspect=innerWidth/innerHeight;\n  camera.fov=camera.aspect<1?74:58;\n  camera.updateProjectionMatrix();\n}\naddEventListener('resize',onResize);onResize();\n\nconst hemi=new THREE.HemisphereLight(0xf2f9ff,0x7a6a38,0.88);scene.add(hemi);\nconst sun=new THREE.DirectionalLight(0xfff1c4,1.18);\nsun.castShadow=true;sun.shadow.mapSize.set(2048,2048);\nObject.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:140});\nsun.shadow.bias=-0.0005;\nscene.add(sun,sun.target);\n\nconst matCache={},M=(c,r=.5,m=.2)=>matCache[c+'_'+r+'_'+m]||(matCache[c+'_'+r+'_'+m]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}));\nconst addBox=(w,h,d,c,x,y,z,p=scene,r=.48,m=.2)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M(c,r,m));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};\nconst addCyl=(rt,rb,h,c,x,y,z,p=scene,s=18)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,s),M(c,.45,.25));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o};\n\n/* Ground & Indian Village Roads */\nconst gCanvas=document.createElement('canvas');gCanvas.width=gCanvas.height=256;\nconst gc=gCanvas.getContext('2d');\ngc.fillStyle='#5f9430';gc.fillRect(0,0,256,256);\nfor(let i=0;i<2200;i++){gc.fillStyle=i%2?'#4e7f25':'#72a83e';gc.fillRect(Math.random()*256,Math.random()*256,3,6)}\nconst grassTex=new THREE.CanvasTexture(gCanvas);grassTex.wrapS=grassTex.wrapT=THREE.RepeatWrapping;grassTex.repeat.set(32,32);\nconst ground=new THREE.Mesh(new THREE.PlaneGeometry(340,340),new THREE.MeshStandardMaterial({map:grassTex,roughness:.95}));\nground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);\n\nconst roadMat=M(0xb89668,.95,.05);\nconst road1=new THREE.Mesh(new THREE.PlaneGeometry(240,8),roadMat);road1.rotation.x=-Math.PI/2;road1.position.set(0,.02,-32);road1.receiveShadow=true;scene.add(road1);\nconst road2=new THREE.Mesh(new THREE.PlaneGeometry(8,220),roadMat);road2.rotation.x=-Math.PI/2;road2.position.set(32,.02,0);road2.receiveShadow=true;scene.add(road2);\nconst canal=new THREE.Mesh(new THREE.PlaneGeometry(260,5),new THREE.MeshStandardMaterial({color:0x2d9bd6,roughness:.18,metalness:.35}));\ncanal.rotation.x=-Math.PI/2;canal.position.set(0,.03,38);scene.add(canal);\n\nfunction addTree(x,z,s=1){\n  addCyl(.26*s,.38*s,2.4*s,0x614023,x,1.2*s,z,scene,8);\n  const f1=new THREE.Mesh(new THREE.SphereGeometry(1.7*s,9,8),M(0x2f7d32,.85,0));f1.position.set(x,3.1*s,z);f1.castShadow=true;scene.add(f1);\n  const f2=new THREE.Mesh(new THREE.SphereGeometry(1.2*s,8,7),M(0x46963a,.85,0));f2.position.set(x+0.9*s,2.7*s,z+0.5*s);f2.castShadow=true;scene.add(f2);\n}\nfor(let i=-55;i<=55;i+=14){addTree(i,-40,.9+(i%3)*.12);addTree(i,44,1.05)}\nfor(let i=-28;i<=32;i+=14){addTree(-36,i,.95);addTree(46,i,1.0)}\nfor(let i=0;i<6;i++){\n  const hx=-44+i*18,hz=-50-(i%2)*4;\n  addBox(6,3.4,5,[0xead3a8,0xe6b88e,0xdbe6ec,0xf2c9bd][i%4],hx,1.7,hz);\n  const roof=addCyl(0,4.5,2.2,0xa24429,hx,4.5,hz,scene,4);roof.rotation.y=Math.PI/4;\n  addBox(1.2,2.1,.15,0x523117,hx,1.05,hz+2.52);\n}\n\n// Dedicated Mandi / Grain Unloading Zone (Ramp + Grate Pit + 2 Silos + Glowing Guide Beacon)\nconst SILO={x:44,z:-18};\n// Twin Storage Silos\naddCyl(3.6,3.6,8.2,0xd0d6dc,SILO.x-3.2,4.1,SILO.z,scene,24);\naddCyl(0,3.9,2.6,0x8a959e,SILO.x-3.2,9.5,SILO.z,scene,24);\naddCyl(3.6,3.6,8.2,0xd0d6dc,SILO.x+4.2,4.1,SILO.z,scene,24);\naddCyl(0,3.9,2.6,0x8a959e,SILO.x+4.2,9.5,SILO.z,scene,24);\n// Concrete Unloading Pad & Steel Grate Pit\naddBox(14,0.2,13,0x8e887f,SILO.x+0.5,0.1,SILO.z+7.5);\naddBox(7.2,0.22,5.2,0x2a2e33,SILO.x+0.5,0.14,SILO.z+7.5); // dark grain dump grate\nfor(let gx=-2.8;gx<=3.8;gx+=0.9)addBox(0.18,0.26,5.0,0x5a6066,SILO.x+gx,0.16,SILO.z+7.5);\n// Overhead Shed Canopy over dump pit\nfor(const px of[-4.5,5.5])for(const pz of[4.2,10.8])addBox(0.35,5.2,0.35,0x44494e,SILO.x+px,2.6,SILO.z+pz);\naddBox(11.2,0.35,7.8,0x2e6f3e,SILO.x+0.5,5.3,SILO.z+7.5);\naddBox(11.5,0.28,8.0,0xffc53d,SILO.x+0.5,5.55,SILO.z+7.5);\n// Glowing Vertical Beacon Beam + Pulsing Yellow Ring (visible from far away!)\nconst sellRing=new THREE.Mesh(new THREE.TorusGeometry(4.8,0.24,10,40),new THREE.MeshBasicMaterial({color:0xffd54f}));\nsellRing.rotation.x=Math.PI/2;sellRing.position.set(SILO.x+0.5,0.26,SILO.z+7.5);scene.add(sellRing);\nconst unloadBeacon=new THREE.Mesh(new THREE.CylinderGeometry(3.2,4.4,18,20,1,true),new THREE.MeshBasicMaterial({color:0xffd54f,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));\nunloadBeacon.position.set(SILO.x+0.5,9,SILO.z+7.5);scene.add(unloadBeacon);\n\n/* Harvestable Crop Field (Dynamic per Stage) */\nconst FIELD_W=46,FIELD_D=46,STEP=1.15;\nconst cols=Math.floor(FIELD_W/STEP),rows=Math.floor(FIELD_D/STEP);\nconst TOTAL_CROP=cols*rows;\nlet cropMesh=null,wheatState=new Uint8Array(TOTAL_CROP),wheatPos=[],harvestedCount=0;\nconst fCanvas=document.createElement('canvas');fCanvas.width=fCanvas.height=512;\nconst fc=fCanvas.getContext('2d');\nconst fTex=new THREE.CanvasTexture(fCanvas);\nconst fieldGround=new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W,FIELD_D),new THREE.MeshStandardMaterial({map:fTex,roughness:.98}));\nfieldGround.rotation.x=-Math.PI/2;fieldGround.position.y=0.04;fieldGround.receiveShadow=true;scene.add(fieldGround);\nconst dummy=new THREE.Object3D();\n\nlet cropHeadMesh=null;\nfunction buildField(){\n  const st=curStage();\n  harvestedCount=0;wheatState.fill(1);wheatPos=[];\n  fc.fillStyle='#6e5828';fc.fillRect(0,0,512,512);\n  if(cropMesh)scene.remove(cropMesh);\n  if(cropHeadMesh)scene.remove(cropHeadMesh);\n  // Stalk geometry\n  const stalkGeo=new THREE.CylinderGeometry(0.055,0.085,st.height*0.85,5);\n  stalkGeo.translate(0,st.height*0.42,0);\n  const stalkCol=st.id===1?0xc9a84c:st.id===2?0x4d8c2a:st.id===3?0x7ea334:st.id===4?0x5c8f32:0x3f7828;\n  const stalkMat=new THREE.MeshStandardMaterial({color:stalkCol,roughness:.85,metalness:0});\n  cropMesh=new THREE.InstancedMesh(stalkGeo,stalkMat,TOTAL_CROP);\n  cropMesh.receiveShadow=true;\n  scene.add(cropMesh);\n  // Realistic Crop Head / Ear / Flower geometry per stage\n  let headGeo;\n  if(st.id===1||st.id===3){headGeo=new THREE.CylinderGeometry(0.11,0.16,0.52,6);} // Wheat/Rice ear\n  else if(st.id===2){headGeo=new THREE.CylinderGeometry(0.15,0.15,0.65,7);} // Corn cob\n  else if(st.id===4){headGeo=new THREE.DodecahedronGeometry(0.24,0);} // Mustard cluster\n  else{headGeo=new THREE.CylinderGeometry(0.38,0.38,0.12,12);headGeo.rotateX(Math.PI/2.6);} // Sunflower disc\n  headGeo.translate(0,st.height*0.88,0);\n  const headMat=new THREE.MeshStandardMaterial({color:st.color,roughness:.65,metalness:.06});\n  cropHeadMesh=new THREE.InstancedMesh(headGeo,headMat,TOTAL_CROP);\n  cropHeadMesh.castShadow=false;\n  scene.add(cropHeadMesh);\n  let idx=0;\n  for(let r=0;r<rows;r++){\n    for(let c=0;c<cols;c++){\n      const wx=-FIELD_W/2+c*STEP+STEP*0.5+(Math.random()-.5)*0.24;\n      const wz=-FIELD_D/2+r*STEP+STEP*0.5+(Math.random()-.5)*0.24;\n      wheatPos.push([wx,wz]);\n      dummy.position.set(wx,0,wz);\n      const sc=0.88+Math.random()*.32;\n      dummy.scale.set(sc,sc,sc);\n      dummy.rotation.set((Math.random()-.5)*0.08,Math.random()*Math.PI*2,(Math.random()-.5)*0.08);\n      dummy.updateMatrix();\n      cropMesh.setMatrixAt(idx,dummy.matrix);\n      cropHeadMesh.setMatrixAt(idx,dummy.matrix);\n      idx++;\n    }\n  }\n  cropMesh.instanceMatrix.needsUpdate=true;\n  cropHeadMesh.instanceMatrix.needsUpdate=true;\n  fTex.needsUpdate=true;\n  trolleyGrain.material.color.setHex(st.grainColor);\n  streamMat.color.setHex(st.grainColor);\n  $('crop-ico').textContent=st.icon;\n  $('stage-txt').textContent=`Stage ${st.id}: ${st.name.split(' ')[0]}`;\n}\n\n/* Realistic Deep-Tread Wheel Builder */\nfunction makeWheel(r,w,x,y,z,parent,rimCol=0xffd54f){\n  const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);\n  const tyre=addCyl(r*0.92,r*0.92,w,0x191b1d,0,0,0,g,24);tyre.rotation.z=Math.PI/2;\n  const rim=addCyl(r*0.54,r*0.54,w+0.06,rimCol,0,0,0,g,16);rim.rotation.z=Math.PI/2;\n  const hub=addCyl(r*0.2,r*0.2,w+0.12,0x333333,0,0,0,g,10);hub.rotation.z=Math.PI/2;\n  // Rubber lug treads\n  for(let i=0;i<14;i++){\n    const a=i*(Math.PI*2/14);\n    const lug=addBox(w*0.86,0.09,r*0.14,0x0f1011,0,Math.cos(a)*r*0.96,Math.sin(a)*r*0.96,g,0.9,0.05);\n    lug.rotation.x=a;\n  }\n  return g;\n}\n\n/* 1. ULTRA-REALISTIC COMBINE HARVESTER (110x Upgraded) */\nconst harvester=new THREE.Group();scene.add(harvester);\nconst hWheels=[];\n// Heavy lower chassis\naddBox(2.9,0.75,5.8,0x1f2421,0,1.05,-0.2,harvester,.6,.35);\n// Main sculpted green engine & threshing body\nconst hBody1=addBox(2.95,2.0,5.2,0x2b8c26,0,2.2,-0.35,harvester,.35,.28);\n// Yellow racing stripes & decals\nconst hStripe1=addBox(3.0,0.22,5.25,0xf7c625,0,2.45,-0.35,harvester,.3,.2);\naddBox(2.4,0.6,0.12,0x1d211f,0,2.2,-3.0,harvester,.5,.4); // rear radiator grille\n// Expanded top grain hopper\nconst hBody2=addBox(2.6,1.15,2.6,0x247a20,0,3.65,0.65,harvester,.4,.25);\nconst hStripe2=addBox(2.75,0.18,2.75,0xf7c625,0,4.25,0.65,harvester,.35,.2);\nconst hTankGrain=addBox(2.35,0.1,2.35,0xe6be3c,0,3.65,0.65,harvester,.9,0);hTankGrain.visible=false;\n// Glass Panorama Operator Cabin\naddBox(2.15,1.45,1.6,0x16242b,0,2.65,2.35,harvester,.12,.6);\nconst hBody3=addBox(2.35,0.16,1.8,0x2b8c26,0,3.45,2.35,harvester,.35,.2);\n// Amber beacon light on roof\nconst beacon=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.16,0.28,12),new THREE.MeshBasicMaterial({color:0xffaa00}));\nbeacon.position.set(0.75,3.66,2.35);harvester.add(beacon);\n// Side ladder, mirrors & handrails\nfor(let y=1.3;y<2.7;y+=0.38)addBox(0.45,0.06,0.06,0xcccccc,-1.55,y,2.1,harvester,.3,.6);\naddBox(0.06,1.6,0.06,0xcccccc,-1.75,2.0,2.1,harvester,.3,.6);\naddBox(0.06,0.65,0.06,0x222222,1.45,2.95,2.7,harvester);\naddBox(0.22,0.34,0.08,0x1a1a1a,1.52,3.1,2.7,harvester);\n// Realistic Unloading Auger Pipe with Discharge Spout\nconst augerGroup=new THREE.Group();augerGroup.position.set(-1.35,3.45,0.2);harvester.add(augerGroup);\nconst augerPipe=addCyl(0.26,0.3,6.6,0x268222,-2.9,0.5,-1.0,augerGroup,16);\naugerPipe.rotation.z=Math.PI*0.44;augerPipe.rotation.y=-0.3;\nconst spout=addBox(0.56,0.85,0.56,0x1c1f1d,-5.95,0.75,-1.95,augerGroup,.5,.4);\n// Rear exhaust stack + LED headlights\naddCyl(0.13,0.14,1.9,0x2a2d2f,1.15,3.7,-1.55,harvester,12);\naddCyl(0.17,0.17,0.25,0x666666,1.15,4.65,-1.55,harvester,12);\nconst hLightL=new THREE.Mesh(new THREE.SphereGeometry(0.19,10,10),new THREE.MeshBasicMaterial({color:0xfff6b0}));hLightL.position.set(-0.9,2.9,3.18);harvester.add(hLightL);\nconst hLightR=hLightL.clone();hLightR.position.x=0.9;harvester.add(hLightR);\n// Front Cutter Header + Multi-bar Rotating Reel + Side Dividers\nconst header=new THREE.Group();header.position.set(0,0.62,4.1);harvester.add(header);\nconst hHeaderBody=addBox(6.6,0.72,1.2,0x2b8c26,0,0.2,0,header,.35,.25);\naddBox(0.25,0.9,1.8,0xf7c625,-3.35,0.2,0.4,header); // left crop divider\naddBox(0.25,0.9,1.8,0xf7c625,3.35,0.2,0.4,header);  // right crop divider\nconst reel=new THREE.Group();reel.position.set(0,0.58,0.48);header.add(reel);\naddCyl(0.08,0.08,6.5,0x333333,0,0,0,reel,10).rotation.z=Math.PI/2;\nfor(let i=0;i<6;i++){\n  const a=i*Math.PI/3;\n  const bar=addBox(6.3,0.09,0.09,0xffd54f,0,Math.sin(a)*0.52,Math.cos(a)*0.52,reel);\n  bar.castShadow=false;\n}\nhWheels.push(makeWheel(1.12,0.92,-1.7,1.12,1.5,harvester,0xf7c625));\nhWheels.push(makeWheel(1.12,0.92,1.7,1.12,1.5,harvester,0xf7c625));\nhWheels.push(makeWheel(0.78,0.58,-1.55,0.78,-2.1,harvester,0xf7c625));\nhWheels.push(makeWheel(0.78,0.58,1.55,0.78,-2.1,harvester,0xf7c625));\n\n/* 2. ULTRA-REALISTIC TRACTOR + HEAVY TROLLEY */\nconst tractor=new THREE.Group();scene.add(tractor);\nconst tWheels=[];\n// Chassis & Engine Hood\naddBox(1.2,0.6,3.4,0x222528,0,0.95,0.2,tractor,.5,.3);\naddBox(1.12,0.92,1.9,0xd42c1c,0,1.65,1.0,tractor,.32,.28);\naddBox(0.92,0.72,0.1,0x191919,0,1.6,1.98,tractor,.5,.3); // front radiator grille\n// Side exhaust & bumper\naddCyl(0.09,0.1,1.6,0x333333,0.52,2.45,0.7,tractor,10);\naddBox(1.3,0.28,0.28,0x1a1a1a,0,0.95,2.0,tractor);\n// Headlights\nconst tLightL=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,8),new THREE.MeshBasicMaterial({color:0xfff7b8}));tLightL.position.set(-0.36,1.75,2.02);tractor.add(tLightL);\nconst tLightR=tLightL.clone();tLightR.position.x=0.36;tractor.add(tLightR);\n// Curved fenders + Cabin + Roof Canopy\naddBox(1.6,0.25,1.45,0xd42c1c,0,1.35,-0.7,tractor);\nfor(const fx of[-0.78,0.78])for(const fz of[-1.25,-0.05])addBox(0.08,1.75,0.08,0x222222,fx,2.3,fz,tractor);\naddBox(1.8,0.16,1.7,0xffffff,0,3.2,-0.65,tractor,.35,.15);\n// Driver silhouette\naddBox(0.55,0.65,0.4,0x2c5fa8,0,1.95,-0.75,tractor);\nconst head=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,10),M(0xc68642,.7,0));head.position.set(0,2.48,-0.72);tractor.add(head);\ntWheels.push(makeWheel(1.02,0.58,-1.02,1.02,-0.82,tractor,0xffc53d));\ntWheels.push(makeWheel(1.02,0.58,1.02,1.02,-0.82,tractor,0xffc53d));\ntWheels.push(makeWheel(0.58,0.38,-0.88,0.58,1.42,tractor,0xffc53d));\ntWheels.push(makeWheel(0.58,0.38,0.88,0.58,1.42,tractor,0xffc53d));\n\n// Heavy-Duty Tipping Trolley with Side Ribs\nconst trolley=new THREE.Group();trolley.position.set(0,0,-4.8);tractor.add(trolley);\naddBox(0.22,0.18,2.2,0x222222,0,0.85,2.7,trolley); // hitch drawbar\naddBox(3.0,0.22,5.0,0x1f2224,0,0.92,0,trolley); // steel chassis\naddBox(2.9,1.55,0.16,0x1f5c99,0,1.78,2.42,trolley); // front wall\naddBox(2.9,1.55,0.16,0x1f5c99,0,1.78,-2.42,trolley); // rear tailgate\nfor(const sx of[-1.4,1.4]){\n  addBox(0.16,1.55,5.0,0x266ab0,sx,1.78,0,trolley);\n  for(let rz=-1.8;rz<=1.8;rz+=1.2)addBox(0.24,1.62,0.14,0xffc53d,sx,1.78,rz,trolley);\n}\nconst trolleyGrain=addBox(2.68,0.08,4.68,0xe6be3c,0,1.05,0,trolley,.92,0);\ntrolleyGrain.visible=false;\nmakeWheel(0.7,0.5,-1.52,0.7,-0.4,trolley,0xd0d5db);\nmakeWheel(0.7,0.5,1.52,0.7,-0.4,trolley,0xd0d5db);\n\n/* Live Falling Grain Stream (Visible Transfer Animation!) */\nconst streamGeo=new THREE.SphereGeometry(0.16,6,6);\nconst streamMat=new THREE.MeshStandardMaterial({color:0xe6be3c,roughness:0.85,metalness:0.05});\nconst streamParticles=[...Array(65)].map(()=>{\n  const m=new THREE.Mesh(streamGeo,streamMat);\n  m.visible=false;scene.add(m);\n  return{m,life:0,vx:0,vy:0,vz:0};\n});\nfunction emitGrainStream(){\n  const spoutWorld=new THREE.Vector3();\n  spout.getWorldPosition(spoutWorld);\n  const trolleyWorld=new THREE.Vector3();\n  trolley.getWorldPosition(trolleyWorld);\n  for(let k=0;k<3;k++){\n    const p=streamParticles.find(d=>d.life<=0);if(!p)break;\n    p.life=1;p.m.visible=true;\n    p.m.position.copy(spoutWorld);\n    p.m.position.x+=(Math.random()-.5)*0.28;\n    p.m.position.z+=(Math.random()-.5)*0.28;\n    const tx=trolleyWorld.x+(Math.random()-.5)*0.7;\n    const tz=trolleyWorld.z+(Math.random()-.5)*0.7;\n    p.vx=(tx-p.m.position.x)*2.4;\n    p.vz=(tz-p.m.position.z)*2.4;\n    p.vy=-2.2-Math.random()*2.5;\n  }\n}\n\n\n/* Diesel Exhaust Smoke Particles */\nconst smokeParticles=[...Array(24)].map(()=>{\n  const m=new THREE.Mesh(new THREE.SphereGeometry(0.18,6,5),new THREE.MeshBasicMaterial({color:0x3a3a3a,transparent:true,opacity:0.35}));\n  m.visible=false;scene.add(m);return{m,life:0};\n});\nfunction emitSmoke(x,y,z){\n  const p=smokeParticles.find(d=>d.life<=0);if(!p)return;\n  p.life=1;p.m.visible=true;p.m.position.set(x,y,z);p.m.scale.setScalar(0.7);\n}\n/* Volumetric Headlight Spotlights */\nconst hBeam=new THREE.SpotLight(0xfff5c0,0,40,0.45,0.6);hBeam.position.set(0,2.8,2.8);harvester.add(hBeam);\nconst hBeamT=new THREE.Object3D();hBeamT.position.set(0,0,18);harvester.add(hBeamT);hBeam.target=hBeamT;\nconst tBeam=new THREE.SpotLight(0xfff5c0,0,34,0.45,0.6);tBeam.position.set(0,1.75,1.9);tractor.add(tBeam);\nconst tBeamT=new THREE.Object3D();tBeamT.position.set(0,0,15);tractor.add(tBeamT);tBeam.target=tBeamT;\n\n\n/* 3D Waypoint Arrow above Tractor guiding to Unloading Zone */\nconst guideArrow=new THREE.Group();\nconst arrowShaft=addBox(0.35,0.18,1.5,0xffd54f,0,0,0,guideArrow,.3,.2);\nconst arrowHead=new THREE.Mesh(new THREE.ConeGeometry(0.6,1.1,4),new THREE.MeshBasicMaterial({color:0xffd54f}));\narrowHead.rotation.x=Math.PI/2;arrowHead.position.set(0,0,1.1);guideArrow.add(arrowHead);\nguideArrow.position.set(0,4.8,0);guideArrow.visible=false;scene.add(guideArrow);\n\n/* Dust particles during cutting */\nconst dustParticles=[...Array(45)].map(()=>{\n  const m=new THREE.Mesh(new THREE.SphereGeometry(0.28,5,4),new THREE.MeshBasicMaterial({color:0xdcbf78,transparent:true,opacity:0.48}));\n  m.visible=false;scene.add(m);return{m,life:0};\n});\nfunction spawnDust(px,pz){\n  const p=dustParticles.find(d=>d.life<=0);if(!p)return;\n  p.life=1;p.m.visible=true;p.m.position.set(px+(Math.random()-.5)*5.0,0.4+Math.random()*.4,pz+(Math.random()-.5)*1.5);\n}\n\n/* Vehicle State */\nlet active='harvester';\nconst H={x:-8,z:-24,h:0,v:0,steer:0,grain:0,maxGrain:100};\nconst T={x:12,z:-24,h:0,v:0,steer:0,grain:0,maxGrain:200};\nlet cutterOn=true,nightMode=false,paused=true,elapsed=0,gear=1,loadingActive=false;\n\nfunction applyHarvester(){\n  const hv=curHarv();\n  hBody1.material=M(hv.color,.35,.28);\n  hBody2.material=M(hv.color,.4,.25);\n  hBody3.material=M(hv.color,.35,.2);\n  hHeaderBody.material=M(hv.color,.35,.25);\n  augerPipe.material=M(hv.color,.45,.25);\n  hStripe1.material=M(hv.stripe,.3,.2);\n  hStripe2.material=M(hv.stripe,.35,.2);\n  H.maxGrain=100+SAVE.up.tank*50+hv.tankBonus;\n}\napplyHarvester();\nbuildField();\n\nfunction resetPositions(){\n  H.x=-8;H.z=-24;H.h=0;H.v=0;\n  T.x=12;T.z=-24;T.h=0;T.v=0;\n  toast('Vehicles reset to field entrance');\n}\n\n/* Apply Settings Immediately */\nfunction applySettings(){\n  const showTouch=S.touch;\n  $('steer-wrap').style.display=showTouch&&S.steerMode==='wheel'?'block':'none';\n  $('steer-btns').style.display=showTouch&&S.steerMode==='buttons'?'flex':'none';\n  $('pedals-wrap').style.display=showTouch?'flex':'none';\n  $('pedals-wrap').style.transform=`scale(${S.pedalSize})`;\n  $('pedals-wrap').style.transformOrigin='bottom right';\n  ['steer-wrap','steer-btns','pedals-wrap','btn-horn','btn-pause','btn-light','btn-cam','btn-reset','btn-mode','btn-harvest','btn-load'].forEach(id=>{\n    $(id).style.opacity=S.btnOpacity;\n  });\n  $('steer-wrap').style.bottom=(22+S.posOffset)+'px';\n  $('steer-btns').style.bottom=(34+S.posOffset)+'px';\n  $('pedals-wrap').style.bottom=(16+S.posOffset)+'px';\n  const pr=S.perf?1:S.graphics==='low'?0.8:S.graphics==='medium'?1.1:S.graphics==='high'?1.5:Math.min(devicePixelRatio,2);\n  renderer.setPixelRatio(pr);\n  renderer.shadowMap.enabled=S.shadows&&!S.perf;\n  sun.castShadow=S.shadows&&!S.perf;\n  scene.fog.near=S.drawDist*0.35;scene.fog.far=S.drawDist;\n  camera.far=S.drawDist+120;camera.updateProjectionMatrix();\n  $('s-touch').textContent=S.touch?'ON':'OFF';$('s-touch').classList.toggle('on',S.touch);\n  $('s-steerMode').value=S.steerMode;\n  $('s-steerSens').value=S.steerSens;$('v-steerSens').textContent=S.steerSens.toFixed(1);\n  $('s-pedalSize').value=S.pedalSize;$('v-pedalSize').textContent=Math.round(S.pedalSize*100)+'%';\n  $('s-btnOpacity').value=S.btnOpacity;$('v-btnOpacity').textContent=Math.round(S.btnOpacity*100)+'%';\n  $('s-posOffset').value=S.posOffset;$('v-posOffset').textContent=S.posOffset+'px';\n  $('s-graphics').value=S.graphics;\n  $('s-shadows').textContent=S.shadows?'ON':'OFF';$('s-shadows').classList.toggle('on',S.shadows);\n  $('s-drawDist').value=S.drawDist;$('v-drawDist').textContent=S.drawDist+'m';\n  $('s-perf').textContent=S.perf?'ON':'OFF';$('s-perf').classList.toggle('on',S.perf);\n  $('s-camMode').value=S.camMode;\n  $('s-camSens').value=S.camSens;$('v-camSens').textContent=S.camSens.toFixed(1);\n  $('s-camDist').value=S.camDist;$('v-camDist').textContent=S.camDist+'m';\n  $('s-masterVol').value=S.masterVol;$('v-masterVol').textContent=Math.round(S.masterVol*100)+'%';\n  $('s-engineVol').value=S.engineVol;$('v-engineVol').textContent=Math.round(S.engineVol*100)+'%';\n  $('s-envVol').value=S.envVol;$('v-envVol').textContent=Math.round(S.envVol*100)+'%';\n  $('s-music').textContent=S.music?'ON':'OFF';$('s-music').classList.toggle('on',S.music);\n  $('s-gameSteer').value=S.gameSteer;$('v-gameSteer').textContent=S.gameSteer.toFixed(1);\n  $('s-assist').textContent=S.assist?'ON':'OFF';$('s-assist').classList.toggle('on',S.assist);\n  $('s-trans').value=S.trans;\n  $('s-vibe').textContent=S.vibe?'ON':'OFF';$('s-vibe').classList.toggle('on',S.vibe);\n  $('btn-harvest').classList.toggle('active',cutterOn);$('cutter-lbl').textContent=cutterOn?'CUTTER ON':'CUTTER OFF';\n  persist();\n}\nfunction updateSet(k,v){S[k]=v;applySettings()}\nfunction toggleSet(k){S[k]=!S[k];applySettings()}\nfunction resetControls(){\n  Object.assign(S,{touch:true,steerMode:'wheel',steerSens:1,pedalSize:1,btnOpacity:1,posOffset:0});\n  applySettings();toast('Touch controls reset to default');\n}\nfunction resetAllSettings(){SAVE.set={...DEFAULT_SET};Object.assign(S,DEFAULT_SET);applySettings();toast('All settings reset to default')}\nfunction saveSettingsManual(){persist();toast('Settings saved!')}\n\n/* Overlays, Stages & Shop */\nfunction openOverlay(id){\n  paused=true;\n  document.querySelectorAll('.overlay').forEach(o=>o.classList.remove('open'));\n  $(id).classList.add('open');\n  const st=curStage();\n  $('menu-coins').textContent=SAVE.coins;$('menu-lvl').textContent=`Stage ${st.id} (${st.name.split(' ')[0]})`;\n  $('shop-coins').textContent=SAVE.coins;\n  $('p-harv').textContent=Math.floor(harvestedCount/TOTAL_CROP*100)+'%';\n  $('p-grain').textContent=Math.floor((active==='harvester'?H.grain/H.maxGrain:T.grain/T.maxGrain)*100)+'%';\n  if(id==='ov-shop')renderShop();\n  if(id==='ov-stages')renderStages();\n}\nfunction startGame(){initAudio();resumeGame()}\nfunction resumeGame(){\n  document.querySelectorAll('.overlay').forEach(o=>o.classList.remove('open'));\n  paused=false;\n}\nfunction restartMission(){\n  function applyHarvester(){\n  const hv=curHarv();\n  hBody1.material=M(hv.color,.35,.28);\n  hBody2.material=M(hv.color,.4,.25);\n  hBody3.material=M(hv.color,.35,.2);\n  hHeaderBody.material=M(hv.color,.35,.25);\n  augerPipe.material=M(hv.color,.45,.25);\n  hStripe1.material=M(hv.stripe,.3,.2);\n  hStripe2.material=M(hv.stripe,.35,.2);\n  H.maxGrain=100+SAVE.up.tank*50+hv.tankBonus;\n}\napplyHarvester();\nbuildField();H.grain=0;T.grain=0;elapsed=0;resetPositions();resumeGame();\n}\n\nfunction renderStages(){\n  const wrap=$('stages-list');wrap.innerHTML='';\n  STAGES.forEach(st=>{\n    const card=document.createElement('div');card.className='shop-card';\n    card.innerHTML=`<b>${st.icon} Stage ${st.id}: ${st.name}</b><small>Value: ${st.value} coins/unit \u2022 Target: ${st.targetPct}% harvested</small>`;\n    const btn=document.createElement('button');btn.className=SAVE.stage===st.id?'btn gold':'btn';\n    btn.textContent=SAVE.stage===st.id?'\u2714 Playing':'Play Stage';\n    btn.onclick=()=>{SAVE.stage=st.id;persist();function applyHarvester(){\n  const hv=curHarv();\n  hBody1.material=M(hv.color,.35,.28);\n  hBody2.material=M(hv.color,.4,.25);\n  hBody3.material=M(hv.color,.35,.2);\n  hHeaderBody.material=M(hv.color,.35,.25);\n  augerPipe.material=M(hv.color,.45,.25);\n  hStripe1.material=M(hv.stripe,.3,.2);\n  hStripe2.material=M(hv.stripe,.35,.2);\n  H.maxGrain=100+SAVE.up.tank*50+hv.tankBonus;\n}\napplyHarvester();\nbuildField();H.grain=0;T.grain=0;elapsed=0;resetPositions();resumeGame();toast(`Stage ${st.id}: ${st.name} started!`)};\n    card.appendChild(btn);wrap.appendChild(card);\n  });\n}\n\nconst SHOP_LIST=[\n  {key:'engine',name:'Turbo Engine',desc:'Stronger acceleration & torque',base:400},\n  {key:'cutter',name:'Wide Cutter Bar',desc:'Harvest wider crop swath',base:550},\n  {key:'tank',name:'Mega Grain Tank',desc:'+50% Combine & Trolley capacity',base:500},\n  {key:'speed',name:'High-Speed Gearbox',desc:'Higher top driving speed',base:450}\n];\nfunction renderShop(){\n  const hWrap=$('harv-items');\n  if(hWrap){\n    hWrap.innerHTML='';\n    HARVESTERS.forEach(hv=>{\n      const owned=SAVE.ownedHarv.includes(hv.id);\n      const selected=SAVE.harv===hv.id;\n      const card=document.createElement('div');card.className='shop-card';\n      card.innerHTML=`<b>${hv.name}</b><small>${hv.desc}<br>Speed +${hv.speedBonus} \u2022 Cutter +${hv.cutterBonus}m \u2022 Tank +${hv.tankBonus}</small>`;\n      const btn=document.createElement('button');\n      btn.className=selected?'btn':'btn gold';\n      if(selected){btn.textContent='\u2714 Selected';btn.disabled=true;}\n      else if(owned){btn.textContent='Equip';btn.onclick=()=>{SAVE.harv=hv.id;persist();applyHarvester();renderShop();toast('Equipped: '+hv.name)};}\n      else{\n        btn.textContent=`Buy \u2022 \ud83e\ude99 ${hv.price}`;\n        btn.disabled=SAVE.coins<hv.price;\n        btn.onclick=()=>{SAVE.coins-=hv.price;SAVE.ownedHarv.push(hv.id);SAVE.harv=hv.id;persist();playCoin();applyHarvester();renderShop();$('shop-coins').textContent=SAVE.coins;toast('Bought & Equipped: '+hv.name)};\n      }\n      card.appendChild(btn);hWrap.appendChild(card);\n    });\n  }\n  const wrap=$('shop-items');wrap.innerHTML='';\n  SHOP_LIST.forEach(item=>{\n    const lvl=SAVE.up[item.key]||0,cost=item.base*(lvl+1);\n    const card=document.createElement('div');card.className='shop-card';\n    card.innerHTML=`<b>${item.name} (Lv.${lvl}/5)</b><small>${item.desc}</small>`;\n    const btn=document.createElement('button');btn.className='btn gold';\n    btn.textContent=lvl>=5?'MAXED':`Buy \u2022 \ud83e\ude99 ${cost}`;\n    btn.disabled=lvl>=5||SAVE.coins<cost;\n    btn.onclick=()=>{SAVE.coins-=cost;SAVE.up[item.key]=lvl+1;H.maxGrain=100+SAVE.up.tank*50;T.maxGrain=200+SAVE.up.tank*100;persist();playCoin();renderShop();$('shop-coins').textContent=SAVE.coins;toast(item.name+' upgraded!')};\n    card.appendChild(btn);wrap.appendChild(card);\n  });\n}\n\n/* Input Handling */\nconst input={gas:false,brake:false,left:false,right:false,wheel:0};\nconst wheelEl=$('wheel');\nfunction handleWheelMove(e){\n  const r=wheelEl.getBoundingClientRect();\n  const nx=(e.clientX-(r.left+r.width/2))/(r.width*0.42);\n  input.wheel=Math.max(-1,Math.min(1,nx));\n  wheelEl.style.transform=`rotate(${input.wheel*120}deg)`;\n}\nfunction releaseWheel(){input.wheel=0;wheelEl.style.transform='rotate(0deg)'}\nwheelEl.onpointerdown=e=>{wheelEl.setPointerCapture(e.pointerId);handleWheelMove(e)};\nwheelEl.onpointermove=e=>{if(wheelEl.hasPointerCapture(e.pointerId))handleWheelMove(e)};\nwheelEl.onpointerup=wheelEl.onpointercancel=releaseWheel;\n\nfunction bindHold(id,key,cls){\n  const el=$(id);\n  el.onpointerdown=e=>{e.preventDefault();input[key]=true;if(cls)el.classList.add(cls);vibe(15)};\n  el.onpointerup=el.onpointercancel=el.onpointerleave=()=>{input[key]=false;if(cls)el.classList.remove(cls)};\n}\nbindHold('pedal-gas','gas','pressed');\nbindHold('pedal-brake','brake','pressed');\nbindHold('btn-left','left','active');\nbindHold('btn-right','right','active');\n\n$('btn-horn').onclick=playHorn;\n$('btn-pause').onclick=()=>openOverlay('ov-pause');\n$('btn-cam').onclick=()=>{S.camMode=(S.camMode+1)%3;applySettings();toast(['Third-Person Camera','First-Person Cab','Top Camera'][S.camMode])};\n$('btn-light').onclick=()=>{\n  nightMode=!nightMode;\n  scene.background.setHex(nightMode?0x111a2e:0x8bc9ee);\n  scene.fog.color.setHex(nightMode?0x18243d:0xbadbf0);\n  sun.intensity=nightMode?0.25:1.18;hemi.intensity=nightMode?0.28:0.88;hBeam.intensity=nightMode?3.2:0;tBeam.intensity=nightMode?2.8:0;\n  toast(nightMode?'\ud83c\udf19 Night Mode (Lights ON)':'\u2600 Day Mode');\n};\n$('btn-reset').onclick=resetPositions;\n$('btn-mode').onclick=()=>{active=active==='harvester'?'tractor':'harvester';vibe(25);toast('Controlling: '+(active==='harvester'?'Combine Harvester':'Tractor & Trolley'))};\n$('btn-harvest').onclick=()=>{cutterOn=!cutterOn;$('btn-harvest').classList.toggle('active',cutterOn);$('cutter-lbl').textContent=cutterOn?'CUTTER ON':'CUTTER OFF';$('cutter-lbl').textContent=cutterOn?'CUTTER ON':'CUTTER OFF';vibe(30);toast(cutterOn?'\u2699 Cutter Blade ON':'\u23f8 Cutter Blade OFF')};\n$('btn-load').onclick=()=>{\n  loadingActive=!loadingActive;\n  vibe(30);\n  $('btn-load').classList.toggle('loading',loadingActive);\n  $('load-lbl').textContent=loadingActive?'\u23f8 STOP LOAD':'\u2b07 LOAD GRAIN';\n};\n$('gear-btn').onclick=()=>{gear=gear===1?-1:gear===-1?0:1;$('gear-btn').textContent=gear===1?'F':gear===-1?'R':'N'};\n\nconst KEYMAP={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',Space:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};\naddEventListener('keydown',e=>{\n  if(KEYMAP[e.code]){input[KEYMAP[e.code]]=true;e.preventDefault()}\n  if(e.repeat)return;\n  if(e.code==='Escape'){paused?resumeGame():openOverlay('ov-pause')}\n  if(e.code==='KeyC')$('btn-cam').click();\n  if(e.code==='KeyH')playHorn();\n  if(e.code==='KeyL')$('btn-light').click();\n  if(e.code==='KeyV')$('btn-mode').click();\n  if(e.code==='KeyE')$('btn-harvest').click();\n  if(e.code==='KeyG'&&$('btn-load').classList.contains('show'))$('btn-load').click();\n  if(e.code==='KeyF'){gear=1;$('gear-btn').textContent='F'}\n  if(e.code==='KeyN'){gear=0;$('gear-btn').textContent='N'}\n  if(e.code==='KeyR'){gear=-1;$('gear-btn').textContent='R'}\n});\naddEventListener('keyup',e=>{if(KEYMAP[e.code])input[KEYMAP[e.code]]=false});\n\n/* Harvesting Logic */\nfunction harvestAt(hx,hz,hh){\n  const st=curStage();\n  const cx=hx+Math.sin(hh)*4.1,cz=hz+Math.cos(hh)*4.1;\n  const radius=3.5+SAVE.up.cutter*0.5+curHarv().cutterBonus;\n  let cut=0;\n  for(let i=0;i<TOTAL_CROP;i++){\n    if(!wheatState[i])continue;\n    const [wx,wz]=wheatPos[i];\n    if(Math.hypot(wx-cx,wz-cz)<radius){\n      wheatState[i]=0;cut++;harvestedCount++;\n      dummy.position.set(wx,-10,wz);dummy.scale.set(0.01,0.01,0.01);dummy.updateMatrix();\n      cropMesh.setMatrixAt(i,dummy.matrix);if(cropHeadMesh)cropHeadMesh.setMatrixAt(i,dummy.matrix);\n      const px=(wx+FIELD_W/2)/FIELD_W*512,py=(wz+FIELD_D/2)/FIELD_D*512;\n      fc.fillStyle=st.stubble;fc.fillRect(px-6,py-6,12,12);\n    }\n  }\n  if(cut>0){\n    cropMesh.instanceMatrix.needsUpdate=true;if(cropHeadMesh)cropHeadMesh.instanceMatrix.needsUpdate=true;fTex.needsUpdate=true;\n    H.grain=Math.min(H.maxGrain,H.grain+cut*0.24);\n    spawnDust(cx,cz);\n    if(H.grain>=H.maxGrain)toast('\u26a0 Tank FULL! Drive near the Trolley to transfer!');\n  }\n}\n\n/* Main Game Loop */\nlet last=performance.now(),frame=0;\nfunction tick(now){\n  requestAnimationFrame(tick);\n  const dt=Math.min((now-last)/1000,0.05);last=now;frame++;\n  const V=active==='harvester'?H:T;\n  const st=curStage();\n\n  beacon.rotation.y+=dt*5;\n  beacon.visible=Math.sin(now/180)>0;\n\n  if(!paused){\n    elapsed+=dt;\n    const maxSpd=(active==='harvester'?8.5+curHarv().speedBonus:11.5)+SAVE.up.speed*1.3;\n    const accel=6.5+SAVE.up.engine*1.2;\n    if(S.trans==='auto'){\n      if(input.gas)V.v=Math.min(maxSpd,V.v+accel*dt);\n      else if(input.brake)V.v=Math.max(-maxSpd*0.55,V.v-accel*1.4*dt);\n      else V.v-=Math.sign(V.v)*Math.min(Math.abs(V.v),4.5*dt);\n    }else{\n      if(input.brake)V.v-=Math.sign(V.v)*Math.min(Math.abs(V.v),14*dt);\n      else if(input.gas&&gear)V.v+=gear*accel*dt;\n      else V.v-=Math.sign(V.v)*Math.min(Math.abs(V.v),3.5*dt);\n      V.v=Math.max(-maxSpd*0.55,Math.min(maxSpd,V.v));\n    }\n\n    const wantSteer=S.steerMode==='wheel'&&input.wheel!==0?input.wheel:(input.right?1:0)-(input.left?1:0);\n    V.steer+=(wantSteer-V.steer)*Math.min(1,dt*8);\n    const turnRate=1.35*S.steerSens*S.gameSteer;\n    const moveDir=S.assist?Math.max(-1,Math.min(1,V.v/2.2)):(Math.abs(V.v)>0.2?Math.sign(V.v):0);\n    V.h-=V.steer*turnRate*moveDir*dt;\n    V.x=Math.max(-72,Math.min(72,V.x+Math.sin(V.h)*V.v*dt));\n    V.z=Math.max(-68,Math.min(34,V.z+Math.cos(V.h)*V.v*dt));\n\n    if(active==='harvester'&&cutterOn&&Math.abs(V.v)>0.3&&H.grain<H.maxGrain){\n      harvestAt(H.x,H.z,H.h);\n      reel.rotation.x+=dt*8;\n    }\n\n    // MANUAL LOAD BUTTON: Combine pours grain ONLY when close AND user clicks \"LOAD GRAIN\"\n    const distToTrolley=Math.hypot(H.x-T.x,H.z-T.z);\n    const canLoad=H.grain>0.2&&T.grain<T.maxGrain&&distToTrolley<9.5;\n    $('btn-load').classList.toggle('show',canLoad);\n    if(!canLoad&&loadingActive){\n      loadingActive=false;\n      $('btn-load').classList.remove('loading');\n      $('load-lbl').textContent='\u2b07 LOAD GRAIN';\n    }\n    if(canLoad&&loadingActive){\n      const xfer=Math.min(H.grain,T.maxGrain-T.grain,dt*30);\n      if(xfer>0){\n        H.grain-=xfer;T.grain+=xfer;\n        emitGrainStream();\n        if(frame%26===0)toast(`\u2b07 Loading ${st.name.split(' ')[0]} into Trolley...`);\n      }\n    }\n\n    // Unload crop smoothly at Mandi Grain Pit (Tilting Trolley + Live Coins!)\n    const inUnloadZone=Math.hypot(T.x-(SILO.x+0.5),T.z-(SILO.z+7.5))<7.5;\n    if(T.grain>0&&inUnloadZone){\n      const unloadAmt=Math.min(T.grain,dt*45);\n      T.grain-=unloadAmt;\n      const earn=Math.round(unloadAmt*st.value);\n      SAVE.coins+=earn;\n      trolley.rotation.x=Math.min(0.28,trolley.rotation.x+dt*0.8); // Realistic tipping motion\n      if(frame%20===0){playCoin();toast(`\u2b07 Unloading at Mandi... +${earn} coins`);}\n      if(T.grain<=0.1){T.grain=0;persist();toast(`\u2705 Trolley Empty! All ${st.name.split(' ')[0]} unloaded at Mandi!`);}\n    }else{\n      trolley.rotation.x=Math.max(0,trolley.rotation.x-dt*1.0);\n    }\n    // Warn when trolley is full\n    if(T.grain>=T.maxGrain*0.98&&frame%90===0){\n      toast('\u26a0 Trolley FULL! Switch to Tractor (V) & follow yellow arrow to Mandi!');\n    }\n    // Update glowing beacon & tractor guide arrow\n    unloadBeacon.visible=T.grain>5;\n    unloadBeacon.rotation.y+=dt*1.2;\n    if(T.grain>10&&!inUnloadZone){\n      guideArrow.visible=true;\n      guideArrow.position.set(T.x,4.9+Math.sin(now/220)*0.3,T.z);\n      guideArrow.lookAt(SILO.x+0.5,4.9,SILO.z+7.5);\n    }else{\n      guideArrow.visible=false;\n    }\n\n    // Complete stage & auto-advance\n    if(harvestedCount>=TOTAL_CROP*(st.targetPct/100)){\n      const bonus=600+SAVE.stage*150;SAVE.coins+=bonus;\n      SAVE.stage=(SAVE.stage%STAGES.length)+1;persist();playCoin();\n      toast(`\ud83c\udf89 Stage Complete! +${bonus} coins \u2192 Next: ${curStage().name}`);\n      function applyHarvester(){\n  const hv=curHarv();\n  hBody1.material=M(hv.color,.35,.28);\n  hBody2.material=M(hv.color,.4,.25);\n  hBody3.material=M(hv.color,.35,.2);\n  hHeaderBody.material=M(hv.color,.35,.25);\n  augerPipe.material=M(hv.color,.45,.25);\n  hStripe1.material=M(hv.stripe,.3,.2);\n  hStripe2.material=M(hv.stripe,.35,.2);\n  H.maxGrain=100+SAVE.up.tank*50+hv.tankBonus;\n}\napplyHarvester();\nbuildField();\n    }\n\n    // Update dust & falling grain stream particles\n    dustParticles.forEach(p=>{\n      if(p.life>0){p.life-=dt*1.2;p.m.position.y+=dt*1.4;p.m.scale.setScalar(1.8-p.life);p.m.visible=p.life>0}\n    });\n    streamParticles.forEach(p=>{\n      if(p.life>0){\n        p.life-=dt*1.4;\n        p.vy-=9.8*dt;\n        p.m.position.x+=p.vx*dt;\n        p.m.position.y+=p.vy*dt;\n        p.m.position.z+=p.vz*dt;\n        if(p.m.position.y<1.5||p.life<=0){p.life=0;p.m.visible=false}\n      }\n    });\n\n    if(frame%5===0){\n      emitSmoke(H.x+Math.sin(H.h)*(-1.55)+Math.cos(H.h)*1.15,4.75,H.z+Math.cos(H.h)*(-1.55)-Math.sin(H.h)*1.15);\n      emitSmoke(T.x+Math.sin(T.h)*0.7+Math.cos(T.h)*0.52,3.25,T.z+Math.cos(T.h)*0.7-Math.sin(T.h)*0.52);\n    }\n    smokeParticles.forEach(p=>{\n      if(p.life>0){p.life-=dt*0.9;p.m.position.y+=dt*2.2;p.m.scale.addScalar(dt*1.4);p.m.material.opacity=p.life*0.32;p.m.visible=p.life>0}\n    });\n    hWheels.forEach(w=>w.rotation.x+=H.v*dt*0.9);\n    tWheels.forEach(w=>w.rotation.x+=T.v*dt*1.1);\n  }\n\n  // Sync 3D vehicle models & visible grain fill\n  harvester.position.set(H.x,0,H.z);harvester.rotation.y=H.h;\n  tractor.position.set(T.x,0,T.z);tractor.rotation.y=T.h;\n  hTankGrain.visible=H.grain>2;\n  hTankGrain.scale.y=Math.max(1,(H.grain/H.maxGrain)*10);\n  hTankGrain.position.y=3.65+hTankGrain.scale.y*0.03;\n  trolleyGrain.visible=T.grain>1;\n  trolleyGrain.scale.y=Math.max(1,(T.grain/T.maxGrain)*16);\n  trolleyGrain.position.y=1.05+trolleyGrain.scale.y*0.035;\n  sellRing.scale.setScalar(1+Math.sin(now/240)*0.06);\n\n  // Camera\n  const s=Math.sin(V.h),c=Math.cos(V.h);\n  if(S.camMode===0){\n    const dist=S.camDist;\n    camera.position.lerp(new THREE.Vector3(V.x-s*dist,active==='harvester'?7.2:5.8,V.z-c*dist),Math.min(1,dt*6*S.camSens+0.05));\n    camera.lookAt(V.x+s*2,2.1,V.z+c*2);\n  }else if(S.camMode===1){\n    camera.position.set(V.x+s*1.2,active==='harvester'?3.25:2.65,V.z+c*1.2);\n    camera.lookAt(V.x+s*12,1.6,V.z+c*12);\n  }else{\n    camera.position.set(V.x,32+S.camDist*0.5,V.z-2);\n    camera.lookAt(V.x,0,V.z);\n  }\n  sun.position.set(V.x+25,42,V.z+18);sun.target.position.set(V.x,0,V.z);\n\n  if(engGain&&envGain){\n    engGain.gain.value=(!paused?0.09*S.engineVol*S.masterVol:0);\n    engOsc.frequency.value=44+Math.abs(V.v)*6+(input.gas?14:0);\n    envGain.gain.value=(!paused?0.06*S.envVol*S.masterVol:0);\n  }\n\n  if(frame%6===0){\n    $('coin-txt').textContent=SAVE.coins;\n    const m=Math.floor(elapsed/60),sec=Math.floor(elapsed%60);\n    $('time-txt').textContent=`${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;\n    const pct=Math.floor((active==='harvester'?H.grain/H.maxGrain:T.grain/T.maxGrain)*100);\n    $('veh-txt').textContent=active==='harvester'?'Combine':'Tractor';\n    $('grain-fill').style.width=pct+'%';$('grain-txt').textContent=pct+'%';\n    $('spd-txt').textContent=Math.round(Math.abs(V.v)*3.4)+' km/h';\n  }\n  renderer.render(scene,camera);\n}\n\napplySettings();\nrequestAnimationFrame(tick);\n<\/script>\n</body>\n</html>"
};

let activeExternalFrame = null;
function openExternalGame(pageId, frameId, file){
 showPage(pageId);
 activeExternalFrame = frameId;
 const frame = document.getElementById(frameId);
 if(frame){
  if(typeof EMBEDDED_GAMES !== 'undefined' && EMBEDDED_GAMES[frameId]){
   frame.srcdoc = EMBEDDED_GAMES[frameId];
  } else {
   frame.src = file;
  }
 }
}
function closeApex(){
 askQuitGame("apex");
}

/* COLOUR SHIFT 3D IFRAME */
const colorShiftSource = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>COLOUR SHIFT 3D | SHIVAGAME</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{width:100%;height:100%;overflow:hidden;font-family:"Trebuchet MS",system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}
body{background:linear-gradient(130deg,#120b3d,#4a126b,#063b66,#6b1050,#120b3d);background-size:400% 400%;animation:bg 18s ease infinite}
@keyframes bg{50%{background-position:100% 100%}}
.orb{position:fixed;width:45vmax;height:45vmax;border-radius:50%;filter:blur(70px);opacity:.3;animation:float 14s ease-in-out infinite alternate;pointer-events:none}
@keyframes float{to{transform:translate(18vw,12vh) scale(1.25)}}
canvas{position:fixed;inset:0;width:100%;height:100%;display:block}
#gl{touch-action:none}
#fx{pointer-events:none;z-index:30}
.screen{position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:space-between;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));pointer-events:none;z-index:5}
.screen.on{display:flex}
.screen button,.card{pointer-events:auto}
button{font:inherit;font-weight:700;color:#fff;border:1px solid #ffffff44;border-radius:16px;background:linear-gradient(145deg,#ffffff2e,#ffffff0d);padding:11px 16px;cursor:pointer;box-shadow:0 6px 18px #0006,inset 0 1px 0 #fff5;transition:transform .12s,filter .12s}
button:hover{filter:brightness(1.25)}
button:active{transform:scale(.94)}
button:disabled{opacity:.35;cursor:default}
.main{background:linear-gradient(135deg,#00e5ff,#7c4dff 55%,#ff3d9a);font-size:20px;padding:14px 40px;box-shadow:0 0 28px #b04dffaa,inset 0 1px 0 #fff8}
h1{font-size:clamp(34px,min(11vw,9vh),84px);line-height:1;text-align:center;letter-spacing:2px;font-style:italic}
h1 span{background:linear-gradient(90deg,#00f0ff,#ffe600,#ff3d9a,#00f0ff);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 4s linear infinite;filter:drop-shadow(0 0 12px #d34dff)}
@keyframes shine{to{background-position:250% 0}}
.brand{letter-spacing:6px;font-size:12px;opacity:.75;margin-top:6px}
.row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.stats{font-size:14px;opacity:.9;text-align:center;margin:10px 0}
.stats b{color:#ffe600}
#hud{width:100%;max-width:700px;display:flex;justify-content:space-between;align-items:center;gap:8px}
#hud button{padding:9px 14px}
.title{text-align:center;font-size:22px;font-weight:800;text-shadow:0 0 14px #00e5ff}
#info{width:100%;max-width:520px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;text-align:center;font-size:11px;text-transform:uppercase}
#info div{background:#0005;border:1px solid #ffffff2a;border-radius:12px;padding:5px}
#info b{display:block;font-size:17px;color:#6ff3ff}
#top{width:100%;display:flex;flex-direction:column;align-items:center}
#tools{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:100%;max-width:460px}
.modal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#08031caa;backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);z-index:20;padding:14px}
.modal.on{display:flex}
.card{width:min(390px,100%);max-height:100%;overflow:auto;text-align:center;background:linear-gradient(160deg,#35206fee,#170d3bf2);border:1px solid #ffffff3d;border-radius:26px;padding:22px 18px;box-shadow:0 0 50px #7c4dff88;animation:pop .28s ease}
@keyframes pop{from{transform:scale(.8);opacity:0}}
.card h2{font-size:28px;margin-bottom:14px}
.col{display:flex;flex-direction:column;gap:10px}
#grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px}
#grid button{padding:9px 0;min-height:48px;border-radius:12px;font-size:15px}
#grid button.done{background:linear-gradient(145deg,#00c98d,#0077b6)}
#grid button small{display:block;font-size:9px;color:#ffe600}
.stars{font-size:44px;color:#ffe600;text-shadow:0 0 18px #ffa600;letter-spacing:6px}
.res{margin:10px 0 16px;line-height:1.7}
#toast{position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#000b;border-radius:20px;padding:9px 16px;font-size:14px;opacity:0;transition:opacity .25s;pointer-events:none;z-index:25;text-align:center;width:max-content;max-width:90%}
#toast.on{opacity:1}
@media(max-height:520px){h1{font-size:34px}.brand{display:none}.stats{margin:4px}.main{padding:8px 30px}#info{margin-top:3px}button{padding:7px 12px}}
</style> </head><body><div class="orb" style="background:#00e5ff;top:-15vmax;left:-10vmax"></div><div class="orb" style="background:#ff2d95;bottom:-18vmax;right:-8vmax;animation-delay:-7s"></div><canvas id="gl"></canvas><section class="screen on" id="menu"><div id="menuTop"><h1><span>COLOUR SHIFT</span><br><span>3D</span></h1><div class="brand" style="text-align:center">SHIVAGAME</div></div><div id="menuBottom" class="col" style="align-items:center;gap:4px"><div class="stats">Best score <b id="mBest">0</b> &nbsp;•&nbsp; Levels completed <b id="mDone">0</b></div><button class="main" data-act="play">▶ PLAY</button><div class="row" style="margin-top:8px"><button data-act="levels">▦ Levels</button><button data-act="settings">⚙ Settings</button><button data-act="sound" class="snd">🔊</button></div></div></section><section class="screen" id="game"><div id="top"><div id="hud"><button data-act="pause" aria-label="Pause">❚❚</button><div class="title" id="lvTitle">Level 1</div><button data-act="sound" class="snd" aria-label="Sound">🔊</button></div><div id="info"><div>Moves<b id="moves">0</b></div><div>Time<b id="time">0:00</b></div><div>Score<b id="score">0</b></div></div></div><div id="tools"><button data-act="undo" id="undoBtn">↶ Undo</button><button data-act="restart">⟳ Restart</button><button data-act="hint">💡 Hint</button></div></section><div class="modal" id="levels"><div class="card"><h2>Select Level</h2><div id="grid"></div><div class="row"><button data-act="prev" id="prevBtn">◀</button><button data-act="close">Close</button><button data-act="next" id="nextBtn">▶</button></div></div></div><div class="modal" id="settings"><div class="card"><h2>Settings</h2><div class="col"><button data-act="sound" id="sndSet"></button><button data-act="music" id="musSet"></button><button data-act="quality" id="qSet"></button><button data-act="reset" id="resetBtn">Reset progress</button><button data-act="close" class="main">Done</button></div></div></div><div class="modal" id="pause"><div class="card"><h2>Paused</h2><div class="col"><button data-act="close" class="main">▶ Resume</button><button data-act="restart">⟳ Restart</button><button data-act="levels">▦ Levels</button><button data-act="settings">⚙ Settings</button><button data-act="home">⌂ Main menu</button></div></div></div><div class="modal" id="win"><div class="card"><h2>Level Complete!</h2><div class="stars" id="stars"></div><div class="res" id="result"></div><div class="col"><button data-act="nextLevel" class="main">Next Level ▶</button><div class="row"><button data-act="restart">⟳ Restart</button><button data-act="home">⌂ Menu</button></div></div></div></div><div id="toast"></div><canvas id="fx"></canvas> <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>
<script>
/*LOGIC*/
const CAP = 4;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const top1 = t => t[t.length-1];
function run(t){let n=0;for(let i=t.length-1;i>=0&&t[i]===top1(t);i--)n++;return n}
function canPour(s,a,b){return a!==b&&s[a].length>0&&s[b].length<CAP&&(s[b].length===0||top1(s[b])===top1(s[a]))}
function pourState(s,a,b){const n=Math.min(run(s[a]),CAP-s[b].length),c=top1(s[a]);for(let i=0;i<n;i++){s[a].pop();s[b].push(c)}return n}
const tubeDone = t => t.length===CAP && run(t)===CAP;
const solved = s => s.every(t=>t.length===0||tubeDone(t));
/* Depth-first solver. Returns a list of moves, or null if none was found. */
function solve(start,limit){
  const seen=new Set(),path=[];let nodes=0;
  function dfs(s){
    if(solved(s))return true;
    if(++nodes>limit)return false;
    const key=s.map(t=>t.join(',')).sort().join('|');
    if(seen.has(key))return false;
    seen.add(key);
    const moves=[];
    for(let a=0;a<s.length;a++){
      if(!s[a].length||tubeDone(s[a]))continue;
      const r=run(s[a]);let usedEmpty=false;
      for(let b=0;b<s.length;b++){
        if(!canPour(s,a,b))continue;
        const empty=s[b].length===0;
        if(empty){if(usedEmpty||r===s[a].length)continue;usedEmpty=true}
        const space=CAP-s[b].length;
        moves.push([a,b,(empty?0:10)+(r<=space?5:0)+(r===s[a].length?3:0)+s[b].length]);
      }
    }
    moves.sort((x,y)=>y[2]-x[2]);
    for(const [a,b] of moves){
      const next=s.map(t=>t.slice());pourState(next,a,b);
      path.push([a,b]);
      if(dfs(next))return true;
      path.pop();
      if(nodes>limit)return false;
    }
    return false;
  }
  return dfs(start.map(t=>t.slice()))?path:null;
}
/* Endless levels: the same number always gives the same puzzle, and each is verified by the solver. */
function colorCount(n){return n<3?3:Math.min(10,3+Math.floor((n+1)/5))}
function makeLevel(n){
  const colors=colorCount(n);
  for(let attempt=0;;attempt++){
    const rand=rng(n*7919+attempt*104729+17),bag=[];
    for(let c=0;c<10;c++)bag.push(c);
    for(let i=9;i>0;i--){const j=rand()*(i+1)|0;[bag[i],bag[j]]=[bag[j],bag[i]]}
    const units=[];
    for(let c=0;c<colors;c++)for(let k=0;k<CAP;k++)units.push(bag[c]);
    for(let i=units.length-1;i>0;i--){const j=rand()*(i+1)|0;[units[i],units[j]]=[units[j],units[i]]}
    const s=[];
    for(let i=0;i<colors;i++)s.push(units.slice(i*CAP,i*CAP+CAP));
    s.push([],[]);
    if(!s.some(tubeDone)&&solve(s,20000))return s;
  }
}
/*END LOGIC*/

const $ = id => document.getElementById(id);
const COLORS=[0xff2d55,0x00b8ff,0xffd60a,0x30e35a,0xa54bff,0xff7a00,0xff5fd2,0x00e6c3,0x2f4bff,0xe8f0ff];

/* ---------- save data ---------- */
const DEFAULTS={unlocked:1,scores:{},sound:true,music:false,hq:true};
let save={...DEFAULTS,scores:{}};
try{save={...save,...JSON.parse(localStorage.getItem('colourShift3D')||'{}')}}catch(e){}
function persist(){try{localStorage.setItem('colourShift3D',JSON.stringify(save))}catch(e){}}

/* ---------- sound ---------- */
let ac=null;
function audio(){
  if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(A)ac=new A()}
  if(ac&&ac.state==='suspended')ac.resume();
  return ac;
}
function tone(f,d,type='sine',vol=.12,delay=0,end=f){
  const c=audio();if(!c)return;
  const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d);
}
function sfx(name,n=1){
  if(!save.sound)return;
  if(name==='click')tone(520,.08,'triangle');
  if(name==='select')tone(420,.12,'sine',.14,0,700);
  if(name==='bad')tone(180,.2,'square',.07,0,110);
  if(name==='pour')for(let i=0;i<n*4;i++)tone(300+i*35+Math.random()*120,.09,'sine',.08,.18+i*.07,520+i*40);
  if(name==='tube')[660,880,1100].forEach((f,i)=>tone(f,.25,'triangle',.1,i*.08));
  if(name==='win')[523,659,784,1047,1319].forEach((f,i)=>tone(f,.4,'triangle',.13,i*.11));
}
let step=0;
setInterval(()=>{
  if(!save.music||!save.sound||!ac||document.hidden)return;
  const notes=[262,330,392,494,440,392,330,294];
  tone(notes[step++%notes.length],.9,'sine',.035);
},600);

let toastTimer;
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),2200)}

if(!window.THREE){
  document.body.innerHTML='<p style="padding:40px;text-align:center">The 3D library could not load. Check your internet connection and refresh the page.</p>';
  throw new Error('Three.js not loaded');
}

/* ---------- 3D scene ---------- */
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:true})}
catch(e){document.body.innerHTML='<p style="padding:40px;text-align:center">This browser does not support WebGL.</p>';throw e}
renderer.outputEncoding=THREE.sRGBEncoding;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(32,1,.1,200);
scene.add(new THREE.HemisphereLight(0xffffff,0x40206a,.75));
const sun=new THREE.DirectionalLight(0xffffff,.65);sun.position.set(3,6,8);scene.add(sun);
const pink=new THREE.PointLight(0xff3da5,.8,30);pink.position.set(-7,3,4);scene.add(pink);
const cyan=new THREE.PointLight(0x20e0ff,.8,30);cyan.position.set(7,-3,4);scene.add(cyan);

/* environment map for glass reflections */
(function(){
  const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#bfe9ff');gr.addColorStop(.45,'#4b2a8f');gr.addColorStop(1,'#12061f');
  g.fillStyle=gr;g.fillRect(0,0,512,256);
  [[60,'#ffffff'],[200,'#ff66c4'],[330,'#ffffff'],[450,'#40eaff']].forEach(([x,col])=>{g.fillStyle=col;g.fillRect(x,30,22,150)});
  const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;tex.encoding=THREE.sRGBEncoding;
  const pm=new THREE.PMREMGenerator(renderer);
  scene.environment=pm.fromEquirectangular(tex).texture;
  tex.dispose();pm.dispose();
})();

const R=.5, LR=.42, UNIT=.6, BASE=.46, H=3.15;
const profile=[];
for(let i=0;i<=10;i++){const a=i/10*Math.PI/2;profile.push(new THREE.Vector2(Math.max(.001,Math.sin(a)*R),R-Math.cos(a)*R))}
profile.push(new THREE.Vector2(R,H),new THREE.Vector2(R+.05,H+.06));
const glassGeo=new THREE.LatheGeometry(profile,32);
const rimGeo=new THREE.TorusGeometry(R+.05,.035,8,32);
const layerGeo=new THREE.CylinderGeometry(LR,LR,1,28);
const capGeo=new THREE.SphereGeometry(LR,28,12,0,Math.PI*2,Math.PI/2,Math.PI/2);
const shineGeo=new THREE.PlaneGeometry(.08,H-.8);
const hitGeo=new THREE.BoxGeometry(1.35,H+.7,1.2);
const ringGeo=new THREE.TorusGeometry(.66,.04,8,40);
const glassMat=new THREE.MeshStandardMaterial({color:0xcfefff,metalness:.6,roughness:.05,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.6});
const rimMat=new THREE.MeshStandardMaterial({color:0xffffff,metalness:.8,roughness:.1,transparent:true,opacity:.75});
const shineMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.28,depthWrite:false});
const hidden=new THREE.MeshBasicMaterial({visible:false});
const liquidMats=COLORS.map(c=>new THREE.MeshStandardMaterial({color:new THREE.Color(c).convertSRGBToLinear(),emissive:new THREE.Color(c).convertSRGBToLinear(),emissiveIntensity:.3,roughness:.25,metalness:.1,envMapIntensity:.5}));

const board=new THREE.Group();scene.add(board);
let tubes=[];
function makeTube(i){
  const g=new THREE.Group();
  const glass=new THREE.Mesh(glassGeo,glassMat);glass.renderOrder=2;g.add(glass);
  const rim=new THREE.Mesh(rimGeo,rimMat);rim.rotation.x=Math.PI/2;rim.position.y=H+.06;g.add(rim);
  const shine=new THREE.Mesh(shineGeo,shineMat);shine.position.set(-.27,H/2+.2,R*.86);shine.renderOrder=3;g.add(shine);
  const cap=new THREE.Mesh(capGeo,liquidMats[0]);cap.position.y=BASE;g.add(cap);
  const layers=[];
  for(let k=0;k<CAP;k++){const m=new THREE.Mesh(layerGeo,liquidMats[0]);m.visible=false;g.add(m);layers.push(m)}
  const hit=new THREE.Mesh(hitGeo,hidden);hit.position.y=H/2;hit.userData.index=i;g.add(hit);
  const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0x6ff3ff}));ring.rotation.x=Math.PI/2;ring.position.y=-.12;ring.visible=false;g.add(ring);
  board.add(g);
  return {g,cap,layers,hit,ring,home:new THREE.Vector3()};
}
/* segments: [[color, amount], ...] from bottom to top */
function paint(t,segs){
  let y=BASE;
  t.layers.forEach((m,k)=>{
    const s=segs[k];
    m.visible=!!s&&s[1]>.001;
    if(!m.visible)return;
    const h=s[1]*UNIT;
    m.material=liquidMats[s[0]];m.scale.y=h;m.position.y=y+h/2;y+=h;
  });
  t.cap.visible=!!segs[0]&&segs[0][1]>.001;
  if(t.cap.visible)t.cap.material=liquidMats[segs[0][0]];
}
const segsOf = t => t.map(c=>[c,1]);

/* ---------- game state ---------- */
let mode='menu',level=1,state=[],history=[],moves=0,elapsed=0,selected=-1,hints=0,undos=0,pour=null,hintPair=null,finished=false,page=0,modalStack=[];

function buildBoard(s){
  tubes.forEach(t=>{board.remove(t.g);t.ring.material.dispose()});
  tubes=s.map((c,i)=>{const t=makeTube(i);paint(t,segsOf(c));return t});
  layout();
}
function layout(){
  const W=innerWidth,Ht=innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,save.hq?2:1));
  renderer.setSize(W,Ht,false);
  camera.aspect=W/Ht;
  const fx=$('fx');fx.width=W;fx.height=Ht;
  let topPx,botPx;
  if(mode==='menu'){topPx=$('menuTop').getBoundingClientRect().bottom+8;botPx=Ht-$('menuBottom').getBoundingClientRect().top+8}
  else{topPx=$('top').getBoundingClientRect().bottom+6;botPx=Ht-$('tools').getBoundingClientRect().top+6}
  const availH=Math.max(100,Ht-topPx-botPx),availW=Math.max(100,W-16),n=tubes.length;
  let best=null;
  for(let rows=1;rows<=Math.min(3,n);rows++){
    const cols=Math.ceil(n/rows),w=cols*1.45,h=rows*(H+1.5),wpp=Math.max(w/availW,h/availH);
    if(!best||wpp<best.wpp)best={rows,cols,wpp};
  }
  const {rows,cols,wpp}=best,rowH=H+1.5;
  tubes.forEach((t,i)=>{
    const row=Math.floor(i/cols),count=Math.min(cols,n-row*cols),col=i-row*cols;
    t.home.set((col-(count-1)/2)*1.45,((rows-1)/2-row)*rowH-H/2-.2,0);
    t.g.position.copy(t.home);t.g.rotation.set(0,0,0);
  });
  const dist=wpp*Ht/(2*Math.tan(camera.fov*Math.PI/360));
  camera.userData={y:(topPx-botPx)/2*wpp,dist};
  camera.updateProjectionMatrix();
}

function showScreen(name){
  mode=name;
  $('menu').classList.toggle('on',name==='menu');
  $('game').classList.toggle('on',name==='game');
}
function openModal(id){
  if(modalStack[modalStack.length-1]===id)return;
  modalStack.push(id);renderModals();
}
function closeModal(){modalStack.pop();renderModals()}
function closeAll(){modalStack=[];renderModals()}
function renderModals(){
  const cur=modalStack[modalStack.length-1];
  document.querySelectorAll('.modal').forEach(m=>m.classList.toggle('on',m.id===cur));
}

function goMenu(){
  cancelPour();closeAll();stopConfetti();showScreen('menu');selected=-1;hintPair=null;
  refresh();
  buildBoard([[0,1,2,3],[4,5,6,0],[2,7,1,4],[6,3,5,7]]);
}
function startLevel(n){
  cancelPour();closeAll();stopConfetti();
  level=n;state=makeLevel(n);history=[];moves=0;elapsed=0;hints=0;undos=0;selected=-1;hintPair=null;finished=false;
  showScreen('game');refresh();buildBoard(state);
  if(n===1)toast('Tap a tube, then tap where you want to pour');
}

function currentScore(){return Math.max(100,1000+colorCount(level)*100-moves*10-Math.floor(elapsed)*2-hints*100-undos*25)}
const fmt = s => Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function refresh(){
  const all=Object.values(save.scores);
  $('mBest').textContent=all.reduce((a,b)=>Math.max(a,b),0);
  $('mDone').textContent=all.length;
  $('lvTitle').textContent='Level '+level;
  $('moves').textContent=moves;
  $('time').textContent=fmt(elapsed);
  $('score').textContent=currentScore();
  $('undoBtn').disabled=!history.length||finished;
  document.querySelectorAll('.snd').forEach(b=>b.textContent=save.sound?'🔊':'🔇');
  $('sndSet').textContent='Sound: '+(save.sound?'ON':'OFF');
  $('musSet').textContent='Music: '+(save.music?'ON':'OFF');
  $('qSet').textContent='Graphics: '+(save.hq?'High':'Battery saver');
}
function renderLevels(){
  const grid=$('grid');grid.innerHTML='';
  for(let i=page*20+1;i<=page*20+20;i++){
    const b=document.createElement('button'),done=save.scores[i];
    b.disabled=i>save.unlocked;
    b.textContent=b.disabled?'🔒':i;
    if(done){b.className='done';const s=document.createElement('small');s.textContent=done;b.appendChild(s)}
    b.onclick=()=>{sfx('click');startLevel(i)};
    grid.appendChild(b);
  }
  $('prevBtn').disabled=page===0;
  $('nextBtn').disabled=(page+1)*20>=save.unlocked+20;
}

/* ---------- moves ---------- */
function tapTube(i){
  if(mode!=='game'||modalStack.length||finished)return;
  if(pour)finishPour();
  if(finished)return;
  hintPair=hintPair&&hintPair[1]===i&&hintPair[0]===selected?null:hintPair;
  if(selected<0){
    if(!state[i].length){sfx('bad');return}
    selected=i;sfx('select');return;
  }
  if(selected===i){selected=-1;sfx('click');return}
  if(!canPour(state,selected,i)){
    sfx('bad');
    toast(state[i].length===CAP?'That tube is full':'Colours must match');
    selected=state[i].length?i:-1;
    return;
  }
  const a=selected,before=segsOf(state[a]),after=segsOf(state[i]),color=top1(state[a]);
  history.push(state.map(t=>t.slice()));
  const n=pourState(state,a,i);
  moves++;selected=-1;hintPair=null;
  pour={a,b:i,n,color,before,after,t:0,dur:.85+n*.12};
  sfx('pour',n);refresh();
}
function cancelPour(){
  if(!pour)return;
  pour=null;stream.visible=false;
  tubes.forEach((t,i)=>{paint(t,segsOf(state[i]));t.g.position.copy(t.home);t.g.rotation.z=0});
}
function finishPour(){
  if(!pour)return;
  const b=pour.b;cancelPour();
  if(solved(state))return win();
  if(tubeDone(state[b]))sfx('tube');
  if(!state.some((_,x)=>state.some((_,y)=>canPour(state,x,y))))toast('No moves left. Use Undo or Restart.');
}
const stream=new THREE.Mesh(new THREE.CylinderGeometry(.07,.055,1,10),liquidMats[0]);stream.visible=false;board.add(stream);
const ease = x => x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
function animatePour(dt){
  pour.t+=dt;
  const p=Math.min(1,pour.t/pour.dur),A=tubes[pour.a],B=tubes[pour.b];
  const s=B.home.x>=A.home.x?1:-1;
  const move=ease(Math.max(0,Math.min(1,p/.3,(1-p)/.25)));
  const flow=Math.max(0,Math.min(1,(p-.3)/.45));
  const angle=move*(1.25+flow*.45),rz=-s*angle;
  /* keep the pouring lip just above the receiving tube */
  const lx=s*R,ly=H;
  const sx=A.home.x+lx,sy=A.home.y+ly;
  const ex=B.home.x-s*.12,ey=B.home.y+H+.45;
  const mx=sx+(ex-sx)*move,my=sy+(ey-sy)*move;
  A.g.position.set(mx-(lx*Math.cos(rz)-ly*Math.sin(rz)),my-(lx*Math.sin(rz)+ly*Math.cos(rz)),move*.8);
  A.g.rotation.z=rz;
  const src=pour.before.map(x=>x.slice());
  let take=pour.n*flow;
  for(let k=src.length-1;k>=0&&take>0;k--){const d=Math.min(take,src[k][1]);src[k][1]-=d;take-=d}
  paint(A,src);
  const dst=pour.after.map(x=>x.slice());
  if(dst.length&&dst[dst.length-1][0]===pour.color)dst[dst.length-1][1]+=pour.n*flow;
  else dst.push([pour.color,pour.n*flow]);
  paint(B,dst);
  stream.visible=flow>0&&flow<1;
  if(stream.visible){
    const level_=dst.reduce((a,x)=>a+x[1],0),bottom=B.home.y+BASE+level_*UNIT,len=Math.max(.05,my-bottom);
    stream.material=liquidMats[pour.color];
    stream.scale.set(1,len,1);stream.position.set(mx+s*.06,my-len/2,.8);
  }
  if(p>=1)finishPour();
}
function undo(){
  if(finished||mode!=='game')return;
  cancelPour();
  if(!history.length)return toast('Nothing to undo');
  state=history.pop();moves++;undos++;selected=-1;hintPair=null;
  tubes.forEach((t,i)=>paint(t,segsOf(state[i])));
  refresh();
}
function hint(){
  if(finished||mode!=='game')return;
  if(pour)finishPour();
  if(finished)return;
  const path=solve(state,200000);
  if(!path||!path.length)return toast('No solution from here. Try Undo or Restart.');
  hints++;hintPair=path[0];selected=-1;refresh();
  toast('Pour tube '+(path[0][0]+1)+' into tube '+(path[0][1]+1));
}
function win(){
  finished=true;
  const score=currentScore(),ideal=colorCount(level)*3+3;
  const stars=moves<=ideal&&!hints?3:moves<=ideal*1.5?2:1;
  save.scores[level]=Math.max(score,save.scores[level]||0);
  save.unlocked=Math.max(save.unlocked,level+1);
  persist();refresh();sfx('win');startConfetti();
  $('stars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
  $('result').innerHTML='Score <b>'+score+'</b><br>Moves '+moves+' • Time '+fmt(elapsed)+'<br>Best on this level '+save.scores[level];
  openModal('win');
}

/* ---------- confetti ---------- */
let confetti=[];
const fctx=$('fx').getContext('2d');
function startConfetti(){
  confetti=Array.from({length:save.hq?180:90},()=>({x:Math.random()*innerWidth,y:-Math.random()*innerHeight*.7,vx:Math.random()*120-60,vy:120+Math.random()*220,r:Math.random()*6,s:5+Math.random()*7,c:'#'+COLORS[Math.random()*10|0].toString(16).padStart(6,'0')}));
}
function stopConfetti(){confetti=[];fctx.clearRect(0,0,$('fx').width,$('fx').height)}
function drawConfetti(dt){
  if(!confetti.length)return;
  fctx.clearRect(0,0,$('fx').width,$('fx').height);
  confetti=confetti.filter(p=>p.y<innerHeight+20);
  confetti.forEach(p=>{
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*7;
    fctx.save();fctx.translate(p.x,p.y);fctx.rotate(p.r);fctx.fillStyle=p.c;fctx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);fctx.restore();
  });
}

/* ---------- input ---------- */
let resetArmed=0;
const actions={
  play(){startLevel(save.unlocked)},
  levels(){page=Math.floor((save.unlocked-1)/20);renderLevels();openModal('levels')},
  settings(){openModal('settings')},
  sound(){save.sound=!save.sound;persist();refresh();sfx('click')},
  music(){save.music=!save.music;if(save.music)save.sound=true;persist();audio();refresh()},
  quality(){save.hq=!save.hq;persist();refresh();cancelPour();layout()},
  reset(){
    if(Date.now()-resetArmed>3000){resetArmed=Date.now();return toast('Tap Reset again to erase all progress')}
    resetArmed=0;save.unlocked=1;save.scores={};persist();goMenu();toast('Progress reset');
  },
  close(){closeModal()},
  prev(){page=Math.max(0,page-1);renderLevels()},
  next(){page++;renderLevels()},
  pause(){if(pour)finishPour();if(!finished)openModal('pause')},
  home(){goMenu()},
  restart(){startLevel(level)},
  undo, hint,
  nextLevel(){startLevel(level+1)}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');
  if(!b)return;
  b.blur();
  if(b.dataset.act!=='sound')sfx('click');
  actions[b.dataset.act]();
});
const ray=new THREE.Raycaster(),pt=new THREE.Vector2();
$('gl').addEventListener('pointerdown',e=>{
  audio();
  if(mode!=='game')return;
  pt.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);
  scene.updateMatrixWorld();
  ray.setFromCamera(pt,camera);
  const hit=ray.intersectObjects(tubes.map(t=>t.hit))[0];
  if(hit)tapTube(hit.object.userData.index);
});
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(k==='escape'||k==='p'){
    if(modalStack.length){if(modalStack[modalStack.length-1]!=='win')closeModal()}
    else if(mode==='game')actions.pause();
    return;
  }
  if(mode!=='game'||modalStack.length)return;
  if(k==='u'||k==='z')undo();
  else if(k==='r')startLevel(level);
  else if(k==='h')hint();
  else{const i='1234567890-='.indexOf(k);if(i>=0&&i<tubes.length)tapTube(i)}
});
addEventListener('resize',()=>{cancelPour();layout();if(pourWinPending())win()});
function pourWinPending(){return mode==='game'&&!finished&&state.length&&solved(state)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='game'&&!finished&&!modalStack.length)actions.pause()});

/* ---------- loop ---------- */
let last=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const time=now/1000;
  if(mode==='game'&&!finished&&!modalStack.length){
    const before=Math.floor(elapsed);elapsed+=dt;
    if(Math.floor(elapsed)!==before)refresh();
  }
  if(pour)animatePour(dt);
  tubes.forEach((t,i)=>{
    const busy=pour&&(pour.a===i||pour.b===i);
    if(!busy){
      const lift=i===selected?.45:0;
      t.g.position.y+=(t.home.y+lift-t.g.position.y)*Math.min(1,dt*14);
      t.g.rotation.y=mode==='menu'?Math.sin(time+i)*.3:0;
      t.g.rotation.z=mode==='menu'?Math.sin(time*.8+i*1.4)*.05:0;
    }
    const hinted=hintPair&&hintPair.includes(i);
    t.ring.visible=i===selected||hinted;
    if(t.ring.visible){
      t.ring.material.color.set(hinted?(i===hintPair[0]?0xffe600:0x39ff88):0x6ff3ff);
      t.ring.scale.setScalar(1+Math.sin(time*7)*.08);
    }
  });
  const c=camera.userData,sway=Math.sin(time*.35)*(mode==='menu'?.06:.015);
  camera.position.set(Math.sin(sway)*c.dist,c.y,Math.cos(sway)*c.dist);
  camera.lookAt(0,c.y,0);
  drawConfetti(dt);
  renderer.render(scene,camera);
}
goMenu();
requestAnimationFrame(loop);
<\/script>
</body>
</html>
`;
let colorShiftLoaded = false;
function openColorShift(){
 showPage("colorShiftGame");
 const frame=document.getElementById("colorShiftFrame");
 if(frame && (!colorShiftLoaded || !frame.srcdoc)){frame.srcdoc=colorShiftSource;colorShiftLoaded=true;}
}
function closeColorShift(){
 askQuitGame("colorShift");
}

/* CAR WASH SIMULATOR 3D IFRAME */
const carWashSource = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>CAR WASH SIMULATOR 3D</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{width:100%;height:100%;overflow:hidden;background:#0b1220;color:#fff;font-family:"Trebuchet MS",system-ui,sans-serif;user-select:none;-webkit-user-select:none}
canvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}
button{font:inherit;font-weight:700;color:#fff;background:linear-gradient(160deg,#2b4a72ee,#132238ee);border:1px solid #7fd8ff55;border-radius:14px;padding:10px 14px;cursor:pointer;box-shadow:0 5px 16px #0008,inset 0 1px 0 #fff3}
button:active{transform:scale(.95)}
button:disabled{opacity:.4;cursor:default}
button.main{background:linear-gradient(135deg,#00c6ff,#0066ff);font-size:19px}
button.on{background:linear-gradient(160deg,#ffcc33,#ff7a00);border-color:#fff}
.screen{position:fixed;display:none}
.screen.show{display:flex}
#menu{inset:0;flex-direction:column;justify-content:safe center;align-items:center;text-align:center;padding:16px;background:radial-gradient(ellipse at center,#050b16cc 0,#050b1655 55%,transparent 85%);overflow:auto}
h1{font-size:clamp(30px,min(7vw,11vh),68px);font-style:italic;line-height:1;text-shadow:0 0 24px #00b7ff}
h1 span{color:#38d3ff}
#menu .btns{display:grid;grid-template-columns:repeat(2,minmax(130px,170px));gap:9px;margin-top:2.5vh}
#menu .main{grid-column:1/3}
#hud{inset:0;pointer-events:none;flex-direction:column;justify-content:space-between;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
#hud button,#hud .panel{pointer-events:auto}
.bar{display:flex;gap:8px;justify-content:space-between;align-items:flex-start}
.panel{background:#07101fcc;border:1px solid #7fd8ff44;border-radius:14px;padding:7px 12px;font-size:13px}
#task{flex:1;max-width:430px;text-align:center}
#task b{font-size:15px;color:#6fe3ff}
.meter{height:9px;border-radius:9px;background:#ffffff22;margin-top:5px;overflow:hidden}
#fill{height:100%;width:0;background:linear-gradient(90deg,#00e0ff,#4dff9a)}
#tools{display:flex;gap:7px;justify-content:center;flex-wrap:wrap}
#tools button{min-width:64px;font-size:12px;padding:7px 8px}
#tools button i{display:block;font-style:normal;font-size:23px}
#side{position:absolute;right:max(8px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:7px}
.modal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#02060ebb;z-index:10;padding:10px}
.modal.show{display:flex}
.card{width:min(520px,100%);max-height:100%;overflow:auto;background:linear-gradient(170deg,#152c4d,#0a1526);border:1px solid #7fd8ff55;border-radius:22px;padding:18px;text-align:center}
.card h2{margin-bottom:10px}
.col{display:flex;flex-direction:column;gap:9px}
.item{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;background:#ffffff0d;border-radius:12px;padding:7px 10px;margin-bottom:6px;font-size:13px}
.item button{min-width:96px;flex:none}
.money{color:#66ff9e;font-weight:800;font-size:18px;margin-bottom:8px}
h3{font-size:13px;color:#6fe3ff;margin:10px 0 6px;text-align:left;text-transform:uppercase}
#garagebar{left:0;right:0;bottom:max(8px,env(safe-area-inset-bottom));flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#garagebar>*{pointer-events:auto}
.row{display:flex;gap:7px;flex-wrap:wrap;justify-content:center}
.swatch{width:32px;height:32px;border-radius:50%;padding:0}
#toast{position:fixed;left:50%;top:26%;transform:translateX(-50%);background:#000c;padding:9px 16px;border-radius:20px;opacity:0;transition:opacity .25s;pointer-events:none;z-index:20;font-size:14px;width:max-content;max-width:90%;text-align:center}
#toast.show{opacity:1}
@media(max-height:500px){#tools button i{font-size:17px}#tools button{padding:4px 8px}#side button{padding:6px 9px}.panel{padding:4px 10px}#menu .btns{gap:6px}#menu button{padding:7px}}
@media(max-width:560px){#side{top:auto;bottom:170px;transform:none}#task{font-size:11px}.bar .panel{padding:6px 8px}}
#tools{flex-wrap:nowrap;justify-content:safe center;overflow-x:auto;pointer-events:auto;padding-bottom:3px}
#tools button{flex:none;min-width:58px}
#combo{color:#ffd23f;font-weight:800}
input{font:inherit;padding:8px 12px;border-radius:10px;border:1px solid #7fd8ff55;background:#0006;color:#fff;text-align:center;margin-bottom:10px;max-width:100%}
@media(max-height:500px){#menu .btns{grid-template-columns:repeat(4,minmax(110px,160px));margin-top:8px}#menu .main{grid-column:1/-1}h1{font-size:32px}}
</style> </head><body><canvas id="gl"></canvas><div class="screen show" id="menu"><h1>CAR WASH<br><span>SIMULATOR 3D</span></h1><div class="btns"><button class="main" data-a="start">▶ Start Game</button><button data-a="free">🚿 Free Mode</button><button data-a="career">💼 Career Mode</button><button data-a="garage">🏠 Garage</button><button data-a="missions">🎯 Daily Missions</button><button data-a="achieve">🏆 Achievements</button><button data-a="board">📊 Leaderboard</button><button data-a="settings">⚙ Settings</button><button data-a="sound" class="snd"></button></div></div><div class="screen" id="hud"><div class="bar"><button data-a="pause">❚❚</button><div class="panel" id="task"><b id="stage"></b><div id="help"></div><div class="meter"><div id="fill"></div></div></div><div class="panel"><div class="money" id="cash" style="margin:0"></div><div id="clock"></div><div id="combo"></div></div></div><div id="side"><button data-a="zoomIn">＋</button><button data-a="zoomOut">－</button><button data-a="close" id="closeBtn">🔍</button><button data-a="missed" id="missBtn" title="Show missed spots">📍</button><button data-a="sound" class="snd"></button></div><div id="tools"><button data-t="water"><i>💦</i>Water</button><button data-t="foam"><i>🧼</i>Foam</button><button data-t="brush"><i>🧽</i>Brush</button><button data-t="dryer"><i>💨</i>Dryer</button><button data-t="vacuum"><i>🌀</i>Vacuum</button><button data-t="polish"><i>✨</i>Polish</button><button data-t="wax"><i>🕯️</i>Wax</button><button data-t="tire"><i>🛞</i>Tyre</button><button data-t="look"><i>🔄</i>Rotate</button><button data-a="dirty" id="dirtyBtn"><i>🟤</i>Re-dirty</button></div></div><div class="screen" id="garagebar"><div class="panel" id="gName"></div><div class="row" id="colors"></div><div class="row"><button data-a="gPrev">◀ Car</button><button data-a="gWash" id="gWash" class="main">Wash this car</button><button data-a="gNext">Car ▶</button><button data-a="career">Upgrades</button><button data-a="home">Menu</button></div></div><div class="modal" id="mCareer"><div class="card"><h2>Career</h2><div class="money" id="bank"></div><button class="main" data-a="start">▶ Take next job</button><div id="shop"></div><button data-a="back">Close</button></div></div><div class="modal" id="mFree"><div class="card"><h2>Free Mode</h2><p style="font-size:13px;margin-bottom:10px">No timer. Use any tool in any order.</p><div id="freeList"></div><button data-a="back">Close</button></div></div><div class="modal" id="mSettings"><div class="card"><h2>Settings</h2><div class="col"><button data-a="sound" class="sndText"></button><button data-a="quality" id="qBtn"></button><button data-a="sens" id="sensBtn"></button><button data-a="reset">Reset progress</button><p style="font-size:12px;opacity:.8">Drag on the car to use a tool. Drag elsewhere to rotate. Pinch or scroll to zoom.<br>Keys: 1-8 tools, 9 rotate, A/D turn, W/S zoom, Q/E height, C close-up, F missed spots, Esc pause.</p><button class="main" data-a="back">Done</button></div></div></div><div class="modal" id="mPause"><div class="card"><h2>Paused</h2><div class="col"><button class="main" data-a="back">▶ Resume</button><button data-a="restart">⟳ Restart car</button><button data-a="settings">⚙ Settings</button><button data-a="home">⌂ Main menu</button></div></div></div><div class="modal" id="mResult"><div class="card"><h2>✨ Sparkling Clean! ✨</h2><p id="result" style="line-height:1.8;margin-bottom:10px"></p><div class="row"><button class="main" data-a="next">Next Car ▶</button><button data-a="view">👁 View car</button><button data-a="home">Menu</button></div></div></div><div class="modal" id="mInfo"><div class="card"><h2 id="infoTitle"></h2><div id="infoBody"></div><button data-a="back">Close</button></div></div><div id="toast"></div> <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"><\/script>
<script>
const $=id=>document.getElementById(id);
if(!window.THREE){document.body.innerHTML='<p style="padding:40px">The 3D library could not load. Check your internet connection and refresh.</p>';throw new Error('no three')}

/* ================= data and save ================= */
const CARS=[
 {name:'Small Hatchback',price:0,pay:120,color:0xe62e3d},
 {name:'SUV',price:400,pay:200,color:0x1763d6},
 {name:'Sports Car',price:1200,pay:320,color:0xffb400},
 {name:'Luxury Sedan',price:2500,pay:480,color:0x2b2f36},
 {name:'Bike',price:300,pay:150,color:0x12a66a},
 {name:'Police Car',price:1800,pay:400,color:0xf2f4f7},
 {name:'Truck',price:3200,pay:600,color:0xff6a1a},
 {name:'Bus',price:4500,pay:800,color:0xffc400}];
const PAINTS=[0xe62e3d,0x1763d6,0xffb400,0x12a66a,0x7b35d8,0xf2f4f7,0x2b2f36,0xff6a1a];
 const STAGES=[
 {tool:'water',name:'1. Water Spray',help:'Blast the loose dust and mud off'},
 {tool:'foam',name:'2. Foam Wash',help:'Cover everything with soap foam'},
 {tool:'brush',name:'3. Brush Cleaning',help:'Scrub away the stuck dirt'},
 {tool:'water',name:'4. Rinse',help:'Wash off all the foam'},
 {tool:'dryer',name:'5. Dryer',help:'Blow away the water drops'},
 {tool:'vacuum',name:'6. Interior Vacuum',help:'Vacuum the seats and floor'},
 {tool:'polish',name:'7. Polishing',help:'Polish until the paint shines'},
 {tool:'wax',name:'8. Wax',help:'Coat the paint with wax'},
 {tool:'tire',name:'9. Tyre Shine',help:'Make the tyres black and glossy'}];
const TOOL_STAGE={water:0,foam:1,brush:2,dryer:4,vacuum:5,polish:6,wax:7,tire:8};
const kindOf=st=>st===5?'int':st===8?'tyre':'body';
const MACHINES={water:'Pressure washer',foam:'Soap machine',brush:'Brush system',polish:'Polishing machine'};
const TOOLS={water:['Turbo nozzle',500],foam:['Foam cannon',650],brush:['Rotary brush',800],polish:['Power buffer',950]};
const fresh=()=>({money:0,jobs:0,cars:[true,false,false,false],up:{water:0,foam:0,brush:0,polish:0},pro:{},garage:0,colors:CARS.map(c=>c.color),sound:true,hq:true,sens:1,name:'Player',seq:0,vcolors:{},board:[],earned:0,best:0,washed:{},ach:{},daily:null});
let save=fresh();
try{const d=JSON.parse(localStorage.getItem('carWash3D'));if(d)save={...save,...d}}catch(e){}
save.cars=CARS.map((c,i)=>i===0||!!save.cars[i]);
save.colors=CARS.map((c,i)=>save.colors[i]??c.color);
const persist=()=>{try{localStorage.setItem('carWash3D',JSON.stringify(save))}catch(e){}};

/* ================= sound ================= */
let ac,noise,noiseGain,filter;
function audioInit(){
 if(ac){if(ac.state==='suspended')ac.resume();return}
 const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
 ac=new A();
 const buf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 noise=ac.createBufferSource();noise.buffer=buf;noise.loop=true;
 filter=ac.createBiquadFilter();filter.type='bandpass';
 noiseGain=ac.createGain();noiseGain.gain.value=0;
 noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(ac.destination);noise.start();
}
function hiss(tool){
 if(!ac)return;
 const f={water:[2600,.22],foam:[900,.18],brush:[450,.3],polish:[220,.35],dryer:[1400,.25],vacuum:[320,.45],wax:[260,.25],tire:[600,.25]}[tool];
 if(f)filter.frequency.value=f[0]*(tool==='brush'?1+Math.sin(performance.now()/60)*.4:1);
 noiseGain.gain.setTargetAtTime(f&&save.sound?f[1]:0,ac.currentTime,.05);
}
function beep(freqs){
 if(!ac||!save.sound)return;
 freqs.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.09;
  o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);
  o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.26)});
}
let toastT;
function toast(m){$('toast').textContent=m;$('toast').classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('show'),2000)}

/* ================= renderer and materials ================= */
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true})}
catch(e){document.body.innerHTML='<p style="padding:40px">This browser does not support WebGL.</p>';throw e}
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b1220);
scene.fog=new THREE.Fog(0x0b1220,18,40);
const camera=new THREE.PerspectiveCamera(45,1,.1,100);
(function(){
 const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');
 const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#dff3ff');gr.addColorStop(.5,'#40597a');gr.addColorStop(1,'#10141c');
 g.fillStyle=gr;g.fillRect(0,0,512,256);g.fillStyle='#fff';
 for(let x=20;x<512;x+=100)g.fillRect(x,35,45,18);
 const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.encoding=THREE.sRGBEncoding;
 const p=new THREE.PMREMGenerator(renderer);scene.environment=p.fromEquirectangular(t).texture;t.dispose();p.dispose();
})();
const lin=c=>new THREE.Color(c).convertSRGBToLinear();
const std=(c,r=.6,m=0,extra={})=>new THREE.MeshStandardMaterial({color:lin(c),roughness:r,metalness:m,...extra});
const glow=c=>new THREE.MeshBasicMaterial({color:c});
const M={tyre:std(0x111114,.9),rim:std(0xd5dae2,.2,.95),dark:std(0x15181e,.6,.3),glass:std(0x14283c,.04,.9,{envMapIntensity:1.6}),
 chrome:std(0xf0f4f8,.08,1),head:std(0xffffff,.1,.3,{emissive:lin(0xfff2c0),emissiveIntensity:.8}),
 tail:std(0xc00018,.2,.2,{emissive:lin(0xff0020),emissiveIntensity:.6}),steel:std(0x8a96a8,.35,.8),wall:std(0x27384f,.85),
 blue:std(0x0a7cff,.35,.3),orange:std(0xff8a00,.4,.2),green:std(0x18b86b,.4,.2),white:std(0xeaf2fa,.5)};
function mesh(geo,mat,x=0,y=0,z=0,parent,shadow=true){
 const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=shadow;if(parent)parent.add(m);return m;
}
const box=(w,h,d,mat,x,y,z,p,s)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,p,s);
const cyl=(a,b,h,mat,x,y,z,p,n=24)=>mesh(new THREE.CylinderGeometry(a,b,h,n),mat,x,y,z,p);

/* ================= garage ================= */
scene.add(new THREE.HemisphereLight(0xdcefff,0x202838,.65));
const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(4,9,5);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6});sun.shadow.bias=-.0005;
scene.add(sun);
const l1=new THREE.PointLight(0x30c8ff,.7,18);l1.position.set(-6,3,-3);scene.add(l1);
const l2=new THREE.PointLight(0xffa050,.5,18);l2.position.set(6,3,4);scene.add(l2);
const floorMat=std(0x1b2430,.08,.55,{transparent:true,opacity:.84,envMapIntensity:.8});
const floor=mesh(new THREE.PlaneGeometry(26,20),floorMat,0,0,0,scene,false);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
for(let i=0;i<14;i++){const p=mesh(new THREE.CircleGeometry(.25+Math.random()*.6,20),std(0x4d7896,.02,.9,{transparent:true,opacity:.22,depthWrite:false}),Math.random()*12-6,.004+i*.0002,Math.random()*8-4,scene,false);p.rotation.x=-Math.PI/2;p.scale.y=.6}
for(const z of[-1.75,1.75])box(6.4,.012,.09,std(0xffd400,.5),0,.008,z,scene,false);
for(let x=-1.6;x<=1.6;x+=.4)box(.07,.012,.9,M.dark,x,.007,0,scene,false);
box(22,6,.3,M.wall,0,3,-7,scene,false);
for(let x=-9;x<=9;x+=3){box(.18,6,.4,M.steel,x,3,-6.85,scene,false);box(1.6,.1,.08,glow(0xdff6ff),x+1.5,4.3,-6.8,scene,false)}
for(const x of[-3.6,3.6]){box(.2,3.6,.2,M.steel,x,1.8,-2.6,scene);box(.2,3.6,.2,M.steel,x,1.8,2.6,scene)}
for(const z of[-2.6,2.6])box(7.4,.14,.14,M.steel,0,3.6,z,scene,false);
for(const x of[-2,0,2])box(.12,.06,5,glow(0xffffff),x,3.68,0,scene,false);
function sign(text,w,h,x,y,z,color){
 const c=document.createElement('canvas');c.width=1024;c.height=160;const g=c.getContext('2d');
 g.fillStyle='#06101f';g.fillRect(0,0,1024,160);g.font='italic bold 84px sans-serif';g.textAlign='center';g.textBaseline='middle';
 g.shadowColor=color;g.shadowBlur=25;g.fillStyle=color;g.fillText(text,512,85);
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
 mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}),x,y,z,scene,false);
}
sign('SPARKLE BAY CAR WASH',7,1.1,0,3.2,-6.6,'#35d6ff');
function hose(points,color){mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),40,.035,8),std(color,.5),0,0,0,scene)}
/* pressure machine */
box(.8,.7,.6,M.blue,-4.6,.55,-3.6,scene);cyl(.24,.24,.55,M.dark,-4.6,1.15,-3.6,scene);
for(const x of[-4.95,-4.25])cyl(.18,.18,.14,M.tyre,x,.18,-3.25,scene).rotation.x=Math.PI/2;
hose([[-4.3,.8,-3.3],[-3.7,.05,-2.8],[-3,.05,-3.4],[-2.4,.9,-4]],0x111111);
/* soap machine */
cyl(.45,.45,1.3,M.green,4.6,.95,-3.6,scene);cyl(.2,.45,.25,M.white,4.6,1.72,-3.6,scene);box(.8,.3,.8,M.dark,4.6,.15,-3.6,scene);
hose([[4.3,.5,-3.3],[3.7,.05,-2.8],[3,.05,-3.5],[2.6,.8,-4.2]],0x2255aa);
/* brush rack and shelf */
box(2.2,.1,.5,M.steel,-2,1,-6.4,scene);box(2.2,.1,.5,M.steel,-2,1.8,-6.4,scene);
for(let i=0;i<4;i++){const x=-2.8+i*.55;cyl(.035,.035,1,M.steel,x,1.5,-6.2,scene,8);box(.3,.18,.18,[M.orange,M.blue,M.green,M.white][i],x,.95,-6.15,scene)}
for(let i=0;i<5;i++)cyl(.11,.13,.38,[M.orange,M.green,M.blue,M.white,M.orange][i],-2.8+i*.4,2.05,-6.4,scene);
/* polishing cart */
box(1,.1,.6,M.dark,2.3,.85,-5,scene);for(const x of[1.85,2.75])box(.06,.8,.5,M.steel,x,.45,-5,scene);
cyl(.2,.2,.14,M.orange,2.1,1.02,-5,scene);cyl(.23,.23,.06,M.white,2.1,.93,-5,scene);cyl(.1,.1,.25,M.blue,2.6,1.02,-5,scene);
/* side roller brushes */
const rollers=[];
for(const x of[-5.4,5.4]){const g=new THREE.Group();g.position.set(x,1.3,0);scene.add(g);
 cyl(.06,.06,2.6,M.steel,0,0,0,g);
 for(let i=0;i<150;i++){const a=i*2.4,b=box(.55,.035,.07,i%3?M.blue:M.white,Math.cos(a)*.24,-1.1+i*.015,Math.sin(a)*.24,g,false);b.rotation.y=-a}
 rollers.push(g)}
/* garage upgrades */
const up1=new THREE.Group(),up2=new THREE.Group();scene.add(up1,up2);
for(const x of[-9,-6,6,9])box(.1,4,.1,glow(0x00e5ff),x,2.2,-6.6,up1,false);
for(const z of[-2.3,2.3])box(7,.02,.07,glow(0xff2bd6),0,.02,z,up1,false);
for(let i=0;i<4;i++){const x=i<2?-8+i*1.2:6.8+(i-2)*1.2;cyl(.3,.22,.4,M.white,x,.2,-5.5,up2);mesh(new THREE.IcosahedronGeometry(.5,1),M.green,x,.85,-5.5,up2)}
box(2,.9,.7,std(0xd4a520,.25,.9),7.5,.45,-3.5,up2);
const applyGarage=()=>{up1.visible=save.garage>0;up2.visible=save.garage>1};

/* ================= cars ================= */
/* x = length (front is +x), y = height */
const SPEC=[
 {W:1.7,wx:1.12,r:.38,y0:.38,top:[[-1.7,.6],[-1.68,1.05],[.8,1.05],[1.55,.9],[1.72,.65]],x0:-1.7,x1:1.7,cab:[[-1.62,1.04],[-1.4,1.66],[.2,1.68],[.95,1.04]]},
 {W:1.92,wx:1.3,r:.45,y0:.46,top:[[-2,.7],[-1.98,1.28],[.95,1.3],[1.85,1.14],[2.02,.8]],x0:-2,x1:2,cab:[[-1.92,1.28],[-1.8,2.04],[.4,2.06],[1.1,1.28]]},
 {W:1.92,wx:1.32,r:.38,y0:.3,top:[[-2.05,.55],[-2.02,.92],[-1.25,.96],[.7,.82],[1.75,.66],[2.1,.45]],x0:-2.05,x1:2.1,cab:[[-1.3,.91],[-.5,1.29],[.15,1.29],[1.05,.79]]},
 {W:1.86,wx:1.5,r:.4,y0:.36,top:[[-2.3,.62],[-2.26,1.02],[-1.45,1.06],[1.15,1.04],[2.18,.86],[2.32,.6]],x0:-2.3,x1:2.3,cab:[[-1.55,1.03],[-.9,1.6],[.4,1.62],[1.22,1.03]]},
 {bike:true,r:.45,wx:.95},
 null,
 {W:2.05,wx:1.65,r:.5,y0:.52,top:[[-2.6,.8],[-2.58,1.1],[1.9,1.15],[2.55,1.05],[2.65,.75]],x0:-2.6,x1:2.65,cab:[[.35,1.13],[.45,2.35],[1.75,2.35],[2.3,1.13]]},
 {W:2.15,wx:1.95,r:.48,y0:.5,top:[[-3,.8],[-2.98,1.35],[2.9,1.35],[3.02,.8]],x0:-3,x1:3,cab:[[-2.9,1.33],[-2.88,2.65],[2.6,2.65],[2.95,1.33]]}];
SPEC[5]=SPEC[3];
function buildBike(color){
 const car=new THREE.Group(),wash=[],wheels=[],s=SPEC[4];
 const paint=new THREE.MeshPhysicalMaterial({color:lin(color),metalness:.45,roughness:.35,clearcoat:1,clearcoatRoughness:.08});
 for(const x of[-s.wx,s.wx]){
  const w=new THREE.Group();w.position.set(x,s.r,0);car.add(w);wheels.push(w);
  mesh(new THREE.TorusGeometry(s.r-.1,.1,12,36),M.tyre,0,0,0,w);
  mesh(new THREE.TorusGeometry(s.r-.21,.025,8,32),M.rim,0,0,0,w);
  for(let i=0;i<6;i++)box((s.r-.21)*2,.03,.04,M.rim,0,0,0,w).rotation.z=i*Math.PI/6;
  cyl(.08,.08,.2,M.chrome,0,0,0,w).rotation.x=Math.PI/2;
  const f=mesh(new THREE.TorusGeometry(s.r+.06,.07,8,20,Math.PI*.7),paint,x,s.r,0,car);f.rotation.z=Math.PI*.15;wash.push(f);
 }
 const ball=(sx,sy,sz,x,y,mat)=>{const m=mesh(new THREE.SphereGeometry(1,22,16),mat,x,y,0,car);m.scale.set(sx,sy,sz);return m};
 wash.push(ball(.48,.24,.27,.2,1.07,paint),ball(.34,.2,.2,-.65,.98,paint));
 wash.push(box(.62,.36,.34,M.steel,.05,.6,0,car),box(.55,.32,.4,paint,-.25,.74,0,car));
 box(.62,.1,.26,M.dark,-.34,1.07,0,car);
 for(let i=0;i<5;i++)box(.4,.025,.42,M.chrome,.12,.48+i*.07,0,car);
 const rod=(a,b,z,t,mat)=>strut(a,b,z,t,mat,car);
 for(const z of[-.15,.15]){rod([.95,.45],[.62,1.28],z,.07,M.chrome);rod([-.95,.45],[-.15,.65],z,.08,M.dark)}
 rod([-.2,.65],[.6,1.1],0,.09,M.dark);
 const ex=cyl(.07,.09,1.1,M.chrome,-.65,.48,.24,car);ex.rotation.z=Math.PI/2;wash.push(ex);
 box(.07,.07,.8,M.dark,.6,1.34,0,car);for(const z of[-.42,.42])box(.09,.09,.16,M.tyre,.6,1.34,z,car);
 wash.push(ball(.13,.15,.16,.8,1.15,paint));ball(.06,.1,.11,.91,1.15,M.head);ball(.05,.07,.1,-1,1,M.tail);
 return {group:car,paint,wash,wheels,type:4};
}
function extrude(shape,width,bevel,mat,parent){
 const d=width-bevel*2;
 const g=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:14});
 g.translate(0,0,-d/2);return mesh(g,mat,0,0,0,parent);
}
function poly(pts){const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));return s}
function strut(a,b,z,t,mat,parent){
 const dx=b[0]-a[0],dy=b[1]-a[1],m=box(Math.hypot(dx,dy),t,.05,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,z,parent);m.rotation.z=Math.atan2(dy,dx);return m;
}
const siren=[glow(0xff1030),glow(0x1060ff)];
function labelPlane(text,w,h){
 const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');
 g.font='bold 100px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(text,256,68);
 return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true}));
}
function buildCar(type,color){
 if(SPEC[type].bike)return buildBike(color);
 const s=SPEC[type],car=new THREE.Group(),wash=[],wheels=[];
 const paint=new THREE.MeshPhysicalMaterial({color:lin(color),metalness:.45,roughness:.35,clearcoat:1,clearcoatRoughness:.08});
 const arch=s.r+.13,h=Math.sqrt(Math.max(0,arch*arch-.0004));
 const body=new THREE.Shape();body.moveTo(s.x0,s.y0);
 for(const cx of[-s.wx,s.wx]){body.lineTo(cx-h,s.y0);body.absarc(cx,s.y0,arch,Math.PI,0,true)}
 body.lineTo(s.x1,s.y0);
 for(let i=s.top.length-1;i>=0;i--)body.lineTo(...s.top[i]);
 body.lineTo(s.x0,s.y0);
 wash.push(extrude(body,s.W,.08,paint,car));
 const cw=s.W-.3,c=s.cab;
 wash.push(extrude(poly(c),cw,.05,M.glass,car));
 /* roof and pillars */
 wash.push(extrude(poly([[c[1][0]-.06,c[1][1]],[c[2][0]+.06,c[2][1]],[c[2][0],c[2][1]+.09],[c[1][0],c[1][1]+.09]]),cw+.05,.03,type===3?M.chrome:paint,car));
 const bx=(c[1][0]+c[2][0])/2;
 for(const side of[-1,1]){
  const z=side*(cw/2+.006),Z=side*(s.W/2+.006),belt=c[0][1];
  strut(c[0],c[1],z,type===1?.16:.09,paint,car);strut(c[2],c[3],z,.08,paint,car);strut(c[1],c[2],z,.07,paint,car);
  strut([bx,belt],[bx,c[1][1]],z,.1,type===2?M.dark:paint,car);
  if(type===7)for(let x=-2.1;x<=2;x+=.75)strut([x,belt],[x,c[1][1]],z,.12,paint,car);
  if(type===3)strut(c[0],c[3],z,.05,M.chrome,car);
  /* door gaps, handles, side trim */
  const doors=type===2?[-.55,.75]:[-s.wx+arch+.08,bx,c[3][0]-.05];
  for(const x of doors)box(.018,belt-s.y0-.14,.012,M.dark,x,(belt+s.y0)/2,Z,car,false);
  for(let i=0;i<doors.length-1;i++)box(.2,.05,.035,M.chrome,doors[i]+.2,belt-.16,Z,car);
  box(s.wx*2-arch*2,.11,.04,type===3?M.chrome:M.dark,0,s.y0+.07,Z,car);
  /* mirrors */
  box(.07,.05,.2,M.dark,c[3][0]-.1,belt+.07,side*(s.W/2+.02),car);
  wash.push(box(.16,.15,.22,paint,c[3][0]-.1,belt+.12,side*(s.W/2+.18),car));
  /* wheels */
  for(const x of[-s.wx,s.wx]){
   const w=new THREE.Group();w.position.set(x,s.r,side*(s.W/2-.08));car.add(w);wheels.push(w);
   cyl(s.r,s.r,.3,M.tyre,0,0,0,w,32).rotation.x=Math.PI/2;
   w.userData.side=side;
   mesh(new THREE.TorusGeometry(s.r*.68,.03,8,32),M.rim,0,0,side*.16,w);
   cyl(s.r*.66,s.r*.66,.02,M.dark,0,0,side*.15,w).rotation.x=Math.PI/2;
   const n=type===2?5:type===3?10:type===1?6:7;
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2,sp=box(s.r*.62,type===2?.09:.05,.03,M.rim,Math.cos(a)*s.r*.33,Math.sin(a)*s.r*.33,side*.17,w);sp.rotation.z=a}
   cyl(.07,.07,.05,type===2?M.tail:M.chrome,0,0,side*.18,w).rotation.x=Math.PI/2;
   box(arch*1.7,arch,.04,M.dark,x,s.y0+arch*.4,side*(s.W/2-.4),car,false);
  }
  /* lights */
  const front=s.top[s.top.length-1],rear=s.top[0];
  box(.08,type===2?.07:.14,.38,M.head,front[0]+.06,front[1]-.04,side*(s.W/2-.34),car);
  box(.08,type===1?.3:.13,type===3?.5:.26,M.tail,rear[0]-.07,rear[1]+.12,side*(s.W/2-.3),car);
 }
 box(.06,.18,type===3?.62:.8,M.dark,s.x1+.08,s.y0+.16,0,car);
 if(type===3)for(let i=-3;i<=3;i++)box(.03,.17,.025,M.chrome,s.x1+.115,s.y0+.16,i*.08,car);
 for(const x of[s.x0-.09,s.x1+.09])box(.03,.11,.42,M.white,x,s.y0+.34-(x>0?.28:0),0,car);
 if(type===1){for(const z of[-.6,.6])box(1.9,.05,.06,M.chrome,c[1][0]+1.1,c[1][1]+.17,z,car);cyl(.34,.34,.18,M.tyre,s.x0-.19,1.05,0,car).rotation.z=Math.PI/2}
 if(type===2){wash.push(box(.34,.06,1.7,paint,s.x0+.2,1.16,0,car));for(const z of[-.6,.6])box(.08,.22,.06,M.dark,s.x0+.24,1.03,z,car);for(const z of[-.35,.35])cyl(.08,.08,.14,M.chrome,s.x0-.08,.36,z,car).rotation.z=Math.PI/2}
 if(type===5){
  for(const side of[-1,1]){
   box(1.9,.5,.012,M.dark,-.15,.73,side*(s.W/2+.012),car,false);
   const t=labelPlane('POLICE',1.1,.26);t.position.set(-.15,.78,side*(s.W/2+.022));if(side<0)t.rotation.y=Math.PI;car.add(t);
  }
  box(.4,.07,1.1,M.dark,-.2,1.73,0,car);
  box(.3,.14,.45,siren[0],-.2,1.83,-.28,car);box(.3,.14,.45,siren[1],-.2,1.83,.28,car);
 }
 if(type===6)wash.push(box(2.75,1.25,2.05,M.white,-1.2,1.85,0,car));
 if(type===7){for(const side of[-1,1])box(5.7,.12,.02,M.blue,0,1.05,side*(s.W/2+.012),car,false);box(.05,.25,1.3,M.dark,3.0,2.4,0,car)}
 return {group:car,paint,wash,wheels,type};
}

/* ================= interior (for vacuuming) ================= */
const interior=new THREE.Group();scene.add(interior);interior.visible=false;
const seatMat=std(0x4a5368,.9),matMat=std(0x2c313d,1);
box(3.6,.2,2.2,matMat,0,.2,0,interior);
for(const z of[-1.15,1.15])box(3.6,.45,.12,M.dark,0,.45,z,interior);
box(.35,.55,2.2,M.dark,1.75,.55,0,interior);
mesh(new THREE.TorusGeometry(.25,.04,8,28),M.tyre,1.45,.95,-.5,interior).rotation.y=Math.PI/2;
const INT_TOPS=[];
for(const [x,z,w,d] of[[.45,-.55,.7,.75],[.45,.55,.7,.75],[-.85,0,.7,1.9]]){
 box(w,.22,d,seatMat,x,.45,z,interior);box(.18,.65,d,seatMat,x-w/2-.09,.66,z,interior);INT_TOPS.push([x,.57,z,w,d]);
}
INT_TOPS.push([1.22,.31,0,.55,1.9],[-.1,.31,0,.35,1.9],[-1.55,.31,0,.4,1.9]);
function interiorPoints(){
 const out=[];
 for(const [x,y,z,w,d] of INT_TOPS){
  const n=Math.round(w*d*40);
  for(let i=0;i<n;i++)out.push({kind:'int',x:x+(Math.random()-.5)*w,y,z:z+(Math.random()-.5)*d,nx:0,ny:1,nz:0});
 }
 return out;
}
function tyrePoints(model){
 const out=[],s=SPEC[model.type];
 for(const w of model.wheels)for(const side of(s.bike?[-1,1]:[w.userData.side]))for(let i=0;i<10;i++){
  const a=i/10*Math.PI*2,r=s.r*(s.bike?.78:.85);
  const k=model.group.scale;
  out.push({kind:'tyre',x:(w.position.x+Math.cos(a)*r)*(k.x||1),y:(w.position.y+Math.sin(a)*r)*(k.y||1),z:(w.position.z+side*(s.bike?.11:.17))*(k.z||1),nx:0,ny:0,nz:side});
 }
 return out;
}
let inside=false;
function setInside(v){
 if(v===inside)return;inside=v;
 interior.visible=v;if(car)car.group.visible=mirror.visible=!v;
 points.forEach((p,i)=>drawPoint(i));
 if(v){view.dist=6;view.pitch=1.05;view.yaw=.4;view.target.set(0,.5,0)}else{view.dist=baseDist();view.pitch=.33;view.target.set(0,.8,0)}
}
const baseDist=()=>type===7?9.5:type===6?8.5:type===4?5:7;

/* ================= dirt, foam, shine ================= */
/* each point: position, normal, dirt 0..1, mud (stuck), foam 0..1, polish 0|1 */
let points=[],car=null,mirror=null,dirtI,foamI,shineI,wetI,waxI;
const dummy=new THREE.Object3D(),zAxis=new THREE.Vector3(0,0,1),ray=new THREE.Raycaster();
function samplePoints(model,count){
 model.group.updateMatrixWorld(true);
 const tris=[];let total=0;
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(const m of model.wash){
  const g=m.geometry,pos=g.attributes.position,idx=g.index,n=idx?idx.count:pos.count;
  for(let i=0;i<n;i+=3){
   const v=[a,b,c].map((t,k)=>t.fromBufferAttribute(pos,idx?idx.getX(i+k):i+k).applyMatrix4(m.matrixWorld).clone());
   const nr=new THREE.Vector3().subVectors(v[1],v[0]).cross(new THREE.Vector3().subVectors(v[2],v[0]));
   const area=nr.length()/2;if(area<1e-6)continue;
   total+=area;tris.push({v,n:nr.normalize(),end:total});
  }
 }
 const out=[],probe=new THREE.Vector3(.13,.97,.2).normalize();
 model.wash.forEach(m=>m.material.side=THREE.DoubleSide);
 for(let tries=0;tries<count*6&&out.length<count&&tris.length;tries++){
  const r=Math.random()*total;let lo=0,hi=tris.length-1;
  while(lo<hi){const mid=lo+hi>>1;tris[mid].end<r?lo=mid+1:hi=mid}
  const t=tris[lo];if(t.n.y<-.3)continue;
  let u=Math.random(),v=Math.random();if(u+v>1){u=1-u;v=1-v}
  const p=t.v[0].clone().multiplyScalar(1-u-v).addScaledVector(t.v[1],u).addScaledVector(t.v[2],v);
  if(out.some(q=>(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2<.008))continue;
  /* skip points buried inside another part */
  ray.set(p.clone().addScaledVector(t.n,.02),probe);
  if(model.wash.some(m=>ray.intersectObject(m).length%2===1))continue;
  out.push({x:p.x,y:p.y,z:p.z,nx:t.n.x,ny:t.n.y,nz:t.n.z});
 }
 model.wash.forEach(m=>m.material.side=THREE.FrontSide);
 return out;
}
function makeInstances(geo,mat,n){const m=new THREE.InstancedMesh(geo,mat,Math.max(1,n));m.frustumCulled=false;scene.add(m);return m}
const dirtGeo=new THREE.CircleGeometry(.12,7),foamGeo=new THREE.IcosahedronGeometry(.105,1),shineGeo=new THREE.OctahedronGeometry(.045);
const dirtMat=new THREE.MeshStandardMaterial({roughness:1,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide});
const foamMat=std(0xffffff,.35,0,{transparent:true,opacity:.94,emissive:lin(0x8899aa),emissiveIntensity:.25});
const shineMat=glow(0xffffff);
function place(inst,i,p,sx,sy,sz,offset,spin){
 dummy.position.set(p.x+p.nx*offset,p.y+p.ny*offset,p.z+p.nz*offset);
 dummy.quaternion.setFromUnitVectors(zAxis,new THREE.Vector3(p.nx,p.ny,p.nz));dummy.rotateZ(spin);
 dummy.scale.set(sx,sy,sz);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
}
const wetGeo=new THREE.SphereGeometry(.035,8,6),waxGeo=new THREE.CircleGeometry(.11,10);
const wetMat=std(0x9fdcff,.02,.6,{transparent:true,opacity:.85}),waxMat=std(0xffe9a0,.3,.2,{transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide});
function drawPoint(i){
 const p=points[i],see=(p.kind==='int')===inside;
 let d=see&&p.dirt>0?p.size*(.45+.55*p.dirt):0;
 if(p.kind==='tyre')d=see&&!p.shine?p.size*.6:0;
 if(p.kind==='int')d*=.55;
 const f=see&&p.foam>0?p.size*(.5+.6*p.foam):0,wt=see&&p.wet&&!p.foam?p.size:0,wx=see&&p.wax&&!(done||stage>7)?p.size:0;
 place(dirtI,i,p,d,d*.8,d,.012+(i%5)*.001,p.spin);
 place(foamI,i,p,f,f,f*.55,.04,p.spin);
 place(wetI,i,p,wt,wt,wt*.5,.02,p.spin);
 place(waxI,i,p,wx,wx,wx,.018,p.spin);
 for(const m of[dirtI,foamI,wetI,waxI])m.instanceMatrix.needsUpdate=true;
}
function resetPoints(dirty){
 points.forEach((p,i)=>{
  p.kind=p.kind||'body';p.size=.75+Math.random()*.6;p.spin=Math.random()*6.28;
  p.foam=0;p.wet=0;p.polish=0;p.wax=0;p.shine=dirty?0:1;
  p.mud=p.kind==='body'&&Math.random()<(p.y<.9?.7:.3);
  p.dirt=dirty&&p.kind!=='tyre'?1:0;
  drawPoint(i);
  dirtI.setColorAt(i,lin(p.kind==='tyre'?0x8a8175:p.kind==='int'?(Math.random()<.5?0xd8b070:0xb99a6a):p.mud?(Math.random()<.5?0x5a3a1c:0x442a12):0xa38d68));
 });
 if(dirtI.instanceColor)dirtI.instanceColor.needsUpdate=true;
}
function clearCar(){
 if(!car)return;
 scene.remove(car.group,mirror,dirtI,foamI,shineI,wetI,waxI);
 car.group.traverse(o=>{if(o.geometry)o.geometry.dispose()});car.paint.dispose();
 [dirtI,foamI,shineI,wetI,waxI].forEach(o=>o.dispose&&o.dispose());car=null;
}
const BRANDS=['Nova','Falcon','Tiger','Comet','Storm','Royal','Thunder','Zephyr','Blaze','Orion','Cobra','Lotus'];
function seeded(n){let a=n*2654435761>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
const vName=id=>id<8?CARS[id].name:BRANDS[Math.floor(seeded(id)()*BRANDS.length)]+' '+CARS[id%8].name+' #'+(id-7);
const vColor=id=>{if(id<8)return save.colors[id];if(save.vcolors[id]!==undefined)return save.vcolors[id];const r=seeded(id+99);return new THREE.Color().setHSL(r(),.55+r()*.4,.3+r()*.35).getHex()};
/* give each numbered vehicle its own size, finish and accessories */
function customise(model,id){
 if(id<8)return;
 const r=seeded(id+7),g=model.group,b=id%8,k=.9+r()*.18;
 g.scale.set(k,k,k*(.95+r()*.1));
 model.paint.metalness=.2+r()*.7;
 const accent=std([0xffffff,0x111111,0xff2030,0x00d0ff,0xffd000,0x30e060][r()*6|0],.3,.5);
 const stripe=r()<.6,rack=r()<.4,spoiler=r()<.4,neon=r()<.35;
 if(b===4){if(stripe)box(.5,.05,.56,accent,.2,1.3,0,g);return}
 const sp=SPEC[b];
 if(stripe)for(const side of[-1,1])box(sp.x1-sp.x0-.5,.05+r()*.07,.012,accent,0,sp.y0+.3,side*(sp.W/2+.014),g,false);
 const c=sp.cab,roof=c[1][1]+.16;
 if(rack&&b!==6&&b!==5){for(const z of[-.45,.45])box(c[2][0]-c[1][0],.05,.06,M.dark,(c[1][0]+c[2][0])/2,roof,z,g);if(r()<.5)box(.7,.24,.7,accent,(c[1][0]+c[2][0])/2,roof+.14,0,g)}
 if(spoiler&&b<4&&b!==2)box(.3,.06,sp.W*.8,accent,sp.x0+.1,sp.top[1][1]+.16,0,g);
 if(neon){const n=glow(accent.color.getHex());for(const side of[-1,1])box(sp.x1-sp.x0-1.8,.04,.04,n,0,sp.y0-.04,side*(sp.W/2-.1),g,false)}
 const rim=std(accent.color.getHex(),.25,.9);
 if(r()<.5)model.wheels.forEach(w=>w.traverse(o=>{if(o.material===M.rim)o.material=rim}));
}
function setCar(id,dirty){
 clearCar();inside=false;interior.visible=false;
 car=buildCar(id%8,vColor(id));customise(car,id);
 mirror=car.group.clone();mirror.scale.y=-car.group.scale.y;mirror.traverse(o=>{o.castShadow=o.receiveShadow=false});
 points=samplePoints(car,save.hq?800:500).concat(tyrePoints(car));
 if(id%8!==4)points=points.concat(interiorPoints());
 scene.add(car.group,mirror);
 dirtI=makeInstances(dirtGeo,dirtMat,points.length);foamI=makeInstances(foamGeo,foamMat,points.length);shineI=makeInstances(shineGeo,shineMat,60);
 wetI=makeInstances(wetGeo,wetMat,points.length);waxI=makeInstances(waxGeo,waxMat,points.length);
 shineI.visible=false;
 resetPoints(dirty);
}

/* ================= game rules ================= */
let vid=0,mode='menu',career=false,type=0,stage=0,tool='water',elapsed=0,arriving=0,done=false,closeUp=false,showMissed=false,gIndex=0,stack=[];
/* how far the given stage has got, from 0 to 1 */
function progress(st){
 const list=points.filter(p=>p.kind===kindOf(st));
 if(!list.length)return points.length?1:0;
 return list.filter(p=>isDone(p,st)).length/list.length;
}
function isDone(p,st){
 return [p.dirt<=(p.mud?.5:0),p.foam>0,p.dirt===0,p.foam===0,!p.wet,p.dirt===0,p.polish===1,p.wax===1,p.shine===1][st];
}
function force(p,st){
 if(st===0)p.dirt=p.mud?.5:0;
 if(st===1)p.foam=1;
 if(st===2){p.dirt=0;p.foam=Math.min(p.foam,.35)}
 if(st===3){p.foam=0;p.wet=1}
 if(st===4)p.wet=0;
 if(st===5)p.dirt=0;
 if(st===6)p.polish=1;
 if(st===7)p.wax=1;
 if(st===8)p.shine=1;
}
/* combo: keep cleaning without a pause to multiply your score */
let combo=0,comboT=0,score=0,bestCombo=1;
const mult=()=>Math.min(5,1+Math.floor(combo/60));
/* apply the current tool to every point near (x,y,z) on a surface facing (nx,ny,nz) */
function applyTool(t,x,y,z,nx,ny,nz,dt){
 const lvl=save.up[t]||0,pro=save.pro[t]?1:0,st=TOOL_STAGE[t];
 const radius=(.75+lvl*.08+pro*.15)*(t==='vacuum'?.7:1),power=(2.5+lvl*.5+pro*.6)*dt;
 const kind=t==='vacuum'?'int':t==='tire'?'tyre':'body';
 let changed=false,gained=0;
 points.forEach((p,i)=>{
  if(p.kind!==kind||(p.x-x)**2+(p.y-y)**2+(p.z-z)**2>radius*radius||p.nx*nx+p.ny*ny+p.nz*nz<-.2)return;
  const key=()=>[p.dirt,p.foam,p.wet,p.polish,p.wax,p.shine].join();
  const before=key(),was=isDone(p,t==='water'&&p.foam>0?3:st);
  const rinsing=t==='water'&&p.foam>0;
  if(t==='water'){
   const floorDirt=p.mud?.5:0;p.wet=1;
   if(p.foam>0)p.foam=Math.max(0,p.foam-power*4);
   else if(p.dirt>floorDirt)p.dirt=Math.max(floorDirt,p.dirt-power*3.5);
  }else if(t==='foam')p.foam=Math.min(1,p.foam+power*5);
  else if(t==='brush'){
   if(p.dirt>0)p.dirt=Math.max(0,p.dirt-power*(p.foam>0?3.5:1.5));
   if(p.foam>.35)p.foam=Math.max(.35,p.foam-power*2);
  }else if(t==='dryer')p.wet=0;
  else if(t==='vacuum')p.dirt=Math.max(0,p.dirt-power*3);
  else if(t==='polish'&&!p.dirt&&!p.foam)p.polish=1;
  else if(t==='wax'&&p.polish)p.wax=1;
  else if(t==='tire')p.shine=1;
  if(before!==key()){drawPoint(i);changed=true;if(!was&&isDone(p,rinsing?3:st))gained++}
 });
 if(gained){combo+=gained;comboT=1.8;score+=gained*mult();bestCombo=Math.max(bestCombo,mult())}
 return changed;
}
function finishStageLeftovers(){
 points.forEach((p,i)=>{
  if(p.kind!==kindOf(stage)||isDone(p,stage))return;
  force(p,stage);drawPoint(i);
 });
}
function checkStage(){
 if(done||!points.length)return;
 if(career){
  if(progress(stage)<.8)return;
  finishStageLeftovers();beep([660,880,1100]);
  do{stage++}while(stage<STAGES.length&&!points.some(p=>p.kind===kindOf(stage)));
  if(stage>=STAGES.length)return win();
  if(stage===8)points.forEach((p,i)=>drawPoint(i));
  showMissed=false;setInside(stage===5);selectTool(STAGES[stage].tool);toast(STAGES[stage].name+': '+STAGES[stage].help);
 }else if([2,3,4,5,6,7,8].every(i=>progress(i)>.8))win();
}
const today=()=>new Date().toLocaleDateString('en-CA');
function daily(){
 if(!save.daily||save.daily.date!==today())save.daily={date:today(),cars:0,money:0,combo:1,claimed:{}};
 return save.daily;
}
const MISSIONS=[
 {id:'cars',text:'Wash 3 cars in Career',goal:3,reward:300},
 {id:'money',text:'Earn $1000 from washing',goal:1000,reward:400},
 {id:'combo',text:'Reach a x4 combo',goal:4,reward:250}];
const ACHIEVEMENTS=[
 ['first','First Shine','Finish your first job',100,()=>save.jobs>=1],
 ['ten','Busy Bay','Finish 10 jobs',500,()=>save.jobs>=10],
 ['fifty','Wash Legend','Finish 50 jobs',2000,()=>save.jobs>=50],
 ['combo','Combo Master','Reach a x5 combo',300,()=>save.best>=5],
 ['biker','Two Wheels','Wash a bike',200,()=>save.washed[4]],
 ['bus','Big Job','Wash a bus',500,()=>save.washed[7]],
 ['rich','Money Maker','Earn $5000 in total',600,()=>save.earned>=5000],
 ['fleet','Full Fleet','Unlock every car',1500,()=>save.cars.every(Boolean)]];
function awards(){
 const got=[],d=daily();
 for(const m of MISSIONS)if(!d.claimed[m.id]&&d[m.id]>=m.goal){d.claimed[m.id]=true;save.money+=m.reward;got.push('🎯 '+m.text+' +$'+m.reward)}
 for(const [id,name,,reward,test] of ACHIEVEMENTS)if(!save.ach[id]&&test()){save.ach[id]=true;save.money+=reward;got.push('🏆 '+name+' +$'+reward)}
 persist();return got;
}
function win(){
 done=true;spraying=false;showMissed=false;beep([523,659,784,1047]);
 points.forEach((p,i)=>{if(!career){p.dirt=p.foam=p.wet=0;p.polish=p.wax=p.shine=1}drawPoint(i)});
 setInside(false);
 let html;
 if(career){
  const base=Math.round(CARS[type].pay*(1+save.garage*.35)),speed=Math.max(0,Math.round((240-elapsed)/2)),extra=Math.round(score/20);
  const total=base+speed+extra;
  save.money+=total;save.earned+=total;save.jobs++;save.washed[type]=true;save.best=Math.max(save.best,bestCombo);
  const d=daily();d.cars++;d.money+=total;d.combo=Math.max(d.combo,bestCombo);
  save.board.push({name:save.name,car:vName(vid),score,time:Math.round(elapsed)});
  save.board.sort((a,b)=>b.score-a.score);save.board.length=Math.min(10,save.board.length);
  const got=awards();
  html=\`\${vName(vid)}<br>Wash fee: $\${base} • Speed: $\${speed} • Combo: $\${extra}<br><span class="money">Money earned: $\${total}</span><br>Score \${score} • Best combo x\${bestCombo}<br>Bank: $\${save.money}\${got.length?'<br>'+got.join('<br>'):''}\`;
 }else html=vName(vid)+' is spotless and shining.<br>Free Mode has no timer or payment.';
 $('result').innerHTML=html;shineI.visible=true;hud();
 setTimeout(()=>{if(done&&mode==='wash')open('mResult')},900);
}

/* ================= screens ================= */
function show(id){['menu','hud','garagebar'].forEach(s=>$(s).classList.toggle('show',s===id))}
function renderStack(){document.querySelectorAll('.modal').forEach(m=>m.classList.toggle('show',m.id===stack[stack.length-1]))}
function info(title,html){$('infoTitle').textContent=title;$('infoBody').innerHTML=html;open('mInfo')}
function open(id){if(stack[stack.length-1]!==id)stack.push(id);spraying=false;renderStack()}
function closeAll(){stack=[];renderStack()}
function home(){
 closeAll();mode='menu';show('menu');spraying=false;done=false;
 const t=Math.random()*4|0;type=vid=t;setCar(t,false);car.group.position.x=0;
 view.yaw=.7;view.pitch=.25;view.dist=7.5;view.target.set(0,.8,0);
}
function startWash(id,isCareer){
 closeAll();vid=id;type=id%8;career=isCareer;mode='wash';show('hud');
 setCar(id,true);combo=0;score=0;bestCombo=1;stage=0;elapsed=0;done=false;closeUp=false;showMissed=false;spraying=false;
 arriving=1;car.group.position.x=-11;
 view.yaw=.55;view.pitch=.33;view.dist=baseDist();view.target.set(0,.8,0);
 selectTool('water');toast('Dirty car arriving...');hud();
}
function nextJob(){
 const owned=CARS.map((c,i)=>i).filter(i=>save.cars[i]);
 const t=owned[Math.random()*owned.length|0];
 save.seq++;persist();startWash(8+save.seq*8+t,true);
}
function selectTool(t){
 if(career&&!done&&t!=='look'&&t!==STAGES[stage].tool)return toast('Now use: '+STAGES[stage].tool.toUpperCase());
 if(!career&&t!=='look'&&car&&mode==='wash'){
  if(t==='vacuum'&&type===4)return toast('A bike has no interior');
  setInside(t==='vacuum');
 }
 tool=t;document.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
}
function hud(){
 if(mode!=='wash')return;
 let pct;
 if(done){$('stage').textContent='Final Result';$('help').textContent='Your car is clean and shiny';pct=1}
 else if(career){$('stage').textContent=STAGES[stage].name;$('help').textContent=STAGES[stage].help;pct=progress(stage)}
 else{const all=[2,3,4,5,6,7,8].map(progress);pct=all.reduce((a,b)=>a+b,0)/all.length;$('stage').textContent='Free Wash';$('help').textContent=\`Washed \${Math.round(progress(2)*100)}% • Polish \${Math.round(progress(6)*100)}% • Wax \${Math.round(progress(7)*100)}%\`}
 $('combo').textContent=!done&&mult()>1?'🔥 Combo x'+mult():'';
 $('fill').style.width=Math.round(pct*100)+'%';
 $('cash').textContent=career?'$'+save.money:'FREE';
 $('clock').textContent=career?Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0'):vName(vid);
 $('dirtyBtn').style.display=career?'none':'';
 $('missBtn').classList.toggle('on',showMissed);$('closeBtn').classList.toggle('on',closeUp);
}
function renderFree(){
 $('freeList').innerHTML='<div class="item"><span>Endless vehicles: a new one every time</span><button data-a="random">🎲 Random</button></div>'+CARS.map((c,i)=>\`<div class="item"><span>\${c.name}</span><button data-free="\${i}" \${save.cars[i]?'':'disabled'}>\${save.cars[i]?'Wash':'🔒 Career'}</button></div>\`).join('');
}
function renderShop(){
 $('bank').textContent='$'+save.money+' • '+save.jobs+' cars washed';
 const item=(label,key,cost,owned)=>\`<div class="item"><span>\${label}</span><button data-buy="\${key}" data-cost="\${cost}" \${owned||save.money<cost?'disabled':''}>\${owned?'Owned':'$'+cost}</button></div>\`;
 let h='<h3>Cars</h3>'+CARS.map((c,i)=>item(c.name+' (pays $'+c.pay+')','car:'+i,c.price,save.cars[i])).join('');
 h+='<h3>Machine upgrades</h3>'+Object.keys(MACHINES).map(k=>item(MACHINES[k]+' • level '+(save.up[k]+1)+' of 4','up:'+k,250*(save.up[k]+1),save.up[k]>=3)).join('');
 h+='<h3>Garage</h3>'+item('Garage level '+(save.garage+1)+' of 3 • +35% pay, new decor','garage',900*(save.garage+1),save.garage>=2);
 h+='<h3>Washing tools</h3>'+Object.keys(TOOLS).map(k=>item(TOOLS[k][0]+' • wider and faster','pro:'+k,TOOLS[k][1],save.pro[k])).join('');
 $('shop').innerHTML=h;
}
function buy(key,cost){
 if(save.money<cost)return;
 const [kind,k]=key.split(':');
 if(kind==='car'){if(save.cars[k])return;save.cars[k]=true}
 else if(kind==='up'){if(save.up[k]>=3)return;save.up[k]++}
 else if(kind==='pro'){if(save.pro[k])return;save.pro[k]=true}
 else{if(save.garage>=2)return;save.garage++;applyGarage()}
 save.money-=cost;const got=awards();if(got.length)toast(got[0]);beep([880,1320]);renderShop();hud();
}
function showGarage(){
 closeAll();mode='garage';show('garagebar');done=false;spraying=false;
 setCar(gIndex,false);car.group.position.x=0;
 vid=gIndex;type=gIndex%8;view.dist=8.5;
 $('gName').textContent=vName(gIndex)+(save.cars[type]?'':' • Locked ($'+CARS[type].price+')');
 $('gWash').disabled=!save.cars[type];
 $('colors').innerHTML=PAINTS.map(c=>\`<button class="swatch" aria-label="Paint colour" data-color="\${c}" style="background:#\${c.toString(16).padStart(6,'0')}"></button>\`).join('');
 view.dist=type===7?10:8.5;view.pitch=.3;view.target.set(0,.9,0);
}
function labels(){
 document.querySelectorAll('.snd').forEach(b=>b.textContent=save.sound?'🔊':'🔇');
 document.querySelector('.sndText').textContent='Sound: '+(save.sound?'ON':'OFF');
 $('qBtn').textContent='Graphics: '+(save.hq?'High':'Performance');
 $('sensBtn').textContent='Camera speed: '+['Slow','Normal','Fast'][save.sens];
}
function quality(){renderer.shadowMap.enabled=save.hq;scene.traverse(o=>{if(o.material)o.material.needsUpdate=true});resize()}

let resetAt=0;
const curStage=()=>career?stage:tool==='water'&&points.some(p=>p.foam>0)?3:TOOL_STAGE[tool]??2;
const actions={
 start:nextJob,
 missions(){const d=daily();persist();info('Daily Missions',MISSIONS.map(m=>\`<div class="item"><span>\${m.text}<br>\${Math.min(d[m.id],m.goal)} / \${m.goal}</span><b>\${d.claimed[m.id]?'✅ Done':'$'+m.reward}</b></div>\`).join('')+'<p style="font-size:12px;margin-bottom:10px">New progress every day. Rewards are added automatically.</p>')},
 achieve(){const got=awards();if(got.length)toast(got[0]);info('Achievements',ACHIEVEMENTS.map(([id,n,t,r])=>\`<div class="item"><span><b>\${n}</b><br>\${t}</span><b>\${save.ach[id]?'🏆':'$'+r}</b></div>\`).join(''))},
 board(){info('Leaderboard','<p style="font-size:12px;margin-bottom:8px">Top scores on this device</p><input id="pname" maxlength="12" aria-label="Your name">'+'<div id="rows"></div>');$('pname').value=save.name;
  $('pname').oninput=e=>{save.name=e.target.value.trim()||'Player';persist()};
  save.board.forEach((r,i)=>{const d=document.createElement('div');d.className='item';d.textContent=(i+1)+'. '+r.name+' • '+r.car+' • '+r.score+' pts • '+r.time+'s';$('rows').appendChild(d)});
  if(!save.board.length)$('rows').textContent='Finish a career job to set a score.';},
 free(){renderFree();open('mFree')},
 career(){renderShop();open('mCareer')},
 garage(){showGarage()},
 settings(){open('mSettings')},
 sound(){save.sound=!save.sound;persist();labels()},
 quality(){save.hq=!save.hq;persist();labels();quality();if(mode!=='wash')toast('Applied')},
 sens(){save.sens=(save.sens+1)%3;persist();labels()},
 reset(){
  if(Date.now()-resetAt>3000){resetAt=Date.now();return toast('Tap again to erase all progress')}
  const s=save.sound;save=fresh();save.sound=s;persist();labels();applyGarage();quality();home();toast('Progress reset');
 },
 back(){stack.pop();renderStack()},
 pause(){open('mPause')},
 restart(){startWash(vid,career)},
 home,
 next(){career?nextJob():(closeAll(),renderFree(),open('mFree'))},
 view(){closeAll();toast('Drag to look around. Pause to leave.');selectTool('look')},
 zoomIn(){view.dist=Math.max(3,view.dist-.9)},
 zoomOut(){view.dist=Math.min(11,view.dist+.9)},
 close(){closeUp=!closeUp;view.dist=closeUp?3.8:baseDist();if(!closeUp)view.target.set(0,.8,0);hud()},
 missed(){
  if(done)return;showMissed=!showMissed;
  if(showMissed){
   const st=curStage(),left=points.filter(p=>p.kind===kindOf(st)&&!isDone(p,st));
   if(left.length){const p=left[0];view.yaw=Math.atan2(p.nx+p.x*.2,p.nz+p.z*.5);view.pitch=p.ny>.7?1:.35}
   toast(left.length?'Missed spots are marked in yellow':'Nothing missed');
  }
  hud();
 },
 random(){const o=CARS.map((c,i)=>i).filter(i=>save.cars[i]);startWash(8+(1+Math.random()*1e6|0)*8+o[Math.random()*o.length|0],false)},
 dirty(){setInside(false);resetPoints(true);combo=0;done=false;shineI.visible=false;selectTool('water');hud()},
 gPrev(){gIndex=Math.max(0,gIndex-1);showGarage()},
 gNext(){gIndex++;showGarage()},
 gWash(){if(save.cars[gIndex%8])startWash(gIndex,false)}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 audioInit();b.blur();beep([520]);
 const d=b.dataset;
 if(d.a)actions[d.a]();
 else if(d.t)selectTool(d.t);
 else if(d.free!==undefined)startWash(+d.free,false);
 else if(d.buy)buy(d.buy,+d.cost);
 else if(d.color){if(gIndex<8)save.colors[gIndex]=+d.color;else save.vcolors[gIndex]=+d.color;persist();showGarage()}
});

/* ================= camera and input ================= */
const view={yaw:.7,pitch:.25,dist:7.5,target:new THREE.Vector3(0,.8,0),now:new THREE.Vector3(0,.8,0),cy:.7,cp:.25,cd:7.5};
const pointer=new THREE.Vector2(),pointers=new Map();
let spraying=false,pinch=0,hitPoint=null,hitNormal=null;
function castAt(x,y){
 if(!car)return null;
 if(inside)interior.updateMatrixWorld(true);
 pointer.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);
 camera.updateMatrixWorld();car.group.updateMatrixWorld(true);ray.setFromCamera(pointer,camera);
 return ray.intersectObject(inside?interior:car.group,true)[0]||null;
}
const canvas=$('gl');
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 audioInit();canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,right:e.button===2});
 if(pointers.size>1){spraying=false;pinch=0;return}
 spraying=mode==='wash'&&!done&&!arriving&&tool!=='look'&&e.button!==2&&!!castAt(e.clientX,e.clientY);
});
canvas.addEventListener('pointermove',e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 const dx=e.clientX-p.px,dy=e.clientY-p.py;p.px=p.x=e.clientX;p.py=p.y=e.clientY;
 if(pointers.size===2){
  const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
  if(pinch)view.dist=Math.max(3,Math.min(11,view.dist*pinch/d));pinch=d;return;
 }
 if(!spraying){const k=[.004,.007,.011][save.sens];view.yaw-=dx*k;view.pitch=Math.max(.05,Math.min(1.35,view.pitch+dy*k))}
});
function release(e){pointers.delete(e.pointerId);pinch=0;spraying=false}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
canvas.addEventListener('wheel',e=>{view.dist=Math.max(3,Math.min(11,view.dist+Math.sign(e.deltaY)*.5))},{passive:true});
const keys={};
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();keys[k]=true;
 if(e.repeat||e.ctrlKey||e.metaKey)return;
 if(k==='escape'){
  if(stack.length){if(stack[stack.length-1]!=='mResult')actions.back()}
  else if(mode==='wash')actions.pause();else if(mode==='garage')home();
  return;
 }
 if(mode!=='wash'||stack.length)return;
 const i='123456789'.indexOf(k);
 if(i>=0)selectTool(['water','foam','brush','dryer','vacuum','polish','wax','tire','look'][i]);
 if(k==='c')actions.close();
 if(k==='f')actions.missed();
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;pointers.clear();spraying=false});
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,save.hq?1.75:1));
 renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden){spraying=false;hiss();if(mode==='wash'&&!done&&!stack.length)actions.pause()}});

/* ================= tool models and particles ================= */
const gun=new THREE.Group(),brushM=new THREE.Group(),buffer=new THREE.Group();scene.add(gun,brushM,buffer);
cyl(.025,.025,.7,M.steel,0,0,.35,gun,10).rotation.x=Math.PI/2;cyl(.045,.045,.1,M.orange,0,0,.72,gun,10).rotation.x=Math.PI/2;
box(.09,.11,.3,M.blue,0,-.02,-.05,gun);box(.06,.2,.08,M.dark,0,-.14,-.12,gun).rotation.x=.4;
box(.34,.34,.1,M.blue,0,0,.14,brushM);for(let i=0;i<25;i++)box(.025,.025,.14,M.white,(i%5-2)*.065,(Math.floor(i/5)-2)*.065,.03,brushM,false);
cyl(.2,.2,.05,M.white,0,0,.04,buffer).rotation.x=Math.PI/2;cyl(.17,.19,.12,M.orange,0,0,.12,buffer).rotation.x=Math.PI/2;box(.1,.34,.08,M.dark,0,.12,.2,buffer);
const vac=new THREE.Group();scene.add(vac);
cyl(.07,.16,.22,M.dark,0,0,.12,vac).rotation.x=Math.PI/2;cyl(.05,.05,.6,M.green,0,0,.5,vac).rotation.x=Math.PI/2;
const N=500,pPos=new Float32Array(N*3),parts=Array.from({length:N},()=>({life:0,v:[0,0,0]}));
pPos.fill(-99);
const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
const dot=document.createElement('canvas');dot.width=dot.height=32;
{const g=dot.getContext('2d'),gr=g.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'#fff');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,32,32)}
const pMat=new THREE.PointsMaterial({size:.09,map:new THREE.CanvasTexture(dot),transparent:true,depthWrite:false});
const cloud=new THREE.Points(pGeo,pMat);cloud.frustumCulled=false;scene.add(cloud);
let pNext=0;
function emit(x,y,z,vx,vy,vz,life){
 const i=pNext++%N,p=parts[i];p.life=life;p.v=[vx,vy,vz];pPos.set([x,y,z],i*3);
}
function updateParticles(dt){
 parts.forEach((p,i)=>{
  if(p.life<=0)return;
  p.life-=dt;p.v[1]-=5*dt;
  for(let k=0;k<3;k++)pPos[i*3+k]+=p.v[k]*dt;
  if(p.life<=0||pPos[i*3+1]<0)pPos[i*3+1]=-99,p.life=0;
 });
 pGeo.attributes.position.needsUpdate=true;
}
const R=s=>(Math.random()-.5)*s;
function toolEffects(time){
 const hp=hitPoint,n=hitNormal;
 gun.visible=brushM.visible=buffer.visible=vac.visible=false;
 if(!hp)return;
 if(tool==='vacuum'){
  vac.visible=true;vac.position.copy(hp).addScaledVector(n,.06);vac.lookAt(hp.clone().add(n));
  pMat.color.set(0xd8b070);pMat.size=.06;
  for(let i=0;i<2;i++){const x=R(.7),z=R(.7);emit(hp.x+x,hp.y+.1,hp.z+z,-x*4,1,-z*4,.22)}
 }else if(tool==='water'||tool==='foam'||tool==='dryer'){
  gun.visible=true;
  gun.position.set(.45,-.35,-1.4).applyMatrix4(camera.matrixWorld);gun.lookAt(hp);
  const nozzle=new THREE.Vector3(0,0,.75).applyQuaternion(gun.quaternion).add(gun.position);
  const dir=hp.clone().sub(nozzle),len=dir.length();dir.normalize();
  pMat.color.set(tool==='water'?0x9fe6ff:tool==='dryer'?0xcfd8e8:0xffffff);pMat.size=tool==='water'?.075:tool==='dryer'?.04:.15;
  for(let i=0;i<9;i++){const s=8+Math.random()*3;emit(nozzle.x,nozzle.y,nozzle.z,dir.x*s+R(.8),dir.y*s+R(.8)+len*.3,dir.z*s+R(.8),len/s)}
  for(let i=0;i<4;i++)emit(hp.x,hp.y,hp.z,n.x*1.2+R(2),n.y*1.2+R(2),n.z*1.2+R(2),.35);
 }else{
  const m=tool==='brush'||tool==='tire'?brushM:buffer;m.visible=true;
  m.position.copy(hp).addScaledVector(n,.06);m.lookAt(hp.clone().add(n));
  if(tool==='brush'||tool==='tire'){m.translateX(Math.sin(time*18)*.08);pMat.color.set(0xffffff);pMat.size=.1;emit(hp.x,hp.y,hp.z,R(2)+n.x,R(2)+n.y,R(2)+n.z,.4)}
  else{m.rotateZ(time*14);pMat.color.set(0xffe9a0);pMat.size=.06;emit(hp.x+R(.4),hp.y+R(.4),hp.z+R(.4),n.x*.5,n.y*.5+.5,n.z*.5,.3)}
 }
}

/* ================= main loop ================= */
let last=performance.now(),hudT=0;
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(.05,(now-last)/1000),time=now/1000;last=now;
 const playing=mode==='wash'&&!stack.length;
 rollers.forEach((r,i)=>r.rotation.y+=dt*(i?-1.5:1.5));
 if(playing&&comboT>0&&(comboT-=dt)<=0)combo=0;
 siren[0].color.set(Math.sin(time*9)>0?0xff1030:0x400008);siren[1].color.set(Math.sin(time*9)>0?0x081040:0x1060ff);
 if(car&&arriving&&mode==='wash'){
  if(!stack.length){
   const x=Math.min(0,car.group.position.x+dt*Math.max(3,-car.group.position.x*2.5));
   car.wheels.forEach(w=>w.rotation.z-=(x-car.group.position.x)/SPEC[type].r);
   car.group.position.x=x;
   if(x>=0){arriving=0;toast(career?STAGES[0].help:'Drag on the car to start washing')}
  }
 }else arriving=0;
 if(car){
  const x=car.group.position.x;mirror.position.x=x;dirtI.position.x=foamI.position.x=shineI.position.x=wetI.position.x=waxI.position.x=x;
  /* paint gets glossier as the car is cleaned and polished */
  const shine=mode!=='wash'?1:done?1:(hudT===0||car.shine===undefined?car.shine=(progress(6)+progress(7))/2:car.shine),clean=mode!=='wash'?1:points.length?1-points.reduce((a,p)=>a+p.dirt,0)/points.length:1;
  car.paint.roughness=.6-.32*clean-.22*shine;car.paint.envMapIntensity=.4+.5*clean+.8*shine;
  shineI.visible=done&&mode==='wash';
  if(shineI.visible&&points.length)for(let i=0;i<60;i++){const p=points[(i*13+Math.floor(time*2+i*.37)*7)%points.length],s=Math.max(0,Math.sin(time*6+i*2))*1.3;place(shineI,i,p,s,s,s,.07,time);shineI.instanceMatrix.needsUpdate=true}
 }
 hitPoint=hitNormal=null;
 if(playing&&spraying&&!done&&!arriving){
  const p=[...pointers.values()][0],h=p&&castAt(p.x,p.y);
  if(h){
   hitPoint=h.point;
   hitNormal=h.face?h.face.normal.clone().transformDirection(h.object.matrixWorld):camera.position.clone().sub(h.point).normalize();
   applyTool(tool,h.point.x-car.group.position.x,h.point.y,h.point.z,hitNormal.x,hitNormal.y,hitNormal.z,dt);
   if(closeUp)view.target.lerp(h.point,dt*1.2);
   checkStage();
  }
 }
 hiss(hitPoint&&!done?tool:null);
 /* keyboard camera */
 if(!stack.length&&mode!=='menu'){
  if(keys.a)view.yaw-=dt*1.8;if(keys.d)view.yaw+=dt*1.8;
  if(keys.w)view.dist=Math.max(3,view.dist-dt*4);if(keys.s)view.dist=Math.min(11,view.dist+dt*4);
  if(keys.q)view.pitch=Math.min(1.35,view.pitch+dt);if(keys.e)view.pitch=Math.max(.05,view.pitch-dt);
 }
 if(mode==='menu')view.yaw+=dt*.18;
 if(playing&&career&&!done&&!arriving)elapsed+=dt;
 const k=Math.min(1,dt*7);
 view.cy+=(view.yaw-view.cy)*k;view.cp+=(view.pitch-view.cp)*k;view.cd+=(view.dist-view.cd)*k;view.now.lerp(view.target,k);
 const d=view.cd*Math.max(1,Math.pow(1.4/camera.aspect,.7));
 camera.position.set(view.now.x+Math.sin(view.cy)*Math.cos(view.cp)*d,view.now.y+Math.sin(view.cp)*d,view.now.z+Math.cos(view.cy)*Math.cos(view.cp)*d);
 camera.lookAt(view.now);camera.updateMatrixWorld();
 toolEffects(time);updateParticles(dt);
 /* mark missed spots */
 if(showMissed&&mode==='wash'&&!done){
  const st=curStage(),left=points.filter(p=>p.kind===kindOf(st)&&!isDone(p,st)).slice(0,60);
  shineI.visible=true;
  for(let i=0;i<60;i++){const p=left[i],s=p?1.4+Math.sin(time*8)*.5:0;place(shineI,i,p||{x:0,y:-9,z:0,nx:0,ny:1,nz:0},s,s,s,.1,time)}
  shineI.instanceMatrix.needsUpdate=true;shineMat.color.set(0xffee00);
 }else shineMat.color.set(0xffffff);
 if((hudT+=dt)>.15){hudT=0;hud()}
 renderer.render(scene,camera);
}
applyGarage();labels();quality();home();
requestAnimationFrame(loop);
<\/script>
</body>
</html>
`;
let carWashLoaded = false;
function openCarWash(){
 showPage("carWashGame");
 const frame=document.getElementById("carWashFrame");
 if(frame && (!carWashLoaded || !frame.srcdoc)){frame.srcdoc=carWashSource;carWashLoaded=true;}
}
function closeCarWash(){
 askQuitGame("carWash");
}

/* CHESS GAME */
const game = typeof Chess !== "undefined" ? new Chess() : null;
const board=document.getElementById("board");
const chessStatus=document.getElementById("chessStatus");
let selected=null,targets=[],thinking=false;
let chessMode="computer",playerColor="w",computerTimer=null;
let chessDifficulty="normal";

const symbols={
 w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},
 b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}
};

function changeChessMode(){
 const mode=document.getElementById("chessMode").value;
 const computer=mode==="computer";
 document.getElementById("chessColorBox").style.display=computer?"block":"none";
 document.getElementById("chessDifficultyBox").style.display=computer?"block":"none";
}

function startChess(){
 if(!game){alert("Chess library load nahi hui. Internet check karo.");return;}
 if(computerTimer!==null)clearTimeout(computerTimer);
 computerTimer=null;
 chessMode=document.getElementById("chessMode").value;
 playerColor=document.getElementById("playerColor").value;
 chessDifficulty=document.getElementById("chessDifficulty").value;
 game.reset();selected=null;targets=[];thinking=false;
 showPage("chessGame");renderChess();
 if(chessMode==="computer"&&playerColor==="b")computerMove();
}

function renderChess(){
 if(!board||!game)return;
 board.innerHTML="";
 for(let row=0;row<8;row++){
  for(let col=0;col<8;col++){
   const name="abcdefgh"[col]+(8-row);
   const piece=game.get(name);
   const sq=document.createElement("div");
   sq.className=(row+col)%2===0?"square light":"square dark";
   if(selected===name)sq.classList.add("selected");
   const target=targets.find(m=>m.to===name);
   if(target){sq.classList.add("target");if(piece)sq.classList.add("capture");}
   if(piece){
    const p=document.createElement("span");
    p.className="piece "+(piece.color==="w"?"white-piece":"black-piece");
    p.textContent=symbols[piece.color][piece.type];
    sq.appendChild(p);
   }
   sq.onclick=()=>chessClick(name);
   board.appendChild(sq);
  }
 }
 updateChessStatus();
}

function chessClick(name){
 if(!game||game.game_over()||thinking)return;
 if(chessMode==="computer"&&game.turn()!==playerColor)return;
 if(chessMode==="online"&&onlineConn&&onlineConn.open&&game.turn()!==chessPlayerColorOnline)return;
 const piece=game.get(name);
 if(selected){
  const move=targets.find(m=>m.to===name);
  if(move){
   let promotion="q";
   if(move.flags.includes("p")){
    const choice=prompt("PAWN PROMOTION\n\n1 = Queen ♕\n2 = Rook ♖\n3 = Bishop ♗\n4 = Knight ♘","1");
    promotion=({"1":"q","2":"r","3":"b","4":"n"})[choice]||"q";
   }
   game.move({from:selected,to:name,promotion});
   if(chessMode==="online")sendOnline({type:"chess-move",from:selected,to:name,promotion});
   selected=null;targets=[];renderChess();
   if(!game.game_over()&&chessMode==="computer")computerMove();
   return;
  }
 }
 if(piece&&piece.color===game.turn()){
  selected=name;targets=game.moves({square:name,verbose:true});
 }else{selected=null;targets=[];}
 renderChess();
}

const chessValues={p:100,n:320,b:330,r:500,q:900,k:20000};
function evaluateChess(position){
 let score=0;
 const boardState=position.board();
 for(let row=0;row<8;row++){
  for(let col=0;col<8;col++){
   const p=boardState[row][col];
   if(!p)continue;
   const value=chessValues[p.type]||0;
   score+=p.color==="w"?value:-value;
  }
 }
 return position.turn()==="w"?score:-score;
}
function searchChess(position,depth,alpha,beta){
 if(position.game_over()||depth===0)return evaluateChess(position);
 const moves=position.moves({verbose:true});
 let best=-Infinity;
 for(const m of moves){
  const copy=new Chess(position.fen());
  copy.move({from:m.from,to:m.to,promotion:m.promotion||"q"});
  const score=-searchChess(copy,depth-1,-beta,-alpha);
  best=Math.max(best,score);
  alpha=Math.max(alpha,score);
  if(alpha>=beta)break;
 }
 return best;
}
function chooseChessMove(moves){
 if(chessDifficulty==="easy")return moves[Math.floor(Math.random()*moves.length)];
 if(chessDifficulty==="normal"){
  const scored=moves.map(m=>({
   move:m,
   score:(m.captured?(chessValues[m.captured]||0):0)+(m.san.includes("+")?50:0)
  }));
  scored.sort((a,b)=>b.score-a.score);
  const top=scored.slice(0,Math.min(5,scored.length));
  return top[Math.floor(Math.random()*top.length)].move;
 }
 let best=-Infinity,bestMoves=[];
 for(const m of moves){
  const copy=new Chess(game.fen());
  copy.move({from:m.from,to:m.to,promotion:m.promotion||"q"});
  const score=-searchChess(copy,2,-Infinity,Infinity);
  if(score>best){best=score;bestMoves=[m];}
  else if(score===best)bestMoves.push(m);
 }
 return bestMoves[Math.floor(Math.random()*bestMoves.length)];
}
function computerMove(){
 if(!game||game.game_over())return;
 thinking=true;updateChessStatus();
 computerTimer=setTimeout(()=>{
  computerTimer=null;
  if(!game.game_over()){
   const moves=game.moves({verbose:true});
   const move=chooseChessMove(moves);
   if(move)game.move({from:move.from,to:move.to,promotion:"q"});
  }
  thinking=false;renderChess();
 },1000);
}
function updateChessStatus(){
 if(!game){chessStatus.textContent="CHESS LIB NOT LOADED";return;}
 if(thinking){chessStatus.textContent="COMPUTER IS THINKING...";return;}
 if(game.in_checkmate())chessStatus.textContent="CHECKMATE! "+(game.turn()==="w"?"BLACK":"WHITE")+" WINS!";
 else if(game.in_draw())chessStatus.textContent="GAME DRAW";
 else chessStatus.textContent=(game.turn()==="w"?"WHITE":"BLACK")+" TO MOVE"+(game.in_check()?" - CHECK!":"");
}
function restartChess(){
 if(!game)return;
 if(computerTimer!==null){clearTimeout(computerTimer);computerTimer=null;}
 game.reset();selected=null;targets=[];thinking=false;renderChess();
 if(chessMode==="online")sendOnline({type:"chess-reset"});
 if(chessMode==="computer"&&playerColor==="b")computerMove();
}

/* TIC TAC TOE */
let cells=["","","","","","","","",""];
let tttTurn="X",tttMode="computer",tttPlayer="X";
let tttOver=false,tttThinking=false,tttTimer=null;
let tttDifficulty="normal";
let computerWins=0,winsNeeded=2+Math.floor(Math.random()*3),easyChanceNext=false,easyChanceGame=false;

const winLines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function changeTTTMode(){
 const mode=document.getElementById("tttMode").value;
 const computer=mode==="computer";
 document.getElementById("tttColorBox").style.display=computer?"block":"none";
 document.getElementById("tttDifficultyBox").style.display=computer?"block":"none";
}
function startTTT(){
 tttMode=document.getElementById("tttMode").value;
 tttPlayer=document.getElementById("tttSymbol").value;
 tttDifficulty=document.getElementById("tttDifficulty").value;
 easyChanceGame=tttMode==="computer"&&easyChanceNext;
 showPage("tttGame");
 restartTTT();
}
function renderTTT(){
 document.querySelectorAll(".ttt-cell").forEach((b,i)=>{
  b.textContent=cells[i];
  b.className="ttt-cell "+(cells[i]==="O"?"o":"");
  b.disabled=!!cells[i]||tttOver||tttThinking;
 });
}
function getTTTWinner(state){
 for(const [a,b,c] of winLines){
  if(state[a]&&state[a]===state[b]&&state[a]===state[c])return state[a];
 }
 return null;
}
function finishTTT(winner){
 tttOver=true;
 if(tttMode==="computer"){
  const computer=tttPlayer==="X"?"O":"X";
  if(easyChanceGame){computerWins=0;winsNeeded=2+Math.floor(Math.random()*3);easyChanceNext=false;}
  else if(winner===computer){computerWins++;if(computerWins>=winsNeeded)easyChanceNext=true;}
  else{computerWins=0;winsNeeded=2+Math.floor(Math.random()*3);}
 }
 document.getElementById("tttStatus").textContent=winner?winner+" WINS!":"GAME DRAW!";
 if(easyChanceGame&&winner===tttPlayer)document.getElementById("tttStatus").textContent="YOU WON! GREAT JOB!";
 renderTTT();
}
function checkTTT(){
 const winner=getTTTWinner(cells);
 if(winner){finishTTT(winner);return true;}
 if(cells.every(c=>c)){finishTTT(null);return true;}
 return false;
}
function tttClick(i){
 if(cells[i]||tttOver||tttThinking)return;
 if(tttMode==="computer"&&tttTurn!==tttPlayer)return;
 if(tttMode==="online"&&onlineConn&&onlineConn.open&&((onlineHost&&tttTurn!=="X")||(!onlineHost&&tttTurn!=="O")))return;
 cells[i]=tttTurn;
 if(checkTTT()){if(tttMode==="online")sendOnline({type:"ttt-state",cells,turn:tttTurn,over:true});return;}
 tttTurn=tttTurn==="X"?"O":"X";
 document.getElementById("tttStatus").textContent=tttTurn+" TURN";
 renderTTT();
 if(tttMode==="online")sendOnline({type:"ttt-state",cells,turn:tttTurn,over:false});
 if(tttMode==="computer")tttComputerMove();
}
function minimaxTTT(state,isMax,ai,human){
 const winner=getTTTWinner(state);
 if(winner===ai)return 10;
 if(winner===human)return -10;
 if(state.every(c=>c))return 0;
 if(isMax){
  let best=-Infinity;
  for(let i=0;i<9;i++)if(!state[i]){state[i]=ai;best=Math.max(best,minimaxTTT(state,false,ai,human));state[i]="";}
  return best;
 }
 let best=Infinity;
 for(let i=0;i<9;i++)if(!state[i]){state[i]=human;best=Math.min(best,minimaxTTT(state,true,ai,human));state[i]="";}
 return best;
}
function findBestTTTMove(){
 const ai=tttPlayer==="X"?"O":"X";
 let best=-Infinity,bestMoves=[];
 for(let i=0;i<9;i++){
  if(!cells[i]){
   cells[i]=ai;
   const score=minimaxTTT(cells,false,ai,tttPlayer);
   cells[i]="";
   if(score>best){best=score;bestMoves=[i];}
   else if(score===best)bestMoves.push(i);
  }
 }
 return bestMoves[Math.floor(Math.random()*bestMoves.length)];
}
function chooseTTTComputerMove(){
 const available=[];
 for(let i=0;i<9;i++)if(!cells[i])available.push(i);
 if(!available.length)return -1;
 if(easyChanceGame){
  const ai=tttPlayer==="X"?"O":"X";
  const safeMoves=available.filter(i=>{cells[i]=ai;const wins=getTTTWinner(cells)===ai;cells[i]="";return !wins;});
  const choices=safeMoves.length?safeMoves:available;
  return choices[Math.floor(Math.random()*choices.length)];
 }
 if(tttDifficulty==="easy")return available[Math.floor(Math.random()*available.length)];
 if(tttDifficulty==="normal"&&Math.random()<0.35)return available[Math.floor(Math.random()*available.length)];
 return findBestTTTMove();
}
function tttComputerMove(){
 if(tttOver)return;
 tttThinking=true;renderTTT();
 document.getElementById("tttStatus").textContent="COMPUTER THINKING...";
 tttTimer=setTimeout(()=>{
  tttTimer=null;
  const move=chooseTTTComputerMove();
  if(move!==-1)cells[move]=tttPlayer==="X"?"O":"X";
  tttThinking=false;
  if(checkTTT())return;
  tttTurn=tttPlayer;
  document.getElementById("tttStatus").textContent=tttTurn+" TURN";
  renderTTT();
 },500);
}
function restartTTT(){
 if(tttTimer!==null){clearTimeout(tttTimer);tttTimer=null;}
 cells=["","","","","","","","",""];
 tttTurn="X";tttOver=false;tttThinking=false;
 document.getElementById("tttStatus").textContent=easyChanceGame?"YOUR SPECIAL CHANCE GAME!":"X TURN";
 renderTTT();
 if(tttMode==="online"&&onlineConn&&onlineConn.open&&!onlineApplying){sendOnline({type:"ttt-state",cells:cells.slice(),turn:tttTurn,over:false});}
 if(tttMode==="computer"&&tttPlayer==="O")tttComputerMove();
}

/* INITIAL SETUP */
renderChess();
renderTTT();
changeChessMode();
changeTTTMode();

/* THEME TOGGLE (DARK / LIGHT) */
const SHIVA_THEME_KEY = "shivagame_theme";
function applyTheme(theme){
 const isLight = theme === "light";
 document.body.classList.toggle("light-theme", isLight);
 const btn = document.getElementById("themeToggleBtn");
 if(btn){
  btn.textContent = isLight ? "🌙" : "☀️";
  btn.title = isLight ? "Switch to Dark Theme" : "Switch to Light Theme";
 }
 try{ localStorage.setItem(SHIVA_THEME_KEY, isLight ? "light" : "dark"); }catch(e){}
}
function toggleTheme(){
 const isLight = document.body.classList.contains("light-theme");
 applyTheme(isLight ? "dark" : "light");
}
(function initTheme(){
 let saved = "dark";
 try{ saved = localStorage.getItem(SHIVA_THEME_KEY) || "dark"; }catch(e){}
 applyTheme(saved);
})();

/* SHIVAGAME ADMIN UPLOADED GAMES */
(function initAdminUploadedGames(){
  const UPLOADED_GAMES_API =
    "https://shivagame-admin.ramnareshm640.workers.dev/api/games";

  let uploadedGames = [];

  function ensureUploadedGamePage(){
    let page = document.getElementById("uploadedGamePage");
    if(page) return page;

    page = document.createElement("section");
    page.className = "page external-file-game";
    page.id = "uploadedGamePage";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "apex-home-btn";
    back.textContent = "← BACK";
    back.addEventListener("click", () => askQuitGame("external"));

    const frame = document.createElement("iframe");
    frame.id = "uploadedGameFrame";
    frame.title = "SHIVAGAME uploaded game";
    frame.setAttribute(
      "allow",
      "autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
    );
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("loading", "eager");

    page.append(back, frame);
    document.body.appendChild(page);
    return page;
  }

  function openUploadedGame(gameId){
    const game = uploadedGames.find(
      g => String(g.id) === String(gameId)
    );
    if(!game) return;

    let url;
    try {
      url = new URL(String(game.url || ""));
    } catch(e) {
      alert("Is game ka URL sahi nahi hai.");
      return;
    }

    if(url.protocol !== "https:" && url.protocol !== "http:"){
      alert("Game URL http ya https se shuru hona chahiye.");
      return;
    }

    ensureUploadedGamePage();

    const frame = document.getElementById("uploadedGameFrame");
    if(!frame) return;

    activeExternalFrame = "uploadedGameFrame";
    frame.src = url.href;
    showPage("uploadedGamePage");
  }

  function makeCard(game, searchable){
    const card = document.createElement("div");
    card.className = searchable
      ? "game-card searchable-game admin-uploaded-game"
      : "game-card admin-uploaded-game";

    card.dataset.uploadedGameId = String(game.id);

    if(searchable){
      card.dataset.name = [
        game.title,
        game.description,
        game.category
      ].join(" ").toLowerCase();
    }

    const icon = document.createElement("div");
    icon.className = "game-icon";

    if(game.image){
      const img = document.createElement("img");
      img.alt = String(game.title || "Uploaded game") + " artwork";
      img.loading = "lazy";
      img.src = String(game.image);
      img.onerror = () => {
        img.remove();
        icon.textContent = "🎮";
      };
      icon.appendChild(img);
    } else {
      icon.textContent = "🎮";
    }

    const title = document.createElement("h2");
    title.textContent = String(
      game.title || game.name || "Untitled Game"
    );

    const description = document.createElement("p");
    description.textContent = String(
      game.description || game.category ||
      "Play this game on SHIVAGAME."
    );

    const button = document.createElement("button");
    button.type = "button";
    button.className = "main-btn";
    button.textContent = "PLAY GAME";
    button.addEventListener("click", () => openUploadedGame(game.id));

    card.append(icon, title, description, button);
    return card;
  }

  function renderUploadedGames(){
    const homeGrid = document.querySelector("#home .game-grid");
    const searchGrid = document.getElementById("searchResultsGrid");

    document.querySelectorAll(".admin-uploaded-game")
      .forEach(card => card.remove());

    // Do not show an Admin upload again when the same game is already
    // present as a built-in card on the homepage. Also remove repeated
    // records from games.json (same ID or same normalized title).
    const normalizeGameTitle = value => String(value || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

    const builtInTitles = new Set();
    if(homeGrid){
      homeGrid.querySelectorAll(":scope > .game-card:not(.admin-uploaded-game) h2")
        .forEach(title => {
          const normalized = normalizeGameTitle(title.textContent);
          if(normalized) builtInTitles.add(normalized);
        });
    }

    const seenIds = new Set();
    const seenTitles = new Set(builtInTitles);
    const uniqueUploadedGames = uploadedGames.filter(game => {
      const id = String(game.id ?? "").trim();
      const title = normalizeGameTitle(game.title || game.name || "Untitled Game");
      if((id && seenIds.has(id)) || (title && seenTitles.has(title))) return false;
      if(id) seenIds.add(id);
      if(title) seenTitles.add(title);
      return true;
    });

    if(homeGrid){
      uniqueUploadedGames.forEach(game =>
        homeGrid.appendChild(makeCard(game, false))
      );
    }

    if(searchGrid){
      uniqueUploadedGames.forEach(game =>
        searchGrid.appendChild(makeCard(game, true))
      );
    }

    if(typeof filterGames === "function"){
      const input = document.getElementById("gameSearchInput");
      if(input && input.value) filterGames();
    }

    if(typeof filterHomeGames === "function"){
      const input = document.getElementById("homeSearchInput");
      if(input && input.value) filterHomeGames();
    }
  }

  async function loadUploadedGames(){
    try{
      const response = await fetch(UPLOADED_GAMES_API, {
        method: "GET",
        cache: "no-store"
      });

      if(!response.ok){
        throw new Error("API status " + response.status);
      }

      const data = await response.json();

      uploadedGames = Array.isArray(data)
        ? data.filter(g =>
            g &&
            g.published !== false &&
            Number(g.published) !== 0 &&
            g.url
          )
        : [];

      renderUploadedGames();

    } catch(error){
      console.warn(
        "SHIVAGAME: Games could not be loaded.",
        error
      );
    }
  }

  ensureUploadedGamePage();
  loadUploadedGames();

  window.addEventListener("pageshow", loadUploadedGames);

  document.addEventListener("visibilitychange", () => {
    if(!document.hidden) loadUploadedGames();
  });

})();

/* COMMON BACK / ESCAPE QUIT FLOW FOR EVERY GAME PAGE */
document.addEventListener("keydown", event => {
  if(event.key !== "Escape" || event.repeat) return;
  const activePage = document.querySelector(".page.active");
  if(!activePage || !/Game$/i.test(activePage.id)) return;
  event.preventDefault();
  let action = "home";
  if(activePage.id === "apexGame") action = "apex";
  else if(activePage.id === "colorShiftGame") action = "colorShift";
  else if(activePage.id === "carWashGame") action = "carWash";
  else {
    const frame = activePage.querySelector(':scope > iframe');
    if(frame && frame.id) activeExternalFrame = frame.id;
    if(activeExternalFrame) action = "external";
  }
  askQuitGame(action);
});