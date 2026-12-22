import test from 'node:test';
import assert from 'node:assert/strict';

test('one click and one change after three reconnects', async () => {
  let Editor;
  globalThis.self = globalThis;
  globalThis.window = new EventTarget();
  globalThis.HTMLElement = class { attachShadow() { this.shadowRoot = new EventTarget(); } };
  globalThis.customElements = { get() {}, define(name, type) { Editor = type; } };
  await import('../custom_components/windowlit/www/windowlit/fn/quick-editor.js');
  const editor = new Editor();
  let clicks = 0, changes = 0;
  editor._click = () => clicks++;
  editor._change = () => changes++;
  for (let i = 0; i < 3; i++) {
    editor.connectedCallback();
    editor.disconnectedCallback();
  }
  editor.connectedCallback();
  editor.shadowRoot.dispatchEvent(new Event('click'));
  editor.shadowRoot.dispatchEvent(new Event('change'));
  editor.disconnectedCallback();
  assert.deepEqual([clicks, changes], [1, 1]);
});
