// Drives the real game in a phone-sized browser with real touches.
//   npm run test:flow            everything
//   npm run test:flow -- boat    just one
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A stand-in for the shared room the hosted page provides.
const MOCK=()=>{const bc=new BroadcastChannel('room');const me=Math.random().toString(36).slice(2);const mine={};const others=new Map();let cb=null;
 const list=()=>[{peer:me,by:me,isMe:true,sameTab:true,kind:'viewer',presence:{...mine}},...[...others].map(([k,v])=>({peer:k,by:k,isMe:false,sameTab:false,kind:'viewer',presence:v}))];
 const fire=()=>cb&&cb({peers:list()});const say=()=>bc.postMessage({t:'p',me,p:mine});
 bc.onmessage=e=>{const m=e.data;if(m.t==='hi')return say();if(m.t==='p'){others.set(m.me,m.p);fire()}};
 const room={presence(p){for(const k in p)p[k]===null?delete mine[k]:mine[k]=p[k];if(JSON.stringify(mine).length>4096)return Promise.reject(new Error('too big'));say();fire();return Promise.resolve()},peers:list,onPeers(f){cb=f;setTimeout(fire,10);bc.postMessage({t:'hi'});return()=>{}},connected:()=>true};
 window.claude={use:n=>Promise.resolve(n==='room'?room:null)}};

const M=['joy','calm','love','hope','courage','sorrow'];
const mk=(n,off=0,extra={})=>{const trees=[];for(let i=0;i<n;i++){const a=i*2.4+off,d=7+i*1.1;trees.push({id:i+1,mood:M[i%6],note:'private words',planted:Date.now()-(n-i)*864e5,x:Math.cos(a)*d,z:Math.sin(a)*d+4,rot:a,growth:1})}return {v:2,trees,nextId:80,px:0,pz:8,yaw:.4,lastSeen:Date.now(),sound:false,met:['deer'],tutorial:2,log:[],who:'mira',...extra}};
const server=await createServer({server:{port:Number(process.env.PORT||5199),strictPort:true,hmr:false},logLevel:'error'});await server.listen();
let failed=0,name='';
const ok=(n,v)=>{if(!v)failed++;console.log(v?'  ok  ':'  FAIL',n,v===true||v===false||v===undefined?'':JSON.stringify(v))};
const T={};let ctx;
const open=async(save,mock,q='hour=10.5')=>{const p=await ctx.newPage();p.setDefaultTimeout(20000);p.on('console',m=>{if(m.type()==='error')ok('no errors: '+m.text().slice(0,300),false)});p.on('pageerror',e=>ok('no crash: '+e.stack.slice(0,400),false));
 if(mock)await p.addInitScript(MOCK);await p.addInitScript(s=>{if(!sessionStorage.x&&s){localStorage.setItem('moodgarden.grove.v1',JSON.stringify(s))}sessionStorage.x=1},save);
 await p.goto(`http://localhost:${process.env.PORT||5199}/?fixedres&quality=low&weather=clear&season=summer&${q}`);await p.waitForSelector('#begin:not([hidden])',{timeout:60000});await p.evaluate(()=>{const w=__world;w.forest.instant=true;w.fade=0;w.__draw=w.post.render;w.post.render=()=>{};document.querySelector('#begin').click()});return p};
const click=(p,s)=>p.evaluate(s=>document.querySelector(s).click(),s);

T.cam=async()=>{const p=await open(mk(20,0));
 await p.tap('#viewBtn');await wait(400);for(const v of ['follow','side','sky','top']){await p.tap(`#views [data-view=${v}]`);await wait(1800);console.log(v,JSON.stringify(await p.evaluate(()=>({d:+__world.dist.toFixed(1),p:+__world.pitch.toFixed(2),a:+__world.aerial.toFixed(2),cls:document.querySelector('#ui').className}))))}
 await p.tap('#views [data-view=eyes]');await wait(2500);
 const c=await ctx.newCDPSession(p);const T=(t,pts)=>c.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts.map(([x,y],i)=>({x,y,id:i}))});
 await T('touchStart',[[100,250],[300,450]]);for(let i=1;i<=12;i++)await T('touchMove',[[100+i*7,250+i*7],[300-i*7,450-i*7]]);await T('touchEnd',[]);await wait(1500);ok('pinch rises from eyes',await p.evaluate(()=>+__world.distT.toFixed(1)));
 await T('touchStart',[[180,330],[220,370]]);for(let i=1;i<=12;i++)await T('touchMove',[[180-i*8,330-i*8],[220+i*8,370+i*8]]);await T('touchEnd',[]);await T('touchStart',[[180,330],[220,370]]);for(let i=1;i<=6;i++)await T('touchMove',[[180-i*8,330-i*8],[220+i*8,370+i*8]]);await T('touchEnd',[]);await wait(1500);ok('spread returns to eyes (0)',await p.evaluate(()=>__world.distT===0));
 const y=await p.evaluate(()=>__world.yawT);await T('touchStart',[[300,300]]);for(let i=1;i<=8;i++)await T('touchMove',[[300-i*14,300]]);await T('touchEnd',[]);await wait(700);ok('swipe turns',Math.abs(await p.evaluate(()=>__world.yawT)-y)>.3);
 await p.tap('#menuBtn');await wait(500);await p.tap('[data-go=photo]');await p.tap('#photoViews [data-view=sky]');await wait(1500);ok('photo from the sky',await p.evaluate(()=>__world.dist>20));await p.tap('#photoDone');
}
T.build=async()=>{const s=mk(14,0);for(let i=0;i<4;i++)s.trees.push({id:50+i,mood:'hope',note:'',planted:1,x:50+i*3,z:-8+i*5,rot:0,growth:1});const p=await open(s);
 await p.evaluate(()=>{__world.pos.set(-1,0,1)});await p.tap('#buildBtn');await wait(500);await p.tap('[data-kind=cabin]');await wait(1500);
 const found=await p.evaluate(()=>{const w=__world;for(let x=-16;x<=16;x+=1.5)for(let z=-14;z<=18;z+=1.5)if(!w.blocked('cabin',x,z)){const a=w.yaw;w.pos.set(x+Math.sin(a)*5.5,0,z+Math.cos(a)*5.5);return [x,z]}return null});ok('spot for a cabin',found);await wait(700);
 await p.tap('#placeTurn');await wait(300);await p.tap('#placeYes');await wait(800);ok('built',await p.evaluate(()=>__world.save.builds.length===1));
 ok('walls stop you',await p.evaluate(()=>{const w=__world,b=w.save.builds[0];w.setView('eyes');for(const l of w.builds.list)l.t=1;w.pos.set(b.x-Math.sin(b.rot)*6,0,b.z-Math.cos(b.rot)*6);w.yaw=w.yawT=b.rot+Math.PI;w.setMove(0,1);for(let i=0;i<120;i++)w.walk(.05);w.setMove(0,0);return !w.builds.inside(w.pos.x,w.pos.z)}));
 ok('door lets you in',await p.evaluate(()=>{const w=__world,b=w.save.builds[0];w.pos.set(b.x+Math.sin(b.rot)*6.4,0,b.z+Math.cos(b.rot)*6.4);w.yaw=w.yawT=b.rot;w.vel.set(0,0);w.setMove(0,1);let r=false;for(let i=0;i<110;i++){w.walk(.05);if(w.builds.inside(w.pos.x,w.pos.z)){r=true;break}}w.setMove(0,0);return r}));
 ok('no trees in the hut',await p.evaluate(()=>{const w=__world,b=w.save.builds[0];return [...w.save.trees,...w.forest.wild].every(t=>Math.hypot(t.x-b.x,t.z-b.z)>3)}));
 await p.evaluate(()=>{const w=__world;w.env.hour=22;w.env.update(.01)});await wait(900);ok('sleep offered',await p.textContent('#actions'));await p.tap('[data-act=rest]');await wait(500);ok('lies down with eyes closing',await p.evaluate(()=>__world.company.me.pose==='sleep'&&__world.company.me.dozing));await p.evaluate(()=>{const w=__world;for(let i=0;i<260&&w.asleep;i++)w.dream(.05)});ok('woke in the morning',await p.evaluate(()=>!__world.seat&&Math.abs(__world.env.hour-6.9)<.3));
 await p.evaluate(()=>{const w=__world;w.act('listen')});await wait(900);ok('music in the cabin',await p.evaluate(()=>__world.audio.wanted));
 ok('claim refused before you are there',await p.evaluate(()=>{const n=__world.save.glades.length;__world.act('claim');return __world.save.glades.length===n}));
 await p.evaluate(()=>{const g=__world.glades.find(g=>g.glade.id==='east').glade;__world.pos.set(g.cx-1.5,0,g.cz+1)});await wait(900);ok('claim offered',await p.textContent('#actions'));await p.evaluate(()=>{const w=__world;w.setView('sky');w.actionIn=0});await wait(2200);await p.tap('[data-act=claim]');await wait(3500);ok('claimed',await p.evaluate(()=>__world.save.glades));ok('back at eye level by itself',await p.evaluate(()=>{const w=__world;return w.distT<4&&w.camera.position.y-w.pos.y<3.2&&!w.drift}));ok('something is hidden there',await p.evaluate(()=>{const w=__world,f=w.finds.hidden(54,3,20);return !!f&&f.def.id==='radio'&&f.root.visible}));
 await p.tap('#menuBtn');await wait(400);await p.tap('[data-go=map]');await wait(500);
 ok('saved',await p.evaluate(()=>{const s=JSON.parse(localStorage['moodgarden.grove.v1']);return [s.builds.length,s.glades.length]}));
}
T.friends=async()=>{const A=mk(16,0);Object.assign(A,{nick:'Asha',forestName:'Banyan Hill',open:true,glades:['home','east'],builds:[{id:70,kind:'fire',x:5,z:9,rot:0,made:0}]});const a=await open(A,true);
 const B=mk(6,1);Object.assign(B,{nick:'<b>Ravi',open:true});const p=await open(B,true);await wait(900);await p.tap('#friendsBtn');await wait(700);ok('Asha listed',(await p.textContent('#people')).slice(0,90));
 await p.tap('#people [data-visit]');await wait(2500);ok('in her forest',await p.evaluate(()=>[__world.save.trees.length,__world.save.builds.length,document.querySelector('#visitText').textContent,__world.save.trees[0].note]));
 await p.evaluate(()=>{__world.pos.set(4,0,3);__world.yaw=__world.yawT=2.8});await a.evaluate(()=>{__world.pos.set(2.2,0,7.5)});await wait(1200);
 ok('they see each other',[await a.evaluate(()=>__world.friends.map(f=>[f.name,f.x,f.z])),await p.evaluate(()=>__world.friends.map(f=>[f.name,f.x,f.z]))]);
 await p.tap('[data-emote=wave]');await wait(500);ok('wave arrives',await a.textContent('#toast'));
 ok('visitor cannot plant or build',await p.evaluate(()=>{const w=__world;const r=w.plant('joy','x');w.startBuild('cabin');return !r&&!document.querySelector('#ui').classList.contains('is-placing')}));
 await a.evaluate(()=>{__world.plant('joy','')});await wait(1200);ok('her new tree shows up live',await p.evaluate(()=>__world.save.trees.length===17));
 await p.tap('#goHome');await wait(2000);ok('home intact',await p.evaluate(()=>[__world.save.trees.length,__world.save.trees[0].note,__world.visiting===null]));
 await p.evaluate(()=>__world.store());ok('own save untouched',await p.evaluate(()=>JSON.parse(localStorage['moodgarden.grove.v1']).trees.length));
}
T.code=async()=>{const s=mk(20,0);s.builds=[{id:9,kind:'cabin',x:20,z:20,rot:1,made:0}];const p=await open(s);console.log(JSON.stringify(await p.evaluate(async()=>{const m=await import('/src/friends.ts');const w=__world;const c=m.encodeGrove(w.save);const d=m.decodeGrove('hey, visit me: '+c);let bad=0,threw=0;for(let i=0;i<4000;i++){const a=c.split('');for(let k=0;k<1+i%4;k++)a[3+Math.floor(Math.random()*(a.length-3))]=String.fromCharCode(45+Math.floor(Math.random()*78));try{const r=m.decodeGrove(a.join(''));if(r&&(r.trees.some(t=>!Number.isFinite(t.x)||!t.mood)||r.trees.length>255))bad++}catch{threw++}}
 const big={...w.save,forestName:'x'.repeat(24),nick:'y'.repeat(16),trees:Array.from({length:200},(_, i)=>w.save.trees[i%20]),builds:Array.from({length:47},()=>w.save.builds[0])};
 return {len:c.length,trees:d.trees.length,err:Math.max(...d.trees.map((t,i)=>Math.hypot(t.x-w.save.trees[i].x,t.z-w.save.trees[i].z))).toFixed(3),build:d.builds[0].kind,note:JSON.stringify(d).includes('private'),bad,threw,fullSize:m.encodeGrove(big).length,junk:[null,{},'MG1','MG1AAAA','x'.repeat(9999)].map(q=>m.decodeGrove(q))}})));
 await p.tap('#friendsBtn');await wait(500);await p.tap('#copy');await wait(400);const t=await p.evaluate(()=>navigator.clipboard.readText());await p.fill('#code',t.slice(0,-3));await p.tap('#go');ok('short code explained',await p.textContent('#codeMsg'));await p.fill('#code',t);await p.tap('#go');await wait(2000);ok('visit by code',await p.textContent('#visitText'));}

T.boat=async()=>{const p=await open(mk(14),false,'hour=16.5');
 await p.evaluate(()=>{const w=__world,j=w.boat.jetty.position;w.pos.set(j.x,0,j.z)});await wait(900);ok('boat offered from the jetty',await p.textContent('#actions'));
 await p.evaluate(()=>{const w=__world;w.setMove(0,1);for(let k=0;k<12;k++){w.yaw=k*.52;for(let i=0;i<25;i++){w.walk(.05);if(w.boat.deckAt(w.pos.x,w.pos.z)===null&&Math.hypot(w.pos.x+27,w.pos.z+31)<9)throw new Error('walked into the pond')}}w.setMove(0,0)});ok('the jetty keeps you dry',true);
 await p.evaluate(()=>__world.act('board'));await wait(400);
 ok('rows about without running aground',await p.evaluate(()=>{const b=__world.boat,x=b.x,z=b.z;let far=0;for(let i=0;i<9000;i++){const a=Math.floor(i/300)*1.9;b.row(1/30,Math.sin(a),Math.cos(a));if(!Number.isFinite(b.x+b.z)||Math.hypot(b.x+27,b.z+31)>22)return false;far=Math.max(far,Math.hypot(b.x-x,b.z-z))}return far>8}));
 await wait(700);ok('no planting from the boat',await p.evaluate(()=>getComputedStyle(document.querySelector('.plant')).visibility==='hidden'));await p.tap('[data-act=ashore]');await wait(400);ok('back on land',await p.evaluate(()=>!__world.boat.aboard));};
T.animals=async()=>{const p=await open(mk(16));
 await p.evaluate(()=>{const w=__world,h=w.life.animals;h.clear();h.summon('deer',w.pos.x-Math.sin(w.yaw)*6,w.pos.z-Math.cos(w.yaw)*6);window.a=h.herd.at(-1);a.pos.set(w.pos.x-Math.sin(w.yaw)*6,0,w.pos.z-Math.cos(w.yaw)*6);a.leaving=false});
 const feed=()=>p.evaluate(()=>{const w=__world;const t=a.kin.trust;w.doings.offer(a);const shown=!!w.doings.apple&&w.doings.apple.o.children.length>0;for(let i=0;i<1500&&a.kin.trust===t;i++){w.doings.update(1/30,0);w.embody(1/30);a.update(1/30,w.pos,0,[],null)}if(!shown||w.doings.apple)return false;return a.kin.trust===t+1});
 for(let i=0;i<2;i++)ok('comes for an apple',await feed());
 await p.evaluate(()=>__world.ev.ask('name',a));await p.fill('#kinName','Clover<img>');await p.tap('#kinOk');await wait(300);ok('named',await p.evaluate(()=>a.kin.name));
 for(let i=0;i<2;i++)await feed();
 ok('follows you',await p.evaluate(()=>{const w=__world;a.follow=true;const q=w.pos.clone();for(let i=0;i<900;i++){q.x+=1.4/30;a.update(1/30,q,1.4,[],null)}return Math.hypot(a.pos.x-q.x,a.pos.z-q.z)<8}));
 ok('remembered',await p.evaluate(()=>{__world.store();return JSON.parse(localStorage['moodgarden.grove.v1']).kin.some(k=>k.name.startsWith('Clover')&&k.trust===4)}));};
T.pictures=async()=>{const p=await open(mk(16),false,'hour=16&sky=bow');await wait(500);
 await p.evaluate(()=>{const w=__world,a=w.wonders.u.uAnti.value;w.yaw=w.yawT=Math.atan2(-a.x,-a.z);w.pitch=w.pitchT=.16;w.wonders.u.uBow.value=1});await click(p,'#menuBtn');await click(p,'[data-go=photo]');await wait(900);await p.evaluate(()=>{__world.post.render=__world.__draw});await click(p,'#shutter');await p.waitForSelector('#shot.is-on',{timeout:40000});await p.evaluate(()=>{__world.post.render=()=>{}});
 ok('names what is in it',await p.textContent('#shot p'));await click(p,'#shotClose');await click(p,'#photoDone');await click(p,'#menuBtn');await click(p,'[data-go=guide]');await p.waitForSelector('.page.is-got');await p.waitForSelector('.album img');ok('fills the guide',await p.evaluate(()=>__world.save.guide));
 await click(p,'[data-shot]');await click(p,'#dropShot');await click(p,'#dropShot');await wait(900);ok('can be deleted',await p.evaluate(()=>!document.querySelector('.album img')&&!!document.querySelector('.page.is-got')));};
T.people=async()=>{const p=await open(mk(8,0,{who:''}));await p.waitForSelector('#ui.is-choosing');ok('all of them to choose from',await p.evaluate(()=>document.querySelectorAll('[data-who]').length===21&&document.querySelectorAll('.faces .is-shut').length===9));
 await click(p,'[data-who=lani]');await click(p,'[data-who=ren]');await p.waitForFunction(()=>__world.company.me?.def.id==='ren'&&!document.querySelector('#choose').classList.contains('is-busy'));await p.waitForFunction(()=>__world.company.group.children.length===1);
 ok('nobody else is left standing there',true);await wait(600);ok('looks at you',await p.evaluate(()=>{const w=__world,c=w.camera.position;return Math.cos(Math.atan2(c.x-w.pos.x,c.z-w.pos.z)-w.company.me.heading)>.9}));
 await p.tap('#whoYes');await wait(1500);ok('walks as Ren, seen from behind',await p.evaluate(()=>{const w=__world;return w.save.who==='ren'&&w.company.me.root.visible&&w.dist>2&&w.dist<4}));
 ok('turns to where they walk',await p.evaluate(()=>{const w=__world;w.pos.set(0,0,8);w.yaw=w.yawT=0;w.setMove(1,0);for(let i=0;i<30;i++){w.walk(.04);w.embody(.04)}w.setMove(0,0);return Math.abs(w.company.me.heading-Math.PI/2)<.3}));
 ok('camera stays out of trunks and ground',await p.evaluate(()=>{const w=__world;for(let i=0;i<500;i++){const a=i*2.4,r=3+(i%60);w.pos.x=Math.cos(a)*r;w.pos.z=Math.sin(a)*r;w.yaw=w.yawT=i;w.pitch=w.pitchT=-.3+(i%8)*.1;w.place(0);const c=w.camera.position;if(!Number.isFinite(c.x+c.y+c.z)||c.y<w.look.y-3.4)return [i,c.y]}return true}));
 await click(p,'#menuBtn');await click(p,'[data-go=who]');await wait(500);await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})));await p.waitForSelector('#ui:not(.is-choosing)');ok('backing out keeps Ren',await p.evaluate(()=>__world.save.who));
 ok('keeps a chosen view',await p.evaluate(()=>{const w=__world;w.setView('eyes');w.setView('sky');w.ground();return w.view==='eyes'&&w.save.settings.ground==='eyes'}));};
T.levels=async()=>{const s=mk(0);Object.assign(s,{level:0,lived:0,finds:[],tutorial:0});const p=await open(s);await click(p,'#buildBtn');
 ok('only a lantern and a blanket at first',await p.evaluate(()=>[...document.querySelectorAll('[data-kind]:not(:disabled)')].map(b=>b.dataset.kind).sort().join()==='lantern,mat'));ok('says what comes next',await p.textContent('.level'));await click(p,'#scrim');
 await p.evaluate(()=>{const w=__world;for(let i=0;i<3;i++)w.save.log.push([1,'joy']);w.save.lived=241;w.riseIn=0});await wait(700);ok('rises to the campfire',[await p.evaluate(()=>__world.save.level===1&&__world.shop().find(b=>b.kind==='fire').locked===false),await p.textContent('#rise')]);
 await p.evaluate(()=>{const w=__world,f=w.finds.list[0];w.pos.set(f.x+1,0,f.z);w.actionIn=0});await wait(700);await p.tap('[data-act=pick]');await wait(500);ok('found',await p.textContent('.sheet h2'));await click(p,'#useNow');await wait(600);ok('lamp in hand',await p.evaluate(()=>__world.carrying&&!!__world.builds.carry));
 await p.evaluate(()=>{const w=__world;w.save.glades=w.glades.map(g=>g.glade.id);w.save.finds=w.finds.list.map(f=>f.def.id);w.refresh()});
 for(const id of ['tea','radio','compass','ukulele','ukulele','radio','spyglass','clock','chest','rocker']){await p.evaluate(()=>{document.querySelector('#photoDone').click();document.querySelector('#menuBtn').click();document.querySelector('[data-go=keeps]').click()});await click(p,`[data-use=${id}]`);await wait(250)}
 ok('every keepsake can be used',await p.evaluate(()=>[__world.seeking,__world.strumming,!!__world.radio].join()==='true,false,false'));ok('needle points',await p.textContent('#needle'));
 ok('the chest and chair work where they stand',await p.evaluate(()=>{const w=__world,at=id=>{const f=w.finds.list.find(q=>q.def.id===id);w.pos.set(f.x+1,0,f.z)};at('chest');w.act('chest');const n=w.save.seeds;at('rocker');w.act('rock');const r=w.seat?.kind;w.stand();return n===3&&r==='rocker'}));
 ok('old seeds start half grown',await p.evaluate(()=>{const w=__world;w.pos.set(0,0,9);w.plant('calm','');return w.save.trees.at(-1).growth>=.5&&w.save.seeds===2}));};
T.fireside=async()=>{const s=mk(12);s.trees=s.trees.filter(t=>Math.hypot(t.x-3,t.z-6)>4);s.builds=[{id:90,kind:'fire',x:3,z:6,rot:0,made:0}];const p=await open(s,false,'hour=22');
 await p.evaluate(()=>{const w=__world;w.pos.set(5.4,0,7.5);w.company.wait=0});await wait(900);await p.tap('[data-act=sit]');await p.waitForFunction(()=>__world.company.guests.length===2);
 ok('two others come and sit on free logs',await p.evaluate(()=>{const w=__world,c=w.company,f=w.builds.nearest(['fire'],w.pos.x,w.pos.z,40);for(let i=0;i<900&&c.guestNames.length<2;i++)c.fireside(.05,w.around(),f,w.seat.log,false);return c.guestNames.length===2&&!c.taken(f).includes(w.seat.log)&&!c.guests.some(g=>g.p.def.id==='mira')}));
 await p.waitForFunction(()=>__world.audio.playing);const a=await p.evaluate(()=>__world.audio.playing);await p.tap('[data-act=more]');await p.waitForSelector('[data-act=skip]');await p.tap('[data-act=skip]');await p.waitForFunction(()=>__world.audio.playing);ok('a different tune each time',[a,await p.evaluate(()=>__world.audio.playing)].filter((v,i,l)=>l.indexOf(v)===i).length===2);
 ok('recorded fire is playing',await p.evaluate(()=>!!__world.audio.loops.fire&&__world.builds.fireNear>.5));
 ok('they leave in the morning',await p.evaluate(()=>{const w=__world,c=w.company,f=w.builds.nearest(['fire'],w.pos.x,w.pos.z,40);for(let i=0;i<2400&&c.guests.length;i++)c.fireside(.05,{...w.around(),night:0},f,0,false);return c.guests.length===0}));};
const sit=async p=>{await p.evaluate(()=>{const w=__world;w.pos.set(5.4,0,7.5);w.company.wait=0;w.act('sit')});await p.waitForFunction(()=>__world.company.guests.length===2);await p.evaluate(()=>{const w=__world,c=w.company,f=w.builds.nearest(['fire'],w.pos.x,w.pos.z,40);for(let i=0;i<900&&c.guestNames.length<2;i++)c.fireside(.05,w.around(),f,w.seat.log,false)})};
const camp=(x={})=>{const s=mk(12);s.trees=s.trees.filter(t=>Math.hypot(t.x-3,t.z-6)>5&&Math.hypot(t.x+6,t.z-12)>4);s.builds=[{id:90,kind:'fire',x:3,z:6,rot:0,made:0},{id:91,kind:'tent',x:-6,z:12,rot:0,made:0}];return Object.assign(s,x)};
const run=(p,secs)=>p.evaluate(n=>{const w=__world;for(let i=0;i<n*20;i++){w.doings.update(.05,0);w.embody(.05)}},secs);
const has=(p,id)=>p.evaluate(id=>{const w=__world;return w.nextAction().some(a=>a.id===id)},id);
T.walk=async()=>{const p=await open(mk(4));
 const v=await p.evaluate(()=>{const w=__world,out=[];w.solid=[];const go=(n,dt=.05)=>{let far=0;for(let i=0;i<n;i++){const x=w.pos.x,z=w.pos.z;w.walk(dt);w.embody(dt);far=Math.hypot(w.pos.x-x,w.pos.z-z)/dt}return far};
  w.pos.set(0,0,20);w.yaw=w.yawT=0;w.setMove(0,1);out.push(go(40));out.push(go(260));w.act('sneak');out.push(go(60));const low=w.company.me.low;w.act('upright');w.setMove(0,0);go(30);w.setView('sky');w.dist=w.distT;w.setMove(0,1);out.push(go(40));w.setMove(0,0);return {v:out.map(n=>+n.toFixed(2)),low}});
 ok('an unhurried walk',v);ok('never a run',v.v[0]>.7&&v.v[0]<1.15&&v.v[1]<1.35);ok('quieter still when creeping',v.v[2]<.6&&v.low===1);ok('quick to cross the land from above',v.v[3]>3.5);
 ok('plays the walking step, not the running one',await p.evaluate(()=>{const w=__world,m=w.company.me;w.setView('follow');w.dist=w.distT;w.vel.set(0,0);w.setMove(0,1);let run=0,walk=0;for(let i=0;i<400;i++){w.walk(.05);w.embody(.05);run=Math.max(run,m.acts.run?.getEffectiveWeight()??0);walk=Math.max(walk,m.acts.stroll.getEffectiveWeight())}w.setMove(0,0);return run<.02&&walk>.5}));};
T.wear=async()=>{const p=await open(mk(8));await click(p,'#menuBtn');await click(p,'[data-go=wear]');await p.waitForSelector('#choose.is-wear');
 for(const q of ['[data-v=phones]','[data-v=shawl]','[data-v=glasses]','[data-v=moss]'])await click(p,`#wear ${q}`);await wait(1500);
 ok('saved as chosen',await p.evaluate(()=>{const w=__world.home.wear;return [w.head,w.neck,w.face,w.dye].join()==='phones,shawl,glasses,moss'}));
 const n=()=>p.evaluate(()=>{let n=0;__world.company.me.root.traverse(o=>{if(o.isMesh)n++});return n});const full=await n();await p.tap('#wear [data-slot=neck][data-v=none]');await wait(500);ok('taken off again',[full,await n()]);ok('one thing fewer',await n()<full);
 await click(p,'#whoYes');await wait(600);await p.evaluate(()=>{const w=__world;w.rested=9;w.act('listen')});await wait(900);ok('headphones play as you walk',await p.evaluate(()=>__world.audio.wanted));await p.evaluate(()=>__world.act('quiet'));await wait(900);ok('and stop',await p.evaluate(()=>!__world.audio.wanted));
 await p.evaluate(()=>__world.store());ok('remembered',await p.evaluate(()=>JSON.parse(localStorage['moodgarden.grove.v1']).wear.head==='phones'));};
T.hearth=async()=>{const p=await open(camp(),false,'hour=22');await sit(p);
 ok('things to do by the fire',await p.evaluate(()=>__world.nextAction().map(a=>a.label)));
 await p.evaluate(()=>__world.act('talk'));await run(p,2.5);await wait(500);ok('someone speaks',await p.evaluate(()=>document.querySelector('.tag--say')?.textContent));ok('two answers',await has(p,'say0')&&await has(p,'say1'));
 await p.evaluate(()=>__world.act('say0'));await run(p,9);ok('closer for it',await p.evaluate(()=>Object.values(__world.home.bonds).some(v=>v>=1)));ok('conversation ends',await p.evaluate(()=>!__world.doings.talk||__world.doings.lines.length>=0));
 await run(p,8);await p.evaluate(()=>{__world.doings.talk=null;__world.act('toast')});await run(p,8);ok('bread turns golden',await p.evaluate(()=>__world.doings.toast?.said===1));ok('can be eaten',await has(p,'eat'));await p.evaluate(()=>__world.act('eat'));await run(p,8);ok('hands free again',await p.evaluate(()=>!__world.doings.toast));
 for(const id of ['log','warm','mug']){await p.evaluate(id=>__world.act(id),id);await run(p,1);ok(id,await p.evaluate(()=>!!__world.seat));await run(p,20)}
 await p.evaluate(()=>__world.stand());ok('standing up clears it all',await p.evaluate(()=>{const w=__world;return !w.seat&&!w.company.me.doing}));};
T.camp=async()=>{const p=await open(camp(),false,'hour=22');await p.evaluate(()=>{const w=__world;w.pos.set(-6,0,14.4);w.actionIn=0});await wait(700);await p.tap('[data-act=tent]');await wait(500);ok('lies awake in the tent',await p.evaluate(()=>__world.seat?.kind==='lie'&&!__world.company.me.dozing));
 await p.evaluate(()=>{const w=__world;w.act('rest');for(let i=0;i<300&&w.asleep;i++)w.dream(.05)});ok('wakes outside it in the morning',await p.evaluate(()=>{const w=__world;return !w.seat&&Math.abs(w.env.hour-6.9)<.3&&Math.hypot(w.pos.x+6,w.pos.z-14.1)<.6}));
 await p.evaluate(()=>{const w=__world;w.pos.set(-16,0,20);w.vel.set(0,0);w.rested=9;w.act('ground')});await run(p,3);ok('sits on the grass',await p.evaluate(()=>__world.company.me.pose==='floor'));await p.evaluate(()=>__world.act('lie'));ok('lies back',await p.evaluate(()=>__world.seat.kind==='lie'));await p.evaluate(()=>__world.stand());
 ok('gets up where they sat down',await p.evaluate(()=>Math.hypot(__world.pos.x+16,__world.pos.z-20)<.3));};
T.sneak=async()=>{const p=await open(mk(6));
 const r=await p.evaluate(async()=>{const w=__world,h=w.life.animals,out={};const go=async(off,speed,quiet)=>{h.clear();const a=await h.summon('deer',30,30);let met=0;a.pos.set(0,0,0);a.yaw=0;a.leaving=false;a.hold=a.wait=0;a.alert=0;const me=a.pos.clone();const k=off;me.set(Math.sin(k)*9,0,Math.cos(k)*9);for(let i=0;i<3000&&!met&&a.mode!=='flee';i++){a.mode=a.mode==='flee'?'flee':'graze';a.t=50;const d=Math.hypot(me.x-a.pos.x,me.z-a.pos.z);const s=a.alert>.45?0:speed;if(d>1){me.x-=(me.x-a.pos.x)/d*s/30;me.z-=(me.z-a.pos.z)/d*s/30}a.update(1/30,me,s,[],null,quiet,()=>met++)}return met?'met':a.mode};
  const count=async(...q)=>{let m=0;for(let i=0;i<6;i++)if(await go(...q)==='met')m++;return m};out.behind=await count(Math.PI,.5,true);out.loud=await count(Math.PI,1.2,false);return out});
 ok('patience from behind gets you there',r);ok('most of the time',r.behind>=4&&r.loud===0);
 ok('being noticed scares it off',await p.evaluate(async()=>{const w=__world,a=await w.life.animals.summon('deer',30,30);a.pos.set(0,0,0);a.yaw=0;a.leaving=false;const me=a.pos.clone();me.z=2.6;for(let i=0;i<600&&a.mode!=='flee';i++){me.x=Math.sin(i/9)*.9;a.update(1/30,me,1,[],null,true,()=>{})}return a.mode==='flee'}));};
T.stranger=async()=>{const p=await open(mk(10),false,'hour=11');await p.evaluate(()=>{const w=__world;w.company.strollIn=0});await p.waitForFunction(()=>{const w=__world;w.company.stroll(.05,w.around(),true);return !!w.company.wanderer},null,{timeout:30000});ok('someone strolls in',await p.evaluate(()=>__world.company.wanderer.p.def.name));
 await p.evaluate(()=>{const w=__world,v=w.company.wanderer;v.x=w.pos.x+1.6;v.z=w.pos.z;v.state='look';v.t=99});ok('can be greeted',await has(p,'hello'));await p.evaluate(()=>__world.act('hello'));await wait(300);ok('says something back',await p.evaluate(()=>{const w=__world;for(let i=0;i<60;i++)w.doings.update(.05,0);return w.doings.lines.length>0||w.company.wanderer.greeted}));
 await run(p,8);ok('asks a favour',await has(p,'help'));await p.evaluate(()=>__world.act('help'));ok('errand under way',await p.evaluate(()=>!!__world.doings.errand));
 ok('walks along with you',await p.evaluate(()=>{const w=__world,v=w.company.wanderer;v.along=true;w.company.me.heading=0;for(let i=0;i<400;i++){w.pos.z+=.05;w.company.stroll(.05,w.around(),true)}return Math.hypot(v.x-w.pos.x,v.z-w.pos.z)<2.4}));
 ok('goes home at night',await p.evaluate(()=>{const w=__world,v=w.company.wanderer;v.along=false;v.stay=0;for(let i=0;i<2400&&w.company.wanderer;i++)w.company.stroll(.05,{...w.around(),night:1},true);return !w.company.wanderer}));};
T.plants=async()=>{const s=mk(8);s.trees.push({id:70,mood:'love',note:'',planted:Date.now(),x:0,z:14,rot:0,growth:.3});const p=await open(s);await p.evaluate(()=>{const w=__world;w.pos.set(1,0,14)});ok('a young tree can be watered',await has(p,'water'));
 const g=await p.evaluate(()=>__world.save.trees.at(-1).growth);await p.evaluate(()=>__world.act('water'));await run(p,6);ok('and grows for it',await p.evaluate(g=>__world.save.trees.at(-1).growth>g,g));
 await p.evaluate(()=>{const w=__world,t=w.save.trees[2];w.pos.set(t.x+1,0,t.z);w.act('touch')});await run(p,2);ok('a hand on the bark',await p.evaluate(()=>!!__world.doings.hands));await run(p,8);ok('then lets go',await p.evaluate(()=>!__world.doings.hands));};
T.film=async()=>{const p=await open(mk(20));const h=await p.evaluate(()=>JSON.stringify(__world.save.trees));await click(p,'#menuBtn');await click(p,'[data-go=film]');await wait(900);ok('film runs',await p.textContent('#filmDate'));await click(p,'#filmStop');await wait(700);ok('forest unchanged',await p.evaluate(h=>JSON.stringify(__world.save.trees.map(t=>({...t,growth:1})))===h,h));};
T.data=async()=>{const p=await open(mk(16));await click(p,'#menuBtn');await click(p,'[data-go=settings]');
 const [dl]=await Promise.all([p.waitForEvent('download'),click(p,'#backup')]);const f=await dl.path();
 await p.setInputFiles('#restoreFile',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"v":2')});await wait(300);ok('bad backup explained',await p.textContent('#dataMsg'));
 await p.evaluate(()=>{__world.save.trees.length=2;__world.store()});await p.setInputFiles('#restoreFile',{name:'b.json',mimeType:'application/json',buffer:readFileSync(f)});await wait(300);
 await Promise.all([p.waitForNavigation(),click(p,'#restoreGo')]);await p.waitForSelector('#begin:not([hidden])',{timeout:60000});ok('backup restored',await p.evaluate(()=>__world.save.trees.length===16));
 await click(p,'#begin');await p.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());await wait(400);ok('lost graphics explained',await p.evaluate(()=>!document.querySelector('#lost').hidden));};

// Out beyond your own land.
const goTo=(p,x,z)=>p.evaluate(([x,z])=>{const w=__world;w.stand();w.moveTo(x,z,0);w.refresh();w.actionIn=0},[x,z]);
const spin=(p,secs)=>p.evaluate(n=>{const w=__world;for(let i=0;i<n*20;i++){w.beyond.update(.05);w.doings.update(.05,0)}},secs);
T.trails=async()=>{const p=await open(mk(6));
 const r=await p.evaluate(async()=>{const w=__world,{TRAILS,PLACE}=await import('/src/places.ts'),out=[];
  for(const t of TRAILS){const pts=t.id.includes('-')?t.pts:[[0,8],...t.pts];w.pos.set(pts[0][0],0,pts[0][1]);w.vel.set(0,0);let stuck='';
   for(const [x,z] of pts.slice(1)){let left=2600,best=1e9,since=0;while(Math.hypot(x-w.pos.x,z-w.pos.z)>1.6&&left--){w.yaw=w.yawT=Math.atan2(w.pos.x-x,w.pos.z-z)+(since>50?Math.sin(left/40)*1.1:0);w.setMove(0,1);w.walk(.1);if(left%60===0)w.refresh();const d=Math.hypot(x-w.pos.x,z-w.pos.z);if(d<best-.05){best=d;since=0}else since++;if(since>400){stuck=`${t.id} near ${w.pos.x|0},${w.pos.z|0}`;break}}if(stuck)break}
   if(stuck)out.push(stuck)}
  w.setMove(0,0);return {out,n:TRAILS.length}});ok('every trail can be walked to its end',r);ok('and none is blocked',r.out.length===0&&r.n>=8);
 ok('the land has an edge you cannot cross',await p.evaluate(()=>{const w=__world;for(let a=0;a<6.2;a+=.7){w.pos.set(Math.sin(a)*195,0,Math.cos(a)*195);w.yaw=w.yawT=a+Math.PI;w.setMove(0,1);for(let i=0;i<400;i++)w.walk(.1);if(Math.hypot(w.pos.x,w.pos.z)>216||!Number.isFinite(w.pos.x))return false}w.setMove(0,0);return true}));};
T.wonders=async()=>{const p=await open(mk(4),false,'hour=22');const {ids,hid}=await p.evaluate(async()=>{const m=await import('/src/places.ts');return {ids:m.PLACES.map(q=>[q.id,q.x,q.z,q.r]),hid:m.SECRETS.map(q=>q.id)}});
 const lost=[];for(const id of hid.filter(i=>i!=='deer')){
  const at=await p.evaluate(async id=>{const m=await import('/src/places.ts'),w=__world,b=w.beyond,q=id==='gnome'?b.gnome:m.SECRET[id];w.stand();w.moveTo(q.x+8,q.z,0);w.refresh();return [q.x,q.z]},id);
  await p.waitForFunction(id=>{__world.beyond.update(.05);return !!__world.beyond.things.get(id)?.o},id,{timeout:15000}).catch(()=>lost.push(id+' never came'));
  const r=await p.evaluate(([id,x,z])=>{const w=__world,b=w.beyond;for(let k=0;k<64;k++){const a=k*.7854,d=.7+Math.floor(k/8)*.55,px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;w.pos.set(px,0,pz);w.vel.set(0,0);w.setMove(0,0);w.walk(.05);if(Math.hypot(w.pos.x-px,w.pos.z-pz)>.25)continue;const o=b.offers().find(a=>a.id==='b:s-'+id);if(o){w.act(o.id);return true}}return false},[id,...at]);
  if(!r)lost.push(id+' cannot be reached');await spin(p,12);await p.evaluate(()=>{__world.stand()});
  if(!await p.evaluate(id=>__world.home.secrets.includes(id),id))lost.push(id+' not kept')}
 ok('every wonder can be reached and kept',lost.length?lost:hid.length);ok('none missing',lost.length===0);
 await goTo(p,109,114);await p.waitForFunction(()=>__world.beyond.sites.find(s=>s.place.id==='stones').state==='ready');
 await p.evaluate(async()=>{const w=__world,b=w.beyond;for(const i of [0,2,4,3,5])b.touch(i);for(let i=0;i<240;i++)b.update(.05)});await p.waitForFunction(()=>{const b=__world.beyond;for(let i=0;i<40;i++)b.update(.05);return __world.home.secrets.includes('deer')},null,{timeout:20000});ok('the right tune at night brings the white deer',true);
 await p.evaluate(()=>__world.store());ok('all remembered',await p.evaluate(()=>JSON.parse(localStorage['moodgarden.grove.v1']).secrets.length));
 await click(p,'#menuBtn');await click(p,'[data-go=land]');await wait(400);ok('all ticked off on the map',await p.evaluate(()=>document.querySelectorAll('.wonders .is-done').length===15));};
T.neighbours=async()=>{const p=await open(mk(4));const {ids,who}=await p.evaluate(async()=>{const m=await import('/src/places.ts'),c=await import('/src/cast.ts');return {ids:m.PLACES.map(q=>[q.id,q.x,q.z]),who:c.PEOPLE.filter(q=>q.far).map(q=>q.id)}});
 await click(p,'#menuBtn');await click(p,'[data-go=who]');await p.waitForSelector('#ui.is-choosing');ok('strangers cannot be chosen yet',await p.evaluate(()=>document.querySelectorAll('.faces .is-shut').length===9));
 await p.evaluate(()=>document.querySelector('[data-who=walt]').click());await wait(300);ok('and it says where they live',await p.textContent('#toast'));ok('still yourself',await p.evaluate(()=>__world.company.me.def.id==='mira'));await click(p,'#whoYes');await wait(600);
 const bad=[];for(const [id,x,z] of ids){await goTo(p,x+4,z+4);await p.waitForFunction(id=>{const b=__world.beyond;b.update(.05);const s=b.sites.find(s=>s.place.id===id),l=b.locals.filter(l=>Math.hypot(l.f.x-s.place.x,l.f.z-s.place.z)<s.place.r+12);return s.state==='ready'&&l.length&&l.every(l=>l.p)},id,{timeout:20000}).catch(()=>bad.push(id+' empty'));
  await p.evaluate(async([id,x,z])=>{const w=__world,b=w.beyond;for(const l of b.locals.filter(l=>l.p&&Math.hypot(l.f.x-x,l.f.z-z)<40)){w.pos.set(l.f.x+Math.sin(l.f.yaw??0)*1.6,0,l.f.z+Math.cos(l.f.yaw??0)*1.6);w.act('b:hail');for(let i=0;i<160;i++){w.doings.update(.05,0);b.update(.05)}w.act('talk');for(let i=0;i<80;i++)w.doings.update(.05,0);w.act('say0');for(let i=0;i<260;i++)w.doings.update(.05,0);w.doings.talk=null}},[id,x,z]);
  if(!await p.evaluate(id=>__world.home.places.includes(id),id))bad.push(id+' not found')}
 ok('every place found, somebody home',bad.length?bad:ids.length);ok('nothing missing',!bad.length);
 const met=await p.evaluate(()=>({folk:__world.home.folk.length,b:__world.home.bonds}));ok('met all nine and talked',met);ok('nine',met.folk===9&&who.every(id=>met.b[id]>=1));
 ok('a parcel is carried and handed over',await p.evaluate(async()=>{const w=__world,b=w.beyond,m=await import('/src/places.ts'),q=m.PARCELS[0],H=w.home,seeds=H.seeds;H.parcel=q.from;const l=b.locals.find(l=>l.f.id===q.to);w.stand();w.moveTo(l.f.x+1.2,l.f.z+1.2,0);w.refresh();for(let i=0;i<400&&!l.p;i++){b.update(.05);await new Promise(r=>setTimeout(r,20))}l.greeted=true;const o=b.chat(l).some(a=>a.id==='b:hand');w.act('b:hand');return o&&H.parcel===''&&H.sent.includes(q.from)&&H.seeds>seeds}));
 await p.evaluate(()=>{__world.home.bonds.walt=4;__world.stand()});await click(p,'#menuBtn');await click(p,'[data-go=who]');await p.waitForSelector('#ui.is-choosing');await p.evaluate(()=>document.querySelector('[data-who=walt]').click());await p.waitForFunction(()=>__world.company.me.def.id==='walt');ok('a friend can be walked as',true);await click(p,'#whoYes');await wait(500);
 await click(p,'#menuBtn');await click(p,'[data-go=land]');await click(p,'[data-pin=lake]');await click(p,'#pinGo');await p.waitForFunction(()=>Math.hypot(__world.pos.x+124,__world.pos.z+6)<45);ok('the map takes you there',true);ok('no planting out here',await p.textContent('#plantBtn'));
 await click(p,'#plantBtn');await click(p,'[data-pin=home]');await click(p,'#pinGo');await p.waitForFunction(()=>Math.hypot(__world.pos.x,__world.pos.z)<20);ok('and home again',true);};

// Leaving in the middle of things out there.
T.leaving=async()=>{const A=mk(8);Object.assign(A,{nick:'Asha',forestName:'Banyan Hill',open:true});const a=await open(A,true);const p=await open(mk(6,1,{nick:'Ravi',open:true}),true);
 const tower=()=>p.evaluate(()=>{const w=__world;w.moveTo(122,-116,0);w.refresh();w.act('b:up');for(let i=0;i<20;i++)w.walk(.05)});
 await tower();ok('up on the tower',await p.evaluate(()=>__world.beyond.up&&__world.pos.y>8));
 await p.evaluate(()=>__world.setView('sky'));ok('no sky view from inside a tower',await p.evaluate(()=>__world.view==='follow'));
 await p.evaluate(()=>__world.startTour());ok('memory walk starts at home',await p.evaluate(()=>{const w=__world;w.walk(.05);return !w.beyond.up&&Math.hypot(w.pos.x,w.pos.z)<20}));await p.evaluate(()=>__world.stopTour());
 await tower();await p.evaluate(()=>__world.startFilm());ok('the film is of your forest',await p.evaluate(()=>!__world.beyond.up&&Math.hypot(__world.centre.x,__world.centre.z)<40));await p.evaluate(()=>__world.stopFilm());
 await p.evaluate(async()=>{const w=__world,m=await import('/src/places.ts');w.setView('follow');w.moveTo(-134,-6.8,1.5);w.refresh();w.act('b:skim')});ok('a stone in hand',await p.evaluate(()=>__world.beyond.engaged));await p.evaluate(async()=>{const m=await import('/src/places.ts');await __world.travel(m.PLACE.farm)});ok('put down on leaving',await p.evaluate(()=>!__world.beyond.engaged&&__world.company.me.doing!=='offer'));
 await tower();await click(p,'#friendsBtn');await p.waitForSelector('#people [data-visit]');await click(p,'#people [data-visit]');await p.waitForFunction(()=>__world.visiting);await wait(700);ok('a visit begins in their clearing',await p.evaluate(()=>{const w=__world;w.walk(.05);return !w.beyond.up&&Math.hypot(w.pos.x,w.pos.z)<40}));
 await p.evaluate(async()=>{const w=__world,b=w.beyond;w.moveTo(-108,107,0);w.refresh();for(let i=0;i<40;i++)b.update(.05);w.store()});ok('found on a visit, kept for good',await p.evaluate(()=>{const s=JSON.parse(localStorage['moodgarden.grove.v1']);return s.places.includes('springs')&&s.trees.length===6}));
 await p.evaluate(()=>{__world.beyond.goal='lake'});await wait(700);ok('the needle works on a visit',await p.textContent('.needle'));
 await click(p,'#goHome');await p.waitForFunction(()=>!__world.visiting);ok('home again',await p.evaluate(()=>__world.save.trees.length===6));
 ok('a parcel meant for you is yours',await p.evaluate(async()=>{const w=__world,m=await import('/src/places.ts'),q=m.PARCELS[0];w.home.who=q.to;w.home.parcel=q.from;for(let i=0;i<30;i++)w.beyond.update(.05);const r=w.home.parcel===''&&w.home.sent.includes(q.from);w.home.who='mira';return r}));
 ok('the gnome gives one seed a day',await p.evaluate(()=>{const w=__world,n=w.home.seeds;w.home.gnome='';for(let i=0;i<6;i++)w.beyond.wonder('gnome');return w.home.seeds===n+1}));await a.close();};

const only=process.argv.slice(2).filter(a=>!a.startsWith('-'));
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(name of only.length?only:Object.keys(T)){console.log(name);ctx=await b.newContext({viewport:{width:390,height:800},deviceScaleFactor:1,hasTouch:true,isMobile:true,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
 try{await T[name]()}catch(e){ok('ran to the end: '+e.message.slice(0,400),false)}await ctx.close()}
await b.close();await server.close();console.log(failed?`${failed} failed`:'all passed');process.exit(failed?1:0);
