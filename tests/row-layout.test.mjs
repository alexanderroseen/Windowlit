import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dashboard-page.mjs';
const base = '../custom_components/windowlit/www/windowlit/fn/';
const source = name => readFileSync(new URL(base+name+'.js',import.meta.url),'utf8');
const { INSET, ARROW, PANEL_ROWS, DASHBOARD_ROWS, nextArrow } = await import(base+'row-layout.js');
const { CSS, row } = await import(base+'dashboard-home.js');
const rooms = await import(base+'dashboard-rooms.js');
const energy = await import(base+'dashboard-energy.js');
test('one sheet edge for titles, lists, Control, Check, Home, Rooms and Energy',()=>{
  assert.equal(INSET,'12px');
  for(const name of ['sgark-huv','sgark-inre','sgpl-lista','sglg-rader','sglan-inre','sgsok-plats','.okl']) assert.ok(PANEL_ROWS.includes(name));
  assert.ok(PANEL_ROWS.includes('padding-inline:'+INSET));
  assert.match(PANEL_ROWS,/h3,[^{}]*\{padding-inline:0\}/);
  const control=source('ui/styrpanel');
  assert.ok(control.includes('${PANEL_ROWS}'));
  assert.ok(control.includes('padding:12px ${INSET} 4px'));
  assert.match(control,/\.sgber \.lank\{[^}]*margin-inline-start:0\}/);
  assert.ok(CSS.includes('.card{padding:0 '+INSET+' 4px}'));
  assert.ok(rooms.CSS.includes('padding:16px 0 0 '+INSET));
  assert.ok(energy.PAGE_CSS.includes('.mer .elv .card{padding:16px '+INSET+'}'));
});
test('navigation rows use the same decorative arrow, plain readings have none',()=>{
  const item={id:'one',icon:'thermometer',name:'Water',value:'37°'};
  assert.ok(!row(item,{}).includes(nextArrow()));
  assert.ok(row({...item,ent:'climate.test'},{}).includes(nextArrow()));
  assert.match(nextArrow(),/aria-hidden="true"/);
  for (const [file, cls] of [['ui/ui','chev'],['all-ok','okp'],['tool-list','sgpl-pil']]) {
    assert.ok(source(file).includes('icon("pil-h", { cls: "'+cls+'" })'));
    assert.ok(PANEL_ROWS.includes('.'+cls));
  }
  for(const css of [PANEL_ROWS,DASHBOARD_ROWS]) assert.ok(css.includes('flex:none;width:'+ARROW+';height:'+ARROW));
  assert.ok(rooms.CSS.includes(DASHBOARD_ROWS));
  assert.ok(energy.PAGE_CSS.includes(DASHBOARD_ROWS));
  assert.match(PANEL_ROWS,/\.io:not\(\.v2d\)>svg\{display:block;flex:0 0 20px/);
});
test('tablet tiles take the height of the tallest content without growing to fill the column',()=>{
  assert.match(CSS,/\.home \.tiles\{flex:none;display:flex;gap:12px\}/);
  assert.doesNotMatch(CSS,/\.home \.tiles\{[^}]*max-height:\d/);
});
