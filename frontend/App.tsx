import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, SafeAreaView, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { analyzePhoto, dateIsSupported, getDepartures, koreaToday, type Departures } from './src/api';
import { FlightCard } from './src/FlightCard';
import { Action, Field, Notice, colors } from './src/ui';

type Draft = { flight: string; day: string; gate: string; destination: string; time: string };

export default function App() {
  const wide = useWindowDimensions().width >= 900;
  const [draft, setDraft] = useState<Draft>(() => ({ flight: '', day: koreaToday(), gate: '', destination: '', time: '' }));
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [result, setResult] = useState<Departures | null>(null);
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState<'lookup' | 'analysis' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pending = useRef<AbortController | null>(null);
  const generation = useRef(0);
  useEffect(() => () => pending.current?.abort(), []);

  function invalidate() {
    generation.current += 1;
    pending.current?.abort();
    setResult(null); setSelected(0); setError(''); setMessage(''); setBusy(null);
  }

  function change(key: keyof Draft, value: string) {
    invalidate();
    setDraft(current => ({ ...current, [key]: value }));
  }

  async function choosePhoto(camera = false) {
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { setError('카메라 권한이 필요합니다. 사진 선택 또는 직접 입력도 가능합니다.'); return; }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
      const picked = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.canceled) return;
      invalidate();
      const asset = picked.assets[0];
      setPhoto(null);
      setDraft(current => ({ ...current, flight: '', gate: '', destination: '', time: '' }));
      if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) { setError('사진은 8MB 이하로 선택해주세요.'); return; }
      setPhoto(asset);
    } catch { setError('사진을 열지 못했습니다. 다시 선택해주세요.'); }
  }

  async function run(kind: 'lookup' | 'analysis') {
    invalidate();
    if (kind === 'lookup') {
      if (!/^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/.test(draft.flight.replace(/\s/g, '').toUpperCase())) { setError('편명을 확인해주세요. 예: KE723'); return; }
      if (!dateIsSupported(draft.day)) { setError('출발일을 YYYY-MM-DD로 입력해주세요. 한국 날짜 기준 D-3~D+6을 조회할 수 있습니다.'); return; }
    }
    if (kind === 'analysis' && !photo) return;
    const version = generation.current;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(kind);
    const timer = setTimeout(() => controller.abort(), kind === 'analysis' ? 60000 : 25000);
    try {
      if (kind === 'lookup') {
        const data = await getDepartures(draft.flight.replace(/\s/g, '').toUpperCase(), draft.day, controller.signal);
        if (version === generation.current) setResult(data);
      } else if (photo) {
        const data = await analyzePhoto(photo, controller.signal);
        if (version === generation.current) {
          setDraft(current => ({ ...current, flight: data.flight_no || '', gate: data.gate || '', destination: data.destination || '', time: data.departure_time || '' }));
          setMessage('인식이 끝났어요. 편명과 출발일을 확인한 뒤 조회해주세요.');
        }
      }
    } catch (cause) {
      if (version === generation.current) setError(controller.signal.aborted ? '응답 시간이 초과되었습니다. 다시 시도해주세요.' : cause instanceof TypeError ? '서버에 연결하지 못했습니다. 인터넷과 API 서버 주소를 확인해주세요.' : cause instanceof Error ? cause.message : '요청을 처리하지 못했습니다.');
    } finally {
      clearTimeout(timer);
      if (version === generation.current) setBusy(null);
    }
  }

  return <SafeAreaView style={s.safe}><StatusBar style="light" /><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <View style={s.shell}>
      <View style={s.nav}><View style={s.brand}><Text style={s.brandIcon}>↗</Text><Text style={s.brandText}>gatefinder<Text style={{ color: colors.mint }}>.</Text></Text></View><View style={s.airportTag}><Text style={s.airportTagText}>ICN  /  인천국제공항</Text></View></View>
      <View style={s.hero}><Text style={s.overline}>LESS WORRY. MORE JOURNEY.</Text><Text accessibilityRole="header" style={[s.heading, !wide && { fontSize: 36 }]}>출발의 설렘만,{ '\n' }게이트는 여기서.</Text><Text style={s.subtitle}>항공권 한 장 또는 편명으로{wide ? ' ' : '\n'}내 항공편의 최신 탑승구를 확인하세요.</Text></View>
      <View style={[s.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={[s.inputCard, wide && { flex: 1 }]}>
          <Text style={s.step}>01  /  MY FLIGHT</Text><Text accessibilityRole="header" style={s.cardTitle}>어디로 떠나시나요?</Text><Text style={s.body}>편명을 입력하거나 항공권 사진을 불러오세요.</Text>
          <View style={s.photoBox}>
            {photo ? <Image source={{ uri: photo.uri }} accessibilityLabel="선택한 항공권 사진" style={s.photo} resizeMode="contain" /> : <><Text style={s.scanIcon}>▣</Text><Text style={s.photoTitle}>항공권에서 편명 읽기</Text><Text style={s.caption}>JPEG · PNG / 최대 8MB</Text></>}
            <View style={s.row}><View style={{ flex: 1 }}><Action label={photo ? '사진 바꾸기' : '사진 선택'} secondary onPress={() => { void choosePhoto(); }} /></View>{Platform.OS !== 'web' ? <View style={{ flex: 1 }}><Action label="촬영하기" secondary onPress={() => { void choosePhoto(true); }} /></View> : null}</View>
            {photo ? <><Text style={s.caption}>분석을 누르면 사진이 서버를 거쳐 Google AI로 전송됩니다. 사진은 서버에 영구 저장하지 않습니다.</Text><Action label="사진 분석하기" loading={busy === 'analysis'} disabled={busy !== null} onPress={() => { void run('analysis'); }} /><Action label="사진 지우기" secondary onPress={() => { invalidate(); setPhoto(null); setDraft(current => ({ ...current, flight: '', gate: '', destination: '', time: '' })); }} /></> : null}
          </View>
          <View style={s.or}><View style={s.rule} /><Text style={s.caption}>또는 직접 입력</Text><View style={s.rule} /></View>
          <Field label="항공편명" value={draft.flight} placeholder="예: KE723" autoCapitalize="characters" onChange={value => change('flight', value)} />
          <Field label="출발일 · 한국 시간" value={draft.day} placeholder="YYYY-MM-DD" numeric onChange={value => change('day', value)} />
          <View style={s.row}><Field label="티켓 게이트 (선택)" value={draft.gate} placeholder="예: 26" onChange={value => change('gate', value)} /><Field label="티켓 출발시간 (선택)" value={draft.time} placeholder="예: 09:30" onChange={value => change('time', value)} /></View>
          <Field label="목적지 (선택)" value={draft.destination} placeholder="예: 오사카" onChange={value => change('destination', value)} />
          {message ? <Notice>{message}</Notice> : null}{error ? <Notice error>{error}</Notice> : null}
          <Action label="최신 게이트 확인하기  →" loading={busy === 'lookup'} disabled={busy !== null} onPress={() => { void run('lookup'); }} />
          <Text style={s.caption}>편명과 출발일을 확인해주세요. 조회는 자동 갱신되지 않습니다.</Text>
        </View>
        <View style={[s.resultColumn, wide && { flex: 1 }]}>
          {result && result.flights.length ? <><Text style={s.resultLabel}>02  /  READY TO GO</Text>{result.flights.length > 1 ? <View style={s.selector}><Text style={s.selectorTitle}>동일 편명이 여러 건입니다. 항공편을 선택해주세요.</Text>{result.flights.map((flight, index) => <Action key={`${flight.scheduled_at}-${index}`} label={`${index === selected ? '✓ ' : ''}${flight.flight_no} · ${flight.destination} · ${flight.scheduled_at || '시각 미정'}`} secondary onPress={() => setSelected(index)} />)}</View> : null}<FlightCard flight={result.flights[selected]} day={result.departure_date} ticketGate={draft.gate} checkedAt={result.checked_at} onLinkError={() => setError('공식 지도를 열지 못했습니다. 브라우저 연결을 확인해주세요.')} /></> : <View style={s.emptyCard}>
            <View style={s.emptyTop}><Text style={s.emptyEyebrow}>BOARDING PASS</Text><Text style={s.emptyEyebrow}>GATEFINDER</Text></View><Text style={s.emptyPlane}>✈</Text><Text style={s.emptyCode}>ICN  —  YOUR NEXT</Text><Text style={s.emptyTitle}>{result ? '항공편을 찾지 못했어요' : '여행의 다음 한 걸음'}</Text><Text style={s.emptyCopy}>{result ? '편명과 한국 출발일을 확인하고 다시 조회해주세요.' : '조회하면 이곳에 최신 탑승구와\n터미널 정보가 표시됩니다.'}</Text><View style={s.emptyDivider} /><View style={s.row}><View style={{ flex: 1 }}><Text style={s.emptyEyebrow}>GATE</Text><Text style={s.emptyDash}>— —</Text></View><View style={{ flex: 1 }}><Text style={s.emptyEyebrow}>TERMINAL</Text><Text style={s.emptyDash}>—</Text></View></View><Text style={s.emptyFoot}>확인된 공항 정보로 안내합니다.</Text>
          </View>}
          <View style={s.tip}><Text style={s.tipTitle}>출발 전, 한 번 더 확인하세요</Text><Text style={s.tipCopy}>탑승구는 변경될 수 있습니다. 최종 정보는 공항 전광판과 항공사 안내를 확인해주세요.</Text></View>
        </View>
      </View>
      <View style={s.footer}><Text style={s.footerBrand}>gatefinder.</Text><Text style={s.footerCopy}>가벼운 마음으로, 다음 여행으로.</Text></View>
    </View>
  </ScrollView></SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy }, page: { paddingHorizontal: 22, paddingTop: Platform.OS === 'web' ? 32 : 18, paddingBottom: 32 }, shell: { width: '100%', maxWidth: 1120, alignSelf: 'center' },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, brand: { flexDirection: 'row', alignItems: 'center', gap: 8 }, brandIcon: { color: colors.mint, fontSize: 28, fontWeight: '800' }, brandText: { fontSize: 23, color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.7 },
  airportTag: { borderWidth: 1, borderColor: '#35505A', borderRadius: 30, paddingHorizontal: 12, paddingVertical: 9 }, airportTagText: { color: '#C7D9D5', fontSize: 10, letterSpacing: 0.4 },
  hero: { marginTop: 52, marginBottom: 34, gap: 16 }, overline: { color: colors.mint, fontSize: 10, fontWeight: '700', letterSpacing: 2.4 }, heading: { color: '#FFFFFF', fontSize: 48, fontWeight: '800', lineHeight: 60, letterSpacing: -1.6 }, subtitle: { color: '#B4C6C8', fontSize: 15, lineHeight: 25 },
  columns: { gap: 24 }, inputCard: { padding: 25, borderRadius: 24, backgroundColor: '#FFFFFF', gap: 18 }, step: { color: '#5F7E70', fontSize: 10, fontWeight: '700', letterSpacing: 2 }, cardTitle: { color: colors.ink, fontSize: 25, fontWeight: '800', letterSpacing: -0.7 }, body: { color: colors.muted, fontSize: 13, lineHeight: 21, marginTop: -8 },
  photoBox: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#CDDDD2', borderRadius: 18, backgroundColor: '#F4F8F4', padding: 18, gap: 12 }, scanIcon: { color: '#50866F', fontSize: 30, textAlign: 'center' }, photoTitle: { color: colors.ink, fontSize: 14, textAlign: 'center', fontWeight: '600' }, caption: { color: colors.muted, fontSize: 11, lineHeight: 18 }, photo: { height: 155, width: '100%' },
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' }, or: { flexDirection: 'row', alignItems: 'center', gap: 12 }, rule: { height: 1, backgroundColor: colors.border, flex: 1 }, resultColumn: { gap: 18 }, resultLabel: { color: '#A5C9BB', fontSize: 10, fontWeight: '700', letterSpacing: 2, marginLeft: 6 }, selector: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 10 }, selectorTitle: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  emptyCard: { backgroundColor: '#E8EFE9', borderRadius: 24, padding: 28, gap: 20 }, emptyTop: { flexDirection: 'row', justifyContent: 'space-between' }, emptyEyebrow: { color: '#637F73', fontSize: 10, letterSpacing: 1.5, fontWeight: '600' }, emptyPlane: { color: '#89B8A5', fontSize: 64, textAlign: 'center', marginTop: 12 }, emptyCode: { color: '#557B6B', fontSize: 12, letterSpacing: 2, textAlign: 'center' }, emptyTitle: { color: colors.ink, fontSize: 25, fontWeight: '700', textAlign: 'center' }, emptyCopy: { color: '#60796F', fontSize: 14, textAlign: 'center', lineHeight: 24 }, emptyDivider: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#BCCFC1', marginVertical: 8 }, emptyDash: { color: '#8CA69A', fontSize: 34, marginTop: 8 }, emptyFoot: { color: '#71897E', fontSize: 11 },
  tip: { borderWidth: 1, borderColor: '#35505A', padding: 20, borderRadius: 18, gap: 9 }, tipTitle: { color: '#DCEAE4', fontSize: 13, fontWeight: '700' }, tipCopy: { color: '#A8BEC0', fontSize: 12, lineHeight: 22 },
  footer: { marginTop: 42, borderTopWidth: 1, borderColor: '#2D4956', paddingTop: 22, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }, footerBrand: { color: '#A8BDBB', fontSize: 13, fontWeight: '700' }, footerCopy: { color: '#819E9F', fontSize: 10 },
});
