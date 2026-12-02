"use strict";

// Dimensions are centimeters; weights are kilograms. Products are packed folded.
const exampleCartons = [
  {size:"소", cm:[36,25,20], inside:[35,24,19], tare:.23, limit:6},
  {size:"중", cm:[48,34,29], inside:[47,33,28], tare:.42, limit:14},
  {size:"대", cm:[60,40,36], inside:[59,39,35], tare:.65, limit:24}
];

function validDims(x) {
  return Array.isArray(x) && x.length===3 && x.every(v=>Number.isFinite(v) && v>0);
}
function volume(x){return x[0]*x[1]*x[2];}

function groupReady(lots, catalog) {
  const orders=new Map();
  for(const lot of lots){
    if(lot.state!=="stored" || lot.qty===0)continue;
    if(!Number.isSafeInteger(lot.qty)||lot.qty<0)throw Error("Invalid available quantity");
    if(!orders.has(lot.order))orders.set(lot.order,new Map());
    const products=orders.get(lot.order);
    const line=products.get(lot.sku)||{sku:lot.sku,product:catalog.get(lot.sku)||null,qty:0};
    line.qty+=lot.qty;products.set(lot.sku,line);
  }
  return [...orders].sort(([a],[b])=>a.localeCompare(b)).map(([order,items])=>{
    const lines=[...items.values()];
    return {order,lines,units:lines.reduce((sum,x)=>sum+x.qty,0)};
  });
}

function emptyCarton(spec) {
  return {spec,slots:[spec.inside],mass:spec.tare,items:[]};
}
function place(carton,unit) {
  if(carton.mass+unit.kg>carton.spec.limit+1e-9)return false;
  const [l,w,h]=unit.cm;
  const turns=[[l,w,h],[l,h,w],[w,l,h],[w,h,l],[h,w,l],[h,l,w]];
  let best=null;
  for(const [index,slot] of carton.slots.entries()){
    for(const dims of turns){
      if(dims.some((v,j)=>v>slot[j]+1e-9))continue;
      const score=volume(slot)-volume(dims);
      const footprint=dims[0]*dims[1];
      if(!best||score<best.score||(score===best.score&&footprint>best.footprint))best={index,dims,score,footprint};
    }
  }
  if(!best)return false;
  const [x,y,z]=carton.slots[best.index], [a,b,c]=best.dims;
  // Split only the occupied slot into disjoint pieces. No item may straddle a wall.
  const leftovers=[[x-a,y,z],[a,y-b,z],[a,b,z-c]].filter(s=>s.every(n=>n>1e-8));
  carton.slots.splice(best.index,1,...leftovers);
  carton.mass+=unit.kg;carton.items.push(unit);return true;
}
function packOrders(orders,cartons=exampleCartons) {
  const units=[];
  for(const order of orders)for(const line of order.lines){
    const p=line.product;
    if(!p||!validDims(p.cm)||!Number.isFinite(p.kg)||p.kg<=0)return {boxes:[],reason:"missing"};
    if(units.length+line.qty>2500)return {boxes:[],reason:"review"};
    const item={...p,order:order.order,sku:line.sku};
    for(let i=0;i<line.qty;i++)units.push(item);
  }
  units.sort((a,b)=>volume(b.cm)-volume(a.cm)||b.kg-a.kg||a.sku.localeCompare(b.sku));
  const batches=[];
  for(const item of units){
    if(batches.some(c=>place(c,item)))continue;
    const bin=emptyCarton(cartons[cartons.length-1]);
    if(!place(bin,item))return {boxes:[],reason:"oversized"};
    batches.push(bin);
  }
  const boxes=batches.map(batch=>{
    let best=batch;
    for(const spec of cartons.slice(0,-1)){
      const trial=emptyCarton(spec);
      if(batch.items.every(item=>place(trial,item))){best=trial;break;}
    }
    const declared=best.items.every(p=>Number.isFinite(p.usd)&&p.usd>=0)
      ?best.items.reduce((sum,p)=>sum+p.usd,0):null;
    return {size:best.spec.size,cm:best.spec.cm,kg:Math.round(best.mass*10000)/10000,
      units:best.items.length,value:declared,orders:[...new Set(best.items.map(p=>p.order))]};
  });
  return {boxes};
}
function buildInventory(lots,catalog,asOf,cartons=exampleCartons) {
  const orders=groupReady(lots,catalog);
  return {orders,units:orders.reduce((sum,o)=>sum+o.units,0),orderCount:orders.length,asOf,projection:packOrders(orders,cartons)};
}
if(typeof module!=="undefined"&&module.exports)module.exports={exampleCartons,groupReady,packOrders,buildInventory,validDims};
