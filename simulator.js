"use strict";
const rateData=typeof module!=="undefined"&&module.exports?require("./orders.js"):{stockFor,carriers,demoPrice,sampleCatalog};
const stockModel=typeof module!=="undefined"&&module.exports?require("./inventory.js"):{buildInventory};
const sizes=["소","중","대"];
const enSizes=["Small","Medium","Large"];
function sampleLookup(order){
  const stock=rateData.stockFor(order);
  if(!stock)return null;
  const lots=stock.boxes.flatMap(box=>box.lines.map(([order,qty,sku])=>({order,qty,sku,state:"stored"})));
  return stockModel.buildInventory(lots,rateData.sampleCatalog,stock.asOf.slice(0,10));
}
function publicLink(href,cc,service,lang){
  const u=new URL(href);u.search="";u.hash="";
  if(/^[A-Z]{2}$/.test(cc)){u.searchParams.set("to",cc);if(rateData.carriers(cc).includes(service))u.searchParams.set("service",service);}
  if(lang==="en")u.searchParams.set("lang","en");return u.href;
}
function mountCustomer(options={}){
  const lookupOrder=options.lookup||sampleLookup, quote=options.quote||rateData.demoPrice;
  const firstKey=options.firstKey||"DEMO-1001";
  const $=id=>document.getElementById(id), qp=new URLSearchParams(location.search);
  let lang=qp.get("lang")==="en"?"en":"ko", cc=qp.get("to")||"US";
  if(!/^[A-Z]{2}$/.test(cc))cc="US";
  let service=qp.get("service")||"", record=lookupOrder(firstKey);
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
    const labels={title:choose("출고 예상 배송비","Shipping estimate"),intro:choose("한 주문번호로 배송 요청 전인 모든 보관 상품을 확인하세요. 도착국과 배송사를 선택하면 예상 운임을 볼 수 있습니다.","Check all stored inventory for an order, then select the destination and service."),
      basis:options.basis||choose("가상 주문·상품 · 예시 운임","Sample orders, products and rates"),
      lookupTitle:choose("보관 재고 조회", "Stored inventory"),orderLabel:options.orderLabel||choose("예시 주문번호","Sample order number"),submit:choose("조회","Look up"),
      example:choose("기본 예시","Standard example"),bulk:choose("다박스 예시","Multi-box example"),
      routeTitle:choose("배송 구간","Shipping route"),fromLabel:choose("출발","From"),from:choose("대한민국","South Korea"),toLabel:choose("도착국","Destination"),otherLabel:choose("국가 코드","Country code"),
      packingTitle:choose("예상 박스 구성","Expected packing"),costTitle:choose("배송 옵션별 예상 금액","Shipping options"),estimateBasis:options.rateLabel||choose("예시 요율 기준","Demo rates"),
      share:choose("조회 화면 링크 복사","Copy page link"),foot:choose("배송 요청 단계 기준입니다. 상품대금과 사입비는 제외합니다.","Estimates cover dispatch. Merchandise and procurement fees are excluded.")};
    for(const [key,value] of Object.entries(labels))$(key).textContent=value;
    document.documentElement.lang=lang;document.title=labels.title+" · Parcel Note";$("language").textContent=choose("English","한국어");
    $("example").hidden=!!options.hideExamples;$("bulk").hidden=!!options.hideExamples;
    $("sharePanel").hidden=!!options.hideExamples||!/^https?:$/.test(location.protocol);

    const regions=["US","JP","TW","HK","MO","CA","AU","FR","DE","GB","SG","NZ","MX"];
    const keys=[...new Set([...regions,...(options.countries||[])])];const sel=$("country");
    sel.replaceChildren(...keys.map(c=>new Option(countryName(c),c)),new Option(choose("기타 국가","Other country"),"other"));
    sel.value=keys.includes(cc)?cc:"other";$("otherWrap").hidden=sel.value!=="other";$("other").value=sel.value==="other"?cc:"";
  }
  function inventoryRows(host){
    for(const order of record.orders){
      const group=elem("section","stockorder"),header=elem("div","stockorderhead");
      header.append(elem("h3",null,order.order),elem("span",null,number(order.units)+choose("개"," units")));group.append(header);
      for(const line of order.lines){
        const p=line.product, row=elem("div","stockitem"),photo=elem("div","thumb");
        const title=p?(lang==="en"&&p.en?p.en:p.name):line.sku;
        const alt=choose("사진 없음","No image");
        const image=options.photo?options.photo(p):p&&["tee","cardigan","denim","jacket"].includes(p.image)?"assets/"+p.image+".webp":"";
        if(image){
          const img=elem("img");img.alt=title;img.width=58;img.height=64;img.referrerPolicy="no-referrer";
          img.onerror=()=>{photo.replaceChildren(elem("small",null,alt));};img.src=image;photo.append(img);
        }else photo.append(elem("small",null,alt));
        const desc=elem("div","stockdesc");desc.append(elem("strong",null,title));
        if(p?.option)desc.append(elem("small",null,lang==="en"&&p.enOption?p.enOption:p.option));
        row.append(photo,desc,elem("span","quantity",number(line.qty)+choose("개"," units")));group.append(row);
      }
      host.append(group);
    }
  }
  function stock(){
    const host=$("inventory"),packing=$("packing");host.replaceChildren();packing.replaceChildren();

    if(!record){host.append(elem("p","empty",unknown?choose("조회 결과가 없습니다. 입력한 번호와 자료를 확인하세요.","No result. Check the order number."):choose("주문번호를 조회하세요.","Look up an order.")));return;}
    host.append(elem("p","count",number(record.units)+choose("개"," units")),elem("p","helper",choose("같은 고객의 보관 재고 · 주문 "+record.orderCount+"건 · "+record.asOf,"All stored units across "+record.orderCount+" orders · "+record.asOf)));
    inventoryRows(host);
    const p=record.projection;
    if(!p||!p.boxes.length){packing.append(elem("p","empty",!record.units?choose("출고 가능한 재고가 없습니다.","No stock available to ship."):(p?.reason==="oversized"?choose("표준 대박스의 치수 또는 허용중량을 넘는 상품이 있어 포장 확인이 필요합니다.","An item exceeds the large carton dimensions or weight limit."):choose("상품별 포장 정보 확인 후 전체 견적을 산출할 수 있습니다.","Complete packing data is needed for an estimate."))));}else{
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
      const q=quote(cc,k,boxes);
      const btn=elem("button","option");btn.type="button";btn.setAttribute("aria-pressed",String(service===k));
      const scope=q.partial?choose("원표 소계 · 최종액 확인 필요","Partial rate only"):q.scope==="included"?choose("관부가세 포함 조건","Import charges included"):q.scope==="estimatedLocal"?choose("예상 현지 비용 포함","Includes estimated local charges"):choose("국제운임","International freight");
      btn.append(elem("span","service",carrierName(k)),elem("strong","sum",q.reason?"—":money(q.total,q.currency)),elem("span","desc",q.reason?(q.note||flags[q.reason]||choose("확인 필요","Unavailable")):scope));
      btn.onclick=()=>{service=k;amounts();host.querySelector('[aria-pressed="true"]').focus();};host.append(btn);
      if(k===service&&!q.reason){
        const dl=elem("dl","lines");
        pair(dl,choose("예상 과금중량","Estimated chargeable weight"),number(q.weight)+" kg");if(q.local!=null){pair(dl,choose("국제운임","Freight"),money(q.freight,q.currency));pair(dl,choose("예상 현지 비용","Estimated local charges"),money(q.local,q.currency));}
        detail.append(dl);
        const list=elem("div","weightlist");
        if(q.details?.length){
          const table=elem("table"),thead=table.createTHead(),head=thead.insertRow(),body=table.createTBody();
          [choose("박스","Box"),choose("실중량","Gross"),choose("부피중량","Volume wt."),choose("과금중량","Billed")].forEach(v=>{const th=elem("th",null,v);th.scope="col";head.append(th);});
          q.details.forEach((d,i)=>{const row=body.insertRow();[name(boxes[i].size)+" "+(i+1),number(d.actual??boxes[i].kg),number(d.dimensional),number(d.kg)].forEach(v=>row.append(elem("td",null,v)));});
          list.append(table,elem("p","helper",choose("단위 kg · 실중량에는 포장재가 포함됩니다.","Weights in kg, including packaging.")));
          if(q.details[0].divisor)list.append(elem("p","helper",choose("부피중량 = 박스 세 변(cm)의 곱 ÷ ","Volume weight = L × W × H (cm) ÷ ")+number(q.details[0].divisor)+choose(". 박스별로 큰 중량을 요율 단위로 올림합니다.",". The higher weight per box is rounded up to the billing increment.")));
          detail.append(list);
        }
        if(q.note)detail.append(elem("p","helper",q.note));
      }
    }
  }
  function render(){labels();stock();amounts();}
  function find(key){unknown=true;record=lookupOrder(key);stock();amounts();}
  $("order").value=firstKey;$("order").placeholder=options.placeholder||"DEMO-1001";
  $("lookup").onsubmit=e=>{e.preventDefault();find($("order").value.trim());};
  $("order").oninput=()=>{unknown=false;record=null;stock();amounts();};
  const showOrder=key=>{$("order").value=key;find(key);};
  $("example").onclick=()=>showOrder(firstKey);
  $("bulk").onclick=()=>showOrder("DEMO-4001");
  $("country").onchange=e=>{cc=e.target.value==="other"?"":e.target.value;service="";render();if(!cc)$("other").focus();};
  $("other").oninput=e=>{cc=e.target.value.trim().toUpperCase();service="";amounts();};
  $("language").onclick=()=>{lang=choose("en","ko");render();};
  $("share").onclick=async()=>{const field=$("shareUrl");field.value=publicLink(location.href,cc,service,lang);field.hidden=false;try{await navigator.clipboard.writeText(field.value);}catch{field.select();}};
  render();
  return {showOrder};
}
if(typeof module!=="undefined"&&module.exports)module.exports={sampleLookup,publicLink};
