@echo off
chcp 65001 > nul
echo ======================================================
echo  공인중개사 소식지 터 - SEO 페이지 동기화 및 배포
echo ======================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-seo.ps1"
if errorlevel 1 (
  echo.
  echo [오류] SEO 페이지 생성 중 문제가 발생했습니다.
  pause
  exit /b 1
)
echo.
echo GitHub Pages에 변경된 SEO 페이지를 반영하는 중...
git -C "%~dp0.." add articles sitemap.xml rss.xml index.html
git -C "%~dp0.." diff --cached --quiet
if %errorlevel%==0 (
  echo 변경된 기사가 없어 배포를 건너뜁니다.
) else (
  git -C "%~dp0.." commit -m "chore(seo): update static article pages, sitemap, and rss"
  git -C "%~dp0.." push origin main
  echo.
  echo [완료] 검색엔진용 정적 기사 페이지와 사이트맵이 배포되었습니다!
)
echo.
pause
