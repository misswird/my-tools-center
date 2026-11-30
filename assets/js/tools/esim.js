(function(){
  var editingIndex = -1;

  function loadSims(){
    var data = read('mtc_sims', null);
    if(!data || !Array.isArray(data)) return [];
    return data.map(function(item){
      return {
        name: item && item.name ? String(item.name) : '',
        number: item && item.number ? String(item.number) : '',
        carrier: item && item.carrier ? String(item.carrier) : '',
        code: item && item.code ? String(item.code) : '',
        expiry: item && item.expiry ? String(item.expiry) : '',
        totalGB: item && item.totalGB !== '' && item.totalGB !== null && item.totalGB !== undefined ? String(item.totalGB) : '',
        remainGB: item && item.remainGB !== '' && item.remainGB !== null && item.remainGB !== undefined ? String(item.remainGB) : ''
      };
    });
  }
  function saveSims(list){ save('mtc_sims', list); }

  function daysUntil(expiry){
    if(!expiry) return null;
    var target = new Date(expiry + 'T00:00:00');
    if(isNaN(target.getTime())) return null;
    var today = new Date();
    today.setHours(0,0,0,0);
    return Math.ceil((target.getTime() - today.getTime()) / 86400000);
  }
  function parseGB(value, label){
    if(value === '') return '';
    var n = Number(value);
    if(isNaN(n) || n < 0){ toast(label + '请输入大于等于 0 的数字'); return null; }
    return n;
  }

  function render(){
    var sims = loadSims();
    $('simCount').textContent = '共 ' + sims.length + ' 张 eSIM';
    $('esimEmptyTip').classList.toggle('hidden', sims.length !== 0);
    var html = '';
    sims.forEach(function(item, idx){
      var days = daysUntil(item.expiry);
      var total = item.totalGB === '' ? NaN : Number(item.totalGB);
      var remain = item.remainGB === '' ? NaN : Number(item.remainGB);
      var trafficText = '未填写';
      var pct = 0;
      var lowTraffic = false;
      if(!isNaN(total) && !isNaN(remain)){
        trafficText = remain + '/' + total + ' GB';
        pct = total > 0 ? Math.max(0, Math.min(100, remain / total * 100)) : 0;
        if(total > 0 && remain / total <= 0.1) lowTraffic = true;
      }else if(!isNaN(total)){
        trafficText = '总量 ' + total + ' GB（剩余未填）';
      }else if(!isNaN(remain)){
        trafficText = '剩余 ' + remain + ' GB（总量未填）';
      }
      var expiryText = '未设置';
      var badge = '';
      if(days === null){ expiryText = '未设置'; }
      else if(days < 0){ expiryText = '已过期 ' + Math.abs(days) + ' 天（' + item.expiry + '）'; badge = '<span class="badge" style="background:#dc2626;color:#fff">已过期</span>'; }
      else if(days === 0){ expiryText = '今天到期（' + item.expiry + '）'; badge = '<span class="badge" style="background:#dc2626;color:#fff">即将到期</span>'; }
      else if(days <= 7){ expiryText = '还剩 ' + days + ' 天（' + item.expiry + '）'; badge = '<span class="badge" style="background:#dc2626;color:#fff">即将到期</span>'; }
      else{ expiryText = '还剩 ' + days + ' 天（' + item.expiry + '）'; }
      if(lowTraffic) badge += ' <span class="badge" style="background:#f59e0b;color:#111">流量不足</span>';
      html += '<div class="item"><div style="flex:1;min-width:0">'
        + '<div><strong>' + esc(item.name) + '</strong> ' + badge + '</div>'
        + '<div class="muted">' + esc(item.number || '号码未填') + ' · ' + esc(item.carrier || '运营商未填') + '</div>'
        + '<div>流量：' + esc(trafficText) + '</div>'
        + '<div style="height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden;margin:6px 0"><div style="height:100%;width:' + pct + '%;background:' + (lowTraffic ? '#f59e0b' : '#059669') + '"></div></div>'
        + '<div class="muted">到期：' + esc(expiryText) + '</div>'
        + '</div><div class="item-actions">'
        + '<button class="btn small" type="button" data-copy="' + idx + '">复制激活码</button>'
        + '<button class="btn small" type="button" data-qr="' + idx + '">生成二维码</button>'
        + '<button class="btn small" type="button" data-edit="' + idx + '">编辑</button>'
        + '<button class="btn small danger" type="button" data-del="' + idx + '">删除</button>'
        + '</div></div>';
    });
    $('simList').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function(btn){
      btn.addEventListener('click', function(){
        var item = loadSims()[Number(btn.getAttribute('data-copy'))];
        if(!item || !item.code){ toast('该记录没有激活码'); return; }
        copyString(item.code);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-qr]'), function(btn){
      btn.addEventListener('click', function(){
        var item = loadSims()[Number(btn.getAttribute('data-qr'))];
        if(!item || !item.code){ toast('该记录没有激活码，无法生成二维码'); return; }
        if(typeof QRCode === 'undefined'){ toast('二维码组件加载失败，请检查网络后刷新页面重试'); return; }
        $('qrBox').innerHTML = '';
        try{
          new QRCode($('qrBox'), {text:item.code, width:180, height:180, correctLevel:QRCode.CorrectLevel.M});
        }catch(e){ toast('二维码生成失败，请重试'); return; }
        $('qrTitle').textContent = '激活码二维码：' + item.name;
        $('qrText').textContent = item.code;
        $('qrArea').classList.remove('hidden');
        $('qrArea').scrollIntoView({behavior:'smooth', block:'start'});
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-edit]'), function(btn){
      btn.addEventListener('click', function(){
        var idx = Number(btn.getAttribute('data-edit'));
        var item = loadSims()[idx];
        if(!item) return;
        editingIndex = idx;
        $('simName').value = item.name;
        $('simNumber').value = item.number;
        $('simCarrier').value = item.carrier;
        $('simCode').value = item.code;
        $('simExpiry').value = item.expiry;
        $('simTotalGB').value = item.totalGB;
        $('simRemainGB').value = item.remainGB;
        $('esimSaveBtn').textContent = '保存修改';
        $('esimCancelEditBtn').classList.remove('hidden');
        $('simForm').scrollIntoView({behavior:'smooth', block:'start'});
        $('simName').focus();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function(btn){
      btn.addEventListener('click', function(){
        var idx = Number(btn.getAttribute('data-del'));
        var list = loadSims();
        var item = list[idx];
        if(!item) return;
        if(!window.confirm('确定删除 eSIM「' + item.name + '」吗？激活码将一并删除。')) return;
        list.splice(idx, 1);
        saveSims(list);
        if(editingIndex === idx) resetForm();
        render();
        toast('已删除');
      });
    });
  }

  function resetForm(){
    editingIndex = -1;
    $('simForm').reset();
    $('esimSaveBtn').textContent = '添加 eSIM';
    $('esimCancelEditBtn').classList.add('hidden');
  }

  $('simForm').addEventListener('submit', function(e){
    e.preventDefault();
    var name = $('simName').value.trim();
    var code = $('simCode').value.trim();
    if(!name){ toast('请填写备注名称'); $('simName').focus(); return; }
    if(!code){ toast('请填写激活码 / LPA 信息'); $('simCode').focus(); return; }
    var total = parseGB($('simTotalGB').value.trim(), '套餐流量');
    if(total === null) return;
    var remain = parseGB($('simRemainGB').value.trim(), '剩余流量');
    if(remain === null) return;
    if(total !== '' && remain !== '' && remain > total){ toast('剩余流量不能大于套餐流量'); return; }
    var record = {
      name:name,
      number:$('simNumber').value.trim(),
      carrier:$('simCarrier').value.trim(),
      code:code,
      expiry:$('simExpiry').value,
      totalGB: total === '' ? '' : total,
      remainGB: remain === '' ? '' : remain
    };
    var list = loadSims();
    if(editingIndex >= 0 && editingIndex < list.length){
      list[editingIndex] = record;
      saveSims(list);
      toast('已保存修改');
    }else{
      list.push(record);
      saveSims(list);
      toast('已添加 eSIM');
    }
    resetForm();
    render();
  });
  $('esimCancelEditBtn').addEventListener('click', resetForm);
  $('qrCloseBtn').addEventListener('click', function(){
    $('qrArea').classList.add('hidden');
    $('qrBox').innerHTML = '';
  });
  render();
})();
