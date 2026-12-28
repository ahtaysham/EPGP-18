/* Shared "Upcoming events" section: members add events and edit or delete their own */
(() => {
  const URL_ = 'https://wkouqhuxuvifkobtzgak.supabase.co', PK = 'sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg';
  const preview = new URLSearchParams(location.search).has('as');
  const session = () => { try { return JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)))); } catch { return null; } };
  const api = (path, method = 'GET', body) => {
    const s = session();
    return fetch(`${URL_}/rest/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { apikey: PK, Authorization: `Bearer ${s?.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' } }).catch(() => null);
  };
  const el = (parent, tag, text = '', css = '') => { const n = document.createElement(tag); n.textContent = text; n.style.cssText = css; parent.append(n); return n; };
  const BTN = 'display:inline-block;margin:8px 8px 0 0;padding:10px 16px;border:0;border-radius:10px;background:#101b35;color:#fff;font:700 .85rem system-ui;cursor:pointer;text-decoration:none';
  const INPUT = 'display:block;width:100%;box-sizing:border-box;margin:4px 0 8px;padding:10px;font:16px system-ui;border:1px solid #ccd3e0;border-radius:10px;background:#fff;color:#17233d';
  const box = document.createElement('section');
  box.setAttribute('aria-label', 'Upcoming events');
  box.style.cssText = 'margin:0 0 18px;padding:16px;border-radius:16px;background:#fff;color:#17233d;border:1px solid #d5a84f;overflow-wrap:anywhere';
  let admin = false;

  function form(row, host) {
    host.replaceChildren();
    const f = el(host, 'form', '', 'margin-top:10px'), inputs = {};
    [['title', 'Event title', 'input'], ['event_when', 'When and where', 'input'], ['details', 'Details', 'textarea'], ['link', 'Link, e.g. a form (https://)', 'input'], ['show_until', 'Event date (shown until then)', 'input']].forEach(([k, label, tag]) => {
      const l = el(f, 'label', label, 'display:block;font:700 .8rem system-ui'), i = el(l, tag, '', INPUT);
      if (k === 'show_until') { i.type = 'date'; i.required = true; i.min = new Date().toLocaleDateString('en-CA'); }
      if (k === 'title') { i.required = true; i.minLength = 3; i.maxLength = 150; }
      if (k === 'details') { i.rows = 3; i.maxLength = 1000; }
      if (k === 'event_when') i.maxLength = 100;
      i.value = row?.[k] || '';
      inputs[k] = i;
    });
    el(f, 'button', row ? 'Save changes' : 'Publish event', BTN);
    const cancel = el(f, 'button', 'Cancel', BTN); cancel.type = 'button'; cancel.onclick = () => host.replaceChildren();
    const msg = el(f, 'p'); msg.setAttribute('role', 'status');
    f.onsubmit = async e => {
      e.preventDefault(); e.stopPropagation();
      if (preview) { msg.textContent = 'Preview only. Nothing was changed.'; return; }
      const body = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value.trim() || null]));
      const res = await api(row ? `epgp_events?id=eq.${row.id}` : 'epgp_events', row ? 'PATCH' : 'POST', body);
      if (!res?.ok || !(await res.json()).length) { msg.textContent = 'Not saved. Check the fields; links must start with https://'; return; }
      load();
    };
  }

  async function load(tries = 0) {
    const s = session(), today = new Date().toLocaleDateString('en-CA');
    const res = s && await api(`epgp_events?select=*&show_until=gte.${today}&order=show_until`);
    const hero = document.querySelector('.hero');
    if (!res?.ok || !hero) { if (tries < 10) setTimeout(() => load(tries + 1), 3000); return; }
    const rows = await res.json();
    box.replaceChildren();
    el(box, 'h3', '📣 Upcoming events', 'margin:0 0 8px');
    if (!rows.length) el(box, 'div', 'No upcoming events yet.');
    let host;
    rows.forEach(r => {
      const item = el(box, 'div', '', 'margin-top:12px;padding-top:10px;border-top:1px solid #e7ebf3');
      el(item, 'b', r.title);
      if (r.event_when) el(item, 'div', '🗓️ ' + r.event_when, 'margin:4px 0');
      if (r.details) el(item, 'div', r.details, 'font-size:.9rem;line-height:1.5');
      if (r.link?.startsWith('https://')) { const a = el(item, 'a', 'Open link', BTN); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; }
      if (preview || !(admin || r.owner === s.user.id)) return;
      const edit = el(item, 'button', 'Edit', BTN), del = el(item, 'button', 'Delete', BTN + ';background:#8c2020');
      edit.type = del.type = 'button';
      edit.onclick = () => form(r, host);
      del.onclick = async () => {
        if (del.textContent === 'Delete') { del.textContent = 'Tap again to delete'; return; }
        const out = await api(`epgp_events?id=eq.${r.id}`, 'DELETE');
        if (!out?.ok || !(await out.json()).length) { del.textContent = 'Could not delete'; return; }
        load();
      };
    });
    const add = el(box, 'button', '＋ Create event', BTN);
    add.type = 'button';
    host = el(box, 'div');
    add.onclick = () => form(null, host);
    el(box, 'div', 'Events are visible to EPGP-18, EPGP-19 and approved alumni.', 'font-size:.75rem;margin-top:8px;color:#71809a');
    hero.after(box);
    // EPGP-19 dashboard notices: place directly after Upcoming events and before dashboard stats.
    if (/\/epgp19\.html$/.test(location.pathname)) {
      let notices = document.getElementById('epgp19DashboardNotices');
      if (!notices) {
        notices = document.createElement('section');
        notices.id = 'epgp19DashboardNotices';
        notices.setAttribute('aria-label', 'EPGP-19 notifications');
        notices.style.cssText = 'margin:0 0 18px;padding:16px;border-radius:16px;background:#fff;color:#17233d;border:1px solid #d5a84f;overflow-wrap:anywhere';
        const heading = document.createElement('h3');
        heading.textContent = '🔔 EPGP-19 Notifications';
        heading.style.cssText = 'margin:0 0 12px;font-size:1rem';
        notices.append(heading);
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px';
        const data = [
          ['📅','Quarter I calendar published','All 28 course sessions and 4 buffer slots from the updated Section A schedule are available.','Schedule update · 28 Dec 2026'],
          ['⏰','Weekend session timings','Morning: 9:00 AM–11:45 AM. Afternoon: 12:15 PM–3:00 PM.','Academic reminder'],
          ['⚠️','Buffer slots may be scheduled','Buffer slots are reserved for additional platform sessions. Any scheduled classes or changes will be communicated by email.','Important · Please check updates'],
          ['🎉','Happy New Year 2027','Wishing all EPGP-19 participants a successful and rewarding year ahead.','Batch announcement']
        ];
        data.forEach(([icon,title,body,meta]) => {
          const item=document.createElement('article');
          item.style.cssText='display:flex;gap:9px;padding:11px;border:1px solid #e7ebf3;border-radius:11px;background:#fffdf7;min-width:0';
          const symbol=document.createElement('span'); symbol.textContent=icon; symbol.style.fontSize='1.15rem';
          const copy=document.createElement('div'); copy.style.minWidth='0';
          const strong=document.createElement('strong'); strong.textContent=title; strong.style.cssText='display:block;font-size:.85rem';
          const p=document.createElement('p'); p.textContent=body; p.style.cssText='font-size:.78rem;line-height:1.45;margin:5px 0;color:#52617a';
          const small=document.createElement('small'); small.textContent=meta; small.style.cssText='font-size:.68rem;color:#71809a';
          copy.append(strong,p,small); item.append(symbol,copy); grid.append(item);
        });
        notices.append(grid);
        const style=document.createElement('style');
        style.textContent='@media(max-width:600px){#epgp19DashboardNotices>div{grid-template-columns:1fr!important}}';
        notices.append(style);
      }
      box.after(notices);
    }
  }

  (async () => {
    const res = session() && await api(`app_admins?select=user_id&user_id=eq.${session().user?.id}`);
    admin = !!(res?.ok && (await res.json()).length);
    load();
  })();
})();
