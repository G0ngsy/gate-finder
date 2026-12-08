# ✈️ GateFinder

**항공권 한 장으로 시작하는, 가벼운 공항 여행.**

GateFinder는 항공권 사진 또는 편명·출발일로 **인천국제공항 출발편의 탑승구와 터미널**을 확인하는 앱입니다. 따뜻한 화이트 배경에 코발트블루와 오렌지 포인트를 더해, 여행을 앞둔 설렘을 담았습니다.

> README 초안 · 2026-12-08 기준. 현재는 개발 중인 MVP입니다. 앱은 Expo + React Native, 서버는 FastAPI로 구성하며 Streamlit은 사용하지 않습니다.

## 주요 기능

- **간편한 항공편 등록**: 편명·한국 출발일을 직접 입력하거나 항공권 사진에서 정보를 추출합니다.
- **확인하고 등록**: 사진 인식 결과를 수정하고, 같은 편명이 여러 건이면 해당 항공편을 직접 선택합니다.
- **게이트 중심 홈**: 큰 탑승구 숫자와 터미널, 운항 상태, 예정·변경 시각, 마지막 조회 시각을 표시합니다.
- **변경과 오류 구분**: 게이트 변경을 안내하고, 새로고침에 실패하면 마지막 결과에 ‘이전 정보’를 표시합니다.
- **공항 지도**: T1·탑승동·T2 참고 지도를 선택하고 확대·축소할 수 있으며, 공식 지도도 열 수 있습니다.
- **모바일과 웹 공통 화면**: Expo 기반 Android·iOS·웹 코드를 공유하고 PWA 내보내기와 APK 빌드 프로필을 제공합니다.

등록 내용은 실행 중 메모리에만 유지됩니다. 웹 새로고침이나 앱 재시작 후에는 다시 등록해야 합니다. 정보는 수동으로 새로고침하며, 자동 변경 알림은 아직 제공하지 않습니다.

## 화면 흐름

```text
내 항공편
├─ 등록 전 홈 → 편명·출발일 입력
├─ 항공권 사진 등록 → 분석 → 정보 확인·수정
│                         ↓
│                 항공편 선택 (복수 결과일 때)
└─ 등록 후 홈 → 게이트 확인·새로고침·정보 수정

공항 지도 → 터미널 선택·확대·공식 지도 연결
설정·안내 → 사진 처리·정보 출처·문의·등록 해제
```

하단 탭은 **내 항공편 / 공항 지도** 두 개입니다. 지도는 항공편을 등록하기 전에도 이용할 수 있습니다.

## 개발 상태

| 항목 | 상태 |
|---|---|
| 등록·조회·오류 처리·화면 구성 | 구현, 모의 응답을 이용한 브라우저 검증 완료 |
| 사진 분석 서버와 결과 확인 흐름 | 구현, 자동 테스트 완료 / 실제 AI 호출 검증 필요 |
| 웹/PWA 산출물 | 생성 확인 / 실제 설치·오프라인 재접속 추가 검증 필요 |
| Android 앱 | Hermes 번들 생성 확인 / APK 빌드·실기기 검증 필요 |
| iOS 앱 | 공유 코드와 이전 번들 생성 확인 / 최신 UI 실기기 검증 필요 |
| 실제 공항 API 연동 | 호출 로직 구현 / 실제 인증키·활용 승인 검증 필요 |

실제 보행 경로·실내 현재 위치·도보시간은 제공하지 않습니다. 참고 지도는 최신 배치와 다를 수 있습니다. 최종 탑승 정보는 공항 전광판과 항공사 안내를 확인해주세요.

## 기술 구성

| 구분 | 기술 |
|---|---|
| 앱·웹 | Expo SDK 55, React Native 0.83, React 19, TypeScript |
| 서버 | Python, FastAPI |
| 항공권 분석 | Google Gen AI SDK, Gemini |
| 운항 정보 | 인천국제공항공사 공공데이터 API |
| 웹 설치 지원 | Web App Manifest, Service Worker |

```text
frontend/ → FastAPI → 공항 API / Gemini
```

외부 서비스 인증키는 서버에서만 사용합니다. 프론트에는 공개 API 주소만 설정합니다.

## 로컬 실행

Python 3.10 이상과 Node.js 20.19 이상이 필요합니다. 아래는 **Windows PowerShell** 기준입니다.

### 1. 저장소 복제와 서버 실행

```powershell
git clone https://github.com/G0ngsy/gate-finder.git
cd gate-finder
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

루트 `.env`를 편집한 뒤 서버를 실행합니다.

```powershell
.venv\Scripts\python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

- 서버 상태: [로컬 health](http://127.0.0.1:8000/api/health)
- API 문서: [로컬 Swagger UI](http://127.0.0.1:8000/docs)

### 2. 앱·웹 실행

별도 터미널에서:

```powershell
cd gate-finder\frontend
npm ci
Copy-Item .env.example .env
npm run web
```

웹 개발 서버는 [localhost:8081](http://localhost:8081)에서 열립니다. 모바일 개발은 같은 디렉터리에서 `npm start`를 사용합니다.

| 환경 변수 | 위치 | 용도 |
|---|---|---|
| `AIRPORT_API_KEY` | 루트 `.env` | 공공데이터포털 인증키 |
| `GOOGLE_API_KEY` | 루트 `.env` | 사진 분석을 사용할 때 필요한 Gemini 키 |
| `GEMINI_MODEL` | 루트 `.env` | 사용할 분석 모델 |
| `CORS_ORIGINS` | 루트 `.env` | 허용할 웹 출처 목록, 쉼표로 구분 |
| `EXPO_PUBLIC_API_URL` | `frontend/.env` | 프론트가 접근할 FastAPI 주소 |

공항 조회에는 [공공데이터포털의 여객기 운항 현황 상세 조회 서비스](https://www.data.go.kr/data/15112968/openapi.do) 활용 승인이 필요합니다. 인증키가 없어도 화면과 참고 지도는 볼 수 있지만 실제 운항 조회·사진 분석은 사용할 수 없습니다.

**휴대전화에서 개발할 때:** 휴대전화의 localhost는 PC가 아닙니다. 같은 네트워크에서 접근 가능한 PC 주소와 서버 바인딩을 설정하거나, 배포된 HTTPS API를 사용하세요. 프론트 API 주소와 서버 CORS 출처도 맞춰야 합니다. macOS/Linux에서는 가상환경 Python 경로가 `.venv/bin/python`입니다.

### 3. PWA 빌드·미리보기

`frontend/`에서:

```sh
npm run build:web
npm run preview
```

산출물은 `frontend/dist/`, 로컬 미리보기는 [localhost:8080](http://localhost:8080)입니다. HTTPS 또는 localhost에서 설치 기능을 확인할 수 있습니다. 서비스 워커는 정적 화면과 지도만 캐시하며, 항공편 조회·업로드 응답은 캐시하지 않습니다.

### 4. Android APK 빌드 준비

`frontend/eas.json`에 APK용 `preview` 프로필이 있습니다.

```sh
npx eas-cli build --platform android --profile preview
```

실행 전 EAS 계정 로그인·프로젝트 연결·서명 설정과 배포된 HTTPS API 주소가 필요합니다. APK 생성과 스토어 배포는 아직 진행하지 않았습니다.

## 검증

루트에서 서버/API 테스트:

```powershell
.venv\Scripts\python -m unittest discover -s tests -v
```

`frontend/`에서:

```sh
npm run typecheck
npm run test:flow
npm run build:web
npm run test:pwa
```

2026-12-08 UI 개편 기준 **서버/API 15개 + 상태 전이 9개 + PWA 1개, 총 25개 테스트**를 통과했습니다. 이 결과가 실제 외부 API와 모든 기기에서의 동작 검증을 의미하지는 않습니다. 자세한 범위는 [UI 검증 기록](docs/travel-ui-verification.md)에 정리했습니다.

## 저장소 구조

```text
gate-finder/
├─ frontend/      # Expo 화면·등록 상태·지도·PWA 설정
├─ backend/       # FastAPI·사진 검증·Gemini 분석
├─ airport.py     # 공항 API 요청·응답 파싱
├─ tests/         # 서버/API 테스트
├─ assets/        # 기존 참고 지도
└─ docs/          # 기획서·개발 일지·검증 기록
```

## 문서와 다음 작업

- [개발 일지](docs/work-log.md)
- [여행 테마 UI/UX 기획서](docs/travel-ui-plan.md)
- [UI 검증 결과](docs/travel-ui-verification.md)
- [Expo·FastAPI 전환 안내](docs/expo-fastapi-migration.md)
- [전체 문서 목차](docs/README.md)

다음 작업은 실제 인증키 연동 검증, 실기기·APK·PWA 설치 검증, 지도 출처·사용 권한·최신성 확인입니다. 공개 운영 배포 전에는 서버 인증과 요청·비용 제한을 추가해야 합니다. 개발 도구 의존성 경고는 [이전 검증 기록](docs/verification.md)에 남겨두었습니다.

문의와 개선 의견은 [GitHub Issues](https://github.com/G0ngsy/gate-finder/issues)에 남겨주세요.
