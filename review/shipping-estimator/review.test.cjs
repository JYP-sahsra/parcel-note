'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const html=readFileSync(join(__dirname,'index.html'),'utf8');
test('Review is standalone and limited to synthetic orders',()=>{
  assert.doesNotMatch(html,/https?:\/\/|fetch\(|localStorage|sessionStorage|XMLHttpRequest|sendBeacon|document\.cookie|\bIDO\b/i);
  assert.match(html,/connect-src 'none'/);
  assert.deepEqual(html.match(/\b[0-9]{14}\b/g),['20250320990001','20250318990002','20250315990003']);
  for(const id of ['mail','a','b']){
    const page=readFileSync(join(__dirname,id,'index.html'),'utf8');
    assert.ok(page.includes('../index.html#'+id));
  }
});
test('Review calculations and both layouts in five languages',()=>{
  const code=html.split('<script>')[1].split('</script>')[0].replace(/\nmount\(\);\s*$/,'');
  const assertions="function check(ok,n){if(!ok)throw Error('Failed: '+n)}\ncheck(units===6&&mass===3300&&value===162,'stock');\ncheck(orders.every(o=>matchOrder(o[0]))&&!matchOrder('')&&!matchOrder(orders[0][0]+'1')&&!matchOrder('12345678901234'),'order access');\ncheck(!billed([100,100,100],100,100,false)&&!billed([2,0,1],10,10,false),'carton bounds');\ncheck(billed([40,25,25],1,1,false).weight===5,'exact increment');\ncheck(choices('JP')[0].pack.weight===5.5&&choices('JP')[1].pack.weight===4.5,'JP volume');\ncheck(choices('JP')[0].total===4605&&choices('JP')[1].total===4089,'JPY integer math');\ncheck(choices('CA')[0].local===5670&&choices('CA')[0].total===9070,'DDU 35%');\ncheck(choices('US')[1].local===1620,'separate US example');\ncheck(!choices('ZZ').length,'unknown route');\nlet pages=0;\nfor(lang=0;lang<5;lang++){\n  check(landing().includes('Account Manager'),'hub');\n  for(phase of ['mail','entry'])check(invitation().includes(orders[0][0]),'mail');\n  for(market of markets){\n    const list=choices(market);\n    check(list.length>0,'available');\n    for(selected=0;selected<list.length;selected++){\n      const q=list[selected];\n      check(q.currency===(market==='JP'?'JPY':'USD'),'currency');\n      check(q.total===q.freight+q.local,'sum');\n      check(q.terms===(q.name==='fed'?'DDU':'DDP'),'terms');\n      if(['TW','HK'].includes(market))check(q.name==='standard'&&q.local===0,'standard');\n      if(market!=='US'&&q.terms==='DDU')check(q.local===5670,'declared value');\n      check(difference(q,list)===(q.compressed?516:0),'comparable prices');\n      for(const modern of [true,false]){\n        const html=quote(modern);\n        check(orders.every(o=>html.includes(o[0])),'whole store');\n        check(!/undefined|NaN|\\bIDO\\b|아이두|\\bMIR\\b/.test(html),'complete labels');\n        check(html.includes(money(q.total,q.currency))&&html.includes(q.terms),'quote');\n        check((html.match(/<img /g)||[]).length===4,'images');\n        check(modern?!html.includes('<details'):html.includes('<details'),'layouts');\n        pages++;\n      }\n    }\n  }\n}\nreturn pages;";
  const result=runInNewContext(code+'\n(function(){'+assertions+'})();',{}, {timeout:5000});
  assert.equal(result,150);
});
