# Orbit IDE 개발

브라우저 기반 모듈형 IDE. 현재 소스는 [orbit-source-v9/orbit-source](orbit-source-v9/orbit-source)에 있다.

- [개발 로드맵](docs/ROADMAP.md)
- [진행 현황 이슈](https://github.com/UltimatePuppy/-IDE-/issues/9)
- [소스 현황](docs/BASELINE.md)
- [작업 규칙](AGENTS.md)
- [Fast View 검수 기준](docs/FAST-VIEW-ACCEPTANCE.md)

## 실행

Python 3가 설치된 환경에서 저장소 루트에서 실행:

```sh
python -m http.server 8000 --directory orbit-source-v9/orbit-source/dist
```

브라우저에서 http://localhost:8000 을 연다.

## 검증

Node.js 22 이상에서:

```sh
node scripts/check.mjs
```

배포 없이 JavaScript 구문 검사와 기존 자동 테스트를 실행한다.

## 승인 절차

기능 브랜치 → 테스트 → PR 검수 → PM 명시 승인 → 병합. 배포는 승인 범위에 포함된 경우에만 실행한다.
현재 v9 Fast View 조작감은 미승인이다. 웹 완성 승인 전 다운로드 버전 개발은 보류한다.
