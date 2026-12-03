import hashlib
import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import streamlit as st
from dotenv import load_dotenv
from PIL import Image, UnidentifiedImageError
from airport import AirportError, fetch_departures, invalidate, normalize_flight, terminal_info, text

load_dotenv()
st.set_page_config(page_title='GateFinder', page_icon='✈️', layout='centered')
st.title('✈️ GateFinder')
st.write('항공권 또는 편명으로 인천공항 출발편의 게이트를 확인하세요.')
st.caption('최종 탑승 정보는 공항 전광판과 항공사 안내를 확인해주세요.')
now = datetime.now(ZoneInfo('Asia/Seoul'))
ss = st.session_state
for key, value in {'flight_no': '', 'ticket_gate': '', 'destination': '', 'departure_time': '', 'flight_day': now.date()}.items():
    ss.setdefault(key, value)

uploaded = st.file_uploader('항공권 이미지 (선택)', type=['jpg', 'jpeg', 'png'])
fingerprint = hashlib.sha256(uploaded.getvalue()).hexdigest() if uploaded else None
if ss.get('upload_fingerprint') != fingerprint:
    invalidate(ss)
    ss.pop('flight_info', None)
    for key in ('flight_no', 'ticket_gate', 'destination', 'departure_time'):
        ss[key] = ''
    ss['upload_fingerprint'] = fingerprint

if uploaded:
    st.caption('분석하면 항공권 이미지가 Google AI로 전송됩니다.')
    try:
        image = Image.open(uploaded)
        image.load()
        st.image(image, caption='업로드한 항공권', width='stretch')
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        st.error('읽을 수 없는 이미지입니다. 다른 파일을 선택해주세요.')
        image = None
    if st.button('AI 항공권 분석', disabled=image is None):
        invalidate(ss)
        ss.pop('flight_info', None)
        if not os.getenv('GOOGLE_API_KEY'):
            st.error('GOOGLE_API_KEY를 설정하거나 아래에서 직접 입력해주세요.')
        else:
            try:
                import google.generativeai as genai
                genai.configure(api_key=os.environ['GOOGLE_API_KEY'])
                optimized = image.copy()
                optimized.thumbnail((1000, 1000))
                with st.spinner('항공권 분석 중...'):
                    result = genai.GenerativeModel(os.getenv('GEMINI_MODEL', 'gemini-flash-latest')).generate_content([
                        'Extract flight_no, gate, departure_time (HH:mm), destination from this boarding pass as a JSON object only. Use null for unreadable fields. Do not guess.', optimized])
                data = json.loads(result.text.replace('```json', '').replace('```', '').strip())
                if not isinstance(data, dict) or any(isinstance(v, (dict, list)) for v in data.values()):
                    raise ValueError()
                ss['flight_no'] = text(data.get('flight_no'))
                ss['ticket_gate'] = text(data.get('gate'))
                ss['destination'] = text(data.get('destination'))
                ss['departure_time'] = text(data.get('departure_time'))
                st.success('인식 결과와 출발일을 확인하고 저장해주세요.')
            except Exception:
                st.error('항공권 분석에 실패했습니다. 아래에서 직접 입력하거나 다시 시도해주세요.')

st.subheader('항공편 확인·수정')
st.text_input('항공편명', key='flight_no', on_change=invalidate, args=(ss,))
st.date_input('출발일 (한국 시간)', key='flight_day', min_value=now.date()-timedelta(days=3), max_value=now.date()+timedelta(days=6), on_change=invalidate, args=(ss,))
st.text_input('티켓 게이트 (선택)', key='ticket_gate', on_change=invalidate, args=(ss,))
st.text_input('목적지 (선택)', key='destination', on_change=invalidate, args=(ss,))
st.text_input('티켓 출발시간 (선택)', key='departure_time', on_change=invalidate, args=(ss,))

def draft():
    return {key: ss[key] for key in ('flight_no', 'flight_day', 'ticket_gate', 'destination', 'departure_time')}

if st.button('항공편 정보 저장'):
    invalidate(ss)
    try:
        info = draft()
        info['flight_no'] = normalize_flight(info['flight_no'])
        ss['flight_info'] = info
        ss['saved_draft'] = draft()
    except AirportError as exc:
        ss.pop('flight_info', None)
        st.error(str(exc))

info = ss.get('flight_info')
current = bool(info and ss.get('saved_draft') == draft())
if info and not current:
    st.info('입력이 변경되었습니다. 항공편 정보를 다시 저장해주세요.')
if current:
    st.success(f"저장된 항공편: {info['flight_no']} · {info['flight_day']}")
    if st.button('최신 공항 정보 조회'):
        invalidate(ss)
        try:
            with st.spinner('공항 정보 조회 중...'):
                ss['results'] = fetch_departures(os.getenv('AIRPORT_API_KEY'), info['flight_no'], info['flight_day'])
            ss['checked_at'] = datetime.now(ZoneInfo('Asia/Seoul')).strftime('%Y-%m-%d %H:%M:%S KST')
        except AirportError as exc:
            st.error(str(exc))
    if 'results' in ss:
        items = ss['results']
        st.caption(f"조회 시각: {ss['checked_at']} · 자동 갱신되지 않습니다.")
        if not items:
            st.warning('해당 편명과 출발일의 운항 정보를 찾지 못했습니다. 편명·날짜를 확인해주세요.')
        else:
            index = 0
            if len(items) > 1:
                index = st.selectbox('해당 항공편 선택', range(len(items)), format_func=lambda i: f"{i+1}. {text(items[i].get('flightId'))} · {text(items[i].get('scheduleDateTime'))} · {text(items[i].get('airport'))}")
            item = items[index]
            gate = text(item.get('gateno'))
            terminal, map_key = terminal_info(item)
            st.subheader('공항 조회 결과')
            cols = st.columns(3)
            cols[0].metric('터미널', terminal)
            cols[1].metric('티켓 게이트', info['ticket_gate'] or '입력 없음')
            cols[2].metric('최신 게이트', gate or '미정')
            if gate and info['ticket_gate'] and gate != info['ticket_gate'].strip():
                st.warning('티켓과 최신 게이트가 다릅니다. 공항 전광판과 항공사 안내를 확인해주세요.')
            if not gate:
                st.info('탑승구가 아직 배정되지 않았습니다.')
            st.write('운항 상태:', text(item.get('remark')) or '미확인')
            st.write('예정 시각:', text(item.get('scheduleDateTime')) or '미확인')
            st.write('변경 시각:', text(item.get('estimatedDateTime')) or '미확인')
            st.info('실제 보행 경로는 준비 중입니다. 아래 지도는 참고용이며 현재 위치와 이동 경로를 표시하지 않습니다.')
            if map_key:
                path = Path(__file__).parent / 'assets' / f'map_{map_key}.png'
                if path.is_file():
                    st.image(str(path), caption=f'{terminal} 참고 지도 · 최신 배치와 다를 수 있습니다.', width='stretch')
                else:
                    st.warning('참고 지도를 불러올 수 없습니다.')
            st.link_button('인천공항 공식 지도 열기', 'https://www.airport.kr/geomap/ap_ko/view.do#/search')
            st.caption(f"공식 지도에서 {gate + '번 게이트' if gate else '항공편의 탑승구'}를 직접 검색해주세요.")
