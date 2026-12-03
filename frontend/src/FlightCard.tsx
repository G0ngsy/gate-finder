import React from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { colors, Action, Notice } from './ui';
import { formatTime, type Flight } from './api';

const maps: Record<string, ReturnType<typeof require>> = {
  t1: require('../assets/map_t1.png'), t2: require('../assets/map_t2.png'), con: require('../assets/map_con.png'),
};

export function FlightCard({ flight, ticketGate, checkedAt, day, onLinkError }: { flight: Flight; ticketGate: string; checkedAt: string; day: string; onLinkError: () => void }) {
  const changed = Boolean(ticketGate.trim() && flight.gate && ticketGate.trim() !== flight.gate);
  const source = flight.map_key ? maps[flight.map_key] : null;
  return <View style={styles.stack}>
    <View style={styles.ticket}>
      <View style={styles.ticketTop}><Text style={styles.eyebrow}>YOUR FLIGHT</Text><Text style={styles.status}>{flight.status}</Text></View>
      <Text style={styles.flight}>{flight.flight_no}</Text>
      <View style={styles.route}><View><Text style={styles.code}>ICN</Text><Text style={styles.small}>인천국제공항</Text></View><Text style={styles.plane}>✈</Text><View style={{ flex: 1 }}><Text style={styles.destination}>{flight.destination || '목적지 미확인'}</Text><Text style={styles.small}>{day} 출발</Text></View></View>
      <View style={styles.divider} />
      <View style={styles.details}><View style={{ flex: 1 }}><Text style={styles.small}>탑승구</Text><Text style={styles.gate}>{flight.gate || '미정'}</Text></View><View style={{ flex: 1 }}><Text style={styles.small}>터미널</Text><Text style={styles.value}>{flight.terminal}</Text></View></View>
      <View style={styles.details}><View style={{ flex: 1 }}><Text style={styles.small}>예정 출발</Text><Text style={styles.value}>{formatTime(flight.scheduled_at)}</Text></View><View style={{ flex: 1 }}><Text style={styles.small}>변경 시각</Text><Text style={styles.value}>{formatTime(flight.estimated_at)}</Text></View></View>
      <Text style={styles.timestamp}>조회 {new Date(checkedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} KST · 수동 갱신</Text>
    </View>
    {changed ? <Notice error>티켓 {ticketGate}번 → 최신 {flight.gate}번. 탑승구가 다릅니다. 전광판과 항공사 안내를 확인해주세요.</Notice> : null}
    {!flight.gate ? <Notice>아직 탑승구가 배정되지 않았습니다. 출발 전 다시 확인해주세요.</Notice> : null}
    <View style={styles.mapCard}><Text style={styles.mapTitle}>공항에서 길 찾기</Text><Text style={styles.mapCopy}>실제 보행 경로는 준비 중입니다. 공식 지도에서 {flight.gate ? `${flight.gate}번 게이트` : '탑승구'}를 직접 검색해주세요.</Text>
      {source ? <Image source={source} resizeMode="contain" accessibilityLabel={`${flight.terminal} 참고 지도`} style={styles.map} /> : <Notice>터미널을 확인하지 못해 참고 지도를 표시하지 않습니다.</Notice>}
      <Text style={styles.small}>참고 지도 · 현재 위치와 경로를 표시하지 않으며 최신 배치와 다를 수 있습니다.</Text>
      <Action label="공식 공항 지도 열기 ↗" secondary onPress={() => { Linking.openURL('https://www.airport.kr/geomap/ap_ko/view.do#/search').catch(onLinkError); }} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 18 }, ticket: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 26, gap: 18 },
  ticketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, eyebrow: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  status: { color: '#32644F', backgroundColor: '#E9F5EE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, fontSize: 12, fontWeight: '600' },
  flight: { fontSize: 30, fontWeight: '800', color: colors.ink }, route: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  code: { color: colors.ink, fontSize: 34, fontWeight: '800', letterSpacing: -1 }, plane: { fontSize: 28, color: '#4A8B74' }, destination: { color: colors.ink, fontSize: 23, fontWeight: '700' },
  small: { fontSize: 12, color: colors.muted, lineHeight: 19 }, divider: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#CCD8D1', marginVertical: 4 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 20 }, gate: { fontSize: 46, fontWeight: '800', color: colors.ink }, value: { fontSize: 17, fontWeight: '700', color: colors.ink, marginTop: 5 },
  timestamp: { color: colors.muted, fontSize: 11, lineHeight: 18 }, mapCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 24, gap: 14 },
  mapTitle: { color: colors.ink, fontSize: 20, fontWeight: '700' }, mapCopy: { color: colors.muted, fontSize: 13, lineHeight: 22 }, map: { width: '100%', height: 240, borderRadius: 12, backgroundColor: '#F7F9F6' },
});
