function checkUrlDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    const artId = params.get('article');
    if (artId && state.articles.some(a => a.id === artId)) {
      openArticle(artId);
    }
  } catch (e) {
    console.error(e);
  }
}

/**
 * 공인중개사 소식지 터 (Reader Viewer App)
 * - 개업공인중개사용 순수 뷰어 (관리자 버튼/기능 없음)
 * - PC 발행 스튜디오에서 배포된 기사를 실시간 동기화
 */

const STORAGE_KEY_ARTICLES = 'TER_MAGAZINE_ARTICLES_V1';
const STORAGE_KEY_BOOKMARKS = 'TER_MAGAZINE_BOOKMARKS_V1';

// 📱 소식지 터 공식 앱 스토어 링크 (구글 플레이스토어 출시 시 playStore에 URL만 채우면 전 채널 자동 반영)
const APP_STORE_LINKS = {
  oneStore: 'https://onesto.re/0001010967',
  playStore: ''
};

function buildAppInstallLines(style = 'default') {
  const items = [];
  if (APP_STORE_LINKS.oneStore) items.push({ name: '원스토어', url: APP_STORE_LINKS.oneStore });
  if (APP_STORE_LINKS.playStore) items.push({ name: '구글 플레이', url: APP_STORE_LINKS.playStore });
  if (items.length === 0) return '';
  if (style === 'threads') {
    return items.map(it => `[앱 설치-${it.name}] ${it.url}`).join('\n');
  }
  if (style === 'facebook') {
    return items.map(it => `📱 소식지 터 앱 설치 (${it.name}): ${it.url}`).join('\n');
  }
  return items.map(it => `▶ 소식지 터 앱 설치 (${it.name}):\n${it.url}`).join('\n');
}

/**
 * 🏷️ 기사 유형 단일 설정 레지스트리 (새 유형 추가 시 이곳 1곳만 정의)
 */
const DOC_TYPE_META = {
  '판례': {
    badgeLabel: '⚖️ 법원 판례',
    shortBadge: '',
    accentColor: '#15803D',
    defaultCategory: '중개책임·보수',
    featuredBadge: (art) => `🌟 이번 호 대표 커버스토리 · ${escapeHtml(art.category || '판례')}`,
    featuredIcon: '📌',
    featuredFallback: '실무 판례 브리핑',
    featuredCta: '전문 및 실무 특약 읽기 →',
    tocCta: '기사 읽기',
    readCta: '기사 전문 읽기',
    bulletsTitle: '⚡ 바쁜 소장님을 위한 3줄 핵심 요약',
    editorNoteTitle: '[편집자의 시선] 왜 이 판례에 주목해야 하는가',
    editorNoteBg: '#F0FDF4',
    editorNoteBorder: '#86EFAC',
    editorNoteAccent: '#059669',
    editorNoteColor: '#047857',
    authorLabel: () => '공인중개사 소식지 <strong>터</strong> 편집부',
    shareLabel: '부동산 판례 브리핑',
    blogTypeLabel: (art) => `부동산 실전 판례 · ${art.category || ''}`,
    tags: (catClean) => `#공인중개사 #부동산판례 ${catClean ? '#' + catClean + ' ' : ''}#중개실무 #공인중개사소식지터`,
    paperClass: '',
    headClass: '',
    cardClass: '',
    featuredClass: ''
  },
  '질의회신': {
    badgeLabel: '💡 행정청 질의회신',
    shortBadge: '💡 질의회신',
    accentColor: '#2563EB',
    defaultCategory: '행정처분',
    featuredBadge: (art) => `💡 이번 호 대표 질의회신 · ${escapeHtml(art.category || '유권해석')}`,
    featuredIcon: '🏛️',
    featuredFallback: '공식 행정 질의회신',
    featuredCta: '공식 회신 &amp; 문의처 보기 →',
    tocCta: '기사 읽기',
    readCta: '기사 전문 읽기',
    bulletsTitle: '💡 바쁜 소장님을 위한 질의회신 3초 요약 (Q&A)',
    editorNoteTitle: '[편집자의 시선] 왜 이 유권해석에 주목해야 하는가',
    editorNoteBg: '#F0FDF4',
    editorNoteBorder: '#86EFAC',
    editorNoteAccent: '#059669',
    editorNoteColor: '#047857',
    authorLabel: () => '공인중개사 소식지 <strong>터</strong> 편집부',
    shareLabel: '행정청 질의회신',
    blogTypeLabel: () => '행정청 질의회신 · 유권해석',
    tags: (catClean) => `#공인중개사 #질의회신 #유권해석 ${catClean ? '#' + catClean + ' ' : ''}#공인중개사소식지터`,
    paperClass: '',
    headClass: '',
    cardClass: '',
    featuredClass: ''
  },
  '현장의목소리': {
    badgeLabel: '🗣️ 현장의 목소리',
    shortBadge: '🗣️ 현장의 목소리',
    accentColor: '#9A3412',
    defaultCategory: '현장의 목소리',
    featuredBadge: () => '🗣️ 이번 호 대표 현장의 목소리',
    featuredIcon: '✍️',
    featuredFallback: '현장의 목소리 · 칼럼',
    featuredCta: '칼럼 전문 읽기 →',
    tocCta: '기사 읽기',
    readCta: '현장의 목소리 읽기',
    bulletsTitle: '🗣️ 이 글의 핵심 요점',
    editorNoteTitle: '',
    editorNoteBg: '#FFF7ED',
    editorNoteBorder: '#FDBA74',
    editorNoteAccent: '#9A3412',
    editorNoteColor: '#9A3412',
    authorLabel: (art) => `✍️ ${escapeHtml(art.caseNumber || '현장 기고 · 공인중개사 소식지 터')}`,
    shareLabel: '현장의 목소리',
    blogTypeLabel: () => '현장의 목소리',
    tags: () => '#공인중개사 #현장의목소리 #공인중개사소식지터 #부동산실무 #개업공인중개사',
    paperClass: 'detail-voice-paper',
    headClass: 'article-head-voice',
    cardClass: 'article-item-voice',
    featuredClass: ''
  },
  '서비스소개': {
    badgeLabel: '🛠️ 실무 도구 · 서비스 소개',
    shortBadge: '🛠️ 실무 도구 · 서비스',
    accentColor: '#0F766E',
    defaultCategory: '실무도구·서비스',
    featuredBadge: () => '🛠️ 이번 호 커버스토리 · 무료 실무 도구 특집',
    featuredIcon: '🚀',
    featuredFallback: '실무 도구 특집',
    featuredCta: '실제 화면 &amp; 사용법 보기 →',
    tocCta: '서비스 소개 &amp; 화면 보기',
    readCta: '실제 화면 &amp; 소개 보기',
    bulletsTitle: '✨ 바쁜 소장님을 위한 3줄 핵심 장점',
    editorNoteTitle: '[제작자 · 편집자의 한마디] 왜 이 도구를 만들었는가',
    editorNoteBg: '#F0FDFA',
    editorNoteBorder: '#99F6E4',
    editorNoteAccent: '#0F766E',
    editorNoteColor: '#0F766E',
    authorLabel: () => '공인중개사 소식지 <strong>터</strong> 편집부',
    shareLabel: '공인중개사 무료 실무 도구',
    blogTypeLabel: () => '실무 도구 · 서비스 소개',
    tags: () => '#공인중개사 #중개실무도구 #확인설명서 #Korealtor #공인중개사소식지터 #개업공인중개사',
    paperClass: 'detail-service-paper',
    headClass: 'article-head-service',
    cardClass: 'article-item-service',
    featuredClass: 'featured-service-card'
  },
  '동네소식': {
    badgeLabel: '🏘️ 공인중개사 동네 소식',
    shortBadge: '🏘️ 동네 소식',
    accentColor: '#4338CA',
    defaultCategory: '동네소식',
    featuredBadge: () => '🏘️ 이번 호 대표 동네 소식 · 지역 정비사업 브리핑',
    featuredIcon: '📍',
    featuredFallback: '공인중개사 동네 소식',
    featuredCta: '동네 소식 &amp; 법령 보기 →',
    tocCta: '동네 소식 &amp; 법령 보기',
    readCta: '동네 소식 &amp; 법령 보기',
    bulletsTitle: '🏘️ 바쁜 소장님·주민을 위한 동네 소식 3줄 핵심 요약',
    editorNoteTitle: '[공인중개사의 현장 포인트] 이 동네 소식, 무엇을 먼저 봐야 할까',
    editorNoteBg: '#EEF2FF',
    editorNoteBorder: '#C7D2FE',
    editorNoteAccent: '#4338CA',
    editorNoteColor: '#3730A3',
    authorLabel: () => '🏘️ 신대림공인중개사사무소 · 소식지 <strong>터</strong> 동네 브리핑',
    shareLabel: '공인중개사 동네 소식',
    blogTypeLabel: () => '공인중개사 동네 소식',
    tags: () => '#공인중개사동네소식 #모아주택 #가로주택정비사업 #입주권양도 #공인중개사소식지터',
    paperClass: 'detail-local-paper',
    headClass: 'article-head-local',
    cardClass: 'article-item-local',
    featuredClass: 'featured-local-card'
  }
};

function getDocTypeMeta(docType) {
  return DOC_TYPE_META[docType] || DOC_TYPE_META['판례'];
}

function shouldShowCategoryChip(art, meta) {
  if (!art || !art.category) return false;
  if (art.docType === '판례' || !art.docType || art.docType === '질의회신') return true;
  return art.category !== meta.defaultCategory;
}

// Supabase 원격 클라우드 실시간 피드 설정
const SUPABASE_URL = 'https://clzrbyplzjdrrscctcsl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_SqGXeBJseIB_4hjHB6GZ8g_rF_tv11k';

const state = {
  articles: [],
  bookmarks: [],
  currentCategory: 'ALL',
  searchQuery: '',
  currentArticleId: null,
  fontScale: 1
};

document.addEventListener('DOMContentLoaded', async () => {
  loadData();
  bindEvents();
  renderAll();

  // URL 파라미터로 지정된 기사가 있으면 즉시 열기
  checkUrlDeepLink();

  // 앱 실행 시 Supabase 클라우드에서 최신 기사 실시간 동기화
  await fetchRemoteArticles();
  checkUrlDeepLink();

  // PC 스튜디오와 같은 기기/브라우저 테스트 시 실시간 동기화
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY_ARTICLES) {
      loadData();
      renderAll();
      if (state.currentArticleId) {
        openArticle(state.currentArticleId);
      }
      showToast('📰 새 판례 기사가 업데이트되었습니다!');
    }
  });
});

async function fetchRemoteArticles() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/articles?select=data&order=created_at.desc`, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        state.articles = rows.map(r => r.data);
        localStorage.setItem(STORAGE_KEY_ARTICLES, JSON.stringify(state.articles));
        renderAll();
        if (state.currentArticleId) {
          openArticle(state.currentArticleId);
        }
        console.log(`Supabase에서 ${state.articles.length}건 기사 동기화 완료!`);
      }
    }
  } catch (err) {
    console.log('원격 피드 오프라인 유지:', err.message);
  }
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ARTICLES);
    if (saved) {
      state.articles = JSON.parse(saved);
    } else {
      state.articles = [...INITIAL_ARTICLES];
      localStorage.setItem(STORAGE_KEY_ARTICLES, JSON.stringify(state.articles));
    }
    const bms = localStorage.getItem(STORAGE_KEY_BOOKMARKS);
    if (bms) state.bookmarks = JSON.parse(bms);
  } catch (err) {
    console.error(err);
    state.articles = [...INITIAL_ARTICLES];
  }
}

function saveBookmarks() {
  localStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(state.bookmarks));
}

function renderAll() {
  renderHomeAutoToc();
  renderFeaturedAndFeed();
}

function getFilteredArticles() {
  return state.articles.filter((art) => {
    if (state.currentCategory === 'BOOKMARK') {
      if (!state.bookmarks.includes(art.id)) return false;
    } else if (state.currentCategory === '질의회신') {
      if (art.docType !== '질의회신') return false;
    } else if (state.currentCategory === '현장의목소리') {
      if (art.docType !== '현장의목소리' && art.category !== '현장의 목소리') return false;
    } else if (state.currentCategory === '서비스소개') {
      if (art.docType !== '서비스소개' && art.category !== '실무도구·서비스') return false;
    } else if (state.currentCategory === '동네소식') {
      if (art.docType !== '동네소식' && art.category !== '동네소식') return false;
    } else if (state.currentCategory !== 'ALL' && state.currentCategory !== 'INDEX') {
      if (art.category !== state.currentCategory) return false;
    }

    if (state.searchQuery.trim() !== '') {
      const q = state.searchQuery.trim().toLowerCase();
      const target = [
        art.title,
        art.subtitle,
        art.pullQuote,
        art.caseNumber,
        art.category,
        (art.summaryBullets || []).join(' '),
        art.contentMarkdown,
        art.specialClause
      ].join(' ').toLowerCase();
      return target.includes(q);
    }
    return true;
  });
}

function renderHomeAutoToc() {
  const listEl = document.getElementById('homeAutoTocList');
  const countPill = document.getElementById('totalArticleCount');
  const filtered = getFilteredArticles();

  countPill.textContent = `${filtered.length}건 수록`;

  if (filtered.length === 0) {
    listEl.innerHTML = `<li style="padding:10px; color:#7E868F; font-size:0.86rem;">해당 조건의 기사가 없습니다.</li>`;
    return;
  }

  listEl.innerHTML = filtered.map((art, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const safeId = String(art.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const meta = getDocTypeMeta(art.docType);
    return `
      <li class="auto-toc-entry" data-id="${art.id}">
        <a href="./articles/${safeId}.html" class="seo-article-link" style="text-decoration:none; color:inherit; display:block;">
          <div class="toc-entry-top">
            <span class="toc-entry-num">${num}</span>
            <div class="toc-entry-content-col">
              <div class="toc-entry-badge-row">
                ${meta.shortBadge ? `<span class="toc-entry-cat" style="background:${meta.accentColor}; color:#FFF;">${meta.shortBadge}</span>` : ''}
                ${shouldShowCategoryChip(art, meta) ? `<span class="toc-entry-cat">${escapeHtml(art.category)}</span>` : ''}
                ${art.caseNumber ? `<span class="toc-entry-casenum">${escapeHtml(art.caseNumber)}</span>` : ''}
              </div>
              <div class="toc-entry-text">${escapeHtml(art.title)}</div>
              ${art.subtitle ? `<div class="toc-entry-subtext">${escapeHtml(art.subtitle)}</div>` : ''}
            </div>
          </div>
          <div class="toc-entry-bottom-bar">
            <span>${meta.tocCta}</span>
            <span class="arrow-sym">→</span>
          </div>
        </a>
      </li>
    `;
  }).join('');

  listEl.querySelectorAll('.auto-toc-entry').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openArticle(item.dataset.id);
    });
  });
}

function renderFeaturedAndFeed() {
  const featContainer = document.getElementById('featuredArticleContainer');
  const feedEl = document.getElementById('articleFeed');
  const filtered = getFilteredArticles();

  const featured = (state.currentCategory === 'ALL' && !state.searchQuery)
    ? (filtered.find(a => a.isFeatured) || filtered[0])
    : null;

  if (featured) {
    const featSafeId = String(featured.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const fMeta = getDocTypeMeta(featured.docType);
    const featBadgeStyle = featured.docType && featured.docType !== '판례' ? `style="background:${fMeta.accentColor};"` : '';
    const featThumbsHtml = (featured.docType === '서비스소개' && Array.isArray(featured.showcaseImages) && featured.showcaseImages.length > 0)
      ? `<div class="featured-showcase-thumbs">${featured.showcaseImages.slice(0, 4).map(img => `<img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.title || '')}" loading="lazy" />`).join('')}</div>`
      : '';
    featContainer.innerHTML = `
      <div class="featured-magazine-card ${fMeta.featuredClass}" data-id="${featured.id}">
        <a href="./articles/${featSafeId}.html" style="text-decoration:none; color:inherit; display:block;">
          <div class="featured-badge" ${featBadgeStyle}>${fMeta.featuredBadge(featured)}</div>
          <h2 class="featured-headline">${escapeHtml(featured.title)}</h2>
          <p class="featured-lead">${escapeHtml(featured.subtitle || '')}</p>
          ${featThumbsHtml}
          <div class="featured-bottom">
            <span>${fMeta.featuredIcon} ${escapeHtml(featured.caseNumber || fMeta.featuredFallback)}</span>
            <span class="featured-cta">${fMeta.featuredCta}</span>
          </div>
        </a>
      </div>
    `;
    featContainer.querySelector('.featured-magazine-card').addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openArticle(featured.id);
    });
  } else {
    featContainer.innerHTML = '';
  }

  if (filtered.length === 0) {
    feedEl.innerHTML = `
      <div style="background:#FFF; border:1px solid #ECE7DE; border-radius:12px; padding:32px 16px; text-align:center; color:#7E868F;">
        해당 분야의 소식지 기사가 없습니다.
      </div>
    `;
    return;
  }

  feedEl.innerHTML = filtered.map((art) => {
    const isBm = state.bookmarks.includes(art.id);
    const meta = getDocTypeMeta(art.docType);
    const isVoice = art.docType === '현장의목소리';
    const isService = art.docType === '서비스소개';
    const isLocal = art.docType === '동네소식';
    const firstB = (art.summaryBullets && art.summaryBullets.length > 0) ? art.summaryBullets[0] : '';
    const headings = extractHeadings(art.contentMarkdown);
    const safeId = String(art.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const imgCount = Array.isArray(art.showcaseImages) ? art.showcaseImages.length : 0;
    const lawCount = Array.isArray(art.legalRefs) ? art.legalRefs.length : 0;

    let previewBubbleHtml = '';
    if (isVoice && art.pullQuote) {
      previewBubbleHtml = `<div class="card-quote-bubble">“${escapeHtml(art.pullQuote)}”</div>`;
    } else if (isService && art.serviceInfo && art.serviceInfo.tagline) {
      previewBubbleHtml = `<div class="card-service-bubble">🛠️ <strong>무료 실무 도구:</strong> ${escapeHtml(art.serviceInfo.tagline)}</div>`;
    } else if (isLocal && firstB) {
      previewBubbleHtml = `<div class="card-local-bubble">🏘️ <strong>핵심 브리핑:</strong> ${escapeHtml(firstB)}</div>`;
    } else if (firstB) {
      previewBubbleHtml = `<div class="card-summary-bubble">💡 <strong>핵심 요약:</strong> ${escapeHtml(firstB)}</div>`;
    }

    const metaTagsLine = isVoice
      ? '✍️ 현장 칼럼 · 의견 제언'
      : (isService
        ? `📸 실제 화면 갈무리 ${imgCount}장 · 바로가기 포함`
        : `📑 본문 소제목 ${headings.length}개${lawCount > 0 ? ` · 📜 인라인 법령 ${lawCount}건` : ''}`);

    return `
      <article class="article-item-card ${meta.cardClass}" data-id="${art.id}">
        <a href="./articles/${safeId}.html" style="text-decoration:none; color:inherit; display:block;">
          <div class="card-meta-line">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              ${meta.shortBadge ? `<span class="badge-category" style="background:${meta.accentColor}; color:#FFF;">${art.docType === '동네소식' ? meta.badgeLabel : meta.shortBadge}</span>` : ''}
              ${shouldShowCategoryChip(art, meta) ? `<span class="badge-category">${escapeHtml(art.category)}</span>` : ''}
            </div>
            <span class="badge-casenum">${escapeHtml(art.caseNumber || art.publishedAt)}</span>
          </div>
          <h3 class="card-main-title">${escapeHtml(art.title)}</h3>
          ${art.subtitle ? `<p class="card-sub-lead">${escapeHtml(art.subtitle)}</p>` : ''}
          ${previewBubbleHtml}
          <div class="card-meta-tags-line">
            <span>${metaTagsLine}</span>
            ${isBm ? `<span>· ⭐ 스크랩 보관됨</span>` : ''}
          </div>
          <div class="card-read-action-bar">
            <span>${meta.readCta}</span>
            <span class="action-arrow">→</span>
          </div>
        </a>
      </article>
    `;
  }).join('');

  feedEl.querySelectorAll('.article-item-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openArticle(card.dataset.id);
    });
  });
}

function updateDynamicSeoMeta(art) {
  const defaultTitle = '공인중개사 소식지 터 - 실전 판례·법률 매거진';
  const defaultDesc = "개업공인중개사의 안전한 계약과 권익을 지키는 실전 부동산 판례·행정처분·과태료·국토부 질의회신 매거진 '공인중개사 소식지 터'입니다.";
  const metaDesc = document.querySelector('meta[name="description"]');

  if (art) {
    document.title = `${art.title} | 공인중개사 소식지 터`;
    if (metaDesc) {
      const desc = art.subtitle || (art.summaryBullets && art.summaryBullets[0]) || defaultDesc;
      metaDesc.setAttribute('content', desc);
    }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('article') !== art.id) {
        url.searchParams.set('article', art.id);
        window.history.replaceState({ articleId: art.id }, '', url.toString());
      }
    } catch (_) {}
  } else {
    document.title = defaultTitle;
    if (metaDesc) metaDesc.setAttribute('content', defaultDesc);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('article')) {
        url.searchParams.delete('article');
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_) {}
  }
}

function openArticle(id) {
  const art = state.articles.find(a => a.id === id);
  if (!art) return;

  state.currentArticleId = id;
  switchView('viewArticleDetail');
  updateDynamicSeoMeta(art);
  window.scrollTo({ top: 0, behavior: 'smooth' });

  updateBookmarkButton();

  const meta = getDocTypeMeta(art.docType);
  const isVoice = art.docType === '현장의목소리';
  const isService = art.docType === '서비스소개';
  const legalRefs = Array.isArray(art.legalRefs) ? art.legalRefs.filter(r => r && (r.citation || r.text)) : [];
  const headings = extractHeadings(art.contentMarkdown);
  const bodyHtml = renderMarkdown(art.contentMarkdown, isVoice, legalRefs);

  const tocHtml = headings.length > 0 ? `
    <nav class="box-in-article-toc">
      <div class="in-article-toc-title">📑 이 기사의 자동 생성 목차 (클릭 시 이동)</div>
      <ul class="in-article-toc-list">
        ${headings.map((h, i) => `
          <li>
            <a href="#sec-${i}" class="in-toc-link" data-target="sec-${i}">
              <span>${escapeHtml(h)}</span>
            </a>
          </li>
        `).join('')}
      </ul>
    </nav>
  ` : '';

  const bulletsHtml = (art.summaryBullets && art.summaryBullets.length > 0) ? `
    <div class="box-three-bullets">
      <div class="three-bullets-title">${meta.bulletsTitle}</div>
      <ul class="three-bullets-list">
        ${art.summaryBullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
    </div>
  ` : '';

  const svc = art.serviceInfo;
  const serviceCtaHtml = (svc && svc.url) ? `
    <div class="service-cta-card">
      <div class="service-cta-top">
        ${svc.badge ? `<span class="service-cta-badge">${escapeHtml(svc.badge)}</span>` : ''}
        <div class="service-cta-name">${escapeHtml(svc.name || art.title)}</div>
        ${svc.tagline ? `<p class="service-cta-tagline">${escapeHtml(svc.tagline)}</p>` : ''}
      </div>
      <div class="service-cta-bottom">
        <span class="service-cta-url">${escapeHtml(svc.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span>
        <a href="${escapeHtml(svc.url)}" target="_blank" rel="noopener noreferrer" class="service-cta-btn">
          ${escapeHtml(svc.ctaLabel || '서비스 바로 열기 ↗')}
        </a>
      </div>
    </div>
  ` : '';

  const showcaseImgs = Array.isArray(art.showcaseImages) ? art.showcaseImages.filter(i => i && i.url) : [];
  const showcaseHtml = showcaseImgs.length > 0 ? `
    <section class="showcase-gallery-section" aria-label="실제 화면 미리보기">
      <div class="showcase-section-head">
        <div>
          <span class="showcase-eyebrow">APP SCREENSHOT SHOWCASE</span>
          <h3 class="showcase-heading">📸 실제 화면 갈무리 미리보기 (${showcaseImgs.length}장)</h3>
        </div>
        <span class="showcase-swipe-hint">← 좌우 스와이프 · 터치 시 확대 →</span>
      </div>
      <div class="showcase-track">
        ${showcaseImgs.map((img, i) => `
          <figure class="showcase-slide" data-img="${escapeHtml(img.url)}" data-title="${escapeHtml(img.title || `화면 ${i + 1}`)}" data-caption="${escapeHtml(img.caption || '')}">
            <div class="showcase-slide-copy">
              ${img.badge ? `<span class="showcase-step-badge">${escapeHtml(img.badge)}</span>` : `<span class="showcase-step-badge">SCREEN 0${i + 1}</span>`}
              <div class="showcase-slide-title">${escapeHtml(img.title || '')}</div>
              ${img.caption ? `<p class="showcase-slide-caption">${escapeHtml(img.caption)}</p>` : ''}
            </div>
            <div class="showcase-phone-bezel">
              <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.title || img.caption || '서비스 화면')}" loading="lazy" />
              <span class="showcase-zoom-pill">🔍 크게 보기</span>
            </div>
          </figure>
        `).join('')}
      </div>
    </section>
  ` : '';

  const pullQuoteHtml = (isVoice && art.pullQuote) ? `
    <blockquote class="box-voice-pullquote">
      <span class="pullquote-mark">“</span>
      <p class="pullquote-text">${escapeHtml(art.pullQuote)}</p>
    </blockquote>
  ` : '';

  const govInfoHtml = (!isVoice && !isService && (art.docType === '질의회신' || art.govDept || art.govPhone)) ? `
    <div class="box-gov-info" style="background:#EFF6FF; border:1.5px solid #BFDBFE; border-left:5px solid #2563EB; border-radius:10px; padding:15px 18px; margin: 20px 0; font-family:var(--font-sans); box-shadow:0 2px 8px rgba(37,99,235,0.06);">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid #DBEAFE; padding-bottom:8px;">
        <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#1D4ED8; font-size:0.95rem;">
          <span>🏛️</span> <span>공식 행정 해석 소관기관 &amp; 실무 문의처</span>
        </div>
        <span style="font-size:0.75rem; background:#DBEAFE; color:#1E40AF; font-weight:800; padding:2px 8px; border-radius:4px;">정부 공식 회신</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; font-size:0.88rem;">
        ${art.govDept ? `<div><strong style="color:#4B5563;">• 소관기관/부서:</strong> <span style="font-weight:700; color:#1E293B;">${escapeHtml(art.govDept)}</span></div>` : ''}
        ${art.govOfficial ? `<div><strong style="color:#4B5563;">• 담당자/직급:</strong> <span style="font-weight:700; color:#1E293B;">${escapeHtml(art.govOfficial)}</span></div>` : ''}
        ${art.govPhone ? `<div><strong style="color:#4B5563;">• 직통 행정전화:</strong> <a href="tel:${escapeHtml(art.govPhone)}" style="font-weight:800; color:#2563EB; text-decoration:underline;">☎ ${escapeHtml(art.govPhone)}</a></div>` : ''}
        ${art.govDocNumber ? `<div><strong style="color:#4B5563;">• 민원/회신번호:</strong> <span style="font-family:monospace; font-weight:600; color:#374151;">${escapeHtml(art.govDocNumber)}</span></div>` : ''}
      </div>
      <div style="margin-top:10px; font-size:0.78rem; color:#6B7280; border-top:1px dashed #BFDBFE; padding-top:6px;">
        ※ 공무원의 성명·직위 및 업무 전화번호는 공공기관 정보공개법 및 개인정보보호법에 따른 적법한 공개 정보입니다.
      </div>
    </div>
  ` : '';

  const editorNoteHtml = (!isVoice && art.editorNote) ? `
    <div class="box-editor-note" style="background:${meta.editorNoteBg}; border:1.5px solid ${meta.editorNoteBorder}; border-left:5px solid ${meta.editorNoteAccent}; border-radius:10px; padding:14px 16px; margin: 18px 0; font-family:var(--font-sans);">
      <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:${meta.editorNoteColor}; font-size:0.95rem; margin-bottom:8px;">
        <span>💡</span> <span>${meta.editorNoteTitle}</span>
      </div>
      <div style="font-size:0.92rem; color:#1F2937; line-height:1.65; white-space:pre-wrap; word-break:keep-all;">${escapeHtml(art.editorNote)}</div>
    </div>
  ` : '';

  const legalRefsHtml = legalRefs.length > 0 ? `
    <section class="box-legal-refs" aria-label="관련 법령 조문 바로 보기">
      <div class="legal-refs-head">
        <div class="legal-refs-title">📜 이 기사에 인용된 법령 조문 바로 보기 (${legalRefs.length}건)</div>
        <span class="legal-refs-hint">외부 이동 없이 바로 펼쳐보기</span>
      </div>
      <p class="legal-refs-desc">본문 속 보라색 법령 배지나 아래 조문을 누르면 외부 사이트 이동 없이 바로 아래에서 원문을 확인할 수 있습니다.</p>
      <div class="legal-refs-list">
        ${legalRefs.map((ref) => `
          <details class="law-ref-accordion">
            <summary>
              <div class="law-ref-sum-left">
                <span class="law-ref-sum-cite">📜 ${escapeHtml(ref.citation || '')}</span>
                ${ref.title ? `<span class="law-ref-sum-title">${escapeHtml(ref.title)}</span>` : ''}
              </div>
              <span class="law-ref-sum-toggle">조문 펼치기 ▾</span>
            </summary>
            <div class="law-ref-accordion-body">
              ${ref.summary ? `<div class="law-inline-summary">💡 핵심 요지: ${escapeHtml(ref.summary)}</div>` : ''}
              <div class="law-inline-text">${escapeHtml(ref.text || '')}</div>
            </div>
          </details>
        `).join('')}
      </div>
    </section>
  ` : '';

  const docTypeBadgeHtml = `<span style="background:${meta.accentColor}; color:#FFF; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:4px; margin-right:4px;">${meta.badgeLabel}</span>`;

  const detailEl = document.getElementById('articleDetailBody');
  detailEl.classList.remove('detail-voice-paper', 'detail-service-paper', 'detail-local-paper');
  if (meta.paperClass) detailEl.classList.add(meta.paperClass);
  detailEl.innerHTML = `
    <header class="article-head ${meta.headClass}">
      <div class="article-head-badges">
        ${docTypeBadgeHtml}
        ${shouldShowCategoryChip(art, meta) ? `<span class="badge-category">${escapeHtml(art.category)}</span>` : ''}
        <span class="badge-casenum">${escapeHtml(art.caseNumber || '')}</span>
      </div>
      <h1 class="article-headline">${escapeHtml(art.title)}</h1>
      ${art.subtitle ? `<p class="article-lead-text">${escapeHtml(art.subtitle)}</p>` : ''}
      <div class="article-source-row">
        <span>${meta.authorLabel(art)}</span>
        <span>${escapeHtml(art.issueVol || art.publishedAt)}</span>
      </div>
    </header>

    ${pullQuoteHtml}
    ${serviceCtaHtml}
    ${bulletsHtml}
    ${showcaseHtml}
    ${govInfoHtml}
    ${editorNoteHtml}
    ${tocHtml}

    <div class="article-prose ${isVoice ? 'article-prose-voice' : ''}">
      ${bodyHtml}
    </div>

    ${legalRefsHtml}
    ${serviceCtaHtml}
    ${govInfoHtml}

    <!-- 현장 중개 실무 연계: 터 무료 실무 도구 2종 허브 배너 -->
    <div class="tools-hub-box">
      <div class="tools-hub-header">🧰 현장 공인중개사 무료 실무 도구 (소식지 터 운영진 제작)</div>
      <div class="tools-hub-list">
        <div class="tool-hub-item tool-hub-korealtor">
          <div class="tool-hub-left">
            <span class="tool-hub-icon" style="background:#DBEAFE; border-color:#93C5FD;">🛡️</span>
            <div>
              <div class="tool-hub-eyebrow" style="color:#1D4ED8;">확인·설명서(Ⅰ) 공공데이터 11종 1초 취합</div>
              <div class="tool-hub-title">Korealtor — 과태료 경고 · 한방 퀵 복붙 · PDF 검수</div>
              <div class="tool-hub-desc">주소만 입력하면 대장·토지이용계획 자동 정리, 서버 미저장 무료 웹 도구</div>
            </div>
          </div>
          <a href="https://reuni.kr/korealtor/" target="_blank" rel="noopener noreferrer" class="tool-hub-btn" style="background:#1D4ED8;">열기 ↗</a>
        </div>
        <div class="tool-hub-item">
          <div class="tool-hub-left">
            <span class="tool-hub-icon" style="background:#EFF6FF; border-color:#BFDBFE;">🏡</span>
            <div>
              <div class="tool-hub-eyebrow" style="color:#2563EB;">매물 안내 · 손님 브리핑 1초 관리</div>
              <div class="tool-hub-title">안내부터 매물 현황 정리까지 한 번에 — 중개노트</div>
              <div class="tool-hub-desc">바쁜 현장에서 깜빡하기 쉬운 매물 상태와 손님 브리핑을 깔끔하게 기록</div>
            </div>
          </div>
          <a href="https://no1korealtor.github.io/showing-note/" target="_blank" rel="noopener noreferrer" class="tool-hub-btn">열기 ↗</a>
        </div>
      </div>
    </div>

    <div class="article-share-box">
      <div class="share-box-desc">💡 이 기사가 유용하셨나요? 카톡·스레드·네이버 블로그·페이스북에 공유하거나 앱을 홈 화면에 소장하세요!</div>
      <button type="button" class="btn-share-kakao-big" id="btnShareArticleBottom" style="background:var(--green-800); color:#FFFFFF; border-color:var(--green-800);">
        <span>📤 카톡·Threads·네이버 블로그·페이스북 공유하기</span>
      </button>
    </div>

  `;

  // 본문 인라인 법령 배지 클릭 시 바로 아래서 조문 펼쳐보기 (외부 이동 없음)
  bindInlineLawButtons(detailEl, legalRefs);

  // 갈무리 스크린샷 클릭 시 확대 라이트박스 열기
  detailEl.querySelectorAll('.showcase-slide, .prose-figure').forEach(el => {
    el.addEventListener('click', () => {
      const imgUrl = el.dataset.img || (el.querySelector('img') ? el.querySelector('img').getAttribute('src') : '');
      const imgTitle = el.dataset.title || '실제 화면 미리보기';
      const imgCaption = el.dataset.caption || '';
      if (imgUrl) openImageLightbox(imgUrl, imgTitle, imgCaption);
    });
  });

  // 내부 목차 스크롤
  detailEl.querySelectorAll('.in-toc-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.dataset.target;
      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  const btnShareBottom = document.getElementById('btnShareArticleBottom');
  if (btnShareBottom) {
    btnShareBottom.addEventListener('click', openShareModal);
  }




}

function extractHeadings(md) {
  if (!md) return [];
  return md.split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('## '))
    .map(line => line.replace(/^##\s+/, '').trim());
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildLawMatchers(legalRefs) {
  if (!Array.isArray(legalRefs) || legalRefs.length === 0) return [];
  const list = [];
  legalRefs.forEach((ref, idx) => {
    if (!ref) return;
    const keys = [];
    if (ref.citation) keys.push(String(ref.citation).trim());
    if (Array.isArray(ref.aliases)) {
      ref.aliases.forEach(a => { if (a && String(a).trim()) keys.push(String(a).trim()); });
    }
    keys.forEach(k => {
      if (k.length >= 2) list.push({ key: k, idx });
    });
  });
  // 긴 표현부터 우선 매칭하여 부분 충돌 방지
  list.sort((a, b) => b.key.length - a.key.length);
  return list;
}

function injectInlineLawTriggers(htmlStr, legalRefs) {
  const matchers = buildLawMatchers(legalRefs);
  if (matchers.length === 0) return { html: htmlStr, hasLaw: false };

  // 조문 번호가 '제24조의2'처럼 가지조문으로 이어지는 경우 오매칭 방지
  const pattern = new RegExp(`(?:${matchers.map(m => escapeRegex(escapeHtml(m.key))).join('|')})(?!의\\d+)`, 'g');
  const keyToIdx = new Map();
  matchers.forEach(m => {
    const esc = escapeHtml(m.key);
    if (!keyToIdx.has(esc)) keyToIdx.set(esc, m.idx);
  });

  let hasLaw = false;
  // HTML 태그(<...>) 내부는 건드리지 않고 텍스트 구간만 치환
  const replaced = htmlStr.replace(/(<[^>]+>)|([^<]+)/g, (whole, tag, textPart) => {
    if (tag) return tag;
    return textPart.replace(pattern, (matched) => {
      const idx = keyToIdx.get(matched);
      if (idx === undefined) return matched;
      hasLaw = true;
      return `<button type="button" class="law-inline-btn" data-law-idx="${idx}" aria-expanded="false"><span class="law-inline-ico">📜</span><span>${matched}</span><span class="law-inline-caret">조문 보기 ▾</span></button>`;
    });
  });

  return { html: replaced, hasLaw };
}

function bindInlineLawButtons(rootEl, legalRefs) {
  if (!rootEl || !Array.isArray(legalRefs) || legalRefs.length === 0) return;

  rootEl.querySelectorAll('.law-inline-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(btn.dataset.lawIdx, 10);
      const ref = legalRefs[idx];
      if (!ref) return;

      const block = btn.closest('p, ul, ol, blockquote, .prose-table-wrap, .prose-disclaimer');
      if (!block) return;
      let slot = block.nextElementSibling;
      if (!slot || !slot.classList.contains('law-inline-slot')) {
        slot = document.createElement('div');
        slot.className = 'law-inline-slot';
        block.insertAdjacentElement('afterend', slot);
      }

      const alreadySameOpen = btn.classList.contains('is-open');

      // 같은 블록 내 다른 버튼 초기화
      block.querySelectorAll('.law-inline-btn').forEach(b => {
        b.classList.remove('is-open');
        b.setAttribute('aria-expanded', 'false');
        const c = b.querySelector('.law-inline-caret');
        if (c) c.textContent = '조문 보기 ▾';
      });

      if (alreadySameOpen) {
        slot.innerHTML = '';
        return;
      }

      btn.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      const caret = btn.querySelector('.law-inline-caret');
      if (caret) caret.textContent = '접기 ▴';

      slot.innerHTML = `
        <div class="law-inline-card">
          <div class="law-inline-card-head">
            <div>
              <div class="law-inline-card-citation">📜 ${escapeHtml(ref.citation || '')}</div>
              ${ref.title ? `<div class="law-inline-card-sub">${escapeHtml(ref.title)}</div>` : ''}
            </div>
            <button type="button" class="law-inline-close">접기 ✕</button>
          </div>
          ${ref.summary ? `<div class="law-inline-summary">💡 핵심 요지: ${escapeHtml(ref.summary)}</div>` : ''}
          <div class="law-inline-text">${escapeHtml(ref.text || '')}</div>
        </div>
      `;

      const closeBtn = slot.querySelector('.law-inline-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          slot.innerHTML = '';
          btn.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
          if (caret) caret.textContent = '조문 보기 ▾';
        });
      }
    });
  });

  // 하단 details 아코디언 라벨 토글
  rootEl.querySelectorAll('.law-ref-accordion').forEach(det => {
    det.addEventListener('toggle', () => {
      const badge = det.querySelector('.law-ref-sum-toggle');
      if (badge) badge.textContent = det.open ? '접기 ▴' : '조문 펼치기 ▾';
    });
  });
}

function formatInlineMarkdown(rawLine, legalRefs = []) {
  const formatted = escapeHtml(rawLine)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="prose-link">$1 ↗</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  return injectInlineLawTriggers(formatted, legalRefs);
}

function isMarkdownTableSeparator(line) {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

function parseTableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
}

function renderMarkdown(md, isVoice = false, legalRefs = []) {
  if (!md) return '';
  const normalized = md.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  let html = '';
  let secIdx = 0;
  let inUl = false;
  let ulHasLaw = false;
  let inOl = false;
  let olHasLaw = false;

  const closeLists = () => {
    if (inUl) {
      html += '</ul>' + (ulHasLaw ? '<div class="law-inline-slot"></div>' : '');
      inUl = false;
      ulHasLaw = false;
    }
    if (inOl) {
      html += '</ol>' + (olHasLaw ? '<div class="law-inline-slot"></div>' : '');
      inOl = false;
      olHasLaw = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      closeLists();
      continue;
    }

    // :::law[조문명 | 요약] ... ::: 직접 인라인 법령 아코디언 블록
    const lawBlockMatch = line.match(/^:::law\[(.+?)\]\s*$/);
    if (lawBlockMatch) {
      closeLists();
      const headParts = lawBlockMatch[1].split('|').map(s => s.trim());
      const cite = headParts[0] || '관련 법령';
      const titleSub = headParts[1] || '';
      const bodyLines = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== ':::') {
        bodyLines.push(lines[j]);
        j++;
      }
      i = j;
      html += `
        <details class="law-ref-accordion prose-law-block">
          <summary>
            <div class="law-ref-sum-left">
              <span class="law-ref-sum-cite">📜 ${escapeHtml(cite)}</span>
              ${titleSub ? `<span class="law-ref-sum-title">${escapeHtml(titleSub)}</span>` : ''}
            </div>
            <span class="law-ref-sum-toggle">조문 펼치기 ▾</span>
          </summary>
          <div class="law-ref-accordion-body">
            <div class="law-inline-text">${escapeHtml(bodyLines.join('\n').trim())}</div>
          </div>
        </details>
      `;
      continue;
    }

    // 마크다운 표 (Table)
    if (line.includes('|') && i + 1 < lines.length && isMarkdownTableSeparator(lines[i + 1])) {
      closeLists();
      const headers = parseTableCells(line);
      let tableHasLaw = false;
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      i--; // outer loop will increment

      const thHtml = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
      const trHtml = rows.map(cells => {
        const tds = cells.map(c => {
          const res = formatInlineMarkdown(c, legalRefs);
          if (res.hasLaw) tableHasLaw = true;
          return `<td>${res.html}</td>`;
        }).join('');
        return `<tr>${tds}</tr>`;
      }).join('');

      html += `<div class="prose-table-wrap"><table class="prose-table"><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></div>${tableHasLaw ? '<div class="law-inline-slot"></div>' : ''}`;
      continue;
    }

    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      closeLists();
      const altTxt = escapeHtml(imgMatch[1] || '화면 미리보기');
      const imgSrc = escapeHtml(imgMatch[2]);
      html += `<figure class="prose-figure" data-img="${imgSrc}" data-title="${altTxt}" data-caption="${altTxt}"><img src="${imgSrc}" alt="${altTxt}" loading="lazy" />${imgMatch[1] ? `<figcaption>${altTxt}</figcaption>` : ''}</figure>`;
      continue;
    }

    if (/^[-*_]{3,}$/.test(line)) {
      closeLists();
      html += '<hr class="prose-hr" />';
      continue;
    }

    if (line.startsWith('## ')) {
      closeLists();
      html += `<h2 id="sec-${secIdx}">${escapeHtml(line.replace(/^##\s+/, ''))}</h2>`;
      secIdx++;
    } else if (line.startsWith('### ')) {
      closeLists();
      html += `<h3 class="prose-h3">${escapeHtml(line.replace(/^###\s+/, ''))}</h3>`;
    } else if (line.startsWith('> ')) {
      closeLists();
      const res = formatInlineMarkdown(line.replace(/^>\s+/, ''), legalRefs);
      html += `<blockquote class="prose-inline-quote">${res.html}</blockquote>${res.hasLaw ? '<div class="law-inline-slot"></div>' : ''}`;
    } else if (line.startsWith('※')) {
      closeLists();
      const res = formatInlineMarkdown(line, legalRefs);
      html += `<div class="prose-disclaimer">${res.html}</div>${res.hasLaw ? '<div class="law-inline-slot"></div>' : ''}`;
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (inOl) closeLists();
      if (!inUl) { html += '<ul style="margin:8px 0 16px 20px; line-height:1.8;">'; inUl = true; }
      const res = formatInlineMarkdown(line.replace(/^[-*]\s+/, ''), legalRefs);
      if (res.hasLaw) ulHasLaw = true;
      html += `<li style="margin-bottom:8px;">${res.html}</li>`;
    } else if (/^\d+\.\s+/.test(line)) {
      if (inUl) closeLists();
      if (!inOl) { html += '<ol class="prose-ol">'; inOl = true; }
      const res = formatInlineMarkdown(line.replace(/^\d+\.\s+/, ''), legalRefs);
      if (res.hasLaw) olHasLaw = true;
      html += `<li>${res.html}</li>`;
    } else {
      closeLists();
      const res = formatInlineMarkdown(line, legalRefs);
      let txt = res.html;
      if (!isVoice && !res.hasLaw) {
        txt = txt.replace(/\s+([가-하]\.|\d+\.)\s+/g, '<br/><br/><strong>$1</strong> ');
      }
      html += `<p style="margin-bottom:${isVoice ? '22px' : '18px'}; line-height:${isVoice ? '1.95' : '1.85'}; font-size:1.02rem; word-break:keep-all; color:#22252A;">${txt}</p>${res.hasLaw ? '<div class="law-inline-slot"></div>' : ''}`;
    }
  }
  closeLists();
  return html;
}

function openImageLightbox(url, title, caption) {
  const modal = document.getElementById('modalImageLightbox');
  const img = document.getElementById('lightboxImg');
  const tEl = document.getElementById('lightboxTitle');
  const cEl = document.getElementById('lightboxCaption');
  if (!modal || !img) return;
  img.src = url;
  img.alt = title || '화면 미리보기';
  if (tEl) tEl.textContent = title || '실제 화면 미리보기';
  if (cEl) cEl.textContent = caption || '';
  modal.classList.remove('hidden');
}

function closeImageLightbox() {
  const modal = document.getElementById('modalImageLightbox');
  if (modal) modal.classList.add('hidden');
}

function bindEvents() {
  document.getElementById('btnGoHome').addEventListener('click', () => {
    state.currentCategory = 'ALL';
    updateCategoryTabUI();
    switchView('viewHome');
    renderAll();
  });

  document.getElementById('categoryTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    state.currentCategory = btn.dataset.cat;
    updateCategoryTabUI();
    switchView('viewHome');
    renderAll();
  });

  const searchInput = document.getElementById('searchInput');
  const btnClear = document.getElementById('btnClearSearch');
  searchInput.addEventListener('input', () => {
    state.searchQuery = searchInput.value;
    btnClear.classList.toggle('hidden', !state.searchQuery);
    switchView('viewHome');
    renderAll();
  });
  btnClear.addEventListener('click', () => {
    searchInput.value = '';
    state.searchQuery = '';
    btnClear.classList.add('hidden');
    renderAll();
  });

  document.getElementById('btnBackToList').addEventListener('click', () => {
    switchView('viewHome');
    renderAll();
  });

  document.getElementById('btnFontSizeToggle').addEventListener('click', () => {
    const scales = [1, 1.12, 1.25];
    const next = (scales.indexOf(state.fontScale) + 1) % scales.length;
    state.fontScale = scales[next];
    document.documentElement.style.setProperty('--font-scale', state.fontScale);
    showToast(`글자 크기: ${Math.round(state.fontScale * 100)}%`);
  });

  const btnOpenShare = document.getElementById('btnOpenShareModal');
  if (btnOpenShare) {
    btnOpenShare.addEventListener('click', openShareModal);
  }
  const btnCloseShare = document.getElementById('btnCloseShareModal');
  if (btnCloseShare) {
    btnCloseShare.addEventListener('click', closeShareModal);
  }
  const btnShareKakao = document.getElementById('btnShareKakaoCustom');
  if (btnShareKakao) {
    btnShareKakao.addEventListener('click', () => shareToPlatform('kakao'));
  }
  const btnShareThreads = document.getElementById('btnShareThreads');
  if (btnShareThreads) {
    btnShareThreads.addEventListener('click', () => shareToPlatform('threads'));
  }
  const btnShareFacebook = document.getElementById('btnShareFacebook');
  if (btnShareFacebook) {
    btnShareFacebook.addEventListener('click', () => shareToPlatform('facebook'));
  }
  const btnShareNaverLink = document.getElementById('btnShareNaverLink');
  if (btnShareNaverLink) {
    btnShareNaverLink.addEventListener('click', () => shareToPlatform('naver_link'));
  }
  const btnShareNaverCopy = document.getElementById('btnShareNaverCopy');
  if (btnShareNaverCopy) {
    btnShareNaverCopy.addEventListener('click', () => shareToPlatform('naver_copy'));
  }
  const btnInstallPrompt = document.getElementById('btnTriggerInstallPrompt');
  if (btnInstallPrompt) {
    btnInstallPrompt.addEventListener('click', triggerPwaInstall);
  }

  document.getElementById('btnBookmarkDetail').addEventListener('click', () => {
    if (!state.currentArticleId) return;
    const idx = state.bookmarks.indexOf(state.currentArticleId);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      showToast('스크랩이 해제되었습니다.');
    } else {
      state.bookmarks.push(state.currentArticleId);
      showToast('⭐ 기사를 스크랩했습니다.');
    }
    saveBookmarks();
    updateBookmarkButton();
    renderAll();
  });

  document.getElementById('btnToggleTocDrawer').addEventListener('click', () => {
    renderDrawerToc();
    document.getElementById('modalTocDrawer').classList.remove('hidden');
  });
  document.getElementById('btnCloseTocDrawer').addEventListener('click', () => {
    document.getElementById('modalTocDrawer').classList.add('hidden');
  });

  const btnCloseLightbox = document.getElementById('btnCloseLightbox');
  if (btnCloseLightbox) {
    btnCloseLightbox.addEventListener('click', closeImageLightbox);
  }
  const modalLightbox = document.getElementById('modalImageLightbox');
  if (modalLightbox) {
    modalLightbox.addEventListener('click', (e) => {
      if (e.target === modalLightbox) closeImageLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeImageLightbox();
  });
}

function updateCategoryTabUI() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cat === state.currentCategory);
  });
}

function updateBookmarkButton() {
  const btn = document.getElementById('btnBookmarkDetail');
  if (!btn || !state.currentArticleId) return;
  const isBm = state.bookmarks.includes(state.currentArticleId);
  btn.textContent = isBm ? '⭐ 스크랩됨' : '☆ 스크랩';
}

function renderDrawerToc() {
  const body = document.getElementById('drawerTocBody');
  const cats = ['동네소식', '실무도구·서비스', '현장의 목소리', '행정처분', '과태료', '가계약', '상가·권리금', '주택임대차', '중개책임·보수', '계약·실무소식'];

  body.innerHTML = cats.map(cat => {
    const list = state.articles.filter(a => a.category === cat);
    if (list.length === 0) return '';
    return `
      <div style="margin-bottom:16px;">
        <h4 style="color:var(--green-900); border-bottom:2px solid var(--gold-500); padding-bottom:4px; margin-bottom:8px; font-size:0.92rem;">
          📌 ${escapeHtml(cat)} (${list.length}건)
        </h4>
        <ul style="list-style:none; display:flex; flex-direction:column; gap:6px;">
          ${list.map(art => `
            <li class="drawer-item" data-id="${art.id}" style="padding:8px 10px; background:#FAF8F5; border:1px solid #ECE7DE; border-radius:6px; cursor:pointer; font-size:0.86rem; font-weight:600;">
              ${escapeHtml(art.title)}
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }).join('');

  body.querySelectorAll('.drawer-item').forEach(item => {
    item.addEventListener('click', () => {
      document.getElementById('modalTocDrawer').classList.add('hidden');
      openArticle(item.dataset.id);
    });
  });
}

function switchView(viewId) {
  ['viewHome', 'viewArticleDetail'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== viewId);
  });
  if (viewId === 'viewHome') {
    state.currentArticleId = null;
    updateDynamicSeoMeta(null);
  }
}

function showToast(msg) {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast-bubble';
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// 기본 수록 기사 (오프라인 폴백 포함)
const INITIAL_ARTICLES = [
  {
    "id": "art-local-sungsan-moa-202612",
    "docType": "동네소식",
    "category": "동네소식",
    "issueVol": "2026. 12 동네 소식 브리핑",
    "caseNumber": "서울 마포구 성산동 165-72 일대 · 서울시 2026.12.25 보도자료",
    "isFeatured": true,
    "publishedAt": "2026-12-26",
    "title": "성산동 모아주택, 이제부터 무엇이 달라질까?",
    "subtitle": "사업시행계획안 통합심의 통과… 앞으로 남은 절차와 입주권 양도 시 주의사항",
    "editorNote": "성산동 165-72번지 일대 모아주택(1구역)이 사업성 보정계수까지 반영한 통합심의를 통과하며 사업이 한층 구체화됐습니다. 다만 마포구는 2025년 10월 16일부터 투기과열지구로 지정되어 있고, 가로주택정비사업은 일반 재개발과 달리 '조합설립인가 후'부터 조합원 지위 양도가 제한되므로, 매매 상담 시 반드시 아래 법령 조문과 예외 요건을 현장에서 함께 확인하시기 바랍니다.",
    "summaryBullets": [
      "성산동 165-72번지 일대(1구역) 가로주택정비사업이 사업성 보정계수를 적용한 통합심의를 통과해 지하 5층·지상 29층, 6개 동, 총 556세대(임대 108세대 포함) 공급 계획이 확정됐습니다.",
      "가로주택정비사업은 별도의 관리처분계획인가 없이 사업시행계획인가에 관리처분 사항이 함께 포함되며, 앞으로 인가·이주·철거·착공·분양 순으로 진행됩니다.",
      "투기과열지구 내 가로주택정비사업은 조합설립인가 이후 양수 시 원칙적으로 조합원 지위 승계가 제한되므로, 매매 전 1세대 1주택(5년 소유·3년 거주) 등 법정 예외 요건 확인이 필수입니다."
    ],
    "legalRefs": [
      {
        "citation": "「빈집 및 소규모주택 정비에 관한 특례법」 제24조",
        "aliases": ["제24조", "소규모주택정비법 제24조"],
        "title": "조합원의 자격 등 (투기과열지구 조합설립인가 후 양도 제한 및 예외)",
        "summary": "투기과열지구 내 가로주택정비사업에서 조합설립인가 후 건축물·토지를 양수한 사람은 원칙적으로 조합원이 될 수 없으며, 1세대 1주택 장기보유·거주, 불가피한 이전, 상속·이혼 등 법정 예외에 해당할 때만 조합원 지위가 승계됩니다.",
        "text": "① 조합원은 토지등소유자(소규모재건축사업의 경우에는 소규모재건축사업에 동의한 자만 해당한다)로 하되, 다음 각 호의 어느 하나에 해당하는 때에는 그 여러 명을 대표하는 1명을 조합원으로 본다.\n1. 토지 또는 건축물의 소유권과 지상권이 여러 명의 공유에 속하는 때\n2. 여러 명의 토지등소유자가 1세대에 속하는 때. 이 경우 동일한 세대별 주민등록표상에 등재되어 있지 아니한 배우자 및 미혼인 19세 미만의 직계비속은 1세대로 보며, 1세대로 구성된 여러 명의 토지등소유자가 조합설립인가 후 세대를 분리하여 동일한 세대에 속하지 아니하는 때에도 이혼 및 19세 이상 자녀의 분가(세대별 주민등록을 달리하며 실거주지를 분가한 경우로 한정한다)를 제외하고는 1세대로 본다.\n3. 조합설립인가 후 1명의 토지등소유자로부터 토지 또는 건축물의 소유권이나 지상권을 양수하여 여러 명이 소유하게 된 때\n\n② 「주택법」 제63조제1항에 따른 투기과열지구(이하 “투기과열지구”라 한다)로 지정된 지역에서 가로주택정비사업, 소규모재건축사업 또는 소규모재개발사업을 시행하는 경우 조합설립인가 후 해당 사업의 건축물 또는 토지를 양수(매매ㆍ증여 그 밖의 권리의 변동을 수반하는 모든 행위를 포함하되, 상속ㆍ이혼으로 인한 양도ㆍ양수의 경우는 제외한다. 이하 이 조에서 같다)한 자는 제1항에도 불구하고 조합원이 될 수 없다. 다만, 양도인이 다음 각 호의 어느 하나에 해당하는 경우 그 양도인으로부터 그 건축물 또는 토지를 양수한 자는 그러하지 아니하다.\n1. 세대원(세대주가 포함된 세대의 구성원을 말한다. 이하 이 조에서 같다)의 근무상 또는 생업상의 사정이나 질병치료(「의료법」 제3조에 따른 의료기관의 장이 1년 이상의 치료나 요양이 필요하다고 인정하는 경우로 한정한다)ㆍ취학ㆍ결혼으로 세대원 모두 해당 사업시행구역이 위치하지 아니한 특별시ㆍ광역시ㆍ특별자치시ㆍ특별자치도ㆍ시 또는 군으로 이전하는 경우\n2. 상속으로 취득한 주택으로 세대원 모두 이전하는 경우\n3. 세대원 모두 해외로 이주하거나 세대원 모두 2년 이상 해외에 체류하는 경우\n4. 1세대(제1항제2호에 따라 1세대에 속하는 때를 말한다) 1주택자로서 양도하는 주택에 대한 소유기간 및 거주기간(「주민등록법」 제7조에 따른 주민등록표를 기준으로 하며, 소유자가 거주하지 아니하고 소유자의 배우자나 직계존비속이 해당 주택에 거주한 경우에는 그 기간을 합산한다)이 대통령령으로 정하는 기간 이상인 경우(소유자가 피상속인으로부터 주택을 상속받아 소유권을 취득한 경우에는 피상속인의 주택의 소유기간 및 거주기간을 합산한다)\n5. 그 밖에 불가피한 사정으로 양도하는 경우로서 대통령령으로 정하는 경우"
      },
      {
        "citation": "「빈집 및 소규모주택 정비에 관한 특례법」 제29조",
        "aliases": ["제29조", "소규모주택정비법 제29조"],
        "title": "사업시행계획인가 (통합심의 반영, 30일 이상 공람 및 고시)",
        "summary": "사업시행자는 사업시행계획서를 작성해 관할 시장·군수·구청장의 인가를 받아야 하며, 통합심의를 거친 경우 그 심의 내용에 따라 인가하고 30일 이상 주민 공람 및 지방자치단체 공보 고시 절차를 거칩니다.",
        "text": "① 사업시행자(사업시행자가 시장ㆍ군수등인 경우는 제외한다)는 소규모주택정비사업을 시행하는 경우에는 제30조에 따른 사업시행계획서(이하 “사업시행계획서”라 한다)를 작성하여 시장ㆍ군수등의 인가를 받아야 한다. 인가받은 사항을 변경하거나 사업을 중지 또는 폐지하려는 경우에도 또한 같다. 다만, 대통령령으로 정하는 경미한 사항을 변경하는 경우에는 시장ㆍ군수등에게 신고하여야 한다.\n② 시장ㆍ군수등은 제1항에 따른 사업시행계획인가를 하려는 때에는 국토교통부령으로 정하는 바에 따라 관계 서류의 사본을 30일 이상 일반인이 공람할 수 있도록 하여야 하며, 공람기간 내에 토지등소유자 및 이해관계인이 제출하는 의견을 검토하여야 한다.\n③ 시장ㆍ군수등은 제1항에 따른 사업시행계획인가를 하려는 경우 도시ㆍ군관리계획 결정 또는 지형도면 고시 사항이 있으면 관계 행정기관의 장과 협의하여야 하며, 협의 요청을 받은 행정기관의 장은 특별한 사유가 없으면 요청받은 날부터 20일 이내에 의견을 회신하여야 한다.\n④ 시장ㆍ군수등은 제1항에 따른 사업시행계획인가를 하거나 사업시행계획서를 작성할 때 그 소규모주택정비사업이 제26조에 따른 통합심의 대상에 해당하면 같은 조에 따라 심의된 내용에 따라야 한다.\n⑤ 시장ㆍ군수등은 제1항에 따른 사업시행계획인가를 하거나 사업을 변경ㆍ중지 또는 폐지하는 경우에는 국토교통부령으로 정하는 방법 및 절차에 따라 그 내용을 해당 지방자치단체의 공보에 고시하여야 한다."
      },
      {
        "citation": "「빈집 및 소규모주택 정비에 관한 특례법」 제34조",
        "aliases": ["제34조", "소규모주택정비법 제34조"],
        "title": "사업시행계획인가에 따른 처분 등 (관리처분계획 통합 처리)",
        "summary": "가로주택정비사업은 일반 재개발과 달리 별도의 관리처분계획인가 단계를 두지 않고, 제29조에 따라 인가된 사업시행계획(관리처분계획 내용 포함)에 따라 조성된 대지 및 건축물을 처분·관리하고 토지등소유자에게 공급합니다.",
        "text": "① 가로주택정비사업, 소규모재건축사업 또는 소규모재개발사업의 사업시행자는 사업의 시행으로 조성된 대지 및 건축물을 사업시행계획인가에 따라 처분 또는 관리하여야 한다.\n② 가로주택정비사업, 소규모재건축사업 또는 소규모재개발사업의 사업시행자는 사업의 시행으로 건설된 건축물을 제29조에 따라 인가된 관리처분계획에 따라 토지등소유자에게 공급하여야 한다.\n③ 사업시행자는 사업시행구역에 토지등소유자 외의 자로서 토지 또는 건축물에 대하여 권리를 가진 자가 있는 경우에는 그 자에게 건축물을 공급하고 남은 건축물을 토지등소유자 외의 자에게 공급할 수 있다. 이 경우 공급 방법 및 절차 등에 관하여는 대통령령으로 정한다.\n④ 제1항부터 제3항까지의 규정에 따른 대지 및 건축물의 처분ㆍ관리 및 공급 등에 관하여는 「도시 및 주거환경정비법」 제86조제2항 및 제3항, 제87조를 준용한다.\n⑤ 제1항부터 제4항까지의 규정에 따른 처분 또는 관리에 의하여 소유권을 이전받은 자는 「주택법」 제54조에도 불구하고 주택을 공급받을 수 있다.\n⑥ 사업시행자는 제2항에 따라 토지등소유자에게 공급하고 남은 주택(제3항에 따라 토지등소유자 외의 자에게 공급하는 주택은 제외한다)을 대통령령으로 정하는 바에 따라 임대주택으로 공급하여야 한다."
      },
      {
        "citation": "「빈집 및 소규모주택 정비에 관한 특례법 시행령」 제22조",
        "aliases": ["같은 법 시행령 제22조", "시행령 제22조"],
        "title": "조합원의 자격 등 (1세대 1주택 5년 소유·3년 거주, 사업지연 2년, 경매·공매, 지정 전 계약 예외)",
        "summary": "1세대 1주택자의 장기보유·거주 기준(소유 5년 이상·거주 3년 이상)과 조합설립인가 후 2년 이상 사업시행계획인가 미신청, 채무 불이행 경매·공매, 투기과열지구 지정 전 거래계약 체결 후 거래신고 등 조합원 지위 승계 예외 사유를 구체적으로 정하고 있습니다.",
        "text": "① 법 제24조제2항제4호에서 “대통령령으로 정하는 기간”이란 다음 각 호의 구분에 따른 기간을 말한다.\n1. 소유기간: 5년\n2. 거주기간: 3년\n\n② 제1항제2호의 거주기간은 「주민등록법」 제7조제1항에 따른 주민등록표를 기준으로 산정한다.\n\n③ 법 제24조제2항제5호에서 “대통령령으로 정하는 경우”란 다음 각 호의 경우를 말한다.\n1. 조합설립인가일부터 양도일까지 법 제29조에 따른 사업시행계획인가(이하 “사업시행계획인가”라 한다) 신청이 없는 경우로서 그 기간이 2년 이상이고, 해당 사업의 건축물을 2년 이상 계속하여 소유하고 있는 경우\n2. 사업시행계획인가일부터 양도일까지 착공신고(「건축법」 제21조에 따른 착공신고를 말한다)를 하지 않은 경우로서 그 기간이 2년 이상이고, 해당 사업의 건축물 또는 토지를 2년 이상 계속하여 소유하고 있는 경우\n3. 착공신고를 한 날부터 양도일까지 준공인가를 받지 않은 경우로서 그 기간이 3년 이상이고, 해당 사업의 토지를 3년 이상 계속하여 소유하고 있는 경우\n4. 국가ㆍ지방자치단체 및 금융기관에 대한 채무를 이행하지 못하여 해당 사업의 건축물 또는 토지가 경매되거나 공매되는 경우\n5. 「주택법」 제63조제1항에 따른 투기과열지구로 지정되기 전에 건축물 또는 토지의 거래계약을 체결하고 투기과열지구로 지정된 후 「부동산 거래신고 등에 관한 법률」 제3조에 따라 부동산 거래신고를 한 경우"
      }
    ],
    "contentMarkdown": "마포구 성산동 165-72번지 일대 모아주택 사업이 새로운 단계로 나아가고 있다.\n\n성산동 165-72번지 일대는 노후 건축물이 밀집하고 도로 등 기반시설이 부족해 주거환경이 열악했지만, 기존 재개발 방식으로는 사업 추진이 어려웠던 지역이다. 2024년 2월 성산동 160-4번지 일대 모아타운 관리계획이 지정·고시됐으며, 현재 4개 모아주택 사업구역이 추진되고 있다.\n\n그중 1구역인 성산동 165-72번지 일대 가로주택정비사업은 2025년 7월 통합심의를 통과한 데 이어, 2026년 12월 24일 추가 심의를 통해 사업성 보정계수를 적용한 사업계획을 확정했다.\n\n계획에 따르면 지하 5층, 지상 29층, 6개 동 규모로 총 556세대가 공급될 예정이다. 임대주택은 108세대이며, 도서관 등 공동이용시설도 조성할 계획이다.\n\n그렇다면 이제 주민과 부동산 매수 예정자들이 관심을 가져야 할 부분은 무엇일까?\n\n단순히 사업계획이 심의를 통과했다는 사실보다 앞으로 남은 사업 절차와 그 과정에서 발생할 수 있는 재산권 변동, 특히 조합원 지위와 입주권 양도 가능 여부를 살펴볼 필요가 있다.\n\n## 1. 통합심의 통과와 사업시행계획인가는 다르다\n\n먼저 구분해야 할 것이 있다.\n\n통합심의는 건축계획과 교통, 도시계획 등 사업 추진에 필요한 사항을 관계 부서와 위원회에서 종합적으로 검토하는 절차다.\n\n이번 통합심의 통과로 사업계획의 구체적인 방향이 마련됐지만, 이후 사업시행계획인가 신청과 관할청의 정식 인가 절차가 남아 있다.\n\n사업시행계획인가는 실제 아파트 건설을 위한 사업계획을 행정청이 승인하는 중요한 절차다.\n\n가로주택정비사업은 일반 재개발과 달리 관리처분 관련 사항을 사업시행계획에 포함해 처리하므로 별도의 관리처분계획인가 단계를 따로 거치지 않는다는 특징이 있다.\n\n## 2. 사업시행계획인가 이후에는 어떻게 진행될까?\n\n사업시행계획인가가 나면 사업은 본격적인 실행 단계로 넘어간다.\n\n| 단계 | 주요 진행 내용 |\n|---|---|\n| ① 사업시행계획인가 | 사업계획 및 관리처분 관련 사항 인가 |\n| ② 이주 | 조합원 이주, 이주비 대출, 세입자 보상 및 퇴거 |\n| ③ 철거 | 석면 조사 및 기존 건축물 철거 |\n| ④ 착공 | 착공신고 후 아파트 신축공사 시작 |\n| ⑤ 분양 | 조합원 동·호수 배정 및 잔여 세대 일반분양 |\n| ⑥ 준공 및 입주 | 준공인가, 잔금 납부 및 신축 아파트 입주 |\n| ⑦ 이전고시 및 청산 | 소유권 이전등기, 사업비 정산 및 조합 해산 |\n\n여기서 주민들이 특히 관심을 가져야 할 부분은 이주와 분담금이다.\n\n이주비는 일반적으로 대출 형태로 지원되기 때문에 대출 한도와 이자 부담 조건을 확인해야 한다. 또한 사업시행계획인가 당시의 추정 분담금이 최종 금액을 의미하는 것은 아니다. 공사비 증액과 금융비용 등에 따라 실제 부담액은 달라질 수 있다.\n\n## 3. 가장 중요한 문제, 입주권 양도는 자유로울까?\n\n사업이 진척되면 자연스럽게 매매에 관한 관심도 커진다.\n\n특히 가로주택정비사업은 일반 재개발과 조합원 지위 양도 제한의 기준 시점이 다르다는 점을 알아둘 필요가 있다.\n\n일반적인 재개발사업은 투기과열지구에서 관리처분계획인가 이후 조합원 지위 양도가 제한되는 반면, 가로주택정비사업은 「빈집 및 소규모주택 정비에 관한 특례법」 제24조에 따라 조합설립인가 이후의 양도에 관한 제한 규정을 적용받는다.\n\n즉, 사업시행계획인가가 나야 비로소 양도가 제한되는 것이 아니다.\n\n투기과열지구 내 가로주택정비사업에서 조합설립인가 후 해당 건축물이나 토지를 양수한 사람은 원칙적으로 조합원 자격을 승계할 수 없다.\n\n다만 법에서 정한 예외가 있다.\n\n### 조합원 지위 양도가 가능한 주요 예외\n\n- **1세대 1주택자** : 해당 주택을 5년 이상 소유하고 3년 이상 거주한 경우\n- **사업 지연** : 조합설립인가 후 2년 이상 사업시행계획인가 신청이 없었던 경우 등 법령에서 정한 사업 지연 요건을 충족한 경우\n- **경매·공매** : 금융기관 등에 대한 채무 불이행으로 부동산이 경매 또는 공매되는 경우\n- **투기과열지구 지정 전 계약** : 투기과열지구 지정 전에 거래계약을 체결하고 지정 이후 부동산 거래신고를 한 경우\n- **상속·이혼** : 법에서 정한 상속 및 이혼에 따른 양도·양수의 경우\n\n이러한 예외는 각각 별도의 법정 요건을 충족해야 하므로 단순히 장기간 보유했다는 이유만으로 조합원 지위 승계가 가능한 것은 아니다.\n\n## 4. 성산동 165-72번지 일대, 매매할 때 무엇을 확인해야 할까?\n\n특히 마포구는 2025년 10월 16일부터 투기과열지구로 지정되어 있다.\n\n성산동 165-72번지 일대는 2024년 조합설립인가를 받은 사업장으로 확인된다. 따라서 투기과열지구 지정 전후의 거래 시점과 조합설립인가 시점을 함께 살펴봐야 한다.\n\n매매를 진행할 때는 다음 사항을 반드시 확인할 필요가 있다.\n\n1. 해당 부동산이 실제 사업시행구역에 포함되는지\n2. 조합설립인가 및 변경인가 내용\n3. 매매계약 체결일과 부동산 거래신고일\n4. 매도인의 1세대 1주택 여부 및 소유·거주 기간\n5. 법정 예외 사유 해당 여부\n6. 매수인의 조합원 자격 및 분양대상자 지위 승계 가능 여부\n\n여기서 중요한 것은 부동산 매매 자체가 무조건 금지되는 것과 매수인의 조합원 지위 승계가 제한되는 것은 서로 다른 문제라는 점이다.\n\n매매계약을 체결했다고 해서 반드시 기존 소유자의 조합원 지위와 신축 아파트 분양자격까지 승계되는 것은 아니다.\n\n따라서 매수 예정자는 계약 전에 조합원 자격 승계 가능 여부를 반드시 확인해야 한다.\n\n## 5. 앞으로 우리가 주목해야 할 것\n\n성산동 165-72번지 일대 모아주택은 이제 사업계획을 구체화하고 실제 인허가 절차를 진행하는 중요한 시점에 와 있다.\n\n앞으로는 사업시행계획인가 여부와 함께 이주 시기, 세입자 보상, 조합원 분담금, 일반분양 계획 등을 지속적으로 살펴볼 필요가 있다.\n\n특히 부동산 거래에서는 단순히 모아타운에 포함된 지역인지 여부만 확인해서는 안 된다. 개별 모아주택 사업구역에 포함되는지, 조합원 자격을 승계할 수 있는지, 향후 분양대상자로 인정받을 수 있는지까지 확인해야 한다.\n\n**사업의 진행 단계를 아는 것만큼 중요한 것은 그 단계에서 내 부동산의 권리가 어떻게 달라지는지 아는 것이다.**\n\n동네의 변화를 살피고, 부동산의 가치를 판단하는 데 도움이 되는 정보를 앞으로도 꾸준히 전하겠습니다.\n\n---\n\n*자료 및 법령 참고*\n- 서울시 2026년 12월 25일 성산동 모아주택 관련 보도자료\n- 「빈집 및 소규모주택 정비에 관한 특례법」 제24조, 제29조, 제34조\n- 같은 법 시행령 제22조\n\n※ 본 기사는 일반적인 제도 안내이며, 개별 부동산의 조합원 지위 및 분양자격은 거래 시점, 사업 진행 단계, 권리관계와 법정 예외 요건에 따라 달라질 수 있습니다. 실제 계약 전에는 관할 구청 및 조합을 통한 확인이 필요합니다.",
    "specialClause": "",
    "relatedLinks": []
  },
  {
    "id": "art-tool-korealtor",
    "docType": "서비스소개",
    "category": "실무도구·서비스",
    "issueVol": "2026. 12 실무도구 특집",
    "caseNumber": "무료 실무 웹도구 · reuni.kr/korealtor",
    "isFeatured": false,
    "publishedAt": "2026-12-24",
    "title": "주소만 입력하면 확인·설명서(Ⅰ) 공공데이터 11종을 1초 만에 — 무료 실무 웹도구 「Korealtor」 공개",
    "subtitle": "건축물대장·V-World 실시간 자동 취합부터 과태료 예방 경고 레이더, 한방 25항목 퀵 복붙, 한방 PDF 자동 검수까지 현업 공인중개사를 위해 직접 만들었습니다",
    "editorNote": "계약서 한 건을 쓸 때마다 건축물대장, 토지대장, 토지이용계획확인원, 공시가격 사이트를 오가며 숫자를 옮겨 적고, 혹시 토지거래허가구역이나 위반건축물을 놓쳐 과태료를 맞지 않을까 긴장하는 현장의 피로를 누구보다 잘 압니다. 소식지 터 발행인이 현업 사무실에서 직접 쓰기 위해 개발해 무료로 공개한 「Korealtor」가 바쁜 계약 현장에서 소장님들의 시간과 안전을 지키는 든든한 실무 비서가 되길 바랍니다.",
    "summaryBullets": [
      "주소 검색 한 번으로 국토교통부 건축물대장 5종과 V-World 6종 등 총 11종 공공데이터를 실시간 취합해 확인·설명서(Ⅰ) 필수 항목을 자동 정리합니다.",
      "위반건축물·주거용도·토지거래허가구역·투기과열지구·내진설계 등을 「과태료 예방 경고 레이더」로 즉시 표시하고, 한방 입력 순서대로 25개 항목 원클릭 복붙과 한방 PDF 검수를 지원합니다.",
      "별도 회원가입이나 프로그램 설치 없이 무료로 바로 쓸 수 있으며, 입력한 주소·호실 정보와 검수 PDF는 서버에 일체 저장되지 않습니다."
    ],
    "serviceInfo": {
      "name": "Korealtor — 주거용 확인·설명서(Ⅰ) 자동 취합",
      "url": "https://reuni.kr/korealtor/",
      "badge": "개업공인중개사 무료 웹 도구 · 서버 미저장",
      "ctaLabel": "Korealtor 무료로 바로 쓰기 ↗",
      "tagline": "주소 입력만으로 공공데이터 11종 자동 취합 · 과태료 예방 경고 · 한방 25항목 퀵 복붙 · 한방 PDF 검수"
    },
    "showcaseImages": [
      {
        "url": "images/korealtor/01-main.png",
        "badge": "STEP 01 · 1초 자동 취합",
        "title": "주소 검색부터 한방 PDF 검수까지 한 화면에",
        "caption": "도로명·지번 검색, 복사한 주소 바로 검색, 한방 PDF 검수, 서버 미저장 안심 설계와 샘플 체험"
      },
      {
        "url": "images/korealtor/02-warning-radar.png",
        "badge": "STEP 02 · 과태료 예방",
        "title": "위험·주의 항목을 먼저 잡는 경고 레이더",
        "caption": "동·호수별 대지지분·공시가격 확인과 함께 위반건축물·주거용도·토지거래허가구역·투기과열지구 실시간 경고"
      },
      {
        "url": "images/korealtor/03-hanbang-quickcopy.png",
        "badge": "STEP 03 · 25항목 퀵 복붙",
        "title": "한방 확인·설명서(Ⅰ) 순서대로 원클릭 복사",
        "caption": "'한방 입력용(값만)' 토글을 켜고 01번부터 25번까지 순서대로 클릭하며 완료 표시와 함께 빠르게 입력"
      },
      {
        "url": "images/korealtor/04-item3-regulations.png",
        "badge": "STEP 04 · 공법상 규제",
        "title": "3번 토지이용계획·거래규제 자동 정리",
        "caption": "임대차 생략 가능 안내와 용도지역·정비구역·토지거래허가구역·투기과열지구·건폐율/용적률 원클릭 복사"
      },
      {
        "url": "images/korealtor/05-checklist.png",
        "badge": "STEP 05 · 현장 누락방지",
        "title": "공공 API 미제공 7가지 현장확인 체크리스트",
        "caption": "등기부 갑구·을구, 무단증축·방쪼개기, 선순위 보증금, 시설물·누수, 관리비, 방향까지 계약 전 최종 점검"
      }
    ],
    "contentMarkdown": "## 1. 왜 만들었는가: 확인·설명서 작성 부담과 과태료 불안, 이제 도구가 덜어드립니다\n주거용 중개대상물 확인·설명서(Ⅰ)는 개업공인중개사가 계약 때마다 반드시 작성해야 하는 핵심 법정 서류입니다. 하지만 실제 현장에서는 건축물대장, 토지대장, 토지이용계획, 공동주택 공시가격 등 여러 사이트를 오가며 숫자를 하나씩 옮겨 적어야 하고, 자칫 토지거래허가구역이나 투기과열지구, 위반건축물 표기를 놓치면 수백만 원의 과태료나 분쟁 위험으로 이어집니다.\n\n**「Korealtor(코리얼터)」**는 이러한 현장의 반복 작업과 기재 누락 스트레스를 줄이기 위해 신대림공인중개사사무소(소식지 터 운영진)가 현업 실무 관점에서 직접 개발해 **무료로 공개한 웹 도구**입니다. 별도 프로그램 설치나 회원가입 없이 [reuni.kr/korealtor](https://reuni.kr/korealtor/)에 접속해 주소만 입력하면 즉시 사용할 수 있습니다.\n\n## 2. 주소 한 번에 공공데이터 11종 1초 취합 & 과태료 예방 경고 레이더\nKorealtor는 주소를 검색하는 순간 국토교통부의 공식 공공 API를 실시간으로 연동해 **11종의 핵심 공부 데이터를 한 화면에 정리**해 줍니다.\n- **국토교통부 건축물대장 허브 API (5종):** 표제부, 총괄표제부, 전유부, 전유공용면적, 층별개요\n- **국토교통부 브이월드(V-World) API (6종):** 토지대장, 토지이용계획, 토지특성, 대지권등록부, 개별공시지가, 주택공시가격\n\n집합건물의 경우 **동·호수 선택 드롭다운**에서 해당 호실을 고르면 호실별 대지지분과 공시가격까지 바로 반영됩니다. 특히 조회 결과 최상단에 뜨는 **「🛡️ 과태료 예방 경고 레이더」**가 실무자의 눈을 대신해 위험·주의 신호를 먼저 짚어줍니다.\n- **위반건축물 여부 및 주거용도 일치 여부** 자동 점검\n- **토지거래허가구역 포함/저촉** 및 **투기과열지구 지정** 실시간 감지\n- **내진설계 적용 여부** 및 토지대장·건축물대장 간 **면적 차이** 경고\n\n## 3. 한방 25항목 순서대로 ‘퀵 복붙’ & 한방 PDF 자동 검수\n조회만 편한 것이 아니라, 실제 **한방(부동산거래정보망) 확인·설명서(Ⅰ) 입력 속도**까지 극대화했습니다.\n- **한방 확인·설명서(Ⅰ) 순서대로 빠른 복붙 (0/25):** 「한방 입력용 (값만)」 토글을 켠 상태에서 01번 소재지(지번)부터 25번 항목까지 한방 서식 순서 그대로 클릭 한 번에 복사하고 체크 표시를 남길 수 있습니다. 모니터를 반반 띄워놓고 붙여넣기만 하면 오타 없이 몇 분 만에 작성이 끝납니다.\n- **항목별·전체 요약 복사 및 인쇄/PDF:** ① 대상물건의 표시, ③ 토지이용계획·공법상 규제(임대차 생략 가능 안내 포함), ⑤·⑧ 입지조건·주차·승강기·공시가격을 섹션별 또는 전체로 한 번에 복사할 수 있습니다.\n- **한방 PDF 자동 검수:** 작성을 마친 한방 확인·설명서 PDF를 끌어다 놓으면 누락된 체크박스, 소유자 불일치, 최우선변제금 0원, 중개보수 계산 오류, 공부 데이터 불일치 여부를 브라우저 안에서 즉시 점검해 줍니다.\n\n## 4. 사무실 실무 속도를 2배로 높이는 ‘2인 1조 일석양조 실무법’과 현장 체크리스트\nKorealtor 상단의 **「📖 사용설명서 · 2인 1조 꿀팁」**에는 계약 직전 바쁜 사무실에서 활용할 수 있는 실전 협업법도 담겨 있습니다.\n- **병렬 작업으로 시간 단축:** A 담당자가 Korealtor 조회값으로 한방 확인·설명서를 초고속 작성하는 동안, B 담당자가 등기부등본과 원본 건축물대장·토지대장을 발급하고, 마지막 1분 동안 원본과 교차 대조하면 속도와 정확도를 동시에 잡을 수 있습니다.\n- **현장확인 필수 누락방지 7종 체크리스트:** 공공 API로 제공되지 않는 등기부 갑구·을구, 무단증축·방쪼개기, 임대차 선순위 보증금, 내·외부 시설물 상태, 누수·결로, 관리비 세부내역, 방향(거실/안방 기준)까지 빠짐없이 체크할 수 있습니다.\n- **PC 무료 「Shield PRO」 앱 연계:** 상단 버튼을 통해 PC 환경에서 더욱 강력하게 활용할 수 있는 무료 Shield PRO 앱도 함께 이용할 수 있습니다.\n\n## 5. 개인정보 보호 원칙 및 계약 전 꼭 지켜야 할 사항\n현장 중개사들이 가장 민감하게 여기는 보안 문제 역시 원천적으로 설계에 반영했습니다.\n> 입력하신 주소·호실 정보와 검수용 한방 PDF는 **서버에 일체 저장되지 않으며**, 모든 PDF 검수는 사용자 브라우저 안에서만 처리됩니다.\n\n다만 공공데이터 API는 지자체 전산 반영 시차 등으로 실제 발급 대장과 일부 차이가 있을 수 있으므로, **계약 체결 전에는 반드시 발급받은 실제 등기사항증명서·건축물대장·토지대장 원본과 최종 대조 확인**하시기 바랍니다. 지금 바로 [Korealtor (reuni.kr/korealtor)](https://reuni.kr/korealtor/)에서 성산동 샘플 버튼으로 1초 체험을 시작해 보세요!",
    "specialClause": "",
    "relatedLinks": [
      {
        "url": "https://reuni.kr/korealtor/",
        "title": "Korealtor — 확인·설명서(Ⅰ) 공공데이터 11종 자동 취합 바로가기"
      }
    ]
  },
  {
    "id": "art-1792999861072",
    "title": "[과태료] 거래완료 매물 미삭제로 과태료 125만 원? 법원, “국토부 고시 개정 비추어 과태료 부과 취소!” (2026라242 결정/판결)",
    "category": "과태료",
    "issueVol": "2026. 10 창간호 (Vol.01)",
    "subtitle": "한방 플랫폼 거래완료 미연계로 인한 과태료 부과 처분에 대한 이의신청 및 법원의 과태료 취소·불처벌 결정 완벽 분석",
    "caseNumber": "2026라242 결정/판결",
    "isFeatured": false,
    "publishedAt": "2026-10-26",
    "rawJudgment": "서울남부지방법원 제3-1 민사부 결 정\n\n사건: 2026라242 공인중개사법위반 위반자, 항고인: [개인정보 삭제] 제1심\n결정: 서울남부지방법원 2026. 6. 2.자 2025과101435 결정\n\n주 문 1. 제1심 결정을 취소한다. 2. 위반자에게 과태료를 부과하지\n아니한다.\n\n이 유\n\n1.  기초사실\n\n기록에 의하면 아래와 같은 사실이 소명된다.\n\n가. 개업공인중개사인 위반자는 네이버 부동산 사이트에 [이 사건 아파트]를\n중개대상물로 한 광고를 게시 중이었고, 2024. 10. 14. 11:12경\n한국공인중개사협회(이하 ’협회’라 한다)가 운영하는\n한방부동산거래정보망(이하 ’한방 플랫폼’이라 한다)을 통하여 기존\n광고매물(매물번호: 2450564990)을 전송하였다(이하 ’이 사건 광고’라 한다).\n\n나. 위반자는 2024. 10. 14. 이 사건 아파트에 관한 매매계약을 공동중개한\n후 같은 날 21:03경 네이버 부동산 사이트의 MK부동산 채널에 거래완료\n처리를 하였고, 2024. 10. 21. 실거래 신고를 완료하였다. 이 사건 광고는\n2024. 10. 23. 21:07경 한방 플랫폼에서 노출 종료되었다.\n\n다. 협회는 네이버 부동산 사이트와 업무협약(MOU) 후 매물 무료전송 계약을\n체결하여 한방 플랫폼을 통하여 사용자가 선택적으로 매물을 전송할 수\n있도록 하고 있다. 한방 플랫폼을 통하여 네이버로 전송된 매물은 실거래\n신고가 완료된 경우와 매물 의뢰인(집주인)이 거래 완료를 처리한 경우에는\n광고가 자동 삭제(노출종료)되나, 중개사가 공동중개 등의 다른 사유로\n거래완료 처리를 한 경우에는 한방 플랫폼을 통하여 네이버로 전송된 동일\n매물이 자동 삭제되지 않고, 한방 플랫폼 로그인 시 알림 팝업으로만\n사용자에게 전달되어 실시간 확인은 시스템 구조상 어렵다.\n\n라. 서울특별시 영등포구청장은 2025. 4. 10. ’위반자가 2024. 10. 23. 이\n사건 아파트에 관한 계약이 체결된 사실을 알고 있음에도 불구하고 지체 없이\n이 사건 광고를 삭제하지 않았다’는 위반행위(이하 ’이 사건 위반행위’라\n한다)를 이유로 공인중개사법 제18조의2, 제51조 및 질서위반행위규제법\n제17조를 적용하여 위반자에게 과태료 1,250,000원을 부과하는 통지(이하 ’이\n사건 부과 통지’라 한다)를 하였다.\n\n마. 위반자가 2025. 5. 12. 이 사건 부과 통지에 이의제기를 하자\n제1심법원은 2026. 3. 17. 위반자에게 과태료 1,250,000원을 부과하는\n약식결정을 하였다. 위 약식결정에 다시 위반자가 이의신청을 하자\n제1심법원은 2026. 6. 2. 위반자에게 과태료 1,250,000원을 부과하는 제1심\n결정을 하였다.\n\n2.  판단\n\n위반자는 한방 플랫폼상의 이 사건 아파트에 대한 중개대상물 광고를 지연\n삭제한 사실은 인정되나, 네이버 부동산 사이트와 한방 플랫폼의\n거래완료시스템이 실거래 신고가 완료된 경우와 매물 의뢰인(집주인)이 거래\n완료를 처리한 경우에는 연계되어 자동 삭제(노출종료)되지만, 중개사가\n공동중개 등의 다른 사유로 거래완료 처리를 한 경우에는 한방 플랫폼을\n통하여 네이버로 전송된 동일 매물이 자동 삭제되지 않는다는 사실을\n인지하지 못하고 있었던 것으로 보인다.\n\n공인중개사법 제18조의2 제4항 및 제5항, 같은 법 시행령 제17조의2 제4항에\n따른 부당한 중개대상물 표시·광고의 세부적인 유형과 기준을 예시함으로써\n부당한 중개대상물 표시·광고에 대한 법 집행의 객관성과 투명성을 확보하고\n개업공인중개사가 중개대상물에 올바른 표시·광고를 하도록 하여 소비자\n보호에 이바지함을 목적으로 제정된 국토교통부고시 ‘부당한 중개대상물\n표시·광고행위의 유형 및 기준’(이하 ’이 사건 고시’라 한다)은 원래 제5조\n제3항에서 다음과 같이 규정하고 있었다.\n\n“영 제17조의2 제4항 제2호에 따른 중개대상물이 존재하지만 실제로 중개할\n의사가 없는 중개대상물에 대한 부당한 표시·광고의 유형과 기준 등은 다음과\n같다. 2. 개업공인중개사가 중개대상물에 관한 거래계약서를 작성하는 등\n계약이 체결된 사실을 알고 있음에도 불구하고 지체 없이 표시·광고를\n삭제하지 않는 경우”\n\n위와 같은 고시 규정으로 인하여 계약 완료된 중개대상물의 표시·광고를 단순\n실수로 제때 삭제하지 못하는 경우에도 과태료를 부과하게 되는 운영상의\n미비점이 발생하게 되자, 이를 방지하기 위하여 계약 체결된 중개대상물을\n허위·미끼 매물로 활용한 경우에만 과태료가 부과되도록 하는 내용으로 2026.\n7. 3. 이 사건 고시가 개정되었다(국토교통부고시 제2026-345호).\n\n위 개정된 고시 규정에 따르면 제5조 제3항 중 “부당한 표시·광고의 유형과\n기준 등은 다음과 같다.”는 “부당한 표시·광고란 표시·광고한 중개대상물에\n대한 중개요청에 응하지 않고 다른 중개대상물을 권유하는 등 실제로 중개할\n의사가 없는 중개대상물에 대한 표시·광고를 말한다.”로 개정되었고, 제5조\n제3항 제1호 및 제2호가 삭제되는 동시에 제5조 제2항 제4호 및 제5호가\n신설되었다.\n\n신설된 제5조 제2항 제4호는 다음과 같이 규정하고 있다.\n\n“표시·광고한 중개대상물에 관한 계약이 체결된 사실을 알고 있음에도\n표시·광고를 삭제하지 않은 개업공인중개사가 해당 표시·광고 대상물에 관한\n중개 요청을 하는 의뢰인에게 다른 중개대상물을 권유하는 경우. 다만,\n의뢰인의 요청에 따라 대체 중개대상물을 안내하는 것은 제외한다.”\n\n위반자가 이 사건 아파트에 대한 거래가 완료된 후에도 이 사건 광고를 본\n의뢰인을 상대로 다른 중개대상물을 권유하기 위하여 실제로 중개할 의사가\n없이 이 사건 광고를 삭제하지 않은 것으로 보이지는 아니한다.\n\n위반행위의 경위와 내용, 기간, 위반자가 조사 이후 보인 태도 등 제반\n사정을 종합적으로 고려하면, 위반자를 처벌할 필요성을 인정하기 어렵거나\n처벌 필요성에 비하여 불처벌의 필요성이 보다 커 보인다.\n\n3.  결론\n\n그렇다면 이와 결론을 달리한 제1심 결정은 위법하므로 이를 취소하고,\n위반자에게 과태료를 부과하지 아니하기로 하여 주문과 같이 결정한다.\n\n2026. 7.  28. \n\n재판장 판사 손승온 판사 이정형 판사 송승우\n\n[문서 안내] 문서 첫 장 우측 상단의 QR코드로 대한민국법원 앱에서 진위와\n전자서명 여부를 확인할 수 있고, 텍스트 음성 지원을 받을 수 있다. 또한\n전자소송포털 및 각급 법원 민원실에 설치된 사건검색 컴퓨터의\n발급문서(번호) 조회 메뉴에서 문서 좌측 하단의 발급번호를 이용하여\n위·변조 여부를 확인할 수 있다.\n\n※ 업로드된 PDF에서 읽을 수 있는 내용을 텍스트로 옮긴 것입니다.\n개인정보가 삭제된 부분과 OCR 판독 오류가 있을 수 있으므로 원본과 대조해\n확인하시기 바랍니다.",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "공인중개사법 및 국토교통부 고시 (부당한 중개대상물 표시·광고)"
      },
      {
        "url": "https://glaw.scourt.go.kr",
        "title": "대법원 종합법률정보 (2026라242 결정/판결)"
      }
    ],
    "specialClause": "[부동산 표시·광고 및 거래완료 매물 정산 확인 특약]\n본 계약이 유효하게 체결됨에 따라 개업공인중개사는 인터넷 포털 및 부동산망에 게시된 광고를 지체 없이 노출 종료 및 거래완료 처리하며 당사자는 이에 동의함.",
    "summaryBullets": [
      "네이버 부동산에는 거래완료 처리했으나 협회 한방망 시스템상 자동 삭제되지 않아 구청으로부터 과태료 125만 원 부과 결정을 받은 사건입니다.",
      "국토교통부 고시(제2026-345호) 개정으로 단순 지연 삭제가 아닌 ‘실제 중개의사 없이 타 매물 유인(미끼매물)’ 목적일 때만 과태료를 부과하도록 기준이 완화되었습니다.",
      "법원은 중개사에게 미끼매물 유인 목적이 없었고 고시 개정의 불처벌 취지를 고려하여 1심 과태료 결정을 취소하고 불처벌(0원) 결정을 내렸습니다."
    ],
    "contentMarkdown": "## 1. 사건의 발단: 한방 플랫폼 연계 오류와 과태료 125만 원 통지\n개업공인중개사는 아파트 매매계약을 체결한 뒤 네이버 부동산에는 거래완료 처리를 하였으나, 협회 한방 부동산거래정보망을 통해 전송된 매물이 시스템 구조상 자동 삭제되지 않고 남아 있었습니다.\n\n관할 구청장은 계약 체결 사실을 알고도 지체 없이 광고를 삭제하지 않았다며 공인중개사법 위반으로 **과태료 125만 원 부과 처분**을 통지하였고, 1심 법원 역시 과태료를 부과하는 약식결정을 내렸습니다.\n\n## 2. 법원의 판단: “단순 지연 삭제는 불처벌, 국토부 고시 개정 취지 반영”\n항고심 법원(서울남부지방법원)은 1심 결정을 뒤집고 **과태료 부과 결정을 전격 취소(불처벌)**하였습니다.\n- **시스템 구조의 한계 참작:** 한방 플랫폼을 통해 네이버로 전송된 매물은 공동중개 처리 시 자동 삭제되지 않는 시스템적 한계가 있어 중개사가 이를 즉시 인지하기 어려웠던 점을 인정했습니다.\n- **국토교통부 고시 개정:** 국토교통부 고시 제2026-345호 개정으로, 계약 완료 매물을 단순 실수로 늦게 삭제한 것은 제외하고 ‘의뢰인에게 다른 중개대상물을 권유하는 등 미끼매물로 악용한 경우’에만 과태료를 부과하도록 기준이 완화된 점을 적극 반영했습니다.\n- **결론:** 미끼매물로 활용할 의사가 없었으므로 처벌 필요성이 없다고 판단하여 **과태료를 부과하지 아니하기로 결정**했습니다.\n\n## 3. 개업공인중개사 실무 팁 & 대응 가이드\n1. **과태료 사전통지 시 즉시 이의신청:** 구청의 과태료 처분에 불복하는 경우 통지를 받은 날부터 60일 이내에 서면으로 이의신청하면 관할 법원에서 정식 과태료 재판을 받을 수 있습니다.\n2. **국토부 고시 개정 규정 적극 원용:** 단순 지연 삭제인 경우 고시 제5조 제2항 제4호 개정 규정을 근거로 ‘다른 매물 유인 목적이 없었음’을 적극 소명하세요."
  },
  {
    "id": "art-discipline-01",
    "title": "[행정처분] 초과보수 수수로 인한 ‘업무정지 3개월 처분’ 취소 소송, 법원의 최종 판단은?",
    "category": "행정처분",
    "issueVol": "2026. 10 창간호 · Vol.01",
    "subtitle": "지자체(구청)의 업무정지 처분에 맞선 개업공인중개사의 재량권 일탈·남용 및 감경 법리 심층 분석",
    "caseNumber": "서울행정법원 2025구단53704 판결",
    "isFeatured": false,
    "publishedAt": "2026-10-23",
    "rawJudgment": "서울행정법원 2025구단53704 업무정지처분취소 판결 요지",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "공인중개사법 및 시행규칙 법정 중개보수 요율 조회"
      },
      {
        "url": "https://sladmin.scourt.go.kr",
        "title": "서울행정법원 판례 및 행정소송 서식 안내"
      }
    ],
    "specialClause": "[법정 중개보수 및 정산 확인 특약]\n본 계약에 관한 중개보수는 공인중개사법 시행규칙 제20조에서 정한 법정 요율에 따라 정확히 산정되었음을 거래당사자 쌍방이 확인하고 지급하기로 합의함.",
    "summaryBullets": [
      "구청은 오피스텔 임대차 중개 시 법정 중개보수를 초과 수수했다는 민원에 따라 개업공인중개사에게 업무정지 3개월 처분을 부과하였습니다.",
      "법원은 위반 경위, 고의성 유무, 초과 수수한 금액의 규모 및 자진 반환 조치 등을 종합하여 행정청의 처분이 재량권을 일탈·남용하였는지 엄격히 판단하였습니다.",
      "중개사는 행정처분 사전통지서 수령 즉시 의견제출 절차를 통해 정상참작 사유를 소명하고 2분의 1 감경을 적극 요청해야 구제받을 수 있습니다."
    ],
    "contentMarkdown": "## 1. 행정처분의 발단: 구청의 업무정지 3개월 통보와 중개사의 위기\n개업공인중개사가 오피스텔 등 임대차계약을 중개하는 과정에서 법정 중개보수 한도를 초과하여 수수하였다는 의뢰인의 민원이 접수되었고, 관할 구청장은 공인중개사법 위반을 이유로 **업무정지 3개월 처분**을 내렸습니다.\n\n중개사무소 문을 3개월간 닫아야 하는 업무정지는 개업공인중개사의 생계와 직결되는 치명적인 처분입니다. 이에 불복한 공인중개사는 서울행정법원에 행정소송(업무정지처분 취소청구)을 제기하였습니다.\n\n## 2. 법원의 판단 이유와 판결 요지\n법원은 행정청의 처분이 적법한지, 아니면 재량권을 일탈·남용한 위법한 처분인지를 다음과 같은 핵심 법리에 따라 판단하였습니다:\n\n- **초과보수 산정 기준:** 공인중개사법 시행규칙상 주거용 오피스텔(전용 85㎡ 이하) 임대차 요율(0.4%) 적용 대상인지 여부 및 거래금액 산정(보증금 + 차임×70)이 정확했는지 심리하였습니다.\n- **재량권 일탈·남용 여부:** 설령 위반 사실이 인정되더라도 동종 전과가 없는 점, 위반의 동기와 경위, 초과 수수한 금액의 규모 및 즉시 반환 조치 등을 종합적으로 고려할 때 3개월의 업무정지 처분은 비례의 원칙에 위배되어 지나치게 가혹하므로 취소 또는 감경되어야 함을 판시하였습니다.\n\n## 3. 개업공인중개사 실무 방어 프로토콜\n소장님들께서 지자체의 행정처분 위기에 직면했을 때 반드시 갖추어야 할 3대 방어선입니다.\n\n1. **오피스텔 요율 적용 철저:** 주거용 오피스텔(0.4%)과 일반 업무용 오피스텔(0.9%)의 요율 적용 요건을 확인·설명서 작성 시 반드시 점검하세요.\n2. **청문 절차에서의 적극적 소명:** 구청으로부터 행정처분 사전통지서(청문)를 받았을 때 고의가 없었음과 거래 경위를 명확히 소명하고 감경(2분의 1 범위 감경)을 적극 요청해야 합니다.\n3. **신속한 합의 및 반환 조치:** 의뢰인과의 분쟁 발생 시 지체 없이 법정 초과분을 정산·반환하고 영수증 및 확인서를 확보해 두는 것이 행정소송 및 과태료 방어의 핵심입니다."
  },
  {
    "id": "art-2026-04",
    "title": "가계약금 300만 원 넣었는데 매수인이 변심했다면? 계약금 전체 기준 배액상환일까, 300만 원만 포기일까?",
    "category": "계약·실무소식",
    "issueVol": "2026. 10 창간호 (Vol.01)",
    "subtitle": "가계약 문자 발송 시 ‘해약금 기준 금액’을 명시하지 않으면 벌어지는 해약금 소송 핵심 정리",
    "caseNumber": "대법원 2022다247503 판결",
    "isFeatured": false,
    "publishedAt": "2026-10-15",
    "rawJudgment": "대법원 2022다247503 판결",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "민법 제565조"
      }
    ],
    "specialClause": "[가계약금 입금 시 문자 안내 필수 문구]\\n본 가계약금은 매물 확보를 위한 금원이며 정식 계약 전 일방 변심 시 실제 입금된 가계약금액만을 해약금 기준으로 합의함.",
    "summaryBullets": [
      "중요 사항에 관한 합의가 이루어진 상태에서 지급된 가계약금은 정식 계약금의 일부로 인정될 수 있습니다.",
      "대법원은 가계약 해약금의 기준이 ‘실제 받은 가계약금(300만 원)’이 아니라 ‘약정 계약금 전체(5,000만 원)’가 될 수 있다고 판시했습니다.",
      "따라서 중개사가 가계약 문자를 보낼 때 “실제 입금된 가계약금만을 해약금 기준으로 한다”는 문구를 꼭 넣어야 분쟁을 막습니다."
    ],
    "contentMarkdown": "## 1. 사건의 발단\\n가계약금 300만원을 넣고 하루 뒤 변심하여 해약하려 하자 매도인이 약정 계약금 5천만원을 기준으로 손해배상을 청구한 사건입니다.\\n\\n## 2. 법원의 판단\\n계약의 중요사항에 합의가 있었다면 해약금의 기준은 실제 교부받은 금원이 아니라 약정한 계약금 전체를 기준으로 해야 한다고 판결했습니다."
  },
  {
    "id": "art-2026-03",
    "title": "묵시적 갱신 후 세입자가 “3개월 뒤 나갑니다” 통보했을 때, 새 세입자 중개보수는 누가 내야 할까?",
    "category": "주택임대차",
    "issueVol": "2026. 10 창간호 (Vol.01)",
    "subtitle": "현장에서 가장 자주 다투는 ‘중도퇴거 중개보수 부담 주체’ 법원 판단과 명쾌한 중재 기준",
    "caseNumber": "주택임대차보호법 제6조의2",
    "isFeatured": false,
    "publishedAt": "2026-10-18",
    "rawJudgment": "주택임대차보호법 제6조의2",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "주택임대차보호법 제6조의2"
      }
    ],
    "specialClause": "[중도 퇴거 및 묵시적 갱신 시 중개보수 부담 특약]\\n묵시적 갱신 후 법정기간(3개월)이 경과하여 계약이 종료되는 경우의 신규 중개보수는 임대인이 부담한다.",
    "summaryBullets": [
      "묵시적 갱신 후 임차인이 해지 통고를 하면 임대인이 통지를 받은 날부터 3개월이 지나면 임대차계약은 정상 종료됩니다.",
      "따라서 통지 후 3개월이 지난 시점에 퇴거하는 것은 정상 만료이므로 신규 임차인 중개보수는 임대인(집주인)이 부담합니다.",
      "단, 임차인이 3개월이 되기 전에 급히 나가는 합의 해지의 경우에는 임차인이 부담하기로 약정할 수 있습니다."
    ],
    "contentMarkdown": "## 1. 사건의 발단\\n묵시적 갱신 후 4개월 만에 3개월 뒤 이사 통보를 한 세입자에게 집주인이 복비를 내고 나가라고 주장한 사건입니다.\\n\\n## 2. 법원의 판단\\n해지 통지 후 3개월이 지나면 계약은 적법하게 종료되므로 새로운 임차인을 들이기 위한 중개보수는 원칙적으로 임대인이 부담합니다."
  },
  {
    "id": "art-2026-02",
    "title": "다가구주택 전세 중개 시 ‘선순위 보증금’ 구두 설명만 믿었다가 경매 넘어가면 중개사 책임은 몇 %?",
    "category": "중개책임·보수",
    "issueVol": "2026. 10 창간호 (Vol.01)",
    "subtitle": "집주인이 자료 제공을 거부하거나 축소 고지했을 때 개업공인중개사가 반드시 남겨야 할 면책 방어선",
    "caseNumber": "대법원 2022다255126 판결",
    "isFeatured": false,
    "publishedAt": "2026-10-20",
    "rawJudgment": "대법원 2022다255126 판결",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "공인중개사법 제25조"
      }
    ],
    "specialClause": "[다가구주택 선순위 권리관계 확인 특약]\\n임대인은 선순위 보증금 총액이 OOO원임을 고지하며, 실제와 다를 경우 계약을 해제할 수 있다.",
    "summaryBullets": [
      "다가구주택 중개 시 개업공인중개사는 기존 세입자들의 보증금 총액·확정일자 현황을 적극적으로 조사·확인할 의무가 있습니다.",
      "임대인이 자료 제출을 거부하거나 구두로만 알려준 경우 확인설명서에 기재하지 않으면 중개사 과실이 인정됩니다.",
      "법원은 손해액의 20%~40%까지 배상 책임을 인정하므로 특약과 확인설명서 기재가 필수입니다."
    ],
    "contentMarkdown": "## 1. 사건의 발단\\n집주인 말만 믿고 선순위 2억이라 적었으나 실제 6억이 넘어 경매 배당을 못 받은 임차인이 소송을 제기했습니다.\\n\\n## 2. 법원의 판단\\n임대인 구두 진술만 믿은 것은 주의의무 위반으로 손해배상 책임이 인정되었습니다."
  },
  {
    "id": "art-2026-01",
    "title": "“재건축할 거니 그냥 나가세요” 임대인의 통보, 신규 임차인 안 데려와도 권리금 손해배상 받을 수 있을까?",
    "category": "상가·권리금",
    "issueVol": "2026. 10 창간호 (Vol.01)",
    "subtitle": "임대인이 정당한 사유 없이 신규 임차인과의 계약 체결을 거절할 뜻을 확정적으로 표시한 경우의 법리",
    "caseNumber": "대법원 2023다289142 판결",
    "isFeatured": false,
    "publishedAt": "2026-10-21",
    "rawJudgment": "대법원 2023다289142 판결",
    "relatedLinks": [
      {
        "url": "https://www.law.go.kr",
        "title": "상가건물 임대차보호법 제10조의4"
      }
    ],
    "specialClause": "[상가 권리금 회수기회 보호 특약]\\n임대인과 임차인은 상가임대차보호법 제10조의4에 따른 권리금 회수기회 보호 의무를 상호 확인하며, 정당한 사유 없이 신규 계약을 거절하지 않기로 한다.",
    "summaryBullets": [
      "임대인이 처음부터 누구를 데려와도 계약 안 해준다고 못 박았다면, 신규 임차인을 주선하지 않아도 권리금 회수기회 방해가 성립합니다.",
      "노후 건물 철거·재건축을 이유로 권리금 보호를 거절하려면 계약 체결 당시 공사시기와 소요기간을 미리 고지했거나 안전사고 우려가 입증되어야 합니다.",
      "개업공인중개사는 상가 만기 전 임대인의 거절 의사가 있을 때 거절 증거(문자, 녹취 등) 확보 방법을 안내해야 분쟁을 예방합니다."
    ],
    "contentMarkdown": "## 1. 사건의 발단\\n상가 임차인 A씨는 5년간 카페를 운영하다가 점포를 넘기기 위해 공인중개사사무소에 매물을 내놓았습니다. 그러나 건물주는 리모델링 후 직접 사용하겠다며 계약 체결을 거절했습니다.\\n\\n## 2. 법원의 판단\\n대법원은 임대인이 계약 거절 의사를 확정적으로 표시했다면 실제로 신규 임차인을 주선하지 않았더라도 권리금 회수방해 손해배상 책임을 진다고 판결했습니다."
  }
];

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

function openShareModal() {
  const modal = document.getElementById('modalShareChannels');
  if (modal) modal.classList.remove('hidden');
}

function closeShareModal() {
  const modal = document.getElementById('modalShareChannels');
  if (modal) modal.classList.add('hidden');
}

async function triggerPwaInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('🎉 홈 화면에 ‘소식지 터’ 앱이 설치되었습니다!');
    }
    deferredInstallPrompt = null;
  } else {
    // 이미 설치되었거나 브라우저 메뉴 유도
    showToast('💡 스마트폰 브라우저 우측 상단/하단 메뉴에서 [홈 화면에 추가]를 누르면 앱으로 설치됩니다!');
  }
}

async function shareToPlatform(platform) {
  if (!state.currentArticleId) return;
  const art = state.articles.find(a => a.id === state.currentArticleId);
  if (!art) return;

  const safeId = String(art.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const shareUrl = `https://reuni.kr/articles/${encodeURIComponent(safeId)}.html`;
  closeShareModal();

  const isVoice = art.docType === '현장의목소리';
  const isInquiry = art.docType === '질의회신';
  const isService = art.docType === '서비스소개';
  const isLocal = art.docType === '동네소식';
  const svcUrl = (art.serviceInfo && art.serviceInfo.url) ? art.serviceInfo.url : '';

  if (platform === 'threads') {
    // 🧵 Threads: 웹 인텐트에서 이모지/기호(🚨, 📖, ▶, ✔ 등)가 물음표()로 깨지는 현상 원천 차단 (순수 한글+ASCII만 사용)
    const summaryText = (art.summaryBullets && art.summaryBullets.length > 0)
      ? art.summaryBullets.slice(0, 2).map(b => `- ${b}`).join('\n')
      : (art.pullQuote ? `"${art.pullQuote}"` : (art.subtitle || ''));

    let threadsText = '';
    const threadsAppLine = buildAppInstallLines('threads');
    const threadsAppSuffix = threadsAppLine ? `\n${threadsAppLine}` : '';
    if (isVoice) {
      threadsText = `[현장의 목소리] ${art.title}\n\n${summaryText}\n\n[현장의 목소리 전문 읽기]\n${shareUrl}${threadsAppSuffix}\n\n#현장의목소리 #공인중개사 #소식지터`;
    } else if (isService) {
      threadsText = `[공인중개사 무료 실무도구 소개] ${art.title}\n\n${summaryText}\n\n[실제 화면 & 사용법 보기]\n${shareUrl}${svcUrl ? `\n[바로 써보기] ${svcUrl}` : ''}${threadsAppSuffix}\n\n#공인중개사 #확인설명서 #Korealtor #중개실무 #소식지터`;
    } else if (isLocal) {
      threadsText = `[공인중개사 동네 소식] ${art.title}\n\n${summaryText}\n\n[기사 전문 및 관련 법령 바로 보기]\n${shareUrl}${threadsAppSuffix}\n\n#공인중개사동네소식 #모아주택 #가로주택정비사업 #소식지터`;
    } else if (isInquiry) {
      threadsText = `[행정청 질의회신] ${art.title}\n\n${summaryText}\n\n[공식 질의회신 전문 및 문의처 확인]\n${shareUrl}${threadsAppSuffix}\n\n#공인중개사 #질의회신 #소식지터`;
    } else {
      threadsText = `[부동산 판례 브리핑] ${art.title}\n\n${summaryText}\n\n[판례 핵심 정리 및 실무 체크포인트]\n${shareUrl}${threadsAppSuffix}\n\n#공인중개사 #부동산판례 #소식지터`;
    }
    
    const intentUrl = `https://www.threads.net/intent/post?text=${encodeURIComponent(threadsText)}`;
    window.open(intentUrl, '_blank');
    showToast('🧵 Threads(스레드) 공유 창으로 이동합니다!');
    return;
  }

  if (platform === 'facebook') {
    // 📘 페이스북: 피드용 요약 문구 자동 복사 + 공유 창 오픈 (페이스북 정책상 본문칸 직접 주입 제한 대응)
    const meta = getDocTypeMeta(art.docType);
    const catClean = (art.category || '').replace(/[^가-힣a-zA-Z0-9]/g, '');
    const fbBullets = (art.summaryBullets && art.summaryBullets.length > 0)
      ? '\n\n' + art.summaryBullets.slice(0, 3).map(b => `• ${b}`).join('\n')
      : (art.pullQuote ? `\n\n“${art.pullQuote}”` : '');
    const fbAppLines = buildAppInstallLines('facebook');
    const fbText = `[${meta.shareLabel}] ${art.title}${art.subtitle ? '\n' + art.subtitle : ''}${fbBullets}${fbAppLines ? '\n\n' + fbAppLines : ''}\n\n${meta.tags(catClean).trim()}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(fbText); } catch (_) {}
    }
    const fbTargetUrl = `${shareUrl}?v=2`;
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fbTargetUrl)}&quote=${encodeURIComponent(fbText)}`;
    window.open(fbUrl, '_blank', 'width=600,height=640');
    showToast('📘 페이스북용 요약 문구가 자동 복사되었습니다! 열린 게시물 창에 Ctrl+V만 누르세요.');
    return;
  }

  if (platform === 'naver_link') {
    // 🟢 네이버 공식 공유 팝업 (네이버 블로그 · 카페)
    const naverShareTitle = `[공인중개사 소식지 터] ${art.title}`;
    const naverUrl = `https://share.naver.com/web/shareView?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(naverShareTitle)}`;
    window.open(naverUrl, '_blank', 'width=560,height=640');
    showToast('🟢 네이버 블로그·카페 공유 창이 열립니다!');
    return;
  }

  if (platform === 'naver_copy') {
    // 📝 네이버 블로그 스마트에디터 ONE용 리치 서식 복사 + 글쓰기 창 열기
    const payload = buildNaverBlogPayloadFromArticle(art, shareUrl);
    await copyRichHtmlToClipboard(payload.html, payload.plainText);
    window.open('https://blog.naver.com/GoBlogWrite.naver', '_blank');
    showToast('📝 네이버 블로그 서식 본문이 복사되었습니다! 글쓰기 창 본문에 Ctrl+V 하세요.');
    return;
  }

  if (platform === 'kakao') {
    // 💬 카카오톡: 유형별 통일된 안내 문구 + 요약/인용구 결합
    const bullets = (art.summaryBullets && art.summaryBullets.length > 0)
      ? '\n\n▶ 핵심 요약\n' + art.summaryBullets.map(b => `• ${b}`).join('\n')
      : (art.pullQuote ? `\n\n“${art.pullQuote}”` : (art.subtitle ? `\n\n${art.subtitle}` : ''));

    const shareTitle = `[공인중개사 소식지 터] ${art.title}`;
    const kakaoAppLines = buildAppInstallLines('default');
    const kakaoAppSuffix = kakaoAppLines ? `\n\n${kakaoAppLines}` : '';
    let shareText = '';
    if (isVoice) {
      shareText = `[공인중개사 소식지 터 · 현장의 목소리]\n필자: ${art.caseNumber || '현장 제언'}\n\n"${art.title}"${bullets}\n\n▶ 현장의 목소리 전문 읽기:\n${shareUrl}${kakaoAppSuffix}`;
    } else if (isService) {
      shareText = `[공인중개사 소식지 터 · 무료 실무 도구 소개]\n"${art.title}"${bullets}\n\n▶ 실제 화면 & 사용법 보기:\n${shareUrl}${svcUrl ? `\n\n▶ 지금 바로 무료로 써보기:\n${svcUrl}` : ''}${kakaoAppSuffix}`;
    } else if (isLocal) {
      shareText = `[공인중개사 소식지 터 · 동네 소식]\n${art.caseNumber ? art.caseNumber + '\n' : ''}\n"${art.title}"${bullets}\n\n▶ 기사 전문 & 관련 법령 바로 보기:\n${shareUrl}${kakaoAppSuffix}`;
    } else if (isInquiry) {
      shareText = `[공인중개사 소식지 터 · 질의회신]\n${art.category}${art.caseNumber ? ' | ' + art.caseNumber : ''}\n\n"${art.title}"${bullets}\n\n▶ 공식 질의회신 전문 읽기:\n${shareUrl}${kakaoAppSuffix}`;
    } else {
      shareText = `[공인중개사 소식지 터 · 판례 브리핑]\n${art.category}${art.caseNumber ? ' | ' + art.caseNumber : ''}\n\n"${art.title}"${bullets}\n\n▶ 스마트폰으로 기사 전문 읽기:\n${shareUrl}${kakaoAppSuffix}`;
    }

    // 1순위: 네이티브 브릿지
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(shareTitle, shareText);
      return;
    }

    // 2순위: Web Share API (모바일에서 카카오톡 앱 직접 선택)
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText
        });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    // 3순위: 클립보드 복사
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('💬 카톡용 요약문과 링크가 복사되었습니다! 카톡 채팅방에 붙여넣기(Ctrl+V) 하세요.');
    } catch (err) {
      showToast('💬 카톡용 요약문이 복사되었습니다!');
    }
  }
}

async function copyRichHtmlToClipboard(html, plainText) {
  if (navigator.clipboard && window.ClipboardItem) {
    try {
      const htmlBlob = new Blob([html], { type: 'text/html' });
      const textBlob = new Blob([plainText], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob })
      ]);
      return true;
    } catch (_) {}
  }
  try {
    const div = document.createElement('div');
    div.contentEditable = 'true';
    div.innerHTML = html;
    div.style.position = 'fixed';
    div.style.left = '-9999px';
    div.style.top = '0';
    document.body.appendChild(div);
    const range = document.createRange();
    range.selectNodeContents(div);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const ok = document.execCommand('copy');
    sel.removeAllRanges();
    div.remove();
    if (ok) return true;
  } catch (_) {}
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(plainText);
      return true;
    } catch (_) {}
  }
  return false;
}

function buildNaverBlogPayloadFromArticle(art, articleUrl) {
  const meta = getDocTypeMeta(art.docType);
  const isVoice = art.docType === '현장의목소리';
  const isService = art.docType === '서비스소개';
  const catClean = (art.category || '').replace(/[^가-힣a-zA-Z0-9]/g, '');
  const typeLabel = meta.blogTypeLabel(art);
  const tags = meta.tags(catClean).trim();

  const htmlParts = [];
  const textParts = [];

  htmlParts.push(`<p style="font-size:14px; color:#2E6B4D; font-weight:700;">[공인중개사 소식지 터 | ${escapeHtml(typeLabel)}]</p>`);
  textParts.push(`[공인중개사 소식지 터 | ${typeLabel}]`);

  if (art.subtitle) {
    htmlParts.push(`<p style="font-size:16px; color:#555555;"><strong>${escapeHtml(art.subtitle)}</strong></p><p><br></p>`);
    textParts.push(art.subtitle, '');
  }

  if (isService && art.serviceInfo && art.serviceInfo.url) {
    htmlParts.push(`<blockquote style="border-left:4px solid #0F766E; padding:12px 16px; background:#F0FDFA; margin:16px 0;"><p style="font-size:15px; font-weight:700; color:#115E59;">🛠️ ${escapeHtml(art.serviceInfo.name || art.title)}</p>${art.serviceInfo.tagline ? `<p style="font-size:14px; color:#334155;">${escapeHtml(art.serviceInfo.tagline)}</p>` : ''}<p style="font-size:14px;"><a href="${escapeHtml(art.serviceInfo.url)}" target="_blank">${escapeHtml(art.serviceInfo.url)}</a></p></blockquote><p><br></p>`);
    textParts.push(`[바로가기] ${art.serviceInfo.name || art.title}: ${art.serviceInfo.url}`, '');
  }

  if (isVoice && art.pullQuote) {
    htmlParts.push(`<blockquote style="border-left:4px solid #9A3412; padding:12px 16px; background:#FFF7ED; margin:16px 0;"><p style="font-size:16px; font-weight:700; color:#431407;">“${escapeHtml(art.pullQuote)}”</p></blockquote><p><br></p>`);
    textParts.push(`“${art.pullQuote}”`, '');
  }

  if (art.summaryBullets && art.summaryBullets.length > 0) {
    htmlParts.push(`<p style="font-size:15px; font-weight:700; color:#8C6D23;">[핵심 요약]</p>`);
    htmlParts.push(`<ul>${art.summaryBullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul><p><br></p>`);
    textParts.push('[핵심 요약]', ...art.summaryBullets.map(b => `- ${b}`), '');
  }

  if (Array.isArray(art.showcaseImages) && art.showcaseImages.length > 0) {
    htmlParts.push(`<p style="font-size:15px; font-weight:700; color:#0F766E;">[실제 화면 미리보기]</p>`);
    art.showcaseImages.forEach(img => {
      if (!img || !img.url) return;
      const fullImgUrl = /^https?:\/\//i.test(img.url) ? img.url : `https://reuni.kr/${img.url.replace(/^\.?\//, '')}`;
      htmlParts.push(`<p><img src="${escapeHtml(fullImgUrl)}" alt="${escapeHtml(img.title || '')}" style="max-width:420px; width:100%; border-radius:10px; border:1px solid #CBD5E1;" /></p>`);
      if (img.title || img.caption) {
        htmlParts.push(`<p style="font-size:13px; color:#475569;"><strong>${escapeHtml(img.title || '')}</strong>${img.caption ? ` — ${escapeHtml(img.caption)}` : ''}</p><p><br></p>`);
      }
      textParts.push(`[화면] ${img.title || ''} (${fullImgUrl})`);
    });
  }

  if (!isVoice && art.editorNote) {
    const noteTitle = isService ? '[제작자 · 편집자의 한마디]' : '[편집자의 시선]';
    htmlParts.push(`<blockquote style="border-left:4px solid #2E6B4D; padding:12px 16px; background:#F0FDF4; margin:16px 0;"><p><strong>${noteTitle}</strong></p><p>${escapeHtml(art.editorNote).replace(/\n/g, '<br>')}</p></blockquote><p><br></p>`);
    textParts.push(noteTitle, art.editorNote, '');
  }

  const lines = (art.contentMarkdown || '').replace(/\r\n/g, '\n').split('\n');
  let inList = false;
  let inOl = false;
  const closeBlogLists = () => {
    if (inList) { htmlParts.push('</ul>'); inList = false; }
    if (inOl) { htmlParts.push('</ol>'); inOl = false; }
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      closeBlogLists();
      continue;
    }
    const lawBlockMatch = line.match(/^:::law\[(.+?)\]\s*$/);
    if (lawBlockMatch) {
      closeBlogLists();
      const headParts = lawBlockMatch[1].split('|').map(s => s.trim());
      const cite = headParts[0] || '관련 법령';
      const titleSub = headParts[1] || '';
      const bodyLines = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== ':::') {
        bodyLines.push(lines[j]);
        j++;
      }
      i = j;
      const lawBody = bodyLines.join('\n').trim();
      htmlParts.push(`<blockquote style="border-left:3px solid #4338CA; padding:10px 14px; background:#F5F7FF; margin:12px 0;"><p><strong>📜 ${escapeHtml(cite)}</strong>${titleSub ? ` (${escapeHtml(titleSub)})` : ''}</p><p style="font-size:14px;">${escapeHtml(lawBody).replace(/\n/g, '<br>')}</p></blockquote>`);
      textParts.push(`[법령] ${cite}${titleSub ? ' - ' + titleSub : ''}`, lawBody, '');
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && isMarkdownTableSeparator(lines[i + 1])) {
      closeBlogLists();
      const headers = parseTableCells(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      i--;
      htmlParts.push(`<table style="width:100%; border-collapse:collapse; margin:14px 0; font-size:14px;"><thead><tr>${headers.map(h => `<th style="border:1px solid #CBD5E1; background:#EEF2FF; padding:8px; text-align:left;">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td style="border:1px solid #CBD5E1; padding:8px;">${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><p><br></p>`);
      textParts.push(headers.join(' | '), ...rows.map(r => r.join(' : ')), '');
      continue;
    }
    if (/^[-*_]{3,}$/.test(line)) {
      closeBlogLists();
      htmlParts.push('<hr style="border:none; border-top:1px solid #CBD5E1; margin:16px 0;" />');
      textParts.push('---');
    } else if (line.startsWith('## ')) {
      closeBlogLists();
      const h = line.replace(/^##\s+/, '');
      htmlParts.push(`<p><br></p><h3 style="font-size:18px; font-weight:700; color:#1B3B2B;">${escapeHtml(h)}</h3>`);
      textParts.push('', `■ ${h}`);
    } else if (line.startsWith('### ')) {
      closeBlogLists();
      const h3 = line.replace(/^###\s+/, '');
      htmlParts.push(`<p style="font-size:16px; font-weight:700; color:#312E81;"><strong>${escapeHtml(h3)}</strong></p>`);
      textParts.push('', `[${h3}]`);
    } else if (line.startsWith('> ')) {
      closeBlogLists();
      const q = escapeHtml(line.replace(/^>\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      htmlParts.push(`<blockquote style="border-left:3px solid #C2410C; padding:10px 14px; background:#FAF6F0; margin:12px 0;"><p>${q}</p></blockquote>`);
      textParts.push(`“${line.replace(/^>\s+/, '').replace(/\*\*/g, '')}”`);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (inOl) closeBlogLists();
      if (!inList) { htmlParts.push('<ul>'); inList = true; }
      const li = escapeHtml(line.replace(/^[-*]\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      htmlParts.push(`<li>${li}</li>`);
      textParts.push(`- ${line.replace(/^[-*]\s+/, '').replace(/\*\*/g, '')}`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inList) closeBlogLists();
      if (!inOl) { htmlParts.push('<ol>'); inOl = true; }
      const li = escapeHtml(line.replace(/^\d+\.\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      htmlParts.push(`<li>${li}</li>`);
      textParts.push(line.replace(/\*\*/g, ''));
    } else {
      closeBlogLists();
      const p = escapeHtml(line)
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" style="color:#0F766E; font-weight:700;">$1</a>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
      htmlParts.push(`<p style="line-height:1.85; font-size:15px;">${p}</p><p><br></p>`);
      textParts.push(line.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)').replace(/\*\*/g, ''), '');
    }
  }
  closeBlogLists();

  if (Array.isArray(art.legalRefs) && art.legalRefs.length > 0) {
    htmlParts.push(`<p><br></p><p style="font-size:15px; font-weight:700; color:#312E81;">[관련 법령 핵심 요지]</p>`);
    art.legalRefs.forEach(ref => {
      if (!ref || !ref.citation) return;
      htmlParts.push(`<blockquote style="border-left:3px solid #4338CA; padding:10px 14px; background:#F5F7FF; margin:10px 0;"><p><strong>${escapeHtml(ref.citation)}</strong>${ref.title ? ` (${escapeHtml(ref.title)})` : ''}</p>${ref.summary ? `<p style="font-size:14px;">${escapeHtml(ref.summary)}</p>` : ''}</blockquote>`);
      textParts.push(`[법령] ${ref.citation}${ref.summary ? ' - ' + ref.summary : ''}`);
    });
  }

  htmlParts.push(`<hr style="border:none; border-top:1px solid #E2E8F0; margin:20px 0;" />`);
  htmlParts.push(`<p style="font-size:14px; color:#334155;"><strong>원문 출처:</strong> 공인중개사 소식지 터${art.caseNumber ? ` (${escapeHtml(art.caseNumber)})` : ''}</p>`);
  htmlParts.push(`<p style="font-size:14px;"><a href="${articleUrl}" target="_blank">${articleUrl}</a></p>`);
  if (APP_STORE_LINKS.oneStore) {
    htmlParts.push(`<p style="font-size:14px; color:#334155;"><strong>📱 소식지 터 앱 설치 (원스토어):</strong> <a href="${APP_STORE_LINKS.oneStore}" target="_blank">${APP_STORE_LINKS.oneStore}</a></p>`);
  }
  if (APP_STORE_LINKS.playStore) {
    htmlParts.push(`<p style="font-size:14px; color:#334155;"><strong>📱 소식지 터 앱 설치 (구글 플레이):</strong> <a href="${APP_STORE_LINKS.playStore}" target="_blank">${APP_STORE_LINKS.playStore}</a></p>`);
  }
  htmlParts.push(`<p><br></p><p style="font-size:13px; color:#64748B;">${tags}</p>`);

  textParts.push('---', `원문 출처: 공인중개사 소식지 터${art.caseNumber ? ` (${art.caseNumber})` : ''}`, articleUrl);
  if (APP_STORE_LINKS.oneStore) textParts.push(`📱 소식지 터 앱 설치 (원스토어): ${APP_STORE_LINKS.oneStore}`);
  if (APP_STORE_LINKS.playStore) textParts.push(`📱 소식지 터 앱 설치 (구글 플레이): ${APP_STORE_LINKS.playStore}`);
  textParts.push('', tags);

  return { html: htmlParts.join('\n'), plainText: textParts.join('\n') };
}
