/* assets/about.js — 顶栏「账号 / 关于」按钮 + 关于弹窗 + 一次性开发者绑定彩蛋
 *
 * 彩蛋流程（口令只存在于服务器 dropbox.py，本文件及任何网页都看不到）：
 *   弹窗打开时 1.6s 内连按 5 次 J → 出现口令框 → 输入后打开服务器的
 *   /#dev=<口令>（fragment 不经过网络）→ 服务器校验口令并签发「一次性兑换券」
 *   → 在该页登录/注册的那个账号成为唯一开发者账号 → 全局永久锁，只此一次。
 * 未登录 = 游客模式：可浏览，不能传文件；登录后才能上传。
 */
(function(){
  'use strict';
  /* ============ 配置：部署服务器后把这里改成 http://<公网IP>:8787 ============ */
  var FILE_DROP = 'http://REPLACE-WITH-YOUR-SERVER-IP:8787';
  var READY = FILE_DROP.indexOf('REPLACE-WITH') === -1;
  /* ======================================================================== */

  if(document.querySelector('.atbtn')) return;   // 防重复注入
  /* 仅主站首页显示登录按钮：子页（pet/recorder/seo/reaction/snake/404）不注入。
     首页 = 根路径 / 或 /index.html；Cloudflare 上 .html 会 308 到无扩展名。 */
  var path = location.pathname;
  var IS_HOME = (path === '/' || path === '' || path === '/index.html' || path === 'index.html');
  if(!IS_HOME) return;
  var reduce = false;
  try{ reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}

  /* ---------- 样式（自包含，不新增 css 文件） ---------- */
  var css = [
    /* 登录按钮固定在左上角，紧跟奶龙开关右侧（两者仅主站显示）。
       奶龙开关 left:14/width:40(窄屏 12/38、≤360 10/38)，此处留 8px 间隙 */
    '.atbtn{position:fixed;top:14px;left:62px;z-index:1200;',
    'display:inline-flex;align-items:center;justify-content:center;',
    'width:40px;height:40px;flex:none;border-radius:50%;border:1px solid var(--line,#dce1ea);',
    'background:color-mix(in srgb,var(--surface,#fff) 82%,transparent);color:var(--tx2,#5b6577);',
    'cursor:pointer;padding:0;',
    'transition:color .18s ease,border-color .18s ease,transform .16s cubic-bezier(.2,.8,.3,1)}',
    '.atbtn:hover{border-color:var(--accent,#2f6bff);color:var(--accent,#2f6bff);transform:translateY(-1px)}',
    '.atbtn:active{transform:scale(.93)}',
    '.atbtn:focus-visible{outline:2px solid var(--accent,#2f6bff);outline-offset:3px}',
    /* 命中区只向上下补足 44px，不横向扩张，避免顶栏按钮密集时互相误触 */
    '.atbtn::after{content:"";position:absolute;left:0;top:50%;width:100%;height:44px;',
    'transform:translateY(-50%);border-radius:12px}',
    '.atbtn svg{width:20px;height:20px;fill:currentColor;stroke:none}',
    '@media(max-width:560px){.atbtn{top:12px;left:58px;width:38px;height:38px}.atbtn svg{width:18px;height:18px}}',
    '@media(max-width:360px){.atbtn{top:10px;left:56px}}',
    '@media(max-height:480px) and (orientation:landscape){.atbtn{top:8px;left:56px}}',
    /* 遮罩 / 卡片 */
    '.amask{position:fixed;inset:0;z-index:9000;background:rgba(10,14,22,.44);',
    'display:flex;align-items:center;justify-content:center;padding:18px;',
    'opacity:0;visibility:hidden;transition:opacity .22s ease,visibility .22s ease}',
    '.amask.open{opacity:1;visibility:visible}',
    '.acard{width:min(430px,94vw);max-height:86vh;overflow:auto;background:var(--surface,#fff);',
    'color:var(--tx,#1a2233);border:1px solid var(--line,#dce1ea);border-radius:20px;padding:26px 26px 20px;',
    'box-shadow:0 18px 50px rgba(6,12,28,.28);transform:translateY(14px) scale(.97);',
    'transition:transform .22s cubic-bezier(.2,.8,.3,1)}',
    '.amask.open .acard{transform:none}',
    '.acard h2{font-size:19px;margin-bottom:4px}',
    '.acard h2 b{color:var(--accent,#2f6bff)}',
    '.acard .abio{color:var(--tx2,#5b6577);font-size:14px;line-height:1.7;margin:8px 0 16px}',
    '.acard .arow{display:flex;align-items:center;gap:9px;font-size:14px;margin:7px 0;color:var(--tx,#1a2233)}',
    '.acard .arow svg{width:15px;height:15px;fill:var(--tx2,#5b6577);stroke:none;flex:none}',
    '.acard .arow a{color:inherit;text-decoration:none;border-bottom:1px solid transparent}',
    '.acard .arow a:hover{color:var(--accent,#2f6bff)}',
    '.acard .afile{margin:16px 0 6px;display:block;width:100%}',
    '.acard .afoot{color:var(--tx2,#5b6577);font-size:12px;text-align:center;margin-top:16px;line-height:1.6}',
    /* 口令视图 */
    '.adev{display:none;border-top:1px dashed var(--line,#dce1ea);margin-top:16px;padding-top:16px}',
    '.adev.on{display:block}',
    '.adev .dtip{font-size:12.5px;color:var(--tx2,#5b6577);margin-bottom:9px;line-height:1.6}',
    '.adev .drow{display:flex;gap:9px;flex-wrap:wrap}',
    '.adev input{flex:1;min-width:150px;border:1px solid var(--line,#dce1ea);border-radius:12px;',
    'padding:10px 13px;font-size:14px;background:var(--surface,#fff);color:var(--tx,#1a2233);outline:none}',
    '.adev input:focus{border-color:var(--accent,#2f6bff)}',
    '.abtnx,.dgo{border:0;border-radius:12px;padding:10px 20px;font-size:14px;cursor:pointer;color:#fff;',
    'background:linear-gradient(rgba(255,255,255,.18),rgba(255,255,255,0)),var(--accent,#2f6bff);',
    'box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 1px 3px rgba(0,0,0,.12);',
    'transition:transform .16s cubic-bezier(.2,.8,.3,1)}',
    '.abtnx:active,.dgo:active{transform:scale(.97)}',
    '.abtnx:focus-visible,.dgo:focus-visible{outline:2px solid var(--accent,#2f6bff);outline-offset:3px}',
    /* 轻提示 */
    '.atoast{position:fixed;left:50%;bottom:28px;z-index:9600;transform:translate(-50%,12px);',
    'background:#1f2937;color:#fff;font-size:13px;line-height:1.5;padding:11px 18px;border-radius:12px;',
    'box-shadow:0 8px 26px rgba(0,0,0,.28);opacity:0;pointer-events:none;max-width:88vw;text-align:center;',
    'transition:opacity .22s ease,transform .22s ease}',
    '.atoast.on{opacity:1;transform:translate(-50%,0)}',
    /* 首页 .pills 横排三胶囊 + 开关，再加两个按钮后窄屏会挤爆：
       ≤640px 收掉星期/日期，只留时间与三个圆形按钮 */
    '@media(max-width:640px){.pills #p-week,.pills #p-date{display:none}}',
    '@media(prefers-reduced-motion:reduce){.amask,.acard,.atbtn,.abtnx,.dgo,.atoast{transition:none!important}}'
  ].join('');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- 轻提示 ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg){
    if(!toastEl){
      toastEl = document.createElement('div');
      toastEl.className = 'atoast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(function(){ toastEl.classList.add('on'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toastEl.classList.remove('on'); }, 2800);
  }
  function openStation(hash){
    if(!READY){ toast('文件服务尚未配置好，稍后再来吧'); return; }
    window.open(FILE_DROP + '/' + (hash || ''), '_blank', 'noopener');
  }

  /* ---------- 登录按钮：固定左上角奶龙开关右侧；关于按钮已移除 ---------- */
  function makeBtn(){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'atbtn';
    b.setAttribute('data-kind', 'account');
    b.title = '账号 · 传文件（游客可直接看，登录后可传）';
    b.setAttribute('aria-label', '账号 · 传文件（游客可直接看，登录后可传）');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON_ACCOUNT + '</svg>';
    b.addEventListener('click', function(){ openStation('#account'); });
    /* 原「关于」弹窗承载 5×J 开发者绑定彩蛋。关于按钮移除后，
       把彩蛋入口迁到登录按钮：聚焦登录按钮连按 5 次 J 即可打开弹窗。 */
    b.addEventListener('keydown', function(e){
      if(e.key !== 'j' && e.key !== 'J') return;
      var now = Date.now();
      if(now - eggLast > 1600) eggCount = 0;
      eggLast = now;
      if(++eggCount >= 5){ eggCount = 0; openModal(); }
    });
    return b;
  }
  var ICON_ACCOUNT = '<circle cx="12" cy="8.2" r="4.2"/>' +
    '<path d="M4.4 20.4c0-3.8 3.4-6.2 7.6-6.2s7.6 2.4 7.6 6.2z"/>';
  var eggCount = 0, eggLast = 0;

  /* 直接挂到 body：登录按钮已是 fixed 定位，无需依赖任何顶栏容器 */
  document.body.appendChild(makeBtn());

  /* ---------- 弹窗 ---------- */
  var mask, card, devBox, devInput, lastFocus = null;
  function openModal(){
    try{ lastFocus = document.activeElement; }catch(e){ lastFocus = null; }
    if(mask){ show(); return; }
    mask = document.createElement('div');
    mask.className = 'amask';
    mask.setAttribute('role','dialog');
    mask.setAttribute('aria-modal','true');
    mask.setAttribute('aria-label','关于本站');
    mask.innerHTML =
      '<div class="acard">' +
        '<h2>关于 <b>jasonyzk.top</b></h2>' +
        '<p class="abio">Jason 的个人作品站：桌面宠物、安卓工具、网页小游戏，还有全站奶龙入侵主题。全部页面手写，无框架无广告。</p>' +
        '<div class="arow"><svg viewBox="0 0 24 24"><path d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2z"/></svg>QQ：3821888622</div>' +
        '<div class="arow"><svg viewBox="0 0 24 24"><rect x="2.6" y="5" width="18.8" height="14" rx="3"/><path d="M4.2 7.4 12 12.8l7.8-5.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></svg><a href="mailto:1583398311@163.com">1583398311@163.com</a></div>' +
        '<div class="arow"><svg viewBox="0 0 24 24"><path d="M12 2.6 8.2 6.4l1.7 1.7L11 6.9v7.7h2V6.9l1.1 1.2 1.7-1.7z"/><path d="M5 14.6v4.2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4.2h-2v4h-10v-4z"/></svg>不登录也能看，登录后才能传文件</div>' +
        '<button type="button" class="abtnx afile" id="afileBtn">📦 给我传文件 / 登录账号</button>' +
        '<p class="afoot">© 2026 jasonyzk · 本站由 AI 协助搭建</p>' +
        '<div class="adev" id="adev">' +
          '<p class="dtip">验证后请在打开的页面登录或注册一个账号，该账号将成为<b>唯一的开发者账号</b>。此通道全局只开放一次，绑定后永久关闭。</p>' +
          '<div class="drow">' +
            '<input type="password" id="adevPwd" placeholder="访问口令" autocomplete="off">' +
            '<button type="button" class="dgo" id="adevGo">验证</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    card = mask.querySelector('.acard');
    devBox = mask.querySelector('#adev');
    devInput = mask.querySelector('#adevPwd');
    mask.querySelector('#afileBtn').addEventListener('click', function(){ openStation('#account'); });
    mask.querySelector('#adevGo').addEventListener('click', goDev);
    devInput.addEventListener('keydown', function(e){ if(e.key === 'Enter') goDev(); });
    mask.addEventListener('click', function(e){ if(e.target === mask) close(); });
    /* 冻结背景：首页/游戏页把 wheel、touch、pointer、keydown 监听挂在 window 上，
       弹窗遮罩在冒泡阶段截断，避免弹窗打开时背景继续翻页 / 游戏误触发。 */
    ['wheel','touchmove','touchstart','pointerdown','pointermove','pointerup','keydown']
      .forEach(function(type){
        mask.addEventListener(type, function(e){
          e.stopPropagation();
          if((type === 'wheel' || type === 'touchmove') && card && !card.contains(e.target)){
            e.preventDefault();          // 卡片内部仍可正常滚动
          }
        }, {passive:false});
      });
    show();
  }
  function show(){
    if(!mask) return;
    document.addEventListener('keydown', onKey, true);
    // 先同步加 open 让遮罩可见（.amask 初始 visibility:hidden，隐藏状态下内部按钮无法聚焦）；
    // 不放在 rAF 里——某些环境 rAF 被节流/冻结会导致遮罩一直隐藏、焦点丢失、键盘穿透。
    // 淡入动画由 CSS transition 完成，同步加 class 不影响观感。
    mask.classList.add('open');
    try{ (devBox.classList.contains('on') ? devInput : mask.querySelector('#afileBtn')).focus(); }catch(e){}
  }
  function close(){
    if(!mask) return;
    document.removeEventListener('keydown', onKey, true);
    mask.classList.remove('open');
    devBox.classList.remove('on');
    devInput.value = '';
    jcount = 0;
    // 焦点归还触发按钮：直接调用，rAF 冻结环境也能归还
    var back = lastFocus;
    try{ if(back && back.isConnected && back.focus) back.focus(); }catch(e){}
    setTimeout(function(){ if(mask && !mask.classList.contains('open')){ mask.remove(); mask = null; } }, reduce ? 0 : 260);
  }
  function goDev(){
    var v = devInput.value;
    if(!v) return;
    if(!READY){ toast('文件服务尚未配置好，暂时无法验证'); return; }
    /* 口令只经 fragment 传给服务器页面，fragment 不会出现在网络请求里；
       服务器校验后签发一次性兑换券，前端全程不知道口令是否正确。 */
    window.open(FILE_DROP + '/#dev=' + encodeURIComponent(v), '_blank', 'noopener');
    close();
  }

  /* ---------- 键盘：Esc 关闭；Tab 焦点陷阱；弹窗期吞掉背景游戏/翻页按键；连按 5 次 J 开口令框 ---------- */
  var jcount = 0, jlast = 0;
  function onKey(e){
    if(!mask || !mask.classList.contains('open')) return;
    // Esc 永远优先：无论焦点在哪都能关
    if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); return; }
    var inMask = mask.contains(e.target);
    // 焦点跑出弹窗（背景按钮/游戏仍持有焦点）：一律吞掉并把焦点拉回，彻底杜绝穿透
    if(!inMask){
      e.stopPropagation();
      if(e.key !== 'Tab') e.preventDefault();
      try{ (devBox.classList.contains('on') ? devInput : mask.querySelector('#afileBtn')).focus(); }catch(err){}
      return;
    }
    // Tab 焦点陷阱：只在弹窗内可聚焦元素间循环
    if(e.key === 'Tab'){
      var list = [];
      try{
        mask.querySelectorAll('button,input,a[href],[tabindex]:not([tabindex="-1"])').forEach(function(el){
          if(!el.disabled && el.offsetParent !== null) list.push(el);
        });
      }catch(err){}
      if(list.length){
        var first = list[0], last = list[list.length-1];
        if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
      }
      return;
    }
    if(e.target === devInput) return;       // 口令框里正常输入
    if(e.target && e.target.tagName === 'INPUT') return;
    // 弹窗内非输入控件：阻断冒泡到背景 document（贪吃蛇 WASD/P、首页空格翻页等）
    e.stopPropagation();
    var now = Date.now();
    if(e.key === 'j' || e.key === 'J'){
      if(now - jlast > 1600) jcount = 0;
      jlast = now;
      if(++jcount >= 5){
        jcount = 0;
        devBox.classList.add('on');
        setTimeout(function(){ devInput.focus(); }, 50);
      }
    } else {
      jcount = 0;
    }
  }
})();
