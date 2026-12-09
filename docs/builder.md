# 페이지 빌더 사용자 가이드

1. Dashboard에서 **새 페이지**를 선택하고 이름, 고유 키, 경로, 카테고리, 설명, 너비, 발행 메뉴 표시 여부를 지정합니다.
2. 왼쪽 Components에서 컴포넌트를 검색합니다. 각 행의 미리보기 아이콘으로 기본 모습을 확인합니다. 클릭하거나 캔버스에 드래그하여 추가합니다.
3. Row, Column, Grid, Container 또는 Card를 선택하고 다른 컴포넌트를 클릭하면 자식으로 추가됩니다. 리프 선택 시 그 다음 형제로 추가됩니다. 캔버스 하단의 루트 추가 영역을 선택하면 최상위에 추가합니다.
4. Layers 또는 캔버스에서 노드를 선택합니다. 다른 컨테이너에 드롭하여 이동하고, Inspector 하단에서 같은 부모 안의 순서 변경·복제·삭제를 수행합니다. 상단 실행 취소·다시 실행은 현재 편집 세션의 변경 이력을 사용합니다.
5. General에서 노드 ID를 확인합니다. Properties에서 속성을, Layout에서 여백·간격을, Style에서 색상을 조정합니다. 편집기에서 텍스트를 입력하면 캔버스에 즉시 표시됩니다. JSON 편집은 필드를 벗어날 때 검증합니다.
6. Data 탭에서 Page state와 Page sources를 작성하거나 Data Sources에 저장한 Mock 배열을 가져옵니다. 각 속성에 바인딩 객체를 지정합니다. null을 입력하면 바인딩을 제거합니다. Events 탭에는 지원 이벤트별 액션 배열을 입력합니다. [바인딩 및 액션 예시](interactions.md)
7. Desktop·Tablet·Mobile로 배치를 점검합니다. **미리보기**에서 입력, 조회, 행 클릭 등 실제 상호작용을 실행합니다. **저장**은 초안을 갱신하며 **발행**은 현재 문서의 실행 스냅샷을 만듭니다.
8. Page Management의 검색창에서 페이지를 찾고 행의 **···** 메뉴에서 정보 편집, 복제, JSON 내보내기, 삭제를 사용할 수 있습니다. 가져오기는 독립된 새 초안을 생성합니다.
9. Settings에서 색상과 Light·Dark·System 모드를 변경합니다. 테마는 빌더와 발행 화면에서 공유하며 다음 방문에도 유지됩니다.

## 고객 관리 데모 재현

제목과 Statistic을 추가한 뒤 Row 안에 Input, Select, 조회·초기화 Button을 배치하고 그 아래에 DataTable을 넣습니다. Data에서 고객 배열을 customers와 초기 results로 연결합니다. Statistic의 value에는 customers.length를, 표의 rows에는 results를 연결합니다. Input과 Select의 value를 각각 state의 query와 group에 연결합니다. 조회 버튼에는 FilterData, 초기화 버튼에는 ResetState, 표의 onClick에는 OpenModal을 설정합니다. 기본 데모에 동일 구성이 들어 있으며 전체 노드와 설정은 빌더 상단 **JSON**에서 확인할 수 있습니다.

