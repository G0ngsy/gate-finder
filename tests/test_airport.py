import unittest
from datetime import date
from unittest.mock import patch, Mock
import requests
from airport import AirportError, fetch_departures, parse_items, terminal_info, invalidate

class AirportTests(unittest.TestCase):
    def test_terminal_codes_and_unknown(self):
        self.assertEqual([terminal_info({'terminalid': x})[1] for x in ('P01','P02','P03','OTHER')], ['t1','con','t2',None])

    def test_response_shapes_and_exact_match(self):
        item = {'flightId': 'KE 723', 'gateno': '26'}
        for items in ([item, {'flightId':'KE7230'}], {'item': item}, {'item':[item]}):
            self.assertEqual(parse_items({'response':{'body':{'items':items}}}, 'KE723'), [item])
        self.assertEqual(parse_items({'response':{'body':{'items':None}}}, 'KE723'), [])

    def test_service_errors_and_malformed_response(self):
        for payload in ({}, [], {'response':{'header':{'resultCode':'30'}}}, {'response':{'body':{'items':'invalid'}}}):
            with self.assertRaises(AirportError):
                parse_items(payload, 'KE723')

    @patch('airport.requests.get')
    def test_request_parameters_and_key_encoding(self, get):
        get.return_value.json.return_value = {'response':{'body':{'items':[]}}}
        fetch_departures('a%2Bb%2Fc%3D', 'ke 723', date(2026,12,3))
        params = get.call_args.kwargs['params']
        self.assertEqual(params['serviceKey'], 'a+b/c=')
        self.assertEqual(params['flight_id'], 'KE723')
        self.assertEqual(params['searchday'], '20261203')
        self.assertTrue(get.call_args.args[0].startswith('https://'))

    @patch('airport.requests.get')
    def test_network_errors_are_sanitized(self, get):
        for error in (requests.Timeout('secret'), requests.ConnectionError('secret'), requests.HTTPError('secret'), ValueError('secret')):
            get.side_effect = error
            with self.assertRaises(AirportError) as ctx:
                fetch_departures('secret', 'KE723', date.today())
            self.assertNotIn('secret', str(ctx.exception))

    def test_invalidation_preserves_saved_input(self):
        state = {'results':[1], 'checked_at':'old', 'flight_info':{'flight_no':'KE723'}}
        invalidate(state)
        self.assertEqual(state, {'flight_info':{'flight_no':'KE723'}})

if __name__ == '__main__':
    unittest.main()
