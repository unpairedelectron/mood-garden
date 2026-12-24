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
const mk=(n,off=0,extra={})=>{const trees=[];for(let i=0;i<n;i++){const a=i*2.4+off,d=7+i*1.1;trees.push({id:i+1,mood:M[i%6],note:'private words',planted:Date.now()-(n-i)*864e5,x:Math.cos(a)*d,z:Math.sin(a)*d+4,rot:a,growth:1})}return {v:2,trees,nextId:80,px:0,pz:8,yaw:.4,lastSeen:Date.now(),sound:false,met:['deer'],tutorial:2,log:[],...extra}};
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
 await p.evaluate(()=>{const w=__world;w.env.hour=22;w.env.update(.01)});await wait(900);ok('sleep offered',await p.textContent('#actions'));await p.tap('[data-act=rest]');await wait(500);ok('woke in the morning',await p.evaluate(()=>+__world.env.hour.toFixed(1)));
 ok('claim refused before you are there',await p.evaluate(()=>{const n=__world.save.glades.length;__world.act('claim');return __world.save.glades.length===n}));
 await p.evaluate(()=>{const g=__world.glades.find(g=>g.glade.id==='east').glade;__world.pos.set(g.cx-1.5,0,g.cz+1)});await wait(900);ok('claim offered',await p.textContent('#actions'));await p.tap('[data-act=claim]');await wait(3500);ok('claimed',await p.evaluate(()=>__world.save.glades));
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
 const feed=()=>p.evaluate(()=>{const w=__world;w.offer(a);const t=a.kin.trust;for(let i=0;i<1500&&a.hungry;i++)a.update(1/30,w.pos,0,[],null);return a.kin.trust===t+1});
 for(let i=0;i<2;i++)ok('comes for an apple',await feed());
 await p.evaluate(()=>__world.ev.ask('name',a));await p.fill('#kinName','Clover<img>');await p.tap('#kinOk');await wait(300);ok('named',await p.evaluate(()=>a.kin.name));
 for(let i=0;i<2;i++)await feed();
 ok('follows you',await p.evaluate(()=>{const w=__world;a.follow=true;const q=w.pos.clone();for(let i=0;i<900;i++){q.x+=1.4/30;a.update(1/30,q,1.4,[],null)}return Math.hypot(a.pos.x-q.x,a.pos.z-q.z)<8}));
 ok('remembered',await p.evaluate(()=>{__world.store();return JSON.parse(localStorage['moodgarden.grove.v1']).kin.some(k=>k.name.startsWith('Clover')&&k.trust===4)}));};
T.pictures=async()=>{const p=await open(mk(16),false,'hour=16&sky=bow');await wait(500);
 await p.evaluate(()=>{const w=__world,a=w.wonders.u.uAnti.value;w.yaw=w.yawT=Math.atan2(-a.x,-a.z);w.pitch=w.pitchT=.16;w.wonders.u.uBow.value=1});await click(p,'#menuBtn');await click(p,'[data-go=photo]');await wait(900);await p.evaluate(()=>{__world.post.render=__world.__draw});await click(p,'#shutter');await p.waitForSelector('#shot.is-on',{timeout:40000});await p.evaluate(()=>{__world.post.render=()=>{}});
 ok('names what is in it',await p.textContent('#shot p'));await click(p,'#shotClose');await click(p,'#photoDone');await click(p,'#menuBtn');await click(p,'[data-go=guide]');await p.waitForSelector('.page.is-got');await p.waitForSelector('.album img');ok('fills the guide',await p.evaluate(()=>__world.save.guide));
 await click(p,'[data-shot]');await click(p,'#dropShot');await click(p,'#dropShot');await wait(900);ok('can be deleted',await p.evaluate(()=>!document.querySelector('.album img')&&!!document.querySelector('.page.is-got')));};
T.film=async()=>{const p=await open(mk(20));const h=await p.evaluate(()=>JSON.stringify(__world.save.trees));await click(p,'#menuBtn');await click(p,'[data-go=film]');await wait(900);ok('film runs',await p.textContent('#filmDate'));await click(p,'#filmStop');await wait(700);ok('forest unchanged',await p.evaluate(h=>JSON.stringify(__world.save.trees.map(t=>({...t,growth:1})))===h,h));};
T.data=async()=>{const p=await open(mk(16));await click(p,'#menuBtn');await click(p,'[data-go=settings]');
 const [dl]=await Promise.all([p.waitForEvent('download'),click(p,'#backup')]);const f=await dl.path();
 await p.setInputFiles('#restoreFile',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"v":2')});await wait(300);ok('bad backup explained',await p.textContent('#dataMsg'));
 await p.evaluate(()=>{__world.save.trees.length=2;__world.store()});await p.setInputFiles('#restoreFile',{name:'b.json',mimeType:'application/json',buffer:readFileSync(f)});await wait(300);
 await Promise.all([p.waitForNavigation(),click(p,'#restoreGo')]);await p.waitForSelector('#begin:not([hidden])',{timeout:60000});ok('backup restored',await p.evaluate(()=>__world.save.trees.length===16));
 await click(p,'#begin');await p.evaluate(()=>document.querySelector('#scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());await wait(400);ok('lost graphics explained',await p.evaluate(()=>!document.querySelector('#lost').hidden));};

const only=process.argv.slice(2).filter(a=>!a.startsWith('-'));
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(name of only.length?only:Object.keys(T)){console.log(name);ctx=await b.newContext({viewport:{width:390,height:800},deviceScaleFactor:1,hasTouch:true,isMobile:true,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
 try{await T[name]()}catch(e){ok('ran to the end: '+e.message.slice(0,400),false)}await ctx.close()}
await b.close();await server.close();console.log(failed?`${failed} failed`:'all passed');process.exit(failed?1:0);
