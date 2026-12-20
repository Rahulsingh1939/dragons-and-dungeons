import { countsLine, openPx, pageCounts } from '../scripts/pixelcore/lib/px.mjs';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const dir = 'shots/qa';
await mkdir(dir, { recursive: true });
const results = [];
const server = spawn(process.execPath, ['scripts/pixelcore/serve.mjs', '--port', '0'],
  { stdio: ['ignore', 'pipe', 'inherit'] });
const closed = once(server, 'close');

async function check(name, tool, args, files = []) {
  const row = { name, files, pass: false };
  results.push(row);
  try {
    const child = spawn(process.execPath, [`scripts/pixelcore/${tool}.mjs`, ...args],
      { env: { ...process.env, PX_PORT: String(port), PX_BASE: `http://127.0.0.1:${port}` } });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { output += data; });
    const [code] = await once(child, 'close');
    row.output = output.trim();
    assert.equal(code, 0, row.output);
    if (tool === 'rigid') {
      assert.match(output, /rigid: PASS/);
    } else {
      const counts = output.match(/(\d+) console errors, (\d+) exceptions, (\d+) failed requests, (\d+) GL errors/);
      assert.ok(counts, 'Missing strict browser error summary');
      const [consoleErrors, exceptions, failedRequests, glErrors] = counts.slice(1).map(Number);
      row.errors = { consoleErrors, exceptions, failedRequests, glErrors };
      assert.equal(consoleErrors + exceptions + failedRequests + glErrors, 0);
      for (const file of files) {
        const png = await readFile(file);
        assert.equal(png.toString('ascii', 1, 4), 'PNG');
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [960, 540], file);
      }
    }
    row.pass = true;
  } catch (error) {
    row.error = error.message;
    console.error(name, row.error);
  }
}

// Runs in Chromium. Trace the real score and combat cues at fixed simulation times.
async function renderMix() {
  const { audioLevels, createAudio, createEvents, renderAudioTrace, STEP } = await import('/engine/pixelcore.js');
  const { createAudioSystem } = await import('/src/audio/index.js');
  const { createRunState, EVENTS } = await import('/src/state.js');
  const audio = createAudio({ manifest: {}, trace: true, storageKey: null });
  const events = createEvents();
  const run = createRunState();
  let tick = 0;
  audio.setClock(() => tick * STEP);
  const system = createAudioSystem({ audio, events, seed: 42 }, null, run);
  const sections = [
    [24, {}, EVENTS.HERO_PARRY],
    [10, { biomeIndex: 1 }, EVENTS.HERO_ATTACK],
    [7, { biomeIndex: 2, bossActive: true }, EVENTS.BOSS_WAKE],
    [7, { bossPhase: 2 }, EVENTS.BOSS_FIRE],
    [7, { bossPhase: 3 }, EVENTS.BOSS_SLAM],
    [6, { victory: true }, EVENTS.BOSS_DEFEAT],
  ];
  const extras = new Map([
    [2, EVENTS.HERO_POGO], [4, EVENTS.HERO_WALL_SLIDE], [6, EVENTS.CRATE_BREAK],
    [7, EVENTS.PICKUP_GOLD], [8, EVENTS.PICKUP_ORB], [10, EVENTS.CHECKPOINT_LIT],
    [26, EVENTS.HERO_PLUNGE], [29, EVENTS.GUARD_BREAK], [45, EVENTS.BOSS_STAGGER],
  ]);
  for (const [seconds, state, cue] of sections) {
    Object.assign(run, state);
    events.emit(cue, { x: 0, y: 0, combo: 3 });
    for (let i = 0; i < seconds * 60; i++, tick++) {
      const extra = extras.get(tick * STEP);
      if (extra) events.emit(extra, { x: 0, y: 0 });
      if (tick === 900 || tick === 1020) system.setPaused(tick === 900);
      system.update(STEP);
    }
  }
  const buffer = await renderAudioTrace(audio.traceEvents(), { seconds: tick * STEP });
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    if (!buffer.getChannelData(c).every(Number.isFinite)) throw Error('Non-finite audio sample');
  }
  return audioLevels(buffer);
}

async function checkAudio() {
  const row = { name: 'audio', pass: false };
  results.push(row);
  const page = await openPx(`http://127.0.0.1:${port}/index.html?paused=1&mute=1`);
  try {
    row.levels = await page.eval(`(${renderMix})()`, { timeout: 60000 });
    const { peakDb, rmsDb } = row.levels;
    row.errors = pageCounts(page);
    row.output = `Peak ${peakDb} dBFS, RMS ${rmsDb} dBFS, ${countsLine(row.errors)}`;
    assert.ok(Number.isFinite(rmsDb) && Number.isFinite(peakDb) && peakDb <= -.8, row.output);
    assert.ok(Object.values(row.errors).every(n => n === 0), row.output);
    row.pass = true;
  } catch (error) {
    row.error = error.message;
    console.error(row.name, error);
  } finally {
    await page.close();
  }
}

function checkBuild() {
  const file = 'dist/dragons-and-dungeons.html';
  const row = { name: 'build', files: [file], pass: false };
  results.push(row);
  try {
    row.output = execFileSync('npm', ['run', 'build'], { encoding: 'utf8' }).trim();
    assert.match(row.output, /build-single: OK/);
    row.pass = true;
  } catch (error) {
    row.error = error.message;
  }
}

let port;
try {
  const [line] = await Promise.race([
    once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
    closed.then(() => { throw Error('Server exited before listening'); }),
  ]);
  port = String(line).match(/localhost:(\d+)/)?.[1];
  assert.ok(port, String(line));
  checkBuild();
  await checkAudio();
  for (const [name, query, ticks, views = ['final']] of [
    ['title', '', 60],
    ['crypts', '?scene=play', 60, ['final', 'albedo', 'normal', 'light', 'depth']],
    ['foundry', '?scene=play&demo=1', 600],
    ['boss', '?scene=play&boss=1', 160],
    ['demo_mid', '?scene=play&demo=1', 150],
  ]) {
    const files = views.map(v => dir + '/' + name + (v === 'final' ? '' : '_' + v) + '.png');
    await check(name, 'shot', ['index.html' + query, '--strict', '--scale', '2', '--hud',
      '--step', String(ticks), '--view', views.join(','), '--out', files[0]], files);
  }
  if (process.argv.includes('--build')) {
    await check('standalone', 'shot', ['dist/dragons-and-dungeons.html?scene=play', '--strict',
      '--scale', '2', '--hud', '--step', '60', '--out', dir + '/standalone.png'], [dir + '/standalone.png']);
  }
  await check('parallax', 'rigid', ['index.html?scene=play', '--nofx']);
} catch (error) {
  results.push({ name: 'runner', pass: false, error: error.message });
  console.error(error);
} finally {
  server.kill();
  await closed;
  const pass = results.every(row => row.pass);
  const summary = results.map(row => row.name.padEnd(12) + (row.pass ? 'PASS' : 'FAIL') +
    '  ' + (row.error || row.output.split('\n').find(s => /console errors|rigid: PASS|build-single: OK/.test(s)))).join('\n');
  await writeFile(dir + '/report.json', JSON.stringify({ pass, summary, results }, null, 2) + '\n');
  console.log(summary, '\n' + dir + '/report.json');
  if (!pass) process.exitCode = 1;
}
