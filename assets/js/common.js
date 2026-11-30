/* ===== assets/js/common.js（单文件版改编：导航改为静态按钮 + SPA 路由） ===== */
'use strict';

/* My Tools Center — 共享工具函数与导航注入（不依赖任何外部库）。
   各页在 body 末尾引入本文件即可；首屏防闪烁由各页 head 内联脚本负责。 */

window.$ = function (id) { return document.getElementById(id); };

window.esc = function (s) {
  return String(s ?? '').replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

var _toastTimer = null;
window.toast = function (msg) {
  var t = window.$('toast');
  if (!t) return;
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { t.style.display = 'none'; }, 2200);
};

window.read = function (key, def) {
  if (def === undefined) def = [];
  try {
    var v = JSON.parse(localStorage.getItem(key));
    return v === null || v === undefined ? def : v;
  } catch (e) {
    return def;
  }
};

window.save = function (key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch (e) {
    window.toast('本地存储失败，可能空间不足');
    return false;
  }
};

window.copyString = async function (text) {
  try {
    await navigator.clipboard.writeText(String(text));
    window.toast('复制成功');
  } catch (e) {
    window.toast('复制失败，请手动复制');
  }
};

window.fmtNum = function (n, digits) {
  if (digits === undefined) digits = 2;
  var num = Number(n);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(digits);
};

/* 单文件版：导航为静态按钮，page 即分区 id；href 为 hash（#currency 等），
   由 showPage() 处理切换；MTC_PAGES 仅作页面清单与卡片链接校正。 */
window.MTC_PAGES = [
  { href:'#index', page:'index', label:'仪表盘', icon:'🏠' },
  { href:'#clock', page:'clock', label:'世界时钟', icon:'🕒' },
  { href:'#currency', page:'currency', label:'汇率计算', icon:'💱' },
  { href:'#network', page:'network', label:'网络检测', icon:'🌐' },
  { href:'#qr', page:'qr', label:'二维码生成', icon:'▦' },
  { href:'#security', page:'security', label:'安全工具', icon:'🔐' },
  { href:'#devtools', page:'devtools', label:'开发者工具', icon:'⌨️' },
  { href:'#finance', page:'finance', label:'财务记账', icon:'💰' },
  { href:'#links', page:'links', label:'网址导航', icon:'🔖' },
  { href:'#esim', page:'esim', label:'eSIM 管理', icon:'📱' },
  { href:'#vps-cost', page:'vps-cost', label:'VPS 成本', icon:'💻' }
];


/* ---------- 单文件版 SPA 路由 ---------- */
window.showPage = function (id) {
  var known = window.MTC_PAGES.map(function (p) { return p.page; });
  if (known.indexOf(id) === -1) id = 'index';
  document.querySelectorAll('.page').forEach(function (s) {
    s.classList.toggle('active', s.id === id);
  });
  document.querySelectorAll('#nav button').forEach(function (b) {
    b.classList.toggle('active', b.getAttribute('data-page') === id);
  });
  if (window.location.hash !== '#' + id) {
    try { history.replaceState(null, '', '#' + id); }
    catch (e) { window.location.hash = id; }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.addEventListener('hashchange', function () {
  window.showPage((window.location.hash || '#index').slice(1));
});

function _initCommon() {

  /* 启动时恢复主题 */
  try { if (localStorage.getItem('mtc_theme') === 'light') document.body.classList.add('light'); } catch (e) {}

  /* 今天日期：月-日 + 星期 */
  var today = window.$('today');
  if (today) {
    today.textContent = new Date().toLocaleDateString('zh-CN', {
      month: '2-digit', day: '2-digit', weekday: 'short'
    });
  }

  /* 主题切换 */
  var themeBtn = window.$('themeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      document.body.classList.toggle('light');
      try {
        localStorage.setItem('mtc_theme', document.body.classList.contains('light') ? 'light' : 'dark');
      } catch (e) { /* 存储不可用时仅切换本次显示 */ }
    });
  }
/* SPA 路由：按 hash 显示对应分区（默认仪表盘） */
  window.showPage((window.location.hash || '#index').replace(/^#/, ''));
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _initCommon);
} else {
  _initCommon();
}



/* 全局增强：备份/恢复、最近使用、快捷键；不改变各工具原有数据结构。 */
(function(){
  function addHistory(id){
    if(!id || id==='index') return;
    var list=read('mtc_usage_history',[]); if(!Array.isArray(list)) list=[];
    list.unshift({id:id,time:new Date().toISOString()});
    list=list.filter(function(x,i){return i===0 || x.id!==list[i-1].id;}).slice(0,12);
    save('mtc_usage_history',list); renderHistory();
  }
  function renderHistory(){
    var box=$('recentUsage'); if(!box)return;
    var names={clock:'世界时钟',currency:'汇率计算',network:'网络检测',qr:'二维码生成',security:'安全工具',devtools:'开发者工具',finance:'财务记账',links:'网址导航',esim:'eSIM 管理','vps-cost':'VPS 成本'};
    var list=read('mtc_usage_history',[]); if(!Array.isArray(list))list=[];
    box.innerHTML='<h2>最近使用</h2>'+(list.length?'<div class="list">'+list.map(function(x){return '<button class="btn" type="button" data-history="'+esc(x.id)+'">'+esc(names[x.id]||x.id)+' · '+new Date(x.time).toLocaleString()+'</button>';}).join('')+'</div>':'<p class="muted">使用工具后会显示在这里。</p>');
    box.querySelectorAll('[data-history]').forEach(function(b){b.addEventListener('click',function(){showPage(b.dataset.history);});});
  }
  var originalShow=window.showPage;
  window.showPage=function(id){originalShow(id);addHistory(id);syncFavoriteButton();};
  function currentPage(){return (location.hash||'#index').slice(1);}
  function favorites(){var a=read('mtc_favorites',[]);return Array.isArray(a)?a:[];}
  function renderFavorites(){
    var box=$('favoriteTools');if(!box)return;
    var names={clock:'世界时钟',currency:'汇率计算',network:'网络检测',qr:'二维码生成',security:'安全工具',devtools:'开发者工具',finance:'财务记账',links:'网址导航',esim:'eSIM 管理','vps-cost':'VPS 成本'};
    var a=favorites().filter(function(x){return names[x];});
    box.innerHTML='<h2>我的收藏</h2>'+(a.length?'<div class="row">'+a.map(function(id){return '<button class="btn" type="button" data-favorite-open="'+id+'">★ '+names[id]+'</button>';}).join('')+'</div>':'<p class="muted">点击顶部“收藏当前工具”，即可将常用工具固定在这里。</p>');
    box.querySelectorAll('[data-favorite-open]').forEach(function(b){b.addEventListener('click',function(){showPage(b.dataset.favoriteOpen);});});
  }
  function syncFavoriteButton(){var b=$('favoriteToggle');if(!b)return;var id=currentPage(),yes=favorites().indexOf(id)>=0;b.disabled=id==='index';b.textContent=yes?'★ 已收藏':'☆ 收藏当前工具';}
  function toggleFavorite(){var id=currentPage();if(id==='index')return;var a=favorites(),i=a.indexOf(id);if(i>=0)a.splice(i,1);else a.unshift(id);save('mtc_favorites',a);syncFavoriteButton();renderFavorites();toast(i>=0?'已取消收藏':'已加入收藏');}
  function backup(){
    var data={app:'My Tools Center',version:1,createdAt:new Date().toISOString(),storage:{}};
    for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('mtc_')===0)data.storage[k]=localStorage.getItem(k);}
    var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='my-tools-center-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(a.href);toast('备份文件已导出');
  }
  function restore(file){
    var reader=new FileReader();reader.onload=function(){try{var d=JSON.parse(reader.result);if(!d||d.app!=='My Tools Center'||!d.storage||typeof d.storage!=='object')throw Error('备份文件格式不正确');if(!confirm('导入备份会覆盖同名工具数据，是否继续？'))return;Object.keys(d.storage).forEach(function(k){if(k.indexOf('mtc_')===0&&typeof d.storage[k]==='string')localStorage.setItem(k,d.storage[k]);});toast('备份已恢复，正在刷新');setTimeout(function(){location.reload();},500);}catch(e){toast('恢复失败：'+e.message);}};reader.readAsText(file);
  }
  document.addEventListener('DOMContentLoaded',function(){
    renderHistory(); renderFavorites(); syncFavoriteButton();
    var fav=$('favoriteToggle'); if(fav)fav.addEventListener('click',toggleFavorite);
    window.addEventListener('hashchange',syncFavoriteButton);
    var exp=$('backupExport'),imp=$('backupImport'),file=$('backupFile');
    if(exp)exp.addEventListener('click',backup);
    if(imp&&file){imp.addEventListener('click',function(){file.click();});file.addEventListener('change',function(){if(file.files&&file.files[0])restore(file.files[0]);file.value='';});}
    document.addEventListener('keydown',function(e){
      if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();var s=$('searchTools');if(s){showPage('index');s.focus();}}
      if(e.altKey&&/^[1-9]$/.test(e.key)){var n=Number(e.key);var p=window.MTC_PAGES[n];if(p){e.preventDefault();showPage(p.page);}}
      if(e.altKey&&e.key==='0'){var p=window.MTC_PAGES[10];if(p){e.preventDefault();showPage(p.page);}}
      if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='b'){e.preventDefault();backup();}
    });
  });
})();
