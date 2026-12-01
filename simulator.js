"use strict";
const rateData=typeof module!=="undefined"&&module.exports?require("./orders.js"):{stockFor,carriers,demoPrice};
const sizes=["소","중","대","특대"];
const enSizes=["Small","Medium","Large","Extra large"];
const sampleCartons=[
  {size:"소",capacity:8,cm:[36,25,20]}, {size:"중",capacity:18,cm:[48,34,29]},
  {size:"대",capacity:32,cm:[60,40,36]}, {size:"특대",capacity:48,cm:[68,48,43]}
];
function sampleLookup(order){
  const stock=rateData.stockFor(order);
  if(!stock)return null;
  const boxes=[];
  let remaining=stock.units;
  const netWeight=stock.boxes.reduce((sum,b)=>sum+b.kg,0);
  const declared=stock.boxes.reduce((sum,b)=>sum+b.value,0);
  while(remaining>0){
    const box=sampleCartons.find(c=>c.capacity>=remaining)||sampleCartons[3];
    const qty=Math.min(box.capacity,remaining);
    boxes.push({size:box.size,kg:Math.round((netWeight*qty/stock.units+.2)*100)/100,cm:[...box.cm],nominal:[...box.cm],value:declared*qty/stock.units});
    remaining-=qty;
  }
  return {units:stock.units,orderCount:stock.orderCount,asOf:stock.asOf.slice(0,10),projection:{boxes}};
}
function publicLink(href,cc,service,lang){
  const u=new URL(href);u.search="";u.hash="";
  if(/^[A-Z]{2}$/.test(cc)){u.searchParams.set("to",cc);if(rateData.carriers(cc).includes(service))u.searchParams.set("service",service);}
  if(lang==="en")u.searchParams.set("lang","en");return u.href;
}
function mountCustomer(){
  const $=id=>document.getElementById(id), qp=new URLSearchParams(location.search);
  let lang=qp.get("lang")==="en"?"en":"ko", cc=qp.get("to")||"US";
  if(!/^[A-Z]{2}$/.test(cc))cc="US";
  let service=qp.get("service")||"", record=sampleLookup("DEMO-1001");
  let unknown=false;
  const choose=(ko,en)=>lang==="ko"?ko:en;
  const elem=(tag,cls,value)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(value!=null)el.textContent=value;return el;};
  const money=(n,c)=>new Intl.NumberFormat(lang==="ko"?"ko-KR":"en-US",{style:"currency",currency:c,currencyDisplay:"code",maximumFractionDigits:["KRW","JPY"].includes(c)?0:2,minimumFractionDigits:0}).format(n);
  const number=n=>Number.isFinite(n)?new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(n):"—";
  const name=s=>lang==="ko"?s:enSizes[sizes.indexOf(s)];
  const carrierName=k=>({YUN:choose("윤 · DDP","YunExpress · DDP"),FEDEX:cc==="US"?"FedEx · DDU":"FedEx",MIR:choose("미르","MIR"),IDO:choose("아이두","IDO")})[k];
  function countryName(code){try{return new Intl.DisplayNames([lang],{type:"region"}).of(code);}catch{return code;}}
  function pair(parent,label,value){parent.append(elem("dt",null,label),elem("dd",null,value));}
  function packRows(parent,boxes){
    for(const size of sizes){
      const same=boxes.filter(x=>x.size===size);if(!same.length)continue;
      const row=elem("div","packrow");
      const dims=same[0].nominal||same[0].cm;
      row.append(elem("strong",null,name(size)+choose(" 박스"," box")),elem("span","sub",dims.map(number).join(" × ")+" cm"),elem("b",null,"× "+same.length));parent.append(row);
    }
  }
  function labels(){
    const labels={title:choose("출고 예상 배송비","Shipping estimate"),intro:choose("주문번호로 전체 보관 재고를 확인하고, 도착국과 배송사를 선택하세요.","Check all stored inventory for an order, then select the destination and service."),
      basis:choose("가상 주문 · 예시 운임","Sample inventory and rates"),
      lookupTitle:choose("보관 재고 조회", "Stored inventory"),orderLabel:choose("예시 주문번호","Sample order number"),submit:choose("조회","Look up"),
      example:choose("DEMO-1001 예시 보기","Use DEMO-1001"),
      routeTitle:choose("배송 구간","Shipping route"),fromLabel:choose("출발","From"),from:choose("대한민국","South Korea"),toLabel:choose("도착국","Destination"),otherLabel:choose("국가 코드","Country code"),
      packingTitle:choose("예상 박스 구성","Expected packing"),costTitle:choose("배송 옵션별 예상 금액","Shipping options"),estimateBasis:choose("예시 요율 기준","Demo rates"),
      share:choose("조회 화면 링크 복사","Copy page link"),foot:choose("배송 요청 단계 기준입니다. 상품대금과 사입비는 제외합니다.","Estimates cover dispatch. Merchandise and procurement fees are excluded.")};
    for(const [key,value] of Object.entries(labels))$(key).textContent=value;
    document.documentElement.lang=lang;document.title=labels.title+" · Parcel Note";$("language").textContent=choose("English","한국어");
    $("sharePanel").hidden=!/^https?:$/.test(location.protocol);

    const regions=["US","JP","TW","HK","MO","CA","AU","FR","DE","GB","SG","NZ","MX"];
    const keys=[...new Set(regions)];const sel=$("country");
    sel.replaceChildren(...keys.map(c=>new Option(countryName(c),c)),new Option(choose("기타 국가","Other country"),"other"));
    sel.value=keys.includes(cc)?cc:"other";$("otherWrap").hidden=sel.value!=="other";$("other").value=sel.value==="other"?cc:"";
  }
  function stock(){
    const host=$("inventory"),packing=$("packing");host.replaceChildren();packing.replaceChildren();

    if(!record){host.append(elem("p","empty",unknown?choose("조회 결과가 없습니다. 입력한 번호와 자료를 확인하세요.","No result. Check the order number."):choose("주문번호를 조회하세요.","Look up an order.")));return;}
    host.append(elem("p","count",number(record.units)+choose("개"," units")),elem("p","helper",choose("같은 고객의 보관 재고 · 주문 "+record.orderCount+"건 · "+record.asOf,"All stored units across "+record.orderCount+" orders · "+record.asOf)));
    const p=record.projection;
    if(!p||!p.boxes.length){packing.append(elem("p","empty",!record.units?choose("출고 가능한 재고가 없습니다.","No stock available to ship."):choose("비슷한 과거 출고가 충분하지 않습니다.","Insufficient comparable shipments.")));}else{
      packing.append(elem("p","packtotal",choose("예상 ","Expected ")+p.boxes.length+choose("박스"," box(es)")));packRows(packing,p.boxes);
    }
  }
  function amounts(){
    const host=$("offers"),detail=$("details");host.replaceChildren();detail.replaceChildren();$("shareUrl").hidden=true;
    $("routeText").textContent=choose("대한민국","South Korea")+" → "+(/^[A-Z]{2}$/.test(cc)?countryName(cc):"—");
    if(!record?.projection?.boxes.length||!/^[A-Z]{2}$/.test(cc)){detail.textContent=choose("조회 가능한 재고와 도착국을 확인하세요.","Select available stock and a destination.");return;}
    const boxes=record.projection.boxes, options=rateData.carriers(cc);
    if(!options.includes(service))service=options[0];
    const flags={unmapped:choose("등록된 권역 요율이 없습니다.","No registered zone rate."),outOfRange:choose("운임표 중량 범위를 초과합니다.","Outside the rate table."),weightMissing:choose("포장 정보 확인 필요","Packing data needed")};
    for(const k of options){
      const q=rateData.demoPrice(cc,k,boxes);
      const btn=elem("button","option");btn.type="button";btn.setAttribute("aria-pressed",String(service===k));
      const scope=q.scope==="included"?choose("관부가세 포함 조건","Import charges included"):q.scope==="estimatedLocal"?choose("예상 현지 비용 포함","Includes estimated local charges"):choose("국제운임","International freight");
      btn.append(elem("span","service",carrierName(k)),elem("strong","sum",q.reason?"—":money(q.total,q.currency)),elem("span","desc",q.reason?(q.note||flags[q.reason]||choose("확인 필요","Unavailable")):scope));
      btn.onclick=()=>{service=k;amounts();host.querySelector('[aria-pressed="true"]').focus();};host.append(btn);
      if(k===service&&!q.reason){
        const dl=elem("dl","lines");
        pair(dl,choose("예상 과금중량","Estimated chargeable weight"),number(q.weight)+" kg");if(q.local!=null){pair(dl,choose("국제운임","Freight"),money(q.freight,q.currency));pair(dl,choose("예상 현지 비용","Estimated local charges"),money(q.local,q.currency));}
        detail.append(dl);if(q.note)detail.append(elem("p","helper",q.note));
      }
    }
  }
  function render(){labels();stock();amounts();}
  function find(key){unknown=true;record=sampleLookup(key);stock();amounts();}
  $("order").value="DEMO-1001";$("order").placeholder="DEMO-1001";
  $("lookup").onsubmit=e=>{e.preventDefault();find($("order").value.trim());};
  $("order").oninput=()=>{unknown=false;record=null;stock();amounts();};
  $("example").onclick=()=>{
    $("order").value="DEMO-1001";record=sampleLookup("DEMO-1001");render();
  };
  $("country").onchange=e=>{cc=e.target.value==="other"?"":e.target.value;service="";render();if(!cc)$("other").focus();};
  $("other").oninput=e=>{cc=e.target.value.trim().toUpperCase();service="";amounts();};
  $("language").onclick=()=>{lang=choose("en","ko");render();};
  $("share").onclick=async()=>{const field=$("shareUrl");field.value=publicLink(location.href,cc,service,lang);field.hidden=false;try{await navigator.clipboard.writeText(field.value);}catch{field.select();}};
  render();
}
if(typeof module!=="undefined"&&module.exports)module.exports={sampleLookup,publicLink};
