/*
 * toolbox.js — 工具箱（暗房工作台）
 * 窗口系统：打开 / 最小化 / 恢复 / 关闭 / 聚焦，工具默认全屏铺满工作区。
 * 工具通过 TOOLS 数组注册，每项提供 render(root) 负责填充内容与绑定交互。
 * 首个工具：dB 单位换算器（dBu / dBV / dBFS / dB SPL / 比值，双向实时换算）。
 */
(function () {
  'use strict';

  /* ============================================================
     工具注册表
     ============================================================ */
  var TOOLS = [
    {
      id: 'dbconv', name: 'dB 换算', icon: 'dB',
      desc: 'dBu · dBV · dBFS · dB SPL · 比值',
      render: renderDbConverter
    },
    {
      id: 'ohm', name: '欧姆定律', icon: 'Ω',
      desc: '电压 / 电流 / 电阻 / 功率 四向换算',
      render: renderOhm
    },
    {
      id: 'divider', name: '分压与滤波', icon: '÷',
      desc: '电阻分压 · RC 充放电 · 截止频率',
      render: renderDivider
    },
    {
      id: 'led', name: 'LED 限流', icon: '⏻',
      desc: '限流电阻 · 功耗 · 电池续航估算',
      render: renderLed
    },
    {
      id: 'resistor', name: '电阻色环', icon: '▮',
      desc: '色环读数 / 阻值反查色环',
      render: renderResistor
    }
  ];

  /* ============================================================
     窗口系统
     ============================================================ */
  var stageEl = document.getElementById('tbStage');
  var gridEl = document.getElementById('tbGrid');
  var dockEl = document.getElementById('tbDock');

  var winMap = {};     // id -> { status:'open'|'min', el }
  var zTop = 10;       // 层级计数，聚焦时自增
  var activeId = null;

  function init() {
    if (!stageEl || !gridEl || !dockEl) return;
    gridEl.innerHTML = TOOLS.map(function (t) {
      return '<div class="tb-card" data-id="' + t.id + '">' +
        '<div class="ic">' + t.icon + '</div><h3>' + t.name + '</h3><p>' + t.desc + '</p></div>';
    }).join('');

    gridEl.addEventListener('click', function (e) {
      var c = e.target.closest('.tb-card');
      if (!c) return;
      openTool(c.getAttribute('data-id'));
    });

    dockEl.addEventListener('click', function (e) {
      // 叉号：直接关闭该工具（浏览器标签页式）
      var x = e.target.closest('.dock-close');
      if (x) { closeTool(x.getAttribute('data-close')); return; }
      // 首页：切回启动器视图，工具保持打开（浏览器式，点标签可切回）
      if (e.target.closest('.dock-home')) { goHome(); return; }
      var it = e.target.closest('.dock-item');
      if (!it) return;
      var id = it.getAttribute('data-id');
      var w = winMap[id];
      if (!w) return;
      if (w.status === 'min') restoreTool(id);
      else if (activeId === id) minimizeTool(id);
      else focusTool(id);
    });

    renderDock();
  }

  function openTool(id) {
    if (winMap[id]) {
      if (winMap[id].status === 'min') restoreTool(id);
      else focusTool(id);
      return;
    }
    var t = TOOLS.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var el = document.createElement('div');
    el.className = 'tb-win';
    el.innerHTML =
      '<div class="bar"><span class="ttl"><span class="dot"></span>' + t.name + '</span>' +
      '<span class="btns"><button class="mn" title="最小化">–</button><button class="x" title="关闭">×</button></span></div>' +
      '<div class="body"></div>';
    stageEl.appendChild(el);
    winMap[id] = { status: 'open', el: el };

    if (t.render) t.render(el.querySelector('.body'));

    markCard(id, true);
    renderDock();
    focusTool(id);

    el.addEventListener('mousedown', function () { focusTool(id); });
    el.querySelector('.mn').addEventListener('click', function (e) { e.stopPropagation(); minimizeTool(id); });
    el.querySelector('.x').addEventListener('click', function (e) { e.stopPropagation(); closeTool(id); });
  }

  function focusTool(id) {
    var w = winMap[id];
    if (!w || w.status !== 'open') return;
    // 从首页切回或切换标签时，确保窗口可见（goHome 只隐藏未关闭）
    w.el.style.display = 'flex';
    w.el.style.zIndex = ++zTop;
    if (activeId && winMap[activeId]) winMap[activeId].el.classList.remove('active');
    activeId = id;
    w.el.classList.add('active');
    renderDock();
  }

  function minimizeTool(id) {
    var w = winMap[id];
    if (!w || w.status !== 'open') return;
    w.status = 'min';
    w.el.style.display = 'none';
    if (activeId === id) activeId = null;
    renderDock();
  }

  function restoreTool(id) {
    var w = winMap[id];
    if (!w || w.status !== 'min') return;
    w.status = 'open';
    w.el.style.display = 'flex';
    renderDock();
    focusTool(id);
  }

  function closeTool(id) {
    var w = winMap[id];
    if (!w) return;
    if (w.el && w.el.parentNode) w.el.parentNode.removeChild(w.el);
    delete winMap[id];
    if (activeId === id) activeId = null;
    markCard(id, false);
    renderDock();
  }

  function markCard(id, on) {
    var card = gridEl.querySelector('.tb-card[data-id="' + id + '"]');
    if (card) card.classList.toggle('open', on);
  }

  /** 回到工具箱首页：像浏览器切回新标签页，仅隐藏工具窗口，不关闭。
      所有已打开工具与标签保留，点标签可随时切回。 */
  function goHome() {
    Object.keys(winMap).forEach(function (id) {
      var w = winMap[id];
      if (w && w.status === 'open') w.el.style.display = 'none';
    });
    if (activeId && winMap[activeId]) winMap[activeId].el.classList.remove('active');
    activeId = null;
    renderDock();
  }

  function renderDock() {
    // 首页标签常驻，任何工具中都能一键回到主界面；activeId 为空时表示当前在首页
    var homeActive = activeId ? '' : ' active';
    var home = '<button class="dock-item dock-home' + homeActive + '" data-home="1" title="回到工具箱首页">' +
      '<span class="ic">⌂</span><span class="nm">首页</span></button>';
    var ids = Object.keys(winMap);
    if (!ids.length) {
      dockEl.innerHTML = home + '<span class="dock-empty">点卡片打开工具</span>';
      return;
    }
    dockEl.innerHTML = home + ids.map(function (id) {
      var w = winMap[id];
      var t = TOOLS.filter(function (x) { return x.id === id; })[0];
      var cls = 'dock-item ' + w.status + (w.status === 'open' && activeId === id ? ' active' : '');
      return '<button class="' + cls + '" data-id="' + id + '">' +
        '<span class="st"></span><span class="ic">' + t.icon + '</span><span class="nm">' + t.name + '</span>' +
        '<span class="dock-close" data-close="' + id + '" title="关闭">×</span></button>';
    }).join('');
  }

  /* ============================================================
     工具实现：dB 单位换算器
     基准：0 dBu = √0.6 V ≈ 0.7745966692 V；0 dBV = 1 V；
           0 dB SPL = 20 µPa；dBFS 以「0 dBFS = X dBu」为参考。
     三组独立双向换算：电平 / 声压级 / 比值
     ============================================================ */
  function renderDbConverter(root) {
    var V0 = 0.7745966692;   // 0 dBu 参考电压 (V)
    var P0 = 2e-5;           // 0 dB SPL 参考声压 (Pa)
    var fsRef = 22;          // 0 dBFS 对应的 dBu 值（可调）

    root.innerHTML =
      '<div class="db-wrap">' +
        '<div class="db-head"><div class="db-ic">dB</div><h2>音频单位换算</h2>' +
        '<p>dBu · dBV · dBFS · dB SPL · 比值 —— 任意输入，实时双向换算</p></div>' +

        '<section class="db-sec"><h3>电平 LEVEL <span>0 dBu = 0.7746 V · 0 dBV = 1 V</span></h3>' +
          '<div class="db-grid">' +
            '<label>电压 RMS<input data-f="V" inputmode="decimal" autocomplete="off"><i>V</i></label>' +
            '<label>dBu<input data-f="dBu" inputmode="decimal" autocomplete="off"><i>dBu</i></label>' +
            '<label>dBV<input data-f="dBV" inputmode="decimal" autocomplete="off"><i>dBV</i></label>' +
            '<label>dBFS<input data-f="dBFS" inputmode="decimal" autocomplete="off"><i>dBFS</i></label>' +
          '</div>' +
          '<div class="db-ref">0 dBFS 参考电平 <input id="dbFsRef" type="number" value="22" step="1" min="0"> dBu' +
          ' <span>（即 -18 dBFS = +4 dBu 的常用对齐）</span></div>' +
        '</section>' +

        '<section class="db-sec"><h3>声压级 SPL <span>0 dB SPL = 20 µPa（人耳听阈）</span></h3>' +
          '<div class="db-grid">' +
            '<label>声压<input data-f="Pa" inputmode="decimal" autocomplete="off"><i>Pa</i></label>' +
            '<label>dB SPL<input data-f="dBSPL" inputmode="decimal" autocomplete="off"><i>dB SPL</i></label>' +
          '</div>' +
        '</section>' +

        '<section class="db-sec"><h3>比值 RATIO <span>电压比 20·log · 功率比 10·log</span></h3>' +
          '<div class="db-grid">' +
            '<label>dB<input data-f="dB" inputmode="decimal" autocomplete="off"><i>dB</i></label>' +
            '<label>电压比<input data-f="vr" inputmode="decimal" autocomplete="off"><i>×</i></label>' +
            '<label>功率比<input data-f="pr" inputmode="decimal" autocomplete="off"><i>×</i></label>' +
          '</div>' +
        '</section>' +
      '</div>';

    /* ---- 通用组联动：编辑任一字段 → 以它为源，换算同组其余字段 ---- */
    function bindGroup(fields, fromCommon, toCommon, common0) {
      var inputs = {};
      fields.forEach(function (f) {
        inputs[f.key] = root.querySelector('[data-f="' + f.key + '"]');
      });
      function refresh(srcKey) {
        var v = parseFloat(inputs[srcKey].value);
        if (!isFinite(v)) return;
        var common = toCommon[srcKey](v);
        if (!isFinite(common)) return;   // 对数定义域外（≤0）则忽略
        fields.forEach(function (f) {
          if (f.key === srcKey) return;
          inputs[f.key].value = fmt(fromCommon[f.key](common), f.mode);
        });
      }
      fields.forEach(function (f) {
        inputs[f.key].addEventListener('input', function () { refresh(f.key); });
      });
      fields.forEach(function (f) {
        inputs[f.key].value = fmt(fromCommon[f.key](common0), f.mode);
      });
      return inputs;
    }

    /* 电平组：中间量 = 电压 V */
    var lvl = bindGroup(
      [
        { key: 'V', mode: 'lin' },
        { key: 'dBu', mode: 'db' },
        { key: 'dBV', mode: 'db' },
        { key: 'dBFS', mode: 'db' }
      ],
      { // fromCommon: V -> 字段值
        V: function (V) { return V; },
        dBu: function (V) { return 20 * Math.log10(V / V0); },
        dBV: function (V) { return 20 * Math.log10(V); },
        dBFS: function (V) { return 20 * Math.log10(V / V0) - fsRef; }
      },
      { // toCommon: 字段值 -> V
        V: function (x) { return x; },
        dBu: function (x) { return V0 * Math.pow(10, x / 20); },
        dBV: function (x) { return Math.pow(10, x / 20); },
        dBFS: function (x) { return V0 * Math.pow(10, (x + fsRef) / 20); }
      },
      V0
    );

    /* 声压组：中间量 = 声压 Pa */
    bindGroup(
      [
        { key: 'Pa', mode: 'lin' },
        { key: 'dBSPL', mode: 'db' }
      ],
      {
        Pa: function (Pa) { return Pa; },
        dBSPL: function (Pa) { return 20 * Math.log10(Pa / P0); }
      },
      {
        Pa: function (x) { return x; },
        dBSPL: function (x) { return P0 * Math.pow(10, x / 20); }
      },
      P0
    );

    /* 比值组：中间量 = dB */
    bindGroup(
      [
        { key: 'dB', mode: 'db' },
        { key: 'vr', mode: 'lin' },
        { key: 'pr', mode: 'lin' }
      ],
      {
        dB: function (dB) { return dB; },
        vr: function (dB) { return Math.pow(10, dB / 20); },
        pr: function (dB) { return Math.pow(10, dB / 10); }
      },
      {
        dB: function (x) { return x; },
        vr: function (x) { return 20 * Math.log10(x); },
        pr: function (x) { return 10 * Math.log10(x); }
      },
      0
    );

    /* dBFS 参考电平改变时：以当前电压 V 为基准，重算 dBFS */
    var fsInput = root.querySelector('#dbFsRef');
    fsInput.addEventListener('input', function () {
      var r = parseFloat(fsInput.value);
      if (!isFinite(r) || r <= 0) return;
      fsRef = r;
      var V = parseFloat(lvl.V.value);
      if (isFinite(V) && V > 0) {
        lvl.dBFS.value = fmt(20 * Math.log10(V / V0) - fsRef, 'db');
      }
    });
  }

  /* ============================================================
     通用工具：一组「同组联动」输入框
     fields: [{key, mode}]，toBase[srcKey](v) 把输入换成基准量，
     fromBase[key](base) 把基准量换成该字段显示值。
     ============================================================ */
  function bindGroup(root, fields, fromBase, toBase, base0) {
    var inputs = {};
    fields.forEach(function (f) { inputs[f.key] = root.querySelector('[data-f="' + f.key + '"]'); });
    function refresh(srcKey) {
      var v = parseFloat(inputs[srcKey].value);
      if (!isFinite(v)) return;
      var base = toBase[srcKey](v);
      if (!isFinite(base)) return;
      fields.forEach(function (f) {
        if (f.key === srcKey) return;
        inputs[f.key].value = fmt(fromBase[f.key](base), f.mode);
      });
    }
    fields.forEach(function (f) {
      inputs[f.key].addEventListener('input', function () { refresh(f.key); });
      inputs[f.key].value = fmt(fromBase[f.key](base0), f.mode);
    });
    return inputs;
  }

  function toolShell(title, subtitle, sectionsHtml) {
    return '<div class="db-wrap"><div class="db-head"><div class="db-ic">∑</div>' +
      '<h2>' + title + '</h2><p>' + subtitle + '</p></div>' + sectionsHtml + '</div>';
  }

  /* ---------- 欧姆定律：V / I / R / P ---------- */
  function renderOhm(root) {
    root.innerHTML = toolShell('欧姆定律', '电压 · 电流 · 电阻 · 功率 —— 任意输入，其余自动算出',
      '<section class="db-sec"><h3>直流电路 <span>V = I·R · P = V·I</span></h3>' +
      '<div class="db-grid">' +
      '<label>电压 V<input data-f="V" inputmode="decimal" autocomplete="off"><i>V</i></label>' +
      '<label>电流 I<input data-f="I" inputmode="decimal" autocomplete="off"><i>A</i></label>' +
      '<label>电阻 R<input data-f="R" inputmode="decimal" autocomplete="off"><i>Ω</i></label>' +
      '<label>功率 P<input data-f="P" inputmode="decimal" autocomplete="off"><i>W</i></label>' +
      '</div><div class="db-ref">以「电阻 R」为基准量：任改一项，其余由 V=I·R 与 P=V·I 推导</div></section>');
    // 状态基准：(V, R) 两个自由量；改 I 或 P 时反推 V，再统一由 V、R 刷新其余字段
    var f = { V: root.querySelector('[data-f="V"]'), I: root.querySelector('[data-f="I"]'),
              R: root.querySelector('[data-f="R"]'), P: root.querySelector('[data-f="P"]') };
    function syncFromV() {
      var v = parseFloat(f.V.value), r = parseFloat(f.R.value);
      if (!isFinite(v) || !isFinite(r) || r <= 0) return;
      f.I.value = fmt(v / r, 'lin');
      f.P.value = fmt(v * v / r, 'lin');
    }
    f.V.addEventListener('input', syncFromV);
    f.R.addEventListener('input', syncFromV);
    f.I.addEventListener('input', function () {
      var i = parseFloat(f.I.value), r = parseFloat(f.R.value);
      if (!isFinite(i) || !isFinite(r) || r <= 0) return;
      f.V.value = fmt(i * r, 'lin'); syncFromV();
    });
    f.P.addEventListener('input', function () {
      var p = parseFloat(f.P.value), r = parseFloat(f.R.value);
      if (!isFinite(p) || !isFinite(r) || r <= 0) return;
      f.V.value = fmt(Math.sqrt(p * r), 'lin'); syncFromV();
    });
    f.V.value = '5'; f.R.value = '1000'; syncFromV();
  }

  /* ---------- 分压与 RC ---------- */
  function renderDivider(root) {
    root.innerHTML = toolShell('分压与 RC 滤波', '电阻分压 · RC 充放电时间常数 · 一阶低通截止频率',
      '<section class="db-sec"><h3>电阻分压 <span>Vout = Vin · R2/(R1+R2)</span></h3>' +
      '<div class="db-grid">' +
      '<label>输入 Vin<input data-d="Vin" inputmode="decimal"><i>V</i></label>' +
      '<label>上拉 R1<input data-d="R1" inputmode="decimal"><i>Ω</i></label>' +
      '<label>下拉 R2<input data-d="R2" inputmode="decimal"><i>Ω</i></label>' +
      '<label>输出 Vout<input data-d="Vout" inputmode="decimal"><i>V</i></label>' +
      '</div><div class="db-ref" id="divNote">修改 Vin / R1 / R2 自动算 Vout；反向改 Vout 可求 R2</div></section>' +
      '<section class="db-sec"><h3>RC 时间常数 <span>τ = R·C · 截止 f = 1/(2πRC)</span></h3>' +
      '<div class="db-grid">' +
      '<label>电阻 R<input data-r="R" inputmode="decimal"><i>Ω</i></label>' +
      '<label>电容 C<input data-r="C" inputmode="decimal"><i>F</i></label>' +
      '<label>时间常数 τ<input data-r="tau" inputmode="decimal"><i>s</i></label>' +
      '<label>截止频率 fc<input data-r="fc" inputmode="decimal"><i>Hz</i></label>' +
      '</div><div class="db-ref">设定 R 与 C 后，τ 与 fc 自动算出；修改 τ 或 fc 可反推 C</div></section>');
    function q(sel) { return root.querySelector(sel); }
    function calcV() {
      var vin = parseFloat(q('[data-d="Vin"]').value), r1 = parseFloat(q('[data-d="R1"]').value), r2 = parseFloat(q('[data-d="R2"]').value);
      if ([vin, r1, r2].some(function (x) { return !isFinite(x); }) || (r1 + r2) <= 0) return;
      q('[data-d="Vout"]').value = fmt(vin * r2 / (r1 + r2), 'lin');
    }
    ['Vin', 'R1', 'R2'].forEach(function (k) { q('[data-d="' + k + '"]').addEventListener('input', calcV); });
    q('[data-d="Vout"]').addEventListener('input', function () {
      var vin = parseFloat(q('[data-d="Vin"]').value), r1 = parseFloat(q('[data-d="R1"]').value), vout = parseFloat(this.value);
      if (!isFinite(vin) || !isFinite(r1) || !isFinite(vout) || vout <= 0 || vout >= vin) return;
      q('[data-d="R2"]').value = fmt(r1 * vout / (vin - vout), 'lin');
    });
    q('[data-d="Vin"]').value = '5'; q('[data-d="R1"]').value = '10000'; q('[data-d="R2"]').value = '10000'; calcV();
    function calcRC() {
      var r = parseFloat(q('[data-r="R"]').value), c = parseFloat(q('[data-r="C"]').value);
      if (!isFinite(r) || !isFinite(c) || r <= 0 || c <= 0) return;
      var tau = r * c;
      q('[data-r="tau"]').value = fmt(tau, 'lin');
      q('[data-r="fc"]').value = fmt(1 / (2 * Math.PI * tau), 'lin');
    }
    ['R', 'C'].forEach(function (k) { q('[data-r="' + k + '"]').addEventListener('input', calcRC); });
    q('[data-r="tau"]').addEventListener('input', function () {
      var tau = parseFloat(this.value), r = parseFloat(q('[data-r="R"]').value);
      if (!isFinite(tau) || !isFinite(r) || tau <= 0 || r <= 0) return;
      q('[data-r="C"]').value = fmt(tau / r, 'lin');
      q('[data-r="fc"]').value = fmt(1 / (2 * Math.PI * tau), 'lin');
    });
    q('[data-r="fc"]').addEventListener('input', function () {
      var fc = parseFloat(this.value), r = parseFloat(q('[data-r="R"]').value);
      if (!isFinite(fc) || !isFinite(r) || fc <= 0 || r <= 0) return;
      var tau = 1 / (2 * Math.PI * fc);
      q('[data-r="tau"]').value = fmt(tau, 'lin');
      q('[data-r="C"]').value = fmt(tau / r, 'lin');
    });
    q('[data-r="R"]').value = '10000'; q('[data-r="C"]').value = '0.0000001'; calcRC();
  }

  /* ---------- LED 限流电阻 ---------- */
  function renderLed(root) {
    root.innerHTML = toolShell('LED 限流电阻', '给定电源与 LED 压降，算出限流电阻、功耗与电池续航',
      '<section class="db-sec"><h3>限流计算 <span>R = (Vs − Vf) / If</span></h3>' +
      '<div class="db-grid">' +
      '<label>电源电压 Vs<input data-l="Vs" inputmode="decimal"><i>V</i></label>' +
      '<label>LED 压降 Vf<input data-l="Vf" inputmode="decimal"><i>V</i></label>' +
      '<label>目标电流 If<input data-l="If" inputmode="decimal"><i>mA</i></label>' +
      '<label>限流电阻 R<input data-l="R" inputmode="decimal"><i>Ω</i></label>' +
      '</div><div class="db-ref">选 E12 标准阻值参考：<span id="e12"></span></div></section>' +
      '<section class="db-sec"><h3>功耗与续航 <span>按 R 实际值计算</span></h3>' +
      '<div class="db-grid">' +
      '<label>电阻功耗<input data-l="Pr" inputmode="decimal"><i>mW</i></label>' +
      '<label>电池容量<input data-l="Cap" inputmode="decimal"><i>mAh</i></label>' +
      '<label>预计续航<input data-l="Life" inputmode="decimal"><i>小时</i></label>' +
      '</div></section>');
    function q(sel) { return root.querySelector(sel); }
    var E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
    function nearestE12(r) {
      if (!isFinite(r) || r <= 0) return null;
      var e = Math.pow(10, Math.floor(Math.log10(r)));
      var best = null, diff = Infinity;
      for (var m = 1; m <= 3; m++) {
        E12.forEach(function (b) {
          var cand = b * e * m;
          var d = Math.abs(cand - r);
          if (d < diff) { diff = d; best = cand; }
        });
      }
      return best;
    }
    function calc() {
      var vs = parseFloat(q('[data-l="Vs"]').value), vf = parseFloat(q('[data-l="Vf"]').value), ma = parseFloat(q('[data-l="If"]').value);
      if (![vs, vf, ma].every(isFinite) || ma <= 0 || vs <= vf) return;
      var r = (vs - vf) / (ma / 1000);
      q('[data-l="R"]').value = fmt(r, 'lin');
      var e = nearestE12(r);
      q('#e12').textContent = e ? fmt(e, 'lin') + ' Ω（E12 就近）' : '—';
      var pr = (vs - vf) * (vs - vf) / r;
      q('[data-l="Pr"]').value = fmt(pr * 1000, 'lin');
      var cap = parseFloat(q('[data-l="Cap"]').value);
      if (isFinite(cap) && cap > 0) q('[data-l="Life"]').value = fmt(cap / ma, 'lin');
    }
    ['Vs', 'Vf', 'If', 'Cap'].forEach(function (k) { q('[data-l="' + k + '"]').addEventListener('input', calc); });
    q('[data-l="Vs"]').value = '5'; q('[data-l="Vf"]').value = '2'; q('[data-l="If"]').value = '10'; q('[data-l="Cap"]').value = '1000'; calc();
  }

  /* ---------- 电阻色环 ---------- */
  function renderResistor(root) {
    var COLORS = [
      { name: '黑', v: 0, m: 1, t: '' }, { name: '棕', v: 1, m: 10, t: 1 },
      { name: '红', v: 2, m: 100, t: 2 }, { name: '橙', v: 3, m: 1000, t: '' },
      { name: '黄', v: 4, m: 10000, t: '' }, { name: '绿', v: 5, m: 100000, t: 0.5 },
      { name: '蓝', v: 6, m: 1000000, t: 0.25 }, { name: '紫', v: 7, m: 10000000, t: 0.1 },
      { name: '灰', v: 8, m: 100000000, t: 0.05 }, { name: '白', v: 9, m: 1000000000, t: '' },
      { name: '金', v: null, m: 0.1, t: 5 }, { name: '银', v: null, m: 0.01, t: 10 }
    ];
    function opts(sel) {
      return '<select ' + sel + '>' + COLORS.map(function (c, i) {
        return '<option value="' + i + '">' + c.name + '</option>';
      }).join('') + '</select>';
    }
    root.innerHTML = toolShell('电阻色环', '四环 / 五环读数，或由阻值反查色环序列',
      '<section class="db-sec"><h3>色环 → 阻值 <span>左起：第1位 第2位 倍率 误差</span></h3>' +
      '<div class="ring-row">' + opts('data-g="b1"') + opts('data-g="b2"') + opts('data-g="b3"') + opts('data-g="b4"') +
      '<span class="ring-out" id="ringVal">—</span></div>' +
      '<div class="db-ref">默认演示：棕 黑 红 金 = 1 kΩ ±5%</div></section>' +
      '<section class="db-sec"><h3>阻值 → 色环 <span>常用 E 系列，自动匹配 4 环</span></h3>' +
      '<div class="db-grid"><label>目标阻值<input id="ringInput" inputmode="decimal"><i>Ω</i></label></div>' +
      '<div class="ring-out big" id="ringBands">—</div></section>');
    function q(sel) { return root.querySelector(sel); }
    function readRings() {
      var a = COLORS[+q('[data-g="b1"]').value], b = COLORS[+q('[data-g="b2"]').value],
          m = COLORS[+q('[data-g="b3"]').value], tol = COLORS[+q('[data-g="b4"]').value];
      if (a.v == null || b.v == null) { q('#ringVal').textContent = '—'; return; }
      var ohms = (a.v * 10 + b.v) * m.m;
      q('#ringVal').textContent = fmt(ohms, 'lin') + ' Ω ±' + (tol.t === '' ? '—' : tol.t + '%');
    }
    ['b1', 'b2', 'b3', 'b4'].forEach(function (k) { q('[data-g="' + k + '"]').addEventListener('change', readRings); });
    q('[data-g="b1"]').value = '1'; q('[data-g="b2"]').value = '0'; q('[data-g="b3"]').value = '2'; q('[data-g="b4"]').value = '10'; readRings();
    function valueToRings() {
      var v = parseFloat(q('#ringInput').value);
      if (!isFinite(v) || v <= 0) { q('#ringBands').textContent = '—'; return; }
      var digits = 2, base = v;
      while (base >= 100 && digits < 3) { base /= 10; digits++; }
      var d1 = Math.floor(base / 10), d2 = Math.floor(base) % 10;
      var exp = Math.floor(Math.log10(v)) - 1;
      if (d1 < 1 || d1 > 9 || d2 < 0 || d2 > 9) { q('#ringBands').textContent = '超出四环可表示范围'; return; }
      var multIdx = COLORS.findIndex(function (c) { return Math.abs(c.m - Math.pow(10, exp)) < 1e-9; });
      if (multIdx < 0) { q('#ringBands').textContent = '需五位有效数字，请用五环电阻'; return; }
      q('#ringBands').textContent = COLORS[d1].name + ' · ' + COLORS[d2].name + ' · ' + COLORS[multIdx].name + ' · 金（±5%）';
    }
    q('#ringInput').addEventListener('input', valueToRings);
    q('#ringInput').value = '1000'; valueToRings();
  }

  /* ---- 数值格式化：dB 保留 3 位小数；线性值智能精度 / 科学计数 ---- */
  function fmt(v, mode) {
    if (!isFinite(v)) return '';
    if (mode === 'db') return String(Math.round(v * 1000) / 1000);
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (a >= 1e6 || a < 1e-4) return v.toExponential(3);
    return String(parseFloat(v.toPrecision(6)));
  }

  init();
})();
