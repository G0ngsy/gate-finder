import io
import os
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient
from PIL import Image
from airport import AirportError
from backend.analysis import MAX_BYTES, TicketInfo, analyze_ticket
from backend.main import app


def png():
    output = io.BytesIO()
    Image.new('RGB', (20, 20), 'white').save(output, format='PNG')
    return output.getvalue()


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.day = datetime.now(ZoneInfo('Asia/Seoul')).date()

    def query(self, flight='KE723', day=None):
        return self.client.get('/api/departures', params={'flight_no': flight, 'departure_date': str(day or self.day)})

    def upload(self, content=None):
        return self.client.post('/api/analyze', files={'image': ('ticket.png', png() if content is None else content, 'image/png')})

    def test_health_and_missing_keys(self):
        self.assertEqual(self.client.get('/api/health').json(), {'status': 'ok'})
        with patch.dict(os.environ, {'AIRPORT_API_KEY': '', 'GOOGLE_API_KEY': ''}):
            self.assertEqual(self.query().status_code, 503)
            self.assertEqual(self.upload().status_code, 503)

    def test_invalid_flight_and_date_never_call_provider(self):
        with patch('backend.main.fetch_departures') as fetch:
            self.assertEqual(self.query('!').status_code, 422)
            self.assertEqual(self.query(day=self.day + timedelta(days=7)).status_code, 422)
            self.assertEqual(self.query(day='2026-02-30').status_code, 422)
            fetch.assert_not_called()

    def test_normalized_multiple_flights_and_unknown_terminal(self):
        items = [{'flightId': 'KE723', 'gateno': '101', 'terminalid': 'P02', 'airport': '오사카'}, {'flightId': 'KE723', 'gateno': None, 'terminalid': 'OTHER'}]
        with patch.dict(os.environ, {'AIRPORT_API_KEY': 'secret'}), patch('backend.main.fetch_departures', return_value=items) as fetch:
            response = self.query('ke 723')
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data['flight_no'], 'KE723')
        self.assertEqual(data['flights'][0]['map_key'], 'con')
        self.assertIsNone(data['flights'][1]['map_key'])
        self.assertIsNone(data['flights'][1]['gate'])
        self.assertTrue(data['checked_at'].endswith('+09:00'))
        fetch.assert_called_once_with('secret', 'KE723', self.day)
        self.assertNotIn('secret', response.text)

    def test_empty_and_provider_failure(self):
        with patch.dict(os.environ, {'AIRPORT_API_KEY': 'secret'}):
            with patch('backend.main.fetch_departures', return_value=[]):
                self.assertEqual(self.query().json()['flights'], [])
            with patch('backend.main.fetch_departures', side_effect=AirportError('공항 연결 실패')):
                self.assertEqual(self.query().status_code, 502)

    def test_file_limits_and_actual_image_validation(self):
        with patch('backend.main.analyze_ticket') as analyze:
            self.assertEqual(self.upload(b'not an image').status_code, 415)
            self.assertEqual(self.upload(b'x' * (MAX_BYTES + 1)).status_code, 413)
            analyze.assert_not_called()

    def test_analysis_contract_and_sanitized_failure(self):
        with patch.dict(os.environ, {'GOOGLE_API_KEY': 'secret'}):
            with patch('backend.main.analyze_ticket', return_value=TicketInfo(flight_no='KE723', gate='26')) as analyze:
                response = self.upload()
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()['flight_no'], 'KE723')
                self.assertTrue(analyze.call_args.args[0].startswith(b'\xff\xd8'))
            with patch('backend.main.analyze_ticket', side_effect=RuntimeError('secret')):
                response = self.upload()
                self.assertEqual(response.status_code, 502)
                self.assertNotIn('secret', response.text)

    def test_cors_only_allows_registered_web_origin(self):
        response = self.client.options('/api/analyze', headers={'Origin':'http://localhost:8080', 'Access-Control-Request-Method':'POST'})
        self.assertEqual(response.headers['access-control-allow-origin'], 'http://localhost:8080')
        response = self.client.options('/api/analyze', headers={'Origin':'https://untrusted.invalid', 'Access-Control-Request-Method':'POST'})
        self.assertNotIn('access-control-allow-origin', response.headers)

    def test_google_sdk_schema_and_response_validation(self):
        with patch('google.genai.Client') as client:
            generate = client.return_value.__enter__.return_value.models.generate_content
            generate.return_value.text = '{"flight_no":"KE723","gate":"26"}'
            result = analyze_ticket(b'jpeg', 'synthetic-key')
            self.assertEqual(result.gate, '26')
            self.assertEqual(generate.call_args.kwargs['config'].response_schema, TicketInfo)
            self.assertEqual(generate.call_args.kwargs['contents'][1].inline_data.mime_type, 'image/jpeg')

    def test_empty_ai_response_is_not_reported_as_success(self):
        with patch('google.genai.Client') as client:
            client.return_value.__enter__.return_value.models.generate_content.return_value.text = '{}'
            with self.assertRaises(ValueError):
                analyze_ticket(b'jpeg', 'synthetic-key')
