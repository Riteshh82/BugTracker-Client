import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  seriesFromAggregate,
  pieSeries,
  bugsOverTimeSeries,
  hasChartData,
} from './dashboardData.js';

test('seriesFromAggregate zero-fills missing categories in order', () => {
  const out = seriesFromAggregate(
    [{ _id: 'Open', count: 3 }],
    ['Open', 'Fixed', 'Verified'],
    { Open: '#00f' }
  );
  assert.deepEqual(out.map((d) => [d.name, d.count]), [
    ['Open', 3],
    ['Fixed', 0],
    ['Verified', 0],
  ]);
  assert.equal(out[0].fill, '#00f');
});

test('seriesFromAggregate tolerates empty/null aggregates (chart bug shape)', () => {
  assert.equal(hasChartData(seriesFromAggregate([], ['Open'])), false);
  assert.equal(hasChartData(seriesFromAggregate(null, ['Open'])), false);
  assert.deepEqual(pieSeries([], ['High']), []);
});

test('pieSeries drops zero slices and labels null groups Unknown', () => {
  const out = pieSeries(
    [{ _id: null, count: 2 }, { _id: 'High', count: 1 }],
    ['High', 'Low']
  );
  assert.deepEqual(out.map((d) => d.name), ['High', 'Unknown']);
});

test('bugsOverTimeSeries fills 30 days with zeros', () => {
  const today = new Date(2026, 11, 24);
  const out = bugsOverTimeSeries([{ _id: '2026-12-24', count: 5 }], 30, today);
  assert.equal(out.length, 30);
  assert.equal(out[29].count, 5);
  assert.equal(out[0].count, 0);
  assert.equal(out[29].date, '12-24');
});
