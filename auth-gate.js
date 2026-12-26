/* Login / signup screen for the IIMK EPGP planner.
   Reuses the planner's own OTP sign-in. Add before </body>:
   <script src="auth-gate.js" defer></script> */
(() => {
  const KEY = 'epgp-member';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
  const sessionEmail = () => {
    try {
      const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
      return k ? (read(k)?.user?.email || '').toLowerCase() : '';
    } catch { return ''; }
  };

  const css = document.createElement('style');
  css.textContent = `
  #gate{position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#15523b;display:flex;padding:20px;font-family:system-ui,sans-serif;color:#17251f}
  #gate *{box-sizing:border-box}
  #gate .card{margin:auto;width:100%;max-width:400px;background:#fff;border-radius:16px;padding:24px;border-top:6px solid #c9a227}
  #gate h1{font:700 1.5rem Georgia,serif;margin:0 0 4px;color:#15523b}
  #gate p{margin:0 0 16px;font-size:.9rem}
  #gate label{display:block;font-size:.85rem;font-weight:600;margin:12px 0 4px}
  #gate input,#gate select{width:100%;padding:11px;font-size:16px;border:1px solid #9bb0a6;border-radius:8px;background:#fff;color:#17251f}
  #gate button{cursor:pointer;font-size:.95rem;font-weight:600;border-radius:8px;padding:11px;border:1px solid #15523b}
  #gate .tabs{display:flex;gap:8px}
  #gate .tabs button{flex:1;background:#fff;color:#15523b}
  #gate .tabs button[aria-pressed=true],#gate .go{background:#15523b;color:#fff}
  #gate .go{width:100%;margin-top:16px}
  #gate :focus-visible{outline:3px solid #c9a227;outline-offset:2px}
  #gate [hidden]{display:none!important}
  #gate .msg{margin:12px 0 0;min-height:1.2em}
  #chip{position:fixed;left:12px;bottom:12px;z-index:9999;background:#15523b;color:#fff;border:1px solid #c9a227;border-radius:20px;padding:8px 14px;font:600 .8rem system-ui;cursor:pointer;max-width:80vw}`;
  document.head.append(css);

  const gate = document.createElement('div');
  gate.id = 'gate';
  gate.setAttribute('role', 'dialog');
  gate.setAttribute('aria-modal', 'true');
  gate.setAttribute('aria-labelledby', 'gt');
  gate.innerHTML = `<form class="card" novalidate>
    <h1 id="gt">IIMK EPGP Community</h1>
    <p>Courses, schedule and events for students and alumni.</p>
    <div class="tabs" id="modes">
      <button type="button" data-mode="login">Log in</button>
      <button type="button" data-mode="signup">Sign up</button>
    </div>
    <div id="who">
      <label for="gname">Full name</label><input id="gname" autocomplete="name">
      <label>I am a</label>
      <div class="tabs" id="types">
        <button type="button" data-type="student">Student</button>
        <button type="button" data-type="alumni">Alumni</button>
      </div>
      <div id="batchbox"><label for="gbatch">Batch</label>
        <select id="gbatch"><option>EPGP-18</option><option>EPGP-19</option></select></div>
    </div>
    <div id="mailbox"><label for="gmail">IIMK email</label>
      <input id="gmail" type="email" autocomplete="email" placeholder="name@iimk.ac.in"></div>
    <div id="otpbox"><label for="gotp">Code from your email</label>
      <input id="gotp" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div>
    <button class="go" type="submit"></button>
    <p class="msg" role="status"></p>
    <p><a href="alumni.html">Alumni sign up or log in</a></p>
  </form>`;

  const $ = s => gate.querySelector(s);
  let mode = 'login', type = 'student', sent = false, timer;
  const say = t => { $('.msg').textContent = t; };

  function draw() {
    const chooseOnly = !!sessionEmail();
    $('#modes').hidden = chooseOnly;
    $('#mailbox').hidden = chooseOnly;
    $('#who').hidden = !chooseOnly && mode === 'login';
    $('#batchbox').hidden = type !== 'student';
    $('#otpbox').hidden = chooseOnly || !sent;
    $('.go').textContent = chooseOnly ? 'Continue' : sent ? 'Verify code' : 'Email me a code';
    gate.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    gate.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === type));
  }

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

  const member = email => ({ email, type, batch: type === 'student' ? $('#gbatch').value : '', name: $('#gname').value.trim() });

  gate.addEventListener('click', e => {
    const d = e.target.dataset;
    if (d.mode) { mode = d.mode; sent = false; clearInterval(timer); say(''); }
    if (d.type === 'alumni') return location.assign('alumni.html');
    if (d.type) type = d.type;
    if (d.mode || d.type) draw();
  });

  gate.addEventListener('submit', e => {
    e.preventDefault();
    const current = sessionEmail();
    const choosing = current || mode === 'signup';
    if (choosing && !$('#gname').value.trim()) return say('Enter your full name.');
    if (current) { const m = member(current); save(m); return enter(m); }
    const email = $('#gmail').value.trim().toLowerCase();
    if (!email.endsWith('@iimk.ac.in')) return say('Use your @iimk.ac.in email.');
    if (mode === 'signup' && type === 'student' && batchOf(email) !== $('#gbatch').value)
      return say('This email does not belong to the batch you selected.');
    if (!sent) {
      if (!use('Send login OTP', email)) return say('Sign-in is still loading. Wait a moment and try again.');
      sent = true; draw();
      return say('Code requested. Check your inbox and spam folder.');
    }
    const code = $('#gotp').value.trim();
    if (!/^\d{6,8}$/.test(code)) return say('Enter the code from your email.');
    if (!use('Verify OTP', code)) return say('Could not verify yet. Try again in a moment.');
    say('Verifying…');
    let tries = 0;
    clearInterval(timer);
    timer = setInterval(() => {
      if (sessionEmail() === email) {
        clearInterval(timer);
        if (mode === 'signup') { const m = member(email); save(m); return enter(m); }
        return enter({ email });
      } else if (++tries > 30) {
        clearInterval(timer);
        say('That code did not work. Check it, or reload to get a new one.');
      }
    }, 500);
  });

  const saved = read(KEY), now = sessionEmail();
  if (batchOf(now) !== 'EPGP-18') localStorage.removeItem('epgp18-data');
  if (now) { document.head.append(css); return enter(saved?.email === now ? saved : { email: now }); }
  document.body.append(gate);
  document.body.style.overflow = 'hidden';
  draw();
})();
