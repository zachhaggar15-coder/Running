(function () {
  'use strict';
  const unitKm = unit => unit === 'mi' ? 1.609344 : 1;
  function pace(distance, unit, hours, minutes, stop = 0) {
    const nums = [distance, hours, minutes, stop].map(Number);
    const [d,h,m,s] = nums;
    if (nums.some(x => !Number.isFinite(x)) || !['km','mi'].includes(unit) || d <= 0 || d > 1000 || h < 0 || h > 336 || !Number.isInteger(h) || m < 0 || m > 59 || !Number.isInteger(m) || s < 0 || s >= h * 60 + m) return null;
    return { elapsed: (h * 60 + m) / (d * unitKm(unit)), moving: (h * 60 + m - s) / (d * unitKm(unit)) };
  }
  function paceLabel(value, unit) {
    const seconds = Math.floor(value * unitKm(unit) * 60 + 1e-9);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0') + ' / ' + unit;
  }
  const types = new Set(['comparison_completed','organiser_click']);
  if (typeof module === 'object') module.exports = { pace, paceLabel };
  if (typeof document === 'undefined') return;

  // A deliberately local, opt-in counter. No cookies, user IDs, telemetry or network upload.
  const key = 'race-fieldnotes-local-counts-v1';
  function read() {
    try {
      const state = JSON.parse(localStorage.getItem(key));
      if (state?.enabled === true && types.size === Object.keys(state.counts ?? {}).length &&
          [...types].every(x => Number.isSafeInteger(state.counts[x]) && state.counts[x] >= 0)) return state;
    } catch { /* private storage may be unavailable */ }
    return null;
  }
  function write(value) {
    try {
      if (value) localStorage.setItem(key,JSON.stringify(value));
      else localStorage.removeItem(key);
      return true;
    } catch { return false; }
  }
  function count(type) {
    const state = read();
    if (!state || !types.has(type)) return;
    state.counts[type] += 1;
    if (write(state)) refreshCounts();
  }
  function refreshCounts() {
    const toggle = document.getElementById('local-counts');
    if (!toggle) return;
    const state = read();
    toggle.checked = !!state;
    document.getElementById('count-summary').textContent = state
      ? 'Completed comparisons: ' + state.counts.comparison_completed + ' · Organiser links opened: ' + state.counts.organiser_click
      : 'Not recording activity on this device.';
  }
  const counts = document.getElementById('local-counts');
  if (counts) {
    refreshCounts();
    counts.addEventListener('change', () => {
      const state = counts.checked ? { enabled:true, counts:{ comparison_completed:0, organiser_click:0 } } : null;
      if (write(state)) refreshCounts();
      else {
        counts.checked = !!read();
        document.getElementById('count-summary').textContent = 'This browser did not allow local storage.';
      }
    });
  }
  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('a[data-organiser]')) count('organiser_click');
  });

  const calculator = document.getElementById('pace-calculator');
  if (calculator) {
    calculator.addEventListener('submit', e => {
      e.preventDefault();
      const d = new FormData(calculator);
      const result = pace(d.get('distance'),d.get('unit'),d.get('hours'),d.get('minutes'),d.get('stop'));
      const out = document.getElementById('pace-result');
      if (!result) { out.textContent = 'Enter a positive distance and a time longer than your planned stops.'; return; }
      const show = n => paceLabel(n,'km') + ' (' + paceLabel(n,'mi') + ')';
      out.textContent = 'Average elapsed pace at the deadline: ' + show(result.elapsed) + '. With the stops entered, average moving pace: ' + show(result.moving) + '. These are break-even values, not targets with a margin.';
    });
  }

  const form = document.getElementById('race-compare');
  if (!form) return;
  const fields = [...form.querySelectorAll('select')];
  const output = document.getElementById('compare-results');
  const button = form.querySelector('button');
  const dataBySlug = new Map();
  const comparisonRows = [
    ['Edition','date'],['Distance','distance'],['Ascent','elevation'],['Surface','surface'],
    ['Arrival or transport','transport'],['Cut-off','cutoff'],['Evidence date','checkedAt']
  ];
  const add = (parent,tag,copy) => {
    const element = document.createElement(tag);
    if (copy) element.textContent = copy;
    parent.append(element);
    return element;
  };
  async function init() {
    try {
      const response = await fetch('/planning/catalogue.json',{credentials:'omit'});
      if (!response.ok) throw Error('Missing catalogue');
      const rows = await response.json();
      for (const row of [...rows].sort((a,b) => a.name.localeCompare(b.name,'en-GB'))) {
        dataBySlug.set(row.slug,row);
        for (const field of fields) {
          const option = add(field,'option',row.name + ' · ' + row.date);
          option.value = row.slug;
        }
      }
      const initial = new URLSearchParams(location.search).get('race');
      if (initial && dataBySlug.has(initial)) fields[0].value = initial;
      button.disabled = false;
    } catch {
      output.textContent = 'Comparison data is unavailable. Use the race directory or one of the editorial guides.';
    }
  }
  form.addEventListener('submit',event => {
    event.preventDefault();
    const selected = [...new Set(fields.map(x => x.value).filter(x => dataBySlug.has(x)))].map(x => dataBySlug.get(x));
    output.replaceChildren();
    if (selected.length < 2) {
      add(output,'p','Choose at least two different race editions.');
      return;
    }
    const table = add(output,'table');
    add(table,'caption','Race comparison: unknown fields are not ranked or inferred');
    const head = add(add(table,'thead'),'tr');
    add(head,'th','Field').scope = 'col';
    for (const race of selected) add(head,'th',race.name).scope = 'col';
    const body = add(table,'tbody');
    for (const [label,key] of comparisonRows) {
      const tr = add(body,'tr');
      add(tr,'th',label).scope = 'row';
      for (const race of selected) add(tr,'td',race[key]);
    }
    const links = add(body,'tr');
    add(links,'th','Evidence and profile').scope = 'row';
    for (const race of selected) {
      const td = add(links,'td');
      add(td,'a','Race profile').href = '/races/' + encodeURIComponent(race.slug) + '/';
      add(td,'br');
      const organiser = add(td,'a','Organiser details');
      organiser.href = race.source;
      organiser.dataset.organiser = '';
      organiser.rel = 'noreferrer';
    }
    count('comparison_completed');
  });
  init();
})();
