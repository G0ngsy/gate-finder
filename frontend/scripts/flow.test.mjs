import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// Exercise the actual pure reducer without importing React Native into Node.
const source = await readFile(new URL('../src/flow.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } });
const { flowReducer: reduce, initialFlow } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const day = '2026-12-08';
const flight = { flight_no: 'KE723', destination: '오사카', gate: '26', terminal: 'T1', map_key: 't1', status: '탑승 준비', scheduled_at: '202612081200', estimated_at: '' };
const response = (flights = [flight]) => ({ flight_no: 'KE723', departure_date: day, checked_at: '2026-12-08T09:00:00+09:00', flights });
function saved() {
  let state = reduce(initialFlow(day), { type: 'EDIT', key: 'flight', value: 'KE723' });
  state = reduce(state, { type: 'START', id: 1, kind: 'lookup' });
  return reduce(state, { type: 'RESULT', id: 1, data: response() });
}

test('a single match registers the gate home with a separate saved draft', () => {
  const state = saved();
  assert.equal(state.screen, 'home');
  assert.equal(state.active.data.flights[0].gate, '26');
  assert.equal(state.active.draft.flight, 'KE723');
  assert.equal(state.active.stale, false);
});
test('multiple matches require explicit selection', () => {
  let state = reduce(initialFlow(day), { type: 'START', id: 3, kind: 'lookup' });
  state = reduce(state, { type: 'RESULT', id: 3, data: response([flight, { ...flight, gate: '230', scheduled_at: '202612081800' }]) });
  assert.equal(state.screen, 'choose');
  assert.equal(state.active, null);
  state = reduce(state, { type: 'SELECT', index: 1 });
  assert.equal(state.screen, 'home');
  assert.equal(state.active.data.flights[state.active.index].gate, '230');
});
test('navigation and edited inputs reject late lookup and analysis responses', () => {
  for (const cancel of [{ type: 'NAV', screen: 'map' }, { type: 'EDIT', key: 'flight', value: 'KE999' }]) {
    let state = reduce(initialFlow(day), { type: 'START', id: 7, kind: 'analysis' });
    state = reduce(state, cancel);
    assert.equal(reduce(state, { type: 'ANALYZED', id: 7, ticket: { flight_no: 'KE723' } }), state);
    assert.equal(reduce(state, { type: 'RESULT', id: 7, data: response() }), state);
    assert.equal(reduce(state, { type: 'ERROR', id: 7, message: 'old failure' }), state);
  }
});
test('recognized fields enter editable confirmation without registering', () => {
  let state = reduce(initialFlow(day), { type: 'START', id: 9, kind: 'analysis' });
  state = reduce(state, { type: 'ANALYZED', id: 9, ticket: { flight_no: 'KE723', gate: '15', destination: '오사카', departure_time: '12:00' } });
  assert.equal(state.screen, 'confirm');
  assert.equal(state.draft.day, day);
  assert.equal(state.draft.gate, '15');
  assert.equal(state.active, null);
});
test('failed or empty refresh retains timestamp and marks previous information', () => {
  for (const event of [{ type: 'ERROR', id: 2, message: 'offline' }, { type: 'RESULT', id: 2, data: response([]) }]) {
    let state = saved();
    const timestamp = state.active.data.checked_at;
    state = reduce(reduce(state, { type: 'START', id: 2, kind: 'refresh' }), event);
    assert.equal(state.active.stale, true);
    assert.equal(state.active.data.checked_at, timestamp);
    assert.equal(state.active.data.flights[0].gate, '26');
    assert.ok(state.error);
  }
});
test('refresh follows scheduled identity instead of the first returned flight', () => {
  let state = reduce(saved(), { type: 'START', id: 2, kind: 'refresh' });
  state = reduce(state, { type: 'RESULT', id: 2, data: response([{ ...flight, scheduled_at: '202612081900', gate: '99' }, { ...flight, gate: '28' }]) });
  assert.equal(state.active.index, 1);
  assert.equal(state.active.previousGate, '26');
  assert.equal(state.active.stale, false);
});
test('refresh requires selection when the original departure is missing', () => {
  let state = reduce(saved(), { type: 'START', id: 2, kind: 'refresh' });
  state = reduce(state, { type: 'RESULT', id: 2, data: response([{ ...flight, scheduled_at: '202612081900' }]) });
  assert.equal(state.screen, 'choose');
  assert.equal(state.active.stale, true);
});
test('cancelling another registration preserves the original saved flight', () => {
  let state = reduce(saved(), { type: 'NEW', day, screen: 'photo' });
  state = reduce(state, { type: 'EDIT', key: 'flight', value: 'KE999' });
  state = reduce(state, { type: 'NAV', screen: 'home' });
  assert.equal(state.active.draft.flight, 'KE723');
  state = reduce(state, { type: 'EDIT_ACTIVE' });
  assert.equal(state.draft.flight, 'KE723');
  assert.equal(state.screen, 'confirm');
});
test('removing a registered flight clears result, selection and draft', () => {
  assert.deepEqual(reduce(saved(), { type: 'REMOVE', day }), initialFlow(day));
});
