# Component Registry 명세와 컴포넌트 개발

registry.js의 Map이 타입을 정의합니다. 각 항목은 type, name, category, description, icon, version, render, defaults, fields, events, bindings, allowedChildren을 노출합니다. node(type)은 기본값을 깊은 복사하고 고유 ID를 부여합니다. name은 타입의 단어 경계로부터 생성합니다.

|분류|구성 요소|주요 계약|
|---|---|---|
|Layout|Container, Row, Column, Grid|자식 허용. Container는 onSubmit, Grid는 columns 1~8|
|Basic|Text, Heading, Button, Divider|Text·Heading은 text 바인딩, Button은 onClick·submit|
|Form|Input, Select, Checkbox, DatePicker|value와 onChange. Select는 options 배열 바인딩|
|Data Display|Card, Statistic, DataTable|Card는 자식 허용, Statistic은 value, DataTable은 rows·행 onClick|

fields의 각 항목은 name, type, defaultValue, required, editor, options, 선택적 min·max·step·items를 가집니다. 텍스트·숫자·체크박스·선택·JSON 편집기를 생성합니다. 스타일의 두 색상 속성은 color 편집기를 사용합니다. allowedChildren이 별표인 노드는 모든 등록된 타입을 수용하며 빈 배열은 리프입니다. 등록된 render(props, context)는 DOM 요소를 반환합니다. context에는 현재 node, change(value), fire(event,value)가 있습니다. 자식 재귀 처리와 바인딩 해석은 공통 렌더러가 담당합니다.

## 신규 컴포넌트 예시

registry.js에서 기존 등록과 같은 위치에 다음을 추가합니다.

```js
register(
  "Caption", "Basic", "T", "보조 설명",
  [fieldDef("text", "설명")],
  props => el("small", {}, props.text),
  { bindings: ["text"] }
);
```

새 이름이 중복되면 등록이 실패합니다. 팔레트에서 Caption을 찾아 추가하고 속성 text를 편집한 후 저장·미리보기로 확인할 수 있습니다. 기존 문서와 호환되지 않는 필드를 추가할 때는 문서 마이그레이션을 먼저 정의하세요. HTML 문자열 대신 DOM 생성 헬퍼에 데이터를 텍스트 인자로 넘기세요.


## 패턴 라이브러리

481 × 632 캡처에서 확인할 수 있는 토글, 슬라이더, 분할 레이아웃, 배지, 단계 표시, 알림 등의 형태와 조작 방식을 참고했습니다. 작은 글자의 명칭이 불분명한 곳은 구현한 기능을 설명하는 이름을 사용했습니다. 61개 항목의 기본값과 허용 이벤트는 registry.js에서 확인할 수 있습니다.

|분류|추가된 패턴|
|---|---|
|Layout|아코디언, 벤토 그리드, 분할 뷰|
|Form|세그먼트 컨트롤, 필터 칩, 토글 스위치, 라디오 그룹, 슬라이더, 수량 스테퍼, 검색 필드, 여러 줄 입력, 색상 팔레트, 별점, 자동 완성, 토큰 입력, 체크리스트, PIN 입력, 파일 드롭존|
|Navigation|탭 바, 드롭다운 메뉴, 브레드크럼, 페이지네이션, 단계 표시, 하단 내비게이션|
|Feedback|상태 배지, 진행 막대, 원형 진행률, 스켈레톤, 스피너, 안내 배너, 빈 상태|
|Overlay|툴팁, 팝오버, 토스트, 모달, 바텀 시트, 드로어, 스낵바|
|Data Display|아바타 그룹, 키값 리스트, 타임라인, 칸반 보드, 막대그래프, 월간 캘린더, 캐러셀, 알림 피드|

갤러리에서 한국어 또는 영문 이름으로 검색한 후 카드를 열어 조작할 수 있습니다. 대상 페이지를 선택하고 **빌더에 추가**하면 현재 초안 끝에 노드가 추가됩니다. 속성을 조정하고 저장하거나 실행 취소할 수 있습니다. 입력 계열은 value와 onChange를 제공하고, 표시 계열은 각 레지스트리에 명시한 데이터 속성과 바인딩됩니다. 파일 드롭존은 로컬 데모에서 선택한 파일 이름을 값으로 전달합니다. 칸반 보드는 연결된 데이터를 단계별로 묶어 표시합니다.

