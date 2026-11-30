(function(){
  /* ---------- 随机密码 ---------- */
  var lastPwd = '';
  function genPassword(){
    var len = parseInt($('pwdLen').value, 10);
    if(isNaN(len)){ toast('请输入有效的密码长度'); return; }
    if(len < 8){ len = 8; $('pwdLen').value = '8'; toast('长度已调整为 8'); }
    if(len > 128){ len = 128; $('pwdLen').value = '128'; toast('长度已调整为 128'); }
    var sets = [];
    if($('setUpper').checked) sets.push('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    if($('setLower').checked) sets.push('abcdefghijklmnopqrstuvwxyz');
    if($('setDigit').checked) sets.push('0123456789');
    if($('setSymbol').checked) sets.push('!@#$%^&*()-_=+[]{};:,.<>?/~`');
    if(sets.length === 0){ toast('请至少选择一个字符集'); return; }
    var charset = sets.join('');
    if($('excludeAmbiguous').checked){
      charset = charset.split('').filter(function(c){ return '0O1lI'.indexOf(c) === -1; }).join('');
    }
    if(!charset){ toast('排除易混淆字符后字符集为空，请调整选项'); return; }
    if(!window.crypto || !crypto.getRandomValues){
      toast('当前浏览器不支持安全随机数生成');
      return;
    }
    var out = '';
    var n = charset.length;
    var max = Math.floor(4294967296 / n) * n;
    var buf = new Uint32Array(1);
    for(var i = 0; i < len; i++){
      var v;
      do{ crypto.getRandomValues(buf); v = buf[0]; }while(v >= max);
      out += charset[v % n];
    }
    lastPwd = out;
    $('pwdResult').textContent = out;
  }
  $('genPwdBtn').addEventListener('click', genPassword);
  $('copyPwdBtn').addEventListener('click', function(){
    if(!lastPwd){ toast('请先生成密码'); return; }
    copyString(lastPwd);
  });

  /* ---------- 密码强度 ---------- */
  var UNIVERSE_SECONDS = 13.8e9 * 365.25 * 86400;
  function fmtTime(seconds){
    if(!isFinite(seconds) || seconds <= 0) return '瞬间';
    if(seconds > UNIVERSE_SECONDS) return '超过宇宙年龄';
    var units = [
      ['秒', 60],
      ['分钟', 60],
      ['小时', 24],
      ['天', 365.25],
      ['年', 100]
    ];
    var value = seconds;
    for(var i = 0; i < units.length; i++){
      if(value < units[i][1]) return fmtNum(value) + ' ' + units[i][0];
      value = value / units[i][1];
    }
    return fmtNum(value) + ' 世纪';
  }
  function fmtNum(v){
    if(v >= 100) return String(Math.round(v));
    if(v >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }
  function evaluateStrength(){
    var pwd = $('strengthInput').value;
    if(!pwd){
      $('entropyVal').textContent = '—';
      $('scoreVal').textContent = '—';
      $('crackOnline').textContent = '—';
      $('crackOffline').textContent = '—';
      $('meterFill').style.width = '0%';
      $('meterFill').style.background = '#e5484d';
      return;
    }
    var pool = 0;
    if(/[a-z]/.test(pwd)) pool += 26;
    if(/[A-Z]/.test(pwd)) pool += 26;
    if(/[0-9]/.test(pwd)) pool += 10;
    if(/[^a-zA-Z0-9]/.test(pwd)) pool += 32;
    var entropy = pool > 0 ? pwd.length * (Math.log(pool) / Math.log(2)) : 0;
    var score;
    if(entropy < 28) score = 0;
    else if(entropy < 36) score = 1;
    else if(entropy < 60) score = 2;
    else if(entropy < 80) score = 3;
    else if(entropy < 100) score = 4;
    else score = 5;
    var avgGuesses = Math.pow(2, entropy - 1);
    $('entropyVal').textContent = entropy.toFixed(1) + ' bits（字符空间 ' + pool + '）';
    $('scoreVal').textContent = score + ' / 5';
    $('crackOnline').textContent = fmtTime(avgGuesses / 1e10);
    $('crackOffline').textContent = fmtTime(avgGuesses / 1e14);
    var colors = ['#e5484d', '#e5484d', '#f76b15', '#f5d90a', '#8ece46', '#30a46c'];
    $('meterFill').style.width = (score / 5 * 100) + '%';
    $('meterFill').style.background = colors[score];
  }
  $('strengthInput').addEventListener('input', evaluateStrength);

  /* ---------- MD5（标准算法，RFC 1321） ---------- */
  function md5Hex(str){
    var bytes = new TextEncoder().encode(str);
    var origBitLenLow = (bytes.length * 8) >>> 0;
    var origBitLenHigh = Math.floor(bytes.length * 8 / 4294967296) >>> 0;
    var paddedLen = bytes.length + 1;
    while(paddedLen % 64 !== 56) paddedLen++;
    paddedLen += 8;
    var msg = new Uint8Array(paddedLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    var dv = new DataView(msg.buffer);
    dv.setUint32(paddedLen - 8, origBitLenLow, true);
    dv.setUint32(paddedLen - 4, origBitLenHigh, true);
    var s = [7,12,17,22, 7,12,17,22, 7,12,17,22, 7,12,17,22,
             5,9,14,20, 5,9,14,20, 5,9,14,20, 5,9,14,20,
             4,11,16,23, 4,11,16,23, 4,11,16,23, 4,11,16,23,
             6,10,15,21, 6,10,15,21, 6,10,15,21, 6,10,15,21];
    var K = [];
    for(var i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    function rotl(x, c){ return ((x << c) | (x >>> (32 - c))) >>> 0; }
    for(var off = 0; off < paddedLen; off += 64){
      var M = [];
      for(var j = 0; j < 16; j++) M.push(dv.getUint32(off + j * 4, true));
      var A = a0, B = b0, C = c0, D = d0;
      for(var k = 0; k < 64; k++){
        var F, g;
        if(k < 16){ F = (B & C) | (~B & D); g = k; }
        else if(k < 32){ F = (D & B) | (~D & C); g = (5 * k + 1) % 16; }
        else if(k < 48){ F = B ^ C ^ D; g = (3 * k + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * k) % 16; }
        F = (F + A + K[k] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + rotl(F, s[k])) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    function wordHex(w){
      var h = '';
      for(var b = 0; b < 4; b++) h += ('0' + ((w >>> (b * 8)) & 0xff).toString(16)).slice(-2);
      return h;
    }
    return wordHex(a0) + wordHex(b0) + wordHex(c0) + wordHex(d0);
  }

  /* ---------- 哈希计算 ---------- */
  var lastHash = '';
  function bufToHex(buf){
    return Array.prototype.map.call(new Uint8Array(buf), function(b){
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }
  function calcHash(){
    var text = $('hashInput').value;
    var algo = $('hashAlgo').value;
    if(algo === 'MD5'){
      lastHash = md5Hex(text);
      $('hashResult').textContent = lastHash;
      return;
    }
    if(!window.crypto || !crypto.subtle || !crypto.subtle.digest){
      $('hashNote').hidden = false;
      toast('当前浏览器不支持加密计算（crypto.subtle 不可用，可能处于非安全上下文），请使用 HTTPS 或 localhost 访问');
      return;
    }
    var data = new TextEncoder().encode(text);
    crypto.subtle.digest(algo, data).then(function(buf){
      lastHash = bufToHex(buf);
      $('hashResult').textContent = lastHash;
    }).catch(function(){
      toast('哈希计算失败');
    });
  }
  $('calcHashBtn').addEventListener('click', calcHash);
  $('copyHashBtn').addEventListener('click', function(){
    if(!lastHash){ toast('请先计算哈希'); return; }
    copyString(lastHash);
  });
  if(!window.crypto || !crypto.subtle){ $('hashNote').hidden = false; }

  /* ---------- 文本编解码 ---------- */
  var lastCodec = '';
  function setCodecResult(text){
    lastCodec = text;
    $('codecResult').textContent = text;
  }
  function bytesToBase64(bytes){
    var bin = '';
    var chunk = 0x8000;
    for(var i = 0; i < bytes.length; i += chunk){
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  function base64ToBytes(str){
    var bin = atob(str.replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for(var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function b64Encode(){
    try{ setCodecResult(bytesToBase64(new TextEncoder().encode($('codecInput').value))); }
    catch(e){ toast('Base64 编码失败'); }
  }
  function b64Decode(){
    try{ setCodecResult(new TextDecoder().decode(base64ToBytes($('codecInput').value.trim()))); }
    catch(e){ toast('Base64 解码失败：请输入有效的 Base64 文本'); }
  }
  function urlEncode(){
    try{ setCodecResult(encodeURIComponent($('codecInput').value)); }
    catch(e){ toast('URL 编码失败'); }
  }
  function urlDecode(){
    try{ setCodecResult(decodeURIComponent($('codecInput').value)); }
    catch(e){ toast('URL 解码失败：请输入有效的 URL 编码文本'); }
  }
  function hexEncode(){
    try{
      var bytes = new TextEncoder().encode($('codecInput').value);
      setCodecResult(Array.prototype.map.call(bytes, function(b){
        return ('0' + b.toString(16)).slice(-2);
      }).join(''));
    }catch(e){ toast('Hex 编码失败'); }
  }
  function hexDecode(){
    try{
      var hex = $('codecInput').value.replace(/\s/g, '');
      if(!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) throw new Error('invalid hex');
      var bytes = new Uint8Array(hex.length / 2);
      for(var i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
      setCodecResult(new TextDecoder().decode(bytes));
    }catch(e){ toast('Hex 解码失败：请输入有效的偶数位十六进制文本'); }
  }
  function uniEncode(){
    try{
      var out = '';
      var v = $('codecInput').value;
      for(var i = 0; i < v.length; i++) out += '\\u' + ('0000' + v.charCodeAt(i).toString(16)).slice(-4);
      setCodecResult(out);
    }catch(e){ toast('Unicode 转义编码失败'); }
  }
  function uniDecode(){
    try{
      var v = $('codecInput').value;
      if(/\\u(?![0-9a-fA-F]{4})/.test(v)) throw new Error('invalid unicode escape');
      setCodecResult(v.replace(/\\u([0-9a-fA-F]{4})/g, function(m, h){
        return String.fromCharCode(parseInt(h, 16));
      }));
    }catch(e){ toast('Unicode 转义解码失败：请输入有效的 \\uXXXX 格式'); }
  }
  $('b64EncBtn').addEventListener('click', b64Encode);
  $('b64DecBtn').addEventListener('click', b64Decode);
  $('urlEncBtn').addEventListener('click', urlEncode);
  $('urlDecBtn').addEventListener('click', urlDecode);
  $('hexEncBtn').addEventListener('click', hexEncode);
  $('hexDecBtn').addEventListener('click', hexDecode);
  $('uniEncBtn').addEventListener('click', uniEncode);
  $('uniDecBtn').addEventListener('click', uniDecode);
  $('copyCodecBtn').addEventListener('click', function(){
    if(!lastCodec){ toast('请先执行一次编解码操作'); return; }
    copyString(lastCodec);
  });
  $('applyCodecBtn').addEventListener('click', function(){
    if(!lastCodec){ toast('请先执行一次编解码操作'); return; }
    $('codecInput').value = lastCodec;
    toast('已写回输入框');
  });
})();
