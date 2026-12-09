# 데이터 바인딩 명세

bindings는 대상 속성 이름과 값 설명자의 맵입니다. 속성에 바인딩이 없으면 props의 정적 값을 사용합니다. 경로는 점으로 나눈 이름과 배열 인덱스만 허용합니다. 이름은 유니코드 문자 또는 밑줄로 시작하고 이후 숫자와 하이픈을 허용합니다. 객체 자체의 속성만 조회하며 함수 호출과 식 평가는 지원하지 않습니다.

|kind|예시|해석|
|---|---|---|
|static|{"kind":"static","value":"제목"}|JSON 리터럴|
|source|{"kind":"source","path":"customers.0.고객명"}|Mock 배열 또는 배열 요소|
|state|{"kind":"state","path":"filters.name"}|페이지 상태. 폼 value에 연결하면 입력을 같은 경로에 기록|
|component|{"kind":"component","path":"search-input"}|노드 ID로 입력값 참조|
|event|{"kind":"event","path":"고객명"}|액션 실행 시 전달받은 값. path를 생략하면 이벤트 값 전체|

렌더러는 인스턴스별로 초기 상태와 소스를 복사합니다. 입력값이 바뀌면 상태 및 이벤트를 반영하고 현재 포커스와 텍스트 커서를 복원합니다. Mock 어댑터의 동기 계약은 read(sources, key) → JSON 배열입니다. renderPage의 adapter 옵션으로 교체할 수 있습니다. 비동기 외부 소스는 로딩·오류·취소 상태를 추가한 후 도입할 예정입니다.

## 액션 엔진 명세

events.onClick, onChange, onSubmit의 값은 액션 배열입니다. 배열 순서대로 실행합니다. DataTable의 행 클릭은 행 객체를, 입력 변경은 새 값을 전달합니다. Container의 제출 이벤트는 기본 폼 전송을 막고 등록된 액션을 실행합니다.

|type|필수 인자|효과|
|---|---|---|
|SetState|key, value(바인딩)|상태의 최상위 키 변경|
|ResetState|없음|초기 상태·소스 복원, 입력값 초기화|
|FilterData|source, target, filters|원본 배열에서 조건을 모두 만족하는 행을 target에 기록|
|RefreshData|source|어댑터로 페이지 원본에서 다시 읽기|
|NavigatePage|route|발행 경로로 이동|
|OpenModal|title, value(바인딩)|이벤트 값 등의 상세 정보를 모달에 표시|
|CloseModal|없음|현재 런타임의 모달 닫기|
|ShowToast|message|상태 메시지 표시|

FilterData의 filters 배열 항목은 field(행 키), state(검색 상태 키), mode(contains 또는 equals)를 갖습니다. 공백 검색어는 조건에서 제외하고 문자열 대소문자를 구분하지 않습니다. 등록되지 않은 액션 또는 인자 오류는 저장·가져오기 시 거부합니다.

```json
{"onClick":[{"type":"FilterData","source":"customers","target":"results","filters":[{"field":"고객명","state":"query","mode":"contains"}]},{"type":"ShowToast","message":"조회했습니다."}]}
```

