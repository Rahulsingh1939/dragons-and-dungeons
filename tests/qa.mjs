import { spawn } from 'node:child_process';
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

let port;
try {
  const [line] = await Promise.race([
    once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
    closed.then(() => { throw Error('Server exited before listening'); }),
  ]);
  port = String(line).match(/localhost:(\d+)/)?.[1];
  assert.ok(port, String(line));
  for (const [name, query, ticks, views = ['final']] of [
    ['title', '', 60],
    ['crypts', '?scene=play', 60, ['final', 'albedo', 'normal', 'light', 'depth']],
    ['boss', '?scene=play&boss=1', 160],
    ['demo_mid', '?scene=play&demo=1', 150],
  ]) {
    const files = views.map(v => dir + '/' + name + (v === 'final' ? '' : '_' + v) + '.png');
    await check(name, 'shot', ['index.html' + query, '--strict', '--scale', '2', '--hud',
      '--step', String(ticks), '--view', views.join(','), '--out', files[0]], files);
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
    '  ' + (row.error || row.output.split('\n').find(s => /console errors|rigid: PASS/.test(s)))).join('\n');
  await writeFile(dir + '/report.json', JSON.stringify({ pass, summary, results }, null, 2) + '\n');
  console.log(summary, '\n' + dir + '/report.json');
  if (!pass) process.exitCode = 1;
}
