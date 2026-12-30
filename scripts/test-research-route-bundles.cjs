/* eslint-disable @typescript-eslint/no-require-imports -- local production browser witness */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const base = process.env.RESEARCH_ROUTE_TEST_URL || 'http://127.0.0.1:3295';
const output = process.env.RESEARCH_ROUTE_TEST_OUT || '/tmp/research-route-bundles.json';
const prior = process.env.RESEARCH_ROUTE_BASELINE;
const baselineMode = process.env.RESEARCH_ROUTE_BASELINE_MODE === '1';
const routes = ['matter-engine', 'spatial-asset-engine'];
const matterLabs = [
  'MatterLiveLab','ThermalEffusivityLab','ThermalSchlierenLab','ThermalMirageLab','HeatWitness','LorenzConvectionLab','CausticLab','MovingCausticLab','FrustratedTirLab','SnellWindowLab',
  'MetamerismLab','CapillaryWaveLab','DopplerAcousticLab','DopplerAuditionLab','PoissonSpotLab','PoissonCoherenceLab','BrownianTrapLab','ThinFilmLab','FilmLevelingLab','PhotoelasticContactLab','ShallowCurrentLab',
];
const matterIDs = ['frustrated-tir-lab','viscous-wave-lab','thermal-effusivity-lab','matter-live-lab','thermal-schlieren-lab','thermal-mirage-lab','lorenz-convection-lab','moving-caustic-lab','film-leveling-lab','doppler-audition-lab','photoelastic-contact-lab','shallow-current-lab'];
const spatialIDs = ['perspective-lab','feature-edge-lab','spatial-scanner-title','texture-footprint-microscope'];
const dataHash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const sourceManifest = route => {
  const p = path.join(__dirname, '../.next/server/app/[locale]/projects', route, 'page_client-reference-manifest.js');
  const ctx = {};
  vm.runInNewContext(fs.readFileSync(p,'utf8'),ctx);
  return Object.keys(Object.values(ctx.__RSC_MANIFEST)[0].clientModules);
};
const stableIDs = ids => ids.filter(id => !id.startsWith('_R_'));
const totals = arr => ({
  count: arr.length,
  decoded: arr.reduce((s,x) => s+x.decoded,0),
  gzip: arr.reduce((s,x) => s+x.gzip,0),
});

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/tmp/chromium',
    headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],
  });
  const rows = [];
  for (const route of routes) {
    const matter = route === routes[0];
    const modules = sourceManifest(route);
    const has = name => modules.some(m => m.endsWith('/'+name+'.tsx'));
    if (!baselineMode) {
      assert.equal(has('SpatialScan'), !matter);
      for (const name of matterLabs) assert.equal(has(name),matter,name);
    }
    for (const locale of ['en','es']) for (const width of [1280,390]) {
      const p = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
      const session = await p.context().newCDPSession(p);
      const requests = new Map(), errors = [];
      await p.addInitScript(() => localStorage.setItem('observable.graphics','static'));
      await session.send('Network.enable');
      await session.send('Network.setCacheDisabled',{cacheDisabled:true});
      session.on('Network.requestWillBeSent', e => {
        if (e.request.url.match(/\/_next\/static\/.*\.js(?:\?|$)/)) requests.set(e.requestId,{
          url:e.request.url, initiator:e.initiator.type, requestAt:e.timestamp,
        });
      });
      session.on('Network.loadingFinished', e=>{
        if(requests.has(e.requestId)) requests.get(e.requestId).transfer=e.encodedDataLength;
      });
      p.on('pageerror', e=>errors.push(e.message));
      await p.goto(base+'/'+locale+'/projects/'+route,{waitUntil:'load',timeout:60000});
      await p.waitForTimeout(1000);
      const doc = await p.evaluate(() => ({
        declared:[...document.querySelectorAll('script[src]')].map(s=>s.src).filter(u=>u.includes('/_next/static/')),
        ids:[...document.querySelectorAll('main [id]')].map(e=>e.id),
        anchors:[...document.querySelectorAll('#case-journey a')].map(a=>a.getAttribute('href')),
        h1:document.querySelector('h1').innerText,
        overflow:document.documentElement.scrollWidth-innerWidth,
        brokenGeneratedReferences:[...document.querySelectorAll('main [aria-labelledby],main [aria-describedby],main [for]')].flatMap(
          el=>['aria-labelledby','aria-describedby','for'].flatMap(a=>(el.getAttribute(a)||'').split(/\s+/).filter(id=>id.startsWith('_R_')&&!document.getElementById(id)))
        ),
      }));
      assert(doc.overflow<=1);
      assert.equal(doc.brokenGeneratedReferences.length,0);
      assert.equal(errors.length,0,errors.join(';'));
      const observed = [...requests.values()]; // Snapshot before independent byte retrieval.
      assert(observed.every(r=>r.transfer>0));
      const scripts = [];
      for (const url of new Set([...doc.declared,...observed.map(r=>r.url)])) {
        const response = await p.request.get(url);
        assert(response.ok(),url);
        const bytes=await response.body();
        scripts.push({url,decoded:bytes.length,gzip:zlib.gzipSync(bytes,{level:9}).length,hash:dataHash(bytes),
          markers:[...matterIDs,...spatialIDs].filter(id=>bytes.includes(id))});
      }
      if(!baselineMode){
        const actualMarkers=new Set(scripts.filter(s=>observed.some(r=>r.url===s.url)).flatMap(s=>s.markers));
        for(const id of matterIDs) assert.equal(actualMarkers.has(id),matter,id);
        for(const id of spatialIDs) assert.equal(actualMarkers.has(id),!matter,id);
      }
      rows.push({route,locale,width,doc,modules,scripts,requests:observed,
        declared:totals(scripts.filter(s=>doc.declared.includes(s.url))),
        actual:totals(scripts.filter(s=>observed.some(r=>r.url===s.url))),
        transferred:observed.reduce((s,r)=>s+r.transfer,0)});
      console.log(route,locale,width,rows.at(-1).actual,rows.at(-1).transferred);
      await p.close();
    }
  }
  await browser.close();
  if(prior){
    const before=JSON.parse(fs.readFileSync(prior,'utf8'));
    for(const row of rows){
      const b=before.find(x=>x.route===row.route&&x.locale===row.locale&&x.width===row.width);
      assert(b);
      assert.deepEqual(stableIDs(row.doc.ids),stableIDs(b.doc.ids));
      assert.deepEqual(row.doc.anchors,b.doc.anchors);
      assert.equal(row.doc.h1,b.doc.h1);
      assert(row.declared.gzip<b.declared.gzip*.8,JSON.stringify(row.declared));
      assert(row.transferred<(b.transferred??b.requests.reduce((s,r)=>s+r.transfer,0))*.8);
    }
  }
  fs.writeFileSync(output,JSON.stringify(rows,null,2));
})().catch(error=>{console.error(error);process.exit(1)});
