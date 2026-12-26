import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png' };
const srv = http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d);}});});
await new Promise(r=>srv.listen(0,r)); const port=srv.address().port;
const exe=fs.readdirSync('/opt/pw-browsers').find(d=>d.startsWith('chromium-'));
const b=await chromium.launch({executablePath:`/opt/pw-browsers/${exe}/chrome-linux64/chrome`,args:['--no-sandbox','--force-color-profile=srgb']});
const p=await b.newPage({viewport:{width:1360,height:860},deviceScaleFactor:1.4});
await p.goto(`http://localhost:${port}/index.html`,{waitUntil:'load'}); await p.waitForTimeout(2600);
// go to an empty workspace to reveal the backdrop
await p.evaluate(()=>window.__ch.wm.goWs(3));
await p.waitForTimeout(400);
await p.screenshot({path:'/mnt/project-files/cyberhelper-shots/06-backdrop.png'});
await b.close(); srv.close(); console.log('backdrop shot done');
