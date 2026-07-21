const test = require('node:test');
const assert = require('node:assert/strict');

test('chat controller can be loaded without ESM runtime errors', () => {
  const controller = require('../dist/controllers/chat.controller.js');
  assert.ok(controller);
});

test("chat system prompt instructs Arabic references and same-language replies", () => {
  const {
    buildChatSystemPrompt,
  } = require("../dist/controllers/chat.controller.js");
  const prompt = buildChatSystemPrompt();

  assert.match(prompt, /same language as the user's input/i);
  assert.match(prompt, /Arab(?:ic)? verse/i);
  assert.match(prompt, /Hadith/i);
  assert.match(prompt, /original Arabic text/i);
});
