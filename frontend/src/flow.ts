import type { Departures, Ticket } from './api';

export type Screen = 'home' | 'map' | 'photo' | 'confirm' | 'choose' | 'settings';
export type Draft = { flight: string; day: string; gate: string; destination: string; time: string };
export type ActiveFlight = { data: Departures; index: number; draft: Draft; stale: boolean; previousGate: string | null };
export type Flow = { screen: Screen; draft: Draft; active: ActiveFlight | null; candidates: Departures | null; busy: 'lookup' | 'analysis' | 'refresh' | null; requestId: number | null; error: string };
export const blankDraft = (day: string): Draft => ({ flight: '', day, gate: '', destination: '', time: '' });
export const initialFlow = (day: string): Flow => ({ screen: 'home', draft: blankDraft(day), active: null, candidates: null, busy: null, requestId: null, error: '' });
export type Event =
  | { type: 'NAV'; screen: Screen }
  | { type: 'EDIT'; key: keyof Draft; value: string }
  | { type: 'NEW'; day: string; screen: 'home' | 'photo' }
  | { type: 'EDIT_ACTIVE' }
  | { type: 'START'; id: number; kind: NonNullable<Flow['busy']> }
  | { type: 'RESULT'; id: number; data: Departures }
  | { type: 'ANALYZED'; id: number; ticket: Ticket }
  | { type: 'SELECT'; index: number }
  | { type: 'ERROR'; message: string; id?: number }
  | { type: 'REMOVE'; day: string };

function register(state: Flow, data: Departures, index: number): Flow {
  const prior = state.active;
  const next = data.flights[index];
  const before = prior?.data.flights[prior.index];
  const same = prior?.data.flight_no === data.flight_no && prior?.data.departure_date === data.departure_date && before?.scheduled_at === next.scheduled_at;
  return { ...state, screen: 'home', candidates: null, busy: null, requestId: null, error: '', active: { data, index, draft: state.busy === 'refresh' && prior ? prior.draft : { ...state.draft }, stale: false, previousGate: same && before?.gate !== next.gate ? before?.gate || null : null } };
}

export function flowReducer(state: Flow, event: Event): Flow {
  switch (event.type) {
    case 'NAV': return { ...state, screen: event.screen, busy: null, requestId: null, error: '', candidates: null };
    case 'EDIT': return { ...state, draft: { ...state.draft, [event.key]: event.value }, candidates: null, busy: null, requestId: null, error: '' };
    case 'NEW': return { ...state, draft: blankDraft(event.day), screen: event.screen, candidates: null, busy: null, requestId: null, error: '' };
    case 'EDIT_ACTIVE': return state.active ? { ...state, screen: 'confirm', draft: { ...state.active.draft }, candidates: null, busy: null, requestId: null, error: '' } : state;
    case 'START': return { ...state, busy: event.kind, requestId: event.id, error: '', candidates: null };
    case 'RESULT': {
      if (state.requestId !== event.id) return state;
      if (!event.data.flights.length) return { ...state, busy: null, requestId: null, active: state.busy === 'refresh' && state.active ? { ...state.active, stale: true } : state.active, error: '해당 항공편을 찾지 못했어요. 편명과 한국 출발일을 확인해주세요.' };
      if (state.busy === 'refresh' && state.active) {
        const previous = state.active.data.flights[state.active.index];
        const matches = event.data.flights.map((flight, index) => ({ flight, index })).filter(({ flight }) => flight.flight_no === previous.flight_no && flight.scheduled_at === previous.scheduled_at);
        if (matches.length === 1) return register(state, event.data, matches[0].index);
        // Retain the original ticket details when a refreshed flight needs selection.
        return { ...state, screen: 'choose', candidates: event.data, draft: { ...state.active.draft }, active: { ...state.active, stale: true }, busy: null, requestId: null };
      }
      if (event.data.flights.length === 1) return register(state, event.data, 0);
      return { ...state, screen: 'choose', candidates: event.data, busy: null, requestId: null };
    }
    case 'ANALYZED': return state.requestId !== event.id ? state : { ...state, screen: 'confirm', draft: { ...state.draft, flight: event.ticket.flight_no || '', gate: event.ticket.gate || '', destination: event.ticket.destination || '', time: event.ticket.departure_time || '' }, busy: null, requestId: null, error: '' };
    case 'SELECT': return state.candidates?.flights[event.index] ? register(state, state.candidates, event.index) : state;
    case 'ERROR': return event.id !== undefined && event.id !== state.requestId ? state : { ...state, error: event.message, active: state.busy === 'refresh' && state.active ? { ...state.active, stale: true } : state.active, busy: null, requestId: null };
    case 'REMOVE': return initialFlow(event.day);
  }
}
