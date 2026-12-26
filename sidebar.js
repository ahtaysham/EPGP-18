/* Groups the EPGP-18 left menu under headings and moves the floating buttons into it */
(() => {
  const side = document.querySelector('.sidebar'), nav = side?.querySelector('.nav');
  if (!nav) return;
  const GROUPS = [
    ['HOME', /Batch Dashboard|My Academic Dashboard|Notifications/],
    ['ACADEMICS', /Course Explorer|My Calendar|Attendance|Task Manager|Events & Tasks|Learning Hub/],
    ['COMMUNITY', /Cohort Directory|EPGP Directory|Alumni|Student Notes/],
    ['IIMK SERVICES', /Gmail|Grade Portal|Digital Library/],
    ['DATA & EXPORT', /Export/],
    ['ADMIN', /Analytics|Calendar Manager|Administrator/],
    ['ACCOUNT', /Sign out/]
  ];
  const style = document.createElement('style');
  style.textContent = `.sidebar .grp{display:flex;flex-direction:column;gap:2px;width:100%}
  .sidebar .grp+.grp{border-top:1px solid #ffffff1f;margin-top:8px;padding-top:8px}
  .sidebar .grphead{font:700 .65rem system-ui;letter-spacing:.14em;color:#d5a84f;padding:2px 12px 4px}
  .sidebar .grp button{padding-top:8px;padding-bottom:8px;margin:0}
  .sidebar>.navlabel,.sidebar .nav>.navlabel,.sidebar>.nav~.nav{display:none}
  @media(max-width:920px){.sidebar .grphead{display:none}}`;
  document.head.append(style);
  const boxes = GROUPS.map(([title]) => {
    const box = document.createElement('div'), head = document.createElement('div');
    box.className = 'grp'; head.className = 'grphead'; head.textContent = title;
    box.append(head); nav.append(box); return box;
  });
  function proxy(label, icon, action) {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = action;
    for (const [c, t] of [['ico', icon], ['navtxt', label]]) { const s = document.createElement('span'); s.className = c; s.textContent = t; b.append(s); }
    nav.append(b);
  }
  const moved = new Set();
  function organise() {
    for (const [sel, label, icon] of [['body>#chip', 'Sign out', '🚪'], ['body>a[href="alumni.html"]', 'Alumni Network', '🌐'], ['body>a[href="admin.html"]', 'Administrator', '🛡️']]) {
      const floating = document.querySelector(sel);
      if (!floating || moved.has(label)) continue;
      moved.add(label);
      floating.style.display = 'none';
      proxy(label, icon, () => floating.click());
    }
    side.querySelectorAll('button').forEach(b => {
      if (b.closest('.grp')) return;
      const i = GROUPS.findIndex(([, re]) => re.test(b.textContent));
      if (i >= 0) boxes[i].append(b);
    });
    boxes.forEach(box => { box.style.display = [...box.querySelectorAll('button')].some(b => b.style.display !== 'none') ? '' : 'none'; });
  }
  organise();
  const watch = new MutationObserver(organise);
  watch.observe(document.body, { childList: true });
  watch.observe(side, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
})();
