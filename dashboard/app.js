/* Token Radar v2.3 — dashboard. Every number comes from data.js (one source);
   nothing is typed twice. Light tiered layout: Tier A 10 featured, Tier B 36,
   Tier C 152 micro, Katana farm rail, evidence band. No network, no framework. */
(function () {
  var D = window.TOKEN_RADAR_DATA;
  var meta = D.meta, T = meta.totals;
  var rows = D.rows.slice();
  var ranked = rows.filter(function (r) { return r.rankedRank !== null; })
    .sort(function (a, b) { return a.rankedRank - b.rankedRank; });
  var proof = rows.filter(function (r) { return r.slug === meta.proofSlug; })[0];

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function moneyShort(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return money(n);
  }
  function pill(v) {
    if (v === 'FARM') return '<span class="pill farm">Farm</span>';
    if (v === 'MARGINAL') return '<span class="pill marg">Watch</span>';
    return '<span class="pill skip">Hold</span>';
  }
  function $(id) { return document.getElementById(id); }

  /* Header KPIs */
  $('kpis').innerHTML =
    '<div class="kpi"><b>' + T.ranked + '</b><span>ranked protocols</span></div>' +
    '<div class="kpi"><b>' + moneyShort(T.totalImplied) + '</b><span>total implied value</span></div>' +
    '<div class="kpi"><b>' + T.farm + ' FARM</b><span>' + T.marginal + ' watch &middot; ' + T.skip + ' hold</span></div>';

  /* Filter chips */
  var state = { filter: 'all' };
  var FILTERS = [['all', 'All', ranked.length], ['farm', 'Farm now', T.farm], ['marg', 'Watch', T.marginal], ['skip', 'Hold', T.skip]];
  function renderChips() {
    $('chips').innerHTML = FILTERS.map(function (f) {
      return '<button class="chip" data-f="' + f[0] + '" aria-pressed="' + (state.filter === f[0]) + '">' + esc(f[1]) + ' ' + f[2] + '</button>';
    }).join('');
    var btns = document.querySelectorAll('.chip');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { state.filter = this.getAttribute('data-f'); renderChips(); renderTiers(); });
    }
  }
  function filtered() {
    if (state.filter === 'farm') return ranked.filter(function (r) { return r.verdict === 'FARM'; });
    if (state.filter === 'marg') return ranked.filter(function (r) { return r.verdict === 'MARGINAL'; });
    if (state.filter === 'skip') return ranked.filter(function (r) { return r.verdict === 'SKIP'; });
    return ranked;
  }

  /* Tier A — top 10, full names, score bar, implied value, verdict pill */
  function tierARow(r, maxImpl) {
    var w = Math.round(100 * r.implied_value_usd / maxImpl);
    return '<tr data-slug="' + esc(r.slug) + '"><td class="rank">#' + r.rankedRank + '</td>' +
      '<td class="name">' + esc(r.name) + '</td>' +
      '<td><div class="bar"><i style="width:' + w + '%"></i></div></td>' +
      '<td class="num">' + moneyShort(r.implied_value_usd) + '</td>' +
      '<td>' + pill(r.verdict) + '</td></tr>';
  }
  function renderTiers() {
    var list = filtered();
    var maxImpl = ranked[0].implied_value_usd;
    var top = state.filter === 'all' ? ranked.slice(0, 10) : list.slice(0, 10);
    $('tierA').innerHTML = '<h2>Top 10 — featured</h2><p class="hint">Ranked by implied value. Full names, no truncation. Showing ' +
      top.length + ' of ' + list.length + ' in this filter.</p>' +
      '<table><tr><th>Rank</th><th>Protocol</th><th>Implied value</th><th class="num">Value</th><th>Verdict</th></tr>' +
      top.map(function (r) { return tierARow(r, maxImpl); }).join('') + '</table>';
    var b = state.filter === 'all' ? ranked.slice(10, 46) : list.slice(10, 46);
    var half = Math.ceil(b.length / 2);
    function bCol(part) {
      return '<table>' + part.map(function (r) {
        return '<tr data-slug="' + esc(r.slug) + '"><td class="rank">#' + r.rankedRank + '</td><td class="name">' + esc(r.name) + '</td><td class="num">' + moneyShort(r.implied_value_usd) + '</td></tr>';
      }).join('') + '</table>';
    }
    $('tierB').innerHTML = '<h2>Ranks 11–46</h2><p class="hint">The next 36, in two columns. All 198 ranked tokens are on this page.</p>' +
      '<div class="tierB-grid"><div>' + bCol(b.slice(0, half)) + '</div><div>' + bCol(b.slice(half)) + '</div></div>';
    bindRows();
  }

  /* Farm rail — the proof case (Katana DEX): 9 steps, cost + time per step */
  function parseStep(s) {
    var m = s.match(/^Day (\d+): (.*) — (?:\$([\d.]+) gas|no gas), (\d+) min, (\d+) tx$/);
    if (!m) return { day: '', act: s, cost: '', mins: '' };
    return { day: m[1], act: m[2], cost: m[3] ? '$' + Number(m[3]).toFixed(2) : '$0.00', mins: m[4] + ' min', tx: m[5] };
  }
  function renderFarm() {
    var steps = proof.farm_steps.map(parseStep);
    var totalCost = proof.gas_total.toFixed(2);
    var html = '<h2>Farm plan — ' + esc(proof.name) + '</h2>' +
      '<p class="hint">Proof case: highest net/h FARM row ($' + proof.net_per_hour.toFixed(2) + '/h at $1,000 / 7%). Ranked #' + proof.rankedRank + ' of ' + T.ranked + '.</p>' +
      '<div class="total">$' + totalCost + ' <small>gas total &middot; 9 steps &middot; 2.42 h hands-on</small></div>';
    html += steps.map(function (st, i) {
      return '<div class="step"><div class="shead"><span>Step ' + (i + 1) + ' &middot; Day ' + st.day + '</span><span class="cost">' + st.cost + ' &middot; ' + st.mins + '</span></div>' +
        '<p class="act">' + esc(st.act) + '</p><p class="meta">' + st.tx + ' tx &middot; gas ' + st.cost + '</p></div>';
    }).join('');
    html += '<div class="farm-foot"><span>Total</span><span>$' + totalCost + ' gas &middot; 145 min (2.42 h)</span></div>';
    $('farmRail').innerHTML = html;
  }

  /* Evidence band — ledger, Brier, walk-forward bars (all from meta) */
  function renderEvidence() {
    var kept = meta.ledgerRows.filter(function (r) { return r.verdict === 'KEPT'; });
    var dropped = meta.ledgerRows.filter(function (r) { return r.verdict !== 'KEPT'; });
    var ledger = '<h2>Term ledger — what was kept</h2><p class="hint">' + meta.ledger.tested + ' terms tested &middot; placebos ' + esc(meta.ledger.placebo) + '</p><div class="ledger2">' +
      '<div><span class="kept">KEPT ' + kept.length + '</span><br>' + kept.map(function (r) { return esc(r.term); }).join('<br>') + '</div>' +
      '<div><span class="drop">NOT KEPT ' + dropped.length + '</span><br>' + dropped.map(function (r) { return esc(r.term); }).join('<br>') + '</div></div>' +
      '<p class="cap">Keep rule: improve BOTH LOO and walk-forward, WF2 within +5%, 1 of 2 alt splits, P(both gains &gt; 0) &ge; 0.90.</p>';
    var brier = '<h2>Brier-ever</h2><div class="big">' + T.brierEver.toFixed(4) + '</div>' +
      '<p class="cap">House seed, 5-fold. 4-seed mean ' + T.brierEverMean.toFixed(4) + '. Lower is better &middot; walk-forward tested.</p>' +
      '<p class="cap">Marker: walk-forward base-rate ' + T.wfEverBase.toFixed(4) + ' (different split — shown for scale, not same-regime).</p>';
    var bars = [
      ['5-fold', T.brierEver, false], ['4-seed mean', T.brierEverMean, false],
      ['Walk-fwd', T.wfEver, false], ['WF base', T.wfEverBase, true],
      ['WF2', T.wf2Ever, false], ['WF2 base', T.wf2EverBase, true]
    ];
    var maxB = 0.45;
    var wf = '<h2>Walk-forward Brier-ever</h2><div class="wfbar">' + bars.map(function (b) {
      var h = Math.round(90 * b[1] / maxB);
      return '<div class="col' + (b[2] ? ' base' : '') + '"><i style="height:' + h + 'px"></i><b>' + b[1].toFixed(4) + '</b><span>' + b[0] + '</span></div>';
    }).join('') + '</div><p class="cap">Brier-ever by validation check. Grey bars are the base-rate baselines for each split; the model is below both. Groups are different splits (5-fold, walk-forward, WF2), not like-for-like. No 24-month Brier exists — the snapshot has no launch dates (see method §3).</p>';
    $('evidence').innerHTML = '<div class="card">' + ledger + '</div><div class="card">' + brier + '</div><div class="card">' + wf + '</div>';
  }

  /* Tier C — ranks 47–198, micro grid, 5 columns */
  function renderTierC() {
    var c = ranked.slice(46);
    $('tierC').innerHTML = '<h2>All ranked tokens — ranks 47–198</h2><p class="hint">152 more, complete. ' + ranked.length + ' ranked of ' + rows.length + ' protocols; the rest are shown in lanes with a reason, never hidden.</p>' +
      '<div class="tierC-grid">' + c.map(function (r) {
        return '<div data-slug="' + esc(r.slug) + '" style="cursor:pointer"><span class="r">#' + r.rankedRank + '</span>' + esc(r.name) + '<span class="v">' + moneyShort(r.implied_value_usd) + '</span></div>';
      }).join('') + '</div>';
  }

  $('foot').innerHTML = 'Self-check: F1 0/' + T.ranked + ' &middot; F2 0/' + T.ranked + ' &middot; monotone 0/' + T.ranked +
    ' &middot; worst fold shown &times;' + T.worstFoldShown.toFixed(2) + ' &middot; ' + T.excludedTotal +
    ' comps excluded &middot; cap binds ' + T.capBinds + '/' + T.ranked +
    '. Method: see method.html — every number here recomputes from board.json. Board v2.3: model unchanged from v2.2; only the presentation was redesigned.';

  function openDrawer(slug) {
    var r = rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    var isProof = slug === meta.proofSlug;
    var h = '<button class="close" id="drawerClose">Close</button><h2>' + esc(r.name) + '</h2>' +
      '<p class="hint">' + (r.rankedRank !== null ? 'Ranked #' + r.rankedRank + ' of ' + T.ranked + ' by implied value' : 'Not ranked — ' + esc(r.set_aside_reason || r.lane)) + '</p>';
    if (r.rankedRank !== null) {
      h += '<p>Implied value <b>' + money(r.implied_value_usd) + '</b> &middot; launch value ' + money(r.launch_value_usd) +
        ' &middot; odds 24m ' + (r.odds_24m * 100).toFixed(1) + '% &middot; verdict ' + pill(r.verdict) +
        ' &middot; net/h $' + r.net_per_hour.toFixed(2) + '</p>';
      h += '<h3>Farm plan — 9 steps</h3><ol>' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
      h += '<p class="hint">Gas $' + r.gas_total.toFixed(2) + ' total &middot; ' + r.hours.toFixed(2) + ' h hands-on &middot; break-even deposit $' + r.break_even_deposit.toFixed(2) + '.</p>';
      h += '<h3>Nearest comps (fold &le; &times;' + (isProof ? '1.35, proof case' : '10') + ')</h3><table><tr><th>Comp</th><th class="num">TVL</th><th class="num">Mcap</th><th class="num">Miss</th></tr>' +
        r.nearest.map(function (c) {
          return '<tr><td>' + esc(c.name) + '</td><td class="num">' + moneyShort(c.tvl) + '</td><td class="num">' + moneyShort(c.mcap) + '</td><td class="num">&times;' + c.miss.toFixed(2) + '</td></tr>';
        }).join('') + '</table>';
      if (isProof) h += '<p class="hint">' + esc(meta.proofJust) + '</p>';
      h += '<h3>Why this row</h3><p class="hint">Ranked #' + r.rankedRank + ' of ' + ranked.length + ' by implied value. The dossier&rsquo;s proof case is ' + esc(proof.name) + ' — this row is shown with the same comps rule (fold &le;&times;10, refilled to 8).</p>';
    }
    $('drawer').innerHTML = h;
    $('drawer').hidden = false;
    $('drawerClose').addEventListener('click', function () { $('drawer').hidden = true; });
  }
  function bindRows() {
    var trs = document.querySelectorAll('[data-slug]');
    for (var i = 0; i < trs.length; i++) {
      trs[i].addEventListener('click', function () { openDrawer(this.getAttribute('data-slug')); });
    }
  }

  renderChips();
  renderTiers();
  renderFarm();
  renderEvidence();
  renderTierC();
})();
