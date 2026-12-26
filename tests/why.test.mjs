// The reason something failed stands inside a sentence in the language of the home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);

test('a reason is told as it is without a language pack, and other when the error says nothing', async () => {
  const { why } = await import(new URL('lang.js', FN));
  assert.equal(why(new Error('the image is too large')), 'the image is too large');
  assert.equal(why({ code: 'unauthorized', message: 'Unauthorized' }), 'your Home Assistant account may not do this');
  assert.equal(why('404'), '404');
  for (const e of [undefined, null, {}, new Error(''), 3]) assert.equal(why(e), 'unknown error');
  assert.equal(why(null, 'the source does not respond'), 'the source does not respond');
});

test('every file that tells a reason has the function that looks it up', async () => {
  const files = [...(await readdir(FN)).filter((f) => f.endsWith('.js')).map((f) => 'fn/' + f), 'twin.js', 'datasource/mqtt.js'];
  let n = 0;
  for (const f of files) {
    const s = await readFile(new URL('../' + f, FN), 'utf8');
    if (f === 'fn/lang.js' || !/[^.\w]why\(\w/.test(s) || /(const|let|function) why\b|^\s+why\(\w+, \w+\) \{/m.test(s)) continue;
    n++; assert.match(s, /import \{[^}]*\bwhy\b[^}]*\} from "[./]*(fn\/)?lang\.js"/, f);
  }
  assert.ok(n > 10);
});
