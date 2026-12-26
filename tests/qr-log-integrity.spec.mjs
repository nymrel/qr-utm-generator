import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const KEY='jbt.qr.log', PATH='/tools/qr-utm-generator/';
const A={name:'first',url:'https://fixture.invalid/first',date:'2026-12-25'};
const B={name:'second',url:'https://fixture.invalid/second',date:'2026-12-25'};
const C={name:'third',url:'https://fixture.invalid/third',date:'2026-12-25'};
const raw=p=>p.evaluate(k=>localStorage.getItem(k),KEY);
const rows=async p=>JSON.parse(await raw(p)||'[]');
const set=(p,items)=>p.evaluate(([k,x])=>localStorage.setItem(k,JSON.stringify(x)),[KEY,items]);
const toast=p=>p.locator('.jb-toast');
async function pageReady(page,entries=[A]){
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=String(t)}}}));
 await page.goto(PATH);
 await set(page,entries);
 await page.reload();
}
async function fill(page){
 await page.locator('#destUrl').fill('https://fixture.invalid/new');
 await page.locator('#utmSource').fill('flyer');
 await page.locator('#utmMedium').fill('print');
 await page.locator('#utmCampaign').fill('new');
}
test('two tabs: stale visible row copies and deletes only its full record',async({page,context})=>{
 await pageReady(page); const sibling=await context.newPage();await sibling.goto(PATH);await set(sibling,[B,A]);
 await expect(page.locator('#logTableBody .url-cell')).toHaveText(A.url);
 await page.locator('[data-log-copy]').first().press('Enter');expect(await page.evaluate(()=>window.copied)).toBe(A.url);
 await page.locator('[data-log-del]').first().press('Enter');expect(await rows(page)).toEqual([B]);
 await expect(page.locator('#logTableBody .url-cell')).toHaveText(B.url);
});
test('stale removed row cannot copy or delete its replacement',async({page,context})=>{
 await pageReady(page);const sibling=await context.newPage();await sibling.goto(PATH);await set(sibling,[B]);
 await page.locator('[data-log-copy]').first().press('Enter');expect(await page.evaluate(()=>window.copied??null)).toBeNull();
 await expect(toast(page)).toContainText('Campaign log changed');expect(await rows(page)).toEqual([B]);
 await page.reload();await set(sibling,[C]);
 await page.locator('[data-log-del]').first().press('Enter');expect(await rows(page)).toEqual([C]);
 await expect(toast(page)).toContainText('Campaign log changed');
});
test('legacy duplicate records conflict after sibling update; explicitly refreshed retry works',async({page,context})=>{
 await pageReady(page,[A,A]);const sibling=await context.newPage();await sibling.goto(PATH);await set(sibling,[B,A,A]);
 await page.locator('[data-log-del]').first().press('Enter');expect(await rows(page)).toEqual([B,A,A]);await expect(toast(page)).toContainText('Campaign log changed');
 await page.locator('[data-log-del]').nth(1).press('Enter');expect(await rows(page)).toEqual([B,A]);
});
test('stale clear and CSV require review; retry exports only verified current rows',async({page,context})=>{
 await pageReady(page);const sibling=await context.newPage();await sibling.goto(PATH);await set(sibling,[B,A]);
 await page.locator('#clearLogBtn').press('Enter');expect(await rows(page)).toEqual([B,A]);await expect(toast(page)).toContainText('Campaign log changed');
 await set(sibling,[C,B,A]);await page.locator('#exportCsvBtn').press('Enter');
 await expect(toast(page)).toContainText('Campaign log changed');
 const pending=page.waitForEvent('download');await page.locator('#exportCsvBtn').press('Enter');const d=await pending;
 const csv=await readFile(await d.path(),'utf8');expect(csv.split('\r\n')).toEqual(['"Campaign","Tagged URL","Date"',...([C,B,A].map(r=>`"${r.name}","${r.url}","${r.date}"`))]);
 await page.locator('#clearLogBtn').press('Enter');expect(await rows(page)).toEqual([]);
});
for(const mode of ['throw','noop','readback']){
 test(`save and delete never announce unverified storage: ${mode}`,async({page})=>{
  await pageReady(page);await fill(page);
  await page.evaluate(([k,mode])=>{
   const S=Storage.prototype.setItem,G=Storage.prototype.getItem;
   let pending=false;
   Storage.prototype.setItem=function(key,value){if(key!==k)return S.call(this,key,value);if(mode==='throw')throw Error('blocked');if(mode==='noop')return;S.call(this,key,value);pending=true};
   Storage.prototype.getItem=function(key){if(key===k&&mode==='readback'&&pending)throw Error('blocked readback');return G.call(this,key)};
   window.restoreStore=()=>{Storage.prototype.setItem=S;Storage.prototype.getItem=G};
  },[KEY,mode]);
  await page.locator('#saveLogBtn').press('Enter');await expect(toast(page)).toContainText('No success was confirmed');
  await page.evaluate(()=>window.restoreStore());expect((await rows(page)).length).toBe(mode==='readback'?2:1);
  await page.reload();
  await page.evaluate(([k,mode])=>{
   const S=Storage.prototype.setItem,G=Storage.prototype.getItem;let pending=false;
   Storage.prototype.setItem=function(key,value){if(key!==k)return S.call(this,key,value);if(mode==='throw')throw Error('blocked');if(mode==='noop')return;S.call(this,key,value);pending=true};
   Storage.prototype.getItem=function(key){if(key===k&&mode==='readback'&&pending)throw Error('blocked readback');return G.call(this,key)};
   window.restoreStore=()=>{Storage.prototype.setItem=S;Storage.prototype.getItem=G};
  },[KEY,mode]);
  await page.locator('[data-log-del]').first().press('Enter');await expect(toast(page)).toContainText('No success was confirmed');
  await page.evaluate(()=>window.restoreStore());expect((await rows(page)).length).toBe(1);
 });
}
test('corrupt and denied reads never overwrite prior stored data',async({page})=>{
 await pageReady(page);await fill(page);
 await page.evaluate(k=>localStorage.setItem(k,'not JSON'),KEY);
 await page.locator('#saveLogBtn').press('Enter');expect(await raw(page)).toBe('not JSON');await expect(toast(page)).toContainText('No success was confirmed');
 await page.locator('#clearLogBtn').press('Enter');expect(await raw(page)).toBe('not JSON');
 await set(page,[A]);await page.reload();await fill(page);
 await page.evaluate(k=>{const G=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key===k)throw Error('blocked');return G.call(this,key)};window.restoreStore=()=>Storage.prototype.getItem=G},KEY);
 await page.locator('#saveLogBtn').press('Enter');await expect(toast(page)).toContainText('No success was confirmed');await page.evaluate(()=>window.restoreStore());expect(await rows(page)).toEqual([A]);
});
test('storage changed during compare-before-set holds rather than overwriting sibling',async({page})=>{
 await pageReady(page);await fill(page);
 await page.evaluate(([k,entry])=>{
  const G=Storage.prototype.getItem,S=Storage.prototype.setItem;let calls=0;
  Storage.prototype.getItem=function(key){if(key===k&&++calls===2)S.call(this,k,JSON.stringify([entry]));return G.call(this,key)};
  window.restoreStore=()=>Storage.prototype.getItem=G;
 },[KEY,B]);
 await page.locator('#saveLogBtn').press('Enter');await expect(toast(page)).toContainText('Campaign log changed');await page.evaluate(()=>window.restoreStore());expect(await rows(page)).toEqual([B]);
});
