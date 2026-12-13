'use strict';
const fs=require('node:fs');
const canonical='www.racedaycompare.company';
function parseCSV(text){
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){
      if(quoted&&text[i+1]==='"'){cell+='"';i++;}
      else if(quoted||cell==='')quoted=!quoted;
      else cell+=c;
    }else if(!quoted&&c===','){row.push(cell);cell='';}
    else if(!quoted&&(c==='\n'||c==='\r')){
      if(c==='\r'&&text[i+1]==='\n')i++;
      row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell='';
    }else cell+=c;
  }
  if(quoted)throw Error('CSV ends inside a quoted cell.');
  row.push(cell);if(row.some(Boolean))rows.push(row);
  return rows;
}
function number(value){
  if(value==null||String(value).trim()==='')return NaN;
  return Number(String(value).replace(/,/g,'').replace(/%$/,'').trim());
}
function queue(csv){
  const [head,...records]=parseCSV(csv.replace(/^\uFEFF/,''));
  if(!head)throw Error('Empty Search Console CSV.');
  const h=head.map(x=>x.toLowerCase().trim());
  let indexes=[['page','top pages','pages'],['clicks'],['impressions'],['position','average position']].map(names=>h.findIndex(x=>names.includes(x)));
  if(indexes.includes(-1))throw Error('Use Search Console Pages CSV with Page, Clicks, Impressions and Position.');
  const groups=new Map();
  const seen=new Set();
  for(const row of records){
    const [page,c,i,p]=indexes.map(j=>row[j]);
    let url;try{url=new URL(page);}catch{continue;}
    if(url.protocol!=='https:'||url.hostname!==canonical||url.username||url.password)continue;
    if(seen.has(url.href))continue;seen.add(url.href);
    const clicks=number(c),impressions=number(i),position=number(p);
    if(![clicks,impressions,position].every(Number.isFinite)||clicks<0||impressions<=0||clicks>impressions||position<=0)continue;
    const key=url.origin+url.pathname.replace(/\/?$/,'/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({url:url.href,clicks,impressions,position});
  }
  const results=[];
  for(const [url,variants] of groups){
    const totalImpressions=variants.reduce((s,v)=>s+v.impressions,0);
    const totalClicks=variants.reduce((s,v)=>s+v.clicks,0);
    const position=variants.reduce((s,v)=>s+v.position*v.impressions,0)/totalImpressions;
    const ctr=totalClicks/totalImpressions;
    const status=variants.length>1?'Review duplicate URLs':totalImpressions>=100&&position<=25&&ctr<.015?'Improve page or search snippet':totalImpressions>=100&&position>25?'Review search intent and links':'Monitor; no change yet';
    results.push({url,variants:variants.map(x=>x.url),clicks:totalClicks,impressions:totalImpressions,position:Number(position.toFixed(2)),ctrPercent:Number((ctr*100).toFixed(2)),status});
  }
  return results.sort((a,b)=>b.impressions-a.impressions||a.url.localeCompare(b.url));
}
if(require.main===module){
  const input=process.argv[2];
  if(!input){console.error('Usage: node scripts/search-console-queue.js local-search-console-pages.csv');process.exitCode=64;}
  else {
    try{const items=queue(fs.readFileSync(input,'utf8'));console.log(JSON.stringify({kind:'Manual review only; no URL changes',count:items.length,items},null,2));}
    catch(e){console.error(e.message);process.exitCode=65;}
  }
}
module.exports={parseCSV,queue};
