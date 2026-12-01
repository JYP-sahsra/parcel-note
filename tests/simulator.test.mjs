import {test} from 'node:test';
import assert from 'node:assert/strict';
import customer from '../simulator.js';
import rates from '../orders.js';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../orders.html',import.meta.url),'utf8');
test('both orders estimate the full stored quantity and the same standard packing',()=>{
  const a=customer.sampleLookup('demo-1001');assert.deepEqual(a,customer.sampleLookup('DEMO-1002'));
  assert.equal(a.units,6);assert.equal(a.orderCount,2);assert.deepEqual(a.projection.boxes.map(b=>b.size),['소']);
});
test('empty and unknown inventory stay distinct',()=>{assert.equal(customer.sampleLookup('unknown'),null);assert.deepEqual(customer.sampleLookup('DEMO-3001').projection.boxes,[]);});
test('supported logistics options quote automatically without user dimensions',()=>{
  const boxes=customer.sampleLookup('DEMO-1001').projection.boxes;
  for(const cc of ['US','JP','TW','HK','MO','CA']) for(const carrier of rates.carriers(cc)) assert.ok(rates.demoPrice(cc,carrier,boxes).total>0);
  assert.equal(rates.demoPrice('ZZ','FEDEX',boxes).reason,'unmapped');assert.doesNotMatch(html,/type="number"|data-mode="manual"/);
});
test('share strips all identifiers and custom values',()=>{
 const u=new URL(customer.publicLink('https://example.test/orders.html?order=secret#box','US','FEDEX','en'));
 assert.deepEqual(Object.fromEntries(u.searchParams),{to:'US',service:'FEDEX',lang:'en'});assert.equal(u.hash,'');
});
