(function(){
  var currentContent = '';
  var generated = false;

  function escapeWifi(s){
    return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/:/g, '\\:');
  }

  function showType(){
    var t = $('qrType').value;
    $('typeText').hidden = (t !== 'text');
    $('typeWifi').hidden = (t !== 'wifi');
    $('typeEsim').hidden = (t !== 'esim');
    $('typeContact').hidden = (t !== 'contact');
  }

  function buildContent(){
    var t = $('qrType').value;
    if(t === 'wifi'){
      var ssid = $('wifiSsid').value.trim();
      var pass = $('wifiPass').value;
      var enc = $('wifiEnc').value;
      if(!ssid){ toast('请输入 Wi-Fi 名称（SSID）'); return null; }
      if(enc === 'nopass'){
        return 'WIFI:T:nopass;S:' + escapeWifi(ssid) + ';;';
      }
      return 'WIFI:T:' + enc + ';S:' + escapeWifi(ssid) + ';P:' + escapeWifi(pass) + ';;';
    }
    if(t === 'esim'){
      var code = $('esimInput').value.trim();
      if(!code){ toast('请输入 eSIM 激活码'); return null; }
      return code;
    }
    if(t === 'contact'){
      var name = $('contactName').value.trim();
      var tel = $('contactTel').value.trim();
      var email = $('contactEmail').value.trim();
      if(!name && !tel && !email){ toast('请至少填写姓名、电话或邮箱中的一项'); return null; }
      return 'MECARD:N:' + name + ';TEL:' + tel + ';EMAIL:' + email + ';;';
    }
    var text = $('textInput').value.trim();
    if(!text){ toast('请输入文本或网址'); return null; }
    return text;
  }

  function generate(){
    if(typeof QRCode === 'undefined'){
      $('qrHint').textContent = '二维码组件加载失败，请检查网络后刷新重试';
      toast('二维码组件加载失败，请检查网络后刷新重试');
      return;
    }
    var content = buildContent();
    if(content === null) return;
    currentContent = content;
    generated = true;
    var size = parseInt($('qrSize').value, 10);
    if(isNaN(size)) size = 220;
    var levelMap = { L: QRCode.CorrectLevel.L, M: QRCode.CorrectLevel.M, Q: QRCode.CorrectLevel.Q, H: QRCode.CorrectLevel.H };
    var level = levelMap[$('qrEc').value] || QRCode.CorrectLevel.M;
    var box = $('qrcode');
    box.innerHTML = '';
    try{
      new QRCode(box, {
        text: content,
        width: size,
        height: size,
        colorDark: $('colorDark').value,
        colorLight: $('colorLight').value,
        correctLevel: level
      });
    }catch(e){
      $('qrHint').textContent = '二维码生成失败：内容可能过长，请缩短内容或降低纠错级别后重试';
      toast('二维码生成失败：内容可能过长，请缩短内容或降低纠错级别后重试');
      return;
    }
    $('qrHint').textContent = '';
    $('currentContent').innerHTML = esc(content);
    toast('二维码已生成');
  }

  function downloadPng(){
    if(!generated){
      toast('请先生成二维码');
      return;
    }
    var box = $('qrcode');
    var canvas = box.querySelector('canvas');
    var img = box.querySelector('img');
    var dataUrl = '';
    if(canvas){
      try{ dataUrl = canvas.toDataURL('image/png'); }catch(e){ dataUrl = ''; }
    }
    if(!dataUrl && img && img.src){ dataUrl = img.src; }
    if(!dataUrl){
      toast('无法获取二维码图片，请重新生成');
      return;
    }
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'qrcode.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast('已开始下载 qrcode.png');
  }

  function copyContent(){
    if(!generated || !currentContent){
      toast('请先生成二维码');
      return;
    }
    copyString(currentContent);
  }

  $('qrType').addEventListener('change', showType);
  $('genBtn').addEventListener('click', generate);
  $('dlBtn').addEventListener('click', downloadPng);
  $('qrCopyBtn').addEventListener('click', copyContent);
  showType();
})();
