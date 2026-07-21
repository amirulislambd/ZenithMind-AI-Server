const test = require('node:test');
const assert = require('node:assert/strict');

test('chat controller can be loaded without ESM runtime errors', () => {
  const controller = require('../dist/controllers/chat.controller.js');
  assert.ok(controller);
});
