# 설계 및 모듈 계약

빈 Git 저장소에서 시작한다. Node 표준 라이브러리로 로컬 정적 파일을 제공하며 브라우저 ES 모듈과 Local Storage를 사용한다. 브라우저 프로필 하나를 한 작업 공간으로 본다.

|모듈|책임 및 경계|
|---|---|
|Application Shell|해시 경로, 대시보드, 메뉴 및 발행 페이지 진입|
|Theme Engine|색상 토큰과 시스템 밝기 설정을 공통 문서에 적용|
|Page Management|저장소를 통해 정의와 스냅샷 생성·검색·복제·삭제|
|Page Builder|편집 트리, 선택 영역, 이동과 변경 이력 관리|
|Property Inspector|Registry의 필드 정의를 편집기로 변환|
|Metadata Engine|버전, JSON 구조, 노드 및 이벤트 검증|
|Component Registry|컴포넌트 계약, 기본값과 DOM 렌더 함수 제공|
|Runtime Renderer|Registry 조회, 바인딩 해석, 재귀 렌더링 및 이벤트 전달|
|Data Binding Engine|정적 값과 제한된 데이터 경로 해석|
|Action Engine|등록된 액션을 순서대로 실행|
|Page Repository|정의와 초안, 발행 스냅샷, 사용자 설정, Mock 데이터 보관|

페이지 문서는 version, page, layout, children, sources, state로 구성한다. 노드 계약은 id, type, props, style, bindings, events, children이다. Builder는 편집 장식을 합성한다. Preview와 발행 화면은 같은 Runtime을 호출한다. Publish 시점에 문서를 복사하여 실행 경로와 메뉴 설정도 고정한다. 사용자가 가져온 모든 문자열은 텍스트로 취급한다.

## 패턴 조사

Atlas 공식 저장소에서 카테고리 탐색, 검색, 사용 예시, 독립 컴포넌트 방식과 MIT 라이선스를 확인했다. 배포 페이지의 세부 항목은 직접 검증할 수 없어 MVP 초기 목록은 요구 명세를 따른다. 팔레트와 갤러리는 검색 및 미리보기 패턴을 적용하고 모든 구현을 새로 작성한다. [Atlas 공식 저장소](https://github.com/ydj515/ui-pattern-atlas)

Appsmith에서 캔버스에 드롭한 위젯의 데이터·스타일·액션을 속성 패널에서 편집하는 상호작용을 참고했다. [Appsmith Widgets](https://docs.appsmith.com/reference/widgets)

## 확장 계획

다음 버전에서 문서 버전별 순차 마이그레이션, 서버 저장소의 낙관적 동시성 제어와 접근 권한, 비동기 데이터 어댑터의 취소·재시도부터 도입한다. 이후 컴포넌트 버전별 호환성 검사를 추가한다.
