<#
.SYNOPSIS
  공인중개사 소식지 터 - 정적 SEO 페이지 자동 생성기 (Windows PowerShell 기본 내장용)
.DESCRIPTION
  1. Supabase에서 최신 발행 기사 전체를 조회
  2. 각 기사별 정적 HTML 생성 (articles/<id>.html) - 메타태그, OG, JSON-LD, 본문 HTML, 내부 링크 포함
  3. sitemap.xml 자동 생성 (구글/네이버 검색엔진용)
  4. rss.xml 자동 생성 (네이버 서치어드바이저 RSS 제출용)
  5. index.html 내 정적 기사 목차(SEO 크롤러용 <a> 링크) 자동 갱신
#>

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$ArticlesDir = Join-Path $RootDir 'articles'
$SiteUrl = 'https://no1korealtor.github.io/ter-magazine'
$OgImageUrl = "$SiteUrl/og-cover.jpg"
$SupabaseUrl = 'https://clzrbyplzjdrrscctcsl.supabase.co'
$SupabaseKey = 'sb_publishable_SqGXeBJseIB_4hjHB6GZ8g_rF_tv11k'
$StyleVer = '1796345000'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8File {
  param([string]$Path, [string]$Content)
  [System.IO.File]::WriteAllText($Path, $Content, $Utf8NoBom)
}

function Escape-Html {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = $Text.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;').Replace("'", '&#039;')
  return $t
}

function Escape-Xml {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = $Text.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;').Replace("'", '&apos;')
  return $t
}

function Safe-Cdata {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  return $Text.Replace(']]>', ']]]]><![CDATA[>')
}

function Sanitize-Id {
  param([string]$Id)
  if ([string]::IsNullOrEmpty($Id)) { return '' }
  return ($Id -replace '[^a-zA-Z0-9_-]', '')
}

function Strip-Markdown {
  param([string]$Md)
  if ([string]::IsNullOrEmpty($Md)) { return '' }
  $s = $Md -replace '(?m)^#{1,6}\s+', ''
  $s = $s -replace '\*\*(.+?)\*\*', '$1'
  $s = $s -replace '\*(.+?)\*', '$1'
  $s = $s -replace '(?m)^[-*•]\s+', ''
  $s = $s -replace '\s+', ' '
  return $s.Trim()
}

function Build-MetaDescription {
  param($Art)
  $parts = New-Object System.Collections.Generic.List[string]
  if ($Art.subtitle) { $parts.Add(([string]$Art.subtitle).Trim()) }
  if ($Art.summaryBullets -and $Art.summaryBullets.Count -gt 0) {
    $parts.Add(([string]$Art.summaryBullets[0]).Trim())
  }
  if ($parts.Count -eq 0 -and $Art.contentMarkdown) {
    $parts.Add((Strip-Markdown ([string]$Art.contentMarkdown)))
  }
  $combined = (($parts -join ' ') -replace '\s+', ' ').Trim()
  if ($combined.Length -gt 155) {
    return $combined.Substring(0, 152).Trim() + '...'
  }
  return $combined
}

function Build-Keywords {
  param($Art)
  $set = New-Object System.Collections.Generic.List[string]
  foreach ($k in @('공인중개사', '부동산판례', '공인중개사 소식지 터', '부동산법률', '중개실무')) { $set.Add($k) }
  if ($Art.category) { $set.Add([string]$Art.category) }
  if ($Art.docType -eq '질의회신') { $set.Add('국토부 질의회신'); $set.Add('유권해석') }
  if ($Art.caseNumber) { $set.Add([string]$Art.caseNumber) }
  if ($Art.govDept) { $set.Add([string]$Art.govDept) }
  $unique = $set | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique
  return ($unique -join ', ')
}

function Get-YmdDate {
  param([string]$PublishedAt, [string]$CreatedAt)
  if ($PublishedAt -and ($PublishedAt -match '^\d{4}-\d{2}-\d{2}')) {
    return $PublishedAt.Substring(0, 10)
  }
  if ($CreatedAt) {
    try { return ([DateTimeOffset]::Parse($CreatedAt)).ToString('yyyy-MM-dd') } catch {}
  }
  return (Get-Date).ToString('yyyy-MM-dd')
}

function Get-IsoDate {
  param([string]$PublishedAt, [string]$CreatedAt)
  if ($PublishedAt -and ($PublishedAt -match '^\d{4}-\d{2}-\d{2}')) {
    return $PublishedAt.Substring(0, 10) + 'T09:00:00+09:00'
  }
  if ($CreatedAt) {
    try { return ([DateTimeOffset]::Parse($CreatedAt)).ToString('yyyy-MM-ddTHH:mm:sszzz') } catch {}
  }
  return (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss+09:00')
}

function Get-Rfc822Date {
  param([string]$PublishedAt, [string]$CreatedAt)
  $iso = Get-IsoDate -PublishedAt $PublishedAt -CreatedAt $CreatedAt
  try {
    $dto = [DateTimeOffset]::Parse($iso)
    return $dto.ToUniversalTime().ToString('r', [System.Globalization.CultureInfo]::InvariantCulture)
  } catch {
    return ([DateTimeOffset]::UtcNow).ToString('r', [System.Globalization.CultureInfo]::InvariantCulture)
  }
}

function Extract-Headings {
  param([string]$Md)
  $res = New-Object System.Collections.Generic.List[string]
  if ([string]::IsNullOrEmpty($Md)) { return $res }
  $lines = ($Md -replace "`r`n", "`n") -split "`n"
  foreach ($raw in $lines) {
    $line = $raw.Trim()
    if ($line.StartsWith('## ')) {
      $res.Add(($line -replace '^##\s+', '').Trim())
    }
  }
  return $res
}

function Render-Markdown {
  param([string]$Md)
  if ([string]::IsNullOrEmpty($Md)) { return '' }
  $lines = ($Md -replace "`r`n", "`n") -split "`n"
  $sb = New-Object System.Text.StringBuilder
  $secIdx = 0
  $inList = $false

  foreach ($raw in $lines) {
    $line = $raw.Trim()
    if ([string]::IsNullOrEmpty($line)) {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      continue
    }

    if ($line.StartsWith('## ')) {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      $heading = Escape-Html (($line -replace '^##\s+', '').Trim())
      [void]$sb.AppendLine("<h2 id=`"sec-$secIdx`">$heading</h2>")
      $secIdx++
    } elseif ($line.StartsWith('### ')) {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      $heading3 = Escape-Html (($line -replace '^###\s+', '').Trim())
      [void]$sb.AppendLine("<h3 style=`"margin:22px 0 10px; font-size:1.05rem; color:var(--green-900); font-weight:800;`">$heading3</h3>")
    } elseif ($line -match '^-{3,}$') {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      [void]$sb.AppendLine('<hr style="border:none; border-top:1px solid #E6E1D8; margin:22px 0;" />')
    } elseif ($line.StartsWith('> ')) {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      $qtxt = Escape-Html ($line -replace '^>\s+', '')
      $qtxt = [regex]::Replace($qtxt, '\*\*(.+?)\*\*', '<strong>$1</strong>')
      $qtxt = [regex]::Replace($qtxt, '\*(.+?)\*', '<em>$1</em>')
      [void]$sb.AppendLine("<blockquote style=`"margin:12px 0 16px; padding:12px 16px; background:#F8FAFC; border-left:4px solid var(--green-700); border-radius:0 8px 8px 0; color:#1E293B; line-height:1.75; word-break:keep-all;`">$qtxt</blockquote>")
    } elseif ($line.StartsWith('- ') -or $line.StartsWith('* ')) {
      if (-not $inList) {
        [void]$sb.AppendLine('<ul style="margin:8px 0 16px 20px; line-height:1.8;">')
        $inList = $true
      }
      $txt = Escape-Html ($line -replace '^[-*]\s+', '')
      $txt = [regex]::Replace($txt, '\*\*(.+?)\*\*', '<strong>$1</strong>')
      [void]$sb.AppendLine("<li style=`"margin-bottom:8px;`">$txt</li>")
    } else {
      if ($inList) { [void]$sb.AppendLine('</ul>'); $inList = $false }
      $txt = Escape-Html $line
      $txt = [regex]::Replace($txt, '\*\*(.+?)\*\*', '<strong>$1</strong>')
      $txt = [regex]::Replace($txt, '(?<!\d\.)\s+([가-하]\.)\s+', '<br/><br/><strong>$1</strong> ')
      [void]$sb.AppendLine("<p style=`"margin-bottom:18px; line-height:1.85; font-size:1.02rem; word-break:keep-all; color:#22252A;`">$txt</p>")
    }
  }
  if ($inList) { [void]$sb.AppendLine('</ul>') }
  return $sb.ToString()
}

function Safe-Json {
  param($Obj)
  $json = $Obj | ConvertTo-Json -Depth 10 -Compress
  return $json.Replace('<', '\u003c')
}

function Render-ArticleHtml {
  param($Art, $AllArticles)
  $safeId = Sanitize-Id ([string]$Art.id)
  $articleUrl = "$SiteUrl/articles/$safeId.html"
  $metaDesc = Build-MetaDescription $Art
  $keywords = Build-Keywords $Art
  $isoDate = Get-IsoDate -PublishedAt ([string]$Art.publishedAt) -CreatedAt ([string]$Art._createdAt)
  $headings = Extract-Headings ([string]$Art.contentMarkdown)
  $bodyHtml = Render-Markdown ([string]$Art.contentMarkdown)
  $isInquiry = ($Art.docType -eq '질의회신')

  $articleLd = [ordered]@{
    '@context' = 'https://schema.org'
    '@type' = 'Article'
    headline = [string]$Art.title
    description = $metaDesc
    image = @($OgImageUrl)
    datePublished = $isoDate
    dateModified = $isoDate
    articleSection = if ($Art.category) { [string]$Art.category } else { '부동산판례' }
    keywords = $keywords
    inLanguage = 'ko-KR'
    author = [ordered]@{
      '@type' = 'Organization'
      name = '공인중개사 소식지 터 편집부'
      url = "$SiteUrl/"
    }
    publisher = [ordered]@{
      '@type' = 'Organization'
      name = '공인중개사 소식지 터 (신대림공인중개사사무소)'
      url = "$SiteUrl/"
      logo = [ordered]@{
        '@type' = 'ImageObject'
        url = $OgImageUrl
      }
    }
    mainEntityOfPage = [ordered]@{
      '@type' = 'WebPage'
      '@id' = $articleUrl
    }
  }

  $breadcrumbLd = [ordered]@{
    '@context' = 'https://schema.org'
    '@type' = 'BreadcrumbList'
    itemListElement = @(
      [ordered]@{ '@type' = 'ListItem'; position = 1; name = '공인중개사 소식지 터'; item = "$SiteUrl/" }
      [ordered]@{ '@type' = 'ListItem'; position = 2; name = $(if ($Art.category) { [string]$Art.category } else { '판례·실무' }); item = "$SiteUrl/" }
      [ordered]@{ '@type' = 'ListItem'; position = 3; name = [string]$Art.title; item = $articleUrl }
    )
  }

  $bulletsHtml = ''
  if ($Art.summaryBullets -and $Art.summaryBullets.Count -gt 0) {
    $bTitle = if ($isInquiry) { '💡 바쁜 소장님을 위한 질의회신 3초 요약 (Q&amp;A)' } else { '⚡ 바쁜 소장님을 위한 3줄 핵심 요약' }
    $bItems = ($Art.summaryBullets | ForEach-Object { "        <li>$(Escape-Html ([string]$_))</li>" }) -join "`n"
    $bulletsHtml = @"
    <div class="box-three-bullets">
      <div class="three-bullets-title">$bTitle</div>
      <ul class="three-bullets-list">
$bItems
      </ul>
    </div>
"@
  }

  $govInfoHtml = ''
  if ($isInquiry -or $Art.govDept -or $Art.govPhone) {
    $govCells = New-Object System.Collections.Generic.List[string]
    if ($Art.govDept) { $govCells.Add("        <div><strong style=`"color:#4B5563;`">• 소관기관/부서:</strong> <span style=`"font-weight:700; color:#1E293B;`">$(Escape-Html ([string]$Art.govDept))</span></div>") }
    if ($Art.govOfficial) { $govCells.Add("        <div><strong style=`"color:#4B5563;`">• 담당자/직급:</strong> <span style=`"font-weight:700; color:#1E293B;`">$(Escape-Html ([string]$Art.govOfficial))</span></div>") }
    if ($Art.govPhone) { $govCells.Add("        <div><strong style=`"color:#4B5563;`">• 직통 행정전화:</strong> <a href=`"tel:$(Escape-Html ([string]$Art.govPhone))`" style=`"font-weight:800; color:#2563EB; text-decoration:underline;`">☎ $(Escape-Html ([string]$Art.govPhone))</a></div>") }
    if ($Art.govDocNumber) { $govCells.Add("        <div><strong style=`"color:#4B5563;`">• 민원/회신번호:</strong> <span style=`"font-family:monospace; font-weight:600; color:#374151;`">$(Escape-Html ([string]$Art.govDocNumber))</span></div>") }
    $govGrid = $govCells -join "`n"
    $govInfoHtml = @"
    <div class="box-gov-info" style="background:#EFF6FF; border:1.5px solid #BFDBFE; border-left:5px solid #2563EB; border-radius:10px; padding:15px 18px; margin: 20px 0; font-family:var(--font-sans); box-shadow:0 2px 8px rgba(37,99,235,0.06);">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid #DBEAFE; padding-bottom:8px;">
        <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#1D4ED8; font-size:0.95rem;">
          <span>🏛️</span> <span>공식 행정 해석 소관기관 &amp; 실무 문의처</span>
        </div>
        <span style="font-size:0.75rem; background:#DBEAFE; color:#1E40AF; font-weight:800; padding:2px 8px; border-radius:4px;">정부 공식 회신</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; font-size:0.88rem;">
$govGrid
      </div>
      <div style="margin-top:10px; font-size:0.78rem; color:#6B7280; border-top:1px dashed #BFDBFE; padding-top:6px;">
        ※ 공무원의 성명·직위 및 업무 전화번호는 공공기관 정보공개법 및 개인정보보호법에 따른 적법한 공개 정보입니다.
      </div>
    </div>
"@
  }

  $editorNoteHtml = ''
  if ($Art.editorNote) {
    $noteLabel = if ($isInquiry) { '유권해석' } else { '판례' }
    $editorNoteHtml = @"
    <div class="box-editor-note" style="background:#F0FDF4; border:1.5px solid #86EFAC; border-left:5px solid #059669; border-radius:10px; padding:14px 16px; margin: 18px 0; font-family:var(--font-sans);">
      <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#047857; font-size:0.95rem; margin-bottom:8px;">
        <span>💡</span> <span>[편집자의 시선] 왜 이 ${noteLabel}에 주목해야 하는가</span>
      </div>
      <div style="font-size:0.92rem; color:#1F2937; line-height:1.65; white-space:pre-wrap; word-break:keep-all;">$(Escape-Html ([string]$Art.editorNote))</div>
    </div>
"@
  }

  $tocHtml = ''
  if ($headings.Count -gt 0) {
    $tocItems = New-Object System.Collections.Generic.List[string]
    for ($i = 0; $i -lt $headings.Count; $i++) {
      $tocItems.Add("        <li><a href=`"#sec-$i`" class=`"in-toc-link`"><span>$(Escape-Html $headings[$i])</span></a></li>")
    }
    $tocHtml = @"
    <nav class="box-in-article-toc" aria-label="기사 목차">
      <div class="in-article-toc-title">📑 이 기사의 자동 생성 목차 (클릭 시 이동)</div>
      <ul class="in-article-toc-list">
$($tocItems -join "`n")
      </ul>
    </nav>
"@
  }

  $others = @($AllArticles | Where-Object { (Sanitize-Id ([string]$_.id)) -ne $safeId })
  $sameCat = @($others | Where-Object { $_.category -eq $Art.category })
  $diffCat = @($others | Where-Object { $_.category -ne $Art.category })
  $related = @($sameCat + $diffCat) | Select-Object -First 5

  $relatedHtml = ''
  if ($related.Count -gt 0) {
    $relItems = New-Object System.Collections.Generic.List[string]
    foreach ($rel in $related) {
      $relId = Sanitize-Id ([string]$rel.id)
      $relMeta = Escape-Html ([string]$rel.category)
      if ($rel.caseNumber) { $relMeta += " · $(Escape-Html ([string]$rel.caseNumber))" }
      $relItems.Add(@"
        <li style="border-bottom: 1px solid #F0EDE5; padding-bottom: 10px;">
          <a href="./$relId.html" style="text-decoration: none; color: inherit; display: block;">
            <div style="font-size: 0.74rem; color: var(--green-700); font-weight: 700; margin-bottom: 3px;">$relMeta</div>
            <div style="font-size: 0.92rem; font-weight: 700; color: #22252A; line-height: 1.45;">$(Escape-Html ([string]$rel.title))</div>
          </a>
        </li>
"@)
    }
    $relatedHtml = @"
    <section style="margin-top: 24px; padding: 18px; background: #FFFFFF; border: 1px solid #ECE7DE; border-radius: 14px;">
      <h2 style="font-family: var(--font-serif); font-size: 1.02rem; color: var(--green-900); margin-bottom: 12px;">📚 함께 읽으면 좋은 소식지 터 판례·실무</h2>
      <ul style="list-style: none; display: flex; flex-direction: column; gap: 10px;">
$($relItems -join "`n")
      </ul>
    </section>
"@
  }

  $typeBadge = if ($isInquiry) {
    '<span style="background:#2563EB; color:#FFF; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:4px; margin-right:4px;">💡 행정청 질의회신</span>'
  } else {
    '<span style="background:#15803D; color:#FFF; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:4px; margin-right:4px;">⚖️ 법원 판례</span>'
  }

  $caseBadge = if ($Art.caseNumber) { "<span class=`"badge-casenum`">$(Escape-Html ([string]$Art.caseNumber))</span>" } else { '' }
  $subtitleHtml = if ($Art.subtitle) { "<p class=`"article-lead-text`">$(Escape-Html ([string]$Art.subtitle))</p>" } else { '' }
  $issueLabel = if ($Art.issueVol) { [string]$Art.issueVol } else { '공인중개사 소식지 터' }
  $dateLabel = if ($Art.issueVol) { [string]$Art.issueVol } elseif ($Art.publishedAt) { [string]$Art.publishedAt } else { '' }

  $bulletsSlice = @()
  if ($Art.summaryBullets) {
    $bulletsSlice = @($Art.summaryBullets | Select-Object -First 2 | ForEach-Object { [string]$_ })
  }
  $shareTitleJson = Safe-Json ([string]$Art.title)
  $shareBulletsJson = if ($bulletsSlice.Count -eq 0) { '[]' } elseif ($bulletsSlice.Count -eq 1) { '[' + (Safe-Json $bulletsSlice[0]) + ']' } else { Safe-Json $bulletsSlice }
  $shareCatJson = Safe-Json ([string]$Art.category)
  $shareCaseJson = Safe-Json ([string]$Art.caseNumber)
  $shareUrlJson = Safe-Json $articleUrl
  $articleLdJson = Safe-Json $articleLd
  $breadcrumbLdJson = Safe-Json $breadcrumbLd

  return @"
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#2E6B4D" />
  <title>$(Escape-Html ([string]$Art.title)) | 공인중개사 소식지 터</title>
  <meta name="description" content="$(Escape-Html $metaDesc)" />
  <meta name="keywords" content="$(Escape-Html $keywords)" />
  <meta name="author" content="공인중개사 소식지 터 편집부" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="canonical" href="$articleUrl" />

  <!-- Open Graph / SNS 공유 미리보기 -->
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:site_name" content="공인중개사 소식지 터" />
  <meta property="og:title" content="$(Escape-Html ([string]$Art.title))" />
  <meta property="og:description" content="$(Escape-Html $metaDesc)" />
  <meta property="og:url" content="$articleUrl" />
  <meta property="og:image" content="$OgImageUrl" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="article:published_time" content="$isoDate" />
  <meta property="article:section" content="$(Escape-Html $(if ($Art.category) { [string]$Art.category } else { '부동산판례' }))" />

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="$(Escape-Html ([string]$Art.title))" />
  <meta name="twitter:description" content="$(Escape-Html $metaDesc)" />
  <meta name="twitter:image" content="$OgImageUrl" />

  <link rel="manifest" href="../manifest.json" />
  <link rel="alternate" type="application/rss+xml" title="공인중개사 소식지 터 RSS" href="$SiteUrl/rss.xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;700;900&family=Pretendard:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../style.css?v=$StyleVer" />

  <!-- 검색엔진 구조화 데이터 (JSON-LD) -->
  <script type="application/ld+json">$articleLdJson</script>
  <script type="application/ld+json">$breadcrumbLdJson</script>
</head>
<body>
  <div class="app-shell">
    <header class="reader-masthead" style="padding-bottom: 14px;">
      <div class="masthead-meta-row">
        <a href="../index.html" class="issue-pill" style="text-decoration: none;">$(Escape-Html $issueLabel)</a>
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
            $typeBadge
            <span class="badge-category">$(Escape-Html ([string]$Art.category))</span>
            $caseBadge
          </div>
          <h1 class="article-headline">$(Escape-Html ([string]$Art.title))</h1>
          $subtitleHtml
          <div class="article-source-row">
            <span>공인중개사 소식지 <strong>터</strong> 편집부</span>
            <time datetime="$isoDate">$(Escape-Html $dateLabel)</time>
          </div>
        </header>

$bulletsHtml
$govInfoHtml
$editorNoteHtml
$tocHtml

        <div class="article-prose">
$bodyHtml
        </div>

$govInfoHtml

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

$relatedHtml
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
      var ARTICLE_TITLE = $shareTitleJson;
      var ARTICLE_BULLETS = $shareBulletsJson;
      var ARTICLE_CAT = $shareCatJson;
      var ARTICLE_CASE = $shareCaseJson;
      var SHARE_URL = $shareUrlJson;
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
          ? '\n\n💡 [바쁜 소장님을 위한 핵심 요약]\n' + ARTICLE_BULLETS.map(function (b) { return '• ' + b; }).join('\n')
          : '';
        var text = '📘 [공인중개사 소식지 터]\n📌 ' + ARTICLE_CAT + (ARTICLE_CASE ? ' | ' + ARTICLE_CASE : '') + '\n\n"' + ARTICLE_TITLE + '"' + bullets + '\n\n📲 기사 전문 읽기:\n' + SHARE_URL;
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
          var bullets = ARTICLE_BULLETS.map(function (b) { return '✔ ' + b; }).join('\n');
          var txt = '🚨 "' + ARTICLE_TITLE + '"\n\n' + bullets + '\n\n📖 전문 확인하기:\n' + SHARE_URL + '\n\n#공인중개사 #부동산판례 #소식지터';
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
"@
}

Write-Host 'Supabase에서 최신 기사 목록을 불러오는 중...'
$headers = @{
  'apikey' = $SupabaseKey
  'Authorization' = "Bearer $SupabaseKey"
}
$uri = "$SupabaseUrl/rest/v1/articles?select=id,data,created_at&order=created_at.desc"
$resp = Invoke-WebRequest -Uri $uri -Headers $headers -UseBasicParsing
$jsonText = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
$rows = $jsonText | ConvertFrom-Json

$articles = New-Object System.Collections.Generic.List[object]
foreach ($r in $rows) {
  if ($r -and $r.data) {
    $art = $r.data
    if (-not $art.PSObject.Properties['id'] -or [string]::IsNullOrEmpty([string]$art.id)) {
      $art | Add-Member -NotePropertyName 'id' -NotePropertyValue ([string]$r.id) -Force
    }
    $art | Add-Member -NotePropertyName '_createdAt' -NotePropertyValue ([string]$r.created_at) -Force
    $articles.Add($art)
  }
}

if ($articles.Count -eq 0) {
  throw 'Supabase에서 조회된 기사가 없습니다.'
}
Write-Host "총 $($articles.Count)건의 기사를 가져왔습니다."

if (-not (Test-Path $ArticlesDir)) {
  New-Item -ItemType Directory -Path $ArticlesDir -Force | Out-Null
}

$validFiles = New-Object System.Collections.Generic.HashSet[string]
foreach ($art in $articles) {
  $safeId = Sanitize-Id ([string]$art.id)
  if ([string]::IsNullOrEmpty($safeId)) { continue }
  $filename = "$safeId.html"
  [void]$validFiles.Add($filename)
  $html = Render-ArticleHtml -Art $art -AllArticles $articles
  Write-Utf8File -Path (Join-Path $ArticlesDir $filename) -Content $html
}

# 삭제된 기사의 이전 HTML 정리
Get-ChildItem -Path $ArticlesDir -Filter '*.html' | ForEach-Object {
  if (-not $validFiles.Contains($_.Name)) {
    Remove-Item $_.FullName -Force
    Write-Host "삭제된 기사 파일 정리: articles/$($_.Name)"
  }
}

# sitemap.xml 생성
$latestMod = Get-YmdDate -PublishedAt ([string]$articles[0].publishedAt) -CreatedAt ([string]$articles[0]._createdAt)
$sitemapUrls = New-Object System.Collections.Generic.List[string]
$sitemapUrls.Add(@"
  <url>
    <loc>$SiteUrl/</loc>
    <lastmod>$latestMod</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
"@)

foreach ($art in $articles) {
  $safeId = Sanitize-Id ([string]$art.id)
  if ([string]::IsNullOrEmpty($safeId)) { continue }
  $lastmod = Get-YmdDate -PublishedAt ([string]$art.publishedAt) -CreatedAt ([string]$art._createdAt)
  $sitemapUrls.Add(@"
  <url>
    <loc>$SiteUrl/articles/$safeId.html</loc>
    <lastmod>$lastmod</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
"@)
}

$sitemapXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
$($sitemapUrls -join "`n")
</urlset>
"@
Write-Utf8File -Path (Join-Path $RootDir 'sitemap.xml') -Content $sitemapXml

# rss.xml 생성
$latestRfc = Get-Rfc822Date -PublishedAt ([string]$articles[0].publishedAt) -CreatedAt ([string]$articles[0]._createdAt)
$rssItems = New-Object System.Collections.Generic.List[string]
foreach ($art in ($articles | Select-Object -First 50)) {
  $safeId = Sanitize-Id ([string]$art.id)
  $link = "$SiteUrl/articles/$safeId.html"
  $desc = Build-MetaDescription $art
  $pubDate = Get-Rfc822Date -PublishedAt ([string]$art.publishedAt) -CreatedAt ([string]$art._createdAt)
  $cat = if ($art.category) { [string]$art.category } else { '부동산판례' }
  $rssItems.Add(@"
    <item>
      <title><![CDATA[$(Safe-Cdata ([string]$art.title))]]></title>
      <link>$(Escape-Xml $link)</link>
      <guid isPermaLink="true">$(Escape-Xml $link)</guid>
      <pubDate>$pubDate</pubDate>
      <category><![CDATA[$(Safe-Cdata $cat)]]></category>
      <description><![CDATA[$(Safe-Cdata $desc)]]></description>
    </item>
"@)
}

$rssXml = @"
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>공인중개사 소식지 터 - 실전 판례·법률 매거진</title>
    <link>$SiteUrl/</link>
    <atom:link href="$SiteUrl/rss.xml" rel="self" type="application/rss+xml" />
    <description>개업공인중개사의 안전한 계약과 권익을 지키는 실전 부동산 판례·행정처분·국토부 질의회신 매거진</description>
    <language>ko</language>
    <lastBuildDate>$latestRfc</lastBuildDate>
$($rssItems -join "`n")
  </channel>
</rss>
"@
Write-Utf8File -Path (Join-Path $RootDir 'rss.xml') -Content $rssXml

# index.html 정적 목차 갱신
$indexPath = Join-Path $RootDir 'index.html'
$indexHtml = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
$startMarker = '<!-- SEO_STATIC_TOC_START -->'
$endMarker = '<!-- SEO_STATIC_TOC_END -->'
$startIdx = $indexHtml.IndexOf($startMarker)
$endIdx = $indexHtml.IndexOf($endMarker)

if ($startIdx -ge 0 -and $endIdx -gt $startIdx) {
  $tocMarkup = New-Object System.Collections.Generic.List[string]
  for ($i = 0; $i -lt $articles.Count; $i++) {
    $art = $articles[$i]
    $safeId = Sanitize-Id ([string]$art.id)
    $num = ($i + 1).ToString('00')
    $inqBadge = if ($art.docType -eq '질의회신') { '<span class="toc-entry-cat" style="background:#2563EB; color:#FFF;">💡 질의회신</span>' } else { '' }
    $caseSpan = if ($art.caseNumber) { "<span class=`"toc-entry-casenum`">$(Escape-Html ([string]$art.caseNumber))</span>" } else { '' }
    $subDiv = if ($art.subtitle) { "<div class=`"toc-entry-subtext`">$(Escape-Html ([string]$art.subtitle))</div>" } else { '' }
    $tocMarkup.Add(@"
            <li class="auto-toc-entry" data-id="$(Escape-Html $safeId)">
              <a href="./articles/$safeId.html" style="text-decoration:none; color:inherit; display:block;">
                <div class="toc-entry-top">
                  <span class="toc-entry-num">$num</span>
                  <div class="toc-entry-content-col">
                    <div class="toc-entry-badge-row">
                      $inqBadge
                      <span class="toc-entry-cat">$(Escape-Html ([string]$art.category))</span>
                      $caseSpan
                    </div>
                    <div class="toc-entry-text">$(Escape-Html ([string]$art.title))</div>
                    $subDiv
                  </div>
                </div>
                <div class="toc-entry-bottom-bar">
                  <span>기사 읽기</span>
                  <span class="arrow-sym">→</span>
                </div>
              </a>
            </li>
"@)
  }
  $replacement = "$startMarker`n$($tocMarkup -join "`n")`n          $endMarker"
  $indexHtml = $indexHtml.Substring(0, $startIdx) + $replacement + $indexHtml.Substring($endIdx + $endMarker.Length)
  $indexHtml = [regex]::Replace($indexHtml, '(<span class="toc-count-badge" id="totalArticleCount">)\d+건 수록(</span>)', "`${1}$($articles.Count)건 수록`${2}")
  Write-Utf8File -Path $indexPath -Content $indexHtml
  Write-Host "index.html 정적 목차 $($articles.Count)건 갱신 완료"
}

Write-Host "SEO 빌드 완료: 정적 페이지 $($validFiles.Count)개, sitemap.xml, rss.xml 생성됨."
