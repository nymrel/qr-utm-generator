import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const path='/tools/qr-utm-generator/';
const target='https://example.invalid/menu/';
async function fill(page,url=target){await page.locator('#destUrl').fill(url);await page.locator('#utmSource').fill('flyer');await page.locator('#utmMedium').fill('print');await page.locator('#utmCampaign').fill('winter');}
test('real overflow clears previous preview, keeps exact tagged link, then recovers',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=t}}}));await page.goto(path);await fill(page);
 await expect(page.locator('#qrStatus')).toHaveText('Live');await expect(page.locator('#downloadPngBtn')).toBeEnabled();
 await page.locator('#ecSelect').selectOption('H');const long=target+'a'.repeat(1300);await page.locator('#destUrl').fill(long);
 await expect(page.locator('#qrStatus')).toHaveText('QR error');await expect(page.locator('#qrImg')).toBeHidden();expect(await page.locator('#qrImg').getAttribute('src')).toBeNull();
 await expect(page.locator('#downloadPngBtn')).toBeDisabled();await expect(page.locator('#downloadPngBtnMobile')).toBeDisabled();await expect(page.locator('#copyUrlBtn')).toBeEnabled();
 const tagged=long+'?utm_source=flyer&utm_medium=print&utm_campaign=winter';
 await expect(page.locator('#taggedUrlOut')).toHaveText(tagged);await page.locator('#copyUrlBtn').click();expect(await page.evaluate(()=>window.copied)).toBe(tagged);
 await page.locator('#saveLogBtn').click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('jbt.qr.log'))[0].url)).toBe(tagged);
 await page.locator('#downloadPngBtn').dispatchEvent('click');expect(errors).toEqual([]);
 await page.locator('#ecSelect').selectOption('M');await expect(page.locator('#qrStatus')).toHaveText('Live');await expect(page.locator('#downloadPngBtn')).toBeEnabled();
 await page.locator('#utmCampaign').fill('');await expect(page.locator('#qrStatus')).toHaveText('Waiting for input');await expect(page.locator('#copyUrlBtn')).toBeDisabled();await expect(page.locator('#downloadPngBtn')).toBeDisabled();expect(await page.locator('#qrImg').getAttribute('src')).toBeNull();expect(errors).toEqual([]);
});
test('missing QR engine preserves link and avoids fake QR readiness',async({page})=>{
 await page.route('**/assets/vendor/qrcode.js',r=>r.abort());const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(path);await fill(page);
 await expect(page.locator('#qrStatus')).toHaveText('QR unavailable');await expect(page.locator('#taggedUrlOut')).toContainText('utm_campaign=winter');await expect(page.locator('#copyUrlBtn')).toBeEnabled();await expect(page.locator('#downloadPngBtn')).toBeDisabled();expect(errors).toEqual([]);
});
test('canvas export failure remains retryable; exact PNG dimensions after recovery',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(path);await fill(page);await page.evaluate(()=>{window.oldData=HTMLCanvasElement.prototype.toDataURL;HTMLCanvasElement.prototype.toDataURL=function(){throw Error('blocked')}});
 await page.locator('#downloadPngBtn').click();await expect(page.getByRole('status').last()).toContainText('Could not export PNG');expect(errors).toEqual([]);await page.evaluate(()=>{HTMLCanvasElement.prototype.toDataURL=window.oldData});
 for(const size of [256,512,1024]){await page.locator('#sizeSelect').selectOption(String(size));const pending=page.waitForEvent('download');await page.locator('#downloadPngBtn').click();const d=await pending;const b=await readFile(await d.path());expect(b.readUInt32BE(16)).toBe(size);expect(b.readUInt32BE(20)).toBe(size);}
});
test('320px mobile recovery retains link action, no document overflow',async({page})=>{
 await page.setViewportSize({width:320,height:568});await page.goto(path);await fill(page);await page.locator('#ecSelect').selectOption('H');await page.locator('#destUrl').fill(target+'a'.repeat(1300));await expect(page.locator('#qrStatus')).toHaveText('QR error');
 await expect(page.locator('#qrActionBar')).toBeVisible();await expect(page.locator('#copyUrlBtnMobile')).toBeEnabled();await expect(page.locator('#downloadPngBtnMobile')).toBeDisabled();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.locator('#destUrl').fill(target);await expect(page.locator('#qrStatus')).toHaveText('Live');
});
test('live status only announces true state changes, not every input edit',async({page})=>{
 await page.goto(path);await fill(page);await expect(page.locator('#qrStatus')).toHaveText('Live');
 await page.evaluate(()=>{window.statusChangeCount=0;const node=document.getElementById('qrStatus');new MutationObserver(records=>{window.statusChangeCount+=records.length}).observe(node,{childList:true,characterData:true,subtree:true});});
 await page.locator('#destUrl').fill(target+'updated');expect(await page.evaluate(()=>window.statusChangeCount)).toBe(0);
 await page.locator('#utmCampaign').fill('');await expect(page.locator('#qrStatus')).toHaveText('Waiting for input');expect(await page.evaluate(()=>window.statusChangeCount)).toBe(1);
 await page.locator('#destUrl').fill(target+'another');expect(await page.evaluate(()=>window.statusChangeCount)).toBe(1);
 await page.locator('#utmCampaign').fill('winter');await expect(page.locator('#qrStatus')).toHaveText('Live');expect(await page.evaluate(()=>window.statusChangeCount)).toBe(2);
});
