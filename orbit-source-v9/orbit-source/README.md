# Orbit IDE 소스 — v9

현재 게시된 v9 소스입니다. 마지막 Fast View 변경이 포함되어 있으며, 해당 조작 방식은 사용자 검수가 승인되지 않은 상태입니다.

## 폴더
- dist/: 브라우저 앱 HTML, CSS, JavaScript 및 리소스
- dist/core/: 코어와 화면 환경 관리자
- dist/modules/: 기능 모듈
- tests/: 자동 테스트
- docs/adr/: 구조 설계 기록
- local/: 이전 로컬 실행 관련 소스 (완성된 데스크톱 제품 아님)

## 웹 앱 실행
Python 3가 설치된 환경에서 압축을 풀고 orbit-source 폴더에서 실행합니다.

    python -m http.server 8000 --directory dist

브라우저에서 http://localhost:8000 을 여세요. HTML 파일을 직접 더블클릭하는 대신 HTTP 서버로 실행해야 ES 모듈이 동작합니다.

## 테스트
Node.js가 설치된 환경에서:

    node --test tests/*.test.mjs

## 버전
Commit: c474f539a25e650b78ff3f4a53cf702a4ec1eb34
Site version: 9

저장소의 추적 파일 전체를 포함했습니다. Git 이력과 인증 정보는 포함하지 않습니다. dist/orbit-local.zip은 이전 저장소에 있던 파일이며 이번 웹 버전에 맞춰 새로 제작한 설치 프로그램이 아닙니다.
