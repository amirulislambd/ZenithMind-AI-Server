const test = require('node:test');
const assert = require('node:assert/strict');
const { RuleBasedAgent } = require('../dist/lib/agentic.js');

test('builds a structured plan for burnout-related help', () => {
  const agent = new RuleBasedAgent();
  const result = agent.processMessage('I feel burned out and cannot focus');

  assert.equal(result.goalReached, true);
  assert.ok(result.content.includes('burnout'));
  assert.ok(result.plan.length >= 3);
  assert.ok(result.suggestions.length >= 3);
});

test('asks for more details when the request is too vague', () => {
  const agent = new RuleBasedAgent();
  const result = agent.processMessage('help');

  assert.equal(result.goalReached, false);
  assert.ok(result.content.includes('Tell me'));
});
