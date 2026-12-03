# GateFinder

인천공항 출발편 게이트 확인 도구입니다. 실제 보행 경로는 제공하지 않습니다.

## 실행
Python 3.10 이상에서:

```sh
pip install -r requirements.txt
streamlit run app.py
```

`.env`에 `AIRPORT_API_KEY`를 설정하세요. 사진 분석을 사용할 때만 `GOOGLE_API_KEY`가 필요합니다. `GEMINI_MODEL`로 분석 모델을 선택할 수 있습니다. 인증키는 커밋하지 마세요.

공공데이터포털의 [여객기 운항 현황 상세 조회 서비스](https://www.data.go.kr/data/15112968/openapi.do) 활용 승인이 필요합니다. 인코딩/디코딩 인증키를 모두 받으며 HTTPS 요청 파라미터로 한 번 인코딩합니다. 한국 출발일 기준 D-3~D+6을 조회합니다.

## 검증

```sh
python -m unittest discover -s tests -v
```

외부 AI/API 테스트는 실제 인증키와 활용 승인이 필요합니다. 자동 테스트는 모의 응답을 사용합니다. 기존 지도 이미지의 원출처·최신성과 재사용 권한은 확인되지 않았으므로 공개 배포 전 확인이 필요합니다.

[개선 기획서](docs/improvement-plan.md)
