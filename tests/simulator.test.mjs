import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import customer from '../simulator.js';
import model from '../inventory.js';
import rates from '../orders.js';

test('any own order finds all remaining orders and groups only eligible units and SKUs',()=>{
  const a=customer.sampleLookup('DEMO-1001');
  for(const k of ['demo-1002','DEMO-0999'])assert.deepEqual(a,customer.sampleLookup(k));
  assert.deepEqual(a.orders.map(o=>[o.order,o.units,o.lines.length]),[['DEMO-1001',3,2],['DEMO-1002',3,2]]);
  assert.equal(a.units,6);assert.equal(a.orderCount,2);
  assert.deepEqual(a.projection.boxes.map(b=>[b.size,b.units,b.kg]),[['중',6,3.72]]);
  assert.ok(a.orders.every(o=>o.lines.every(l=>l.product.option && l.product.image)));
  assert.equal(customer.sampleLookup('unknown'),null);assert.equal(customer.sampleLookup('DEMO-3001').orders.length,0);
  assert.deepEqual(customer.sampleLookup('DEMO-2001').orders.map(o=>o.order),['DEMO-2001']);
});
test('partial requests do not remove the remaining unrequested units',()=>{
 const catalog=new Map([['x',{cm:[1,1,1],kg:1}]]);
 const lots=['stored','requested','shipped','inbound','held','cancelled','returned','stored'].map((state,i)=>({order:'A',sku:'x',state,qty:i===7?2:1}));
 const a=model.buildInventory(lots,catalog,'sample');
 assert.deepEqual([a.units,a.orderCount,a.orders[0].lines.length,a.projection.boxes.length],[3,1,1,1]);
});
test('packing handles rotation, gross weight, dimensions, missing data, and an oversized single item',()=>{
 const ship=(p,qty=1,cartons=model.exampleCartons)=>model.packOrders([{order:'a',lines:[{sku:'x',product:p,qty}]}],cartons);
 assert.equal(ship({kg:1,cm:[17,32,19]}).boxes[0].size,'소');
 assert.equal(ship({kg:16,cm:[4,4,4]},2).boxes.length,2);
 assert.equal(ship({kg:2,cm:[65,1,1]}).reason,'oversized');
 assert.equal(ship({kg:28,cm:[2,2,2]}).reason,'oversized');
 assert.equal(ship({kg:null,cm:[4,4,4]}).reason,'missing');
 const cubes=[{size:'소',inside:[4,4,4],cm:[5,5,5],limit:5,tare:1}];
 assert.equal(ship({cm:[3,3,3],kg:1},2,cubes).boxes.length,2);
 const a=customer.sampleLookup('DEMO-4001');
 assert.equal(a.projection.boxes.length,2);assert.equal(a.projection.boxes.reduce((n,b)=>n+b.units,0),19);
 assert.ok(a.projection.boxes.every(b=>['소','중','대'].includes(b.size)));
});
test('chargeable weights use carrier divisors per carton before rounding',()=>{
 const boxes=customer.sampleLookup('DEMO-1001').projection.boxes;
 const y=rates.demoPrice('US','YUN',boxes), f=rates.demoPrice('US','FEDEX',boxes);
 assert.equal(y.weight,8);assert.equal(y.total,42);assert.equal(f.weight,9.5);assert.equal(f.total,68.2);
 assert.equal(y.details[0].actual,3.72);assert.equal(y.details[0].dimensional,48*34*29/6000);
 assert.equal(f.details[0].divisor,5000);
 const dense=[{cm:[8,8,8],kg:2.1,value:1},{cm:[8,8,8],kg:1.1,value:1}];
 assert.equal(rates.demoPrice('US','YUN',dense).weight,4);
 for(const cc of ['JP','TW','HK','MO','CA'])assert.ok(rates.demoPrice(cc,rates.carriers(cc)[0],boxes).total>0);
});
test('sample product photos are packaged locally and sharing excludes stock information',()=>{
 for(const p of rates.sampleCatalog.values()){
   const file=readFileSync(new URL('../assets/'+p.image+'.webp',import.meta.url));assert.equal(file.toString('ascii',8,12),'WEBP');
 }
 const u=new URL(customer.publicLink('https://example.test/orders.html?customer=secret#lot','US','FEDEX','en'));
 assert.deepEqual(Object.fromEntries(u.searchParams),{to:'US',service:'FEDEX',lang:'en'});assert.equal(u.hash,'');
});


test('order lines reconcile to orders, carton contents and gross weight',()=>{
  const r=customer.sampleLookup('DEMO-1001');
  const [a,b]=r.orders;assert.deepEqual(a.lines.map(l=>l.netKg),[.56,.54]);
  assert.deepEqual([a.netKg,b.netKg],[1.1,2.2]);
  const [box]=r.projection.boxes;
  assert.equal(box.tare,.42);assert.equal(box.kg,3.72);
  assert.ok(Math.abs(box.netKg-r.netKg)<1e-9);
  assert.ok(Math.abs(r.netKg+box.tare-box.kg)<1e-9);
  assert.deepEqual(box.orderUnits.map(l=>l.qty),[3,3]);
  assert.deepEqual(box.rejected.map(t=>[t.size,t.reason,t.capacity]),[['소','volume',15960]]);
  assert.equal(box.productVolume,21498);
});
test('packing evidence distinguishes geometry from a true weight or volume limit',()=>{
  function evidence(cm,kg,qty=1){return model.packOrders([{order:'test',lines:[{sku:'x',qty,product:{cm,kg}}]}]).boxes[0];}
  assert.equal(evidence([1,1,1],.2).rejected.length,0);
  assert.equal(evidence([37,3,3],1).rejected[0].reason,'dimensions');
  assert.equal(evidence([1,1,1],7).rejected[0].reason,'weight');
  assert.equal(customer.sampleLookup('DEMO-2001').projection.boxes[0].rejected[0].reason,'layout');
  const bad=model.buildInventory([{order:'a',sku:'x',state:'stored',qty:4}],new Map(),'test');
  assert.equal(bad.netKg,null);assert.equal(bad.projection.reason,'missing');
});
