"use strict";
const rateSource = typeof module !== "undefined" && module.exports
  ? require("./orders.js")
  : {stockFor, demoPrice, carriers, terms};
const messages = {
  ko: {
    title:"예상 배송비 시뮬레이터", intro:"보관 재고를 불러오거나 박스를 직접 입력해, 배송을 요청할 때 낼 금액을 비교하세요.",
    jump:"예상 배송비 보기 ↓",quantityLink:"상품 수량으로 계산", source:"가상 재고 · 예시 운임", internal:"가상 재고 · 내부 운임 원표", cargo:"어떤 재고를 보낼까요?", stock:"주문번호로 조회", manual:"박스 직접 입력", order:"예시 주문번호", lookup:"재고 조회", sampleHint:"예시 주문번호 DEMO-1001",loadSample:"예시 불러오기",
    empty:"현재 발송할 수 있는 보관 재고가 없습니다.", unknown:"조회 가능한 예시 주문번호를 입력하세요.", before:"조회할 주문번호를 입력하세요.",
    stockOrders:"보관 중인 주문",stockUnits:"보관 상품",stockBoxes:"포장 박스",asOf:"예시 재고 기준", boxHelp:"전체 보관 재고를 기준으로 합니다. 포장 무게나 크기를 바꾸면 처음 불러온 조건과의 금액 차이를 볼 수 있습니다.",
    manualHint:"포장재를 포함한 무게와 포장 후 크기를 박스별로 입력하세요.",manualHelp:"각 박스에 요율을 적용한 뒤 배송비를 합산합니다.",packages:"포장 조건", restore:"원래 조건 복원",add:"+ 박스 추가",remove:"박스 삭제",box:"박스",
    destination:"배송 구간",from:"출발",to:"도착",korea:"대한민국",countryCode:"국가 코드 (영문 두 자리)",other:"기타 국가",kg:"실중량 (kg)",length:"가로 (cm)",width:"세로 (cm)",height:"높이 (cm)",declared:"신고 상품금액 (USD)",rated:"운송사 과금중량 (kg)",
    estimates:"예상 배송비", demoQuote:"예시 견적",privateQuote:"원표 기준 검산",share:"조회 화면 링크 복사",shared:"주문번호와 박스 입력값을 제외한 주소입니다.",foot:"상품대금과 주문 단계의 사입비는 계산에서 제외합니다.",stockNeeded:"재고를 조회하면 운임이 표시됩니다.", enterBoxes:"박스의 무게와 세 변을 모두 입력하세요.",countryInvalid:"도착 국가 코드를 확인하세요.",
    unavailable:"금액 확인 필요",weightMissing:"실중량과 세 변을 모두 양수로 입력하세요.",valueMissing:"FedEx 현지 비용을 추정하려면 각 박스의 신고 상품금액이 필요합니다.",outOfRange:"지원 중량을 초과한 박스가 있습니다.",unmapped:"해당 국가의 FedEx 권역 요율이 등록되지 않았습니다.",
    included:"관부가세 포함 예시",estimatedLocal:"운임 + 수령 시 예상 현지 비용",freightOnly:"국제운임 기준 · 현지 세금 별도 확인",breakdown:"선택한 배송사 내역",freight:"국제운임",bundled:"관부가세 포함 운임",local:"예상 현지 비용",billed:"과금 중량 합계",detail:"박스별 과금 중량 · 운임",delta:"원래 포장 조건 대비",same:"금액 변동 없음",difference:"두 배송사 예상 총액 차이", cheaper:"낮음", equal:"두 배송사의 예상 총액이 같습니다.",privateIncluded:"DDP 기준 · 수취 조건에 따라 달라질 수 있음",language:"English"
  },
  en: {
    title:"Shipping cost simulator",intro:"Load stored inventory or enter packed boxes to compare the cost at dispatch.",jump:"View estimate ↓",quantityLink:"Estimate by item count",
    source:"Sample inventory · demo rates",internal:"Sample inventory · internal rate check",cargo:"What are you shipping?",stock:"Look up an order",manual:"Enter boxes",order:"Sample order number",lookup:"Look up",sampleHint:"Sample order DEMO-1001",loadSample:"Load example",
    empty:"No stored inventory is available to dispatch.",unknown:"Enter a supported sample order number.",before:"Enter an order number.",stockOrders:"Stored orders",stockUnits:"Stored units",stockBoxes:"Packed boxes",asOf:"Sample stock as of",boxHelp:"Includes all stored inventory. Adjust the packed weight or dimensions to compare against the original packing.",
    manualHint:"Enter each packed box, including packaging weight and outside dimensions.",manualHelp:"Each box is rated separately, then freight is added.",packages:"Packing details",restore:"Restore original",add:"+ Add a box",remove:"Remove box",box:"Box",
    destination:"Shipping route",from:"From",to:"To",korea:"South Korea",countryCode:"Two-letter country code",other:"Other country",kg:"Weight (kg)",length:"Length (cm)",width:"Width (cm)",height:"Height (cm)",declared:"Declared value (USD)",rated:"Carrier-rated weight (kg)",
    estimates:"Estimated shipping",demoQuote:"Demo quote",privateQuote:"Internal reference rates",share:"Copy lookup link",shared:"This link excludes order numbers and box inputs.",foot:"Merchandise and procurement fees at order placement are excluded.",stockNeeded:"Look up an order to see rates.",enterBoxes:"Enter the weight and all three dimensions.",countryInvalid:"Check the destination country code.",
    unavailable:"Quote unavailable",weightMissing:"Enter positive values for weight and all dimensions.",valueMissing:"FedEx needs a declared value for each box to estimate local charges.",outOfRange:"A box exceeds the supported weight.",unmapped:"This destination has no registered FedEx zone rate.",
    included:"Illustrative rate including import charges",estimatedLocal:"Freight + estimated charges on receipt",freightOnly:"Freight only · check local taxes",breakdown:"Selected service details",freight:"International freight",bundled:"Freight including import charges",local:"Estimated local charges",billed:"Total chargeable weight",detail:"Chargeable weight and freight by box",delta:"Compared with original packing",same:"No price change",difference:"Difference between service totals",cheaper:"lower",equal:"Both services have the same estimated total.",privateIncluded:"DDP estimate · subject to recipient eligibility",language:"한국어"
  }
};

function newBox(){
  return {kg:null,cm:[null,null,null],value:null,referenceKg:{}};
}
function copyBoxes(boxes){
  return boxes.map(b=>({...b,cm:Array.isArray(b.cm)?[...b.cm]:[null,null,null],referenceKg:{...b.referenceKg}}));
}
function numeric(raw,allowZero=false){
  if(raw===null||String(raw).trim()==="")return null;
  const n=Number(raw);
  return Number.isFinite(n)&&(allowZero?n>=0:n>0)?n:null;
}
function quotesFor(country,boxes,provider){
  return rateSource.carriers(country).map(carrier=>({carrier,result:provider(country,carrier,boxes)}));
}
function sharePage(href,state){
  const url=new URL(href);
  url.hash="";url.search="";
  if(/^[A-Z]{2}$/.test(state.country))url.searchParams.set("to",state.country);
  if(rateSource.carriers(state.country).includes(state.carrier))url.searchParams.set("service",state.carrier);
  if(state.lang==="en")url.searchParams.set("lang","en");
  if(state.mode==="manual")url.searchParams.set("mode","manual");
  return url.href;
}
function mountSimulator(provider=rateSource.demoPrice,internal=false){
  const byId=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search);
  const regions=["US","JP","TW","HK","MO","CA","AU","FR","DE","GB","SG","NZ","MX"];
  const wanted=params.get("to")||"US";
  let country=/^[A-Z]{2}$/.test(wanted)?wanted:"US";
  let service=params.get("service"),lang=params.get("lang")==="en"?"en":"ko";
  let mode=params.get("mode")==="manual"?"manual":"stock";
  let stock=rateSource.stockFor("DEMO-1001"),stockDraft=copyBoxes(stock.boxes),manualDraft=[newBox()];
  let stockStatus="", orderKey="DEMO-1001";
  byId("order").value=orderKey;
  const t=()=>messages[lang];
  const boxes=()=>mode==="stock"?stockDraft:manualDraft;
  const node=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
  const fmt=(v,c)=>new Intl.NumberFormat(lang==="ko"?"ko-KR":"en-US",{style:"currency",currency:c,currencyDisplay:"code",minimumFractionDigits:0,maximumFractionDigits:["JPY","KRW"].includes(c)?0:2}).format(v);
  const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:"region"}).of(c)||c;}catch{return c;}};
  const name=k=>({YUN:lang==="ko"?"윤 (YunExpress)":"YunExpress",FEDEX:"FedEx",MIR:lang==="ko"?"미르":"MIR",IDO:lang==="ko"?"아이두":"IDO"})[k];
  function line(dl,label,val){dl.append(node("dt",null,label),node("dd",null,val));}
  function hideShare(){byId("shareStatus").textContent="";byId("shareUrl").hidden=true;}
  function updateStock(){
    const area=byId("inventory");area.replaceChildren();
    if(!stock||!stock.units){area.append(node("p","empty",t()[stockStatus||"empty"]));return;}
    const facts=node("div","facts");
    for(const [key,n] of [["stockOrders",stock.orderCount],["stockUnits",stock.units],["stockBoxes",stock.boxes.length]]){
      const block=node("div");block.append(node("strong",null,n),node("small",null,t()[key]));facts.append(block);
    }
    area.append(facts,node("small","sub",t().asOf+" · "+stock.asOf.replace("T"," ").replace("+09:00"," KST")));
  }
  function readCountries(){
    const sel=byId("country");
    sel.replaceChildren(...regions.map(k=>new Option(countryName(k),k)),new Option(t().other,"other"));
    sel.value=regions.includes(country)?country:"other";
    byId("customWrap").hidden=sel.value!=="other";
    if(sel.value==="other")byId("customCountry").value=country;
  }
  function renderBoxes(){
    const host=byId("boxes");host.replaceChildren();
    byId("reset").hidden=mode!=="stock"||!stock?.boxes.length;
    byId("add").hidden=mode!=="manual";
    byId("boxHelp").textContent=mode==="stock"?t().boxHelp:t().manualHelp;
    boxes().forEach((b,i)=>{
      const group=node("fieldset","parcel");group.append(node("legend",null,t().box+" "+(i+1)));
      const main=node("div","boxfields"),secondary=node("div","boxfields secondaryfields");
      function input(parent,key,val,onChange,zero=false){
        const label=node("label",null,t()[key]);const field=node("input");
        field.type="number";field.min=zero?"0":"0.001";field.step="any";field.inputMode="decimal";field.placeholder="—";field.value=val??"";
        field.oninput=()=>{
          const next=numeric(field.value,zero);
          field.setAttribute("aria-invalid",String(field.validity.badInput||(field.value!==""&&next===null)));
          onChange(next);renderResults();
        };
        label.append(field);parent.append(label);return field;
      }
      let ratedField=null;
      const clearRated=()=>{b.referenceKg={};if(ratedField)ratedField.value="";};
      input(main,"kg",b.kg,v=>{b.kg=v;clearRated();});
      ["length","width","height"].forEach((k,j)=>input(main,k,b.cm[j],v=>{b.cm[j]=v;clearRated();}));
      if(country==="US")input(secondary,"declared",b.value,v=>{b.value=v;},true);
      const carrier=rateSource.carriers(country)[0];
      if(internal&&["MIR","IDO"].includes(carrier)){
        ratedField=input(secondary,"rated",b.referenceKg?.[carrier],v=>{b.referenceKg[carrier]=v;});
      }
      if(mode==="manual"&&manualDraft.length>1){
        const remove=node("button","textbtn",t().remove);remove.type="button";
        remove.onclick=()=>{manualDraft.splice(i,1);renderBoxes();renderResults();};secondary.append(remove);
      }
      group.append(main);if(secondary.children.length)group.append(secondary);host.append(group);
    });
  }
  function renderResults(){
    const options=byId("options"),detail=byId("breakdown"),status=byId("resultStatus");
    options.replaceChildren();detail.replaceChildren();status.textContent="";
    const validCountry=/^[A-Z]{2}$/.test(country);
    byId("routeLabel").textContent=t().korea+"   →   "+(validCountry?countryName(country):"—");
    if(!boxes().length){status.textContent=stock?.units===0?t().empty:t().stockNeeded;return;}
    if(!validCountry){status.textContent=t().countryInvalid;return;}
    const offers=quotesFor(country,boxes(),provider);
    if(!offers.some(x=>x.carrier===service))service=offers[0].carrier;
    for(const {carrier,result:q} of offers){
      const btn=node("button","option");btn.type="button";btn.setAttribute("aria-pressed",String(carrier===service));
      btn.append(node("span","service",name(carrier)+(country==="US"?" · "+rateSource.terms[carrier]:"")),
        node("strong","sum",q.reason?"—":fmt(q.total,q.currency)),
        node("span","desc",q.reason?(q.note||t()[q.reason]||t().unavailable):(q.scope==="included"&&internal?t().privateIncluded:t()[q.scope])));
      btn.onclick=()=>{service=carrier;hideShare();renderResults();options.querySelector('[aria-pressed="true"]').focus();};options.append(btn);
    }
    const selected=offers.find(x=>x.carrier===service).result;
    if(offers.length===2&&offers.every(x=>!x.result.reason)){
      const [a,b]=offers, diff=Math.round((b.result.total-a.result.total)*100)/100;
      detail.append(node("p","sub",diff===0?t().equal:t().difference+" · "+fmt(Math.abs(diff),a.result.currency)+" ("+name(diff>0?a.carrier:b.carrier)+" "+t().cheaper+")"));
    }
    if(selected.reason)return;
    const q=selected,dl=node("dl","lines");detail.append(node("p","resulthead",t().breakdown),dl);
    line(dl,q.scope==="included"?t().bundled:t().freight,fmt(q.freight,q.currency));
    if(q.local!==null)line(dl,t().local,fmt(q.local,q.currency));
    line(dl,t().billed,q.weight+" kg");
    if(mode==="stock"&&stock){
      const prev=provider(country,service,stock.boxes);
      if(!prev.reason&&prev.currency===q.currency){
        const change=Math.round((q.total-prev.total)*100)/100;
        const label=change===0?t().same:(change>0?"+":"−")+fmt(Math.abs(change),q.currency);
        detail.append(node("p","delta",t().delta+" · "+label));
      }
    }
    const section=node("details"),boxLines=node("dl","lines");section.append(node("summary",null,t().detail),boxLines);
    q.details.forEach((b,i)=>line(boxLines,t().box+" "+(i+1)+" · "+b.kg+" kg",fmt(b.cost,q.currency)));
    detail.append(section);
    if(q.note)detail.append(node("p","basis",q.note));
  }
  function render(){
    const m=t();document.documentElement.lang=lang;document.title=m.title+" · Parcel Note";
    document.querySelectorAll("[data-msg]").forEach(n=>n.textContent=m[n.dataset.msg]);
    byId("source").textContent=internal?m.internal:m.source;byId("basisTag").textContent=internal?m.privateQuote:m.demoQuote;
    byId("language").textContent=m.language;byId("manualHint").hidden=mode!=="manual";byId("stockControls").hidden=mode!=="stock";
    byId("sharePanel").hidden=internal||!/^https?:$/.test(location.protocol);
    document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
    if(internal)byId("quantityLink").hidden=true;
    updateStock();readCountries();renderBoxes();renderResults();hideShare();
  }
  function lookup(){
    orderKey=byId("order").value.trim().toUpperCase();stock=rateSource.stockFor(orderKey);
    stockDraft=stock?copyBoxes(stock.boxes):[];stockStatus=stock?"empty":"unknown";render();
  }
  byId("lookup").onsubmit=e=>{e.preventDefault();lookup();};
  byId("order").oninput=()=>{if(byId("order").value.trim().toUpperCase()!==orderKey){stock=null;stockDraft=[];stockStatus="before";render();}};
  byId("sample").onclick=()=>{byId("order").value="DEMO-1001";lookup();};
  document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;render();});
  byId("reset").onclick=()=>{stockDraft=copyBoxes(stock.boxes);render();};
  byId("add").onclick=()=>{manualDraft.push(newBox());renderBoxes();renderResults();byId("boxes").lastElementChild.querySelector("input").focus();};
  byId("language").onclick=()=>{lang=lang==="ko"?"en":"ko";render();};
  byId("country").onchange=e=>{country=e.target.value==="other"?"":e.target.value;service="";byId("customCountry").value="";render();if(!country)byId("customCountry").focus();};
  byId("customCountry").oninput=e=>{country=e.target.value.trim().toUpperCase();hideShare();renderBoxes();renderResults();};
  byId("share").onclick=async()=>{const url=sharePage(location.href,{country,carrier:service,lang,mode});byId("shareUrl").value=url;byId("shareUrl").hidden=false;byId("shareStatus").textContent=t().shared;try{await navigator.clipboard.writeText(url);}catch{byId("shareUrl").select();}};
  render();
}
if(typeof module!=="undefined"&&module.exports)module.exports={newBox,copyBoxes,numeric,sharePage,quotesFor,mountSimulator};
