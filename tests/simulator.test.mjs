import { test } from 'node:test';
import assert from 'node:assert/strict';
import rates from '../orders.js';
import simulator from '../simulator.js';

const { stockFor, demoPrice } = rates;
const { newBox, copyBoxes, numeric, quotesFor, sharePage } = simulator;

test('both US service totals are for the same stored inventory', () => {
  const boxes = stockFor('DEMO-1002').boxes;
  const [yun, fedex] = quotesFor('US', boxes, demoPrice);
  assert.deepEqual([yun.carrier, yun.result.total], ['YUN', 36]);
  assert.deepEqual([fedex.carrier, fedex.result.total, fedex.result.local], ['FEDEX', 59, 13]);
  assert.equal(fedex.result.total - yun.result.total, 23);
});

test('packing adjustments leave the snapshot and restorable price intact', () => {
  const boxes = stockFor('DEMO-1001').boxes;
  const draft = copyBoxes(boxes);
  draft[0].cm[2] = 12;
  const totals = list => quotesFor('US', list, demoPrice).map(o => o.result.total);
  assert.deepEqual(totals(draft), [36, 57]);
  assert.deepEqual(totals(boxes), [36, 59]);
  assert.deepEqual(totals(copyBoxes(boxes)), [36, 59]);
});

test('empty inputs never turn into zero; an explicit zero declared value is valid', () => {
  for (const v of ['', ' ', null, '-3', 'infinity', '1e999']) assert.equal(numeric(v, true), null);
  assert.equal(numeric('0'), null);
  assert.equal(numeric('0', true), 0);
  assert.equal(numeric('1.25'), 1.25);
  const box = newBox();
  assert.ok(quotesFor('US', [box], demoPrice).every(o => o.result.reason === 'weightMissing'));
  Object.assign(box, { kg: 1, cm: [12, 12, 12] });
  const [yun, fedex] = quotesFor('US', [box], demoPrice);
  assert.equal(yun.result.total, 14);
  assert.equal(fedex.result.reason, 'valueMissing');
});

test('a known destination selects its carrier and currency, an unmapped route gives no amount', () => {
  const boxes = stockFor('DEMO-1001').boxes;
  for (const [to, carrier, currency] of [
    ['JP', 'MIR', 'JPY'], ['TW', 'IDO', 'KRW'], ['HK', 'IDO', 'KRW'],
    ['MO', 'IDO', 'KRW'], ['CA', 'FEDEX', 'USD']
  ]) {
    const [offer] = quotesFor(to, boxes, demoPrice);
    assert.equal(offer.carrier, carrier);
    assert.equal(offer.result.currency, currency);
    assert.equal(offer.result.total, offer.result.details.reduce((n, row) => n + row.cost, 0));
  }
  assert.equal(quotesFor('BR', boxes, demoPrice)[0].result.reason, 'unmapped');
});

test('links share destination, service, mode and language only', () => {
  const state = { country: 'US', carrier: 'FEDEX', lang: 'en', mode: 'manual', order: 'DEMO-1001', boxes: [newBox()] };
  const url = new URL(sharePage('https://example.test/orders.html?order=old#packed', state));
  assert.equal(url.hash, '');
  assert.deepEqual(Object.fromEntries(url.searchParams), { to: 'US', service: 'FEDEX', lang: 'en', mode: 'manual' });
  const invalid = new URL(sharePage(url, {country:'CA', carrier:'YUN'}));
  assert.deepEqual(Object.fromEntries(invalid.searchParams), {to:'CA'});
});
