# Orbit 개발 로드맵

2026-12-07 GitHub 실행 기준. 사용자가 요청한 개발 단계와 승인 절차를 정리한다. 비공개 원본 로드맵의 전문·비용·상세 기술 검토는 포함하지 않는다.
[전체 진행 현황](https://github.com/UltimatePuppy/-IDE-/issues/9)

## 개발 원칙

GitHub를 기준으로 기능별 브랜치와 PR을 사용한다. PM 승인 전 병합·배포하지 않는다.
기존 구현과 제품 검수 완료는 별개이며, 자동 테스트 성공만으로 GUI 승인을 대체하지 않는다.

## 단계

| 단계 | 우선순위 | 이슈 | 현재 상태 |
|---|---|---|---|
| 0 · 개발 기준선 및 검수 절차 | P0 | [#1](https://github.com/UltimatePuppy/-IDE-/issues/1) | 진행 중 |
| 1 · Orbit Core 계약 및 모듈 경계 | P0 | [#2](https://github.com/UltimatePuppy/-IDE-/issues/2) | 대기 |
| 2 · Workbench 및 Fast View 동작 수정 | P0 | [#3](https://github.com/UltimatePuppy/-IDE-/issues/3) | 다음 작업 |
| 3 · Web IDE 저장·편집·언어 실행 | P1 | [#4](https://github.com/UltimatePuppy/-IDE-/issues/4) | 대기 |
| 4 · Visual Designer 양방향 편집 | P1 | [#5](https://github.com/UltimatePuppy/-IDE-/issues/5) | 대기 |
| 5 · Windows/Linux 다운로드 버전 | P1 · 웹 완성 승인 후 | [#6](https://github.com/UltimatePuppy/-IDE-/issues/6) | 웹 완성 승인 전 보류 |
| 6 · Cloud Beta 및 다중 사용자 | P2 | [#7](https://github.com/UltimatePuppy/-IDE-/issues/7) | 대기 |
| 7 · 외부 확장·협업 | P2/P3 | [#8](https://github.com/UltimatePuppy/-IDE-/issues/8) | 대기 |

## 실행 순서

1. 0단계: 소스 인벤토리, 작업 규칙, 테스트 재현과 CI를 검수한다.
2. 2단계: 최근 PM이 확인한 Fast View 흐름을 가장 먼저 수정한다.
3. Core의 남은 계약 및 Workbench의 동적 뷰·프리셋·복구를 검수한다.
4. Web IDE와 Visual Designer를 완성하고 웹 통합 검수를 받는다.
5. 웹 완성 승인 후 Windows/Linux 버전을 제작한다.
6. Cloud Beta 및 외부 확장·협업은 후속 단계로 진행한다.

## 진행 상태

Backlog → Ready → In progress → Review → Done. PM 승인 전 Done으로 전환하지 않는다.
차단 사항은 Blocked로 표시하고 이유와 재개 조건을 남긴다.

GitHub Projects 보드는 브라우저 로그인 대기 상태다. 단계별 이슈와 전체 추적 이슈는 생성되었으며, 이는 보드 생성 완료를 의미하지 않는다.
보드 생성 시 제목은 “Orbit IDE 개발 로드맵”, 저장소 연결은 UltimatePuppy/-IDE-, 항목은 #1~#9로 한다.
Priority(P0/P1/P2/P3), 단계, 상태로 관리하고 Review에서 PM 검수를 받는다.

## 완료 기준

각 단계 이슈의 체크리스트, 관련 PR, 테스트 결과, GUI 검수 결과, PM 승인 기록을 연결한다.
외부 서비스와 비용은 도입 단계에서 별도 검토한다.
