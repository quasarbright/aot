// node shoot.cjs out modes(json) shots(comma) W H [dpr] ; runs game, for each shot steps scene then renders per mode
const { chromium } = require('playwright'), fs=require('fs');
const SH = { // scene, secs, optional setup js run after start
  gate:['feel',0.5], face:['reach',0.35,'chase.reset(p.pos,chase.yaw,0.3)'], heroine:['street',0.4,'chase.reset(p.pos,Math.PI,0.12)'], woods:['street',0.4,'p.reset(jotun.V(-92,1.03,128),0);chase.reset(p.pos,1.35,0.1)'], street:['street',0.6], behind:['unaware',1.0], front:['reach',0.5], swing:['swing0',0],
  late:['street',0.3,`game.spawning=false;game.giants.length=0;const G=(x,z,y)=>{const t=game.addGiant(jotun.V(x,0,z),y);t.roam=()=>{};return t};G(-1,62,Math.PI-0.3);G(3,-40,Math.PI);p.reset(jotun.V(2,9,98),0);p.vel.set(0,6,-14);chase.reset(p.pos,0.0,-0.02)`], lateback:['street',0.3,`game.spawning=false;game.giants.length=0;const G=(x,z,y)=>{const t=game.addGiant(jotun.V(x,0,z),y);t.roam=()=>{};return t};G(0,82,0);G(-2,20,0.4);p.reset(jotun.V(3,14,104),0);p.vel.set(0,4,-14);chase.reset(p.pos,0.1,-0.1)`],
  wood:['street',0.4,`p.reset(jotun.V(-95,1.03,75),0.6);chase.reset(p.pos,0.6,-0.02)`],
  roof:['street',0.4,`p.reset(jotun.V(4,24,150),0);p.vel.set(3,2,-22);chase.reset(p.pos,0.12,-0.22)`],
  };
(async()=>{ const [out,modes,shots,W,H,dpr]=process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+W,height:+H},deviceScaleFactor:+(dpr||1)}); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{if(['error','warning'].includes(m.type())||m.text().startsWith('LOG'))console.log(m.text().slice(0,1500))});
 await p.addInitScript(()=>{const real=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.jotun?1:real(f);const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return g.call(this,t,{...o,preserveDrawingBuffer:true})}; let s=7; Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}});
 let cur=null;
 for(const name of shots.split(',')){ const [scene,secs,setup]=SH[name]||JSON.parse(process.env.SHOT);
  if(cur!==scene){ await p.goto('http://localhost:8123/index.html?drag&scene='+scene+(process.env.Q||'')); await p.waitForFunction(()=>window.jotun,null,{timeout:120000,polling:200}); await p.evaluate(async()=>{jotun.V=(await import('/src/math.js')).V; window.Look=await import('/src/art/storybook.js').catch(()=>null)}); cur=scene; await p.evaluate(()=>document.getElementById('play').click()); } else await p.evaluate(()=>{Look&&Look.off(jotun.view);document.getElementById('restart').click()});
  await p.waitForTimeout(500); console.log(name,await p.evaluate(()=>document.body.dataset.screen));
  await p.evaluate(([secs,setup])=>{ const {game,chase,view}=jotun,p=game.player; if(setup)new Function('p','game','chase','view',setup)(p,game,chase,view); for(let t=0;t<secs;t+=1/60)jotun.step(1/60); },[secs,setup]);
  for(const m of JSON.parse(modes)){ const t=Date.now(); const u=await p.evaluate(m=>{ const v=jotun.view; if(window.Look){Look.off(v); if(m)Look.on(v,m);} v.renderer.shadowMap.needsUpdate=true; v.render(); return v.renderer.domElement.toDataURL('image/jpeg',0.93)},m); fs.writeFileSync(`${out}/${name}-${m?(m.name||'new'):'today'}.jpg`,Buffer.from(u.split(',')[1],'base64')); console.log(name,m&&m.name,Date.now()-t,'ms'); }
 } await b.close(); })();
