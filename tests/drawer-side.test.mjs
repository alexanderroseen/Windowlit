/* What the side of the drawing tool shows in each step. The style hides every child of the side but the panel of the step,
   so a panel that is put inside another child is hidden with it: the roof and the plot were empty for a day because of that. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/' + f, import.meta.url), 'utf8'), body = read('drawer-body.js'), tool = read('drawer.js');

/** The classes of the elements that lie straight in the side, as the tool writes it. */
function children() {
  const from = tool.indexOf('<div class="rtsida"'); assert.ok(from > 0); let depth = 0; const out = [];
  for (const [, end, , attrs, self] of tool.slice(from).matchAll(/<(\/?)(div|fieldset|details|label|p|select|button|summary)\b([^>]*?)(\/?)>/g)) {
    if (end) { if (!--depth) break; continue; } if (depth === 1) out.push((attrs.match(/class="([^"$]*)/) || ['', ''])[1].trim()); if (!self) depth++; if (out.length >= 5) break;
  }
  return out;
}
test('the panels of the roof and the plot are put straight in the side, beside a child of it', () => {
  const put = body.match(/side\.querySelector\("([^"]+)"\)\.after\(roof, outdoor\)/); assert.ok(put, 'the place of the panels is written in another way: look at this test');
  const place = put[1].match(/^:scope > \.([\w-]+)$/); assert.ok(place, put[1] + ' can lie inside something that is hidden');
  assert.ok(children().includes(place[1]), `.${place[1]} is not straight in the side: ${children()}`);
});
test('the style of the roof hides all but its panel and the choice of floor', () => assert.ok(body.includes('.rtsida[data-lage="roof"]>:not(.rttak):not(.rtvanl){display:none!important}')));
