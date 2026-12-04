/**
 * 공인중개사 소식지 터 - 정적 SEO 페이지 자동 생성기
 *
 * 기능:
 * 1. Supabase에서 최신 발행 기사 전체를 조회
 * 2. 각 기사별 정적 HTML 생성 (articles/<id>.html) - 메타태그, OG, JSON-LD, 본문 HTML, 내부 링크 포함
 * 3. sitemap.xml 자동 생성 (구글/네이버 검색엔진용)
 * 4. rss.xml 자동 생성 (네이버 서치어드바이저 RSS 제출용)
 * 5. index.html 내 정적 기사 목차(SEO 크롤러용 <a> 링크) 자동 갱신
 *
 * 실행: node scripts/build-seo.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ARTICLES_DIR = path.join(ROOT_DIR, 'articles');

const SITE_URL = 'https://no1korealtor.github.io/ter-magazine';
const OG_IMAGE_URL = `${SITE_URL}/og-cover.jpg`;
const SUPABASE_URL = 'https://clzrbyplzjdrrscctcsl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_SqGXeBJseIB_4hjHB6GZ8g_rF_tv11k';
const STYLE_VER = '1796345000';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeXml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function stripMarkdown(md) {
  if (!md) return '';
  return String(md)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildMetaDescription(art) {
  const parts = [];
  if (art.subtitle) parts.push(art.subtitle.trim());
  if (Array.isArray(art.summaryBullets) && art.summaryBullets.length > 0) {
    parts.push(art.summaryBullets[0].trim());
  }
  if (parts.length === 0 && art.contentMarkdown) {
    parts.push(stripMarkdown(art.contentMarkdown));
  }
  const combined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return combined.length > 155 ? combined.slice(0, 152).trim() + '...' : combined;
}

function buildKeywords(art) {
  const base = ['공인중개사', '부동산판례', '공인중개사 소식지 터', '부동산법률', '중개실무'];
  if (art.category) base.push(art.category);
  if (art.docType === '질의회신') base.push('국토부 질의회신', '유권해석');
  if (art.caseNumber) base.push(art.caseNumber);
  if (art.govDept) base.push(art.govDept);
  return [...new Set(base.filter(Boolean))].join(', ');
}

function toIsoDate(publishedAt, createdAt) {
  if (publishedAt && /^\d{4}-\d{2}-\d{2}/.test(publishedAt)) {
    return `${publishedAt.slice(0, 10)}T09:00:00+09:00`;
  }
  if (createdAt) {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function toYmd(publishedAt, createdAt) {
  if (publishedAt && /^\d{4}-\d{2}-\d{2}/.test(publishedAt)) {
    return publishedAt.slice(0, 10);
  }
  if (createdAt) {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function toRfc822(publishedAt, createdAt) {
  const iso = toIsoDate(publishedAt, createdAt);
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

function extractHeadings(md) {
  if (!md) return [];
  return String(md)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('## '))
    .map(line => line.replace(/^##\s+/, '').trim());
}

function renderMarkdown(md) {
  if (!md) return '';
  const normalized = String(md).replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  let html = '';
  let secIdx = 0;
  let inList = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) { html += '</ul>'; inList = false; }
      continue;
    }

    if (line.startsWith('## ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h2 id="sec-${secIdx}">${escapeHtml(line.replace(/^##\s+/, ''))}</h2>\n`;
      secIdx++;
    } else if (line.startsWith('### ')) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<h3 style="margin:22px 0 10px; font-size:1.05rem; color:var(--green-900); font-weight:800;">${escapeHtml(line.replace(/^###\s+/, ''))}</h3>\n`;
    } else if (/^-{3,}$/.test(line)) {
      if (inList) { html += '</ul>'; inList = false; }
      html += `<hr style="border:none; border-top:1px solid #E6E1D8; margin:22px 0;" />\n`;
    } else if (line.startsWith('> ')) {
      if (inList) { html += '</ul>'; inList = false; }
      let qtxt = escapeHtml(line.replace(/^>\s+/, ''))
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>');
      html += `<blockquote style="margin:12px 0 16px; padding:12px 16px; background:#F8FAFC; border-left:4px solid var(--green-700); border-radius:0 8px 8px 0; color:#1E293B; line-height:1.75; word-break:keep-all;">${qtxt}</blockquote>\n`;
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) { html += '<ul style="margin:8px 0 16px 20px; line-height:1.8;">\n'; inList = true; }
      const txt = escapeHtml(line.replace(/^[-*]\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      html += `<li style="margin-bottom:8px;">${txt}</li>\n`;
    } else {
      if (inList) { html += '</ul>\n'; inList = false; }
      let txt = escapeHtml(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      txt = txt.replace(/\s+([가-하]\.)\s+/g, '<br/><br/><strong>$1</strong> ');
      html += `<p style="margin-bottom:18px; line-height:1.85; font-size:1.02rem; word-break:keep-all; color:#22252A;">${txt}</p>\n`;
    }
  }
  if (inList) html += '</ul>\n';
  return html;
}

function renderArticleHtml(art, allArticles) {
  const safeId = sanitizeId(art.id);
  const articleUrl = `${SITE_URL}/articles/${safeId}.html`;
  const metaDesc = buildMetaDescription(art);
  const keywords = buildKeywords(art);
  const isoDate = toIsoDate(art.publishedAt, art._createdAt);
  const headings = extractHeadings(art.contentMarkdown);
  const bodyHtml = renderMarkdown(art.contentMarkdown);
  const isInquiry = art.docType === '질의회신';

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: art.title || '',
    description: metaDesc,
    image: [OG_IMAGE_URL],
    datePublished: isoDate,
    dateModified: isoDate,
    articleSection: art.category || '부동산판례',
    keywords,
    inLanguage: 'ko-KR',
    author: {
      '@type': 'Organization',
      name: '공인중개사 소식지 터 편집부',
      url: `${SITE_URL}/`
    },
    publisher: {
      '@type': 'Organization',
      name: '공인중개사 소식지 터 (신대림공인중개사사무소)',
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: OG_IMAGE_URL
      }
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl
    }
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: '공인중개사 소식지 터',
        item: `${SITE_URL}/`
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: art.category || '판례·실무',
        item: `${SITE_URL}/`
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: art.title || '',
        item: articleUrl
      }
    ]
  };

  const bulletsHtml = Array.isArray(art.summaryBullets) && art.summaryBullets.length > 0 ? `
    <div class="box-three-bullets">
      <div class="three-bullets-title">${isInquiry ? '💡 바쁜 소장님을 위한 질의회신 3초 요약 (Q&amp;A)' : '⚡ 바쁜 소장님을 위한 3줄 핵심 요약'}</div>
      <ul class="three-bullets-list">
        ${art.summaryBullets.map(b => `<li>${escapeHtml(b)}</li>`).join('\n        ')}
      </ul>
    </div>` : '';

  const govInfoHtml = (isInquiry || art.govDept || art.govPhone) ? `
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
    </div>` : '';

  const editorNoteHtml = art.editorNote ? `
    <div class="box-editor-note" style="background:#F0FDF4; border:1.5px solid #86EFAC; border-left:5px solid #059669; border-radius:10px; padding:14px 16px; margin: 18px 0; font-family:var(--font-sans);">
      <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#047857; font-size:0.95rem; margin-bottom:8px;">
        <span>💡</span> <span>[편집자의 시선] 왜 이 ${isInquiry ? '유권해석' : '판례'}에 주목해야 하는가</span>
      </div>
      <div style="font-size:0.92rem; color:#1F2937; line-height:1.65; white-space:pre-wrap; word-break:keep-all;">${escapeHtml(art.editorNote)}</div>
    </div>` : '';

  const tocHtml = headings.length > 0 ? `
    <nav class="box-in-article-toc" aria-label="기사 목차">
      <div class="in-article-toc-title">📑 이 기사의 자동 생성 목차 (클릭 시 이동)</div>
      <ul class="in-article-toc-list">
        ${headings.map((h, i) => `<li><a href="#sec-${i}" class="in-toc-link"><span>${escapeHtml(h)}</span></a></li>`).join('\n        ')}
      </ul>
    </nav>` : '';

  // 관련 기사(같은 카테고리 우선 + 최신 기사) 내부 링크 5건
  const otherArticles = allArticles.filter(a => sanitizeId(a.id) !== safeId);
  const sameCat = otherArticles.filter(a => a.category === art.category);
  const diffCat = otherArticles.filter(a => a.category !== art.category);
  const related = [...sameCat, ...diffCat].slice(0, 5);

  const relatedHtml = related.length > 0 ? `
    <section style="margin-top: 24px; padding: 18px; background: #FFFFFF; border: 1px solid #ECE7DE; border-radius: 14px;">
      <h2 style="font-family: var(--font-serif); font-size: 1.02rem; color: var(--green-900); margin-bottom: 12px;">📚 함께 읽으면 좋은 소식지 터 판례·실무</h2>
      <ul style="list-style: none; display: flex; flex-direction: column; gap: 10px;">
        ${related.map(rel => {
          const relId = sanitizeId(rel.id);
          return `
        <li style="border-bottom: 1px solid #F0EDE5; padding-bottom: 10px;">
          <a href="./${relId}.html" style="text-decoration: none; color: inherit; display: block;">
            <div style="font-size: 0.74rem; color: var(--green-700); font-weight: 700; margin-bottom: 3px;">${escapeHtml(rel.category || '')}${rel.caseNumber ? ` · ${escapeHtml(rel.caseNumber)}` : ''}</div>
            <div style="font-size: 0.92rem; font-weight: 700; color: #22252A; line-height: 1.45;">${escapeHtml(rel.title)}</div>
          </a>
        </li>`;
        }).join('')}
      </ul>
    </section>` : '';

  const safeJson = (val) => JSON.stringify(val).replace(/</g, '\\u003c');
  const shareTitleJson = safeJson(art.title || '');
  const shareSummaryJson = safeJson((art.summaryBullets || []).slice(0, 2));
  const shareCategoryJson = safeJson(art.category || '');
  const shareCaseJson = safeJson(art.caseNumber || '');
  const shareUrlJson = safeJson(articleUrl);

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#2E6B4D" />
  <title>${escapeHtml(art.title)} | 공인중개사 소식지 터</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <meta name="keywords" content="${escapeHtml(keywords)}" />
  <meta name="author" content="공인중개사 소식지 터 편집부" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="canonical" href="${articleUrl}" />

  <!-- Open Graph / SNS 공유 미리보기 -->
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="공인중개사 소식지 터" />
  <meta property="og:title" content="${escapeHtml(art.title)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:url" content="${articleUrl}" />
  <meta property="og:image" content="${OG_IMAGE_URL}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="article:published_time" content="${isoDate}" />
  <meta property="article:section" content="${escapeHtml(art.category || '부동산판례')}" />

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(art.title)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}" />
  <meta name="twitter:image" content="${OG_IMAGE_URL}" />

  <link rel="manifest" href="../manifest.json" />
  <link rel="alternate" type="application/rss+xml" title="공인중개사 소식지 터 RSS" href="${SITE_URL}/rss.xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;700;900&family=Pretendard:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../style.css?v=${STYLE_VER}" />

  <!-- 검색엔진 구조화 데이터 (JSON-LD) -->
  <script type="application/ld+json">${JSON.stringify(articleLd).replace(/</g, '\\u003c')}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c')}</script>
</head>
<body>
  <div class="app-shell">
    <header class="reader-masthead" style="padding-bottom: 14px;">
      <div class="masthead-meta-row">
        <a href="../index.html" class="issue-pill" style="text-decoration: none;">${escapeHtml(art.issueVol || '공인중개사 소식지 터')}</a>
        <div class="masthead-actions">
          <a href="https://no1korealtor.github.io/realtor-card/" class="nav-icon-btn" target="_blank" rel="noopener noreferrer" style="text-decoration: none; color: inherit; display: inline-flex; align-items: center; gap: 4px;">
            <span>🪪 소장 명함</span>
          </a>
          <a href="../index.html" class="nav-icon-btn" style="text-decoration: none; color: inherit; display: inline-flex; align-items: center; gap: 4px;">
            <span>📑 전체목차</span>
          </a>
        </div>
      </div>

      <a href="../index.html" class="brand-section" style="text-decoration: none; color: inherit; margin-bottom: 0;">
        <div class="brand-logo-seal">터</div>
        <div class="brand-info">
          <span class="brand-tagline">개업공인중개사를 위한 실전 판례·법률 소식지</span>
          <div class="brand-title">공인중개사 소식지 <span class="accent-char">터</span></div>
        </div>
      </a>
    </header>

    <main class="main-feed">
      <div class="detail-top-nav">
        <a href="../index.html" class="btn-nav-back" style="text-decoration: none;">← 전체 목차로 돌아가기</a>
        <div class="detail-actions">
          <button type="button" class="btn-reader-tool btn-kakao-top" id="btnShareTop">📤 공유</button>
          <button type="button" class="btn-reader-tool" id="btnFontToggle">가± 글자크기</button>
        </div>
      </div>

      <article class="detail-article-paper">
        <header class="article-head">
          <div class="article-head-badges">
            ${isInquiry
              ? `<span style="background:#2563EB; color:#FFF; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:4px; margin-right:4px;">💡 행정청 질의회신</span>`
              : `<span style="background:#15803D; color:#FFF; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:4px; margin-right:4px;">⚖️ 법원 판례</span>`}
            <span class="badge-category">${escapeHtml(art.category || '')}</span>
            ${art.caseNumber ? `<span class="badge-casenum">${escapeHtml(art.caseNumber)}</span>` : ''}
          </div>
          <h1 class="article-headline">${escapeHtml(art.title)}</h1>
          ${art.subtitle ? `<p class="article-lead-text">${escapeHtml(art.subtitle)}</p>` : ''}
          <div class="article-source-row">
            <span>공인중개사 소식지 <strong>터</strong> 편집부</span>
            <time datetime="${isoDate}">${escapeHtml(art.issueVol || art.publishedAt || '')}</time>
          </div>
        </header>

        ${bulletsHtml}
        ${govInfoHtml}
        ${editorNoteHtml}
        ${tocHtml}

        <div class="article-prose">
          ${bodyHtml}
        </div>

        ${govInfoHtml}

        <!-- 현장 중개 실무 연계: 중개노트 소개 카드 배너 -->
        <div style="margin: 28px 0 18px; padding: 16px 18px; background: #F8FAFC; border: 1.5px solid #CBD5E1; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; gap: 14px; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 1.7rem; background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 10px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">🏡</span>
            <div>
              <div style="font-size: 0.76rem; font-weight: 800; color: #2563EB; letter-spacing: -0.2px;">현장 공인중개사 실무 필수 도구</div>
              <div style="font-size: 0.95rem; font-weight: 800; color: #0F172A; margin-top: 2px;">안내부터 매물 현황 정리까지 한 번에 — 중개노트</div>
              <div style="font-size: 0.78rem; color: #64748B; margin-top: 2px; line-height: 1.35;">바쁜 현장에서 깜빡하기 쉬운 매물 상태와 손님 브리핑을 1초 만에 관리하세요.</div>
            </div>
          </div>
          <a href="https://no1korealtor.github.io/showing-note/" target="_blank" rel="noopener noreferrer" style="white-space: nowrap; background: #1E293B; color: #FFFFFF; font-size: 0.82rem; font-weight: 800; padding: 10px 14px; border-radius: 8px; text-decoration: none; flex-shrink: 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            열기 ↗
          </a>
        </div>

        <div class="article-share-box">
          <div class="share-box-desc">💡 이 기사가 유용하셨나요? 카톡·스레드·페이스북에 공유하거나 소식지 터 홈에서 더 많은 판례를 확인하세요!</div>
          <div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;">
            <button type="button" id="btnShareKakao" style="background:#FEE500; color:#191919; border:none; border-radius:8px; padding:10px 14px; font-weight:800; font-size:0.86rem; cursor:pointer;">💬 카톡/링크 공유</button>
            <button type="button" id="btnShareThreads" style="background:#000000; color:#FFFFFF; border:none; border-radius:8px; padding:10px 14px; font-weight:800; font-size:0.86rem; cursor:pointer;">🧵 Threads</button>
            <button type="button" id="btnShareFacebook" style="background:#1877F2; color:#FFFFFF; border:none; border-radius:8px; padding:10px 14px; font-weight:800; font-size:0.86rem; cursor:pointer;">📘 Facebook</button>
            <a href="../index.html" style="background:var(--green-800); color:#FFFFFF; text-decoration:none; border-radius:8px; padding:10px 14px; font-weight:800; font-size:0.86rem; display:inline-flex; align-items:center;">📑 전체 기사 보기</a>
          </div>
        </div>
      </article>

      ${relatedHtml}
    </main>

    <footer class="app-footer">
      <div class="footer-logo">공인중개사 소식지 <strong>터 [址]</strong></div>
      <p class="footer-slogan">개업공인중개사의 안전한 계약과 권익을 지키는 실전 판례·법률 매거진</p>
      <div class="footer-imprint">
        <div class="imprint-title">신대림공인중개사사무소</div>
        <div class="imprint-grid">
          <div><span>대표 / 발행·편집인</span> <a href="https://no1korealtor.github.io/realtor-card/" target="_blank" rel="noopener noreferrer" style="color:#2563eb; font-weight:800; text-decoration:none;">조항준 (모바일 명함 ↗)</a></div>
          <div><span>청소년 보호책임자</span> <strong>조항준</strong></div>
          <div><span>등록번호</span> <strong>서울, 아53763</strong></div>
          <div><span>등록일자</span> 2021년 06월 14일</div>
          <div><span>사업자등록번호</span> 219-01-50737</div>
          <div><span>전화번호</span> 02-375-4489</div>
          <div><span>주소</span> 서울특별시 마포구 모래내로7길 52 (성산동)</div>
        </div>
      </div>
      <p class="footer-copy">© 2026 공인중개사 소식지 터. All rights reserved.</p>
    </footer>
  </div>

  <div id="toastContainer" class="toast-container"></div>
  <script>
    (function () {
      var ARTICLE_TITLE = ${shareTitleJson};
      var ARTICLE_BULLETS = ${shareSummaryJson};
      var ARTICLE_CAT = ${shareCategoryJson};
      var ARTICLE_CASE = ${shareCaseJson};
      var SHARE_URL = ${shareUrlJson};
      var fontScale = 1;

      function toast(msg) {
        var c = document.getElementById('toastContainer');
        if (!c) return;
        var t = document.createElement('div');
        t.className = 'toast-bubble';
        t.textContent = msg;
        c.appendChild(t);
        setTimeout(function () { t.remove(); }, 2600);
      }

      function shareKakao() {
        var bullets = ARTICLE_BULLETS.length
          ? '\\n\\n💡 [바쁜 소장님을 위한 핵심 요약]\\n' + ARTICLE_BULLETS.map(function (b) { return '• ' + b; }).join('\\n')
          : '';
        var text = '📘 [공인중개사 소식지 터]\\n📌 ' + ARTICLE_CAT + (ARTICLE_CASE ? ' | ' + ARTICLE_CASE : '') + '\\n\\n"' + ARTICLE_TITLE + '"' + bullets + '\\n\\n📲 기사 전문 읽기:\\n' + SHARE_URL;
        if (navigator.share) {
          navigator.share({ title: '[공인중개사 소식지 터] ' + ARTICLE_TITLE, text: text, url: SHARE_URL }).catch(function () {});
          return;
        }
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () {
            toast('💬 요약문과 링크가 복사되었습니다! 카톡에 붙여넣기 하세요.');
          });
        }
      }

      var btnFont = document.getElementById('btnFontToggle');
      if (btnFont) {
        btnFont.addEventListener('click', function () {
          var scales = [1, 1.12, 1.25];
          fontScale = scales[(scales.indexOf(fontScale) + 1) % scales.length];
          document.documentElement.style.setProperty('--font-scale', fontScale);
          toast('글자 크기: ' + Math.round(fontScale * 100) + '%');
        });
      }

      var btnTop = document.getElementById('btnShareTop');
      var btnKakao = document.getElementById('btnShareKakao');
      if (btnTop) btnTop.addEventListener('click', shareKakao);
      if (btnKakao) btnKakao.addEventListener('click', shareKakao);

      var btnThreads = document.getElementById('btnShareThreads');
      if (btnThreads) {
        btnThreads.addEventListener('click', function () {
          var bullets = ARTICLE_BULLETS.map(function (b) { return '✔ ' + b; }).join('\\n');
          var txt = '🚨 "' + ARTICLE_TITLE + '"\\n\\n' + bullets + '\\n\\n📖 전문 확인하기:\\n' + SHARE_URL + '\\n\\n#공인중개사 #부동산판례 #소식지터';
          window.open('https://www.threads.net/intent/post?text=' + encodeURIComponent(txt), '_blank');
        });
      }

      var btnFb = document.getElementById('btnShareFacebook');
      if (btnFb) {
        btnFb.addEventListener('click', function () {
          window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(SHARE_URL), '_blank', 'width=600,height=500');
        });
      }
    })();
  </script>
</body>
</html>
`;
}

function safeCdata(str) {
  return String(str || '').replace(/]]>/g, ']]]]><![CDATA[>');
}

function buildSitemapXml(articles) {
  const latestMod = articles.length > 0
    ? toYmd(articles[0].publishedAt, articles[0]._createdAt)
    : new Date().toISOString().slice(0, 10);
  const urls = [
    `  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${latestMod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`
  ];

  for (const art of articles) {
    const safeId = sanitizeId(art.id);
    if (!safeId) continue;
    const lastmod = toYmd(art.publishedAt, art._createdAt);
    urls.push(`  <url>
    <loc>${SITE_URL}/articles/${safeId}.html</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

function buildRssXml(articles) {
  const latestRfc = articles.length > 0
    ? toRfc822(articles[0].publishedAt, articles[0]._createdAt)
    : new Date().toUTCString();
  const items = articles.slice(0, 50).map(art => {
    const safeId = sanitizeId(art.id);
    const link = `${SITE_URL}/articles/${safeId}.html`;
    const desc = buildMetaDescription(art);
    const pubDate = toRfc822(art.publishedAt, art._createdAt);
    return `    <item>
      <title><![CDATA[${safeCdata(art.title)}]]></title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category><![CDATA[${safeCdata(art.category || '부동산판례')}]]></category>
      <description><![CDATA[${safeCdata(desc)}]]></description>
    </item>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>공인중개사 소식지 터 - 실전 판례·법률 매거진</title>
    <link>${SITE_URL}/</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>개업공인중개사의 안전한 계약과 권익을 지키는 실전 부동산 판례·행정처분·국토부 질의회신 매거진</description>
    <language>ko</language>
    <lastBuildDate>${latestRfc}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

function buildStaticTocMarkup(articles) {
  return articles.map((art, idx) => {
    const safeId = sanitizeId(art.id);
    const num = String(idx + 1).padStart(2, '0');
    return `            <li class="auto-toc-entry" data-id="${escapeHtml(safeId)}">
              <a href="./articles/${safeId}.html" style="text-decoration:none; color:inherit; display:block;">
                <div class="toc-entry-top">
                  <span class="toc-entry-num">${num}</span>
                  <div class="toc-entry-content-col">
                    <div class="toc-entry-badge-row">
                      ${art.docType === '질의회신' ? `<span class="toc-entry-cat" style="background:#2563EB; color:#FFF;">💡 질의회신</span>` : ''}
                      <span class="toc-entry-cat">${escapeHtml(art.category || '')}</span>
                      ${art.caseNumber ? `<span class="toc-entry-casenum">${escapeHtml(art.caseNumber)}</span>` : ''}
                    </div>
                    <div class="toc-entry-text">${escapeHtml(art.title || '')}</div>
                    ${art.subtitle ? `<div class="toc-entry-subtext">${escapeHtml(art.subtitle)}</div>` : ''}
                  </div>
                </div>
                <div class="toc-entry-bottom-bar">
                  <span>기사 읽기</span>
                  <span class="arrow-sym">→</span>
                </div>
              </a>
            </li>`;
  }).join('\n');
}

async function fetchArticlesFromSupabase() {
  const url = `${SUPABASE_URL}/rest/v1/articles?select=id,data,created_at&order=created_at.desc`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`
    }
  });
  if (!res.ok) {
    throw new Error(`Supabase 조회 실패 (${res.status}): ${await res.text()}`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Supabase에서 조회된 기사가 없습니다.');
  }
  return rows
    .filter(r => r && r.data && (r.data.id || r.id))
    .map(r => ({
      ...r.data,
      id: r.data.id || r.id,
      _createdAt: r.created_at
    }));
}

async function updateIndexHtmlStaticToc(articles) {
  const indexPath = path.join(ROOT_DIR, 'index.html');
  let html = await fs.readFile(indexPath, 'utf8');
  const startMarker = '<!-- SEO_STATIC_TOC_START -->';
  const endMarker = '<!-- SEO_STATIC_TOC_END -->';
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const replacement = `${startMarker}\n${buildStaticTocMarkup(articles)}\n          ${endMarker}`;
    html = html.slice(0, startIdx) + replacement + html.slice(endIdx + endMarker.length);
    html = html.replace(
      /(<span class="toc-count-badge" id="totalArticleCount">)\d+건 수록(<\/span>)/,
      `$1${articles.length}건 수록$2`
    );
    await fs.writeFile(indexPath, html, 'utf8');
    console.log(`index.html 정적 목차 ${articles.length}건 갱신 완료`);
  } else {
    console.warn('index.html에서 SEO_STATIC_TOC 마커를 찾지 못했습니다.');
  }
}

async function main() {
  console.log('Supabase에서 최신 기사 목록을 불러오는 중...');
  const articles = await fetchArticlesFromSupabase();
  console.log(`총 ${articles.length}건의 기사를 가져왔습니다.`);

  await fs.mkdir(ARTICLES_DIR, { recursive: true });

  const validFiles = new Set();
  for (const art of articles) {
    const safeId = sanitizeId(art.id);
    if (!safeId) continue;
    const filename = `${safeId}.html`;
    validFiles.add(filename);
    const html = renderArticleHtml(art, articles);
    await fs.writeFile(path.join(ARTICLES_DIR, filename), html, 'utf8');
  }

  // 삭제된 기사의 옛 HTML 정리
  const existingFiles = await fs.readdir(ARTICLES_DIR);
  for (const file of existingFiles) {
    if (file.endsWith('.html') && !validFiles.has(file)) {
      await fs.unlink(path.join(ARTICLES_DIR, file));
      console.log(`삭제된 기사 파일 정리: articles/${file}`);
    }
  }

  await fs.writeFile(path.join(ROOT_DIR, 'sitemap.xml'), buildSitemapXml(articles), 'utf8');
  await fs.writeFile(path.join(ROOT_DIR, 'rss.xml'), buildRssXml(articles), 'utf8');
  await updateIndexHtmlStaticToc(articles);

  console.log(`SEO 빌드 완료: 정적 페이지 ${validFiles.size}개, sitemap.xml, rss.xml 생성됨.`);
}

main().catch(err => {
  console.error('SEO 빌드 오류:', err);
  process.exit(1);
});
