'use strict';
// Overlay after profile/map builds. Never reassign or delete an edition URL.
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..','app');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>{const dst=path.join(root,p);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,s);};
const json=p=>JSON.parse(read('data/'+p));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const site='https://www.racedaycompare.company';
const date=process.argv.at(2)||new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
if (!/^\d{4}-\d\d-\d\d$/.test(date)||Number.isNaN(Date.parse(date))) throw Error('Expected an ISO build date');
const display=x=>new Date(x+'T12:00:00Z').toLocaleDateString('en-GB',{dateStyle:'long',timeZone:'UTC'});
const evidence=json('planning-guides.json');
const updates=json('verified-updates.json');
const directory=fs.readdirSync(path.join(root,'data')).filter(x=>/^race-expansion(?:-\d+)?\.json$/.test(x)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
const races=[...json('races.json'),...directory.flatMap(json)].map(r=>{
  const u=updates[r.slug];
  return {...r,...u,checkedAt:u?.checkedAt||(u?'2026-11-16':r.checkedAt||null)};
});
const bySlug=new Map(races.map(r=>[r.slug,r]));
if (bySlug.size!==races.length || races.some(x=>!/^[-a-z0-9]+$/.test(x.slug))) throw Error('Invalid or repeated race slug');
const profile=slug=>'/races/'+slug+'/';
const unknown='Not confirmed';
const normal=(value)=>String(value||'').trim()||unknown;
function dateEnd(r){
  const clean=String(r.date||'').trim();
  const re=/^(?:(\d{1,2})\s*[-–]\s*)?(\d{1,2}) ([A-Za-z]+) (20\d\d)$/;
  const match=clean.match(re);
  if (match) {
    const t=Date.parse(match[2]+' '+match[3]+' '+match[4]+' 12:00:00 GMT');
    if (Number.isFinite(t)) return new Date(t).toISOString().slice(0,10);
  }
  const range=clean.match(/^\d{1,2} [A-Za-z]+\s*[-–]\s*(\d{1,2}) ([A-Za-z]+) (20\d\d)$/);
  if (range) {
    const t=Date.parse(range[1]+' '+range[2]+' '+range[3]+' 12:00:00 GMT');
    if (Number.isFinite(t)) return new Date(t).toISOString().slice(0,10);
  }
  // Don't archive on a start date alone when source wording suggests a multi-day event.
  if (/[-–]| to |weekend/i.test(clean)) return null;
  return /^\d{4}-\d\d-\d\d$/.test(r.dateISO||'')?r.dateISO:null;
}
const past=races.filter(r=>dateEnd(r) && dateEnd(r)<date).sort((a,b)=>dateEnd(b).localeCompare(dateEnd(a)));
const pastSlugs=new Set(past.map(r=>r.slug));
const link=(url,name,organiser=false)=>'<a href="'+esc(url)+'"'+(organiser?' data-organiser rel="noreferrer"':'')+'>'+esc(name)+'</a>';
const list=rows=>'<dl>'+rows.map(([key,value])=>'<dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl>';
const cards=(rows,fn)=>'<div class="cards">'+rows.map(fn).join('')+'</div>';
const rowLink=r=>{
  if(r.slug&&!bySlug.has(r.slug)) throw Error('Broken guide slug '+r.slug);
  return (r.slug?link(profile(r.slug),'Exact race edition')+' · ':'')+link(r.source,'Official source',true);
};
const guideDefs=[
  ['london-5ks-by-train','London 5Ks you can reach by train'],
  ['flat-half-marathons','Flat UK half marathons compared'],
  ['first-50k-ultras','First 50K trail ultra: five options'],
  ['race-to-the-stones-formats','Race to the Stones: choose your format'],
  ['race-cutoff-calculator','Race cut-off pace calculator']
];
const guideURL=slug=>'/guides/'+slug+'/';
function table(head,rows,caption){
  return '<div class="table-wrap" tabindex="0"><table><caption>'+esc(caption)+'</caption><thead><tr>'+head.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((c,i)=>i===0?'<th scope="row">'+c+'</th>':'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function page(url,title,summary,body,noindex=false){
  return '<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | Race Fieldnotes</title><meta name="description" content="'+esc(summary)+'">'+(noindex?'<meta name="robots" content="noindex,follow">':'')+'<link rel="canonical" href="'+site+url+'"><link rel="stylesheet" href="/planning/planning.css"><script defer src="/planning/tools.js"></script></head><body class="planning"><header>'+link('/','Race Fieldnotes')+link('/races/','All races')+link('/map/','Race map')+link('/planning/','Compare races')+'</header><main><h1>'+esc(title)+'</h1><p class="intro">'+esc(summary)+'</p>'+body+'</main><footer>Independent race planning. Use the organiser’s final race instructions before entering or travelling.</footer></body></html>\n';
}
const stamp='<p class="meta">2027 organiser information reviewed on <time datetime="'+evidence.checkedAt+'">'+display(evidence.checkedAt)+'</time>. Not a live availability check.</p>';
const rail=stamp+'<p class="note">An earliest feasible train depends on your departure station and the timetable for that date. We only give walking minutes where the edition source states them. Check '+link('https://tfl.gov.uk/plan-a-journey/','TfL Journey Planner')+' or '+link('https://www.nationalrail.co.uk/journey-planner/','National Rail')+' close to race day.</p>'+cards(evidence.rail,r=>'<article><h2>'+esc(r.name)+'</h2>'+list([['Edition',r.date],['Distances',r.distance],['Venue',r.place],['Walk or station approach',r.route],['Plan your arrival',r.arrival]])+'<p>'+rowLink(r)+'</p></article>')+'<p>Wimbledon Christmas is not ranked here: '+link(profile('wimbledon-common-trail-5k-10k-christmas-run-december-2027-20271219'),'published directions and start copy need reconciling')+'.</p>';
const half=stamp+'<p class="note">Here, “flat” means at most 60 m of total positive ascent across the full road half marathon. That is our screening threshold, not a certification. Organisers need not use the same elevation measurement method: don’t treat small differences as exact rankings, or infer altitude change from route marketing.</p>'+table(['Race','Edition','Organiser ascent','What to check'],evidence.half.filter(r=>r.ascent>0&&r.ascent<=60).sort((a,b)=>a.ascent-b.ascent).map(r=>[esc(r.name)+'<br>'+rowLink(r),esc(r.date),r.ascent+' m',esc(r.note)]),'2027 half-marathon routes with a comparable stated ascent metric');
const ultra=stamp+'<p class="note">These are five route options, not a difficulty league table. The two Race to the Stones 50K routes are different legs, and the Cotswolds organiser calls the course 50K but places the finish at 51 km in its checkpoint table.</p>'+cards(evidence.ultra,r=>'<article><h2>'+esc(r.name)+'</h2>'+list([['Edition',r.date],['Distance',r.distance],['Climbing',r.ascent],['Surface',r.surface],['Cut-off',r.cutoff],['Mandatory kit or evidence gap',r.kit]])+'<p>'+rowLink(r)+'</p></article>')+'<p>'+link(guideURL('race-cutoff-calculator'),'Work out the elapsed pace for each checkpoint')+' rather than comparing only finish deadlines.</p>';
const stones=stamp+'<p class="note">10–11 July 2027. The overview’s 25+ hour headline does not name a format; the route guide gives 30+ hours for the nonstop 100 km. Confirm the final wave and checkpoint deadlines with Threshold before booking transport.</p>'+cards(evidence.stones,r=>'<article><h2>'+esc(r.name)+'</h2>'+list([['Edition dates',r.date],['Climb',r.ascent],['Route',r.route],['Timing and uncertainty',r.timing],['Support and travel',r.support]])+'</article>')+'<p>'+link(profile('race-to-the-stones'),'Race to the Stones profile')+' · '+link(evidence.ultra.at(-1).source,'Threshold route guide',true)+' · '+link('https://www.thresholdtrailseries.com/race-to-the-stones/','Threshold 2027 overview',true)+'</p>';
const cutoff='<form id="pace-calculator"><div class="controls"><label>Distance <input name="distance" required type="number" min="0.01" max="1000" step="any" value="50"></label><label>Distance unit <select name="unit"><option value="km">Kilometres</option><option value="mi">Miles</option></select></label><label>Hours allowed <input name="hours" required type="number" min="0" max="336" value="9"></label><label>Additional minutes <input name="minutes" required type="number" min="0" max="59" value="0"></label><label>Expected stop minutes <input name="stop" required type="number" min="0" max="20160" value="0"></label></div><button type="submit">Calculate pace</button><output id="pace-result" aria-live="polite"></output></form><noscript><p>Elapsed minutes divided by distance gives minutes per kilometre or mile. Subtract expected stop minutes before dividing to estimate moving pace.</p></noscript><h2>Why one finish target is not enough</h2><p>A 50 km race with a nine-hour finish deadline permits 10:48 per km on average. An example 20 km checkpoint closing at three elapsed hours requires 9:00 per km. Spend 15 minutes stopped before that checkpoint and your moving average must be 8:15 per km.</p><p class="note">This is an illustrative checkpoint, not an organiser deadline. Use your own wave’s clock, check whether you must arrive or leave before the checkpoint closes, and leave margin for terrain, queues and delays.</p><p>'+link(guideURL('first-50k-ultras'),'Compare actual 50K route cut-offs')+'</p>';
const guideBodies=[rail,half,ultra,stones,cutoff];
const guideIntros=[
  'Three 2027 London races with organiser-backed rail and start logistics, and clear gaps where no dependable journey time is published.',
  'Compare the organiser-published climb figure for three 2027 road half marathons. Wrong-distance climb figures and missing figures are not included.',
  'Choose between five 50K-class trail routes using climbing, surface, time limits and equipment rules.',
  'Compare the four 2027 Ridgeway formats before you commit to a start, finish or overnight package.',
  'Find your maximum average elapsed and moving pace for the finish or any individual checkpoint.'
];
for(const [i,[slug,title]] of guideDefs.entries())write('guides/'+slug+'/index.html',page(guideURL(slug),title,guideIntros[i],guideBodies[i]));
const guideList='<ul>'+guideDefs.map(([id,title])=>'<li>'+link(guideURL(id),title)+'</li>').join('')+'</ul>';
const controls=[1,2,3].map(n=>'<label>Race '+n+(n===3?' (optional)':'')+' <select name="race'+n+'"><option value="">Choose an edition</option></select></label>').join('');
const compare='<p>Choose two or three exact editions. Missing data stays unknown. Entries, transport and cut-offs can change after review.</p><form id="race-compare">'+controls+'<button disabled type="submit">Compare selected editions</button></form><div class="table-wrap" id="compare-results" aria-live="polite"></div><noscript><p>JavaScript is needed for the live selector. The editorial comparisons are available below.</p></noscript><p><a href="/planning/weekend/">Plan a race weekend: costs, calendars, routes and private notes</a></p><h2>Race planning guides</h2>'+guideList+'<details><summary>Optional activity counts on this device</summary><p>Off by default. If enabled, only completed comparisons and organiser link taps are counted in this browser. We don’t send these counts anywhere. Turning this off clears them.</p><label><input type="checkbox" id="local-counts"> Enable local activity counts</label><p id="count-summary" role="status">Not recording activity on this device.</p></details><p>'+link('/races/archive/','Past editions archive')+'</p>';
write('planning/index.html',page('/planning/','Compare UK races','See distance, published ascent, surface, travel and cut-off in the same order for every race.',compare));
const sources=races.map(r=>{
  const source=r.researchSource||r.source;
  if (new URL(source).protocol!=='https:'||new URL(r.source).protocol!=='https:') throw Error('Untrusted race source '+r.slug);
  return {slug:r.slug,name:r.name,date:normal(r.date),distance:normal(r.distance),elevation:normal(r.elevation),surface:r.type==='road'?'Road / park paths':r.type==='trail'?'Trail / mixed':unknown,transport:normal(r.transport),cutoff:normal(r.cutoff),checkedAt:r.checkedAt?display(r.checkedAt):'Not recorded',source,organiser:r.source,archived:pastSlugs.has(r.slug)};
});
write('planning/catalogue.json',JSON.stringify(sources)+'\n');
const paths=new Map();
function addGuide(slugs,id){
  if(!paths.has(id))paths.set(id,[]);
  const list=paths.get(id);
  for(const slug of slugs)if(slug&&!list.includes(slug))list.push(slug);
}
addGuide(evidence.rail.map(r=>r.slug).concat('wimbledon-common-trail-5k-10k-christmas-run-december-2027-20271219'),'london-5ks-by-train');
addGuide(evidence.half.map(r=>r.slug),'flat-half-marathons');
addGuide(evidence.ultra.map(r=>r.slug),'first-50k-ultras');
addGuide(['race-to-the-stones'],'race-to-the-stones-formats');
addGuide(evidence.ultra.map(r=>r.slug),'race-cutoff-calculator');
const tag=(name,value)=>'<!-- GROWTH:'+name+' -->'+value+'<!-- /GROWTH:'+name+' -->';
const untag=(html,name)=>html.replace(new RegExp('<!-- GROWTH:'+name+' -->[\\s\\S]*?<!-- /GROWTH:'+name+' -->','g'),'');
for(const r of races){
  const file='races/'+r.slug+'/index.html';
  let html=untag(untag(read(file),'facts'),'style');
  const profileGuides=guideDefs.filter(([k])=>paths.get(k)?.includes(r.slug));
  const when=r.checkedAt?'Recorded source review: '+display(r.checkedAt)+'.':'Field-level source review date not recorded.';
  const period=r.date?('Edition: '+r.date+'.'):'Edition date not confirmed.';
  const status=pastSlugs.has(r.slug)?'<b>Past edition</b>':'';
  const links=[link('/planning/?race='+r.slug,'Compare this race'),...profileGuides.map(([id,title])=>link(guideURL(id),title)),...(pastSlugs.has(r.slug)?[link('/races/archive/','Past editions archive')]:[])].join(' · ');
  const block='<div class="race-planning-link">'+status+'<span>'+esc(period+' '+when+' Timings and directions can change; use the organiser’s final instructions.')+'</span><br>'+links+'</div>';
  const marker=/<section class="facts"[^>]*>/;
  if(!marker.test(html))throw Error('Missing fact panel '+r.slug);
  html=html.replace(marker,m=>tag('facts',block)+m).replace('</head>',tag('style','<link rel="stylesheet" href="/planning/planning.css"><script defer src="/planning/tools.js"></script>')+'</head>');
  html=html.replace(/<a class="source"(?![^>]*data-organiser)/,'<a class="source" data-organiser');
  write(file,html);
}
const nav='<p>'+link('/planning/','Compare races and see the planning guides')+' · '+link('/races/archive/','Past editions archive')+'</p>';
for(const [file, marker] of [['index.html','</header>'],['races/index.html','</header>']]){
  const html=untag(read(file),'nav');
  if(!html.includes(marker))throw Error('No directory nav anchor '+file);
  write(file,html.replace(marker,tag('nav',nav)+marker));
}
const archive='<p>Confirmed dates before '+esc(display(date))+' are grouped here. An archived URL still opens the same historical race profile; it is not reused for a different edition.</p><ul>'+past.map(r=>'<li>'+link(profile(r.slug),r.name)+' · '+esc(r.date)+'</li>').join('')+'</ul>';
write('races/archive/index.html',page('/races/archive/','Past race editions','Look up completed editions without confusing them with upcoming entries.',archive,true));
// Sitemaps are single-source and contain only canonical URLs. Past profiles are linked from the archive.
const existing=new Map([...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?(?:<priority>[^<]+<\/priority>)?<\/url>/g)].map(m=>[m[1],m[2]]));
const seenEdition=new Set();
const preferred=new Map();
for(const r of races){
  const key=r.source.replace(/^https?:\/\/(www\.)?/i,'').replace(/[?#].*$/,'').replace(/\/$/,'')+'|'+(r.dateISO||r.date||'');
  if(!seenEdition.has(key)){seenEdition.add(key);preferred.set(r.slug,true);}
}
const sitemap=(entries)=>'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Array.from(new Map(entries),([url,last])=>'<url><loc>'+esc(url)+'</loc>'+(last?'<lastmod>'+esc(last)+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>\n';
const allRaces=races.filter(r=>!pastSlugs.has(r.slug)&&preferred.has(r.slug)).map(r=>[site+profile(r.slug),updates[r.slug]?.checkedAt||existing.get(site+profile(r.slug))]);
const previousGuides=[...fs.readdirSync(path.join(root,'guides'))].filter(d=>fs.existsSync(path.join(root,'guides',d,'index.html')));
const planGuides=previousGuides.map(g=>[site+guideURL(g),guideDefs.some(([id])=>id===g)?evidence.checkedAt:existing.get(site+guideURL(g))]);
const weekendPage=fs.existsSync(path.join(root,'planning','weekend','index.html'))?[['/planning/weekend/',undefined]]:[];
write('sitemap.xml',sitemap([['/',date],['/races/',date],['/map/',date],['/planning/',evidence.checkedAt]].concat(weekendPage).map(([suffix,x])=>[site+suffix,x]).concat(allRaces,planGuides)));
write('guides-sitemap.xml',sitemap(planGuides));
console.log('Planning layer: '+races.length+' profiles, '+guideDefs.length+' expanded guides, '+past.length+' archived editions; '+(races.length-preferred.size)+' source/date duplicates omitted from the sitemap.');
