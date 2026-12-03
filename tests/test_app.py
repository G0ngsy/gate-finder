import unittest
from unittest.mock import patch
from pathlib import Path
from streamlit.testing.v1 import AppTest
from airport import AirportError

class AppTests(unittest.TestCase):
    def saved_app(self):
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'app.py')).run()
        app.text_input(key='flight_no').set_value('KE723').run()
        app.button[0].click().run()
        self.assertFalse(app.exception)
        return app

    def test_manual_lookup_persistence_and_edit(self):
        app = self.saved_app()
        with patch('airport.fetch_departures', return_value=[{'flightId':'KE723', 'gateno':'26', 'terminalid':'P01'}]):
            app.button[1].click().run()
        self.assertFalse(app.exception)
        self.assertEqual(app.metric[2].value, '26')
        app.run()
        self.assertEqual(app.metric[2].value, '26')
        app.text_input(key='flight_no').set_value('KE724').run()
        self.assertEqual(len(app.metric), 0)
        self.assertNotIn('results', app.session_state)

    def test_failed_refresh_clears_previous_result(self):
        app = self.saved_app()
        with patch('airport.fetch_departures', return_value=[{'flightId':'KE723','gateno':'230','terminalid':'P03'}]):
            app.button[1].click().run()
        with patch('airport.fetch_departures', side_effect=AirportError('조회 실패')):
            app.button[1].click().run()
        self.assertFalse(app.exception)
        self.assertEqual(len(app.metric), 0)
        self.assertEqual(app.error[0].value, '조회 실패')


    def test_multiple_results_and_unknown_terminal(self):
        app = self.saved_app()
        with patch('airport.fetch_departures', return_value=[
            {'flightId':'KE723','gateno':'101','terminalid':'P02'},
            {'flightId':'KE723','gateno':None,'terminalid':'UNKNOWN'}]):
            app.button[1].click().run()
        self.assertEqual(app.metric[0].value, '탑승동')
        app.selectbox[0].set_value(1).run()
        self.assertFalse(app.exception)
        self.assertEqual(app.metric[0].value, '터미널 미확인')
        self.assertEqual(app.metric[2].value, '미정')

    def test_replaced_upload_clears_saved_result(self):
        app = self.saved_app()
        app.session_state['upload_fingerprint'] = 'previous-image'
        app.session_state['results'] = [{'gateno':'26'}]
        app.run()
        self.assertFalse(app.exception)
        self.assertNotIn('results', app.session_state)
        self.assertNotIn('flight_info', app.session_state)

