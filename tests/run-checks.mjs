#!/usr/bin/env node
// Runs tests/harness.html in headless Chromium and prints its PASS/FAIL lines.
//
//   node tests/run-checks.mjs [page-under-test] [width] [height]
//
// The page under test defaults to ../index.html. Point it at an older copy of
// the page to watch the regression checks fail there.
//
// Chromium is driven over --remote-debugging-pipe (Node 18 has no WebSocket)
// in real time. Virtual time is not an option: under it the timers race
// ahead while requestAnimationFrame stays on real frames, so the reveal, the
// demo and the idle drift never run and every check passes vacuously.
//
// The script asks the browser to close itself (Browser.close) and waits for
// it to exit. A SIGKILL to the one child it spawned is the last-resort
// backstop, never a first move, and nothing is killed by name or pattern.
//
// Environment:
//   CHROME     Chromium binary (default /snap/bin/chromium)
//   WORK_ROOT  where the throwaway profile goes (default tests/work). Snap
//              Chromium can only write to non-hidden folders under the home
//              directory.
//   SHOT       a .png path: take a screenshot instead of running the checks.
//              SCENARIO picks demo-shot or drawn-shot; SHOT_AFTER_MS sets
//              how long to wait before the shot.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || '/snap/bin/chromium';
const WORK_ROOT = process.env.WORK_ROOT || join(HERE, 'work');
// optional 4th to 6th arguments (same as the SHOT, SCENARIO and SHOT_AFTER_MS variables)
const [target = '../index.html', widthArg = '1440', heightArg = '900', shotArg, scenarioArg, afterArg] = process.argv.slice(2);
if (shotArg) process.env.SHOT = shotArg;
if (scenarioArg) process.env.SCENARIO = scenarioArg;
if (afterArg) process.env.SHOT_AFTER_MS = afterArg;
const width = Number(widthArg), height = Number(heightArg);
const targetUrl = target.startsWith('/') ? 'file://' + target : target;
const CHECKS_DEADLINE_MS = 150000; // the checks sleep about 75 s in total
const POLL_MS = 1500;
const EXIT_WAIT_MS = 10000;

mkdirSync(WORK_ROOT, { recursive: true });
const profile = mkdtempSync(join(WORK_ROOT, 'profile.'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const child = spawn(CHROME, ['--headless', '--no-sandbox', '--disable-gpu', '--mute-audio',
  '--allow-file-access-from-files', '--user-data-dir=' + profile, '--remote-debugging-pipe', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const exited = new Promise(res => child.on('exit', res));
const toBrowser = child.stdio[3], fromBrowser = child.stdio[4];

let nextId = 1, buffer = '';
const pending = new Map();
fromBrowser.on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const msg = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, m => (m.error ? reject(new Error(method + ': ' + m.error.message)) : resolve(m.result)));
    toBrowser.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
}

async function closeBrowser() {
  try { await send('Browser.close'); } catch (err) { /* already closing */ }
  const winner = await Promise.race([exited.then(() => 'exited'), sleep(EXIT_WAIT_MS).then(() => 'stuck')]);
  if (winner === 'stuck') { try { child.kill('SIGKILL'); } catch (err) { /* gone */ } await exited; }
  rmSync(profile, { recursive: true, force: true });
}

let code = 0;
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const scenario = process.env.SHOT ? (process.env.SCENARIO || 'drawn-shot') : 'checks';
  const page = `file://${join(HERE, 'harness.html')}?scenario=${scenario}&target=${encodeURIComponent(targetUrl)}`;
  await send('Page.navigate', { url: page }, sessionId);

  if (process.env.SHOT) {
    await sleep(Number(process.env.SHOT_AFTER_MS || 7000));
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(process.env.SHOT, Buffer.from(data, 'base64'));
    console.log('screenshot: ' + process.env.SHOT);
  } else {
    let text = '';
    const started = Date.now();
    while (Date.now() - started < CHECKS_DEADLINE_MS && !text.includes('HARNESS-DONE')) {
      await sleep(POLL_MS);
      const r = await send('Runtime.evaluate', { expression: "(document.getElementById('out')||{}).textContent||''", returnByValue: true }, sessionId);
      text = r.result.value || '';
    }
    const lines = text.split('\n').filter(l => /^(PASS|FAIL|SUMMARY|HARNESS-DONE)/.test(l));
    if (!lines.length) { console.log('no results: the harness did not run (examined 0 checks, this is not a pass)'); code = 2; }
    else {
      console.log(lines.join('\n'));
      if (!lines.includes('HARNESS-DONE')) { console.log('harness did not reach the end before the deadline'); code = 2; }
      else if (lines.some(l => l.startsWith('FAIL'))) code = 1;
    }
  }
} catch (err) {
  console.log('runner error: ' + err.message);
  code = 2;
} finally {
  await closeBrowser();
}
process.exit(code);
