(function(){
var FIAT=['USD','EUR','GBP','CNY','JPY','HKD','SGD','AUD','CAD','CHF'];
var CRYPTO={USDT:'tether',TON:'toncoin',TRX:'tron'};
var ALL=FIAT.concat(Object.keys(CRYPTO));
var NAMES={USD:'美元',EUR:'欧元',GBP:'英镑',CNY:'人民币',JPY:'日元',HKD:'港元',SGD:'新加坡元',AUD:'澳元',CAD:'加元',CHF:'瑞士法郎',USDT:'泰达币',TON:'Toncoin',TRX:'波场币'};
function isCrypto(c){return !!CRYPTO[c];}
function todayStr(){return new Date().toISOString().slice(0,10);}
function parseStored(v,def){if(v===null||v===undefined)return def;if(typeof v==='string'){try{return JSON.parse(v);}catch(e){return def;}}return v;}
function getCustomRates(){return parseStored(read('mtc_custom_rates',{}),{});}
function getHistory(){return parseStored(read('mtc_fx_history',[]),[]);}
function fmt(n){if(!isFinite(n))return '—';var a=Math.abs(n);var d=a>=1000?2:(a>=1?4:6);return Number(n.toFixed(d)).toLocaleString('zh-CN',{maximumFractionDigits:d});}
function fillSelect(el,selected){el.innerHTML=ALL.map(function(c){return '<option value="'+esc(c)+'"'+(c===selected?' selected':'')+'>'+esc(c)+' · '+esc(NAMES[c]||c)+'</option>';}).join('');}
fillSelect($('fxFrom'),'USD');fillSelect($('fxTo'),'CNY');fillSelect($('customFrom'),'USD');fillSelect($('customTo'),'CNY');
function lookupCustom(from,to){var rates=getCustomRates();var key=from+'-'+to;if(rates[key]!==undefined&&isFinite(Number(rates[key]))&&Number(rates[key])>0)return {rate:Number(rates[key]),reversed:false};var rev=to+'-'+from;if(rates[rev]!==undefined&&isFinite(Number(rates[rev]))&&Number(rates[rev])>0)return {rate:1/Number(rates[rev]),reversed:true};return null;}
function renderCustom(){var rates=getCustomRates();var keys=Object.keys(rates);if(!keys.length){$('customList').innerHTML='<p class="muted">暂无自定义汇率。</p>';return;}keys.sort();$('customList').innerHTML=keys.map(function(k){return '<div class="item"><span>1 '+esc(k.split('-')[0])+' = '+esc(String(rates[k]))+' '+esc(k.split('-')[1])+'</span><span class="item-actions"><button class="btn danger small" type="button" data-del-custom="'+esc(k)+'">删除</button></span></div>';}).join('');}
function renderHistory(){var h=getHistory();if(!h.length){$('historyList').innerHTML='<p class="muted">暂无换算记录。</p>';return;}$('historyList').innerHTML=h.map(function(it,i){return '<div class="item"><span>'+esc(String(it.amount))+' '+esc(it.from)+' = '+esc(String(it.result))+' '+esc(it.to)+' <span class="muted">（1 '+esc(it.from)+' = '+esc(String(it.rate))+' '+esc(it.to)+'，'+esc(it.date||'')+'）</span></span><span class="item-actions"><button class="btn danger small" type="button" data-del-history="'+i+'">删除</button></span></div>';}).join('');}
$('customList').addEventListener('click',function(e){var k=e.target&&e.target.getAttribute?e.target.getAttribute('data-del-custom'):null;if(!k)return;var rates=getCustomRates();delete rates[k];save('mtc_custom_rates',rates);renderCustom();toast('已删除自定义汇率');});
$('historyList').addEventListener('click',function(e){var i=e.target&&e.target.getAttribute?e.target.getAttribute('data-del-history'):null;if(i===null||i==='')return;var h=getHistory();h.splice(Number(i),1);save('mtc_fx_history',h);renderHistory();toast('已删除该条记录');});
$('clearHistory').addEventListener('click',function(){if(!getHistory().length){toast('历史记录已为空');return;}if(!confirm('确定要清空全部换算历史吗？'))return;save('mtc_fx_history',[]);renderHistory();toast('已清空全部历史');});
$('customSave').addEventListener('click',function(){var from=$('customFrom').value,to=$('customTo').value;var rate=parseFloat($('customRate').value);if(from===to){toast('原币种与目标币种不能相同');return;}if(!isFinite(rate)||rate<=0){toast('请输入有效的自定义汇率');return;}var rates=getCustomRates();rates[from+'-'+to]=rate;save('mtc_custom_rates',rates);$('customRate').value='';renderCustom();toast('已保存自定义汇率');});
$('fxSwap').addEventListener('click',function(){var f=$('fxFrom').value;$('fxFrom').value=$('fxTo').value;$('fxTo').value=f;doConvert(false);});
function frankfurter(from,to){return fetch('https://api.frankfurter.dev/v1/latest?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to)).then(function(r){if(!r.ok)throw new Error('frankfurter');return r.json();}).then(function(d){if(!d||!d.rates||!isFinite(d.rates[to]))throw new Error('frankfurter');return {rate:Number(d.rates[to]),date:d.date||todayStr()};});}
var cgCache=null,cgCacheAt=0;
function coinGecko(){var now=Date.now();if(cgCache&&now-cgCacheAt<60000)return Promise.resolve(cgCache);return fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether,toncoin,tron&vs_currencies=usd,eur,cny').then(function(r){if(!r.ok)throw new Error('coingecko');return r.json();}).then(function(d){if(!d||!d.tether||!isFinite(d.tether.usd))throw new Error('coingecko');cgCache=d;cgCacheAt=now;return d;});}
function cryptoUsd(prices,code){var id=CRYPTO[code];if(!prices[id]||!isFinite(prices[id].usd))throw new Error('coingecko');return Number(prices[id].usd);}
/* 实时换算：manual=true 只在点“换算”按钮时传入（会写历史、失败时弹提示）；
   输入金额、切换币种、自动刷新都走静默换算，只更新结果，不写历史、不弹提示。 */
var fxLastOk=false;
function fxUpdated(){return ' · 更新于 '+new Date().toLocaleTimeString('zh-CN');}
function doConvert(manual){
var amount=parseFloat($('fxAmount').value);
var from=$('fxFrom').value,to=$('fxTo').value;
$('fxError').classList.add('hidden');$('fxError').textContent='';
if(!isFinite(amount)||amount<0){if(manual)toast('请输入有效金额');return;}
if(from===to){var r0=amount;$('fxBig').textContent=fmt(amount)+' '+from+' = '+fmt(r0)+' '+to;$('fxMeta').textContent='1 '+from+' = 1 '+to+' · 汇率日期：'+todayStr()+fxUpdated();fxLastOk=true;if(manual)pushHistory(from,to,amount,r0,1);return;}
var custom=lookupCustom(from,to);
if(custom){var res=amount*custom.rate;$('fxBig').textContent=fmt(amount)+' '+from+' = '+fmt(res)+' '+to;$('fxMeta').textContent='1 '+from+' = '+fmt(custom.rate)+' '+to+' · 使用自定义汇率 · 汇率日期：'+todayStr()+fxUpdated();fxLastOk=true;if(manual)pushHistory(from,to,amount,res,custom.rate);return;}
$('fxConvert').disabled=true;$('fxBig').textContent='换算中…';$('fxMeta').textContent='';
var job;
if(!isCrypto(from)&&!isCrypto(to)){job=frankfurter(from,to).then(function(x){return {rate:x.rate,date:x.date,source:'Frankfurter'};});}
else if(isCrypto(from)&&!isCrypto(to)){job=coinGecko().then(function(p){var usd=cryptoUsd(p,from);if(to==='USD')return {rate:usd,date:todayStr(),source:'CoinGecko'};return frankfurter('USD',to).then(function(x){return {rate:usd*x.rate,date:x.date,source:'CoinGecko + Frankfurter（经 USD 换算）'};});});}
else if(!isCrypto(from)&&isCrypto(to)){job=coinGecko().then(function(p){var usd=cryptoUsd(p,to);if(from==='USD')return {rate:1/usd,date:todayStr(),source:'CoinGecko'};return frankfurter(from,'USD').then(function(x){return {rate:x.rate/usd,date:x.date,source:'CoinGecko + Frankfurter（经 USD 换算）'};});});}
else{job=coinGecko().then(function(p){var f=cryptoUsd(p,from),t=cryptoUsd(p,to);return {rate:f/t,date:todayStr(),source:'CoinGecko（经 USD 换算）'};});}
job.then(function(x){var result=amount*x.rate;$('fxBig').textContent=fmt(amount)+' '+from+' = '+fmt(result)+' '+to;$('fxMeta').textContent='1 '+from+' = '+fmt(x.rate)+' '+to+' · 来源：'+x.source+' · 汇率日期：'+x.date+fxUpdated();fxLastOk=true;if(manual)pushHistory(from,to,amount,Number(result.toFixed(6)),Number(x.rate.toFixed(8)));}).catch(function(){fxLastOk=false;var el=$('fxError');el.textContent='汇率接口暂不可用，请检查网络后重试';el.classList.remove('hidden');$('fxBig').textContent='换算失败';$('fxMeta').textContent='';if(manual)toast('汇率接口暂不可用，请检查网络后重试');}).finally(function(){$('fxConvert').disabled=false;});
}
$('fxConvert').addEventListener('click',function(){doConvert(true);});
var fxDebounce=null;
function scheduleConvert(){if(fxDebounce)clearTimeout(fxDebounce);fxDebounce=setTimeout(function(){doConvert(false);},400);}
$('fxAmount').addEventListener('input',scheduleConvert);
$('fxFrom').addEventListener('change',function(){doConvert(false);});
$('fxTo').addEventListener('change',function(){doConvert(false);});
/* 汇率每 60 秒自动刷新一次（仅在汇率页打开且上次换算成功时） */
setInterval(function(){var sec=$('currency');if(sec&&sec.classList.contains('active')&&fxLastOk)doConvert(false);},60000);
function pushHistory(from,to,amount,result,rate){var h=getHistory();h.unshift({from:from,to:to,amount:amount,result:result,rate:rate,date:todayStr()});h=h.slice(0,20);save('mtc_fx_history',h);renderHistory();}
renderCustom();renderHistory();
doConvert(false); /* 打开页面即自动换算一次，无需点按钮 */
})();
