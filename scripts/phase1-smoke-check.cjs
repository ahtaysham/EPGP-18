'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const required = [
  'index.html', 'epgp19.html', 'alumni.html', 'admin.html',
  'auth-gate.js', 'events.js', 'sidebar.js', 'service-worker.js',
  'manifest.json'
];
const errors = [];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) errors.push('Missing required file: ' + file);
}
function checkScript(source, label) {
  try { new vm.Script(source, { filename: label }); }
  catch (error) { errors.push(label + ': ' + error.message); }
}
for (const file of ['auth-gate.js', 'events.js', 'sidebar.js', 'service-worker.js']) {
  const full = path.join(root, file);
  if (fs.existsSync(full)) checkScript(fs.readFileSync(full, 'utf8'), file);
}
for (const file of ['index.html', 'epgp19.html', 'alumni.html', 'admin.html']) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  const html = fs.readFileSync(full, 'utf8');
  const scripts = html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi);
  let count = 0;
  for (const match of scripts) {
    const attrs = match[1] || '';
    if (/\bsrc\s*=/.test(attrs) || /\btype\s*=\s*["'](?:application\/json|application\/ld\+json|importmap)["']/i.test(attrs)) continue;
    const source = match[2].trim();
    if (!source) continue;
    count++;
    checkScript(source, file + ' inline script ' + count);
  }
}

for (const file of ['index.html', 'epgp19.html', 'alumni.html']) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  const html = fs.readFileSync(full, 'utf8');
  if (!/:focus-visible/.test(html)) errors.push(file + ': missing visible keyboard focus styling');
  if (!/prefers-reduced-motion\s*:\s*reduce/.test(html)) errors.push(file + ': missing reduced-motion support');
  if (!/min-width\s*:\s*560px/.test(html)) errors.push(file + ': missing narrow-screen calendar overflow safeguard');
}

const eventsSource = fs.readFileSync(path.join(root, 'events.js'), 'utf8');
if (!eventsSource.includes("const AUTH_STORAGE_KEY = 'sb-wkouqhuxuvifkobtzgak-auth-token'")) {
  errors.push('events.js: shared events must use the configured Supabase auth storage key');
}
if (/Object\.keys\(localStorage\)\.find\(k\s*=>\s*\/\^sb-/.test(eventsSource)) {
  errors.push('events.js: shared events must not select an arbitrary Supabase project session');
}

const plannerHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!/done\.filter\(r\s*=>\s*attendanceStatus\(r\)\s*===\s*'Present'\)\.length/.test(plannerHtml) || !/Math\.round\(p\s*\/\s*done\.length\s*\*\s*100\)/.test(plannerHtml)) {
  errors.push('index.html: attendance percentage must use attended sessions divided by conducted sessions, excluding future classes');
}

const authExpectations = {
  'index.html': ['auth.getSession', 'auth.onAuthStateChange', 'auth.signOut'],
  'epgp19.html': ['auth.getSession', 'auth.signOut'],
  'alumni.html': ['auth.getSession', 'auth.signOut']
};
for (const [file, tokens] of Object.entries(authExpectations)) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  const html = fs.readFileSync(full, 'utf8');
  for (const token of tokens) {
    if (!html.includes(token)) errors.push(file + ': missing authentication lifecycle call ' + token);
  }
}
if (errors.length) {
  console.error('Phase 1 smoke checks failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('Phase 1 smoke checks passed: required files present and inline/external JavaScript parses.');
