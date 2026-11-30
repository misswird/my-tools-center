(function(){
'use strict';
var SYMBOLS = { CNY: '¥', USD: '$', EUR: '€', USDT: '₮' };
var CURRENCIES = ['CNY', 'USD', 'EUR', 'USDT'];

function loadRecords(){
  try{
    var v = read('mtc_finances', null);
    if(v === null || v === undefined) return [];
    var arr = typeof v === 'string' ? JSON.parse(v) : v;
    if(!Array.isArray(arr)) return [];
    return arr.map(function(r){
      return {
        type: r.type === 'income' ? 'income' : 'expense',
        amount: Number(r.amount) || 0,
        note: String(r.note == null ? '' : r.note),
        date: String(r.date || ''),
        currency: CURRENCIES.indexOf(r.currency) >= 0 ? r.currency : 'CNY'
      };
    });
  }catch(e){ return []; }
}
function saveRecords(records){ try{ save('mtc_finances', records); }catch(e){} }
function fmtMoney(amount, currency){
  var n = Number(amount);
  if(!isFinite(n)) n = 0;
  return (SYMBOLS[currency] || '') + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function todayStr(){
  var d = new Date();
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : '' + m) + '-' + (day < 10 ? '0' + day : '' + day);
}
function monthKey(dateStr){
  if(!dateStr || dateStr.length < 7) return '';
  return dateStr.slice(0, 7);
}
function last6Months(){
  var out = [], d = new Date();
  d.setDate(1);
  for(var i = 5; i >= 0; i--){
    var t = new Date(d.getFullYear(), d.getMonth() - i, 1);
    var m = t.getMonth() + 1;
    out.push(t.getFullYear() + '-' + (m < 10 ? '0' + m : '' + m));
  }
  return out;
}

var records = loadRecords();
$('fDate').value = todayStr();

function filteredRecords(){
  var kw = $('fSearch').value.trim().toLowerCase();
  var type = $('fFilterType').value;
  var cur = $('fFilterCurrency').value;
  return records.filter(function(r, idx){
    r._idx = idx;
    if(type !== 'all' && r.type !== type) return false;
    if(cur !== 'all' && r.currency !== cur) return false;
    if(kw && r.note.toLowerCase().indexOf(kw) < 0) return false;
    return true;
  });
}

function renderStats(){
  var box = $('fStats');
  if(!records.length){ box.innerHTML = '<p class="muted">暂无数据。</p>'; return; }
  var byCur = {};
  records.forEach(function(r){
    if(!byCur[r.currency]) byCur[r.currency] = { income: 0, expense: 0 };
    if(r.type === 'income') byCur[r.currency].income += r.amount;
    else byCur[r.currency].expense += r.amount;
  });
  var html = '';
  CURRENCIES.forEach(function(cur){
    var s = byCur[cur];
    if(!s) return;
    var bal = s.income - s.expense;
    html += '<div class="stat"><strong>' + esc(cur) + '</strong><br>' +
      '收入 ' + esc(fmtMoney(s.income, cur)) + '<br>' +
      '支出 ' + esc(fmtMoney(s.expense, cur)) + '<br>' +
      '结余 ' + esc(fmtMoney(bal, cur)) + '</div>';
  });
  box.innerHTML = html || '<p class="muted">暂无数据。</p>';
}

function renderMonthly(){
  var body = $('fMonthlyBody');
  if(!records.length){ body.innerHTML = '<tr><td colspan="5" class="muted">暂无数据。</td></tr>'; return; }
  var map = {};
  records.forEach(function(r){
    var mk = monthKey(r.date);
    if(!mk) return;
    var key = mk + '|' + r.currency;
    if(!map[key]) map[key] = { month: mk, currency: r.currency, income: 0, expense: 0 };
    if(r.type === 'income') map[key].income += r.amount;
    else map[key].expense += r.amount;
  });
  var keys = Object.keys(map).sort(function(a, b){ return b.localeCompare(a); });
  if(!keys.length){ body.innerHTML = '<tr><td colspan="5" class="muted">暂无数据。</td></tr>'; return; }
  var html = '';
  keys.forEach(function(k){
    var s = map[k];
    html += '<tr><td>' + esc(s.month) + '</td><td>' + esc(s.currency) + '</td><td>' + esc(fmtMoney(s.income, s.currency)) + '</td><td>' + esc(fmtMoney(s.expense, s.currency)) + '</td><td>' + esc(fmtMoney(s.income - s.expense, s.currency)) + '</td></tr>';
  });
  body.innerHTML = html;
}

function renderChart(){
  var canvas = $('fChart');
  var ctx = canvas.getContext('2d');
  var cur = $('fChartCurrency').value;
  var months = last6Months();
  var income = [], expense = [];
  months.forEach(function(mk){
    var inc = 0, exp = 0;
    records.forEach(function(r){
      if(r.currency !== cur) return;
      if(monthKey(r.date) !== mk) return;
      if(r.type === 'income') inc += r.amount; else exp += r.amount;
    });
    income.push(inc); expense.push(exp);
  });
  var hasData = income.concat(expense).some(function(v){ return v > 0; });
  $('fChartEmpty').style.display = hasData ? 'none' : 'block';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if(!hasData){
    ctx.fillStyle = '#888'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('暂无数据', canvas.width / 2, canvas.height / 2);
    return;
  }
  var maxVal = Math.max.apply(null, income.concat(expense));
  if(maxVal <= 0) maxVal = 1;
  var padL = 70, padB = 34, padT = 16, padR = 12;
  var plotW = canvas.width - padL - padR, plotH = canvas.height - padT - padB;
  /* Y 轴刻度 */
  ctx.fillStyle = '#888'; ctx.font = '12px sans-serif'; ctx.textAlign = 'right';
  for(var g = 0; g <= 4; g++){
    var y = padT + plotH - plotH * g / 4;
    var val = maxVal * g / 4;
    ctx.fillText(val.toLocaleString('zh-CN', { maximumFractionDigits: 0 }), padL - 8, y + 4);
    ctx.strokeStyle = 'rgba(128,128,128,.25)'; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(canvas.width - padR, y); ctx.stroke();
  }
  var groupW = plotW / months.length;
  var barW = Math.min(28, (groupW - 16) / 2);
  for(var i = 0; i < months.length; i++){
    var cx = padL + groupW * i + groupW / 2;
    var hInc = income[i] / maxVal * plotH;
    var hExp = expense[i] / maxVal * plotH;
    ctx.fillStyle = '#2e8b57';
    ctx.fillRect(cx - barW - 2, padT + plotH - hInc, barW, hInc);
    ctx.fillStyle = '#d33';
    ctx.fillRect(cx + 2, padT + plotH - hExp, barW, hExp);
    ctx.fillStyle = '#888'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(months[i].slice(5), cx, canvas.height - 12);
  }
}

function renderList(){
  var box = $('fList');
  var list = filteredRecords();
  if(!list.length){ box.innerHTML = '<p class="muted">暂无记录。</p>'; return; }
  /* 按日期倒序展示 */
  list.sort(function(a, b){ return String(b.date).localeCompare(String(a.date)); });
  var html = '';
  list.forEach(function(r){
    html += '<div class="item"><div><span class="badge">' + (r.type === 'income' ? '收入' : '支出') + '</span> ' +
      '<strong>' + esc(fmtMoney(r.amount, r.currency)) + '</strong> <span class="muted">' + esc(r.currency) + '</span><br>' +
      '<span>' + esc(r.note || '（无备注）') + '</span><br><span class="muted">' + esc(r.date) + '</span></div>' +
      '<div class="item-actions"><button class="btn small danger" type="button" data-del="' + r._idx + '">删除</button></div></div>';
  });
  box.innerHTML = html;
  var btns = box.querySelectorAll('[data-del]');
  for(var i = 0; i < btns.length; i++){
    btns[i].addEventListener('click', function(){
      var idx = parseInt(this.getAttribute('data-del'), 10);
      if(isNaN(idx)) return;
      if(!confirm('确定删除这条记录吗？')) return;
      records.splice(idx, 1); saveRecords(records); renderAll();
      toast('已删除记录');
    });
  }
}

function renderAll(){ renderStats(); renderMonthly(); renderChart(); renderList(); }

$('fAddBtn').addEventListener('click', function(){
  var type = $('fType').value;
  var amount = parseFloat($('fAmount').value);
  var currency = $('fCurrency').value;
  var note = $('fNote').value.trim();
  var date = $('fDate').value || todayStr();
  if(isNaN(amount) || amount <= 0){ toast('金额需为大于 0 的数字'); return; }
  if(CURRENCIES.indexOf(currency) < 0) currency = 'CNY';
  records.push({ type: type, amount: amount, note: note, date: date, currency: currency });
  saveRecords(records);
  $('fAmount').value = ''; $('fNote').value = '';
  renderAll(); toast('已添加记录');
});

$('fExportBtn').addEventListener('click', function(){
  if(!records.length){ toast('暂无记录可导出'); return; }
  function csvCell(v){
    var s = String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }
  var lines = ['类型,金额,币种,备注,时间'];
  records.forEach(function(r){
    lines.push([r.type === 'income' ? '收入' : '支出', r.amount, r.currency, r.note, r.date].map(csvCell).join(','));
  });
  var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = 'finance-records.csv';
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  toast('已导出 CSV');
});

$('fClearBtn').addEventListener('click', function(){
  if(!records.length){ toast('暂无记录可清空'); return; }
  if(!confirm('确定清空全部记录吗？此操作不可恢复。')) return;
  records = []; saveRecords(records); renderAll(); toast('已清空全部记录');
});

['fSearch', 'fFilterType', 'fFilterCurrency'].forEach(function(id){
  $(id).addEventListener('input', renderList);
  $(id).addEventListener('change', renderList);
});
$('fChartCurrency').addEventListener('change', renderChart);

renderAll();
})();
