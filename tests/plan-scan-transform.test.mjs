import test from 'node:test';
import assert from 'node:assert/strict';
import { usdz } from './plan-scan-files.mjs';

globalThis.self = globalThis.window = globalThis;
globalThis.location = new URL('http://localhost/');
const { readHome } = await import('../custom_components/windowlit/www/windowlit/fn/plan-import.js');
const near = (a, b) => assert.ok(Math.abs(a - b) <= 0.050001, a + ' expected near ' + b);

// Own centimetre scene: Z up, a rotated parent and local translations and scales.
const shapes = [
  ["Wall_0",300,0,125,600,10,250],["Wall_1",600,200,125,10,400,250],
  ["Wall_2",300,400,125,600,10,250],["Wall_3",0,200,125,10,400,250],
  ["Wall_4",300,200,125,10,400,250],["Door_0",300,145,105,10,90,210],
  ["Window_0",460,0,140,120,10,120]
];
const layer = `#usda 1.0
(
    defaultPrim = "Room"
    metersPerUnit = 0.01
    upAxis = "Z"
)
def Xform "Room"
{
    matrix4d xformOp:transform = ((0,1,0,0),(-1,0,0,0),(0,0,1,0),(100,-800,0,1))
    uniform token[] xformOpOrder = ["xformOp:transform"]
${shapes.map(([name,x,z,y,w,d,h])=>`    def Cube "${name}"
    {
        double size = 1
        double3 xformOp:translate = (${x},${-z},${y})
        float3 xformOp:scale = (${w},${d},${h})
        uniform token[] xformOpOrder = ["xformOp:translate","xformOp:scale"]
    }`).join("\n")}
}
`;

// Binary copy of the exact layer above, generated once with OpenUSD 26.11:
// Sdf.Layer.FindOrOpen('turned.usda').Export('turned.usdc'). No parser tools needed in CI.
const binary = Buffer.from(
  'UFhSLVVTREMACAAAAAAAAK4FAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAAAAAAAAAAAHsUrkfheoQ/AQAAAAAAAAABAAAABwAAAAAAAAALAAAADAAAAA0AAAAOAAAADwAAABAAAAARAAAAAgAAAAAA' +
  'AAASAAAAEwAAAAQAAAAAAAAAFgAAABcAAAAYAAAAEwAAAAAAIEEAALRCAABSQwAAFkQAACBBAAB6QwAAIEEAAMhDAAB6QwAAAAAA' +
  'AAAAAAAAAAAA8D8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA8L8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +
  'AAAAAAAA8D8AAAAAAAAAAAAAAAAAAFlAAAAAAAAAicAAAAAAAAAAAAAAAAAAAPA/AAAAAADAckAAAAAAACBiwAAAAAAAQFpAAAAA' +
  'AADAckAAAAAAAAAAAAAAAAAAQF9AAAAAAADAgkAAAAAAAABpwAAAAAAAQF9AAAAAAADAckAAAAAAAAB5wAAAAAAAQF9AAAAAAAAA' +
  'AAAAAAAAAABpwAAAAAAAQF9AAAAAAADAckAAAAAAAABpwAAAAAAAQF9AAAAAAADAfEAAAAAAAAAAAAAAAAAAgGFAAAAAAAEAAAAA' +
  'AAAAEgAAAAAAAAACAAAAAAAAABcAAAAYAAAAIQAAAAAAAAAcAQAAAAAAAPsAAAAAAAAAAPJROy0pAFJvb20AZGVmYXVsdFByaW0A' +
  'bWV0ZXJzUGVyVW5pdABaAHVwQXhpcwBwcmltQ2hpbGRyZW4AAHNwZWNpZmllcgBYZm9ybQB0eXBlTmFtZQBXYWxsXzAAV2FsbF8x' +
  'DgASMgcAEjMHAPAQNABEb29yXzAAV2luZG93XzAAeGZvcm1PcDp0cmFucwwABBIA9AtPcmRlcgBwcm9wZXJ0aWVzAEN1YmUAc2l6' +
  'ZSIAAjQANmxhdBIAoHNjYWxlAGN1c3TYAPQCb3VibGUAdmFyaWFiaWxpdHnrAPMBAGZsb2F0MwBtYXRyaXg0ZCsAoDMAdG9rZW5b' +
  'XQAAAAAAAAAAACEAAAAAAAAAJwAAAAAAAAAA8BUAAAAAVVVVVUAVAFQAAgECAQIC/A72CgXxEQHuEu4S7hLuEQG7AAAAAAAAAAAg' +
  'AQABADALQFgHAEEACQAECAAxC0BgCAARKQYAUAAAKkAJBwBBAAtAbAgAMykAkAgAERUIADELQKAIAAQwADEBQBoQACELQAcAwQAs' +
  'QAAAgD8AAAlAHREAMQtAuAgAMxgAxAgAE9AIAJF4CngAAAAYQB4QADELQNwIADEPAB8IADELQFyxADMXAHQIABOMCAATpAgAE7wI' +
  'ABPUCAAT7AgAEyBAAAEPAFAALEAIAhEAoAuAGAIAAAAAC4BZAAAAAAAAAGAAAAAAAAAAAPBOCwAAAFVVVUUVVVRRRRVVUEEEFVRQ' +
  'QQUVVVQBAAEBAfwFAQEB+AUEAfYBAQHyBP4D8AT+BO8E/gXuBP4G7Qn5COv3Cun36PcM5/cN5vcO5fcP5PcQ4xMBAeATAQLfJwAA' +
  'AAAAAAAnAAAAAAAAAB8AAAAAAAAAAPkFCAAAABUVVFBBBRVUUAEAARbjBwcDAFAHB+MHBzEAAAAAAAAAAPAfBAAAAFVVVFFFFVVU' +
  'UQUH+u3/I9r+AR7f/gEf3v4BIN3+ASHc/gEi2/4BJNn+AR8AAAAAAAAAAPgFAAAAABEFFVRQQQUVVBD/AQX7/gcDAFD7/gEB/icA' +
  'AAAAAAAAEgAAAAAAAAAA8AABAAAAAQAAAAAAAAAAAAAkAAAAAAAAAADwEgAAAAAUAAQAVVFVVQEABQUEBQUF+wUFBQUFBQUFBQUF' +
  'BRQAAAAAAAAAAPACAAAAAAUABAAAAAAAAAAH//sGAAAAAAAAAFRPS0VOUwAAAAAAAAAAAAAoAgAAAAAAABMBAAAAAAAAU1RSSU5H' +
  'UwAAAAAAAAAAADsDAAAAAAAACAAAAAAAAABGSUVMRFMAAAAAAAAAAAAAQwMAAAAAAAD6AAAAAAAAAEZJRUxEU0VUUwAAAAAAAAA9' +
  'BAAAAAAAAHAAAAAAAAAAUEFUSFMAAAAAAAAAAAAAAK0EAAAAAAAAlwAAAAAAAABTUEVDUwAAAAAAAAAAAAAARAUAAAAAAABqAAAA' +
  'AAAAAA==', 'base64');

for (const [format, bytes] of [['USDA', layer], ['USDC', binary]]) {
  test(format + ' cube scan preserves wall positions, both rooms and openings after changing axes and units', async () => {
    const { plan } = await readHome(new File([usdz(bytes)], 'turned.usdz'));
    assert.deepEqual([plan.wallList.length, plan.room.length, plan.openings.length], [5, 2, 2]);
    for (const [x, z, a, b] of [[1, 2, 5, 2], [1, 8, 5, 8], [1, 2, 1, 8], [5, 2, 5, 8], [1, 5, 5, 5]]) {
      const match = (u, v) => Math.hypot(u[0] - x, u[1] - z) < 0.05 && Math.hypot(v[0] - a, v[1] - b) < 0.05;
      assert.ok(plan.wallList.some(w => match(w.a, w.b) || match(w.b, w.a)));
    }
    const bounds = plan.room.map(r => [0, 1].flatMap(i => {
      const positions = r.p.map(a => a[i]);
      return [Math.min(...positions), Math.max(...positions)];
    })).sort((a, b) => a[2] - b[2]).flat();
    [1.05, 4.95, 2.05, 4.95, 1.05, 4.95, 5.05, 7.95].forEach((value, i) => near(bounds[i], value));
    for (const [type, x, z, width, height, sill] of [['door', 2.45, 5, 0.9, 2.1, 0], ['windowPane', 1, 3.4, 1.2, 1.2, 0.8]]) {
      const o = plan.openings.find(e => e.type === type), w = plan.wallList.find(w => w.id === o.wall);
      const len = Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]);
      [x, z].forEach((value, i) => near(w.a[i] + (w.b[i] - w.a[i]) * o.pos / len, value));
      near(o.width, width); near(o.height, height); near(o.sill, sill);
    }
  });
}
