(() => {
'use strict';
const $ = id => document.getElementById(id);
const STORE_KEY = 'cyberRunnerSave_v1';
const defaults = {coins:0,best:0,owned:['cyan'],selected:'cyan'};
let save = loadSave();
function loadSave(){try{return {...defaults,...JSON.parse(localStorage.getItem(STORE_KEY)||'{}')}}catch{return {...defaults}}}
function persist(){localStorage.setItem(STORE_KEY,JSON.stringify(save));updateMeta()}
const skins = [
  {id:'cyan',name:'CYAN PULSE',color:0x35f5ff,cost:0},
  {id:'magenta',name:'PINK PHANTOM',color:0xff39d4,cost:80},
  {id:'gold',name:'SOLAR GOLD',color:0xffcf4a,cost:150},
  {id:'violet',name:'VOID VIOLET',color:0x9b68ff,cost:220},
  {id:'lime',name:'TOXIC LIME',color:0x9cff45,cost:300}
];
let scene,camera,renderer,clock,player,playerGlow,roadGroup,worldGroup;
let running=false,paused=false,gameEnded=false,started=false;
let lane=0,playerY=0,vy=0,sliding=0,speed=17,distance=0,score=0,runCoins=0;
let spawnTimer=0,coinTimer=0,objects=[],activePowers={magnet:0,shield:0};
let audioCtx=null,masterGain=null,musicTimer=null,musicStep=0;
let lastFrame=0,animationId=0;
const laneX = [-2.7,0,2.7];
const mat = (color,emissive=color,emissiveIntensity=.65,roughness=.35)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity,roughness,metalness:.45});
const mats = {
  road:mat(0x080e24,0x101c3c,.45),line:mat(0x16cce8,0x16cce8,1),
  pink:mat(0x501044,0xff35c9,2),cyan:mat(0x06404b,0x20f5ff,2),
  gold:mat(0x74531a,0xffca43,1.8),white:mat(0x8db8da,0x3c9dff,.7),
  obstacle:mat(0x34304f,0x9b3bff,1),dark:mat(0x080c1a,0x101b35,.3)
};
function init3D(){
  const host=$('game-container');
  scene=new THREE.Scene();scene.background=new THREE.Color(0x070b1d);scene.fog=new THREE.Fog(0x070b1d,22,105);
  camera=new THREE.PerspectiveCamera( sixty(),innerWidth/innerHeight,.1,180);
  camera.position.set(0,5.8,10.5);camera.lookAt(0,1,-7);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0x8abaff,0x12051f,1.45));
  const key=new THREE.DirectionalLight(0x83f7ff,2.1);key.position.set(-5,12,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
  const pinkLight=new THREE.PointLight(0xff29c9,24,28);pinkLight.position.set(6,4,-12);scene.add(pinkLight);
  const blueLight=new THREE.PointLight(0x20cfff,20,28);blueLight.position.set(-6,4,-18);scene.add(blueLight);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),mat(0x050817,0x070b20,.5));floor.rotation.x=-Math.PI/2;floor.position.y=-.12;floor.position.z=-55;floor.receiveShadow=true;scene.add(floor);
  roadGroup=new THREE.Group();scene.add(roadGroup);
  const road=new THREE.Mesh(new THREE.BoxGeometry(9.2,.25,150),mats.road);road.position.set(0,-.08,-55);road.receiveShadow=true;roadGroup.add(road);
  for(let x of [-1.4,1.4]){let rail=new THREE.Mesh(new THREE.BoxGeometry(.035,.025,150),mats.line);rail.position.set(x,.07,-55);roadGroup.add(rail)}
  for(let x of [-4.62,4.62]){let rail=new THREE.Mesh(new THREE.BoxGeometry(.12,.22,150),mats.pink);rail.position.set(x,.02,-55);roadGroup.add(rail)}
  for(let z=8;z>-130;z-=5){let dash=new THREE.Mesh(new THREE.BoxGeometry(.055,.025,1.5),mats.line);dash.position.set(0,.07,z);dash.userData.dash=true;roadGroup.add(dash)}
  worldGroup=new THREE.Group();scene.add(worldGroup);
  for(let side of [-1,1]) for(let z=5;z>-120;z-=13){
    const h=4+Math.random()*9,w=2+Math.random()*3;
    const tower=new THREE.Mesh(new THREE.BoxGeometry(w,h,3),new THREE.MeshStandardMaterial({color:0x101b3d,emissive:side===1?0x190b38:0x061d38,emissiveIntensity:.7,metalness:.7,roughness:.5}));
    tower.position.set(side*(7+Math.random()*5),h/2-0.1,z);tower.castShadow=true;worldGroup.add(tower);
    for(let y=.8;y<h-.4;y+=1.15){let win=new THREE.Mesh(new THREE.BoxGeometry(.07,.38,w*.7),side===1?mats.pink:mats.cyan);win.position.set(tower.position.x-side*(w/2+.04),y,z);worldGroup.add(win)}
  }
  player=createPlayer();scene.add(player);
  clock=new THREE.Clock();
  window.addEventListener('resize',onResize);
  animationId=requestAnimationFrame(loop);
}
function sixty(){return 62}
function createPlayer(){
  const group=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.82,5,10),mat(0x162c4d,0x173f65,.65));body.position.y=1.05;body.castShadow=true;group.add(body);
  const color=selectedColor();
  const chest=new THREE.Mesh(new THREE.BoxGeometry(.62,.32,.12),new THREE.MeshStandardMaterial({color:color,emissive:color,emissiveIntensity:2}));chest.position.set(0,1.22,.43);group.add(chest);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),mat(0x9ac4d8,0x193e5c,.5));head.position.y=1.85;head.castShadow=true;group.add(head);
  const visor=new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.12),new THREE.MeshBasicMaterial({color:color}));visor.position.set(0,1.88,.29);group.add(visor);
  const limbMat=mat(0x172b4c,0x102d52,.5);
  for(let x of [-.24,.24]){let leg=new THREE.Mesh(new THREE.BoxGeometry(.2,.62,.22),limbMat);leg.position.set(x,.34,0);leg.castShadow=true;group.add(leg)}
  const glow=new THREE.PointLight(color,2.4,4);glow.position.set(0,1,.4);group.add(glow);
  group.userData.chest=chest;group.userData.visor=visor;group.userData.glow=glow;
  return group;
}
function selectedColor(){return skins.find(s=>s.id===save.selected)?.color||0x35f5ff}
function updatePlayerSkin(){if(!player)return;let c=selectedColor();player.userData.chest.material.color.setHex(c);player.userData.chest.material.emissive.setHex(c);player.userData.visor.material.color.setHex(c);player.userData.glow.color.setHex(c)}
function onResize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8))}
function makeObstacle(type,laneIndex,z){
  const g=new THREE.Group();g.position.set(laneX[laneIndex],0,z);g.userData={type,lane:laneIndex,hit:false,kind:'obstacle'};
  if(type==='barrier'){
    const base=new THREE.Mesh(new THREE.BoxGeometry(1.75,.35,.55),mats.obstacle);base.position.y=.2;g.add(base);
    const beam=new THREE.Mesh(new THREE.BoxGeometry(1.7,.12,.12),mats.pink);beam.position.y=1.35;g.add(beam);
    const postMat=mats.obstacle;
    for(let x of [-.78,.78]){let p=new THREE.Mesh(new THREE.BoxGeometry(.18,1.5,.2),postMat);p.position.set(x,.8,0);g.add(p)}
  }else if(type==='gate'){
    for(let x of [-.82,.82]){let p=new THREE.Mesh(new THREE.BoxGeometry(.16,2.65,.22),mats.cyan);p.position.set(x,1.32,0);g.add(p)}
    let top=new THREE.Mesh(new THREE.BoxGeometry(1.8,.15,.22),mats.cyan);top.position.y=2.62;g.add(top);
    let energy=new THREE.Mesh(new THREE.BoxGeometry(1.5,1.8,.08),new THREE.MeshBasicMaterial({color:0x20eaff,transparent:true,opacity:.24}));energy.position.y=1.25;g.add(energy);
  }else{
    const hull=new THREE.Mesh(new THREE.BoxGeometry(1.8,.85,3.2),mat(0x252b52,0x5b35a8,.8));hull.position.y=.75;hull.castShadow=true;g.add(hull);
    const cockpit=new THREE.Mesh(new THREE.BoxGeometry(1.1,.48,1.1),mats.cyan);cockpit.position.set(0,1.3,-.25);g.add(cockpit);
    for(let x of [-.65,.65]){let light=new THREE.Mesh(new THREE.BoxGeometry(.18,.12,.12),mats.pink);light.position.set(x,.55,1.62);g.add(light)}
  }
  scene.add(g);objects.push(g);
}
function makeCoin(laneIndex,z,y=1.15){
  const g=new THREE.Group();g.position.set(laneX[laneIndex],y,z);g.userData={kind:'coin',value:1};
  const coin=new THREE.Mesh(new THREE.TorusGeometry(.34,.105,8,18),mats.gold);coin.rotation.y=Math.PI/2;coin.castShadow=true;g.add(coin);
  const center=new THREE.Mesh(new THREE.CircleGeometry(.21,16),new THREE.MeshBasicMaterial({color:0xffe18a}));center.position.z=.02;g.add(center);
  scene.add(g);objects.push(g);
}
function makePower(type,laneIndex,z){
  const g=new THREE.Group();g.position.set(laneX[laneIndex],1.2,z);g.userData={kind:'power',power:type};
  const color=type==='magnet'?0xff4bd7:0x35f5ff;
  const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2,metalness:.5,roughness:.2}));g.add(orb);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.045,8,24),new THREE.MeshBasicMaterial({color}));ring.rotation.x=Math.PI/2;g.add(ring);
  scene.add(g);objects.push(g);
}
function spawnWave(){
  const r=Math.random(),count=r>.62?2:1,lanes=[-1,0,1].sort(()=>Math.random()-.5).slice(0,count);
  lanes.forEach(l=>{let type;const p=Math.random();type=p<.43?'barrier':p<.72?'vehicle':'gate';makeObstacle(type,l,-85-Math.random()*8)});
  if(Math.random()<.78){let l=Math.floor(Math.random()*3)-1;for(let i=0;i<5;i++)makeCoin(l,-75-i*2.15,1.05+Math.sin(i*.7)*.18)}
  if(Math.random()<.12)makePower(Math.random()<.5?'magnet':'shield',Math.floor(Math.random()*3)-1,-91);
}
function clearObjects(){objects.forEach(o=>scene.remove(o));objects=[]}
function startRun(){
  initAudio();stopMusic();clearObjects();lane=0;playerY=0;vy=0;sliding=0;speed=17;distance=0;score=0;runCoins=0;spawnTimer=.7;coinTimer=0;activePowers={magnet:0,shield:0};running=true;paused=false;gameEnded=false;started=true;
  player.position.set(0,0,3);player.rotation.set(0,0,0);player.visible=true;
  updateHUD();hideScreens();$('pause-btn').classList.remove('hidden');$('touch-controls').classList.remove('hidden');startMusic();
}
function endRun(){
  if(gameEnded)return;running=false;gameEnded=true;stopMusic();save.coins+=runCoins;save.best=Math.max(save.best,score);persist();
  $('final-score').textContent=score.toLocaleString();$('final-best').textContent=save.best.toLocaleString();$('final-distance').textContent=Math.floor(distance)+' m';$('final-coins').textContent=runCoins;
  showScreen('gameover-screen');$('pause-btn').classList.add('hidden');
}
function pauseRun(){if(!running||paused)return;paused=true;running=false;stopMusic();showScreen('pause-screen')}
function resumeRun(){if(!paused)return;paused=false;running=true;hideScreens();startMusic()}
function action(a){
  if(!running)return;
  if(a==='left')lane=Math.max(-1,lane-1);
  if(a==='right')lane=Math.min(1,lane+1);
  if(a==='jump'&&playerY<=.02){vy=9.6;sliding=0;sfx('jump')}
  if(a==='slide'&&playerY<=.05){sliding=.75;sfx('slide')}
}
function update(dt){
  if(!running)return;
  distance+=speed*dt*.72;speed=Math.min(31,17+distance*.012);score=Math.floor(distance*4+runCoins*25);
  spawnTimer-=dt;if(spawnTimer<=0){spawnWave();spawnTimer=Math.max(.56,1.12-(speed-17)*.025)}
  vy-=23*dt;playerY+=vy*dt;if(playerY<0){playerY=0;vy=0}
  if(sliding>0)sliding-=dt;
  player.position.x+=(laneX[lane]-player.position.x)*Math.min(1,dt*13);player.position.y=playerY;
  player.scale.y=sliding>0?.48:1;player.rotation.z+=(0-player.rotation.z)*dt*8;
  camera.position.x+=(player.position.x*.16-camera.position.x)*dt*2;camera.position.y=5.8+Math.sin(distance*.035)*.12;camera.lookAt(player.position.x*.1,1,-7);
  activePowers.magnet=Math.max(0,activePowers.magnet-dt);activePowers.shield=Math.max(0,activePowers.shield-dt);
  objects.forEach(o=>{
    o.position.z+=speed*dt;
    if(o.userData.kind==='coin'||o.userData.kind==='power'){o.rotation.y+=dt*2.4;o.position.y+=(o.userData.kind==='coin'?Math.sin(performance.now()*.004+o.position.z)*.002:0)}
    if(o.userData.kind==='coin'&&activePowers.magnet>0&&Math.abs(o.position.z-player.position.z)<13)o.position.x+=(player.position.x-o.position.x)*dt*3.4;
    const dz=Math.abs(o.position.z-player.position.z),dx=Math.abs(o.position.x-player.position.x);
    if(dz<1.35&&dx<1.1&&!o.userData.hit){
      o.userData.hit=true;
      if(o.userData.kind==='coin'){runCoins++;score+=25;sfx('coin');scene.remove(o)}
      else if(o.userData.kind==='power'){activePowers[o.userData.power]=o.userData.power==='magnet'?8:10;toast(o.userData.power==='magnet'?'MAGNET ONLINE':'SHIELD ONLINE');sfx('power');scene.remove(o)}
      else if(o.userData.kind==='obstacle'){
        const safe=(o.userData.type==='barrier'&&playerY>1.12)||(o.userData.type==='gate'&&sliding>0)||(o.userData.type==='vehicle'&&playerY>1.65);
        if(!safe){if(activePowers.shield>0){activePowers.shield=0;toast('SHIELD ABSORBED IMPACT');sfx('power')}else{ sfx('crash');endRun()}}
      }
    }
    if(o.position.z>12)scene.remove(o);
  });
  objects=objects.filter(o=>o.parent!==null);
  roadGroup.children.forEach(c=>{if(c.userData.dash){c.position.z+=speed*dt;if(c.position.z>12)c.position.z=-130}});
  worldGroup.children.forEach(c=>{if(c.geometry&&c.position.z!==undefined){c.position.z+=speed*dt*.55;if(c.position.z>12)c.position.z=-120-Math.random()*15}});
  updateHUD();
}
function loop(t){
  animationId=requestAnimationFrame(loop);
  const dt=Math.min((t-lastFrame)/1000||0,0.04);lastFrame=t;
  if(running)update(dt);
  if(player){player.position.x+=(laneX[lane]-player.position.x)*Math.min(1,dt*12);player.children.forEach((c,i)=>{if(c.geometry&&c.geometry.type==='BoxGeometry'&&i>3)c.rotation.x=running?Math.sin(t*.012+i)*.18:0})}
  if(renderer&&scene&&camera)renderer.render(scene,camera);
}
function updateHUD(){$('distance').textContent=Math.floor(distance)+' m';$('score').textContent=score.toLocaleString();$('run-coins').textContent=runCoins;$('power-indicators').innerHTML=[activePowers.magnet>0?`<span class="power-pill">✧ MAGNET ${Math.ceil(activePowers.magnet)}s</span>`:'',activePowers.shield>0?`<span class="power-pill">⬡ SHIELD ${Math.ceil(activePowers.shield)}s</span>`:''].join('')}
function updateMeta(){$('menu-best').textContent=save.best.toLocaleString();$('bank-coins').textContent=save.coins.toLocaleString();$('shop-wallet').textContent=save.coins.toLocaleString()}
function showScreen(id){document.querySelectorAll('.screen').forEach(s=>s.classList.add('hidden'));$(id).classList.remove('hidden')}
function hideScreens(){document.querySelectorAll('.screen').forEach(s=>s.classList.add('hidden'))}
let toastTimer;function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1250)}
function openShop(){renderShop();showScreen('shop-screen');$('pause-btn').classList.add('hidden')}
function renderShop(){
  updateMeta();$('shop-items').innerHTML='';
  skins.forEach(s=>{
    const owned=save.owned.includes(s.id),selected=save.selected===s.id;
    const card=document.createElement('div');card.className='shop-item'+(selected?' selected':'');
    card.innerHTML=`<div class="swatch" style="--swatch:#${s.color.toString(16).padStart(6,'0')}"></div><b>${s.name}</b><small>${selected?'CURRENT LOADOUT':owned?'UNLOCKED':`◉ ${s.cost} COINS`}</small><button>${selected?'EQUIPPED':owned?'EQUIP':`UNLOCK • ${s.cost}`}</button>`;
    card.querySelector('button').addEventListener('click',()=>{
      if(owned){save.selected=s.id;persist();updatePlayerSkin();renderShop();sfx('coin')}
      else if(save.coins>=s.cost){save.coins-=s.cost;save.owned.push(s.id);save.selected=s.id;persist();updatePlayerSkin();renderShop();toast('NEW ENERGY SIGNATURE UNLOCKED');sfx('power')}
      else toast('NOT ENOUGH COINS');
    });$('shop-items').appendChild(card);
  });
}
function initAudio(){if(audioCtx)return;try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();masterGain=audioCtx.createGain();masterGain.gain.value=.28;masterGain.connect(audioCtx.destination)}catch(e){console.warn('Audio unavailable',e)}}
function tone(freq,duration,type='sine',volume=.12,slide=0){
  if(!audioCtx)return;const now=audioCtx.currentTime,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now);if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),now+duration);gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);osc.connect(gain);gain.connect(masterGain);osc.start(now);osc.stop(now+duration+.02)
}
function sfx(name){if(!audioCtx)return;if(audioCtx.state==='suspended')audioCtx.resume();if(name==='jump')tone(260,.22,'triangle',.16,380);if(name==='slide')tone(180,.18,'sawtooth',.07,-80);if(name==='coin'){tone(880,.09,'sine',.13,250);setTimeout(()=>tone(1240,.1,'sine',.08,100),55)}if(name==='power'){tone(330,.35,'sawtooth',.09,700);tone(660,.25,'sine',.08,400)}if(name==='crash'){tone(150,.45,'sawtooth',.2,-110);tone(70,.5,'square',.08,-30)}}
function startMusic(){if(!audioCtx||musicTimer)return;if(audioCtx.state==='suspended')audioCtx.resume();const notes=[110,164.81,220,164.81,130.81,196,261.63,196];musicTimer=setInterval(()=>{if(!running)return;const n=notes[musicStep++%notes.length];tone(n,.22,'triangle',.035);if(musicStep%4===0)tone(55,.13,'sine',.045)},210)}
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
function bindUI(){
  $('play-btn').onclick=startRun;$('again-btn').onclick=startRun;$('pause-btn').onclick=pauseRun;$('resume-btn').onclick=resumeRun;
  $('pause-restart-btn').onclick=startRun;$('pause-home-btn').onclick=()=>{paused=false;running=false;showScreen('start-screen');$('pause-btn').classList.add('hidden');stopMusic()};
  $('shop-open-btn').onclick=openShop;$('over-shop-btn').onclick=openShop;$('shop-close-btn').onclick=()=>{showScreen('start-screen');$('pause-btn').classList.add('hidden')};
  $('over-home-btn').onclick=()=>{showScreen('start-screen');$('pause-btn').classList.add('hidden')};
  document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();action(b.dataset.action)}));
  window.addEventListener('keydown',e=>{const map={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',w:'jump',' ':'jump',ArrowDown:'slide',s:'slide'};if(e.key==='Escape'||e.key==='p'){if(running)pauseRun();else if(paused)resumeRun();return}if(map[e.key]){e.preventDefault();action(map[e.key])}});
  let sx=0,sy=0,st=0;const host=$('game-container');
  host.addEventListener('touchstart',e=>{if(!running)return;const t=e.changedTouches[0];sx=t.clientX;sy=t.clientY;st=Date.now()},{passive:true});
  host.addEventListener('touchend',e=>{if(!running)return;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;if(Math.abs(dx)>Math.abs(dy))action(dx>0?'right':'left');else action(dy<0?'jump':'slide')},{passive:true});
  host.addEventListener('contextmenu',e=>e.preventDefault());
}
let deferredInstall=null;
function setupInstall(){
  const btn=$('install-btn'),help=$('install-help');
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;btn.hidden=false});
  btn.addEventListener('click',async()=>{if(deferredInstall){deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;btn.hidden=true}else{help.classList.toggle('hidden')}});
  window.addEventListener('appinstalled',()=>{btn.hidden=true;toast('CYBER RUNNER INSTALLED')});
  if('serviceWorker'in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(err=>console.warn('SW registration failed',err)));
}
function boot(){
  if(!window.THREE){$('start-screen').innerHTML='<div class="panel"><h2>3D ENGINE UNAVAILABLE</h2><p>Please connect to the internet once to load the Three.js engine, then reload the game.</p></div>';return}
  init3D();bindUI();setupInstall();updateMeta();$('pause-btn').classList.add('hidden');$('touch-controls').classList.remove('hidden');updatePlayerSkin();
}
boot();
})();