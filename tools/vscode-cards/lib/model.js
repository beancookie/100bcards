'use strict';

const SOURCE_LABELS = {
  curated: '精选',
  extras: '手写',
  cbdb: 'CBDB',
  wiki: '维基',
};

const CATEGORY_LABELS = [
  '科学家',
  '哲学家',
  '国家或政府首脑',
  '将领',
  '大臣',
  '宗教人物',
  '其他历史名人',
];

const COLLATOR = new Intl.Collator('zh-Hans-CN', { numeric: true, sensitivity: 'base' });

function pad2(value) {
  return String(value).padStart(2, '0');
}

function monthText(month) {
  if (month === null || month === undefined) return '—';
  const year = Math.floor(month / 12);
  return `${year}-${pad2(month - year * 12 + 1)}`;
}

function yearText(month) {
  return month === null || month === undefined ? '—' : String(Math.floor(month / 12));
}

function lifeText(birthMonth, deathMonth) {
  const birth = yearText(birthMonth);
  const death = yearText(deathMonth);
  if (birth === '—' && death === '—') return '—';
  return `${birth}–${death}`;
}

function normalize(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase();
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

class CardsModel {
  constructor(pack) {
    this.pack = pack;
    this.total = pack.total;
    this.world = pack.worldCount;
    this.cbdb = pack.cbdbCount;
    this.wiki = pack.wikiCount;
    this.doc = null;
    try {
      this.doc = pack.doc();
    } catch {
      this.doc = null;
    }
    this.extras = Number(this.doc?.counts?.extras) || 0;
    this.curated = Math.max(0, this.world - this.extras);
    this._meta = null;
    this._text = null;
    this._facets = null;
  }

  sourceOf(seq) {
    if (seq < this.curated) return 'curated';
    if (seq < this.world) return 'extras';
    if (seq < this.world + this.cbdb) return 'cbdb';
    return 'wiki';
  }

  meta() {
    if (this._meta) return this._meta;
    const meta = new Array(this.total);
    for (let seq = 0; seq < this.total; seq++) {
      const row = this.pack.rowAt(seq);
      const cbdb = this.pack.cbdbProfile?.(seq) ?? null;
      meta[seq] = {
        seq,
        id: row[0],
        name: row[1] ?? '',
        title: row[3] ?? '',
        birth: row[4],
        death: row[7],
        country: row[11] ?? '',
        region: row[10] ?? '',
        occupation: row[22] ?? '',
        merit: row[21] ?? null,
        female: Boolean(row[12]),
        source: this.sourceOf(seq),
        // Dynasty is a CBDB-only field; it never comes from the card row.
        dynasty: cbdb?.dynasty ?? '',
      };
    }
    this._meta = meta;
    return meta;
  }

  textAt(seq) {
    if (!this._text) this._text = new Array(this.total);
    const cached = this._text[seq];
    if (cached !== undefined) return cached;
    const row = this.pack.rowAt(seq);
    const parts = [
      row[1],
      row[3],
      row[9],
      row[10],
      row[11],
      row[14],
      row[16],
      row[20],
      row[22],
      String(row[0] ?? ''),
    ];
    const cbdb = this.pack.cbdbProfile?.(seq);
    if (cbdb) {
      parts.push(cbdb.dynasty, cbdb.zi, cbdb.hao, cbdb.shi, cbdb.exam?.kind, cbdb.exam?.rank, cbdb.note);
    }
    const wiki = this.pack.wikiProfile?.(seq);
    if (wiki) parts.push(wiki.birthName, wiki.nativeName, wiki.description);
    const text = normalize(parts.filter(Boolean).join(' '));
    this._text[seq] = text;
    return text;
  }

  facets() {
    if (this._facets) return this._facets;
    const countries = new Set();
    const regions = new Set();
    const occupations = new Set();
    const dynasties = new Set();
    for (const item of this.meta()) {
      if (item.country) countries.add(item.country);
      if (item.region) regions.add(item.region);
      if (item.occupation) occupations.add(item.occupation);
      if (item.dynasty) dynasties.add(item.dynasty);
    }
    const sorted = values => [...values].sort(COLLATOR.compare);
    this._facets = {
      countries: sorted(countries),
      regions: sorted(regions),
      occupations: sorted(occupations),
      dynasties: sorted(dynasties),
    };
    return this._facets;
  }

  summary() {
    const doc = this.doc ?? {};
    return {
      version: this.pack.meta?.version ?? null,
      flags: this.pack.meta?.flags ?? 0,
      sectionCount: this.pack.meta?.sectionCount ?? null,
      total: this.total,
      world: this.world,
      curated: this.curated,
      extras: this.extras,
      cbdb: this.cbdb,
      wiki: this.wiki,
      docCounts: doc.counts ?? null,
      sources: doc.sources ?? [],
      wikiSelection: doc.wikiSelection ?? null,
    };
  }

  query(options = {}) {
    const started = Date.now();
    const q = normalize(options.q).trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const pool = options.pool && options.pool !== 'all' ? String(options.pool) : '';
    const merit = options.merit !== undefined && options.merit !== null && options.merit !== 'all'
      ? String(options.merit)
      : '';
    const female = options.female && options.female !== 'all' ? String(options.female) : '';
    const country = options.country && options.country !== 'all' ? String(options.country) : '';
    const region = options.region && options.region !== 'all' ? String(options.region) : '';
    const occupation = options.occupation && options.occupation !== 'all' ? String(options.occupation) : '';
    const dynasty = options.dynasty && options.dynasty !== 'all' ? String(options.dynasty) : '';
    const sort = ['seq', 'name', 'id', 'birth', 'merit', 'country', 'dynasty'].includes(options.sort)
      ? options.sort
      : 'seq';
    const dir = options.dir === 'desc' ? -1 : 1;
    const limit = Math.max(1, Math.min(500, Number(options.limit) || 100));
    const offset = Math.max(0, Number(options.offset) || 0);

    const meta = this.meta();
    const matches = [];
    for (let seq = 0; seq < this.total; seq++) {
      const item = meta[seq];
      if (pool && item.source !== pool) continue;
      if (merit && String(item.merit ?? '') !== merit) continue;
      if (female && String(item.female ? 'female' : 'male') !== female) continue;
      if (country && item.country !== country) continue;
      if (region && item.region !== region) continue;
      if (occupation && item.occupation !== occupation) continue;
      if (dynasty && item.dynasty !== dynasty) continue;
      if (terms.length) {
        const text = this.textAt(seq);
        if (!terms.every(term => text.includes(term))) continue;
      }
      matches.push(seq);
    }

    if (sort !== 'seq') {
      const key = item => {
        if (sort === 'name') return item.name;
        if (sort === 'id') return item.id;
        if (sort === 'birth') return isNumber(item.birth) ? item.birth : Number.NEGATIVE_INFINITY;
        if (sort === 'merit') return item.merit ?? Number.POSITIVE_INFINITY;
        if (sort === 'dynasty') return item.dynasty;
        return item.country;
      };
      matches.sort((a, b) => {
        const left = key(meta[a]);
        const right = key(meta[b]);
        let order;
        if (typeof left === 'number' && typeof right === 'number') order = left - right;
        else order = COLLATOR.compare(String(left), String(right));
        return order === 0 ? a - b : order * dir;
      });
    } else if (dir < 0) {
      matches.reverse();
    }

    const rows = matches.slice(offset, offset + limit).map(seq => {
      const item = meta[seq];
      return {
        seq,
        id: item.id,
        name: item.name,
        title: item.title,
        life: lifeText(item.birth, item.death),
        country: item.country,
        region: item.region,
        occupation: item.occupation,
        merit: item.merit,
        female: item.female,
        source: item.source,
        dynasty: item.dynasty,
        sourceLabel: SOURCE_LABELS[item.source] ?? item.source,
      };
    });

    return {
      total: matches.length,
      offset,
      limit,
      rows,
      elapsed: Date.now() - started,
      hasMore: offset + rows.length < matches.length,
    };
  }

  detail(seq) {
    if (!Number.isInteger(seq) || seq < 0 || seq >= this.total) return null;
    const row = this.pack.rowAt(seq);
    const source = this.sourceOf(seq);
    const female = Boolean(row[12]);
    const categoryIndex = row[2];
    const fields = [
      ['序号', String(seq)],
      ['人物 ID', String(row[0])],
      ['姓名', row[1] ?? '—'],
      ['繁体名', row[20] ?? '—'],
      ['原名', row[16] ?? '—'],
      ['称号 / 身份', row[3] ?? '—'],
      ['类别', categoryIndex === undefined ? '—' : `${categoryIndex} · ${CATEGORY_LABELS[categoryIndex] ?? '未知'}`],
      ['性别', female ? '女' : '男'],
      ['资料等级', row[21] === undefined ? '—' : String(row[21])],
      ['出生', monthText(row[4])],
      ['出生年', yearText(row[4])],
      ['逝世', monthText(row[7])],
      ['逝世年', yearText(row[7])],
      ['出生地', row[9] ?? '—'],
      ['地区', row[10] ?? '—'],
      ['国家 / 地区代码', row[11] ?? '—'],
      ['职业', row[22] ?? '—'],
      ['Wikidata', row[14] ?? '—'],
      ['美貌估值', row[17] === undefined || row[17] === null ? '—' : String(row[17])],
      ['幸福估值', row[18] === undefined || row[18] === null ? '—' : String(row[18])],
      ['出生日', row[6] === undefined ? '—' : String(row[6])],
      ['逝世日', row[19] === undefined || row[19] === null ? '—' : String(row[19])],
      ['出生精度', row[5] === undefined ? '—' : String(row[5])],
      ['逝世精度', row[8] === undefined ? '—' : String(row[8])],
      ['来源', `${SOURCE_LABELS[source] ?? source}（#${seq}）`],
    ];
    const talents = Array.isArray(row[15])
      ? row[15].map(([ability, rank, tier], index) => ({ index, ability, rank, tier }))
      : [];
    const raw = {
      seq,
      source,
      id: row[0],
      name: row[1],
      categoryIndex: row[2],
      title: row[3],
      birthMonth: row[4],
      birthDetail: row[5],
      birthDay: row[6],
      deathMonth: row[7],
      deathDetail: row[8],
      place: row[9],
      region: row[10],
      country: row[11],
      female: row[12],
      qid: row[14],
      talents: row[15],
      originalName: row[16],
      looks: row[17],
      happy: row[18],
      deathDay: row[19],
      nameHant: row[20],
      merit: row[21],
      occupation: row[22],
    };
    const cbdb = this.pack.cbdbProfile?.(seq) ?? null;
    const wiki = this.pack.wikiProfile?.(seq) ?? null;
    const profile = {
      cbdb: cbdb ? {
        title: 'CBDB 人物档案',
        attribution: 'China Biographical Database (CBDB) · CC BY-NC-SA 4.0',
        fields: [
          ['朝代', cbdb.dynasty || null],
          ['享年', cbdb.age ? `${cbdb.age} 岁` : null],
          ['字', cbdb.zi || null],
          ['号', cbdb.hao || null],
          ['谥号', cbdb.shi || null],
          ['科举', cbdb.exam ? [cbdb.exam.kind, cbdb.exam.year ? String(cbdb.exam.year) : null, cbdb.exam.rank].filter(Boolean).join(' · ') : null],
          ['坐标', cbdb.coords ? `${cbdb.coords[0].toFixed(5)}, ${cbdb.coords[1].toFixed(5)}` : null],
        ].filter(([, value]) => value !== null && value !== undefined && value !== ''),
        links: (cbdb.links ?? []).map(link => ({
          ...link,
          label: link.kind === 'ctext' ? 'Chinese Text Project' : link.kind === 'ihp' ? 'Academia Sinica IHP' : link.kind,
        })),
        note: cbdb.note || null,
      } : null,
      wiki: wiki ? {
        title: '维基百科',
        attribution: 'Wikipedia (English) · CC BY-SA 3.0',
        fields: [
          ['百科页面', wiki.pageid ? `pageid ${wiki.pageid}` : null],
          ['本名', wiki.birthName || null],
          ['母语名', wiki.nativeName || null],
        ].filter(([, value]) => value !== null && value !== undefined && value !== ''),
        description: wiki.description || null,
        links: (wiki.links ?? []).map(link => ({ ...link, label: link.kind === 'wikipedia' ? 'Wikipedia' : link.kind })),
      } : null,
    };
    return { seq, source, sourceLabel: SOURCE_LABELS[source] ?? source, fields, talents, raw, profile };
  }

  metadata() {
    let sections = null;
    try {
      sections = this.pack.sections?.() ?? null;
    } catch {
      sections = null;
    }
    return {
      summary: this.summary(),
      doc: this.doc,
      sections,
    };
  }
}

module.exports = {
  CardsModel,
  SOURCE_LABELS,
  CATEGORY_LABELS,
  monthText,
  yearText,
  lifeText,
  normalize,
};
