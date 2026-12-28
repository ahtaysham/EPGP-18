/* Shared "Upcoming events" section: members add events and edit or delete their own */
(() => {
  const URL_ = 'https://wkouqhuxuvifkobtzgak.supabase.co', PK = 'sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg';
  const preview = new URLSearchParams(location.search).has('as');
  // Use this app's known Supabase project key; never borrow a session from another connected project.
  const AUTH_STORAGE_KEY = 'sb-wkouqhuxuvifkobtzgak-auth-token';
  const session = () => {
    try {
      const value = localStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = value ? JSON.parse(value) : null;
      return parsed && typeof parsed === 'object' && parsed.user?.id && parsed.access_token ? parsed : null;
    } catch { return null; }
  };
  const api = (path, method = 'GET', body) => {
    const s = session();
    return fetch(`${URL_}/rest/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { apikey: PK, Authorization: `Bearer ${s?.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' } }).catch(() => null);
  };
  const el = (parent, tag, text = '', css = '') => { const n = document.createElement(tag); n.textContent = text; n.style.cssText = css; parent.append(n); return n; };
  const BTN = 'display:inline-block;margin:8px 8px 0 0;padding:10px 16px;border:0;border-radius:10px;background:#101b35;color:#fff;font:700 .85rem system-ui;cursor:pointer;text-decoration:none';
  const INPUT = 'display:block;width:100%;box-sizing:border-box;margin:4px 0 8px;padding:10px;font:16px system-ui;border:1px solid #ccd3e0;border-radius:10px;background:#fff;color:#17233d';
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const box = document.createElement('section');
  box.setAttribute('aria-label', 'Upcoming events');
  box.className = 'epgp-events-box';
  const styleEventBox = () => {
    const dark = isDark();
    box.style.cssText = dark
      ? 'margin:0 0 18px;padding:16px;border-radius:16px;background:#151f32;color:#e8eef8;border:1px solid #52617a;overflow-wrap:anywhere'
      : 'margin:0 0 18px;padding:16px;border-radius:16px;background:#fff;color:#17233d;border:1px solid #d5a84f;overflow-wrap:anywhere';
    box.style.setProperty('background-color', dark ? '#151f32' : '#fff', 'important');
    box.style.setProperty('color', dark ? '#e8eef8' : '#17233d', 'important');
    box.style.setProperty('border-color', dark ? '#52617a' : '#d5a84f', 'important');
    box.querySelectorAll('h3,b,p,div,label,small').forEach(node => {
      node.style.setProperty('color', dark ? '#e8eef8' : '#17233d', 'important');
    });
    box.querySelectorAll('a,button').forEach(node => {
      node.style.setProperty('color', '#fff', 'important');
    });
    box.querySelectorAll('input,textarea').forEach(node => {
      node.style.setProperty('background', dark ? '#0f1a2c' : '#fff', 'important');
      node.style.setProperty('color', dark ? '#edf3fc' : '#17233d', 'important');
      node.style.setProperty('border-color', dark ? '#40516c' : '#ccd3e0', 'important');
    });
  };
  styleEventBox();
  // Reapply styles whenever the shared theme toggle changes, including after content rerenders.
  const themeObserver = new MutationObserver(() => styleEventBox());
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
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
      const item = el(box, 'div', '', `margin-top:12px;padding-top:10px;border-top:1px solid ${isDark() ? '#34445d' : '#e7ebf3'};color:${isDark() ? '#e8eef8' : '#17233d'}`);
      el(item, 'b', r.title);
      if (r.event_when) el(item, 'div', '🗓️ ' + r.event_when, 'margin:4px 0');
      if (r.details) el(item, 'div', r.details, `font-size:.9rem;line-height:1.5;color:${isDark() ? '#d5deeb' : '#17233d'}`);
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
    el(box, 'div', 'Events are visible to EPGP-18, EPGP-19 and approved alumni.', `font-size:.75rem;margin-top:8px;color:${isDark() ? '#aebbd0' : '#71809a'}`);
    hero.after(box);
    styleEventBox();
    // EPGP-19: show only schedule changes for the signed-in student's section.
    // Detect the EPGP-19 dashboard by its section selector, not by a specific URL.
    // GitHub Pages aliases and nested routes may not end in /epgp19.html.
    if (document.getElementById('sec')) {
      const renderScheduleChanges = async () => {
        const s = session();
        if (!s?.user?.id) return;
        // Prefer the section currently selected on the dashboard; fall back to the saved profile.
        const selectedSection = document.getElementById('sec')?.value?.trim().toUpperCase();
        let section = /^[A-F]$/.test(selectedSection || '') ? selectedSection : '';
        if (!section) {
          const profileRes = await api(`epgp19_profiles?select=section&id=eq.${s.user.id}`);
          if (!profileRes?.ok) return;
          const profiles = await profileRes.json();
          section = String(profiles?.[0]?.section || '').trim().toUpperCase();
        }
        if (!/^[A-F]$/.test(section)) return;
        const historyRes = await api(`epgp19_schedule_change_history?select=id,action,section,course,faculty,old_data,new_data,changed_at&section=eq.${encodeURIComponent(section)}&order=changed_at.desc&limit=12`);
        if (!historyRes?.ok) return;
        const changes = await historyRes.json();
        let notices = document.getElementById('epgp19DashboardNotices');
        if (!notices) {
          notices = document.createElement('section');
          notices.id = 'epgp19DashboardNotices';
          notices.setAttribute('aria-label', 'Section schedule changes');
          notices.className = 'epgp-schedule-notices';
          notices.style.cssText = isDark()
            ? 'margin:0 0 18px;padding:16px;border-radius:16px;background:#151f32;color:#e8eef8;border:1px solid #52617a;overflow-wrap:anywhere'
            : 'margin:0 0 18px;padding:16px;border-radius:16px;background:#fff;color:#17233d;border:1px solid #d5a84f;overflow-wrap:anywhere';
          box.after(notices);
        }
        notices.replaceChildren();
        const heading = document.createElement('h3');
        heading.textContent = `🔔 Schedule changes · Section ${section}`;
        heading.style.cssText = 'margin:0 0 10px;font-size:1rem';
        notices.append(heading);
        if (!changes.length) {
          const empty = document.createElement('p');
          empty.textContent = 'No class schedule changes for your section.';
          empty.style.cssText = 'margin:0;color:#71809a;font-size:.85rem';
          notices.append(empty);
          return;
        }
        const fmt = (d,t) => [d,t].filter(Boolean).join(' · ') || 'Not specified';
        changes.forEach(change => {
          const old = change.old_data || {}, next = change.new_data || {};
          const item = document.createElement('article');
          item.style.cssText = isDark()
            ? 'margin:9px 0 0;padding:11px;border:1px solid #34445d;border-radius:11px;background:#1b2940;color:#e8eef8'
            : 'margin:9px 0 0;padding:11px;border:1px solid #e7ebf3;border-radius:11px;background:#fffdf7;color:#17233d';
          const title = document.createElement('strong');
          const action = change.action === 'added' ? 'New class added' : change.action === 'deleted' ? 'Class cancelled' : 'Class rescheduled';
          title.textContent = `${change.action === 'deleted' ? '❌' : change.action === 'added' ? '🆕' : '🗓️'} ${action}: ${change.course || next.course || old.course || 'Class'}`;
          title.style.cssText = 'display:block;font-size:.88rem';
          const faculty = document.createElement('p');
          faculty.textContent = `Faculty: ${change.faculty || next.faculty || old.faculty || 'To be confirmed'}`;
          faculty.style.cssText = `margin:5px 0;font-size:.8rem;color:${isDark() ? '#c1ccdc' : '#52617a'}`;
          const detail = document.createElement('p');
          detail.style.cssText = `margin:4px 0;font-size:.8rem;line-height:1.45;color:${isDark() ? '#c1ccdc' : '#52617a'}`;
          if (change.action === 'added') detail.textContent = `Scheduled: ${fmt(next.class_date,next.start_time ? next.start_time + (next.end_time ? '–' + next.end_time : '') : '')}`;
          else if (change.action === 'deleted') detail.textContent = `Cancelled class: ${fmt(old.class_date,old.start_time ? old.start_time + (old.end_time ? '–' + old.end_time : '') : '')}`;
          else detail.textContent = `From: ${fmt(old.class_date,old.start_time ? old.start_time + (old.end_time ? '–' + old.end_time : '') : '')}  →  To: ${fmt(next.class_date,next.start_time ? next.start_time + (next.end_time ? '–' + next.end_time : '') : '')}`;
          const meta = document.createElement('small');
          meta.textContent = `Updated ${new Date(change.changed_at).toLocaleString()}`;
          meta.style.cssText = `font-size:.68rem;color:${isDark() ? '#9eacc1' : '#71809a'}`;
          item.append(title,faculty,detail,meta); notices.append(item);
        });
      };
      renderScheduleChanges();
    }
  }

  (async () => {
    const res = session() && await api(`app_admins?select=user_id&user_id=eq.${session().user?.id}`);
    admin = !!(res?.ok && (await res.json()).length);
    load();
  })();
})();
