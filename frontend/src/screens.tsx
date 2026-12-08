import React, { useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { formatTime } from './api';
import type { ActiveFlight, Draft, Flow } from './flow';
import { FlightCard } from './FlightCard';
import { Action, Field, Notice, colors, styles as ui } from './ui';

type EditProps = { draft: Draft; onChange: (key: keyof Draft, value: string) => void; error: string; busy: boolean; onLookup: () => void };

function MainFields({ draft, onChange }: Pick<EditProps, 'draft' | 'onChange'>) {
  return <View style={ui.stack}><Field label="항공편명" value={draft.flight} onChange={value => onChange('flight', value)} placeholder="예: KE723" autoCapitalize="characters" /><Field label="출발일 · 한국 시간" value={draft.day} onChange={value => onChange('day', value)} placeholder="YYYY-MM-DD" numeric /></View>;
}

export function WelcomeHome({ draft, onChange, error, busy, onLookup, onPhoto }: EditProps & { onPhoto: () => void }) {
  const wide = useWindowDimensions().width >= 800;
  return <View style={ui.stack}>
    <View style={s.hero}><Text style={s.kicker}>가벼운 출발, 즐거운 여행</Text><Text accessibilityRole="header" style={s.heroTitle}>다음 여행,{ '\n' }어디로 떠나세요?</Text><Text style={ui.body}>게이트 걱정은 잠시 내려두고,{ '\n' }여행의 설렘부터 챙겨보세요.</Text></View>
    <View style={[ui.stack, wide && s.columns]}>
      <View style={[s.photoCta, wide && { flex: 1 }]}><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.planeBubble}><Text style={s.plane}>✈</Text></View><Text style={ui.title}>항공권 한 장이면{ '\n' }준비 끝!</Text><Text style={ui.body}>사진에서 편명을 읽어드려요.{ '\n' }등록 전 직접 확인할 수 있어요.</Text><Action label="항공권 촬영·사진 선택" onPress={onPhoto} /></View>
      <View style={[ui.card, wide && { flex: 1 }]}><Text style={s.sectionTitle}>편명으로 바로 찾기</Text><Text style={ui.body}>사진 없이도 간편하게 확인해요.</Text><MainFields draft={draft} onChange={onChange} />{error ? <Notice error>{error}</Notice> : null}<Action label="내 항공편 찾기 →" onPress={onLookup} loading={busy} /><Text style={ui.caption}>한국 날짜 기준 3일 전부터 6일 후까지 조회할 수 있어요.</Text></View>
    </View>
    <Text style={[ui.caption, { textAlign: 'center', padding: 8 }]}>인천국제공항 출발편을 안내해요. 최종 정보는 전광판과 항공사 안내를 확인해주세요.</Text>
  </View>;
}

export function RegisteredHome({ active, error, busy, onRefresh, onMap, onEdit, onNew }: { active: ActiveFlight; error: string; busy: boolean; onRefresh: () => void; onMap: () => void; onEdit: () => void; onNew: () => void }) {
  const flight = active.data.flights[active.index];
  return <View style={ui.stack}>
    <View style={{ gap: 8 }}><Text style={s.kicker}>나의 다음 여행 ✦</Text><Text accessibilityRole="header" style={ui.title}>{flight.destination ? `${flight.destination} 여행,` : '다음 여행,'}{ '\n' }설레는 출발!</Text></View>
    <FlightCard flight={flight} ticketGate={active.draft.gate} previousGate={active.previousGate} stale={active.stale} day={active.data.departure_date} />
    <View style={s.refreshRow}><View style={{ flex: 1 }}><Text style={ui.caption}>{active.stale ? '이전 정보 · ' : ''}마지막 확인</Text><Text style={s.checkedAt}>{new Date(active.data.checked_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} KST</Text></View><Action label="새로고침" secondary onPress={onRefresh} loading={busy} /></View>
    {error ? <Notice error>{error}</Notice> : null}
    <Action label="공항 지도 보기 →" onPress={onMap} />
    <View style={[ui.card, { backgroundColor: '#FFF3E6', borderColor: '#F2DDC6' }]}><Text style={s.sectionTitle}>✦ 출발 전, 한 번 더</Text><Text style={ui.body}>탑승구와 출발 시각은 바뀔 수 있어요. 공항 전광판과 항공사 안내를 꼭 확인해주세요.</Text><Text style={ui.caption}>정보는 자동 갱신되지 않아요.</Text></View>
    <Action label="항공편 정보 수정" secondary onPress={onEdit} /><Action label="다른 항공편 등록" secondary onPress={onNew} />
  </View>;
}

export function PhotoScreen({ photo, busy, error, onChoose, onAnalyze, onDelete, onManual }: { photo: ImagePickerAsset | null; busy: boolean; error: string; onChoose: (camera?: boolean) => void; onAnalyze: () => void; onDelete: () => void; onManual: () => void }) {
  return <View style={ui.stack}><Text style={s.kicker}>1 / 2 · 항공권 등록</Text><Text accessibilityRole="header" style={ui.title}>항공권을 보여주세요</Text><Text style={ui.body}>편명과 탑승 정보가 잘 보이는 사진을 골라주세요.</Text>
    <View style={[ui.card, { backgroundColor: colors.sky }]}>{photo ? <Image source={{ uri: photo.uri }} accessibilityLabel="선택한 항공권 사진" style={{ height: 230, width: '100%' }} resizeMode="contain" /> : <View style={s.photoPlaceholder}><Text style={s.scan}>▣</Text><Text style={s.sectionTitle}>항공권 사진을 선택해주세요</Text><Text style={ui.caption}>JPEG · PNG / 최대 8MB</Text></View>}
      <Action label={photo ? '다른 사진 선택' : '사진 선택'} secondary onPress={() => onChoose()} />{Platform.OS !== 'web' ? <Action label="항공권 촬영" secondary onPress={() => onChoose(true)} /> : null}
      {photo ? <Action label="선택한 사진 삭제" secondary onPress={onDelete} /> : null}
    </View>
    <Notice>분석을 누르면 선택한 사진이 서버를 거쳐 Google AI로 전송돼요. 사진은 서버에 영구 저장하지 않아요.</Notice>
    {error ? <Notice error>{error}</Notice> : null}
    <Action label="항공권 분석하기 →" onPress={onAnalyze} disabled={!photo} loading={busy} /><Action label="사진 없이 직접 입력" secondary onPress={onManual} />
  </View>;
}

export function ConfirmScreen({ draft, onChange, error, busy, onLookup }: EditProps) {
  return <View style={ui.stack}><Text style={s.kicker}>2 / 2 · 항공편 확인</Text><Text accessibilityRole="header" style={ui.title}>이 항공편이 맞나요?</Text><Text style={ui.body}>편명과 출발일을 확인해주세요.{ '\n' }잘못 읽은 정보는 직접 수정할 수 있어요.</Text><View style={ui.card}>
    <MainFields draft={draft} onChange={onChange} /><Text style={s.optional}>아래 정보는 선택사항이에요</Text><Field label="티켓 게이트 (선택)" value={draft.gate} onChange={value => onChange('gate', value)} placeholder="예: 26" /><Field label="티켓 출발시간 (선택)" value={draft.time} onChange={value => onChange('time', value)} placeholder="예: 09:30" /><Field label="목적지 (선택)" value={draft.destination} onChange={value => onChange('destination', value)} placeholder="예: 오사카" />
  </View>{error ? <Notice error>{error}</Notice> : null}<Action label="확인하고 게이트 조회 →" onPress={onLookup} loading={busy} /></View>;
}

export function ChooseScreen({ candidates, onSelect }: { candidates: NonNullable<Flow['candidates']>; onSelect: (index: number) => void }) {
  return <View style={ui.stack}><Text style={s.kicker}>항공편 선택</Text><Text accessibilityRole="header" style={ui.title}>내 항공편을 골라주세요</Text><Text style={ui.body}>같은 편명이 여러 건 있어요.{ '\n' }목적지와 예정 출발 시각을 확인해주세요.</Text>{candidates.flights.map((flight, index) => <Pressable key={`${flight.scheduled_at}-${index}`} accessibilityRole="button" accessibilityLabel={`${flight.flight_no}, ${flight.destination || '목적지 미확인'}, ${formatTime(flight.scheduled_at)}, ${flight.terminal}`} onPress={() => onSelect(index)} style={({ pressed }) => [ui.card, pressed && { backgroundColor: colors.sky }]}>
    <View style={s.choiceTop}><Text style={s.sectionTitle}>{flight.flight_no} · {flight.destination || '목적지 미확인'}</Text><Text style={{ color: colors.blue, fontSize: 24 }}>→</Text></View><Text style={ui.body}>{candidates.departure_date} · 예정 {formatTime(flight.scheduled_at)}</Text><Text style={ui.caption}>{flight.terminal} · {flight.status} · 탑승구 {flight.gate || '미정'}</Text>
  </Pressable>)}</View>;
}

const maps = {
  t1: { title: '제1여객터미널', short: 'T1', source: require('../assets/map_t1.png'), ratio: 1494 / 936 },
  con: { title: '탑승동', short: '탑승동', source: require('../assets/map_con.png'), ratio: 1653 / 420 },
  t2: { title: '제2여객터미널', short: 'T2', source: require('../assets/map_t2.png'), ratio: 834 / 942 },
};
type MapKey = keyof typeof maps;
function validMap(key: string | null | undefined): key is MapKey { return key === 't1' || key === 't2' || key === 'con'; }

function MapCanvas({ map, zoom }: { map: typeof maps[MapKey]; zoom: number }) {
  const [width, setWidth] = useState(300);
  const imageWidth = Math.max(240, width - 2) * zoom;
  const imageHeight = imageWidth / map.ratio;
  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={s.mapViewport}>
    <ScrollView nestedScrollEnabled style={{ height: 360 }}><ScrollView horizontal nestedScrollEnabled contentContainerStyle={{ minHeight: 358, alignItems: 'center' }} style={{ height: Math.max(358, imageHeight) }}><Image source={map.source} accessibilityLabel={`${map.title} 참고 지도`} resizeMode="contain" style={{ width: imageWidth, height: imageHeight }} /></ScrollView></ScrollView>
  </View>;
}

export function MapScreen({ active }: { active: ActiveFlight | null }) {
  const flight = active?.data.flights[active.index];
  const [selected, setSelected] = useState<MapKey | null>(flight ? (validMap(flight.map_key) ? flight.map_key : null) : 't1');
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState('');
  const map = selected ? maps[selected] : null;
  return <View style={ui.stack}><Text style={s.kicker}>공항 지도</Text><Text accessibilityRole="header" style={ui.title}>공항에서도 가볍게</Text><Text style={ui.body}>터미널을 선택하고 지도를 크게 살펴보세요.</Text>
    {flight ? <Notice>{active?.stale ? '이전 조회 정보 · ' : '내 항공편 · '}{flight.flight_no} / {flight.terminal} / 탑승구 {flight.gate || '미정'}{ '\n' }조회 {new Date(active!.data.checked_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} KST</Notice> : null}
    <View accessibilityRole="tablist" style={s.mapTabs}>{(Object.keys(maps) as MapKey[]).map(key => <Pressable key={key} accessibilityRole="tab" accessibilityLabel={maps[key].title} accessibilityState={{ selected: selected === key }} onPress={() => { setSelected(key); setZoom(1); }} style={[s.mapTab, selected === key && { backgroundColor: colors.blue }]}><Text style={{ color: selected === key ? '#FFFFFF' : colors.ink, fontWeight: '700' }}>{maps[key].short}</Text></Pressable>)}</View>
    {map ? <View style={ui.card}><View style={s.choiceTop}><Text style={s.sectionTitle}>{map.title}</Text><Text style={ui.caption}>참고 지도</Text></View><View style={s.zoomRow}><Action label="축소 −" secondary disabled={zoom <= 1} onPress={() => setZoom(value => Math.max(1, value - 0.5))} /><Text accessibilityLiveRegion="polite" style={s.zoomValue}>{Math.round(zoom * 100)}%</Text><Action label="확대 +" secondary disabled={zoom >= 3} onPress={() => setZoom(value => Math.min(3, value + 0.5))} /></View><MapCanvas key={`${selected}-${zoom}`} map={map} zoom={zoom} /><Text style={ui.caption}>확대 후 지도를 위아래·좌우로 밀어보세요.</Text><Action label="지도 배율 초기화" secondary onPress={() => setZoom(1)} /></View> : <Notice>터미널을 확인하지 못했어요. 위에서 참고할 구역을 직접 선택해주세요.</Notice>}
    <Notice>현재 위치와 실제 보행 경로는 제공하지 않아요. 참고 지도는 최신 배치와 다를 수 있어요.</Notice>{error ? <Notice error>{error}</Notice> : null}<Action label="공식 공항 지도 열기 ↗" onPress={() => { Linking.openURL('https://www.airport.kr/geomap/ap_ko/view.do#/search').catch(() => setError('공식 지도를 열지 못했어요. 인터넷 연결을 확인해주세요.')); }} /><Text style={ui.caption}>공식 지도에서 {flight?.gate ? `${flight.gate}번 게이트` : '원하는 게이트'}를 직접 검색해주세요.</Text>
  </View>;
}

export function SettingsScreen({ hasActive, onRemove }: { hasActive: boolean; onRemove: () => void }) {
  const [error, setError] = useState('');
  return <View style={ui.stack}><Text style={s.kicker}>설정·안내</Text><Text accessibilityRole="header" style={ui.title}>가볍고 안전한 여행 준비</Text><View style={ui.card}><Text style={s.sectionTitle}>GateFinder 안내</Text><Text style={ui.body}>인천국제공항 출발편의 탑승구와 터미널을 안내해요. 공항의 공식 앱은 아니며, 최종 정보는 전광판과 항공사 안내를 확인해주세요.</Text><Text style={s.sectionTitle}>내 정보는 어떻게 쓰이나요?</Text><Text style={ui.body}>사진은 ‘분석하기’를 누를 때만 서버를 거쳐 Google AI로 전송돼요. 서버에는 사진을 영구 저장하지 않아요. 등록한 항공편은 현재 실행 중에만 유지되며, 앱을 다시 시작하거나 웹을 새로고침하면 사라져요.</Text><Text style={s.sectionTitle}>정보 출처</Text><Text style={ui.body}>운항 정보는 인천국제공항공사 공공데이터를 사용해요. 지도는 참고용으로, 실제 배치와 다를 수 있어요. 실제 경로 안내와 자동 변경 알림은 아직 제공하지 않아요.</Text></View>
    {hasActive ? <Action label="등록 항공편 해제" secondary onPress={onRemove} /> : null}<Action label="문의·개선 의견 남기기 ↗" secondary onPress={() => { Linking.openURL('https://github.com/G0ngsy/gate-finder/issues').catch(() => setError('문의 페이지를 열지 못했어요. 인터넷 연결을 확인해주세요.')); }} />{error ? <Notice error>{error}</Notice> : null}
  </View>;
}

const s = StyleSheet.create({
  hero: { gap: 14, paddingVertical: 12 }, kicker: { color: '#9B420C', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }, heroTitle: { color: colors.ink, fontSize: 40, lineHeight: 52, fontWeight: '800', letterSpacing: -1.6 },
  columns: { flexDirection: 'row', alignItems: 'stretch' }, photoCta: { backgroundColor: '#EDF4FF', borderRadius: 26, padding: 26, gap: 18, borderWidth: 1, borderColor: '#DFE9FC' }, planeBubble: { width: 76, height: 76, borderRadius: 26, backgroundColor: '#FFE1CA', alignItems: 'center', justifyContent: 'center' }, plane: { color: '#9B420C', fontSize: 36 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700', lineHeight: 27 }, refreshRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, checkedAt: { color: colors.ink, fontSize: 12, lineHeight: 20, marginTop: 4 }, optional: { color: colors.muted, fontSize: 12, paddingTop: 14, borderTopWidth: 1, borderColor: colors.border },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center', minHeight: 170, gap: 12 }, scan: { color: colors.blue, fontSize: 42 }, choiceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  mapTabs: { flexDirection: 'row', backgroundColor: '#EAF0FA', padding: 5, borderRadius: 16, gap: 5 }, mapTab: { flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zoomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }, zoomValue: { fontWeight: '700', fontSize: 14, color: colors.ink }, mapViewport: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: '#F8FAFD', overflow: 'hidden' },
});
