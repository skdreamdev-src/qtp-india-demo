/* QTP India - research report front end. Reads data/report.json written by run_backtest.py */
(() => {
  const C = { s1: '#338ced', s2: '#e76624', s3: '#00a888', s4: '#d28e05', text: '#eef1f5', text2: '#9aa3b2',
              muted: '#6b7380', grid: '#262c36', axis: '#474747', surface: '#151920', good: '#0aac23', crit: '#dc3c3d' };
  const REG = { BULL: { label: 'Bull trend', color: C.s3 }, RANGE: { label: 'Range', color: C.s1 },
                BEAR: { label: 'Bear trend', color: C.s2 }, STRESS: { label: 'High-vol stress', color: C.s4 } };
  const REG_ORDER = ['BULL', 'RANGE', 'BEAR', 'STRESS'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const $ = (s, el = document) => el.querySelector(s);
  const inr = v => (v < 0 ? '−₹' : '₹') + Math.abs(Math.round(v)).toLocaleString('en-IN');
  const inrC = v => Math.abs(v) >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : '₹' + (v / 1e5).toFixed(1) + ' L';
  const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
  const spct = (v, d = 1) => (v >= 0 ? '+' : '') + (v * 100).toFixed(d) + '%';
  const f2 = v => (v == null ? '–' : v.toFixed(2));
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------- chart helpers ----------
  const TT = { backgroundColor: '#1b2029', borderColor: '#2f3642', borderWidth: 1, padding: [8, 11],
               textStyle: { color: C.text, fontSize: 12.5, fontFamily: 'Inter' }, extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.35)' };
  const base = (o = {}) => ({ animationDuration: 1500, animationEasing: 'cubicOut',
    textStyle: { fontFamily: 'Inter, system-ui, sans-serif', color: C.text2 },
    grid: { left: 70, right: 28, top: 18, bottom: 32 }, ...o });
  const xTime = (o = {}) => ({ type: 'time', axisLine: { lineStyle: { color: C.axis } }, axisTick: { show: false },
    axisLabel: { color: C.text2, fontSize: 11.5, hideOverlap: true }, splitLine: { show: false }, ...o });
  const xCat = (data, o = {}) => ({ type: 'category', data, axisLine: { lineStyle: { color: C.axis } }, axisTick: { show: false },
    axisLabel: { color: C.text2, fontSize: 11.5 }, ...o });
  const yVal = (o = {}) => ({ type: 'value', axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: C.text2, fontSize: 11.5 }, splitLine: { lineStyle: { color: C.grid, width: 1 } }, ...o });
  const line = (name, data, color, o = {}) => ({ name, type: 'line', data, showSymbol: false, symbolSize: 8,
    lineStyle: { width: 2, color, cap: 'round', join: 'round' }, itemStyle: { color, borderColor: C.surface, borderWidth: 2 },
    emphasis: { focus: 'none' }, ...o });

  const charts = {};
  const lazy = [];
  function chart(id, build) { lazy.push({ id, build }); }
  const chartObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const item = lazy.find(l => l.id === e.target.id);
    chartObs.unobserve(e.target);
    if (!item) return;
    const c = echarts.init(e.target, null, { renderer: 'canvas' });
    c.setOption(item.build());
    charts[item.id] = c;
  }), { threshold: 0.18 });
  addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));

  // ---------- reveal + nav ----------
  const rvObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); rvObs.unobserve(e.target); }
  }), { threshold: 0.12 });
  document.querySelectorAll('.rv').forEach(el => rvObs.observe(el));

  const navObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    document.querySelectorAll('.nav-links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('section.block').forEach(s => navObs.observe(s));

  // ---------- smooth scroll ----------
  const lenis = new Lenis({ duration: 1.25, easing: t => 1 - Math.pow(1 - t, 3.2), smoothWheel: true });
  window.lenis = lenis;
  (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', ev => {
    ev.preventDefault(); lenis.scrollTo(a.getAttribute('href'), { offset: -64, duration: 1.6 });
  }));

  // ---------- IST clock ----------
  function clock() {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const hm = now.getHours() * 60 + now.getMinutes();
    const open = now.getDay() >= 1 && now.getDay() <= 5 && hm >= 555 && hm < 930;
    $('#istClock').textContent = now.toTimeString().slice(0, 8) + ' IST';
    $('#mktText').textContent = open ? 'NSE open' : 'NSE closed';
    $('#mktDot').className = 'dot ' + (open ? 'good' : 'warn');
  }
  clock(); setInterval(clock, 1000);

  fetch('data/report.json').then(r => r.json()).then(init);

  function init(R) {
    window.R = R;
    const S = R.series, M = R.metrics, V = R.validation;
    const dates = S.dates;
    const pair = arr => dates.map((d, i) => [d, arr[i]]);

    // ---------- hero ----------
    hero(R);
    $('#heroRun').textContent = R.passport.run_id;
    $('#ftRun').textContent = 'run ' + R.passport.run_id;
    $('#kCagrSub').innerHTML = `NIFTY 50 price index ${pct(M.benchmark.cagr)}`;
    $('#kMddSub').innerHTML = `NIFTY 50 ${pct(M.benchmark.max_dd)} · <b>${pct(1 - M.strategy.max_dd / M.benchmark.max_dd, 0)} shallower</b>`;
    $('#kTradesSub').textContent = `win rate ${pct(M.trades.win_rate, 0)} · avg ${M.trades.avg_bars.toFixed(0)} days held`;
    $('#kCostSub').textContent = `${pct(R.costs.round_trip_pct / 100, 2)} per round trip`;
    $('#heroNote').textContent = `${R.run.start} → ${R.run.end} · ${R.run.years} years · ${R.run.universe.length} NSE large caps · ₹10,00,000 start · signals at close, fills next open · all Indian charges included`;
    const targets = { cagr: [M.strategy.cagr * 100, v => v.toFixed(1) + '%'], mdd: [M.strategy.max_dd * 100, v => v.toFixed(1) + '%'],
                      oos: [V.walk_forward.oos_sharpe, v => v.toFixed(2)], trades: [M.trades.trades, v => Math.round(v).toLocaleString('en-IN')],
                      costs: [R.costs.total, v => inrC(v)] };
    setTimeout(() => document.querySelectorAll('[data-count]').forEach(el => {
      const [to, fmt] = targets[el.dataset.count]; const t0 = performance.now();
      (function step(t) { const k = Math.min(1, (t - t0) / 1700), e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); })(t0);
    }), 500);

    // ---------- regimes ----------
    const rg = R.regime;
    $('#regLegend').innerHTML = REG_ORDER.map(k => `<span><i class="sq" style="background:${hexA(REG[k].color, .75)}"></i>${REG[k].label}</span>`).join('');
    $('#regNow').textContent = REG[rg.current].label;
    $('#regNowSw').style.background = REG[rg.current].color;
    const st = Object.fromEntries(rg.stats.map(s => [s.regime, s]));
    $('#regTable').innerHTML = REG_ORDER.map(k => { const s = st[k]; return `<tr><td><span class="chip" style="border:0;background:none;padding:0;color:var(--text-primary)"><i style="background:${REG[k].color};border-radius:3px"></i>${REG[k].label}</span></td><td class="r">${pct(s.share, 0)}</td><td class="r">${s.episodes}</td><td class="r ${s.nifty_ann_return >= 0 ? 'up' : 'down'}">${spct(s.nifty_ann_return)}</td><td class="r">${pct(s.nifty_ann_vol, 0)}</td></tr>`; }).join('');
    const rIdx = Object.fromEntries(rg.dates.map((d, i) => [d, i]));
    const bands = rg.episodes.map(e => [{ xAxis: e.start, itemStyle: { color: hexA(REG[e.regime].color, 0.17) } }, { xAxis: e.end }]);
    chart('chRegime', () => base({
      grid: [{ left: 70, right: 24, top: 14, height: '60%' }, { left: 70, right: 24, top: '74%', bottom: 30 }],
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      tooltip: { ...TT, trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: '#5a6270' } },
        formatter: ps => { const d = ps[0].axisValueLabel.slice(0, 10), i = rIdx[ps[0].data[0]]; const r = REG[rg.label[i]];
          return `<b>${ps[0].data[0]}</b><br><span style="color:${C.text2}">NIFTY</span> ${rg.nifty[i].toLocaleString('en-IN')}<br><span style="color:${C.text2}">India VIX</span> ${rg.vix[i]}<br><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${r.color};margin-right:6px"></span>${r.label}`; } },
      xAxis: [xTime({ gridIndex: 0, axisLabel: { show: false } }), xTime({ gridIndex: 1 })],
      yAxis: [yVal({ gridIndex: 0, scale: true, axisLabel: { color: C.text2, formatter: v => v.toLocaleString('en-IN') } }),
              yVal({ gridIndex: 1, splitNumber: 2, name: 'VIX', nameTextStyle: { color: C.muted, fontSize: 11 } })],
      series: [
        line('NIFTY 50', rg.dates.map((d, i) => [d, rg.nifty[i]]), '#dfe5ee', { xAxisIndex: 0, yAxisIndex: 0, lineStyle: { width: 1.6, color: '#dfe5ee' }, markArea: { silent: true, data: bands } }),
        line('India VIX', rg.dates.map((d, i) => [d, rg.vix[i]]), '#aab3c0', { xAxisIndex: 1, yAxisIndex: 1, lineStyle: { width: 1.2, color: '#aab3c0' },
          markLine: { silent: true, symbol: 'none', lineStyle: { type: [6, 4], width: 1.5, color: C.text2 }, label: { color: C.text2, formatter: 'Stress line 25', position: 'insideEndTop', fontSize: 11 }, data: [{ yAxis: 25 }] },
          markArea: { silent: true, data: rg.episodes.filter(e => e.regime === 'STRESS').map(e => [{ xAxis: e.start, itemStyle: { color: hexA(C.s4, .16) } }, { xAxis: e.end }]) } }),
      ],
    }));

    // ---------- selection ----------
    const ev = R.evidence;
    const evData = [];
    ev.forEach((s, yi) => REG_ORDER.forEach((g, xi) => evData.push([xi, yi, s.by_regime[g].sharpe == null ? null : +s.by_regime[g].sharpe.toFixed(2)])));
    chart('chEvidence', () => base({
      grid: { left: 140, right: 20, top: 10, bottom: 70 },
      tooltip: { ...TT, trigger: 'item', formatter: p => `<b>${ev[p.data[1]].label}</b> in ${REG[REG_ORDER[p.data[0]]].label}<br>Sharpe ${f2(p.data[2])}<br><span style="color:${C.text2}">${ev[p.data[1]].by_regime[REG_ORDER[p.data[0]]].days} days</span>` },
      xAxis: xCat(REG_ORDER.map(k => REG[k].label), { axisLine: { show: false }, splitArea: { show: false }, axisLabel: { color: C.text2, fontSize: 11.5, interval: 0 } }),
      yAxis: { type: 'category', data: ev.map(s => s.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.text, fontSize: 12.5 } },
      visualMap: { min: -1.5, max: 1.5, calculable: false, orient: 'horizontal', left: 'center', bottom: 4, itemWidth: 12, itemHeight: 180,
        text: ['better', 'worse'], textStyle: { color: C.text2, fontSize: 11 }, inRange: { color: ['#eb6263', '#7a3434', '#383838', '#1f4f86', '#338ced'] } },
      series: [{ type: 'heatmap', data: evData, itemStyle: { borderColor: C.surface, borderWidth: 3, borderRadius: 6 },
        label: { show: true, color: '#fff', fontSize: 13, fontWeight: 600, formatter: p => f2(p.data[2]) } }],
    }));
    const sel = R.selector;
    $('#budgetBars').innerHTML = REG_ORDER.map(g => {
      const b = sel[g].budget || {}; const core = b.core_trend || 0, mr = b.mean_reversion || 0, cash = Math.max(0, 1 - core - mr);
      const seg = (v, cls, bg) => v > 0 ? `<div class="${cls}" data-w="${v}" style="${bg ? 'background:' + bg : ''}">${v >= 0.08 ? pct(v, 0) : ''}</div>` : '';
      return `<div class="budget-row"><div class="nm"><i style="background:${REG[g].color}"></i>${REG[g].label}</div><div class="sbar">${seg(core, '', C.s1)}${seg(mr, '', C.s2)}${seg(cash, 'cash')}</div></div>`;
    }).join('') + `<div class="sub" style="margin-top:16px">Mean reversion only gets capital in Range and Bear regimes, where its evidence is positive. In stress, new core buys stop at 50% of equity. Held core positions are not dumped: they exit on their own trend rule.</div>`;
    new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { o.disconnect();
      setTimeout(() => document.querySelectorAll('.sbar div').forEach(d => d.style.flexBasis = (d.dataset.w * 100) + '%'), 250); } }), { threshold: .3 }).observe($('#budgetBars'));
    const active = new Set(Object.values(sel).flatMap(x => x.strategies));
    $('#stratCards').innerHTML = Object.entries(R.strategies).map(([k, s], i) => {
      const on = active.has(k), ts = R.trades.stats_by_strategy[k] || {};
      const evr = ev.find(e => e.strategy === k);
      const bestReg = REG_ORDER.reduce((a, g) => (evr.by_regime[g].sharpe ?? -9) > (evr.by_regime[a].sharpe ?? -9) ? g : a, 'BULL');
      const params = Object.entries(s.params).filter(([p]) => p !== 'max_hold' || s.params[p] < 1000).slice(0, 4);
      return `<div class="card strat rv d${i}"><div class="tag">${k}.py</div><h4>${s.label}</h4><p>${s.idea}</p>
        <span class="verdict ${on ? 'good' : 'crit'}">${on ? 'Funded by selector' : 'Rejected: negative after costs'}</span>
        <dl>${on ? `<dt>Trades</dt><dd>${ts.trades || 0}</dd><dt>Win rate</dt><dd>${pct(ts.win_rate || 0, 0)}</dd><dt>Profit factor</dt><dd>${f2(ts.profit_factor || 0)}</dd>`
                 : `<dt>Best regime</dt><dd>${REG[bestReg].label}</dd><dt>Sharpe there</dt><dd>${f2(evr.by_regime[bestReg].sharpe)}</dd>`}
        ${params.map(([p, v]) => `<dt>${p}</dt><dd class="mono" style="font-size:11.5px">${v}</dd>`).join('')}</dl></div>`;
    }).join('');
    document.querySelectorAll('#stratCards .rv').forEach(el => rvObs.observe(el));

    // ---------- backtest ----------
    $('#btIntro').textContent = `₹10,00,000 start, ${R.run.start} to ${R.run.end}. Signals at the close, fills at the next open. Slippage and every Indian charge included. Idle cash earns a liquid-ETF rate.`;
    const endLbl = (fmt) => ({ show: true, formatter: p => fmt(p.value[1]), color: C.text, fontSize: 11.5, fontWeight: 600, distance: 8 });
    chart('chEquity', () => base({
      grid: { left: 70, right: 96, top: 18, bottom: 32 },
      tooltip: { ...TT, trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: '#5a6270' } }, valueFormatter: v => inr(v) },
      xAxis: xTime(), yAxis: yVal({ scale: true, axisLabel: { color: C.text2, formatter: v => inrC(v) } }),
      series: [
        line('Same 12 stocks, buy & hold', pair(S.universe_bh), C.s3, { endLabel: endLbl(inrC), lineStyle: { width: 1.6, color: C.s3 } }),
        line('NIFTY 50 (price)', pair(S.benchmark), C.s2, { endLabel: endLbl(inrC), lineStyle: { width: 1.6, color: C.s2 } }),
        line('QTP portfolio (net)', pair(S.equity), C.s1, { endLabel: endLbl(inrC), z: 5, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: hexA(C.s1, .18) }, { offset: 1, color: hexA(C.s1, 0) }]) } }),
      ],
    }));
    document.querySelectorAll('#scaleSeg button').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#scaleSeg button').forEach(x => x.classList.toggle('on', x === b));
      charts.chEquity && charts.chEquity.setOption({ yAxis: { type: b.dataset.v, min: b.dataset.v === 'log' ? 600000 : null } });
    }));
    chart('chDD', () => base({
      tooltip: { ...TT, trigger: 'axis', valueFormatter: v => pct(v) },
      xAxis: xTime(), yAxis: yVal({ max: 0, axisLabel: { color: C.text2, formatter: v => pct(v, 0) } }),
      series: [line('NIFTY 50', pair(S.bench_drawdown), C.s2, { lineStyle: { width: 1.4, color: C.s2 }, areaStyle: { color: hexA(C.s2, .1) } }),
               line('QTP', pair(S.drawdown), C.s1, { lineStyle: { width: 1.6, color: C.s1 }, areaStyle: { color: hexA(C.s1, .14) } })],
    }));
    const rows = [['CAGR', 'cagr', pct], ['Total return', 'total_return', v => pct(v, 0)], ['Annual volatility', 'ann_vol', pct],
      ['Sharpe', 'sharpe', f2], ['Sortino', 'sortino', f2], ['Max drawdown', 'max_dd', pct], ['Calmar', 'calmar', f2],
      ['Worst day', 'worst_day', pct], ['Positive months', 'pos_months', v => pct(v, 0)], ['Final value', 'final_equity', inrC]];
    $('#metricTable').innerHTML = rows.map(([n, k, f]) => `<tr><td>${n}</td><td class="r" style="color:var(--text-primary);font-weight:600">${f(M.strategy[k])}</td><td class="r muted">${f(M.benchmark[k])}</td><td class="r muted">${f(M.universe_bh[k])}</td></tr>`).join('');

    const mo = R.monthly, md = [], yd = [];
    mo.grid.forEach((row, yi) => row.forEach((v, mi) => v != null && md.push([mi, yi, v])));
    mo.year_total.forEach((v, yi) => yd.push([12, yi, v]));
    chart('chMonthly', () => base({
      grid: { left: 56, right: 16, top: 30, bottom: 8 },
      tooltip: { ...TT, trigger: 'item', formatter: p => `<b>${p.data[0] === 12 ? mo.years[p.data[1]] + ' full year' : MONTHS[p.data[0]] + ' ' + mo.years[p.data[1]]}</b><br>${spct(p.data[2], 2)}${p.data[0] === 12 ? `<br><span style="color:${C.text2}">NIFTY ${spct(R.bench_years[p.data[1]], 1)}</span>` : ''}` },
      xAxis: xCat([...MONTHS, 'Year'], { position: 'top', axisLine: { show: false }, axisLabel: { color: C.text2, fontSize: 11.5 } }),
      yAxis: { type: 'category', data: mo.years, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.text2, fontSize: 11.5 } },
      visualMap: [{ show: false, seriesIndex: 0, min: -0.06, max: 0.06, inRange: { color: ['#eb6263', '#7a3434', '#383838', '#1f4f86', '#338ced'] } },
                  { show: false, seriesIndex: 1, min: -0.3, max: 0.3, inRange: { color: ['#eb6263', '#7a3434', '#383838', '#1f4f86', '#338ced'] } }],
      series: [{ type: 'heatmap', data: md, itemStyle: { borderColor: C.surface, borderWidth: 2, borderRadius: 4 }, label: { show: true, color: '#e9edf3', fontSize: 11, formatter: p => (p.data[2] * 100).toFixed(1) } },
               { type: 'heatmap', data: yd, itemStyle: { borderColor: C.surface, borderWidth: 2, borderRadius: 4 }, label: { show: true, color: '#fff', fontSize: 11.5, fontWeight: 700, formatter: p => (p.data[2] * 100).toFixed(1) } }],
    }));

    const h = R.trades.hist, hc = h.counts.map((c, i) => ({ value: c, mid: (h.edges[i] + h.edges[i + 1]) / 2 }));
    chart('chHist', () => base({
      grid: { left: 44, right: 12, top: 14, bottom: 32 },
      tooltip: { ...TT, trigger: 'item', formatter: p => `${pct(h.edges[p.dataIndex], 0)} to ${pct(h.edges[p.dataIndex + 1], 0)}<br><b>${p.value}</b> trades` },
      xAxis: xCat(hc.map(x => pct(x.mid, 0)), { axisLabel: { color: C.text2, fontSize: 10.5, interval: 3 } }),
      yAxis: yVal({ splitNumber: 3 }),
      series: [{ type: 'bar', barMaxWidth: 24, barCategoryGap: '18%', data: hc.map(x => ({ value: x.value, itemStyle: { color: x.mid < 0 ? '#eb6263' : C.s1, borderRadius: [4, 4, 0, 0] } })) }],
    }));
    const lab = { core_trend: 'Core trend', mean_reversion: 'Mean rev.', trend_momentum: 'Momentum', breakout: 'Breakout' };
    const rsn = { signal: 'Rule exit', stop: 'Stop loss', time: 'Time exit', regime_off: 'Regime off' };
    $('#tradeTable').innerHTML = R.trades.recent.slice(0, 9).map(t => `<tr><td><b>${t.symbol}</b></td><td class="muted">${lab[t.strategy]}</td><td class="num muted">${t.entry_date}</td><td class="num muted">${t.exit_date}</td><td class="r">${t.bars}</td><td class="muted">${rsn[t.reason] || t.reason}</td><td class="r ${t.net_pnl >= 0 ? 'up' : 'down'}">${inr(t.net_pnl)}</td><td class="r ${t.ret >= 0 ? 'up' : 'down'}">${spct(t.ret)}</td></tr>`).join('');

    // ---------- costs ----------
    const cc = R.costs;
    $('#costTiles').innerHTML = [
      ['Total charges paid', inr(cc.total), `over ${R.run.years} years, ${M.trades.trades} trades`],
      ['Cost of one round trip', pct(cc.round_trip_pct / 100, 2), 'buy + sell, ₹1,00,000 position'],
      ['CAGR lost to costs', pct(cc.cagr_drag, 2), `frictionless ${pct(M.frictionless.cagr)} → net ${pct(M.strategy.cagr)}`],
      ['STT share of all costs', pct(cc.components.stt / cc.total, 0), 'the biggest single charge'],
    ].map(([l, v, n], i) => `<div class="tile rv d${i}"><div class="label">${l}</div><div class="value">${v}</div><div class="note">${n}</div></div>`).join('');
    document.querySelectorAll('#costTiles .rv').forEach(el => rvObs.observe(el));
    const cn = { stt: 'STT', slippage: 'Slippage (5 bps/side)', brokerage: 'Brokerage', stamp: 'Stamp duty', dp: 'DP charges', gst: 'GST', exchange: 'NSE txn charge', sebi: 'SEBI fee' };
    const cdat = Object.entries(cc.components).sort((a, b) => a[1] - b[1]);
    chart('chCosts', () => base({
      grid: { left: 150, right: 80, top: 8, bottom: 26 },
      tooltip: { ...TT, trigger: 'item', formatter: p => `<b>${p.name}</b><br>${inr(p.value)} · ${pct(p.value / cc.total)} of costs` },
      xAxis: yVal({ axisLabel: { color: C.text2, formatter: v => inrC(v) }, splitNumber: 4 }),
      yAxis: { type: 'category', data: cdat.map(c => cn[c[0]]), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.text, fontSize: 12.3 } },
      series: [{ type: 'bar', barMaxWidth: 18, data: cdat.map(c => c[1]), itemStyle: { color: C.s1, borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: C.text2, fontSize: 11.5, formatter: p => inr(p.value) } }],
    }));
    chart('chFriction', () => base({
      grid: { left: 70, right: 90, top: 18, bottom: 32 },
      tooltip: { ...TT, trigger: 'axis', valueFormatter: v => inr(v) },
      xAxis: xTime(), yAxis: yVal({ scale: true, axisLabel: { color: C.text2, formatter: v => inrC(v) } }),
      series: [line('Frictionless', pair(S.frictionless), C.s2, { endLabel: endLbl(inrC), lineStyle: { width: 1.6, color: C.s2 } }),
               line('Net', pair(S.equity), C.s1, { endLabel: endLbl(inrC) })],
    }));

    // ---------- validation ----------
    const wf = V.walk_forward, ds = V.dsr, pb = V.pbo, mc = V.monte_carlo;
    const gs = V.grid.map(g => g.sharpe), spread = Math.max(...gs) - Math.min(...gs);
    const verdict = (ok, warn, okT, warnT, badT) => ok ? `<span class="verdict good">${okT}</span>` : warn ? `<span class="verdict warn">${warnT}</span>` : `<span class="verdict crit">${badT}</span>`;
    $('#valTiles').innerHTML = [
      ['Walk-forward efficiency', pct(wf.efficiency, 0), `OOS Sharpe ${f2(wf.oos_sharpe)} vs in-sample ${f2(wf.is_sharpe_mean)}`, verdict(wf.efficiency >= .5, wf.efficiency >= .3, 'Holds out of sample', 'Partial decay', 'Does not hold')],
      ['Deflated Sharpe ratio', pct(ds.dsr, 0), `probability the edge is real after ${ds.trials} trials`, verdict(ds.dsr >= .95, ds.dsr >= .8, 'Significant', 'Borderline', 'Not significant')],
      ['Probability of overfitting', pct(pb.pbo, 0), `CSCV over ${pb.splits} splits · Sharpe spread across trials ${f2(spread)}`, verdict(pb.pbo < .3, pb.pbo < .6, 'Low', 'Moderate: keep defaults, don\'t tune', 'High: so we never chase the best set')],
      ['Chance of a losing year', pct(mc.prob_loss_1y, 0), `${mc.paths.toLocaleString('en-IN')} Monte Carlo paths · P(DD > 20%) ${pct(mc.prob_dd_gt_20, 0)}`, verdict(mc.prob_loss_1y < .2, mc.prob_loss_1y < .35, 'Acceptable', 'Elevated', 'High')],
    ].map(([l, v, n, vd], i) => `<div class="tile rv d${i}"><div class="label">${l}</div><div class="value">${v}</div><div class="note">${n}</div>${vd}</div>`).join('');
    document.querySelectorAll('#valTiles .rv').forEach(el => rvObs.observe(el));
    const rad = v => v >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4];
    chart('chWF', () => base({
      grid: { left: 44, right: 12, top: 18, bottom: 32 },
      tooltip: { ...TT, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.03)' } },
        formatter: ps => `<b>${ps[0].name}</b> · picked <span class="mono">${wf.folds[ps[0].dataIndex].pick}</span><br>` + ps.map(p => `${p.marker}${p.seriesName} ${f2(p.value)}`).join('<br>') + `<br><span style="color:${C.text2}">OOS return ${spct(wf.folds[ps[0].dataIndex].oos_return)}</span>` },
      xAxis: xCat(wf.folds.map(f => String(f.year))), yAxis: yVal({ splitNumber: 4 }),
      series: [
        { name: 'In-sample', type: 'bar', barMaxWidth: 16, barGap: '15%', data: wf.folds.map(f => ({ value: +f.is_sharpe.toFixed(2), itemStyle: { color: C.s1, borderRadius: rad(f.is_sharpe) } })) },
        { name: 'Out-of-sample', type: 'bar', barMaxWidth: 16, data: wf.folds.map(f => ({ value: +f.oos_sharpe.toFixed(2), itemStyle: { color: C.s2, borderRadius: rad(f.oos_sharpe) } })) },
      ],
    }));
    const cone = mc.cone, cx = cone.p50.map((_, i) => i * 2);
    $('#mcSub').textContent = `Block bootstrap (${mc.block}-day blocks) of daily returns · ${mc.paths.toLocaleString('en-IN')} paths · start ₹10 L`;
    chart('chMC', () => base({
      grid: { left: 70, right: 70, top: 18, bottom: 34 },
      tooltip: { ...TT, trigger: 'axis', formatter: ps => { const i = ps[0].dataIndex; return `<b>Day ${cx[i]}</b><br>95th ${inr(cone.p95[i])}<br>75th ${inr(cone.p75[i])}<br>Median ${inr(cone.p50[i])}<br>25th ${inr(cone.p25[i])}<br>5th ${inr(cone.p5[i])}`; } },
      xAxis: xCat(cx, { boundaryGap: false, axisLabel: { color: C.text2, interval: 20, formatter: v => Math.round(v / 21) + 'm' } }),
      yAxis: yVal({ scale: true, axisLabel: { color: C.text2, formatter: v => inrC(v) } }),
      series: [
        { type: 'line', stack: 'a', data: cone.p5, showSymbol: false, lineStyle: { opacity: 0 }, silent: true },
        { type: 'line', stack: 'a', data: cone.p95.map((v, i) => v - cone.p5[i]), showSymbol: false, lineStyle: { opacity: 0 }, areaStyle: { color: hexA(C.s1, .16) }, silent: true },
        { type: 'line', stack: 'b', data: cone.p25, showSymbol: false, lineStyle: { opacity: 0 }, silent: true },
        { type: 'line', stack: 'b', data: cone.p75.map((v, i) => v - cone.p25[i]), showSymbol: false, lineStyle: { opacity: 0 }, areaStyle: { color: hexA(C.s1, .3) }, silent: true },
        line('Median', cone.p50, C.s1, { endLabel: { show: true, color: C.text, fontSize: 11.5, fontWeight: 600, formatter: p => inrC(p.value) },
          markLine: { silent: true, symbol: 'none', lineStyle: { type: [6, 4], width: 1.5, color: C.text2 }, label: { color: C.text2, fontSize: 11, formatter: 'Start ₹10 L', position: 'insideStartTop' }, data: [{ yAxis: R.run.capital }] } }),
      ],
    }));
    const mh = mc.mdd_hist;
    const mbin = Math.max(0, mh.counts.findIndex((_, i) => M.strategy.max_dd >= mh.edges[i] && M.strategy.max_dd < mh.edges[i + 1]));
    chart('chMDD', () => base({
      grid: { left: 44, right: 12, top: 22, bottom: 32 },
      tooltip: { ...TT, trigger: 'item', formatter: p => `Max drawdown ${pct(mh.edges[p.dataIndex], 0)} to ${pct(mh.edges[p.dataIndex + 1], 0)}<br><b>${p.value}</b> paths` },
      xAxis: xCat(mh.counts.map((_, i) => pct((mh.edges[i] + mh.edges[i + 1]) / 2, 0)), { axisLabel: { color: C.text2, fontSize: 10.5, interval: 2 } }),
      yAxis: yVal({ splitNumber: 3 }),
      series: [{ type: 'bar', barMaxWidth: 24, data: mh.counts, itemStyle: { color: C.s1, borderRadius: [4, 4, 0, 0] },
        markLine: { silent: true, symbol: 'none', lineStyle: { type: [6, 4], width: 1.5, color: C.text2 },
          label: { color: C.text2, fontSize: 11, formatter: `Backtest ${pct(M.strategy.max_dd, 0)}` }, data: [{ xAxis: mbin }] } }],
    }));
    const mainKey = `sma${R.strategies.core_trend.params.sma_len}-buf${R.strategies.core_trend.params.buffer}-z${R.strategies.mean_reversion.params.entry_z.toFixed(1)}`;
    $('#gridTable').innerHTML = V.grid.slice(0, 8).map(g => `<tr${g.params === mainKey ? ' style="background:rgba(51,140,237,.08)"' : ''}><td class="mono" style="font-size:12.3px">${g.params}${g.params === mainKey ? ' <span class="chip" style="margin-left:6px">live config</span>' : ''}</td><td class="r">${f2(g.sharpe)}</td><td class="r">${pct(g.cagr)}</td></tr>`).join('')
      + `<tr><td class="muted" colspan="3">+ ${V.grid.length - 8} more · ${V.grid.length} trials in total, all counted</td></tr>`;

    // ---------- risk ----------
    const rk = R.risk;
    $('#riskTiles').innerHTML = [
      ['Max size of one stock', pct(rk.max_position_pct, 1), 'equal-weight core, about 1/12 each'],
      ['Exposure cap in stress', pct(sel.STRESS.exposure, 0), 'no new buys above this in stress'],
      ['Daily loss limit (live)', pct(rk.daily_loss_limit, 0), 'new buys blocked, exits allowed'],
      ['Kill switch', '−' + pct(rk.max_drawdown_halt, 0), 'drawdown from peak, manual restart'],
      ['Fat-finger guard', inr(rk.max_order_value), 'max value of one order'],
      ['Mean-reversion stop', R.strategies.mean_reversion.params.stop_atr + '× ATR', 'protective stop on every dip buy'],
      ['Average exposure', pct(M.exposure_avg, 0), 'the rest earns the liquid-ETF rate'],
      ['Liquid-ETF yield on cash', '5.5%', 'conservative long-run average'],
    ].map(([l, v, n], i) => `<div class="tile rv d${i % 4}"><div class="label">${l}</div><div class="value">${v}</div><div class="note">${n}</div></div>`).join('');
    document.querySelectorAll('#riskTiles .rv').forEach(el => rvObs.observe(el));
    chart('chExposure', () => base({
      grid: { left: 52, right: 20, top: 14, bottom: 32 },
      tooltip: { ...TT, trigger: 'axis', formatter: ps => { const i = ps[0].dataIndex; return `<b>${dates[i]}</b><br>Exposure ${pct(S.exposure[i], 0)}<br>Positions ${S.positions[i]}`; } },
      xAxis: xTime(), yAxis: yVal({ max: 1, splitNumber: 4, axisLabel: { color: C.text2, formatter: v => pct(v, 0) } }),
      series: [line('Exposure', pair(S.exposure), C.s1, { lineStyle: { width: 1.4, color: C.s1 }, areaStyle: { color: hexA(C.s1, .14) } })],
    }));

    // ---------- passport + data ----------
    const pp = R.passport;
    $('#ppGrid').innerHTML = [['Run ID', pp.run_id], ['Data hash', pp.data_hash + '…'], ['Config hash', pp.config_hash + '…'], ['Code hash', pp.code_hash + '…'],
      ['Random seed', pp.seed], ['Bars read', pp.bars.toLocaleString('en-IN')], ['Engine', `${pp.engine} · Python ${pp.python} · pandas ${pp.pandas}`], ['Generated', pp.generated], ['Runtime', pp.runtime_s + ' s']]
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('#ppCmd').innerHTML = `<span>$</span> ${pp.command}<br><span>→</span> report run_${pp.run_id}.json · trades_${pp.run_id}.csv`;
    $('#dqTable').innerHTML = R.data_quality.map(q => `<tr><td><b>${q.symbol}</b></td><td class="r">${q.aligned.toLocaleString('en-IN')}</td><td class="r">${q.missing_filled}</td><td class="r">${q.off_calendar_dropped}</td><td class="r">${q.moves_gt_20pct}</td><td><span class="verdict ${q.status === 'ok' ? 'good' : 'warn'}" style="margin:0">${q.status === 'ok' ? 'Clean' : 'Review'}</span></td></tr>`).join('');

    // ---------- live monitor ----------
    liveMonitor(R);

    // charts: observe after DOM filled
    lazy.forEach(l => chartObs.observe(document.getElementById(l.id)));
    if (new URLSearchParams(location.search).has('tour')) tour();
  }

  // ---------- hero canvas: real NIFTY weekly candles drifting ----------
  function hero(R) {
    const cv = $('#heroCanvas'), cx = cv.getContext('2d');
    const n = R.regime.nifty, lb = R.regime.label, candles = [];
    for (let i = 0; i + 5 <= n.length; i += 5) {
      const w = n.slice(i, i + 5);
      candles.push({ o: w[0], c: w[4], h: Math.max(...w) * 1.004, l: Math.min(...w) * 0.996, r: lb[i + 4] });
    }
    let W, H, dpr, off = 0, lo = null, hi = null;
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); addEventListener('resize', size);
    const VIS = 110;
    function frame() {
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, W, H);
      off = (off + 0.035) % (candles.length - VIS);
      const s = Math.floor(off), frac = off - s, win = candles.slice(s, s + VIS + 1);
      const mn = Math.min(...win.map(c => c.l)), mx = Math.max(...win.map(c => c.h));
      lo = lo == null ? mn : lo + (mn - lo) * 0.03; hi = hi == null ? mx : hi + (mx - hi) * 0.03;
      const top = H * 0.16, bot = H * 0.84, y = v => bot - (v - lo) / (hi - lo) * (bot - top);
      const cw = W / VIS, x0 = W * 0.02;
      cx.strokeStyle = 'rgba(255,255,255,0.045)'; cx.lineWidth = 1;
      for (let g = 0; g < 7; g++) { const gy = top + (bot - top) * g / 6; cx.beginPath(); cx.moveTo(0, gy); cx.lineTo(W, gy); cx.stroke(); }
      win.forEach((c, i) => {
        const x = x0 + (i - frac) * cw, up = c.c >= c.o;
        const col = up ? 'rgba(0,196,160,' : 'rgba(231,102,36,';
        cx.strokeStyle = col + '0.55)'; cx.beginPath(); cx.moveTo(x + cw / 2, y(c.h)); cx.lineTo(x + cw / 2, y(c.l)); cx.stroke();
        cx.fillStyle = col + (up ? '0.42)' : '0.4)');
        const yt = y(Math.max(c.o, c.c)), hb = Math.max(1.5, Math.abs(y(c.o) - y(c.c)));
        cx.fillRect(x + cw * 0.18, yt, cw * 0.64, hb);
      });
      cx.beginPath();
      win.forEach((c, i) => { const x = x0 + (i - frac) * cw + cw / 2; i ? cx.lineTo(x, y(c.c)) : cx.moveTo(x, y(c.c)); });
      cx.strokeStyle = 'rgba(106,171,241,0.9)'; cx.lineWidth = 2; cx.shadowColor = 'rgba(51,140,237,0.8)'; cx.shadowBlur = 14; cx.stroke(); cx.shadowBlur = 0;
      const last = win[win.length - 2], lx = x0 + (win.length - 2 - frac) * cw + cw / 2;
      cx.fillStyle = '#6aabf1'; cx.beginPath(); cx.arc(lx, y(last.c), 4, 0, Math.PI * 2); cx.fill();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ---------- live monitor (paper mode, simulated ticks) ----------
  function liveMonitor(R) {
    const lab = { core_trend: 'Core trend', mean_reversion: 'Mean rev.', trend_momentum: 'Momentum', breakout: 'Breakout' };
    const pos = R.open_positions.map(p => ({ ...p, ltp: p.last }));
    const tb = $('#posTable');
    tb.innerHTML = pos.map((p, i) => `<tr data-i="${i}"><td><b>${p.symbol}</b></td><td class="muted nw">${lab[p.strategy]}</td><td class="r">${p.qty}</td><td class="r">${p.entry.toFixed(2)}</td><td class="r ltp">${p.ltp.toFixed(2)}</td><td class="r muted nw">${p.strategy === 'core_trend' ? '200-DMA −8%' : p.stop.toFixed(2)}</td><td class="r pnl"></td></tr>`).join('');
    const pnlEl = $('#livePnl');
    function paint() {
      let tot = 0;
      pos.forEach((p, i) => { const v = (p.ltp - p.entry) * p.qty; tot += v;
        const tr = tb.children[i], c = tr.querySelector('.pnl'); c.textContent = inr(v); c.className = 'r pnl ' + (v >= 0 ? 'up' : 'down'); });
      pnlEl.textContent = (tot >= 0 ? '+' : '') + inr(tot);
      pnlEl.style.color = tot >= 0 ? '#53c556' : '#f07a7b';
    }
    paint();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    setInterval(() => {
      const k = Math.floor(rnd() * pos.length), p = pos[k]; if (!p) return;
      const old = p.ltp; p.ltp = +(p.ltp * (1 + (rnd() - 0.48) * 0.0024)).toFixed(2);
      const cell = tb.children[k].querySelector('.ltp'); cell.textContent = p.ltp.toFixed(2);
      cell.classList.remove('tick-up', 'tick-dn'); void cell.offsetWidth; cell.classList.add(p.ltp >= old ? 'tick-up' : 'tick-dn');
      paint();
    }, 450);

    const term = $('#term'); let t = 9 * 3600 + 15 * 60, n = 412, killed = false;
    const ts = () => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return [h, m, s].map(x => String(x).padStart(2, '0')).join(':'); };
    function log(html) {
      const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = `<span class="t">${ts()}</span>  ${html}`; term.appendChild(d);
      while (term.children.length > 14) term.removeChild(term.firstChild);
    }
    const syms = R.run.universe, px = Object.fromEntries(pos.map(p => [p.symbol, p.ltp]));
    const reg = REG[R.regime.current].label, b = R.selector[R.regime.current].budget;
    const script = [
      () => `<span class="inf">SESSION</span> NSE open · regime <b>${reg}</b> · core ${pct(b.core_trend, 0)} / mean-rev ${pct(b.mean_reversion, 0)}`,
      () => `<span class="inf">FEED</span> ${syms.length} symbols subscribed · latency 41 ms`,
      () => { const p = pos[Math.floor(rnd() * pos.length)]; return `<span class="inf">TREND</span> ${p.symbol} above 200-DMA exit line · hold`; },
      () => order('BUY', 'SBIN', 18, 'mean_reversion'),
      () => `<span class="inf">RISK</span> heat 3.1% · exposure ${pct(R.series.exposure.at(-1), 0)} · day P&amp;L within limit`,
      () => order('BUY', 'TCS', 900, 'core_trend', true),
      () => order('SELL', pos[0] ? pos[0].symbol : 'ITC', 10, pos[0] ? pos[0].strategy : 'core_trend'),
      () => `<span class="inf">REGIME</span> close-of-day check scheduled 15:25 IST`,
      () => order('BUY', 'AXISBANK', 14, 'mean_reversion'),
      () => `<span class="inf">ALERT</span> mobile alert sent: daily summary queued`,
    ];
    function order(side, sym, qty, strat, fat) {
      n++;
      const p = px[sym] || 1000 + rnd() * 1500, val = p * qty;
      if (killed) return `<span class="rej">REJECTED</span> ${side} ${qty} ${sym} · kill switch on`;
      if (fat) return `<span class="rej">REJECTED</span> ${side} ${qty} ${sym} · order value ${inr(val)} &gt; max ${inr(R.risk.max_order_value)}`;
      return `<span class="ok">FILLED</span> PAPER-${String(n).padStart(6, '0')} ${side} ${qty} ${sym} CNC @ ${p.toFixed(2)} · ${lab[strat]} · gate ok`;
    }
    let si = 0;
    setInterval(() => { t += 7 + Math.floor(rnd() * 20); log(script[si % script.length]()); si++; }, 1500);
    log(script[0]()); si = 1;
    $('#killBtn').addEventListener('click', e => {
      killed = !killed; e.target.classList.toggle('on', killed); e.target.textContent = killed ? 'Kill switch ON · reset' : 'Kill switch';
      log(killed ? '<span class="rej">KILL SWITCH ON</span> new orders blocked · open orders cancelled · positions kept'
                 : '<span class="ok">RESET</span> kill switch cleared by user · trading resumes');
    });
  }

  // ---------- auto tour (for screen recording): ?tour ----------
  async function tour() {
    const vh = innerHeight, nav = 64;
    await sleep(5200);
    const ids = ['architecture', 'regimes', 'selection', 'backtest', 'costs', 'validation', 'risk', 'live', 'passport', 'roadmap'];
    for (const id of ids) {
      const el = document.getElementById(id);
      const top = el.getBoundingClientRect().top + scrollY - nav;
      const stops = [top];
      for (let y = top + vh * 0.72; y < top + el.offsetHeight - vh * 0.6; y += vh * 0.72) stops.push(y);
      for (const [k, y] of stops.entries()) {
        await new Promise(res => lenis.scrollTo(y, { duration: 2.1, onComplete: res }));
        await sleep(k === 0 ? 2600 : 2900);
        if (id === 'backtest' && k === 0) { await sleep(600); $('#scaleSeg [data-v="log"]').click(); await sleep(2400); $('#scaleSeg [data-v="value"]').click(); await sleep(1000); }
        if (id === 'live' && k === 0) { await sleep(2600); $('#killBtn').click(); await sleep(3000); $('#killBtn').click(); await sleep(1200); }
      }
    }
    await sleep(1500);
    await new Promise(res => lenis.scrollTo(0, { duration: 3.2, onComplete: res }));
    await sleep(2500);
    window.__tourDone = true;
  }
})();
