import os
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from airport import AirportError, fetch_departures, normalize_flight, terminal_info, text
from backend.analysis import MAX_BYTES, InvalidImage, TicketInfo, analyze_ticket, prepare_image

load_dotenv()
KST = ZoneInfo('Asia/Seoul')
app = FastAPI(title='GateFinder API', version='1.0.0')
app.add_middleware(
    CORSMiddleware,
    allow_origins=[s.strip() for s in os.getenv('CORS_ORIGINS', 'http://localhost:8081,http://127.0.0.1:8081,http://localhost:8080,http://127.0.0.1:8080').split(',') if s.strip()],
    allow_methods=['GET', 'POST'], allow_headers=['Content-Type'],
)


class Departure(BaseModel):
    flight_no: str
    destination: str
    gate: str | None
    terminal: str
    map_key: str | None
    status: str
    scheduled_at: str
    estimated_at: str


class DepartureResponse(BaseModel):
    flight_no: str
    departure_date: date
    checked_at: datetime
    flights: list[Departure]


@app.get('/api/health')
def health():
    return {'status': 'ok'}


@app.get('/api/departures', response_model=DepartureResponse)
def departures(flight_no: str = Query(min_length=2, max_length=20), departure_date: date = Query()):
    try:
        flight = normalize_flight(flight_no)
    except AirportError as exc:
        raise HTTPException(422, str(exc)) from None
    today = datetime.now(KST).date()
    if not today - timedelta(days=3) <= departure_date <= today + timedelta(days=6):
        raise HTTPException(422, '한국 날짜 기준 3일 전부터 6일 후까지 조회할 수 있습니다.')
    key = os.getenv('AIRPORT_API_KEY')
    if not key:
        raise HTTPException(503, '현재 공항 정보 조회를 사용할 수 없습니다. 잠시 후 다시 시도해주세요.')
    try:
        items = fetch_departures(key, flight, departure_date)
    except AirportError as exc:
        raise HTTPException(502, str(exc)) from None
    flights = []
    for item in items:
        terminal, map_key = terminal_info(item)
        flights.append(Departure(
            flight_no=flight, destination=text(item.get('airport')),
            gate=text(item.get('gateno')) or None, terminal=terminal, map_key=map_key,
            status=text(item.get('remark')) or '미확인',
            scheduled_at=text(item.get('scheduleDateTime')),
            estimated_at=text(item.get('estimatedDateTime')),
        ))
    return DepartureResponse(flight_no=flight, departure_date=departure_date, checked_at=datetime.now(KST), flights=flights)


@app.post('/api/analyze', response_model=TicketInfo)
def analyze(image: UploadFile = File()):
    try:
        content = image.file.read(MAX_BYTES + 1)
        if len(content) > MAX_BYTES:
            raise HTTPException(413, '사진은 8MB 이하로 선택해주세요.')
        try:
            prepared = prepare_image(content)
        except InvalidImage as exc:
            raise HTTPException(415, str(exc)) from None
        key = os.getenv('GOOGLE_API_KEY')
        if not key:
            raise HTTPException(503, '사진 분석이 아직 설정되지 않았습니다. 편명을 직접 입력해주세요.')
        try:
            return analyze_ticket(prepared, key)
        except Exception:
            raise HTTPException(502, '사진을 분석하지 못했습니다. 다시 시도하거나 편명을 직접 입력해주세요.') from None
    finally:
        image.file.close()
