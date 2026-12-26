/* EPGP Network landing page and sign-in. Loaded by index.html. */
(() => {
  const KEY = 'epgp-member', URL_ = 'https://wkouqhuxuvifkobtzgak.supabase.co', PK = 'sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
  const sessionEmail = () => {
    try {
      const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
      return k ? (read(k)?.user?.email || '').toLowerCase() : '';
    } catch { return ''; }
  };
  let client;
  const db = () => client || (client = window.supabase.createClient(URL_, PK));

  const css = document.createElement('style');
  css.textContent = `
  #gate{position:fixed;inset:0;z-index:2147483647;overflow:auto;overflow-x:hidden;background:#071B3A;color:#fff;font-family:Inter,system-ui,sans-serif;scroll-behavior:smooth}
  #gate *{box-sizing:border-box;min-width:0}
  #gate [hidden]{display:none!important}
  #gate .lp-hero{background:linear-gradient(90deg,rgba(7,27,58,.94),rgba(7,27,58,.6)),url(hero.jpg) center/cover;padding:14px 18px 24px}
  #gate .lp-in{max-width:1100px;margin:auto}
  #gate header{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center}
  #gate .lp-brand{display:flex;gap:10px;align-items:center;font-size:.8rem}#gate .lp-brand img{width:48px;background:#fff;border-radius:8px}
  #gate nav button{background:none;border:0;color:#fff;padding:8px;cursor:pointer;font:600 .85rem inherit}
  #gate .lp-grid{display:grid;grid-template-columns:1.2fr .9fr;gap:28px;align-items:center;margin:28px 0}
  #gate h1{font:700 clamp(2rem,6vw,3.6rem)/1.1 Georgia,serif;margin:0 0 12px;color:#fff}
  #gate h1 span{display:block;color:#F5C65D;background:linear-gradient(90deg,#F5C65D,#fff0c4,#F5C65D) 0/200%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:shine 6s linear infinite}
  @keyframes shine{to{background-position:200%}}
  #gate form{background:rgba(16,45,89,.78);backdrop-filter:blur(14px);border:1px solid rgba(245,198,93,.5);border-radius:20px;padding:20px;animation:in .6s ease}
  @keyframes in{from{opacity:0;transform:translateY(12px)}}
  #gate input,#gate select{width:100%;padding:11px;margin:5px 0;font-size:16px;border-radius:10px;border:1px solid #8fa3c4;background:#fff;color:#071B3A}
  #gate .lp-btn,#gate .lp-tabs button{border:1px solid #F5C65D;border-radius:10px;padding:11px;font-weight:700;cursor:pointer;background:transparent;color:#fff}
  #gate .lp-tabs{display:flex;gap:8px;margin-bottom:10px}#gate .lp-tabs button{flex:1}
  #gate .lp-btn.lp-gold,#gate .lp-tabs [aria-pressed=true]{background:#F5C65D;color:#071B3A}
  #gate .lp-btn:hover{box-shadow:0 0 16px rgba(245,198,93,.6)}
  #gate .lp-wide{width:100%;margin-top:8px}
  #gate .lp-link{background:none;border:0;color:#F5C65D;text-decoration:underline;cursor:pointer;padding:10px 0;font:inherit}
  #gate .lp-strip{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
  #gate .lp-strip button{background:rgba(7,27,58,.7);border:1px solid rgba(245,198,93,.4);border-radius:14px;color:#fff;padding:12px 6px;cursor:pointer;transition:transform .2s;font:600 .8rem inherit}
  #gate .lp-strip button:hover{transform:translateY(-4px)}#gate .lp-strip svg{display:block;margin:0 auto 6px;width:28px;height:28px;fill:none;stroke:#F5C65D;stroke-width:1.6}
  #gate .lp-more{padding:28px 18px;text-align:center}
  #gate h2{font:700 1.5rem Georgia,serif;color:#F5C65D}
  #gate .lp-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:left}
  #gate .lp-cards article{background:#102D59;border:1px solid rgba(245,198,93,.35);border-radius:16px;padding:16px;line-height:1.7}
  #gate :focus-visible{outline:3px solid #F5C65D;outline-offset:2px}
  @media(max-width:760px){#gate .lp-grid,#gate .lp-cards{grid-template-columns:1fr}#gate .lp-strip{grid-template-columns:repeat(2,1fr)}}
  @media(prefers-reduced-motion:reduce){#gate *{animation:none!important;transition:none!important;scroll-behavior:auto}}
  #chip{position:fixed;left:12px;bottom:12px;z-index:9999;background:#101b35;color:#fff;border:1px solid #d5a84f;border-radius:20px;padding:8px 14px;font:600 .8rem system-ui;cursor:pointer;max-width:80vw}`;
  document.head.append(css);

  const field = (id, label, type = 'text', who = '') => `<input id="${id}" type="${type}" placeholder="${label}" aria-label="${label}" ${who}>`;
  const icons = ['M4 5h16v15H4zM4 10h16M8 3v4M16 3v4', 'M4 4h7v16H4zM13 4h7v16h-7z', 'M8 11a3 3 0 100-6 3 3 0 000 6zM17 11a2 2 0 100-4M3 20c0-6 10-6 10 0M15 15c4-1 6 1 6 5', 'M3 8h18v12H3zM9 8V4h6v4', 'M12 3l9 5-9 5-9-5zM7 11v5c3 3 7 3 10 0v-5', 'M4 10v4h4l9 5V5l-9 5zM20 9v6'];
  const strip = ['Academic Planner & Schedule', 'Courses & Resources', 'Community & Groups', 'Career & Opportunities', 'Alumni Network & Mentoring', 'Events & Announcements']
    .map((t, i) => `<button type="button" data-go="card"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>${t}</button>`).join('');
  const card = (t, l) => `<article><b>${t}</b><br>${l.join('<br>')}</article>`;

  const gate = document.createElement('div');
  gate.id = 'gate';
  gate.innerHTML = `<div class="lp-hero" id="g-home"><div class="lp-in">
    <header><div class="lp-brand"><img src="assets/iimk-logo-transparent.png" alt="IIM Kozhikode logo" onerror="this.remove()"><div>भारतीय प्रबंध संस्थान कोझिकोड<br><b>Indian Institute of Management Kozhikode</b><br><i>Globalising Indian Thought</i></div></div>
    <nav>${[['home', 'Home'], ['about', 'About'], ['strip', 'Features'], ['cards', 'Community'], ['support', 'Support']].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('')}</nav></header>
    <div class="lp-grid"><div id="g-about"><h1>IIM Kozhikode <span>EPGP Network</span></h1><p><b>A Unified Platform for the EPGP Community</b></p><p style="color:#F5C65D">Learn | Connect | Collaborate | Grow</p>
    <p>The exclusive digital campus for IIM Kozhikode EPGP students and alumni to manage academics, stay connected, explore opportunities, and create lasting impact together.</p></div>
    <form id="g-card" novalidate>
      <div class="lp-tabs"><button type="button" data-who="student">Student Login</button><button type="button" data-who="alumni">Alumni Login</button></div>
      <div class="reg">${field('gname', 'Full name')}</div>
      ${field('gmail', 'Email', 'email')}
      <div class="reg stu">${field('groll', 'Roll number')}<select id="gbatch" aria-label="Batch"><option>EPGP-18</option><option>EPGP-19</option></select></div>
      <div class="reg alu">${field('giimk', 'IIMK email (if available)', 'email')}${field('gprog', 'Programme')}${field('gyear', 'Batch / graduation year', 'number')}${field('gorg', 'Current organization')}${field('grole', 'Designation')}</div>
      <div id="otpbox">${field('gotp', 'Code from your email', 'text', 'inputmode="numeric" autocomplete="one-time-code" maxlength="8"')}</div>
      <button class="lp-btn lp-gold lp-wide go" type="submit"></button>
      <button class="lp-btn lp-wide" type="button" id="google" hidden>Continue with Google (IIMK)</button>
      <button class="lp-link" type="button" id="swap"></button>
      <div style="font-size:.8rem">No password needed or to forget: we email a one-time code each time.</div>
      <p class="msg" role="status"></p>
    </form></div>
    <div class="lp-strip" id="g-strip">${strip}</div></div></div>
    <div class="lp-more lp-in" id="g-cards"><h2>One Network. Multiple Opportunities.</h2><div class="lp-cards">
      ${card('STUDENT COMMUNITY', ['Academic planning', 'Course materials', 'Attendance tracking (EPGP-18)', 'Assignments and tasks', 'Peer collaboration'])}
      ${card('ALUMNI COMMUNITY', ['Alumni directory', 'Professional networking', 'Mentoring', 'Career opportunities', 'Reunions and events'])}
      ${card('KNOWLEDGE NETWORK', ['Industry insights', 'Knowledge sharing', 'Professional development', 'Collaboration opportunities'])}</div>
      <h2>Your EPGP Journey Continues Here.</h2><button class="lp-btn lp-gold" type="button" data-join="student">Join as Student</button> <button class="lp-btn" type="button" data-join="alumni">Join as Alumni</button>
      <p id="g-support">Support: contact your batch administrator. Students sign in with their IIMK email; alumni accounts need admin approval.</p></div>`;

  const $ = s => gate.querySelector(s), val = id => $('#' + id).value.trim();
  let who = 'student', mode = 'login', sent = false, timer;
  const say = t => { $('.msg').textContent = t; };
  function draw() {
    gate.querySelectorAll('[data-who]').forEach(b => b.setAttribute('aria-pressed', b.dataset.who === who));
    gate.querySelectorAll('.reg').forEach(x => x.hidden = mode === 'login' || (x.classList.contains('stu') && who !== 'student') || (x.classList.contains('alu') && who !== 'alumni'));
    $('#otpbox').hidden = !sent;
    $('#gmail').placeholder = who === 'student' ? 'IIMK email' : mode === 'signup' ? 'Personal email' : 'Registered email';
    $('.go').textContent = sent ? 'Verify code' : who === 'alumni' && mode === 'login' ? 'ALUMNI LOGIN →' : mode === 'login' ? 'LOGIN →' : 'REGISTER →';
    $('#swap').textContent = mode === 'signup' ? 'Already registered? Log in' : who === 'student' ? 'New Student? Sign Up' : 'New Alumni? Register Now';
  }
  const reset = () => { sent = false; clearInterval(timer); $('#gotp').value = ''; say(''); draw(); };
  const go = k => $('#g-' + k).scrollIntoView({ block: 'start' });

  // Drive the planner's existing sign-in controls
  const button = text => [...document.querySelectorAll('button')]
    .find(b => !gate.contains(b) && b.textContent.trim().startsWith(text));
  function use(label, value) {
    const b = button(label);
    if (!b || b.disabled) return false;
    let box = b.parentElement;
    while (box && !box.querySelector('input')) box = box.parentElement;
    const input = box && [...box.querySelectorAll('input')]
      .filter(i => i.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    if (!input) return false;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    b.click();
    return true;
  }

  const batchOf = email => /^eil25.*@iimk\.ac\.in$/.test(email) ? 'EPGP-18' : /^eil26.*@iimk\.ac\.in$/.test(email) ? 'EPGP-19' : '';

  // Loads the EPGP-18 timetable and group links after login
  async function sync(tries = 0) {
    try {
      const token = read(Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)))?.access_token;
      const key = 'sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg';
      const res = await fetch('https://wkouqhuxuvifkobtzgak.supabase.co/rest/v1/epgp18_private?select=key,data&order=key', { headers: { apikey: key, Authorization: `Bearer ${token}` } });
      const rows = res.ok ? await res.json() : [];
      if (!rows.length) throw 0;
      const next = JSON.stringify(Object.fromEntries(rows.map(r => [r.key, r.data])));
      if (localStorage.getItem('epgp18-data') !== next) { localStorage.setItem('epgp18-data', next); location.reload(); }
    } catch { if (tries < 5) setTimeout(() => sync(tries + 1), 2000); }
  }

  async function adminLink() {
    const token = read(Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)))?.access_token;
    const res = await fetch('https://wkouqhuxuvifkobtzgak.supabase.co/rest/v1/app_admins?select=user_id', { headers: { apikey: 'sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg', Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!res?.ok || !(await res.json()).length) return;
    if (new URLSearchParams(location.search).has('as')) {
      const back = document.createElement('a');
      back.href = 'admin.html';
      back.textContent = 'EPGP-18 view. Actions here are real. Back to Admin';
      back.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#d5a84f;color:#101b35;padding:12px;border-radius:12px;text-align:center;font:700 14px system-ui';
      return document.body.append(back);
    }
    const link = document.createElement('a');
    link.href = 'admin.html';
    link.textContent = 'Administrator';
    link.style.cssText = 'position:fixed;left:12px;bottom:100px;z-index:9999;background:#101b35;color:#fff;border:1px solid #d5a84f;border-radius:20px;padding:8px 14px;font:600 .8rem system-ui';
    document.body.append(link);
  }

  function enter(m) {
    const batch = batchOf(m.email);
    if (!batch) return location.replace('alumni.html');
    m = { ...m, type: 'student', batch };
    if (m.type === 'student' && m.batch === 'EPGP-19') return location.replace('epgp19.html');
    if (batch === 'EPGP-18') sync();
    gate.remove();
    document.body.style.overflow = '';
    const chip = document.createElement('button');
    chip.id = 'chip';
    chip.textContent = `${batch}: sign out`;
    chip.onclick = signOut;
    document.body.append(chip);
    const nav = document.querySelector('.sidebar .nav');
    if (nav && !document.getElementById('dirlink')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'dirlink';
      b.innerHTML = '<span class="ico">🌍</span><span class="navtxt">EPGP Directory</span>';
      b.setAttribute('aria-label', 'EPGP Directory');
      b.onclick = () => location.assign('directory.html');
      nav.append(b);
    }
    adminLink();
    const link = document.createElement('a');
    link.href = 'alumni.html';
    link.textContent = 'Alumni network';
    link.style.cssText = 'position:fixed;left:12px;bottom:56px;z-index:9999;background:#fff;color:#15523b;border:1px solid #c9a227;border-radius:20px;padding:8px 14px;font:600 .8rem system-ui';
    document.body.append(link);
  }

  function signOut() {
    try { localStorage.removeItem(KEY); localStorage.removeItem('epgp18-data'); } catch {}
    button('Sign out')?.click();
    setTimeout(() => {
      Object.keys(localStorage).filter(k => /^sb-.+-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k));
      location.reload();
    }, 1200);
  }

  gate.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    const d = t.dataset;
    if (d.who) { who = d.who; reset(); }
    if (d.join) { who = d.join; mode = 'signup'; reset(); go('card'); }
    if (d.go) go(d.go);
    if (t.id === 'swap') { mode = mode === 'login' ? 'signup' : 'login'; reset(); }
    if (t.id === 'google') db().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0], queryParams: who === 'student' ? { hd: 'iimk.ac.in' } : {} } }).then(({ error }) => error && say(error.message));
  });

  async function alumni(email) {
    if (!sent) {
      const { error } = await db().auth.signInWithOtp({ email, options: { shouldCreateUser: mode === 'signup' } });
      if (error) return say(mode === 'login' ? 'Could not send a code. If you are new, use Register Now. (' + error.message + ')' : error.message);
      sent = true; draw(); return say('Check your inbox for the code.');
    }
    const { data, error } = await db().auth.verifyOtp({ email, token: val('gotp'), type: 'email' });
    if (error) return say('That code did not work.');
    if (mode === 'signup') {
      const r = await db().from('alumni_profiles').insert({ id: data.user.id, email, name: val('gname'), batch_year: +val('gyear'), company: val('gorg'), designation: val('grole'), programme: val('gprog'), iimk_email: val('giimk') });
      if (r.error && r.error.code !== '23505') alert('Your login works, but the profile was not saved. Please complete it on the next page.');
    }
    location.assign('alumni.html');
  }

  gate.addEventListener('submit', e => {
    e.preventDefault();
    const email = val('gmail').toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return say('Enter a valid email.');
    if (mode === 'signup' && !val('gname')) return say('Enter your full name.');
    if (who === 'alumni') {
      if (mode === 'signup' && !(+val('gyear') >= 1996 && +val('gyear') <= 2030)) return say('Enter your graduation year.');
      return alumni(email);
    }
    if (!email.endsWith('@iimk.ac.in')) return say('Use your @iimk.ac.in email.');
    if (mode === 'signup' && batchOf(email) !== $('#gbatch').value) return say('This email does not belong to the batch you selected.');
    if (mode === 'signup' && !val('groll')) return say('Enter your roll number.');
    if (!sent) {
      if (!use('Send login OTP', email)) return say('Sign-in is still loading. Wait a moment and try again.');
      sent = true; draw(); return say('Code requested. Check your inbox and spam folder.');
    }
    if (!/^\d{6,8}$/.test(val('gotp'))) return say('Enter the code from your email.');
    if (!use('Verify OTP', val('gotp'))) return say('Could not verify yet. Try again.');
    say('Verifying…');
    let tries = 0;
    clearInterval(timer);
    timer = setInterval(async () => {
      if (sessionEmail() === email) {
        clearInterval(timer);
        if (mode === 'signup') await db().auth.updateUser({ data: { full_name: val('gname'), roll_number: val('groll') } }).catch(() => {});
        save({ email }); enter({ email });
      } else if (++tries > 30) { clearInterval(timer); say('That code did not work. Check it, or reload to get a new one.'); }
    }, 500);
  });

  const now = sessionEmail();
  if (now) return enter({ email: now });
  document.body.append(gate);
  document.body.style.overflow = 'hidden';
  draw();
  fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: PK } }).then(r => r.json()).then(s => { $('#google').hidden = !s.external?.google; }).catch(() => {});
  if (/access_token=|[?&]code=/.test(location.href)) {
    const wait = setInterval(() => { const m = sessionEmail(); if (m) { clearInterval(wait); enter({ email: m }); } }, 500);
  }
})();
