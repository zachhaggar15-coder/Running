'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const home=path.join(__dirname,'..','app');
const data=require('../app/data/weekend-workbench.json');
const {weeksBetween,pounds,calendar,gaps,changes,publicHttps,reviewCategory}=require('../app/planning/weekend/workbench.js');
const {parseCSV,queue}=require('../scripts/search-console-queue.js');
const read=x=>fs.readFileSync(path.join(home,x),'utf8');
test('date-only calendar preserves ranges, safely escapes names and ignores invalid dates',()=>{
  const out=calendar([{id:'my-event',name:'Race; 5K, 10K\\draft\n'+'é'.repeat(50),date:'2027-07-10',last:'2027-07-11'},{id:'bad',name:'No',date:'2027-02-30'}],new Date('2026-12-13T12:00:00Z'));
  assert.match(out,/DTSTART;VALUE=DATE:20270710/);
  assert.match(out,/DTEND;VALUE=DATE:20270712/);
  assert.doesNotMatch(out,/DTSTART:[0-9]|UID:bad/);
  assert.match(out,/Race\\; 5K\\, 10K\\\\draft\\n/);
  assert.ok(out.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
});
test('private calculations reject invalid dates, precision and backwards station gaps',()=>{
  assert.deepEqual(weeksBetween('2026-12-13','2027-01-16'),[4,6]);
  assert.equal(weeksBetween('2027-02-30','2027-03-20'),null);
  assert.equal(weeksBetween('2027-03-21','2027-03-20'),null);
  assert.equal(pounds(['49.99','15.01','20','2.50']),87.5);
  assert.equal(pounds(['-1']),null);
  assert.equal(pounds(['1.005']),null);
  assert.deepEqual(gaps(data.aid[0].positions),[6.6,4.5,3.4,5.5,5.7,5.4]);
  assert.deepEqual(gaps(data.aid[1].positions),[9,7,11.5,13.5,10]);
  assert.equal(gaps([0,7,6]),null);
});
test('private workflow marks changed facts and does not label publishing approved',()=>{
  assert.deepEqual(changes({date:'2027-03-20',note:'Old'},{date:'2027-03-21',note:'New'}),['race date','race details']);
  assert.deepEqual(changes({date:'2027-03-20',reviewed:'2026-10-01'},{date:'2027-03-20',reviewed:'2026-10-02'}),[]);
  assert.equal(publicHttps('https://racedaycompare.company/'),true);
  for(const bad of ['javascript:alert(1)','http://example.com','https://localhost','https://127.0.0.1/source','https://user:secret@example.com','https://x.internal/p'])assert.equal(publicHttps(bad),false,bad);
  assert.match(reviewCategory('organiser',false),/On hold/);
  assert.match(reviewCategory('debrief',true),/unverified/);
});
test('workbench canonicals, guide index, evidence URLs, and intentional no-network app',()=>{
  const html=read('planning/weekend/index.html');
  assert.match(html,/rel="canonical" href="https:\/\/www\.racedaycompare\.company\/planning\/weekend\//);
  assert.match(read('planning/index.html'),/href="\/planning\/weekend\//);
  assert.equal((read('sitemap.xml').match(/<loc>https:\/\/www\.racedaycompare\.company\/planning\/weekend\/<\/loc>/g)||[]).length,1);
  assert.deepEqual(JSON.parse(html.match(/<script type="application\/json" id="workbench-data">([\s\S]+?)<\/script>/)[1]),data);
  for(const [id,url] of Object.entries(data.sources))assert.equal(new URL(url).protocol,'https:',id);
  for(const e of data.events)if(e.slug)assert.ok(fs.existsSync(path.join(home,'races',e.slug,'index.html')),e.slug);
  assert.doesNotMatch(read('planning/weekend/workbench.js'),/\bfetch\s*\(|\bXMLHttpRequest\b|sendBeacon\s*\(/);
  assert.match(html,/These are local drafts, never public reviews or submissions/);
});
test('monthly CSV evidence queue is ranged by caller, validates origin and emits manual decisions',()=>{
  assert.deepEqual(parseCSV('Title,Description\r\n"a, here","b ""quoted"""\r\n'),[['Title','Description'],['a, here','b "quoted"']]);
  const src=[
    'Top pages,Clicks,Impressions,CTR,Position',
    'https://www.racedaycompare.company/races/choice,1,160,0.6%,12',
    'https://www.racedaycompare.company/races/choice/?ref=old,0,5,0%,14',
    'https://www.racedaycompare.company/guides/one/,1,"1,000",0.1%,17',
    'https://notwww.racedaycompare.company/guides/sneak/,0,120000,0%,1',
    'https://www.racedaycompare.company/no-data/,0,0,0%,'
  ].join('\n');
  const out=queue(src);
  assert.equal(out.length,2);
  assert.equal(out[0].status,'Improve page or search snippet');
  assert.equal(out[0].impressions,1000);
  assert.equal(out[1].status,'Review duplicate URLs');
  assert.equal(out[1].variants.length,2);
});
