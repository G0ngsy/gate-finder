import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Notice, colors } from './ui';
import { formatTime, type Flight } from './api';

export function FlightCard({ flight, ticketGate, previousGate, stale, day }: { flight: Flight; ticketGate: string; previousGate: string | null; stale: boolean; day: string }) {
  const before = previousGate || ticketGate.trim();
  const changed = Boolean(before && flight.gate && before !== flight.gate);
  return <View style={{ gap: 16 }}>
    {stale ? <Notice error>이전 정보입니다. 최신 정보를 확인하지 못했어요. 아래 마지막 조회 시각을 확인하고 다시 새로고침해주세요.</Notice> : null}
    {changed ? <Notice error>{previousGate ? '직전 조회' : '티켓'} 탑승구 {before} → {flight.gate}번. 탑승구가 변경됐어요. 전광판과 항공사 안내를 확인해주세요.</Notice> : null}
    <View style={s.ticket}>
      <View style={s.top}><Text style={s.flight}>{flight.flight_no}</Text><Text style={s.status}>{flight.status}</Text></View>
      <View style={s.route}><Text style={s.airport}>ICN</Text><Text style={s.plane}>✈</Text><Text style={s.destination}>{flight.destination || '목적지 미확인'}</Text></View>
      <Text style={s.terminal}>{flight.terminal}</Text>
      <View style={s.gateBlock}><Text accessibilityLabel={`탑승구 ${flight.gate || '미정'}`} style={s.gate}>{flight.gate || '미정'}</Text><Text style={s.gateLabel}>탑승구</Text></View>
      <View style={s.dash} />
      <View style={s.times}><View><Text style={s.small}>{day} · 예정 출발</Text><Text style={s.time}>{formatTime(flight.scheduled_at)}</Text></View><View><Text style={s.small}>변경 시각</Text><Text style={s.time}>{formatTime(flight.estimated_at)}</Text></View></View>
      <View style={[s.notch, { left: -12 }]} /><View style={[s.notch, { right: -12 }]} />
    </View>
    {!flight.gate ? <Notice>탑승구가 아직 정해지지 않았어요. 출발 전에 다시 확인해주세요.</Notice> : null}
  </View>;
}

const s = StyleSheet.create({
  ticket: { backgroundColor: colors.blue, borderRadius: 26, padding: 26, gap: 18, overflow: 'hidden' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }, flight: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  status: { color: '#FFFFFF', backgroundColor: '#1740B5', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, fontSize: 12, fontWeight: '600' },
  route: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }, airport: { fontSize: 28, color: '#FFFFFF', fontWeight: '700' }, plane: { fontSize: 24, color: '#FFD1AC' }, destination: { color: '#FFFFFF', fontSize: 24, fontWeight: '700', flexShrink: 1 },
  terminal: { color: '#FFFFFF', fontSize: 15, textAlign: 'center', marginTop: 8 }, gateBlock: { alignItems: 'center', gap: 2 }, gate: { fontSize: 88, lineHeight: 104, fontWeight: '800', color: '#FFFFFF', letterSpacing: -3 }, gateLabel: { color: '#FFFFFF', fontSize: 14 },
  dash: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#A9C1FF', marginTop: 8 }, times: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }, small: { color: '#EDF3FF', fontSize: 12 }, time: { color: '#FFFFFF', fontSize: 23, fontWeight: '700', marginTop: 6 },
  notch: { position: 'absolute', top: '68%', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.paper },
});
