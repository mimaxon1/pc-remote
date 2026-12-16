const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
function section(first, next) {
  const start = html.indexOf(first);
  const end = html.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, 'controller function markers');
  return html.slice(start, end);
}
const controller = new vm.Script([
  'let currentVolume=50, muted=false, lastKnownVolume=50, lastKnownMuted=false;',
  'let queuedVolumeSteps=0, volumeStepBusy=false, volumeDebounce=null, volumeReqId=0;',
  section('function rememberVolumeState()', 'async function markApiUnavailable()'),
  section('function syncVolumeFromResponse(', 'function onVolumeInput('),
  section('async function flushStepVolumeQueue()', 'async function toggleMute()'),
  'globalThis.controller={stepVolume, read:()=>({currentVolume,muted,queuedVolumeSteps,volumeStepBusy})};',
].join('\n'), { filename: 'web/index.html (volume methods)' });

function fixture() {
  const queued = [], requests = [], feedback = [];
  let connected = true;
  const c = vm.createContext({
    setTimeout: fn => queued.push(fn),
    clearTimeout() {},
    updateVolumeUI() {},
    t: key => key,
    toast: key => feedback.push(key),
    markApiUnavailable: async () => {},
    disconnect: async () => { connected = false; },
    apiPost: (endpoint, data) => new Promise(resolve => {
      requests.push({ endpoint, action: data.action, reply(status, payload) {
        resolve({ status, ok: status >= 200 && status < 300, json: async () => payload });
      } });
    }),
  });
  controller.runInContext(c);
  const tick = () => new Promise(resolve => setImmediate(resolve));
  return { requests, feedback, queued, tick, connected: () => connected, ...c.controller };
}
test('Both volume buttons dispatch their existing direction with a 5-point step', async () => {
  assert.match(html, /onclick="stepVolume\(-5\)"/);
  assert.match(html, /onclick="stepVolume\(5\)"/);
  const f = fixture();
  f.stepVolume(5);
  assert.equal(f.read().currentVolume, 55);
  assert.equal(f.requests[0].endpoint, '/volume');
  assert.equal(f.requests[0].action, 'up');
  f.requests[0].reply(200, { volume: .55, muted: true });
  await f.tick();
  assert.equal(f.read().muted, true);
  f.stepVolume(-5);
  assert.equal(f.requests[1].action, 'down');
  f.requests[1].reply(200, { volume: .50, muted: true });
  await f.tick();
  assert.equal(f.read().currentVolume, 50);
  assert.equal(f.read().muted, true);
});
test('Fast taps serialize, the queue drains, and the final volume comes from the API', async () => {
  const f = fixture();
  f.stepVolume(5); f.stepVolume(5); f.stepVolume(5);
  assert.equal(f.requests.length, 1);
  for (const [i, level] of [.55, .60, .65].entries()) {
    assert.equal(f.requests[i].action, 'up');
    f.requests[i].reply(200, { volume: level });
    await f.tick();
    if (i < 2) { assert.equal(f.queued.length, 1); f.queued.shift()(); }
  }
  assert.equal(f.read().currentVolume, 65);
  assert.equal(f.read().queuedVolumeSteps, 0);
});
test('Session expiry stops queued volume changes without further requests', async () => {
  const f = fixture();
  f.stepVolume(-5); f.stepVolume(-5);
  f.requests[0].reply(403, {});
  await f.tick();
  assert.equal(f.connected(), false);
  assert.equal(f.requests.length, 1);
  assert.equal(f.queued.length, 0);
  assert.deepEqual(f.feedback, ['sessionExpired']);
});
test('A failed volume request restores the last confirmed settings', async () => {
  const f = fixture();
  f.stepVolume(-5);
  assert.equal(f.read().currentVolume, 45);
  f.requests[0].reply(500, {});
  await f.tick();
  assert.equal(f.read().currentVolume, 50);
  assert.deepEqual(f.feedback, ['volumeChangeFailed']);
});
