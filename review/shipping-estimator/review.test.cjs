'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
for (const page of ['index.html','mail/index.html','a/index.html','b/index.html']) {
  test(page+' is closed to lookup',()=>{
    const html=fs.readFileSync(path.join(__dirname,page),'utf8');
    assert.match(html,/connect-src 'none'/);
    assert.match(html,/form-action 'none'/);
    assert.doesNotMatch(html,/<input|<form|<textarea|<iframe|localStorage|fetch\(|https?:|[0-9]{7}/i);
    assert.equal(html.match(/<option /g).length,5);
    new Function(html.split('<script>')[1].split('</script>')[0]);
  });
}
