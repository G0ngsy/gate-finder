# GateFinder

인천공항 출발편의 최신 게이트를 확인하는 Expo + React Native 앱과 FastAPI 서버입니다. Android·iOS·웹 화면을 공유하며 웹은 PWA로 내보낼 수 있습니다. 지도는 참고용이며 실제 보행 경로와 현재 위치는 제공하지 않습니다.

## 구성

- `frontend/`: Expo SDK 55, React Native, TypeScript
- `backend/`: FastAPI, 서버 측 사진 분석
- `airport.py`: 공공데이터포털 조회·응답 파싱
- [전환 기획·구조·실행·검증 안내](docs/expo-fastapi-migration.md)
- [밝은 여행 테마·화면 구성 기획서](docs/travel-ui-plan.md)
- [여행 테마 UI 검증 결과](docs/travel-ui-verification.md)

## 서버 실행

Python 3.10 이상에서 루트 기준:

```sh
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
# .env.example을 .env로 복사한 뒤 서버 키를 설정
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

`AIRPORT_API_KEY`는 [여객기 운항 현황 상세 조회 서비스](https://www.data.go.kr/data/15112968/openapi.do)의 활용 승인이 필요합니다. 사진 분석에는 `GOOGLE_API_KEY`가 필요하며 `GEMINI_MODEL`로 사용 가능한 모델을 지정할 수 있습니다. 키는 프론트에 넣지 않습니다. API 문서: `http://127.0.0.1:8000/docs`.

## 앱 / 웹 실행

Node.js 20.19 이상에서:

```sh
cd frontend
npm ci
# .env.example을 .env로 복사, EXPO_PUBLIC_API_URL 설정
npm run web
# 모바일 개발: npm start
```

실제 휴대전화에서 localhost는 휴대전화 자신을 뜻합니다. 접근 가능한 개발 서버 주소와 서버 바인딩을 설정하거나 배포된 HTTPS API를 사용하세요. 웹 출처는 서버의 `CORS_ORIGINS`에 등록해야 합니다.

```sh
# PWA 정적 빌드 및 미리보기
npm run build:web
npm run preview
# EAS 계정/프로젝트 연결 후 Android 설치 파일 빌드
npx eas-cli build --platform android --profile preview
```

PWA는 HTTPS 또는 localhost에서 설치할 수 있습니다. 정적 화면만 캐시하고 항공편 결과와 사진은 저장하지 않습니다. EAS 빌드 전 EXPO_PUBLIC_API_URL을 배포된 HTTPS 주소로 설정하세요. APK 생성과 스토어 배포는 별도 작업입니다.

## 검증

```sh
# 루트: FastAPI 및 공항 API 테스트
pip install -r requirements.txt
python -m unittest discover -s tests -v
# frontend
npm run typecheck
npm run test:flow
npx expo install --check
npm run build:web
npm run test:pwa
```

공개 운영 서버에는 인증·요청 제한·비용 제한이 추가로 필요합니다. 기존 지도 이미지의 원출처·재사용 권한·최신성은 확인 전입니다. 실제 인증키/API와 실기기 검증 범위는 [검증 기록](docs/verification.md)을 참고하세요.
