import test from 'node:test';
import assert from 'node:assert/strict';
test('deliberately failing, to see the check go red', () => { assert.equal(1, 2); });
