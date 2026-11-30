(function(){
var ipv4='';
function setHtml(id,html){$(id).innerHTML=html;}
function row(k,v){return '<div class="item"><span>'+esc(k)+'</span><span>'+esc(v)+'</span></div>';}
function timeoutSignal(ms){try{return AbortSignal.timeout(ms);}catch(e){return undefined;}}
function fetchJson(url){return fetch(url,{signal:timeoutSignal(10000)}).then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.json();});}
function stepIp(){
setHtml('ipResult','<p class="muted">正在检测公网 IP…</p>');
var v4=fetchJson('https://api.ipify.org?format=json').then(function(d){if(!d||!d.ip)throw new Error('no ip');ipv4=d.ip;return d.ip;}).catch(function(){ipv4='';return null;});
var v6=fetchJson('https://api64.ipify.org?format=json').then(function(d){if(!d||!d.ip)throw new Error('no ip');return d.ip;}).catch(function(){return null;});
return Promise.all([v4,v6]).then(function(vals){
var html='';
if(vals[0])html+=row('公网 IPv4',vals[0]);else html+=row('公网 IPv4','获取失败，请检查网络后重试');
if(vals[1])html+=row('公网 IPv6',vals[1]);else html+=row('公网 IPv6','未检测到 IPv6 出口');
setHtml('ipResult',html);
});
}
function stepGeo(){
if(!ipv4){setHtml('geoResult','<p class="muted">无 IPv4 地址，无法查询地理位置。</p>');return Promise.resolve();}
setHtml('geoResult','<p class="muted">正在查询地理位置…</p>');
return fetchJson('https://ipapi.co/'+encodeURIComponent(ipv4)+'/json/').then(function(d){
if(!d||d.error)throw new Error('geo');
var lat=d.latitude!==undefined&&d.latitude!==null?String(d.latitude):'—';
var lon=d.longitude!==undefined&&d.longitude!==null?String(d.longitude):'—';
setHtml('geoResult',
row('国家',d.country_name||d.country||'—')+
row('城市',d.city||'—')+
row('地区',d.region||'—')+
row('组织',d.org||'—')+
row('ASN',d.asn||'—')+
row('时区',d.timezone||'—')+
row('经纬度',lat+'，'+lon));
}).catch(function(){
/* 主接口（ipapi.co）失败或被限流时，自动改用备用接口 ipwho.is */
return fetchJson('https://ipwho.is/'+encodeURIComponent(ipv4)).then(function(d2){
if(!d2||!d2.success)throw new Error('geo2');
var lat2=d2.latitude!==undefined&&d2.latitude!==null?String(d2.latitude):'—';
var lon2=d2.longitude!==undefined&&d2.longitude!==null?String(d2.longitude):'—';
var isp=(d2.connection&&d2.connection.isp)||'—';
setHtml('geoResult',
row('国家',d2.country||'—')+
row('城市',d2.city||'—')+
row('地区',d2.region||'—')+
row('组织',isp)+
row('ASN',(d2.connection&&d2.connection.asn)?String(d2.connection.asn):'—')+
row('时区',(d2.timezone&&d2.timezone.id)||'—')+
row('经纬度',lat2+'，'+lon2)+
row('数据来源','ipwho.is（备用）'));
}).catch(function(){setHtml('geoResult','<p class="muted">地理位置查询失败，请检查网络后重试。</p>');});
});
}
var TYPE_NAMES={1:'A',28:'AAAA',15:'MX',5:'CNAME',2:'NS',6:'SOA',16:'TXT'};
function dnsQuery(){
var domain=$('dnsDomain').value.trim();
var type=$('dnsType').value;
if(!domain){toast('请输入要查询的域名');setHtml('dnsResult','<p class="muted">请输入要查询的域名。</p>');return Promise.resolve();}
setHtml('dnsResult','<p class="muted">正在查询 DNS…</p>');
return fetchJson('https://dns.google/resolve?name='+encodeURIComponent(domain)+'&type='+encodeURIComponent(type)).then(function(d){
if(!d||d.Status!==0||!d.Answer||!d.Answer.length){setHtml('dnsResult','<p class="muted">未查询到 '+esc(type)+' 记录，请检查域名是否正确。</p>');return;}
var rows=d.Answer.map(function(a){return '<tr><td>'+esc(a.name||'')+'</td><td>'+esc(TYPE_NAMES[a.type]||String(a.type))+'</td><td>'+esc(a.data||'')+'</td><td>'+esc(String(a.TTL!==undefined?a.TTL:''))+'</td></tr>';}).join('');
setHtml('dnsResult','<table class="data"><thead><tr><th>名称</th><th>类型</th><th>数据</th><th>TTL（秒）</th></tr></thead><tbody>'+rows+'</tbody></table>');
}).catch(function(){setHtml('dnsResult','<p class="muted">DNS 查询失败，请检查网络后重试。</p>');});
}
$('dnsBtn').addEventListener('click',function(){dnsQuery();});
function stepBrowser(){
var mem=(navigator.deviceMemory!==undefined&&navigator.deviceMemory!==null)?(navigator.deviceMemory+' GB'):'浏览器未提供';
setHtml('browserResult',
row('User Agent',navigator.userAgent||'—')+
row('平台',navigator.platform||'—')+
row('语言',navigator.language||'—')+
row('CPU 核心数',navigator.hardwareConcurrency!==undefined?String(navigator.hardwareConcurrency):'—')+
row('设备内存',mem)+
row('屏幕分辨率',window.screen.width+' × '+window.screen.height)+
row('设备像素比',String(window.devicePixelRatio||'—')));
return Promise.resolve();
}
function stepPing(){
setHtml('pingResult','<p class="muted">正在测试连通性…</p>');$('pingSummary').textContent='';
var endpoints=[
{name:'Cloudflare',url:'https://www.cloudflare.com'},
{name:'Google',url:'https://www.google.com/generate_204'},
{name:'GitHub',url:'https://github.com'}
];
var jobs=endpoints.map(function(ep){
var t0=performance.now();
return fetch(ep.url,{mode:'no-cors',cache:'no-store',signal:timeoutSignal(10000)}).then(function(){return {name:ep.name,ms:Math.round(performance.now()-t0)};}).catch(function(){return {name:ep.name,ms:null};});
});
return Promise.all(jobs).then(function(results){
setHtml('pingResult',results.map(function(r){return row(r.name,r.ms===null?'失败':r.ms+' 毫秒');}).join(''));
var ok=results.filter(function(r){return r.ms!==null;}).map(function(r){return r.ms;});
if(!ok.length){$('pingSummary').textContent='3 个端点均测试失败，请检查网络后重试。';return;}
var fastest=Math.min.apply(null,ok);
var avg=Math.round(ok.reduce(function(a,b){return a+b;},0)/ok.length);
$('pingSummary').textContent='最快延迟：'+fastest+' 毫秒 · 平均延迟：'+avg+' 毫秒（共 '+ok.length+' 个端点成功）';
});
}
$('startBtn').addEventListener('click',function(){
var btn=$('startBtn');btn.disabled=true;$('netStatus').textContent='检测中…';
stepIp().then(stepGeo).then(dnsQuery).then(stepBrowser).then(stepPing).then(function(){
$('netStatus').textContent='检测完成。';toast('网络检测完成');
}).catch(function(){
$('netStatus').textContent='检测完成（部分步骤失败）。';toast('部分步骤失败，其他步骤已完成');
}).finally(function(){btn.disabled=false;});
});
})();
