# 메타데이터 스키마 v1

실행 계약은 engine.js의 validate, deserialize, serialize이며 완전한 예시는 demo/customer.json에 있습니다.

|위치|형식|의미와 제약|
|---|---|---|
|version|정수 1|역직렬화 시 버전별 migrations 등록 함수를 순서대로 적용합니다. 미지원 버전은 거부합니다.|
|page|객체|id, name, key, route, description, category 문자열과 sidebar 불리언|
|page.key / route|문자열|키는 영문·숫자·밑줄·하이픈, 경로는 슬래시로 시작하는 경로 조각입니다. 다른 문서의 초안과 발행본 전체에서 충돌을 검사합니다.|
|layout.width|열거값|full 또는 narrow|
|children|노드 배열|순서가 렌더 순서입니다. 노드 2,000개와 최대 깊이 32의 제한을 적용합니다.|
|sources|이름 → JSON 배열|페이지에 고정한 Mock 데이터|
|state|JSON 객체|런타임 인스턴스의 초기 상태|

노드는 고유 id, 등록된 type, props, style, bindings, events, children을 갖습니다. props는 해당 Registry 필드에 정의된 타입·선택지·범위에 맞아야 합니다. style의 padding과 gap은 0~80 정수(px), color와 background는 여섯 자리 HEX입니다. 일반 노드는 빈 children 배열을 갖습니다. 바인딩과 이벤트는 컴포넌트별 허용 목록을 검사합니다. HTML 태그와 예약된 프로토타입 키를 거부합니다. 렌더러는 DOM 텍스트와 등록된 핸들러만 사용합니다.

```json
{"id":"welcome","type":"Heading","props":{"text":"환영합니다","level":"h2"},"style":{"padding":12},"bindings":{},"events":{},"children":[]}
```

## 페이지 관리 레코드

저장소는 id, definition, draft, published, createdAt, updatedAt, publishedAt을 보관합니다. definition은 초안의 관리 정보와 schemaVersion, status를 포함합니다. 상태는 Draft 또는 Published입니다. 날짜는 ISO 8601 UTC로 저장합니다. 미발행본의 published, publishedAt은 null입니다.

저장과 발행은 문서 전체 검증 후 한 번의 저장소 쓰기로 처리합니다. 발행 경로와 메뉴 노출 여부는 published.page를 따릅니다. JSON 내보내기는 초안을 직렬화합니다. 가져오기는 원본 검사 후 새 ID, 키와 경로를 발급하고 초안으로 추가합니다. 저장소를 바꿀 때는 repository.js의 list, get, save, delete, findRoute, 설정·데이터 조회 및 갱신 계약을 구현하세요.

