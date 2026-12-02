"use strict";

// All records and prices in this module are synthetic, including weights and zone assignments.
const sampleOwners = new Map([["DEMO-1001","alpha"],["DEMO-1002","alpha"],["DEMO-0999","alpha"],["DEMO-4001","bulk"],["DEMO-2001","beta"],["DEMO-3001","empty"]]);
const sampleAt = "2026-11-26T09:30:00+09:00";
const sampleCatalog = new Map([
  ["TEE-N", {name:"스트라이프 티셔츠",en:"Breton stripe tee",option:"네이비 · M",enOption:"Navy · M",image:"tee",cm:[25,18,3],kg:.28,usd:18}],
  ["CARD-O",{name:"리브 니트 가디건",en:"Ribbed cardigan",option:"오트밀 · Free",enOption:"Oatmeal · One size",image:"cardigan",cm:[28,21,6],kg:.54,usd:24}],
  ["DEN-L", {name:"스트레이트 데님",en:"Straight-leg jeans",option:"라이트 블루 · S",enOption:"Light blue · S",image:"denim",cm:[29,21,4],kg:.64,usd:30}],
  ["PUFF-G",{name:"퀼팅 패딩 재킷",en:"Quilted jacket",option:"포레스트 · M",enOption:"Forest · M",image:"jacket",cm:[31,23,9],kg:.78,usd:36}]
]);
const snapshots = [
  {owner:"alpha",box:"A",rev:1,state:"inbound",lines:[["DEMO-1001",3]],kg:1.2,cm:[30,24,13],value:58},
  {owner:"alpha",box:"A",rev:2,state:"stored",lines:[["DEMO-1001",2,"TEE-N"],["DEMO-1001",1,"CARD-O"],["DEMO-1002",1,"DEN-L"]],kg:2.1,cm:[32,25,18],value:88},
  {owner:"alpha",box:"B",rev:1,state:"stored",lines:[["DEMO-1002",2,"PUFF-G"]],kg:1.4,cm:[28,20,10],value:42},
  {owner:"alpha",box:"C",rev:1,state:"stored",lines:[["DEMO-1001",2]],kg:1,cm:[22,18,10],value:38},
  {owner:"alpha",box:"C",rev:2,state:"sent",lines:[["DEMO-1001",2]],kg:1,cm:[22,18,10],value:38},
  {owner:"alpha",box:"D",rev:1,state:"reserved",lines:[["DEMO-1002",2]],kg:.8,cm:[20,16,10],value:25},
  {owner:"alpha",box:"E",rev:1,state:"inbound",lines:[["DEMO-1002",1]],kg:null,cm:null,value:25},
  {owner:"beta",box:"F",rev:1,state:"stored",lines:[["DEMO-2001",5,"DEN-L"]],kg:5,cm:[34,27,20],value:115},
  {owner:"bulk",box:"H",rev:1,state:"stored",lines:[["DEMO-4001",14,"PUFF-G"],["DEMO-4001",5,"TEE-N"]],kg:12.32,cm:[60,40,36],value:594},
  {owner:"alpha",box:"I",rev:1,state:"reserved",lines:[["DEMO-0999",2,"TEE-N"]],kg:.7,cm:[20,18,8],value:36},
  {owner:"empty",box:"G",rev:1,state:"sent",lines:[["DEMO-3001",3]],kg:2,cm:[30,24,13],value:47}
];
const sampleZones={CA:"near",MX:"near",SG:"near",DE:"mid",GB:"mid",FR:"mid",AU:"far",NZ:"far"};
const terms={YUN:"DDP",FEDEX:"DDU",MIR:"",IDO:""};
function carriers(cc){if(cc==="US")return ["YUN","FEDEX"];if(cc==="JP")return ["MIR"];if(["TW","HK","MO"].includes(cc))return ["IDO"];return ["FEDEX"];}
function stockFor(order,events=snapshots){
  const owner=sampleOwners.get(String(order).trim().toUpperCase());if(!owner)return null;
  const latest=new Map();
  for(const ev of events){if(ev.owner!==owner)continue;const prev=latest.get(ev.box);if(!prev||ev.rev>prev.rev)latest.set(ev.box,ev);}
  const boxes=Array.from(latest.values()).filter(b=>b.state==="stored");
  return {boxes,units:boxes.reduce((n,b)=>n+b.lines.reduce((v,line)=>v+line[1],0),0),orderCount:new Set(boxes.flatMap(b=>b.lines.map(line=>line[0]))).size,asOf:sampleAt};
}
function demoPrice(cc,carrier,boxes){
  if(!carriers(cc).includes(carrier)||!boxes?.length)return {reason:"unavailable"};
  const zone=sampleZones[cc];if(carrier==="FEDEX"&&cc!=="US"&&!zone)return {reason:"unmapped"};
  const currency=cc==="JP"?"JPY":["TW","HK","MO"].includes(cc)?"KRW":"USD";
  let freight=0,weight=0,declared=0;const details=[];
  for(const box of boxes){
    if(!Number.isFinite(box.kg)||box.kg<=0||!Array.isArray(box.cm)||box.cm.length!==3||box.cm.some(x=>!Number.isFinite(x)||x<=0))return {reason:"weightMissing"};
    const divisor=carrier==="FEDEX"?5000:6000;
    const dimensional=box.cm.reduce((n,v)=>n*v,1)/divisor;
    const kg=Math.max(.5,Math.ceil(Math.max(box.kg,dimensional)*2-1e-9)/2);
    if(kg>30)return {reason:"outOfRange"};
    let cost;
    if(carrier==="YUN")cost=10+kg*4;
    else if(carrier==="MIR")cost=Math.round(930+kg*275);
    else if(carrier==="IDO")cost=Math.ceil(kg/5)*(cc==="TW"?21000:19500);
    else {const sampleRate=cc==="US"?[14,4]:{near:[12,4],mid:[17,5],far:[22,6]}[zone];cost=sampleRate[0]+sampleRate[1]*kg;}
    if(cc==="US"&&carrier==="FEDEX"&&(!Number.isFinite(box.value)||box.value<0))return {reason:"valueMissing"};
    freight+=cost;weight+=kg;declared+=box.value||0;details.push({kg,cost,actual:box.kg,dimensional,divisor});
  }
  const local=cc==="US"&&carrier==="FEDEX"?Math.round(declared*.10*100)/100:null;
  return {currency,weight,freight,local,total:freight+(local??0),details,scope:cc==="US"?(carrier==="YUN"?"included":"estimatedLocal"):"freightOnly"};
}
if(typeof module!=="undefined"&&module.exports)module.exports={stockFor,demoPrice,carriers,snapshots,terms,sampleCatalog};
