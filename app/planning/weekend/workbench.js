(function () {
  'use strict';
  const day = 86400000;
  const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
  function epoch(value) {
    if (!dayPattern.test(value||'')) return null;
    const n=Date.parse(value+'T00:00:00Z');
    return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:null;
  }
  function weeksBetween(from,to) {
    const start=epoch(from),end=epoch(to);
    if(start===null||end===null||end<start)return null;
    const n=(end-start)/day;
    return [Math.floor(n/7),n%7];
  }
  function pounds(values) {
    let total=0;
    for (const v of values) {
      if (!/^(?:\d{1,6}(?:\.\d{0,2})?|\.\d{1,2})$/.test(String(v))) return null;
      const n=Number(v);
      if (n>100000) return null;
      total+=Math.round(n*100);
    }
    return total/100;
  }
  const icsText=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  const token=s=>String(s).replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,100);
  function foldIcs(line) {
    const encoder=new TextEncoder();
    let part='',bytes=0; const result=[];
    for(const ch of line){
      const width=encoder.encode(ch).length;
      if(bytes+width>75){result.push(part);part=' ';bytes=1;}
      part+=ch;bytes+=width;
    }
    result.push(part);
    return result.join('\r\n');
  }
  function calendar(items,now=new Date()) {
    const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Race Fieldnotes//Weekend Workbench//EN','CALSCALE:GREGORIAN'];
    for(const item of items){
      const first=epoch(item.date),last=epoch(item.last||item.date);
      if(first===null||last===null||last<first)continue;
      const start=new Date(first).toISOString().slice(0,10).replace(/-/g,'');
      const end=new Date(last+day).toISOString().slice(0,10).replace(/-/g,'');
      rows.push('BEGIN:VEVENT','UID:'+token(item.id)+'-'+start+'@racedaycompare.company','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+icsText(item.name),'DESCRIPTION:'+icsText(item.note||'Check the organiser’s exact timings.'),'END:VEVENT');
    }
    rows.push('END:VCALENDAR');
    return rows.map(foldIcs).join('\r\n')+'\r\n';
  }
  function gaps(points) {
    if (!Array.isArray(points)||points.length<2||points[0]!==0||points.length>500) return null;
    if(points.some((p,i)=>!Number.isFinite(p)||p<0||(i&&p<=points[i-1])))return null;
    return points.slice(1).map((p,i)=>Math.round((p-points[i])*1000)/1000);
  }
  function changes(previous,current) {
    return [['date','race date'],['last','last date'],['note','race details'],['source','organiser source']]
      .filter(([key])=>(previous[key]||'')!==(current[key]||'')).map(([,label])=>label);
  }
  function publicHttps(value){
    if (!value) return false;
    try{
      const u=new URL(value);
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&
        !/^\[|^(?:\d+\.){3}\d+$|(?:^|\.)(?:localhost|internal|local)$/.test(u.hostname);
    }catch{return false;}
  }
  function reviewCategory(kind,permission){
    if(kind==='correction')return 'Needs editor verification';
    if(kind==='organiser')return permission?'Permission stated; editor must verify scope':'On hold: publication permission not provided';
    if(kind==='debrief')return 'Reported by a runner; unverified';
    return 'Unknown draft type';
  }
  if(typeof module==='object')module.exports={epoch,weeksBetween,pounds,calendar,gaps,changes,publicHttps,reviewCategory};
  if(typeof document==='undefined')return;

  const $=id=>document.getElementById(id),data=JSON.parse($('workbench-data').textContent);
  const key='race-fieldnotes-weekend-v1';
  const empty=()=>({saved:{},deadlines:[],drafts:[]});
  function get(){
    try{
      const v=JSON.parse(localStorage.getItem(key));
      return v&&typeof v.saved==='object'&&v.saved&&!Array.isArray(v.saved)&&Array.isArray(v.deadlines)&&Array.isArray(v.drafts)?v:empty();
    }catch{return empty();}
  }
  function save(v,id){
    try{localStorage.setItem(key,JSON.stringify(v));return true;}
    catch{$(id).textContent='This browser did not allow local storage. Nothing was saved.';return false;}
  }
  const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/London'}).format(new Date());
  const event=(id)=>data.events.find(r=>r.id===id);
  const note=(id,t)=>{$(id).textContent=t;};
  const field=(id)=>$(id).value;
  const chosen=(id)=>event(field(id));
  const download=(name,value,mime='application/json')=>{
    const url=URL.createObjectURL(new Blob([value],{type:mime}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const localJson=(filename,obj)=>download(filename,JSON.stringify(obj,null,2)+'\n');
  const link=(s,name)=>{const a=document.createElement('a');a.href=s;a.textContent=name;return a;};
  const row=(target,text)=>{
    const li=document.createElement('li');li.textContent=text;$(target).append(li);return li;
  };
  const control=(parent,name,handler)=>{
    const b=document.createElement('button');b.type='button';b.textContent=name;b.addEventListener('click',handler);parent.append(b);
  };
  const handle=(id,fn)=>{const b=$(id);b.addEventListener('click',fn);b.disabled=false;};
  const mark=()=>globalThis.crypto?.randomUUID?.()??'local-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const clean=(id)=>field(id).trim();
  function drawWatch(){
    $('watch-list').replaceChildren();
    const s=get();
    for(const [id,old] of Object.entries(s.saved)){
      const fresh=event(id);
      const diff=fresh?changes(old,fresh):[];
      const text=!fresh?'No longer in the currently reviewed shortlist. Check the organiser.':diff.length?'Published changes: '+diff.join(', ')+'.':'No changes in the reviewed date/source/details snapshot.';
      const li=row('watch-list',(fresh?.name||old?.name||'Saved race')+' — '+text+' ');
      if(fresh){
        li.append(link(data.sources[fresh.source],'Official source'));
        if(diff.length)control(li,'Accept reviewed changes',()=>{const a=get();a.saved[id]={...fresh,reviewed:data.checked};if(save(a,'watch-message'))drawWatch();});
      }
      control(li,'Remove',()=>{const a=get();delete a.saved[id];if(save(a,'watch-message'))drawWatch();});
    }
    if(!Object.keys(s.saved).length)row('watch-list','No races saved.');
  }
  function drawDeadlines(){
    $('deadline-list').replaceChildren();
    const s=get();
    for(const x of [...s.deadlines].sort((a,b)=>a.date.localeCompare(b.date))){
      const li=row('deadline-list',x.date+' · '+x.kind+' · '+(event(x.event)?.name||'Edition no longer listed'));
      control(li,'Remove',()=>{const a=get();a.deadlines=a.deadlines.filter(y=>y.id!==x.id);if(save(a,'deadline-message'))drawDeadlines();});
    }
  }
  function drawDrafts(){
    $('edit-list').replaceChildren();
    for(const x of get().drafts){
      const li=row('edit-list',(event(x.event)?.name||'Edition no longer listed')+' · '+x.kind+' · '+reviewCategory(x.kind,x.permission)+' · '+x.fact+' ');
      if(publicHttps(x.source))li.append(link(x.source,'Draft source'));
      if(x.kind!=='organiser'||x.permission)control(li,x.reviewed?'Mark not checked':'Mark checked privately',()=>{
        const a=get(),v=a.drafts.find(i=>i.id===x.id);
        if(v){v.reviewed=!v.reviewed;if(save(a,'edit-message')){note('edit-message',v.reviewed?'Marked checked in this browser only. Nothing was published.':'Returned to unchecked.');drawDrafts();}}
      });
      if(x.reviewed)li.append(' · Marked checked locally');
      control(li,'Discard',()=>{const a=get();a.drafts=a.drafts.filter(y=>y.id!==x.id);if(save(a,'edit-message'))drawDrafts();});
    }
  }
  handle('watch-save',()=>{
    const chosenRace=chosen('watch-edition'),s=get();
    if(!chosenRace)return;
    if(s.saved[chosenRace.id])return note('watch-message','This edition is already saved. Check published changes below.');
    if(Object.keys(s.saved).length>=40)return note('watch-message','Remove a saved edition before adding another.');
    s.saved[chosenRace.id]={...chosenRace,reviewed:data.checked};
    if(save(s,'watch-message')){note('watch-message','Edition saved to this browser.');drawWatch();}
  });
  handle('watch-refresh',()=>{drawWatch();note('watch-message','Compared against the facts on this page (reviewed '+data.checked+'). No live organiser checks.');});
  handle('deadline-save',()=>{
    const r=chosen('deadline-edition'),d=field('deadline-date'),kind=field('deadline-kind'),state=get();
    if(!r||epoch(d)===null)return note('deadline-message','Choose a valid deadline date.');
    if (state.deadlines.length>=40) return note('deadline-message','Remove a private deadline before adding another.');
    if (state.deadlines.some(x=>x.date===d&&x.event===r.id&&x.kind===kind)) return note('deadline-message','This deadline is already on your list.');
    state.deadlines.push({id:mark(),event:r.id,date:d,kind});
    if(save(state,'deadline-message')){note('deadline-message','Private deadline saved in this browser.');drawDeadlines();}
  });
  handle('deadline-calendar',()=>{
    const list=get().deadlines;
    if(!list.length)return note('deadline-message','Add a private deadline before exporting.');
    download('race-deadlines.ics',calendar(list.map(x=>({id:x.id,date:x.date,name:(event(x.event)?.name||'Race')+' — '+x.kind,note:'User-entered date; verify the organiser’s exact time and conditions.'}))), 'text/calendar;charset=utf-8');
  });
  handle('cost-sum',()=>{
    const total=pounds(['entry','fees','rail','hotel','food','kit','other'].map(id=>field('cost-'+id)||'0'));
    note('cost-total',total===null?'Enter valid non-negative amounts with at most two decimal places.':'Total: '+new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(total));
  });
  handle('calendar-export',()=>{
    const r=chosen('calendar-edition');if(!r)return;
    download('race-'+r.id+'.ics',calendar([r]),'text/calendar;charset=utf-8');
  });
  handle('train-calc',()=>{
    const r=chosen('calendar-edition'),count=r&&weeksBetween(field('train-start'),r.date);
    note('train-result',count?count[0]+' weeks and '+count[1]+' days to '+r.date+'.':'Choose a valid starting date on or before race day.');
  });
  $('train-start').value=today();

  function aidData(){
    const r=data.aid[Number(field('aid-edition'))],pace=Number(field('aid-pace')),segments=r&&gaps(r.positions);
    if(!r||!segments||!Number.isFinite(pace)||pace<1||pace>120)return null;
    return {edition:r.event,date:r.date,unit:r.unit,source:data.sources[r.source],gaps:segments,longestGap:Math.max(...segments),personalPace:pace,minutes:Math.round(Math.max(...segments)*pace),supplies:clean('aid-supply')};
  }
  handle('aid-check',()=>{
    const x=aidData();
    note('aid-result',x?'Longest published leg: '+x.longestGap+' '+x.unit+'; about '+x.minutes+' minutes at the pace entered.':'Enter an elapsed pace between 1 and 120 minutes per selected unit.');
  });
  handle('aid-export',()=>{
    const x=aidData();
    if(!x)return note('aid-result','Enter a valid pace before downloading your worksheet.');
    localJson('my-race-supplies-worksheet.json',x);
  });
  handle('crew-export',()=>{
    const r=chosen('crew-edition'),point=clean('crew-meet');
    if(!r||!point)return note('crew-message','Add a meeting point before exporting.');
    localJson('my-race-meeting-plan.json',{race:r.name,date:r.date,meetingPoint:point,backup:clean('crew-backup'),organiser:data.sources[r.source],status:'Private proposal; verify access and permission independently.'});
    note('crew-message','Private plan downloaded. Nothing was sent.');
  });
  handle('edit-save',()=>{
    const r=chosen('edit-edition'),kind=field('edit-kind'),fact=clean('edit-fact'),source=clean('edit-source'),permission=$('edit-rights').checked,state=get();
    if(!r||!fact)return note('edit-message','Choose a race and describe the issue or observation.');
    if(kind==='correction'&&!publicHttps(source)||source&&!publicHttps(source))return note('edit-message','Add a valid public HTTPS source for this correction, or leave optional source blank on other drafts.');
    if(state.drafts.length>=40)return note('edit-message','Export and remove a draft before adding another.');
    state.drafts.push({id:mark(),event:r.id,kind,fact,source,permission:kind==='organiser'&&permission,reviewed:false,created:today()});
    if(save(state,'edit-message')){$('edit-fact').value='';$('edit-source').value='';$('edit-rights').checked=false;note('edit-message','Private draft saved. Nothing was sent or published.');drawDrafts();}
  });
  handle('edit-export',()=>{
    if(!get().drafts.length)return note('edit-message','Save a draft before exporting the review queue.');
    localJson('private-race-review-queue.json',{privacy:'Private; no item is approved for publication. Runner debriefs are reported impressions.',items:get().drafts.map(x=>({...x,status:reviewCategory(x.kind,x.permission)}))});
  });
  handle('clear-private',()=>{
    try{localStorage.removeItem(key);drawWatch();drawDeadlines();drawDrafts();note('clear-status','Private workbench data cleared from this browser.');}
    catch{note('clear-status','This browser did not allow local storage changes.');}
  });
  drawWatch();drawDeadlines();drawDrafts();
})();
