import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function redirect(link){let out;const u=new URL(link);runInNewContext(source,{URLSearchParams,URL,location:{href:u.href,search:u.search,hash:u.hash,replace:s=>out=new URL(s)}});return out;}
test('root and old shared links open standard packing without sensitive parameters',()=>{
 const result=redirect('https://example.test/path/#to=JP&lang=en&order=hidden&dims=30');
 assert.equal(result.pathname,'/path/orders.html');assert.deepEqual(Object.fromEntries(result.searchParams),{to:'JP',lang:'en'});assert.equal(result.hash,'');
});
