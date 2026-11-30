(function(){

/* ---------- JSON ---------- */
function jsonLineCol(text,pos){let line=1,col=1;for(let i=0;i<pos&&i<text.length;i++){if(text[i]==='\n'){line++;col=1;}else{col++;}}return {line:line,col:col};}
function jsonBracketHint(text){
  const stack=[];let line=1,inStr=false,escCh=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];if(ch==='\n')line++;
    if(inStr){if(escCh){escCh=false;}else if(ch==='\\'){escCh=true;}else if(ch==='"'){inStr=false;}continue;}
    if(ch==='"'){inStr=true;continue;}
    if(ch==='{'||ch==='['){stack.push({ch:ch,line:line});}
    else if(ch==='}'||ch===']'){
      const open=stack.pop();
      if(!open)return '第 '+line+' 行：多余的闭合括号 '+ch;
      if((ch==='}'&&open.ch!=='{')||(ch===']'&&open.ch!=='['))return '第 '+line+' 行：括号不匹配，'+open.ch+' 与 '+ch+' 不对应（'+open.ch+' 在第 '+open.line+' 行）';
    }
  }
  if(stack.length){const o=stack[stack.length-1];return '第 '+o.line+' 行的 '+o.ch+' 未闭合';}
  return '';
}
function jsonScanError(text){
  let line=1,inStr=false,escCh=false,strLine=1;
  for(let i=0;i<text.length;i++){
    const ch=text[i];if(ch==='\n')line++;
    if(inStr){if(escCh){escCh=false;}else if(ch==='\\'){escCh=true;}else if(ch==='"'){inStr=false;}continue;}
    if(ch==='"'){inStr=true;strLine=line;continue;}
    if(ch==="'")return '第 '+line+' 行：字符串请用双引号，不能用单引号';
    if(ch===':'){
      let j=i+1;while(j<text.length&&/\s/.test(text[j]))j++;
      const nxt=text[j];
      if(nxt===undefined)return '第 '+line+' 行：冒号后面缺少值';
      if(nxt==='}'||nxt===']'||nxt===',')return '第 '+line+' 行：冒号后面缺少值，遇到了 '+nxt;
    }
    if(ch===','){
      let j=i+1;while(j<text.length&&/\s/.test(text[j]))j++;
      const nxt=text[j];
      if(nxt==='}'||nxt===']')return '第 '+line+' 行：逗号后面不能直接跟 '+nxt+'，请去掉多余的逗号';
    }
  }
  if(inStr)return '第 '+strLine+' 行开始的字符串没有闭合的双引号';
  return '';
}
function parseJsonCN(text){
  try{return JSON.parse(text);}
  catch(e){
    const m=/position (\d+)/.exec(e.message||'');
    let hint=jsonBracketHint(text)||jsonScanError(text);
    if(m){const pos=Number(m[1]);const lc=jsonLineCol(text,pos);throw Error('JSON 格式错误：第 '+lc.line+' 行第 '+lc.col+' 列附近有问题'+(hint?'；'+hint:'')+'（'+e.message+'）');}
    if(hint)throw Error('JSON 格式错误：'+hint+'（'+e.message+'）');
    throw Error('JSON 格式错误：'+e.message);
  }
}
function jsonRun(minify){
  const text=$('jsonInput').value;
  if(!text.trim()){toast('请先输入 JSON');$('jsonError').innerHTML='<p class="muted">请先输入 JSON。</p>';return;}
  try{const obj=parseJsonCN(text);$('jsonOutput').value=minify?JSON.stringify(obj):JSON.stringify(obj,null,2);$('jsonError').innerHTML='<p>校验通过，JSON 格式正确。</p>';}
  catch(e){$('jsonOutput').value='';$('jsonError').innerHTML='<p class="muted">'+esc(e.message)+'</p>';toast(e.message);}
}
$('jsonFormatBtn').addEventListener('click',function(){jsonRun(false);});
$('jsonMinifyBtn').addEventListener('click',function(){jsonRun(true);});
$('jsonCopyBtn').addEventListener('click',function(){if(!$('jsonOutput').value){toast('暂无可复制的结果');return;}copyString($('jsonOutput').value);});

/* ---------- Base64（Unicode 安全） ---------- */
function b64EncodeUnicode(str){const bytes=new TextEncoder().encode(str);let bin='';const CHUNK=0x8000;for(let i=0;i<bytes.length;i+=CHUNK){bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+CHUNK));}return btoa(bin);}
function b64DecodeUnicode(b64){const bin=atob(b64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++){bytes[i]=bin.charCodeAt(i);}return new TextDecoder().decode(bytes);}
$('b64EncodeBtn').addEventListener('click',function(){try{$('b64Output').value=b64EncodeUnicode($('b64Input').value);$('b64Error').innerHTML='';}catch(e){$('b64Error').innerHTML='<p class="muted">编码失败：'+esc(e.message)+'</p>';toast('编码失败');}});
$('b64DecodeBtn').addEventListener('click',function(){
  try{const raw=$('b64Input').value.trim();if(!/^[A-Za-z0-9+/=_-]+$/.test(raw)||raw.length%4!==0&&!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))throw Error('不是有效的 Base64 字符串');$('b64Output').value=b64DecodeUnicode(raw);$('b64Error').innerHTML='';}
  catch(e){$('b64Output').value='';$('b64Error').innerHTML='<p class="muted">解码失败：Base64 格式错误，请检查输入。</p>';toast('解码失败：Base64 格式错误');}
});
$('b64CopyBtn').addEventListener('click',function(){if(!$('b64Output').value){toast('暂无可复制的结果');return;}copyString($('b64Output').value);});

/* ---------- URL ---------- */
function urlRun(fn,label){try{$('urlOutput').value=fn($('urlInput').value);$('urlError').innerHTML='';}catch(e){$('urlOutput').value='';$('urlError').innerHTML='<p class="muted">'+esc(label)+'失败：输入包含无法解码的字符（例如不完整的 % 编码）。</p>';toast(label+'失败');}}
$('urlEncodeBtn').addEventListener('click',function(){urlRun(function(v){return encodeURIComponent(v);},'编码');});
$('urlDecodeBtn').addEventListener('click',function(){urlRun(function(v){return decodeURIComponent(v);},'解码');});
$('urlEncodeFullBtn').addEventListener('click',function(){urlRun(function(v){return encodeURI(v);},'编码');});
$('urlDecodeFullBtn').addEventListener('click',function(){urlRun(function(v){return decodeURI(v);},'解码');});
$('urlCopyBtn').addEventListener('click',function(){if(!$('urlOutput').value){toast('暂无可复制的结果');return;}copyString($('urlOutput').value);});

/* ---------- UUID v4 ---------- */
function uuidV4(){
  if(typeof crypto!=='undefined'&&crypto.randomUUID)return crypto.randomUUID();
  const b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&0x0f)|0x40;b[8]=(b[8]&0x3f)|0x80;
  const h=function(i){return b[i].toString(16).padStart(2,'0');};
  return h(0)+h(1)+h(2)+h(3)+'-'+h(4)+h(5)+'-'+h(6)+h(7)+'-'+h(8)+h(9)+'-'+h(10)+h(11)+h(12)+h(13)+h(14)+h(15);
}
let uuidValues=[];
$('uuidBtn').addEventListener('click',function(){
  const n=Number($('uuidCount').value);
  if(!Number.isInteger(n)||n<1||n>20){toast('数量必须是 1–20 的整数');return;}
  uuidValues=[];for(let i=0;i<n;i++){uuidValues.push(uuidV4());}
  $('uuidList').innerHTML=uuidValues.map(function(u){return '<div class="item">'+esc(u)+'</div>';}).join('');
});
$('uuidCopyBtn').addEventListener('click',function(){if(!uuidValues.length){toast('请先生成 UUID');return;}copyString(uuidValues.join('\n'));});

/* ---------- 正则测试 ---------- */
$('reBtn').addEventListener('click',function(){
  const pattern=$('rePattern').value;let flags='';
  if($('reFlagG').checked)flags+='g';if($('reFlagI').checked)flags+='i';if($('reFlagM').checked)flags+='m';if($('reFlagS').checked)flags+='s';if($('reFlagU').checked)flags+='u';
  let re;try{re=new RegExp(pattern,flags);}catch(e){$('reResult').innerHTML='<p class="muted">正则表达式语法错误：'+esc(e.message)+'</p>';toast('正则表达式语法错误');return;}
  const text=$('reText').value;const matches=[];let m;
  re.lastIndex=0;
  while((m=re.exec(text))!==null){matches.push({match:m,index:m.index,groups:Array.prototype.slice.call(m,1)});if(!re.global)break;if(m[0]===''){re.lastIndex++;}if(matches.length>1000)break;}
  if(!matches.length){$('reResult').innerHTML='<p>没有找到匹配。</p>';return;}
  let html='';let last=0;
  matches.forEach(function(it){html+=esc(text.slice(last,it.index))+'<mark>'+esc(it.match[0])+'</mark>';last=it.index+it.match[0].length;});
  html+=esc(text.slice(last));
  let groupsHtml=matches.map(function(it,i){
    const gs=it.groups.map(function(g,j){return '分组 '+(j+1)+'：'+(g===undefined?'（未参与匹配）':esc(g));}).join('；');
    return '<div class="item">匹配 '+(i+1)+'：'+esc(it.match[0])+'（位置 '+it.index+'）'+(it.groups.length?'；'+gs:'；无分组')+'</div>';
  }).join('');
  $('reResult').innerHTML='<p>共找到 '+matches.length+' 个匹配：</p><div class="big">'+html+'</div><div class="list">'+groupsHtml+'</div>';
});

/* ---------- 文本比较（LCS） ---------- */
$('diffBtn').addEventListener('click',function(){
  const a=$('diffLeft').value==='' ? [] : $('diffLeft').value.split('\n');
  const b=$('diffRight').value==='' ? [] : $('diffRight').value.split('\n');
  const n=a.length,m=b.length;
  const dp=[];for(let i=0;i<=n;i++){dp.push(new Array(m+1).fill(0));}
  for(let i=n-1;i>=0;i--){for(let j=m-1;j>=0;j--){dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);}}
  let i=0,j=0,same=0,del=0,add=0;let out='';
  while(i<n&&j<m){
    if(a[i]===b[j]){out+='<div class="item">'+esc(a[i]===''?'（空行）':a[i])+'</div>';same++;i++;j++;}
    else if(dp[i+1][j]>=dp[i][j+1]){out+='<div class="item diff-del">− '+esc(a[i]===''?'（空行）':a[i])+'</div>';del++;i++;}
    else{out+='<div class="item diff-add">+ '+esc(b[j]===''?'（空行）':b[j])+'</div>';add++;j++;}
  }
  while(i<n){out+='<div class="item diff-del">− '+esc(a[i]===''?'（空行）':a[i])+'</div>';del++;i++;}
  while(j<m){out+='<div class="item diff-add">+ '+esc(b[j]===''?'（空行）':b[j])+'</div>';add++;j++;}
  $('diffStats').innerHTML='<p>相同 '+same+' 行 · 新增 '+add+' 行 · 删除 '+del+' 行</p><p class="muted">红色为仅左侧行，绿色为仅右侧行。</p>';
  $('diffResult').innerHTML=out||'<div class="item muted">两侧文本均为空。</div>';
});

/* ---------- 时间戳转换 ---------- */
$('tsToDateBtn').addEventListener('click',function(){
  const v=Number($('tsInput').value);
  if(!Number.isFinite(v)){toast('请输入有效的时间戳数字');return;}
  const ms=$('tsUnit').value==='ms'?v:v*1000;const d=new Date(ms);
  if(isNaN(d.getTime())){toast('时间戳超出有效范围');return;}
  $('tsResult').innerHTML='<div class="row"><span class="muted">本地日期时间</span><strong>'+esc(d.toLocaleString('zh-CN'))+'</strong></div><div class="row"><span class="muted">ISO 8601</span><strong>'+esc(d.toISOString())+'</strong></div><div class="row"><span class="muted">Unix 秒</span><strong>'+esc(String(Math.floor(d.getTime()/1000)))+'</strong></div><div class="row"><span class="muted">Unix 毫秒</span><strong>'+esc(String(d.getTime()))+'</strong></div>';
});
$('dtToTsBtn').addEventListener('click',function(){
  const raw=$('dtInput').value;if(!raw){toast('请先选择本地日期时间');return;}
  const d=new Date(raw);if(isNaN(d.getTime())){toast('日期时间格式错误');return;}
  $('tsResult').innerHTML='<div class="row"><span class="muted">Unix 秒</span><strong>'+esc(String(Math.floor(d.getTime()/1000)))+'</strong></div><div class="row"><span class="muted">Unix 毫秒</span><strong>'+esc(String(d.getTime()))+'</strong></div><div class="row"><span class="muted">本地日期时间</span><strong>'+esc(d.toLocaleString('zh-CN'))+'</strong></div>';
});
$('tsNowBtn').addEventListener('click',function(){
  const now=Date.now();$('tsInput').value=String(Math.floor(now/1000));$('tsUnit').value='s';
  const d=new Date(now);const pad=function(x){return String(x).padStart(2,'0');};
  $('dtInput').value=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
  $('tsResult').innerHTML='<div class="row"><span class="muted">当前本地时间</span><strong>'+esc(d.toLocaleString('zh-CN'))+'</strong></div><div class="row"><span class="muted">Unix 秒</span><strong>'+esc(String(Math.floor(now/1000)))+'</strong></div><div class="row"><span class="muted">Unix 毫秒</span><strong>'+esc(String(now))+'</strong></div>';
});

/* ---------- JWT 解码 ---------- */
function b64urlDecode(str){
  let s=str.replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4!==0)s+='=';
  const bin=atob(s);const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++){bytes[i]=bin.charCodeAt(i);}
  return new TextDecoder().decode(bytes);
}
$('jwtBtn').addEventListener('click',function(){
  try{
    const token=$('jwtInput').value.trim();const parts=token.split('.');
    if(parts.length!==3)throw Error('JWT 应由三部分组成，以两个点分隔（header.payload.signature）');
    if(!parts[0]||!parts[1]||!parts[2])throw Error('JWT 的某一部分为空');
    let header,payload;
    try{header=JSON.parse(b64urlDecode(parts[0]));}catch(e){throw Error('header 部分不是有效的 Base64URL 编码 JSON');}
    try{payload=JSON.parse(b64urlDecode(parts[1]));}catch(e){throw Error('payload 部分不是有效的 Base64URL 编码 JSON');}
    $('jwtResult').innerHTML='<p>Header</p><pre>'+esc(JSON.stringify(header,null,2))+'</pre><p>Payload</p><pre>'+esc(JSON.stringify(payload,null,2))+'</pre><p>Signature（仅前 12 字符）</p><p><strong>'+esc(parts[2].slice(0,12))+'…</strong></p><p class="muted">本工具不做签名验证，仅解码展示。</p>';
  }catch(e){$('jwtResult').innerHTML='<p class="muted">'+esc(e.message)+'</p>';toast(e.message);}
});

})();
