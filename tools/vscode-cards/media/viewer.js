(() => {
  const vscode = acquireVsCodeApi();
  const $ = id => document.getElementById(id);
  const state = {
    summary: null,
    facets: null,
    rows: [],
    total: 0,
    page: 0,
    pageSize: Number(document.body.dataset.pageSize) || 100,
    q: '',
    pool: 'all',
    merit: 'all',
    female: 'all',
    country: 'all',
    region: 'all',
    occupation: 'all',
    dynasty: 'all',
    sort: 'seq',
    dir: 'asc',
    selectedSeq: null,
    detail: null,
    metadata: null,
    requestId: 0,
    detailRequestId: 0,
    metadataRequestId: 0,
    elapsed: 0,
  };
  let searchTimer = 0;
  let copyTimer = 0;

  const esc = value => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const fmt = value => Number(value ?? 0).toLocaleString('zh-CN');

  function post(type, payload = {}) {
    vscode.postMessage({ type, ...payload });
  }

  function params() {
    return {
      q: state.q,
      pool: state.pool,
      merit: state.merit,
      female: state.female,
      country: state.country,
      region: state.region,
      occupation: state.occupation,
      dynasty: state.dynasty,
      sort: state.sort,
      dir: state.dir,
      offset: state.page * state.pageSize,
      limit: state.pageSize,
    };
  }

  function requestQuery(resetPage = false) {
    if (resetPage) state.page = 0;
    const requestId = ++state.requestId;
    $('stats').textContent = '正在筛选…';
    post('query', { requestId, params: params() });
  }

  function requestDetail(seq) {
    const requestId = ++state.detailRequestId;
    post('detail', { requestId, seq });
  }

  function requestMetadata() {
    const requestId = ++state.metadataRequestId;
    post('metadata', { requestId });
  }

  function fillSelect(select, values, current) {
    const keep = current ?? select.value;
    select.replaceChildren(new Option('全部', 'all'));
    for (const value of values) select.add(new Option(value, value));
    select.value = values.includes(keep) || keep === 'all' ? keep : 'all';
  }

  function applyFacets() {
    if (!state.facets) return;
    fillSelect($('country'), state.facets.countries ?? [], state.country);
    fillSelect($('region'), state.facets.regions ?? [], state.region);
    fillSelect($('occupation'), state.facets.occupations ?? [], state.occupation);
    fillSelect($('dynasty'), state.facets.dynasties ?? [], state.dynasty);
  }

  function renderSummary() {
    if (!state.summary) return;
    const s = state.summary;
    $('summary').textContent =
      `共 ${fmt(s.total)} 张卡片 · 精选 ${fmt(s.curated)} · 手写 ${fmt(s.extras)} · CBDB ${fmt(s.cbdb)} · 维基 ${fmt(s.wiki)}`;
  }

  function renderStats() {
    const start = state.total ? state.page * state.pageSize + 1 : 0;
    const end = Math.min(state.total, (state.page + 1) * state.pageSize);
    const parts = [
      `筛选结果 ${fmt(state.total)} 张`,
      `显示 ${fmt(start)}–${fmt(end)}`,
      `耗时 ${state.elapsed} ms`,
    ];
    $('stats').textContent = parts.join(' · ');
  }

  function pageLabel() {
    const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
    const number = state.total ? state.page + 1 : 0;
    return `第 ${number} / ${pages} 页`;
  }

  function syncPager() {
    const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
    const hasPrev = state.page > 0;
    const hasNext = state.page + 1 < pages;
    for (const id of ['prevTop', 'prevBottom']) $(id).disabled = !hasPrev;
    for (const id of ['nextTop', 'nextBottom']) $(id).disabled = !hasNext;
    $('pageLabelTop').textContent = pageLabel();
    $('pageLabelBottom').textContent = pageLabel();
  }

  function syncSortHeaders() {
    for (const th of document.querySelectorAll('thead th[data-sort]')) {
      th.classList.toggle('sorted-asc', th.dataset.sort === state.sort && state.dir === 'asc');
      th.classList.toggle('sorted-desc', th.dataset.sort === state.sort && state.dir === 'desc');
    }
  }

  function sourceBadge(row) {
    return `<span class="badge ${esc(row.source)}">${esc(row.sourceLabel)}</span>`;
  }

  function renderRows() {
    const body = $('rows');
    body.replaceChildren();
    for (const row of state.rows) {
      const tr = document.createElement('tr');
      tr.dataset.seq = String(row.seq);
      if (row.seq === state.selectedSeq) tr.classList.add('selected');
      tr.innerHTML = `
        <td class="col-seq">${fmt(row.seq)}</td>
        <td class="col-name" title="${esc(row.name)}">${esc(row.name)}</td>
        <td class="col-title" title="${esc(row.title)}">${esc(row.title)}</td>
        <td class="col-life">${esc(row.life)}</td>
        <td class="col-dynasty">${esc(row.dynasty || '—')}</td>
        <td class="col-country">${esc(row.country)}</td>
        <td class="col-region" title="${esc(row.region)}">${esc(row.region)}</td>
        <td class="col-job" title="${esc(row.occupation)}">${esc(row.occupation)}</td>
        <td class="col-merit">${row.merit === null || row.merit === undefined ? '—' : esc(row.merit)}</td>
        <td class="col-source">${sourceBadge(row)}</td>`;
      tr.addEventListener('click', () => selectRow(row.seq));
      body.append(tr);
    }
    $('empty').hidden = state.rows.length !== 0;
    renderStats();
    syncPager();
    syncSortHeaders();
  }

  function selectRow(seq) {
    state.selectedSeq = seq;
    for (const tr of document.querySelectorAll('#rows tr')) {
      tr.classList.toggle('selected', Number(tr.dataset.seq) === seq);
    }
    $('detail').hidden = false;
    $('content').classList.add('detail-open');
    $('copyRowButton').disabled = true;
    $('detailName').textContent = '正在读取…';
    $('detailMeta').textContent = '';
    $('detailFields').replaceChildren();
    $('detailTalents').replaceChildren();
    $('detailProfile').replaceChildren();
    $('detailRaw').textContent = '';
    requestDetail(seq);
  }

  // CBDB and Wikipedia are rendered as two separate blocks with their own
  // fields, links and attribution.
  function renderProfile(profile) {
    const host = $('detailProfile');
    host.replaceChildren();
    if (!profile) return;
    for (const key of ['cbdb', 'wiki']) {
      const block = profile[key];
      if (!block) continue;
      const section = document.createElement('section');
      section.className = `profile-block ${key}`;
      const heading = document.createElement('h3');
      heading.textContent = block.title;
      section.append(heading);
      if (block.fields?.length) {
        const dl = document.createElement('dl');
        dl.className = 'profile-fields';
        for (const [label, value] of block.fields) {
          const dt = document.createElement('dt');
          dt.textContent = label;
          const dd = document.createElement('dd');
          dd.textContent = value;
          dl.append(dt, dd);
        }
        section.append(dl);
      }
      if (block.description) {
        const text = document.createElement('p');
        text.className = 'profile-desc';
        text.lang = 'en';
        text.textContent = block.description;
        section.append(text);
      }
      if (block.note) {
        const details = document.createElement('details');
        details.className = 'profile-note';
        const summary = document.createElement('summary');
        summary.textContent = `备注 (${block.note.length})`;
        const body = document.createElement('p');
        body.textContent = block.note;
        details.append(summary, body);
        section.append(details);
      }
      if (block.links?.length) {
        const links = document.createElement('p');
        links.className = 'profile-links';
        for (const link of block.links) {
          const anchor = document.createElement('a');
          anchor.href = '#';
          anchor.dataset.url = link.url;
          anchor.textContent = link.label;
          links.append(anchor);
        }
        section.append(links);
      }
      const source = document.createElement('p');
      source.className = 'profile-src';
      source.textContent = block.attribution;
      section.append(source);
      host.append(section);
    }
  }

  function renderDetail(detail) {
    if (!detail) return;
    state.detail = detail;
    $('detailName').textContent = detail.fields.find(field => field[0] === '姓名')?.[1] ?? '—';
    $('detailMeta').textContent = `#${detail.seq} · ${detail.sourceLabel} · ID ${detail.raw.id}`;
    const fields = $('detailFields');
    fields.replaceChildren();
    for (const [label, value] of detail.fields) {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      fields.append(dt, dd);
    }
    const talents = $('detailTalents');
    talents.replaceChildren();
    if (!detail.talents.length) {
      const span = document.createElement('span');
      span.className = 'muted';
      span.textContent = '无';
      talents.append(span);
    } else {
      for (const talent of detail.talents) {
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.textContent = `#${talent.ability} · rank ${talent.rank} · T${talent.tier}`;
        talents.append(chip);
      }
    }
    $('detailRaw').textContent = JSON.stringify(detail.raw, null, 2);
    renderProfile(detail.profile);
    $('copyRowButton').disabled = false;
  }

  function copyText(text, button) {
    post('copy', { text });
    if (!button) return;
    const original = button.textContent;
    button.textContent = '已复制';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { button.textContent = original; }, 1400);
  }

  function renderMetadata(metadata) {
    state.metadata = metadata;
    const s = metadata.summary ?? {};
    const cards = [
      ['总卡片', s.total],
      ['精选', s.curated],
      ['手写', s.extras],
      ['CBDB', s.cbdb],
      ['维基', s.wiki],
      ['格式版本', s.version],
    ];
    const summary = cards.map(([label, value]) =>
      `<div class="summary-card"><strong>${fmt(value)}</strong><span>${esc(label)}</span></div>`).join('');
    const sources = (s.sources ?? []).map(source =>
      `<li><span><strong>${esc(source.name)}</strong><br><a href="#" data-url="${esc(source.url)}">${esc(source.url)}</a></span><span>${esc(source.license)}</span></li>`).join('');
    const counts = s.docCounts
      ? `<pre>${esc(JSON.stringify(s.docCounts, null, 2))}</pre>`
      : '<p class="muted">DOC0 中没有 counts。</p>';
    const profiles = metadata.doc?.profileSources;
    const profileList = profiles
      ? Object.entries(profiles).filter(([, value]) => value).map(([key, value]) =>
        `<li><span><strong>${esc(key)}</strong><br>${esc(value.file ?? '')} · ${esc(value.section ?? '')}</span><span>${fmt(value.count)} 行</span></li>`).join('')
      : '';
    $('modalBody').innerHTML = `
      <h3>概览</h3>
      <div class="summary-grid">${summary}</div>
      <h3>数据来源与许可</h3>
      ${sources ? `<ul class="source-list">${sources}</ul>` : '<p class="muted">未找到来源信息。</p>'}
      ${profileList ? `<h3>来源档案</h3><ul class="source-list">${profileList}</ul>` : ''}
      <h3>DOC0 counts</h3>
      ${counts}
      <h3>DOC0 全文</h3>
      <pre>${esc(JSON.stringify(metadata.doc, null, 2))}</pre>`;
    $('modal').hidden = false;
  }

  function closeModal() {
    $('modal').hidden = true;
  }

  function resetFilters() {
    state.q = '';
    state.pool = 'all';
    state.merit = 'all';
    state.female = 'all';
    state.country = 'all';
    state.region = 'all';
    state.occupation = 'all';
    state.dynasty = 'all';
    $('search').value = '';
    $('pool').value = 'all';
    $('merit').value = 'all';
    $('female').value = 'all';
    $('country').value = 'all';
    $('region').value = 'all';
    $('occupation').value = 'all';
    $('dynasty').value = 'all';
    requestQuery(true);
  }

  function bindEvents() {
    $('search').addEventListener('input', event => {
      clearTimeout(searchTimer);
      const value = event.target.value;
      searchTimer = setTimeout(() => {
        state.q = value;
        requestQuery(true);
      }, 220);
    });

    for (const [id, key] of [
      ['pool', 'pool'],
      ['merit', 'merit'],
      ['female', 'female'],
      ['country', 'country'],
      ['region', 'region'],
      ['occupation', 'occupation'],
      ['dynasty', 'dynasty'],
    ]) {
      $(id).addEventListener('change', event => {
        state[key] = event.target.value;
        requestQuery(true);
      });
    }

    $('pageSize').addEventListener('change', event => {
      state.pageSize = Number(event.target.value) || 100;
      requestQuery(true);
    });

    for (const id of ['prevTop', 'prevBottom']) {
      $(id).addEventListener('click', () => {
        if (state.page <= 0) return;
        state.page--;
        requestQuery();
      });
    }
    for (const id of ['nextTop', 'nextBottom']) {
      $(id).addEventListener('click', () => {
        if ((state.page + 1) * state.pageSize >= state.total) return;
        state.page++;
        requestQuery();
      });
    }

    $('resetButton').addEventListener('click', resetFilters);

    for (const th of document.querySelectorAll('thead th[data-sort]')) {
      th.addEventListener('click', () => {
        const sort = th.dataset.sort;
        if (state.sort === sort) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
        else {
          state.sort = sort;
          state.dir = 'asc';
        }
        requestQuery(true);
      });
    }

    $('closeDetail').addEventListener('click', () => {
      $('detail').hidden = true;
      $('content').classList.remove('detail-open');
      state.selectedSeq = null;
      for (const tr of document.querySelectorAll('#rows tr')) tr.classList.remove('selected');
    });

    $('copyRowButton').addEventListener('click', event => {
      if (state.detail) copyText(JSON.stringify(state.detail.raw, null, 2), event.currentTarget);
    });
    $('copyDetailButton').addEventListener('click', event => {
      if (state.detail) copyText(JSON.stringify(state.detail.raw, null, 2), event.currentTarget);
    });

    $('metadataButton').addEventListener('click', requestMetadata);
    $('closeModal').addEventListener('click', closeModal);
    $('modal').addEventListener('click', event => {
      if (event.target === $('modal')) closeModal();
    });
    $('modalBody').addEventListener('click', event => {
      const link = event.target.closest('a[data-url]');
      if (!link) return;
      event.preventDefault();
      post('openUrl', { url: link.dataset.url });
    });
    $('detailProfile').addEventListener('click', event => {
      const link = event.target.closest('a[data-url]');
      if (!link) return;
      event.preventDefault();
      post('openUrl', { url: link.dataset.url });
    });

    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (!$('modal').hidden) closeModal();
        else if (!$('detail').hidden) $('closeDetail').click();
        return;
      }
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (!state.rows.length) return;
      event.preventDefault();
      let index = state.rows.findIndex(row => row.seq === state.selectedSeq);
      if (index < 0) index = state.dir === 'asc' ? -1 : state.rows.length;
      index += event.key === 'ArrowDown' ? 1 : -1;
      index = Math.max(0, Math.min(state.rows.length - 1, index));
      selectRow(state.rows[index].seq);
    });
  }

  window.addEventListener('message', event => {
    const message = event.data ?? {};
    if (message.type === 'init') {
      state.summary = message.summary;
      state.facets = message.facets;
      if (message.pageSize) {
        state.pageSize = Number(message.pageSize) || state.pageSize;
        $('pageSize').value = String(state.pageSize);
      }
      renderSummary();
      applyFacets();
      requestQuery(true);
      return;
    }
    if (message.type === 'queryResult') {
      if (message.requestId !== state.requestId) return;
      state.rows = message.rows ?? [];
      state.total = message.total ?? 0;
      state.elapsed = message.elapsed ?? 0;
      const pages = Math.max(1, Math.ceil(state.total / state.pageSize));
      if (state.page >= pages) {
        state.page = pages - 1;
        requestQuery();
        return;
      }
      renderRows();
      return;
    }
    if (message.type === 'detailResult') {
      if (message.requestId !== state.detailRequestId) return;
      renderDetail(message.detail);
      return;
    }
    if (message.type === 'metadataResult') {
      if (message.requestId !== state.metadataRequestId) return;
      renderMetadata(message.metadata);
      return;
    }
    if (message.type === 'error') {
      $('stats').textContent = `读取失败：${message.message}`;
    }
  });

  bindEvents();
  post('ready');
})();
