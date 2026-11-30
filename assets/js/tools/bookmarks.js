(function(){
  var CATEGORIES = ['VPS','开发','云服务','交易所','资讯','其他'];
  var FAV_COLORS = ['#2563eb','#0891b2','#059669','#d97706','#db2777','#7c3aed','#dc2626','#4f46e5'];
  var DEFAULT_LINKS = [
    {name:'Cloudflare', url:'https://dash.cloudflare.com/', category:'云服务'},
    {name:'GitHub', url:'https://github.com/', category:'开发'},
    {name:'Google', url:'https://www.google.com/', category:'资讯'}
  ];
  var editingIndex = -1;

  function loadLinks(){
    var data = read('mtc_links', null);
    if(!data){
      save('mtc_links', DEFAULT_LINKS);
      return DEFAULT_LINKS.slice();
    }
    if(!Array.isArray(data)) return [];
    return data.map(function(item){
      return {
        name: item && item.name ? String(item.name) : '',
        url: item && item.url ? String(item.url) : '',
        category: item && item.category && CATEGORIES.indexOf(item.category) !== -1 ? item.category : '其他'
      };
    });
  }
  function saveLinks(list){ save('mtc_links', list); }

  function normalizeUrl(raw){
    var u = raw.trim();
    if(!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(u)) u = 'https://' + u;
    var parsed = new URL(u);
    if(parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
    return parsed.href;
  }
  function favColor(name){
    var sum = 0;
    for(var i=0;i<name.length;i++) sum += name.charCodeAt(i);
    return FAV_COLORS[sum % FAV_COLORS.length];
  }
  function domainOf(url){
    try{ return new URL(url).hostname; }catch(e){ return ''; }
  }

  function render(){
    var links = loadLinks();
    var filterCat = $('filterCategory').value;
    var keyword = $('searchInput').value.trim().toLowerCase();
    var filtered = links.map(function(item, idx){ return {item:item, idx:idx}; }).filter(function(entry){
      if(filterCat && entry.item.category !== filterCat) return false;
      if(keyword && entry.item.name.toLowerCase().indexOf(keyword) === -1 && entry.item.url.toLowerCase().indexOf(keyword) === -1) return false;
      return true;
    });
    $('linkCount').textContent = '共 ' + links.length + ' 条，当前显示 ' + filtered.length + ' 条';
    $('linksEmptyTip').classList.toggle('hidden', filtered.length !== 0);
    var html = '';
    filtered.forEach(function(entry){
      var item = entry.item;
      var domain = domainOf(item.url);
      var first = item.name ? item.name.charAt(0) : '?';
      html += '<div class="item">'
        + '<span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;flex:none">'
        + '<img class="fav-img" src="https://www.google.com/s2/favicons?domain=' + esc(encodeURIComponent(domain)) + '&amp;sz=64" alt="" width="32" height="32" style="border-radius:6px">'
        + '<span class="fav-fallback" style="display:none;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;color:#fff;font-weight:700;background:' + esc(favColor(item.name)) + '">' + esc(first) + '</span>'
        + '</span>'
        + '<div style="flex:1;min-width:0"><div><strong>' + esc(item.name) + '</strong> <span class="badge">' + esc(item.category) + '</span></div>'
        + '<div class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(item.url) + '</div></div>'
        + '<div class="item-actions">'
        + '<a class="btn small" href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">打开</a>'
        + '<button class="btn small" type="button" data-edit="' + entry.idx + '">编辑</button>'
        + '<button class="btn small danger" type="button" data-del="' + entry.idx + '">删除</button>'
        + '</div></div>';
    });
    $('linkList').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('.fav-img'), function(img){
      img.addEventListener('error', function(){
        img.style.display = 'none';
        var fb = img.nextElementSibling;
        if(fb) fb.style.display = 'inline-flex';
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-edit]'), function(btn){
      btn.addEventListener('click', function(){
        var idx = Number(btn.getAttribute('data-edit'));
        var item = loadLinks()[idx];
        if(!item) return;
        editingIndex = idx;
        $('linkName').value = item.name;
        $('linkUrl').value = item.url;
        $('linkCategory').value = item.category;
        $('linksSaveBtn').textContent = '保存修改';
        $('linksCancelEditBtn').classList.remove('hidden');
        $('linkForm').scrollIntoView({behavior:'smooth', block:'start'});
        $('linkName').focus();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function(btn){
      btn.addEventListener('click', function(){
        var idx = Number(btn.getAttribute('data-del'));
        var list = loadLinks();
        var item = list[idx];
        if(!item) return;
        if(!window.confirm('确定删除链接「' + item.name + '」吗？')) return;
        list.splice(idx, 1);
        saveLinks(list);
        if(editingIndex === idx) resetForm();
        render();
        toast('已删除');
      });
    });
  }

  function resetForm(){
    editingIndex = -1;
    $('linkForm').reset();
    $('linkCategory').value = '其他';
    $('linksSaveBtn').textContent = '添加链接';
    $('linksCancelEditBtn').classList.add('hidden');
  }

  $('linkForm').addEventListener('submit', function(e){
    e.preventDefault();
    var name = $('linkName').value.trim();
    var rawUrl = $('linkUrl').value.trim();
    var category = $('linkCategory').value;
    if(!name){ toast('请填写名称'); $('linkName').focus(); return; }
    if(!rawUrl){ toast('请填写网址'); $('linkUrl').focus(); return; }
    if(CATEGORIES.indexOf(category) === -1) category = '其他';
    var url;
    try{ url = normalizeUrl(rawUrl); }
    catch(err){ toast('网址格式不正确，请输入 http:// 或 https:// 开头的有效网址'); return; }
    var list = loadLinks();
    if(editingIndex >= 0 && editingIndex < list.length){
      list[editingIndex] = {name:name, url:url, category:category};
      saveLinks(list);
      toast('已保存修改');
    }else{
      list.push({name:name, url:url, category:category});
      saveLinks(list);
      toast('已添加链接');
    }
    resetForm();
    render();
  });
  $('linksCancelEditBtn').addEventListener('click', resetForm);
  $('filterCategory').addEventListener('change', render);
  $('searchInput').addEventListener('input', render);
  render();
})();
