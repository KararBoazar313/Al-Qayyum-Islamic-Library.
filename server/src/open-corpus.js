import express from 'express';

const DATASET_VIEWER = 'https://datasets-server.huggingface.co';
const HINDAWI_DATASET = 'Bayanat-Labs/open-arabic-books';
const WIKISOURCE_DATASET = 'Bayanat-Labs/arabic-wikisource-pd';
const WIKISOURCE_CONFIG = 'works-pd-core';
const WIKISOURCE_DATASET_PAGE = 'https://huggingface.co/datasets/Bayanat-Labs/arabic-wikisource-pd';
const WIKISOURCE_CHUNK_LENGTH = 60_000;
const DATASET_PAGE = 'https://huggingface.co/datasets/Bayanat-Labs/open-arabic-books';
const MAX_SEARCH_LENGTH = 30;
const MAX_TEXT_CHARS = 2_000_000;

async function requestDatasetViewer(endpoint, params) {
  const url = new URL(endpoint, DATASET_VIEWER);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(25_000)
  });
  if (!response.ok) {
    const error = new Error(`The public text source returned HTTP ${response.status}`);
    error.status = response.status === 404 ? 404 : 503;
    throw error;
  }
  const payload = await response.json();
  if (!Array.isArray(payload.rows)) {
    const error = new Error('The public text source returned an unexpected response');
    error.status = 503;
    throw error;
  }
  return payload;
}

export function isHindawiTextReadable(record) {
  if (!record || typeof record !== 'object') return false;
  const status = String(record.original_text_status || '').trim().toLowerCase();
  if (status === 'cc-by-3.0') return true;
  if (status !== 'public-domain') return false;

  const credits = Array.isArray(record.credits) ? record.credits : [];
  if (!credits.length) return false;
  const roleOf = person => String(person?.role || person?.role_ar || '').trim().toLowerCase();
  const hasDeathYearByCutoff = person => {
    const rawDeathYear = person?.death_year;
    if (rawDeathYear === null || rawDeathYear === undefined || String(rawDeathYear).trim() === '') return false;
    const deathYear = Number(rawDeathYear);
    return Number.isInteger(deathYear) && deathYear <= 1955;
  };
  const authorCredits = credits.filter(person => /author|original|مؤلف|مصنف/.test(roleOf(person)));
  if (!authorCredits.length || !authorCredits.every(hasDeathYearByCutoff)) return false;

  // A translator's date may be unknown only when the dataset records an explicit
  // CC BY translation grant. Other credited contributors still need dated status.
  return credits.every(person => {
    const role = roleOf(person);
    const isCoveredTranslator = record.translation_covered === true && /translator|مترجم/.test(role);
    return isCoveredTranslator || hasDeathYearByCutoff(person);
  });
}

export function isWikisourceTextReadable(record) {
  if (!record || typeof record !== 'object') return false;
  if (String(record.tier || '') !== WIKISOURCE_CONFIG) return false;
  if (String(record.source_license || '').trim().toLowerCase() !== 'cc by-sa 4.0') return false;

  const genre = String(record.genre || '').trim().toLowerCase();
  if (!genre || genre === 'poetry' || genre === 'poem') return false;

  const rule = String(record.pd_rule || '').trim();
  if (rule === 'religious-primary-text') {
    // Conservatively allow only the Qur'an's primary text under this special rule.
    return genre === 'quran';
  }
  if (rule !== 'all-died-by-1955') return false;

  const rawLatestDeathYear = record.latest_death_year;
  if (rawLatestDeathYear === null || rawLatestDeathYear === undefined || String(rawLatestDeathYear).trim() === '') return false;
  const latestDeathYear = Number(rawLatestDeathYear);
  return Number.isInteger(latestDeathYear) && latestDeathYear <= 1955;
}

function compactWikisourceMetadata(row) {
  const author = cleanString(row.author, 400);
  const genre = cleanString(row.genre, 100);
  return {
    bookId: cleanString(row.id, 80),
    title: cleanString(row.title, 500),
    author,
    genre,
    words: Number.isFinite(Number(row.words)) ? Number(row.words) : null,
    chapters: Number.isFinite(Number(row.n_chapters)) ? Number(row.n_chapters) : null,
    rightsRule: cleanString(row.pd_rule, 120),
    rightsReason: cleanString(row.pd_reason, 600),
    license: cleanString(row.source_license, 100),
    sourceUrl: String(row.url || '').startsWith('https://') ? String(row.url) : null,
    attribution: cleanString(row.attribution, 1600),
    readable: isWikisourceTextReadable(row)
  };
}

function requireWikisourceId(value) {
  const id = String(value || '');
  if (!/^arwikisource-[A-Za-z0-9_-]{2,40}$/.test(id)) {
    const error = new Error('Invalid Arabic Wikisource work identifier');
    error.status = 400;
    throw error;
  }
  return id;
}

async function fetchWikisourceWork(workId) {
  const result = await requestDatasetViewer('/filter', {
    dataset: WIKISOURCE_DATASET,
    config: WIKISOURCE_CONFIG,
    split: 'train',
    where: `"id"='${workId}'`,
    offset: 0,
    length: 1
  });
  return result.rows[0]?.row || null;
}

function cleanString(value, max = 500) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function compactMetadata(row) {
  const authors = Array.isArray(row.authors)
    ? row.authors.map(name => cleanString(name, 180)).filter(Boolean)
    : cleanString(row.authors, 600);
  const translators = Array.isArray(row.translators)
    ? row.translators.map(name => cleanString(name, 180)).filter(Boolean)
    : cleanString(row.translators, 600);
  return {
    bookId: cleanString(row.book_id, 80),
    title: cleanString(row.title, 500),
    authors,
    translators,
    category: cleanString(row.category_main, 120),
    chapters: Number.isFinite(Number(row.n_chapters)) ? Number(row.n_chapters) : null,
    words: Number.isFinite(Number(row.n_words)) ? Number(row.n_words) : null,
    originalTextStatus: cleanString(row.original_text_status, 80),
    licenseQuote: cleanString(row.license_quote, 1200),
    attribution: cleanString(row.attribution, 1200),
    rightsStatement: cleanString(row.rights_statement, 1200),
    readable: isHindawiTextReadable(row)
  };
}

function requireBookId(value) {
  const id = String(value || '');
  if (!/^hindawi-[0-9]{6,12}$/.test(id)) {
    const error = new Error('Invalid public-corpus book identifier');
    error.status = 400;
    throw error;
  }
  return id;
}

async function fetchHindawiRow(config, bookId) {
  const where = `"book_id"='${bookId}'`;
  const result = await requestDatasetViewer('/filter', {
    dataset: HINDAWI_DATASET,
    config,
    split: 'train',
    where,
    offset: 0,
    length: 1
  });
  return result.rows[0]?.row || null;
}

function sourceFailure(error, res) {
  const status = Number(error?.status) || 503;
  res.status(status).json({
    error: status === 400 ? 'invalid_request' : status === 404 ? 'public_book_not_found' : 'public_source_unavailable',
    message: status === 400 ? error.message : status === 404 ? 'لم يُعثر على الكتاب في مصدره.' : 'المصدر العام غير متاح حالياً؛ حاول مرة أخرى لاحقاً.'
  });
}

export function createOpenCorpusRouter() {
  const router = express.Router();

  router.get('/hindawi/search', async (req, res) => {
    try {
      const query = String(req.query.q || '').trim();
      if (query.length < 2) return res.json({ items: [], total: 0 });
      if (query.length > 100) return res.status(400).json({ error: 'query_too_long' });

      const requestedOffset = Number.parseInt(String(req.query.offset || '0'), 10);
      const offset = Number.isFinite(requestedOffset) ? Math.min(1544, Math.max(0, requestedOffset)) : 0;
      const result = await requestDatasetViewer('/search', {
        dataset: HINDAWI_DATASET,
        config: 'metadata',
        split: 'train',
        query,
        offset,
        length: MAX_SEARCH_LENGTH
      });
      const items = result.rows
        .map(item => compactMetadata(item.row || {}))
        .filter(item => item.bookId && item.title);
      res.set('Cache-Control', 'public, max-age=180');
      res.json({ items, total: Number(result.num_rows_total) || items.length, offset });
    } catch (error) {
      sourceFailure(error, res);
    }
  });

  router.get('/hindawi/books/:bookId', async (req, res) => {
    try {
      const bookId = requireBookId(req.params.bookId);
      const metadata = await fetchHindawiRow('metadata', bookId);
      if (!metadata) return res.status(404).json({ error: 'public_book_not_found' });

      if (!isHindawiTextReadable(metadata)) {
        return res.status(403).json({
          error: 'rights_review_required',
          message: 'بيانات الترخيص أو تاريخ وفاة أحد المساهمين غير كافية للسماح بعرض النص في هذا الإعداد المحافظ. بقي الكتاب في الفهرس دون إتاحة النص.',
          book: compactMetadata(metadata)
        });
      }

      const book = await fetchHindawiRow('books', bookId);
      if (!book || !book.text_raw || typeof book.text_raw !== 'string') {
        return res.status(404).json({ error: 'public_book_text_unavailable' });
      }
      if (book.text_raw.length > MAX_TEXT_CHARS) {
        return res.status(413).json({ error: 'book_exceeds_reader_limit', message: 'هذا النص كبير جداً للعرض الآمن في جلسة واحدة.' });
      }

      res.set('Cache-Control', 'public, max-age=300');
      res.json({
        ...compactMetadata(metadata),
        text: book.text_raw,
        footnotes: Array.isArray(book.footnotes) ? book.footnotes.slice(0, 2500) : [],
        frontMatter: cleanString(book.front_matter, 20_000),
        licensePage: cleanString(book.license_page, 20_000),
        attribution: cleanString(book.attribution || metadata.attribution, 2000),
        licenseQuote: cleanString(book.license_quote || metadata.license_quote, 2000),
        sourceDataset: HINDAWI_DATASET,
        sourceDatasetUrl: DATASET_PAGE,
        sourceBookUrl: /^https:\/\//.test(String(metadata.book_url || '')) ? String(metadata.book_url) : null,
        datasetLicense: 'CC BY 4.0 (بيانات المجموعة والتحويلات؛ ويظل نص كل كتاب خاضعاً لبيان الترخيص الخاص به)',
        rightsNote: 'أُتيح هذا النص بعد اجتياز بوابة محافظة: رخصة الترجمة الصريحة أو رخصة CC BY 3.0 أو الملكية العامة مع تواريخ وفاة موثقة حتى 1955. يجب إبقاء الإسناد وبيان الترخيص.'
      });
    } catch (error) {
      sourceFailure(error, res);
    }
  });

  router.get('/wikisource/search', async (req, res) => {
    try {
      const query = String(req.query.q || '').trim();
      if (query.length < 2) return res.json({ items: [], total: 0 });
      if (query.length > 100) return res.status(400).json({ error: 'query_too_long' });

      const requestedOffset = Number.parseInt(String(req.query.offset || '0'), 10);
      const offset = Number.isFinite(requestedOffset) ? Math.min(40_781, Math.max(0, requestedOffset)) : 0;
      const result = await requestDatasetViewer('/search', {
        dataset: WIKISOURCE_DATASET,
        config: WIKISOURCE_CONFIG,
        split: 'train',
        query,
        offset,
        length: 100
      });
      const items = result.rows
        .map(item => compactWikisourceMetadata(item.row || {}))
        .filter(item => item.bookId && item.title && item.genre !== 'poetry');
      res.set('Cache-Control', 'public, max-age=180');
      res.json({
        items,
        total: Number(result.num_rows_total) || items.length,
        offset,
        note: 'تُستبعد القصائد من نتائج قارئ الكتب، وتظهر الأعمال وفق بيانات النوع والترخيص الواردة من المصدر.'
      });
    } catch (error) {
      sourceFailure(error, res);
    }
  });

  router.get('/wikisource/works/:workId', async (req, res) => {
    try {
      const workId = requireWikisourceId(req.params.workId);
      const work = await fetchWikisourceWork(workId);
      if (!work) return res.status(404).json({ error: 'public_work_not_found' });

      if (!isWikisourceTextReadable(work)) {
        return res.status(403).json({
          error: 'rights_review_required',
          message: 'هذا السجل لا يجتاز قاعدة الملكية العامة أو ليس كتاباً قابلاً للعرض في قارئ التراث.',
          work: compactWikisourceMetadata(work)
        });
      }
      if (typeof work.text_raw !== 'string' || !work.text_raw.length) {
        return res.status(404).json({ error: 'public_work_text_unavailable' });
      }

      const rawOffset = Number.parseInt(String(req.query.offset || '0'), 10);
      const offset = Number.isFinite(rawOffset) ? Math.min(work.text_raw.length, Math.max(0, rawOffset)) : 0;
      const text = work.text_raw.slice(offset, offset + WIKISOURCE_CHUNK_LENGTH);
      const chapters = Array.isArray(work.chapters)
        ? work.chapters.slice(0, 1000).map(chapter => ({
            order: Number.isFinite(Number(chapter?.order)) ? Number(chapter.order) : null,
            title: cleanString(chapter?.title, 400)
          }))
        : [];

      res.set('Cache-Control', 'public, max-age=300');
      res.json({
        ...compactWikisourceMetadata(work),
        text,
        offset,
        totalChars: work.text_raw.length,
        chunkLength: WIKISOURCE_CHUNK_LENGTH,
        hasPrevious: offset > 0,
        hasNext: offset + text.length < work.text_raw.length,
        chapters,
        footnotes: Array.isArray(work.footnotes) ? work.footnotes.slice(0, 1000) : [],
        sourceDataset: WIKISOURCE_DATASET,
        sourceDatasetUrl: WIKISOURCE_DATASET_PAGE,
        sourceUrl: String(work.url || '').startsWith('https://') ? String(work.url) : null,
        sourceLicenseUrl: String(work.source_license_url || '').startsWith('https://') ? String(work.source_license_url) : 'https://creativecommons.org/licenses/by-sa/4.0/',
        rightsNote: 'مجموعة works-pd-core من ويكي مصدر؛ أُتيح العمل بعد مطابقة قاعدة الملكية العامة المسجلة في المصدر، مع إبقاء الإسناد ورخصة CC BY-SA 4.0. يُعرض النص على مقاطع لتجنّب تحميل الكتب الكبيرة دفعة واحدة.'
      });
    } catch (error) {
      sourceFailure(error, res);
    }
  });

  return router;
}
