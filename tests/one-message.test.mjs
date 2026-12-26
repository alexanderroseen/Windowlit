import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
// Home Assistant shows a message of its own when a call is refused, unless the fifth argument is false. Every card says so itself, in the language of the home.
test('a refused call gives one message: every call asks Home Assistant to leave it to the card', () => {
  let n = 0, through = 0;
  for (const f of readdirSync(FN).filter((x) => x.endsWith('.js'))) {
    const s = readFileSync(new URL(f, FN), 'utf8'); if (f !== 'send.js') through += (s.match(/\b(?:send\((?:h|this\.\w+(?:\.hass)?(?:\(\))?), |_send\(h, |runScript\(h, )/g) || []).length;
    for (const m of s.matchAll(/\.callService\(/g)) {
      let d = 1, i = m.index + m[0].length; const from = i; for (; d && i < s.length; i++) d += '([{'.includes(s[i]) ? 1 : ')]}'.includes(s[i]) ? -1 : 0;
      n++; assert.match(s.slice(from, i - 1), /, false$/, `${f}: ${s.slice(m.index, i).slice(0, 90)}`);
    }
  }
  assert.ok(n >= 4 && n + through >= 13, `${n} calls, ${through} through send.js, which is one of them`);
});
