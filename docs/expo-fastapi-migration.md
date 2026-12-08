# Expo + FastAPI 전환 계획과 구현 안내

작성일: 2026-12-03

## 목적과 구조

GateFinder의 기본 화면을 Expo + React Native로 전환한다. 하나의 TypeScript 프로젝트로 Android·iOS·웹을 지원하고, 웹에는 설치용 PWA 설정을 추가한다. 2026-12-08 기준 기존 Streamlit 화면·진단 도구·의존성·전용 테스트는 제거했으며 Expo 화면과 FastAPI 서버만 사용한다.

```text
Expo / React Native / 웹 PWA
  ├─ 편명·출발일 입력 → GET /api/departures
  ├─ 사진 선택·촬영 → 확인 후 POST /api/analyze
  └─ 참고 지도 표시 + 공식 지도 외부 연결
             ↓
FastAPI (backend/main.py)
  ├─ airport.py → 공공데이터포털 HTTPS API
  └─ backend/analysis.py → Google Gemini (서버 인증키)
```

## 사용자 흐름과 수용 기준

1. 편명과 한국 출발일을 직접 입력해 조회한다. 날짜는 D-3~D+6으로 제한한다.
2. 사진을 선택하거나 모바일에서 촬영한다. 사진 선택만으로 전송하지 않으며, Google AI 전송 안내와 분석 버튼을 제공한다.
3. 분석 결과의 편명·티켓 게이트·목적지·시간을 수정한 후 조회한다. 인식 날짜는 추정하지 않고 사용자가 출발일을 확인한다.
4. 운항 결과가 여러 건이면 사용자가 선택한다. 최신 게이트·터미널·운항 상태·조회 시각을 표시한다.
5. 입력·사진 변경 시 기존 결과를 지우고 진행 중인 응답은 무시한다. 새 조회 실패 시 이전 결과를 최신 정보처럼 표시하지 않는다.
6. P01/T1, P02/탑승동, P03/T2를 구분하며 미확인 코드는 추정하지 않는다. 가상 좌표와 경로 화살표는 표시하지 않는다.
7. 기존 지도는 앱에 포함된 참고 이미지로 표시하고 최신성 안내를 붙인다. 공식 지도는 외부 브라우저에서 열고 게이트를 직접 검색하도록 안내한다.

## 서버 설계

- `GET /api/health`: 서버 상태만 반환한다. 인증키 값은 반환하지 않는다.
- `GET /api/departures?flight_no=KE723&departure_date=2026-12-03`: 기존 조회 로직 재사용, 정규화한 결과와 한국 시간 조회 시각 반환.
- `POST /api/analyze`: multipart `image` 한 개. JPEG/PNG, 최대 8MiB, 최대 20MP. 실제 파일을 검사하고 축소한 이미지로 구조화된 JSON 추출.
- 사진은 영구 저장하지 않는다. AI 응답은 Pydantic으로 검증한다. 사용자에게 내부 예외·원본 공급자 응답·인증키를 노출하지 않는다.
- 입력 오류 422, 파일 초과 413, 잘못된 이미지 415, 공급자 오류 502, 키 미설정 503을 구분한다.
- 서버 키는 루트 `.env`의 `AIRPORT_API_KEY`, `GOOGLE_API_KEY`에 둔다. 프론트에는 공개 API 주소 `EXPO_PUBLIC_API_URL`만 사용한다.
- CORS는 `CORS_ORIGINS`에 등록한 웹 출처만 허용한다. CORS는 인증 수단이 아니므로 외부 운영 배포 시 별도로 인증/요청 제한/비용 제한을 적용한다.

## 화면 구성

짙은 남색 배경과 흰 입력 카드, 민트색 주요 버튼으로 구성한다. 상단에는 서비스 이름과 공항 구분, 본문에는 사진 입력·직접 입력, 결과에는 탑승권 형태의 카드와 참고 지도를 배치한다. 좁은 모바일 화면에서는 세로로, 넓은 웹 화면에서는 두 열로 배치한다. 입력 라벨·버튼 접근성 이름·로딩·오류·빈 결과를 제공한다.

## PWA / APK

- PWA: Expo 웹 내보내기 후 manifest·192/512 아이콘·서비스 워커 등록을 적용한다. 앱 화면과 정적 리소스만 캐시하며 API·업로드 응답은 캐시하지 않는다. 과거 운항 결과와 사진을 브라우저 저장소에 저장하지 않는다. 오프라인에서 화면을 열 수 있어도 최신 조회/분석은 불가능하다.
- APK: `frontend/eas.json`의 preview 프로필은 APK를 생성한다. 실제 빌드에는 EAS 로그인·프로젝트 연결·서명 설정과 배포된 HTTPS API 주소가 필요하다. 앱 계정이나 스토어 배포는 이번 작업에서 생성하지 않는다.
- 기존 PNG의 원출처·재사용 권한·최신성은 확인 전이다. 새 지도 수집이나 실제 경로 안내는 제외한다.
- 푸시 알림, 백그라운드 추적, 실내 측위, 오프라인 운항정보 저장은 후속 작업이다.

## 실행

루트에서 Python 3.10 이상으로 `pip install -r backend/requirements.txt` 후 `.env.example`을 `.env`로 복사하고 키를 설정한다. `uvicorn backend.main:app --host 127.0.0.1 --port 8000`으로 서버를 실행한다.

`frontend`에서 `npm ci` 후 `.env.example`을 `.env`로 복사한다. `npm run web`으로 웹을, `npm start`로 Expo를 실행한다. 실제 휴대전화는 PC의 localhost에 접근할 수 없으므로 API를 접근 가능한 주소로 설정해야 한다. Android 에뮬레이터의 PC 주소는 보통 `10.0.2.2`이다. 운영 환경에서는 HTTPS API를 사용한다.

`npm run build:web` 후 `npm run preview`로 PWA 결과를 확인한다. 개발 서버는 서비스 워커를 등록하지 않는다. HTTPS 또는 localhost에서 설치 기능을 확인한다.

## 검증 기준

- 공항 API 단위 테스트와 FastAPI 테스트, 프론트 상태 전이 테스트를 유지한다.
- FastAPI TestClient로 날짜/편명 검증, 누락 키, 공급자 실패, 이미지 제한, 분석 응답 계약, 복수 운항 결과 검증.
- TypeScript 검사, Expo 의존성 검사, 웹 프로덕션 내보내기, PWA 산출물 및 `npm run test:pwa` 캐시 회귀 검사.
- 브라우저에서 화면 렌더링, 직접 입력 → API 응답 → 결과/오류 표시를 확인한다.
- 실제 키가 없으면 공급자 성공은 모의 데이터로 검증하고 명확히 표시한다. Android/iOS 실제 기기·APK 빌드·PWA 실기기 설치 여부는 별도로 보고한다.

## 공식 참고 문서

- https://docs.expo.dev/versions/v55.0.0/
- https://docs.expo.dev/versions/v55.0.0/sdk/imagepicker/
- https://docs.expo.dev/guides/progressive-web-apps/
- https://fastapi.tiangolo.com/tutorial/request-files/
- https://www.data.go.kr/data/15112968/openapi.do
