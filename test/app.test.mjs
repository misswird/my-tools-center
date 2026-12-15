import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, sleep } from './helpers.mjs';

const pages = ['index','clock','currency','network','qr','security','subnet','timer','devtools','finance','links','daynight','esim','vps-cost','certs','text-tools','usdt-payout'];

test('navigation, search, theme and dashboard widgets', async (t) => {
  const p = await loadPage(t);
  assert.equal(p.errors.length, 0);
  for (const page of pages) {
    p.document.querySelector(`#nav [data-page="${page}"]`).click();
    assert.equal(p.document.querySelector('.page.active').id, page);
    assert.equal(p.window.location.hash, `#${page}`);
  }
  p.window.showPage('index');
  p.set('searchTools', '二维码');
  const visible = [...p.document.querySelectorAll('#toolGrid .card')].filter((x) => !x.classList.contains('hidden'));
  assert.equal(visible.length, 1);
  assert.match(visible[0].textContent, /二维码/);
  p.set('searchTools', '不存在的工具xyz');
  assert.equal(p.$('noSearch').classList.contains('hidden'), false);
  p.$('themeBtn').click();
  assert.equal(p.document.body.classList.contains('light'), true);
  assert.equal(p.window.localStorage.getItem('mtc_theme'), 'light');
  p.$('weatherRefresh').click(); await sleep(10);
  assert.match(p.$('weatherResult').textContent, /26\.5°C/);
  p.set('weatherCity', '39.90,116.41', 'change'); await sleep(10);
  assert.match(p.$('weatherResult').textContent, /北京/);
  p.$('geoBtn').click(); await sleep(10);
  assert.match(p.$('weatherResult').textContent, /我的位置/);
  assert.ok(p.fetch.calls.some((c) => c.url.includes('latitude=1.35') && c.url.includes('longitude=103.82')));
  p.set('cdTitle', '上线'); p.set('cdDate', '2099-01-02'); p.$('cdAddBtn').click();
  assert.match(p.$('cdList').textContent, /上线/);
  p.$('cdList').querySelector('[data-del-cd]').click();
  assert.doesNotMatch(p.$('cdList').textContent, /上线/);
});

test('world clock add/delete sync and format', async (t) => {
  const p = await loadPage(t);
  const before = p.$('clockList').querySelectorAll('[data-del-clock]').length;
  p.set('clockAdd2', 'Asia/Bangkok', 'change'); p.$('clockAddBtn2').click();
  assert.equal(p.$('clockList').querySelectorAll('[data-del-clock]').length, before + 1);
  assert.equal(p.$('clockList2').querySelectorAll('[data-del-clock]').length, before + 1);
  assert.match(p.window.localStorage.getItem('mtc_clocks'), /Asia\/Bangkok/);
  p.set('clockFormat2', '12', 'change');
  assert.match(p.$('clockList2').textContent, /上午|下午|AM|PM/);
  [...p.$('clockList2').querySelectorAll('[data-del-clock]')].at(-1).click();
  assert.equal(p.$('clockList').querySelectorAll('[data-del-clock]').length, before);
});

test('currency fiat, crypto, custom rate, history, swap and failure state', async (t) => {
  const p = await loadPage(t, { url: 'https://tools.example.test/#currency', wait: 50 });
  assert.match(p.$('fxBig').textContent, /100 USD = 720 CNY/);
  p.set('fxAmount', '10'); await sleep(450);
  assert.match(p.$('fxBig').textContent, /10 USD = 72 CNY/);
  p.$('fxConvert').click(); await sleep(20);
  assert.match(p.$('historyList').textContent, /10 USD = 72 CNY/);
  p.$('fxSwap').click(); await sleep(20);
  assert.equal(p.$('fxFrom').value, 'CNY'); assert.equal(p.$('fxTo').value, 'USD');
  p.set('customFrom', 'USD', 'change'); p.set('customTo', 'EUR', 'change'); p.set('customRate', '0.5'); p.$('customSave').click();
  assert.match(p.$('customList').textContent, /1 USD = 0\.5 EUR/);
  p.set('fxFrom', 'USD', 'change'); p.set('fxTo', 'EUR', 'change'); await sleep(20);
  assert.match(p.$('fxMeta').textContent, /自定义汇率/);
  p.$('customList').querySelector('[data-del-custom]').click();
  p.set('fxFrom', 'TON', 'change'); p.set('fxTo', 'CNY', 'change'); await sleep(30);
  assert.match(p.$('fxBig').textContent, /10 TON = 144 CNY/);
  p.$('historyList').querySelector('[data-del-history]')?.click();
  p.$('clearHistory').click();
  assert.match(p.$('historyList').textContent, /暂无换算记录/);

  const bad = await loadPage(t, { url: 'https://tools.example.test/#currency', fetchOverrides: { 'api.frankfurter.dev': async () => { throw new Error('offline'); } }, wait: 50 });
  assert.match(bad.$('fxBig').textContent, /换算失败/);
  assert.match(bad.$('fxError').textContent, /暂不可用/);
});

test('network detection, geo fallback, DNS success/failure', async (t) => {
  const p = await loadPage(t);
  p.set('dnsDomain', 'example.com'); p.set('dnsType', 'A', 'change');
  p.$('startBtn').click(); await sleep(50);
  assert.match(p.$('ipResult').textContent, /203\.0\.113\.10/);
  assert.match(p.$('ipResult').textContent, /2001:db8::1/);
  assert.match(p.$('geoResult').textContent, /Singapore/);
  assert.match(p.$('dnsResult').textContent, /93\.184\.216\.34/);
  assert.match(p.$('browserResult').textContent, /User Agent/);
  assert.match(p.$('pingResult').textContent, /Cloudflare/);
  assert.match(p.$('ipleakResult').textContent, /ipleak\.net\/json/);
  assert.match(p.$('ipleakResult').textContent, /AS64500/);
  p.$('ippureLoadBtn').click();
  assert.equal(p.$('ippureFrameWrap').hidden, false);
  assert.match(p.$('ippureFrame').src, /ippure\.com/);
  assert.equal(p.$('netStatus').textContent, '检测完成。');
  p.set('dnsDomain', ''); p.$('dnsBtn').click(); await sleep(10);
  assert.match(p.$('dnsResult').textContent, /请输入/);

  const fallback = await loadPage(t, { fetchOverrides: { 'ipapi.co': async () => { throw new Error('rate'); } } });
  fallback.set('dnsDomain', 'example.com'); fallback.$('startBtn').click(); await sleep(50);
  assert.match(fallback.$('geoResult').textContent, /ipwho\.is（备用）/);
});

test('QR text/wifi/esim/contact, options, copy and PNG download', async (t) => {
  const p = await loadPage(t);
  p.set('textInput', '你好 https://example.com'); p.$('genBtn').click();
  assert.ok(p.$('qrcode').querySelector('canvas,img,table'));
  assert.match(p.$('currentContent').textContent, /你好/);
  p.$('qrCopyBtn').click(); await sleep(10);
  assert.equal(p.clipboard.at(-1), '你好 https://example.com');
  let download = null;
  p.document.addEventListener('click', (e) => { if (e.target.download) download = e.target.download; }, true);
  p.$('dlBtn').click(); assert.equal(download, 'qrcode.png');
  p.set('qrType', 'wifi', 'change'); p.set('wifiSsid', 'Home;Net'); p.set('wifiPass', 'p:a,s'); p.set('wifiEnc', 'WPA', 'change'); p.$('genBtn').click();
  assert.equal(p.$('currentContent').textContent, 'WIFI:T:WPA;S:Home\\;Net;P:p\\:a\\,s;;');
  p.set('qrType', 'esim', 'change'); p.set('esimInput', 'LPA:1$example'); p.set('qrSize', '512', 'change'); p.set('qrEc', 'H', 'change'); p.$('genBtn').click();
  assert.equal(p.$('currentContent').textContent, 'LPA:1$example');
  p.set('qrType', 'contact', 'change'); p.set('contactName', 'Ada;Test'); p.set('contactTel', '+65 1234'); p.set('contactEmail', 'ada@example.com'); p.$('genBtn').click();
  assert.match(p.$('currentContent').textContent, /MECARD:N:Ada/);
  p.set('qrType', 'text', 'change'); p.set('textInput', 'x'.repeat(5000)); p.$('genBtn').click();
  assert.match(p.$('qrHint').textContent, /生成失败|过长/);
});

test('security password, strength, hashes and codecs', async (t) => {
  const p = await loadPage(t);
  p.set('pwdLen', '24'); p.$('genPwdBtn').click();
  const pwd = p.$('pwdResult').textContent;
  assert.equal(pwd.length, 24); assert.match(pwd, /[A-Z]/); assert.match(pwd, /[a-z]/); assert.match(pwd, /[0-9]/); assert.match(pwd, /[^A-Za-z0-9]/);
  p.$('copyPwdBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), pwd);
  p.set('strengthInput', 'Correct-Horse-Battery-9!');
  assert.match(p.$('entropyVal').textContent, /bits/); assert.match(p.$('scoreVal').textContent, /\/ 5/);
  p.set('hashInput', 'abc'); p.set('hashAlgo', 'MD5', 'change'); p.$('calcHashBtn').click();
  assert.equal(p.$('hashResult').textContent, '900150983cd24fb0d6963f7d28e17f72');
  p.set('hashAlgo', 'SHA-256', 'change'); p.$('calcHashBtn').click(); await sleep(30);
  assert.equal(p.$('hashResult').textContent, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  p.$('copyHashBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), p.$('hashResult').textContent);
  const roundTrips = [
    ['b64EncBtn','b64DecBtn'], ['urlEncBtn','urlDecBtn'], ['hexEncBtn','hexDecBtn'], ['uniEncBtn','uniDecBtn']
  ];
  for (const [enc, dec] of roundTrips) {
    p.set('codecInput', '你好 A+B'); p.$(enc).click(); const encoded = p.$('codecResult').textContent;
    assert.notEqual(encoded, '你好 A+B');
    p.$('applyCodecBtn').click(); assert.equal(p.$('codecInput').value, encoded);
    p.$(dec).click(); assert.equal(p.$('codecResult').textContent, '你好 A+B');
  }
  p.$('copyCodecBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), '你好 A+B');
});

test('subnet IPv4/IPv6/split/range/ports and invalid input', async (t) => {
  const p = await loadPage(t);
  p.$('v4Btn').click(); assert.match(p.$('v4Result').textContent, /192\.168\.1\.0/); assert.match(p.$('v4Result').textContent, /254/);
  p.$('v6Btn').click(); assert.match(p.$('v6Result').textContent, /2001:db8::/);
  p.$('subBtn').click(); assert.equal(p.$('subResult').querySelectorAll('tbody tr').length, 4);
  p.set('subMode', 'prefix', 'change'); p.set('subValue', '26'); p.$('subBtn').click();
  assert.equal(p.$('subResult').querySelectorAll('tbody tr').length, 4);
  p.$('rangeBtn').click(); assert.match(p.$('rangeResult').textContent, /192\.168\.1\.0\/28/);
  p.$('rangeCopyBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), '192.168.1.0/28');
  p.$('portToHexBtn').click(); assert.match(p.$('portResult').textContent, /HTTPS/); assert.equal(p.$('portHex').value, '01BB');
  p.set('portHex', '0050'); p.$('portToDecBtn').click(); assert.equal(p.$('portDec').value, '80');
  p.set('portLookup', '22'); p.$('portLookupBtn').click(); assert.match(p.$('portResult').textContent, /SSH/);
  p.set('v4Input', '999.1.1.1/24'); p.$('v4Btn').click(); assert.match(p.$('v4Result').textContent, /格式错误/);
});

test('timers stopwatch/countdown/pomodoro/multi/chime', async (t) => {
  const p = await loadPage(t);
  p.$('swStartBtn').click(); await sleep(35); p.$('swLapBtn').click(); p.$('swStartBtn').click();
  assert.match(p.$('swLaps').textContent, /00:00/);
  p.$('swResetBtn').click(); assert.equal(p.$('swDisplay').textContent, '00:00.000');
  p.set('cdHours', '0'); p.set('cdMinutes', '0'); p.set('cdSeconds', '2'); p.$('cdStartBtn').click();
  assert.match(p.$('cdStatus').textContent, /进行|剩余|倒计时/);
  p.$('cdStartBtn').click(); p.$('cdResetBtn').click(); assert.equal(p.$('cdDisplay').textContent, '00:02');
  p.$('pomStartBtn').click(); assert.match(p.$('pomStartBtn').textContent, /暂停/);
  p.$('pomSkipBtn').click(); assert.match(p.$('pomPhase').textContent, /短休/);
  p.$('pomResetBtn').click(); assert.match(p.$('pomPhase').textContent, /工作/);
  p.set('mtName', '茶'); p.set('mtMinutes', '1'); p.$('mtAddBtn').click();
  assert.match(p.$('mtList').textContent, /茶/); assert.match(p.window.localStorage.getItem('mtc_timers'), /茶/);
  const del = [...p.$('mtList').querySelectorAll('button')].find((b) => /删除|取消/.test(b.textContent)); del.click();
  assert.doesNotMatch(p.$('mtList').textContent, /茶/);
  p.$('chimeBtn').click(); assert.equal(p.$('chimeBtn').getAttribute('aria-pressed'), 'true');
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_chime')), 'on');
});

test('devtools JSON/Base64/URL/UUID/regex/diff/timestamp/JWT', async (t) => {
  const p = await loadPage(t);
  p.$('jsonFormatBtn').click(); assert.match(p.$('jsonOutput').value, /"name": "Ada"/);
  p.$('jsonMinifyBtn').click(); assert.equal(p.$('jsonOutput').value, '{"name":"Ada","age":18}');
  p.$('jsonCopyBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), p.$('jsonOutput').value);
  p.set('jsonInput', '{bad'); p.$('jsonFormatBtn').click(); assert.match(p.document.querySelector('#devtools').textContent, /JSON.*错误|解析失败|第.*行/);
  p.$('b64EncodeBtn').click(); const b64 = p.$('b64Output').value; p.set('b64Input', b64); p.$('b64DecodeBtn').click();
  assert.equal(p.$('b64Output').value, '你好，世界'); p.$('b64CopyBtn').click(); await sleep(10);
  p.$('urlEncodeBtn').click(); assert.match(p.$('urlOutput').value, /%E6%90%9C/);
  p.set('urlInput', p.$('urlOutput').value); p.$('urlDecodeBtn').click(); assert.match(p.$('urlOutput').value, /搜索/);
  p.set('urlInput', 'https://example.com/搜索?q=你好'); p.$('urlEncodeFullBtn').click(); assert.match(p.$('urlOutput').value, /https:\/\/example\.com\/%E6/);
  p.set('urlInput', p.$('urlOutput').value); p.$('urlDecodeFullBtn').click(); assert.match(p.$('urlOutput').value, /搜索/);
  p.$('urlCopyBtn').click(); await sleep(10);
  p.set('uuidCount', '3'); p.$('uuidBtn').click();
  assert.equal(p.$('uuidList').children.length, 3);
  p.$('uuidCopyBtn').click(); await sleep(10); assert.match(p.clipboard.at(-1), /[0-9a-f-]{36}/);
  p.$('reBtn').click(); assert.match(p.document.querySelector('#devtools').textContent, /123/);
  p.$('diffBtn').click(); assert.match(p.$('diffResult').textContent, /第二行/);
  p.$('tsToDateBtn').click(); assert.match(p.$('tsResult').textContent, /2026|2027|本地时间/);
  p.set('dtInput', '2026-12-14T12:00'); p.$('dtToTsBtn').click(); assert.match(p.$('tsResult').textContent, /\d{10}/);
  p.$('tsNowBtn').click(); assert.match(p.$('tsResult').textContent, /\d{10}/);
  p.$('jwtBtn').click(); assert.match(p.$('jwtResult').textContent, /Ada/); assert.match(p.$('jwtResult').textContent, /HS256/);
});

test('finance add/filter/chart/export/delete/clear', async (t) => {
  const p = await loadPage(t);
  p.set('fType', 'income', 'change'); p.set('fAmount', '100'); p.set('fCurrency', 'CNY', 'change'); p.set('fDate', '2026-12-14'); p.set('fNote', '=工资'); p.$('fAddBtn').click();
  p.set('fType', 'expense', 'change'); p.set('fAmount', '30'); p.set('fNote', '餐饮'); p.$('fAddBtn').click();
  assert.match(p.document.querySelector('#finance').textContent, /70/);
  p.set('fSearch', '餐饮'); assert.match(p.document.querySelector('#finance').textContent, /餐饮/);
  p.set('fSearch', ''); p.set('fFilterType', 'income', 'change'); assert.match(p.document.querySelector('#finance').textContent, /工资/);
  p.set('fFilterType', 'all', 'change'); p.set('fFilterCurrency', 'CNY', 'change'); p.set('fChartCurrency', 'USD', 'change');
  let blobText = '';
  const OriginalBlob = p.window.Blob;
  p.window.Blob = class extends OriginalBlob { constructor(parts, opts) { super(parts, opts); blobText = parts.join(''); } };
  p.$('fExportBtn').click(); assert.match(blobText, /'=工资/);
  const del = [...p.document.querySelectorAll('#finance button')].find((b) => b.textContent.trim() === '删除'); del.click();
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_finances')).length, 1);
  p.$('fClearBtn').click(); assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_finances')).length, 0);
});

test('links CRUD/search/filter/protocol whitelist', async (t) => {
  const p = await loadPage(t, { storage: { mtc_links: [{ name: 'Bad', url: 'javascript:alert(1)', category: '其他' }, { name: 'Example', url: 'https://example.com', category: '开发' }] } });
  assert.doesNotMatch(p.$('linkList').innerHTML, /javascript:/);
  assert.match(p.$('linkList').textContent, /Example/);
  p.set('linkName', 'Docs'); p.set('linkUrl', 'example.org/docs'); p.set('linkCategory', '开发', 'change');
  p.$('linkForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(p.$('linkList').textContent, /Docs/);
  p.set('searchInput', 'docs'); assert.match(p.$('linkList').textContent, /Docs/); assert.doesNotMatch(p.$('linkList').textContent, /Example/);
  p.set('searchInput', ''); p.set('filterCategory', '开发', 'change'); assert.match(p.$('linkList').textContent, /Example/);
  const edit = [...p.$('linkList').querySelectorAll('button')].find((b) => b.textContent === '编辑'); edit.click();
  assert.equal(p.$('linkName').value, 'Example'); p.$('linksCancelEditBtn').click(); assert.equal(p.$('linkName').value, '');
  const del = [...p.$('linkList').querySelectorAll('button')].find((b) => b.textContent === '删除'); del.click();
  assert.doesNotMatch(p.$('linkList').textContent, /Example/);
});

test('daynight city selection and locate', async (t) => {
  const p = await loadPage(t);
  assert.ok(p.$('citySel').options.length > 5);
  p.set('citySel', '1', 'change');
  assert.match(p.document.querySelector('#daynight').textContent, /日出|日落|昼|夜/);
  p.$('locateBtn').click();
  assert.match(p.$('toast').textContent, /定位/);
});

test('eSIM CRUD, QR modal and validation', async (t) => {
  const p = await loadPage(t);
  p.set('simName', '旅行卡'); p.set('simNumber', '+81 90-0000-0000'); p.set('simCarrier', 'Example'); p.set('simCode', 'LPA:1$example'); p.set('simExpiry', '2099-01-01'); p.set('simTotalGB', '10'); p.set('simRemainGB', '3');
  p.$('simForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(p.document.querySelector('#esim').textContent, /旅行卡/);
  const qrBtn = [...p.document.querySelectorAll('#esim button')].find((b) => /二维码|QR/.test(b.textContent)); qrBtn.click(); await sleep(20);
  assert.ok(p.document.querySelector('#esim canvas, #esim img, #esim table'));
  p.$('qrCloseBtn').click();
  const edit = [...p.document.querySelectorAll('#esim button')].find((b) => b.textContent === '编辑'); edit.click();
  assert.equal(p.$('simName').value, '旅行卡'); p.$('esimCancelEditBtn').click(); assert.equal(p.$('simName').value, '');
  const del = [...p.document.querySelectorAll('#esim button')].find((b) => b.textContent === '删除'); del.click();
  assert.doesNotMatch(p.document.querySelector('#esim').textContent, /旅行卡/);
});

test('VPS cost add/calc/delete and validation', async (t) => {
  const p = await loadPage(t);
  p.set('vName', '测试机'); p.set('vRent', '10'); p.set('vTraffic', '1000'); p.set('vBw', '100'); p.set('vRegion', '东京', 'change'); p.$('addBtn').click();
  assert.match(p.document.querySelector('#vps-cost').textContent, /测试机/);
  assert.match(p.document.querySelector('#vps-cost').textContent, /\$0\.01\/GB/);
  p.set('qTraffic', '500'); p.set('qPrice', '0.02'); p.$('calcBtn').click();
  assert.match(p.document.querySelector('#vps-cost').textContent, /\$10\.00|10\.00/);
  const del = [...p.document.querySelectorAll('#vps-cost button')].find((b) => b.textContent === '删除'); del.click();
  assert.doesNotMatch(p.document.querySelector('#vps-cost').textContent, /测试机/);
});

test('certs add/filter/delete and status', async (t) => {
  const p = await loadPage(t);
  const soon = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  p.set('certDomain', 'example.com'); p.set('certExpiry', soon); p.set('certIssuer', "Let's Encrypt"); p.$('certAutoRenew').checked = true;
  p.$('certForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(p.document.querySelector('#certs').textContent, /example\.com/);
  p.set('filterStatus', 'soon', 'change'); assert.match(p.document.querySelector('#certs').textContent, /example\.com/);
  p.set('filterStatus', 'normal', 'change'); assert.doesNotMatch(p.document.querySelector('#certs').textContent, /example\.com/);
  p.set('filterStatus', '', 'change');
  const del = [...p.document.querySelectorAll('#certs button')].find((b) => b.textContent === '删除'); del.click();
  assert.doesNotMatch(p.document.querySelector('#certs').textContent, /example\.com/);
});

test('text tools stats/translate/simplified-traditional/clean/case/copy', async (t) => {
  const p = await loadPage(t);
  p.set('mainText', '你好 world\n你好 world\n\n  Test  ');
  assert.match(p.document.querySelector('#text-tools').textContent, /字符|字数|行/);
  p.$('translateBtn').click(); await sleep(20); assert.match(p.$('transResult').textContent, /Hello/);
  p.$('swapBtn').click(); assert.equal(p.$('srcLang').value, 'en'); assert.equal(p.$('dstLang').value, 'zh-CN');
  p.set('mainText', '简体中文'); p.$('toTradBtn').click(); assert.equal(p.$('mainText').value, '簡體中文');
  p.$('toSimpBtn').click(); assert.equal(p.$('mainText').value, '简体中文');
  const cleanButtons = [...p.document.querySelectorAll('#text-tools button[data-clean]')];
  assert.equal(cleanButtons.length, 7);
  const samples = ['a\n\nb', '  a  \n b ', 'ＡＢＣ１２３', 'ABC123', '你好，世界。', 'Hello, world.', 'a\na\nb'];
  cleanButtons.forEach((btn, i) => { p.set('mainText', samples[i]); btn.click(); assert.notEqual(p.$('mainText').value, samples[i], btn.textContent); });
  p.set('mainText', 'hello world'); p.$('upperBtn').click(); assert.equal(p.$('mainText').value, 'HELLO WORLD');
  p.$('lowerBtn').click(); assert.equal(p.$('mainText').value, 'hello world');
  p.$('titleBtn').click(); assert.equal(p.$('mainText').value, 'Hello World');
  p.$('textCopyBtn').click(); await sleep(10); assert.equal(p.clipboard.at(-1), 'Hello World');
  p.$('clearBtn').click(); assert.equal(p.$('mainText').value, '');
});

test('external failures show explicit states', async (t) => {
  const p = await loadPage(t, { fetchOverrides: {
    'api.open-meteo.com': async () => { throw new Error('down'); },
    'wttr.in': async () => { throw new Error('down'); },
    'api.mymemory.translated.net': async () => { throw new Error('down'); },
    'dns.google': async () => { throw new Error('down'); },
    'cloudflare-dns.com': async () => { throw new Error('down'); },
  }, wait: 50 });
  assert.match(p.$('weatherResult').textContent, /天气查询失败/);
  p.set('mainText', '你好'); p.$('translateBtn').click(); await sleep(20);
  assert.match(p.$('transResult').textContent, /翻译失败/);
  p.set('dnsDomain', 'example.com'); p.$('dnsBtn').click(); await sleep(20);
  assert.match(p.$('dnsResult').textContent, /DNS 查询失败/);
});

test('regressions: Base64URL, diff cap and pomodoro invalid duration', async (t) => {
  const p = await loadPage(t);
  p.set('b64Input', '5L2g5aW9'); p.$('b64DecodeBtn').click();
  assert.equal(p.$('b64Output').value, '你好');
  p.set('diffLeft', Array.from({ length: 2001 }, (_, i) => String(i)).join('\n'));
  p.set('diffRight', 'x'); p.$('diffBtn').click();
  assert.match(p.$('diffStats').textContent, /最多比较 2000 行/);
  p.set('pomWork', '0'); p.$('pomResetBtn').click();
  assert.match(p.$('pomDisplay').textContent, /25:00/);
});


test('regressions: timeout, password classes, malformed storage and edit index shift', async (t) => {
  const p = await loadPage(t, { storage: {
    mtc_finances: [null, { type: 'income', amount: -5, note: 'bad', date: 'not-a-date', currency: 'XXX' }],
    mtc_timers: [null, { name: 'stored', seconds: 60, endAt: Date.now() + 60000 }],
    mtc_custom_rates: [1, 2],
    mtc_fx_history: [null, { amount: 1, from: 'USD', result: 7, to: 'CNY', rate: 7, date: '2026-12-14' }],
    mtc_links: [
      { name: 'First', url: 'https://first.example', category: '开发' },
      { name: 'Second', url: 'https://second.example', category: '开发' },
      { name: 'Third', url: 'https://third.example', category: '开发' },
    ],
  } });
  assert.ok(p.window.timeoutSignal(1000) instanceof AbortSignal);
  assert.match(p.$('mtList').textContent, /stored/);
  assert.match(p.$('historyList').textContent, /USD/);
  p.set('pwdLen', '8'); p.$('genPwdBtn').click();
  const pwd = p.$('pwdResult').textContent;
  assert.equal(pwd.length, 8);
  assert.match(pwd, /[A-Z]/); assert.match(pwd, /[a-z]/); assert.match(pwd, /[0-9]/); assert.match(pwd, /[^A-Za-z0-9]/);
  const editButtons = [...p.$('linkList').querySelectorAll('button')].filter((b) => b.textContent === '编辑');
  editButtons[2].click();
  assert.equal(p.$('linkName').value, 'Third');
  const deleteButtons = [...p.$('linkList').querySelectorAll('button')].filter((b) => b.textContent === '删除');
  deleteButtons[0].click();
  p.set('linkName', 'Third updated');
  p.$('linkForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  const links = JSON.parse(p.window.localStorage.getItem('mtc_links'));
  assert.deepEqual(links.map((x) => x.name), ['Second', 'Third updated']);
  p.set('mainText', '【测试】'); 
  const zh2en = [...p.document.querySelectorAll('#text-tools button[data-clean]')].find((b) => /中文标点/.test(b.textContent));
  zh2en.click(); assert.equal(p.$('mainText').value, '[测试]');
});


test('audit regressions: isolation, lazy APIs, search, dirty QR and data tools', async (t) => {
  const p = await loadPage(t, {
    url: 'https://tools.example.test/#qr',
    storage: {
      mtc_finances: [{ type: 'income', amount: 10, note: 'keep-finance', date: '2026-12-14', currency: 'CNY' }],
      mtc_links: [{ name: 'Keep Link', url: 'https://example.com', category: '开发' }],
      mtc_sims: [{ name: 'Keep SIM', number: '', carrier: '', code: 'LPA:1$keep', expiry: '2099-01-01', totalGB: 1, remainGB: 1 }],
      mtc_certs: [{ domain: 'keep.example.com', expiry: '2099-01-01', issuer: '', autoRenew: false }],
    },
  });
  assert.equal(p.fetch.calls.some((c) => c.url.includes('api.open-meteo.com')), false);
  assert.equal(p.fetch.calls.some((c) => c.url.includes('api.frankfurter.dev')), false);
  p.window.showPage('index'); await sleep(30);
  assert.equal(p.fetch.calls.some((c) => c.url.includes('api.open-meteo.com')), true);
  p.window.showPage('currency'); await sleep(30);
  assert.equal(p.fetch.calls.some((c) => c.url.includes('api.frankfurter.dev')), true);

  for (const [query, expected] of [['JSON 格式化', /开发者工具/], ['VPS 成本', /VPS 成本/], ['ssl 证书', /证书到期/], ['developer', /开发者工具/], ['bookmarks', /网址导航/]]) {
    p.set('searchTools', query);
    const visible = [...p.document.querySelectorAll('#toolGrid .card')].filter((x) => !x.classList.contains('hidden'));
    assert.equal(visible.length, 1, query);
    assert.match(visible[0].textContent, expected);
  }

  p.set('textInput', 'first'); p.$('genBtn').click();
  p.set('textInput', 'changed'); p.$('qrCopyBtn').click(); await sleep(10);
  assert.equal(p.clipboard.includes('changed'), false);
  assert.match(p.$('toast').textContent, /重新生成/);

  p.set('searchInput', 'Keep'); p.set('searchInput', ''); p.set('searchInput', 'Keep'); p.set('searchInput', '');
  [...p.$('linkList').querySelectorAll('button')].find((b) => b.textContent === '删除').click();
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_links')).length, 0);
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_finances')).length, 1);
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_sims')).length, 1);
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_certs')).length, 1);

  p.set('linkName', 'Local'); p.set('linkUrl', 'localhost:3000/app'); p.set('linkCategory', '开发', 'change');
  p.$('linkForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(JSON.parse(p.window.localStorage.getItem('mtc_links'))[0].url, 'http://localhost:3000/app');
  p.set('searchInput', '开发'); assert.match(p.$('linkList').textContent, /Local/);

  p.set('certDomain', '*.example.com'); p.set('certExpiry', '2020-01-01');
  p.$('certForm').dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  p.set('filterStatus', 'expired', 'change');
  assert.match(p.$('certList').textContent, /\*\.example\.com/);

  p.set('mainText', 'constructor\nconstructor\n__proto__\n__proto__');
  [...p.document.querySelectorAll('#text-tools button[data-clean]')].find((b) => /重复/.test(b.textContent)).click();
  assert.equal(p.$('mainText').value, 'constructor\n__proto__');
  [...p.document.querySelectorAll('#text-tools button')].find((b) => b.textContent === '撤销上一步').click();
  assert.equal(p.$('mainText').value, 'constructor\nconstructor\n__proto__\n__proto__');
});

test('audit regressions: network labels, DNS status and pomodoro skip', async (t) => {
  const p = await loadPage(t, { fetchOverrides: {
    'api.ipify.org': async () => { throw new Error('down'); },
    'api4.ipify.org': async () => { throw new Error('down'); },
    'api64.ipify.org': async () => ({ ok: true, status: 200, json: async () => ({ ip: '198.51.100.7' }), text: async () => '{}' }),
    'dns.google': async () => ({ ok: true, status: 200, json: async () => ({ Status: 3 }), text: async () => '{}' }),
  } });
  p.set('dnsDomain', 'https://missing.example/path'); p.$('startBtn').click(); await sleep(60);
  assert.match(p.$('ipResult').textContent, /198\.51\.100\.7/);
  assert.doesNotMatch(p.$('ipResult').textContent, /IPv6：198\.51\.100\.7/);
  assert.match(p.$('dnsResult').textContent, /NXDOMAIN|域名不存在/);
  p.$('pomSkipBtn').click();
  assert.equal(p.$('pomDone').textContent, '0');
});
