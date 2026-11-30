(function(){

function loadVps(){var v=read('mtc_vps',null);if(Array.isArray(v))return v;return [];}
function saveVps(list){save('mtc_vps',list);}
function money(n){return '$'+Number(n).toFixed(2);}
function perGB(v){return v.trafficGB>0?money(v.rentUSD/v.trafficGB)+'/GB':'—';}
function perMbps(v){return v.bandwidthMbps>0?money(v.rentUSD/v.bandwidthMbps)+'/Mbps':'—';}
function render(){
  var list=loadVps();
  var sum=$('summary');
  if(list.length===0){
    sum.innerHTML='<span class="muted">暂无 VPS，请先添加。</span>';
    $('vpsList').innerHTML='<p class="muted">暂无 VPS。</p>';
    $('compareTable').innerHTML='<tr><td colspan="8" class="muted">暂无数据。</td></tr>';
    return;
  }
  var month=0,traffic=0,bw=0;
  list.forEach(function(v){month+=Number(v.rentUSD)||0;traffic+=Number(v.trafficGB)||0;bw+=Number(v.bandwidthMbps)||0;});
  sum.innerHTML='<span class="stat">月总成本：<b>'+money(month)+'</b></span>'
    +'<span class="stat">年总成本：<b>'+money(month*12)+'</b></span>'
    +'<span class="stat">总流量：<b>'+traffic+' GB/月</b></span>'
    +'<span class="stat">总带宽：<b>'+bw+' Mbps</b></span>'
    +'<span class="stat">共 <b>'+list.length+'</b> 台</span>';
  var box=$('vpsList');box.innerHTML='';
  list.forEach(function(v,i){
    var d=document.createElement('div');d.className='item';
    d.innerHTML='<div><b>'+esc(v.name)+'</b> <span class="badge">'+esc(v.region)+'</span><br>'
      +'<span class="muted">月租 '+money(v.rentUSD)+' · 流量 '+esc(String(v.trafficGB))+' GB/月 · 带宽 '+esc(String(v.bandwidthMbps))+' Mbps · 每 GB '+perGB(v)+' · 每 Mbps '+perMbps(v)+'</span></div>'
      +'<div class="item-actions"><button class="btn small danger" type="button">删除</button></div>';
    d.querySelector('button').addEventListener('click',function(){
      if(!confirm('确定删除「'+v.name+'」吗？'))return;
      var cur=loadVps();cur.splice(i,1);saveVps(cur);render();toast('已删除 '+v.name);
    });
    box.appendChild(d);
  });
  var sorted=list.slice().sort(function(a,b){return Number(a.rentUSD)-Number(b.rentUSD);});
  var tb=$('compareTable');tb.innerHTML='';
  sorted.forEach(function(v,i){
    var tr=document.createElement('tr');
    var badge=i===0?'<span class="badge">最划算</span>':'';
    tr.innerHTML='<td><b>'+esc(v.name)+'</b></td><td>'+esc(v.region)+'</td><td>'+money(v.rentUSD)+'</td><td>'+esc(String(v.trafficGB))+' GB</td><td>'+esc(String(v.bandwidthMbps))+' Mbps</td><td>'+perGB(v)+'</td><td>'+perMbps(v)+'</td><td>'+badge+'</td>';
    tb.appendChild(tr);
  });
}
$('addBtn').addEventListener('click',function(){
  var name=$('vName').value.trim();
  var rent=parseFloat($('vRent').value);
  var traffic=parseFloat($('vTraffic').value);
  var bw=parseFloat($('vBw').value);
  var region=$('vRegion').value;
  if(!name){toast('请填写 VPS 名称');return;}
  if(isNaN(rent)||rent<0){toast('月租请输入不小于 0 的数字');return;}
  if(isNaN(traffic)||traffic<0){toast('流量请输入不小于 0 的数字');return;}
  if(isNaN(bw)||bw<0){toast('带宽请输入不小于 0 的数字');return;}
  var list=loadVps();
  list.push({name:name,rentUSD:rent,trafficGB:traffic,bandwidthMbps:bw,region:region});
  saveVps(list);render();
  $('vName').value='';$('vRent').value='';$('vTraffic').value='';$('vBw').value='';
  toast('已添加 '+name);
});
$('calcBtn').addEventListener('click',function(){
  var gb=parseFloat($('qTraffic').value);
  var price=parseFloat($('qPrice').value);
  if(isNaN(gb)||gb<0){toast('每月流量请输入不小于 0 的数字');return;}
  if(isNaN(price)||price<0){toast('每 GB 单价请输入不小于 0 的数字');return;}
  $('quickResult').innerHTML='每月流量 <b>'+gb+' GB</b> × 每 GB 单价 <b>'+money(price)+'</b> = 预计费用 <span class="big">'+money(gb*price)+'</span> / 月';
});
render();

})();
