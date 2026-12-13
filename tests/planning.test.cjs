'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..','app');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const catalogue=JSON.parse(read('planning/catalogue.json'));
const evidence=JSON.parse(read('data/planning-guides.json'));
const {pace,paceLabel}=require('../app/planning/tools');
const guides=['london-5ks-by-train','flat-half-marathons','first-50k-ultras','race-to-the-stones-formats','race-cutoff-calculator'];
test('all 400 unique profiles resolve and provide comparison and dated context',()=>{
  assert.equal(catalogue.length,400);
  assert.equal(new Set(catalogue.map(x=>x.slug)).size,400);
  for(const r of catalogue){
    const h=read('races/'+r.slug+'/index.html');
    assert.match(h,/GROWTH:facts/);
    assert.ok(h.includes('/planning/?race='+r.slug));
    assert.ok(h.includes('href="https://www.racedaycompare.company/races/'+r.slug+'/"'));
    assert.ok(h.includes('/map/?race='+r.slug));
    for(const key of ['date','distance','elevation','surface','transport','cutoff','checkedAt'])assert.ok(r[key].trim(),r.slug+' '+key);
    assert.equal(new URL(r.source).protocol,'https:');
  }
});
test('archived race URLs still exist but are excluded from the canonical sitemap',()=>{
  const sitemap=read('sitemap.xml');
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  assert.equal(urls.length,new Set(urls).size);
  const archive=read('races/archive/index.html');
  assert.ok(catalogue.some(r=>r.archived));
  for(const r of catalogue.filter(r=>r.archived)){
    assert.ok(archive.includes('href="/races/'+r.slug+'/'));
    assert.ok(!urls.includes('https://www.racedaycompare.company/races/'+r.slug+'/'));
  }
  for(const url of urls){
    const target=new URL(url).pathname.replace(/^\//,'');
    assert.ok(fs.existsSync(path.join(root,target,'index.html')),url);
  }
});
test('guide/profile links, evidence coverage and published facts are consistent',()=>{
  const half=read('guides/flat-half-marathons/index.html');
  assert.equal(evidence.half.length,3);
  assert.ok(evidence.half.every(r=>r.ascent>0&&r.ascent<=60));
  for(const r of evidence.half)assert.ok(half.includes(r.ascent+' m'));
  assert.equal(evidence.ultra.length,5);
  assert.equal(evidence.stones.length,4);
  for(const slug of guides){
    const h=read('guides/'+slug+'/index.html');
    assert.ok(h.includes('href="https://www.racedaycompare.company/guides/'+slug+'/'));
    assert.ok(read('planning/index.html').includes('/guides/'+slug+'/'));
  }
  for(const key of ['rail','half','ultra']){
    const slug={rail:'london-5ks-by-train',half:'flat-half-marathons',ultra:'first-50k-ultras'}[key];
    const h=read('guides/'+slug+'/index.html');
    for(const r of evidence[key])if(r.slug){
      assert.ok(h.includes('href="/races/'+r.slug+'/'));
      assert.ok(read('races/'+r.slug+'/index.html').includes('href="/guides/'+slug+'/'));
    }
  }
});
test('elapsed pace, stops, unit conversion, carry at 60s, and invalid data',()=>{
  assert.equal(paceLabel(pace(50,'km',9,0).elapsed,'km'),'10:48 / km');
  const checkpoint=pace(20,'km',3,0,15);
  assert.equal(paceLabel(checkpoint.elapsed,'km'),'9:00 / km');
  assert.equal(paceLabel(checkpoint.moving,'km'),'8:15 / km');
  assert.equal(paceLabel(pace(10,'mi',1,40).elapsed,'mi'),'10:00 / mi');
  assert.equal(paceLabel(9.999,'km'),'9:59 / km');
  assert.equal(pace(0,'km',0,0),null);
  assert.equal(pace(50,'km',9,60),null);
  assert.equal(pace(50,'km',0,20,20),null);
  assert.equal(pace(50,'bad',9,0),null);
  assert.equal(pace(Infinity,'km',9,0),null);
});
test('local decision measurement and map confidence remain explicit',()=>{
  assert.match(read('planning/index.html'),/Off by default/);
  assert.match(read('planning/tools.js'),/localStorage/);
  assert.doesNotMatch(read('planning/tools.js'),/sendBeacon|XMLHttpRequest|google-analytics/);
  assert.match(read('map/index.html'),/id="precision"/);
  assert.match(read('map/index.html'),/not necessarily the start line/);
  const data=JSON.parse(read('map/races.json'));
  assert.ok(data.some(x=>x.precision==='organiser location'));
  assert.ok(data.some(x=>x.precision==='approximate area'));
  assert.equal(data.length,400);
});
