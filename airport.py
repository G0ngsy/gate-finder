"""Airport API parsing and session invalidation, independent of the UI."""
import re
from urllib.parse import unquote
import requests

API_URL = 'https://apis.data.go.kr/B551177/StatusOfPassengerFlightsDeOdp/getPassengerDeparturesDeOdp'
TERMINALS = {'P01': ('제1여객터미널(T1)', 't1'), 'P02': ('탑승동', 'con'), 'P03': ('제2여객터미널(T2)', 't2')}

class AirportError(ValueError):
    pass

def normalize_flight(value):
    flight = re.sub(r'\s+', '', str(value or '')).upper()
    if not re.fullmatch(r'[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?', flight):
        raise AirportError('항공편명을 확인해주세요. 예: KE723')
    return flight

def text(value):
    return '' if value is None else str(value).strip()

def invalidate(state):
    for key in ('results', 'checked_at'):
        state.pop(key, None)

def terminal_info(item):
    return TERMINALS.get(text(item.get('terminalid')).upper(), ('터미널 미확인', None))

def parse_items(payload, flight):
    try:
        response = payload['response']
        header = response.get('header', {})
        code = text(header.get('resultCode', '00'))
        if code not in ('00', '0000', '0'):
            if code in ('03', '3'):
                return []
            if code in ('20', '22', '30', '31', '32', '99'):
                raise AirportError('공공데이터 인증키·활용 승인 또는 서비스 설정을 확인해주세요.')
            raise AirportError('공공데이터 서비스에서 오류를 반환했습니다. 잠시 후 다시 조회해주세요.')
        items = response['body'].get('items')
        if items in (None, ''):
            return []
        if isinstance(items, dict):
            items = items.get('item', [])
        if isinstance(items, dict):
            items = [items]
        if not isinstance(items, list) or any(not isinstance(i, dict) for i in items):
            raise TypeError()
        return [i for i in items if re.sub(r'\s+', '', text(i.get('flightId'))).upper() == flight]
    except AirportError:
        raise
    except (KeyError, TypeError, AttributeError):
        raise AirportError('공항 응답 형식을 확인할 수 없습니다. 잠시 후 다시 조회해주세요.') from None

def fetch_departures(api_key, flight, day):
    if not api_key:
        raise AirportError('AIRPORT_API_KEY를 설정해주세요. 공공데이터포털 활용 승인도 필요합니다.')
    flight = normalize_flight(flight)
    try:
        response = requests.get(API_URL, params={
            'serviceKey': unquote(api_key.strip()), 'flight_id': flight,
            'searchday': day.strftime('%Y%m%d'), 'pageNo': 1, 'numOfRows': 100,
            'from_time': '0000', 'to_time': '2400', 'inqtimechcd': 'S',
            'type': 'json', 'lang': 'K'}, timeout=15)
        response.raise_for_status()
        payload = response.json()
    except requests.Timeout:
        raise AirportError('공항 조회 시간이 초과되었습니다. 다시 시도해주세요.') from None
    except requests.HTTPError:
        raise AirportError('공항 서버가 요청을 처리하지 못했습니다. 서비스 승인과 서버 상태를 확인해주세요.') from None
    except requests.RequestException:
        raise AirportError('공항 서버에 연결하지 못했습니다. 네트워크를 확인해주세요.') from None
    except ValueError:
        raise AirportError('공항에서 JSON 응답을 받지 못했습니다. 인증키·활용 승인과 서비스 상태를 확인해주세요.') from None
    return parse_items(payload, flight)
