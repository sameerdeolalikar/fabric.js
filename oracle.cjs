const { chromium, firefox } = require('playwright');
const fs = require('fs');
(async () => {
 const browser = await (process.env.BROWSER === 'firefox' ? firefox : chromium).launch({headless:true, ...(process.env.BROWSER_PATH ? {executablePath:process.env.BROWSER_PATH} : {})});
 const page = await browser.newPage({viewport:{width:1100,height:650},deviceScaleFactor:1});
 const phase = process.argv[2] || 'after';
 const checks = [];
 async function capture(name) {
  await page.locator('#preview').evaluate(img => img.decode());
  const result = await page.evaluate(async () => {
   const {canvas,pattern,objects} = window.scene;
   const snapshot = () => JSON.stringify({paint:pattern.toObject(),paintId:pattern.id,canvas:{width:canvas.width,height:canvas.height,viewport:canvas.viewportTransform},objects:objects.map(o=>o.toObject()),pixels:canvas.toDataURL()});
   const source=pattern.source, transform=pattern.patternTransform, fills=objects.map(o=>o.fill), before=snapshot();
   for(let i=0;i<3;i++) canvas.toSVG();
   canvas.renderAll();
   const preserved=before===snapshot() && source===pattern.source && transform===pattern.patternTransform && objects.every((o,i)=>o.fill===fills[i] && o.fill===pattern);
   const img=document.querySelector('#preview');
   const c=document.createElement('canvas'); c.width=500;c.height=360;
   const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
   // Independent tile oracle: drawImage plus clipping, without CanvasPattern.
   const oracle=document.createElement('canvas');oracle.width=500;oracle.height=360;
   const oc=oracle.getContext('2d');
   for(const obj of canvas.getObjects()) {
    oc.save();oc.transform(...obj.calcTransformMatrix());
    oc.beginPath();oc.rect(-obj.width/2,-obj.height/2,obj.width,obj.height);oc.clip();
    const m=new DOMMatrix(pattern.patternTransform||[1,0,0,1,0,0]);
    const full=new DOMMatrix().translate(-obj.width/2+pattern.offsetX,-obj.height/2+pattern.offsetY).multiply(m);
    const inverse=full.inverse();
    const bounds=[[-obj.width/2,-obj.height/2],[obj.width/2,-obj.height/2],[obj.width/2,obj.height/2],[-obj.width/2,obj.height/2]].map(([x,y])=>inverse.transformPoint({x,y}));
    const tw=pattern.source.width,th=pattern.source.height;
    const xs=pattern.repeat==='repeat-y'||pattern.repeat==='no-repeat'?[0]:Array.from({length:Math.ceil(Math.max(...bounds.map(p=>p.x))/tw)-Math.floor(Math.min(...bounds.map(p=>p.x))/tw)+2},(_,i)=>Math.floor(Math.min(...bounds.map(p=>p.x))/tw)+i);
    const ys=pattern.repeat==='repeat-x'||pattern.repeat==='no-repeat'?[0]:Array.from({length:Math.ceil(Math.max(...bounds.map(p=>p.y))/th)-Math.floor(Math.min(...bounds.map(p=>p.y))/th)+2},(_,i)=>Math.floor(Math.min(...bounds.map(p=>p.y))/th)+i);
    oc.transform(full.a,full.b,full.c,full.d,full.e,full.f);
    for(const x of xs)for(const y of ys)oc.drawImage(pattern.source,x*tw,y*th);
    oc.restore();
   }
   const a=oc.getImageData(0,0,500,360).data,b=ctx.getImageData(0,0,500,360).data;
   // Compare premultiplied channels; count major errors away from color/shape edges.
   const rgba=(d,p)=>[d[p]*d[p+3]/255,d[p+1]*d[p+3]/255,d[p+2]*d[p+3]/255,d[p+3]];
   let bad=0,interiorBad=0,max=0,total=0;
   for(let y=0;y<360;y++)for(let x=0;x<500;x++) {
    const p=(y*500+x)*4,aa=rgba(a,p),bb=rgba(b,p),err=Math.max(...aa.map((v,i)=>Math.abs(v-bb[i])));
    max=Math.max(max,err);total+=err;
    if(err>40) {
     bad++;
     let flat=true;
     for(let dy=-2;dy<=2 && flat;dy++)for(let dx=-2;dx<=2;dx++) {
      if(x+dx<0||x+dx>=500||y+dy<0||y+dy>=360){flat=false;break;}
      const cc=rgba(a,((y+dy)*500+x+dx)*4);
      if(cc.some((v,i)=>Math.abs(v-aa[i])>12)){flat=false;break;}
     }
     if(flat)interiorBad++;
    }
   }
   const doc=new DOMParser().parseFromString(window.svg,'image/svg+xml');
   const ids=[...doc.querySelectorAll('[id]')].map(e=>e.id);
   const resolvedReferences=[...window.svg.matchAll(/url\(#([^)]*)\)/g)].every(m=>ids.includes(m[1]));
   return {resolvedReferences,preserved,bad,interiorBad,max,meanError:total/180000,valid:!doc.querySelector('parsererror'),uniqueIds:new Set(ids).size===ids.length,patterns:doc.querySelectorAll('pattern').length,rects:doc.querySelectorAll('rect').length,selfContained:[...doc.querySelectorAll('image')].every(e=>(e.getAttribute('xlink:href')||'').startsWith('data:'))};
  });
  await page.screenshot({path:`artifacts/${phase}-${name}.png`});
  fs.writeFileSync(`artifacts/${phase}-${name}.svg`,await page.evaluate(()=>window.svg));
  checks.push({name,...result});
 }
 for(const [name,query] of [['solo-control','?plain=1&solo=1'],['shared-plain','?plain=1'],['shared-transformed','']]) {
  await page.goto('http://127.0.0.1:4185/index.html'+query);await page.waitForFunction(()=>window.exportVersion>=1);await capture(name);
 }
 async function action(fn) {const v=await page.evaluate(()=>window.exportVersion);await fn();await page.waitForFunction(v=>window.exportVersion>v,v);}
 await action(()=>page.locator('#edit').click());await capture('shared-edited');
 for(const mode of ['repeat-x','repeat-y','no-repeat']) {await action(()=>page.locator('#repeat').selectOption(mode));await capture(mode);await action(()=>page.locator('#export').click());await capture(mode+'-reexport');}
 fs.writeFileSync(`artifacts/${phase}-checks.json`,JSON.stringify(checks,null,2));
 console.log(JSON.stringify(checks,null,2));
 await browser.close();
 if(phase.startsWith('after') && checks.some(c=>!c.preserved||!c.valid||!c.uniqueIds||!c.selfContained||!c.resolvedReferences||c.patterns!==(c.name==='solo-control'?1:3)||c.rects!==c.patterns||c.interiorBad>0))process.exitCode=1;
})();
