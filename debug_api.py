"""Run with: streamlit run debug_api.py"""
import os
from datetime import datetime
from zoneinfo import ZoneInfo
import streamlit as st
from dotenv import load_dotenv
from airport import AirportError, fetch_departures

load_dotenv()
st.set_page_config(page_title='GateFinder API 진단', page_icon='🔍')
st.title('공항 API 진단')
st.caption('인증키와 요청 URL은 표시하지 않습니다.')
flight = st.text_input('항공편명', 'KE723')
day = st.date_input('출발일 (한국 시간)', datetime.now(ZoneInfo('Asia/Seoul')).date())
if st.button('조회'):
    try:
        items = fetch_departures(os.getenv('AIRPORT_API_KEY'), flight, day)
        if items:
            st.json(items)
        else:
            st.warning('해당 편명·날짜의 결과가 없습니다.')
    except AirportError as exc:
        st.error(str(exc))
