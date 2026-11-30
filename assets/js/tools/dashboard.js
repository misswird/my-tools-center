(function(){

'use strict';
/* ---------- 工具卡片：按 common.js 的 MTC_PAGES 校正链接 ---------- */
var TOOLS=[
{id:'index',name:'仪表盘',aliases:['home','dashboard'],href:'#index'},
{id:'clock',name:'世界时钟',aliases:['world-clock','time-zones'],href:'#clock'},
{id:'currency',name:'汇率计算',aliases:['currency-converter','exchange'],href:'#currency'},
{id:'network',name:'网络检测',aliases:['ip','network-check','ip-check'],href:'#network'},
{id:'qr',name:'二维码生成',aliases:['qrcode','qr-code'],href:'#qr'},
{id:'security',name:'安全工具',aliases:['security-tools'],href:'#security'},
{id:'devtools',name:'开发者工具',aliases:['developer','dev','developer-tools'],href:'#devtools'},
{id:'finance',name:'财务记账',aliases:['finance-panel','money'],href:'#finance'},
{id:'links',name:'网址导航',aliases:['navigation','nav','bookmarks'],href:'#links'},
{id:'esim',name:'eSIM 管理',aliases:['esim-manager','sim'],href:'#esim'},
{id:'vps-cost',name:'VPS 成本',aliases:['vps','vps-calculator'],href:'#vps-cost'}
];
function normKey(s){return String(s==null?'':s).toLowerCase().replace(/[\s_]+/g,'-');}
function entryHref(e){if(!e)return '';if(typeof e==='string')return e;return e.href||e.url||e.path||e.file||'';}
function entryKeys(e){var keys=[];if(!e||typeof e!=='object')return keys;['id','slug','key','page','name','title','label'].forEach(function(f){if(e[f])keys.push(e[f]);});return keys;}
function pageEntries(){
if(typeof MTC_PAGES==='undefined'||!MTC_PAGES)return [];
if(Array.isArray(MTC_PAGES))return MTC_PAGES;
if(typeof MTC_PAGES==='object')return Object.keys(MTC_PAGES).map(function(k){var v=MTC_PAGES[k];if(typeof v==='string')return {id:k,href:v};if(v&&typeof v==='object'){if(!v.id)v.id=k;return v;}return null;}).filter(function(x){return !!x;});
return [];
}
(function resolveToolLinks(){
try{
var entries=pageEntries();if(!entries.length)return;
TOOLS.forEach(function(tool){
for(var i=0;i<entries.length;i++){
var href=entryHref(entries[i]);if(!href)continue;
var keys=entryKeys(entries[i]).map(normKey);
var hit=keys.indexOf(normKey(tool.id))!==-1||keys.indexOf(normKey(tool.name))!==-1||tool.aliases.some(function(a){return keys.indexOf(normKey(a))!==-1;});
if(hit){tool.href=href;break;}
}
});
document.querySelectorAll('#toolGrid [data-tool]').forEach(function(card){
var tool=null;TOOLS.forEach(function(t){if(t.id===card.getAttribute('data-tool'))tool=t;});
if(tool)card.setAttribute('href',tool.href);
});
var linksTool=null;TOOLS.forEach(function(t){if(t.id==='links')linksTool=t;});
if(linksTool&&$('linksManageLink'))$('linksManageLink').setAttribute('href',linksTool.href);
}catch(e){/* MTC_PAGES 不可用时保留内置链接 */}
})();

/* ---------- 工具搜索 ---------- */
$('searchTools').addEventListener('input',function(){
var q=$('searchTools').value.trim().toLowerCase();var count=0;
document.querySelectorAll('#toolGrid .card').forEach(function(card){
var hay=(card.textContent+' '+(card.getAttribute('data-search')||'')).toLowerCase();
var match=!q||hay.indexOf(q)!==-1;
card.classList.toggle('hidden',!match);if(match)count++;
});
$('noSearch').classList.toggle('hidden',count!==0);
});

/* ---------- 天气（Open-Meteo） ---------- */
var WEATHER_CODE={0:'晴',1:'多云',2:'多云',3:'多云',45:'雾',48:'雾',51:'毛毛雨',53:'毛毛雨',55:'毛毛雨',61:'雨',63:'雨',65:'雨',71:'雪',73:'雪',75:'雪',80:'阵雨',81:'阵雨',82:'阵雨',95:'雷阵雨'};
function weatherLabel(code){return Object.prototype.hasOwnProperty.call(WEATHER_CODE,code)?WEATHER_CODE[code]:('天气代码 '+code);}
async function loadWeather(lat,lon,label){
var box=$('weatherResult');box.textContent='正在加载天气……';
try{
if(!Number.isFinite(lat)||!Number.isFinite(lon))throw new Error('坐标无效');
var url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto';
var r=await fetch(url);
if(!r.ok)throw new Error('天气接口暂不可用');
var d=await r.json();var c=d&&d.current;
if(!c||!Number.isFinite(c.temperature_2m))throw new Error('未获得天气数据');
var hum=Number.isFinite(c.relative_humidity_2m)?c.relative_humidity_2m+'%':'—';
var wind=Number.isFinite(c.wind_speed_10m)?c.wind_speed_10m+' km/h':'—';
box.innerHTML='<div class="big">'+esc(String(c.temperature_2m))+'°C</div><p>'+esc(label)+' · '+esc(weatherLabel(c.weather_code))+'</p><p>湿度 '+esc(hum)+' · 风速 '+esc(wind)+'</p><p class="muted">更新于 '+esc(new Date().toLocaleTimeString('zh-CN'))+' · 数据来源：Open-Meteo</p>';
}catch(e){
/* 主接口（Open-Meteo）失败或被限流时，自动改用备用接口 wttr.in */
try{
var r2=await fetch('https://wttr.in/'+lat+','+lon+'?format=j1');
if(!r2.ok)throw new Error('备用接口暂不可用');
var d2=await r2.json();var c2=d2&&d2.current_condition&&d2.current_condition[0];
if(!c2||c2.temp_C===undefined)throw new Error('未获得天气数据');
var desc=(c2.weatherDesc&&c2.weatherDesc[0]&&c2.weatherDesc[0].value)||'—';
box.innerHTML='<div class="big">'+esc(String(c2.temp_C))+'°C</div><p>'+esc(label)+' · '+esc(desc)+'</p><p>湿度 '+esc(String(c2.humidity!==undefined?c2.humidity:'—'))+'% · 风速 '+esc(String(c2.windspeedKmph!==undefined?c2.windspeedKmph:'—'))+' km/h</p><p class="muted">更新于 '+esc(new Date().toLocaleTimeString('zh-CN'))+' · 数据来源：wttr.in（备用）</p>';
}catch(e2){box.textContent='天气查询失败：主接口与备用接口均暂不可用，请检查网络后重试。';}
}
}
function currentWeatherSelection(){
var sel=$('weatherCity');var opt=sel.options[sel.selectedIndex];
if(!opt)return null;
if(opt.value==='geo'&&opt.dataset.lat&&opt.dataset.lon)return {lat:Number(opt.dataset.lat),lon:Number(opt.dataset.lon),label:'我的位置'};
var parts=opt.value.split(',');var lat=Number(parts[0]),lon=Number(parts[1]);
if(!Number.isFinite(lat)||!Number.isFinite(lon))return null;
return {lat:lat,lon:lon,label:opt.textContent};
}
function refreshWeather(){var s=currentWeatherSelection();if(s)loadWeather(s.lat,s.lon,s.label);}
$('weatherCity').addEventListener('change',refreshWeather);
$('weatherRefresh').addEventListener('click',refreshWeather);
$('geoBtn').addEventListener('click',function(){
if(!navigator.geolocation){toast('当前浏览器不支持定位');$('weatherResult').textContent='当前浏览器不支持定位，请手动选择城市。';return;}
$('weatherResult').textContent='正在获取您的位置……';
navigator.geolocation.getCurrentPosition(function(pos){
var lat=pos.coords.latitude,lon=pos.coords.longitude;
if(!Number.isFinite(lat)||!Number.isFinite(lon)){toast('定位结果无效');$('weatherResult').textContent='定位结果无效，请手动选择城市。';return;}
var sel=$('weatherCity');var opt=sel.querySelector('option[value="geo"]');
if(!opt){opt=document.createElement('option');opt.value='geo';sel.appendChild(opt);}
opt.textContent='我的位置（'+lat.toFixed(2)+', '+lon.toFixed(2)+'）';opt.dataset.lat=String(lat);opt.dataset.lon=String(lon);sel.value='geo';
loadWeather(lat,lon,'我的位置');
},function(){toast('无法获取您的位置，请检查浏览器定位权限');$('weatherResult').textContent='无法获取您的位置，请检查浏览器定位权限，或手动选择城市。';},{timeout:10000});
});

/* ---------- 世界时钟（复用 v1 逻辑，键名 mtc_clocks 不变） ---------- */
var defaultClocks=[['北京','Asia/Shanghai'],['东京','Asia/Tokyo'],['新加坡','Asia/Singapore'],['伦敦','Europe/London'],['巴黎','Europe/Paris'],['纽约','America/New_York'],['洛杉矶','America/Los_Angeles'],['悉尼','Australia/Sydney']];
var clocks=read('mtc_clocks',defaultClocks);
if(!Array.isArray(clocks)||!clocks.every(function(x){return Array.isArray(x)&&x.length>=2&&typeof x[0]==='string'&&typeof x[1]==='string';}))clocks=defaultClocks.slice();
var CLOCK_NAMES={'Asia/Shanghai':'北京','Asia/Hong_Kong':'香港','Asia/Tokyo':'东京','Asia/Seoul':'首尔','Asia/Singapore':'新加坡','Asia/Bangkok':'曼谷','Asia/Dubai':'迪拜','Europe/London':'伦敦','Europe/Paris':'巴黎','Europe/Berlin':'柏林','Europe/Moscow':'莫斯科','America/New_York':'纽约','America/Chicago':'芝加哥','America/Los_Angeles':'洛杉矶','America/Toronto':'多伦多','Australia/Sydney':'悉尼','Pacific/Auckland':'奥克兰','Asia/Kolkata':'新德里'};
function clockItemHtml(pair,i,spanPrefix){
return '<div class="item"><div><strong>'+esc(pair[0])+'</strong><small>'+esc(pair[1])+' · <span id="'+spanPrefix+i+'">--:--:--</span></small></div><div class="item-actions"><button class="btn small danger" type="button" data-del-clock="'+i+'">删除</button></div></div>';
}
function renderClocks(){
var html=clocks.map(function(pair,i){return clockItemHtml(pair,i,'ct');}).join('')||'<p class="muted">请添加城市。</p>';
$('clockList').innerHTML=html;
var list2=$('clockList2');
if(list2)list2.innerHTML=clocks.map(function(pair,i){return clockItemHtml(pair,i,'c2t');}).join('')||'<p class="muted">请添加城市。</p>';
tickClocks();
}
function tickClocks(){
var now=new Date();
clocks.forEach(function(pair,i){
[['ct',$('clockFormat')],['c2t',$('clockFormat2')]].forEach(function(cfg){
var el=$(cfg[0]+i);if(!el)return;
var fmtEl=cfg[1];
try{
el.textContent=new Intl.DateTimeFormat('zh-CN',{timeZone:pair[1],hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:fmtEl&&fmtEl.value==='12'}).format(now)+' · '+new Intl.DateTimeFormat('zh-CN',{timeZone:pair[1],month:'2-digit',day:'2-digit',weekday:'short'}).format(now);
}catch(e){el.textContent='时区无效';}
});
});
}
function addClockFrom(selectId){
var zone=$(selectId).value;
if(clocks.some(function(x){return x[1]===zone;}))return toast('该城市已添加');
clocks.push([CLOCK_NAMES[zone]||zone,zone]);save('mtc_clocks',clocks);renderClocks();toast('已添加');
}
function addClock(){addClockFrom('clockAdd');}
$('clockAddBtn').addEventListener('click',addClock);
var clockAddBtn2=$('clockAddBtn2');
if(clockAddBtn2)clockAddBtn2.addEventListener('click',function(){addClockFrom('clockAdd2');});
$('clockFormat').addEventListener('change',tickClocks);
var clockFormat2=$('clockFormat2');
if(clockFormat2)clockFormat2.addEventListener('change',tickClocks);
function onClockListClick(e){
var btn=e.target.closest('[data-del-clock]');if(!btn)return;
clocks.splice(Number(btn.getAttribute('data-del-clock')),1);save('mtc_clocks',clocks);renderClocks();
}
$('clockList').addEventListener('click',onClockListClick);
var clockList2=$('clockList2');
if(clockList2)clockList2.addEventListener('click',onClockListClick);

/* ---------- 日期卡片 ---------- */
function tickDate(){
var now=new Date();
var y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0'),d=String(now.getDate()).padStart(2,'0');
$('dateFull').textContent=y+'-'+m+'-'+d;
$('dateWeek').textContent='星期'+'日一二三四五六'[now.getDay()];
$('dateLong').textContent=now.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
$('localTime').textContent=now.toLocaleTimeString('zh-CN',{hour12:false});
}

/* ---------- 倒计时（localStorage mtc_countdowns，格式 [{title, date}]） ---------- */
var countdowns=read('mtc_countdowns',[]);
if(!Array.isArray(countdowns))countdowns=[];
countdowns=countdowns.filter(function(x){return x&&typeof x.title==='string'&&typeof x.date==='string'&&!isNaN(Date.parse(x.date));});
function renderCountdowns(){
var box=$('cdList');
if(!countdowns.length){box.innerHTML='<p class="muted">暂无倒计时，添加一个重要日子吧。</p>';return;}
var today=new Date();today.setHours(0,0,0,0);
var rows=countdowns.map(function(c,i){return {c:c,i:i};}).sort(function(a,b){return Date.parse(a.c.date)-Date.parse(b.c.date);});
box.innerHTML=rows.map(function(row){
var target=new Date(row.c.date+'T00:00:00');
var diff=Math.round((target-today)/86400000);
var status;
if(diff<0)status='<span class="badge">已到期</span> <span class="muted">已过 '+esc(String(-diff))+' 天</span>';
else if(diff===0)status='<strong>今天到期</strong>';
else status='还有 <strong>'+esc(String(diff))+' 天</strong>';
return '<div class="item"><div><strong>'+esc(row.c.title)+'</strong><small>目标日期：'+esc(row.c.date)+'</small></div><div class="item-actions">'+status+'<button class="btn small danger" type="button" data-del-cd="'+row.i+'">删除</button></div></div>';
}).join('');
}
$('cdAddBtn').addEventListener('click',function(){
var title=$('cdTitle').value.trim(),date=$('cdDate').value;
if(!title||!date)return toast('请填写标题和目标日期');
if(isNaN(Date.parse(date)))return toast('目标日期无效');
countdowns.push({title:title,date:date});
if(!save('mtc_countdowns',countdowns)){countdowns.pop();return;}
$('cdTitle').value='';$('cdDate').value='';renderCountdowns();toast('已添加');
});
$('cdList').addEventListener('click',function(e){
var btn=e.target.closest('[data-del-cd]');if(!btn)return;
countdowns.splice(Number(btn.getAttribute('data-del-cd')),1);save('mtc_countdowns',countdowns);renderCountdowns();toast('已删除');
});

/* ---------- 快捷网址（取 mtc_links 前 6 条，默认空） ---------- */
function renderQuickLinks(){
var links=read('mtc_links',[]);
if(!Array.isArray(links))links=[];
links=links.filter(function(x){return x&&typeof x.name==='string'&&typeof x.url==='string'&&/^https?:\/\//i.test(x.url);}).slice(0,6);
var box=$('quickLinks');
if(!links.length){box.innerHTML='<p class="muted">暂无快捷网址，去网址导航添加。</p>';return;}
box.innerHTML=links.map(function(x){
return '<div class="item"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.url)+'</small></div><div class="item-actions"><a class="btn small" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">打开</a></div></div>';
}).join('');
}
window.addEventListener('storage',function(e){if(e.key==='mtc_links')renderQuickLinks();});

/* ---------- 系统信息（只读） ---------- */
function updateOnline(){var el=$('sysOnline');if(el)el.textContent=navigator.onLine?'在线':'离线';}
function renderSysInfo(){
$('sysUA').textContent=navigator.userAgent||'未知';
$('sysPlatform').textContent=navigator.platform||'未知';
$('sysLang').textContent=navigator.language||'未知';
$('sysScreen').textContent=screen.width+'×'+screen.height;
$('sysDpr').textContent=String(window.devicePixelRatio||1);
try{$('sysTZ').textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||'未知';}catch(e){$('sysTZ').textContent='未知';}
updateOnline();
}
function tickSysTime(){var el=$('sysTime');if(el)el.textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false});}
window.addEventListener('online',updateOnline);
window.addEventListener('offline',updateOnline);

/* ---------- 初始化 ---------- */
renderClocks();
renderCountdowns();
renderQuickLinks();
renderSysInfo();
tickDate();
tickSysTime();
refreshWeather();
setInterval(refreshWeather,600000); /* 天气每 10 分钟自动刷新一次 */
setInterval(function(){tickClocks();tickDate();tickSysTime();},1000);

})();
