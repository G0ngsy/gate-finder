import React, { useEffect, useReducer, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { analyzePhoto, dateIsSupported, getDepartures, koreaToday } from './src/api';
import { flowReducer, initialFlow, type Draft, type Screen } from './src/flow';
import { ChooseScreen, ConfirmScreen, MapScreen, PhotoScreen, RegisteredHome, SettingsScreen, WelcomeHome } from './src/screens';
import { colors } from './src/ui';

export default function App() {
  const [state, dispatch] = useReducer(flowReducer, koreaToday(), initialFlow);
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const pending = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const registration = ['photo', 'confirm', 'choose'].includes(state.screen);
  function cancelRequest() { sequence.current += 1; pending.current?.abort(); pending.current = null; }
  function go(screen: Screen) { cancelRequest(); dispatch({ type: 'NAV', screen }); }
  function back() { go(state.screen === 'choose' ? 'confirm' : state.screen === 'confirm' && photo ? 'photo' : 'home'); }
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [state.screen, Boolean(state.active)]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { if (state.screen === 'home') return false; back(); return true; });
    return () => listener.remove();
  }, [state.screen, photo]);
  function change(key: keyof Draft, value: string) { cancelRequest(); dispatch({ type: 'EDIT', key, value }); }
  function startNew(screen: 'home' | 'photo') { cancelRequest(); setPhoto(null); dispatch({ type: 'NEW', day: koreaToday(), screen }); }
  function editActive() { cancelRequest(); setPhoto(null); dispatch({ type: 'EDIT_ACTIVE' }); }
  async function choosePhoto(camera = false) {
    const version = sequence.current;
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (version !== sequence.current) return;
        if (!permission.granted) { dispatch({ type: 'ERROR', message: '카메라 권한이 필요해요. 사진 선택 또는 직접 입력도 가능해요.' }); return; }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
      const picked = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.canceled || version !== sequence.current) return;
      cancelRequest(); setPhoto(null); dispatch({ type: 'NEW', day: state.draft.day, screen: 'photo' });
      const asset = picked.assets[0];
      if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) { dispatch({ type: 'ERROR', message: '사진은 8MB 이하로 선택해주세요.' }); return; }
      setPhoto(asset);
    } catch { if (version === sequence.current) dispatch({ type: 'ERROR', message: '사진을 열지 못했어요. 다시 선택해주세요.' }); }
  }
  async function run(kind: 'lookup' | 'analysis' | 'refresh') {
    if (kind === 'analysis' && !photo) return;
    cancelRequest(); const id = sequence.current;
    dispatch({ type: 'START', id, kind });
    const draft = kind === 'refresh' && state.active ? state.active.draft : state.draft;
    const flight = draft.flight.replace(/\s/g, '').toUpperCase();
    if (kind !== 'analysis') {
      if (!/^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/.test(flight)) { dispatch({ type: 'ERROR', id, message: '편명을 확인해주세요. 예: KE723' }); return; }
      if (!dateIsSupported(draft.day)) { dispatch({ type: 'ERROR', id, message: '출발일을 YYYY-MM-DD로 입력해주세요. 한국 날짜 기준 3일 전부터 6일 후까지 조회할 수 있어요.' }); return; }
    }
    const controller = new AbortController(); pending.current = controller;
    const timer = setTimeout(() => controller.abort(), kind === 'analysis' ? 60000 : 25000);
    try {
      if (kind === 'analysis' && photo) dispatch({ type: 'ANALYZED', id, ticket: await analyzePhoto(photo, controller.signal) });
      else { const data = await getDepartures(flight, draft.day, controller.signal); dispatch({ type: 'RESULT', id, data }); if (id === sequence.current && data.flights.length === 1) setPhoto(null); }
    } catch (cause) {
      dispatch({ type: 'ERROR', id, message: controller.signal.aborted ? '응답 시간이 초과됐어요. 다시 시도해주세요.' : cause instanceof TypeError ? '연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요.' : cause instanceof Error ? cause.message : '요청을 처리하지 못했어요. 잠시 후 다시 시도해주세요.' });
    } finally { clearTimeout(timer); if (pending.current === controller) pending.current = null; }
  }
  const lookupProps = { draft: state.draft, onChange: change, error: state.error, busy: state.busy === 'lookup', onLookup: () => { void run('lookup'); } };
  const active = state.active;
  const activeKey = active ? `${active.data.flight_no}-${active.data.departure_date}-${active.data.checked_at}-${active.index}` : 'no-flight';
  let content;
  switch (state.screen) {
    case 'photo': content = <PhotoScreen photo={photo} error={state.error} busy={state.busy === 'analysis'} onChoose={camera => { void choosePhoto(camera); }} onAnalyze={() => { void run('analysis'); }} onDelete={() => { cancelRequest(); setPhoto(null); dispatch({ type: 'NEW', day: state.draft.day, screen: 'photo' }); }} onManual={() => go('confirm')} />; break;
    case 'confirm': content = <ConfirmScreen {...lookupProps} />; break;
    case 'choose': content = state.candidates ? <ChooseScreen candidates={state.candidates} onSelect={index => { setPhoto(null); dispatch({ type: 'SELECT', index }); }} /> : null; break;
    case 'map': content = <MapScreen key={activeKey} active={active} />; break;
    case 'settings': content = <SettingsScreen hasActive={Boolean(active)} onRemove={() => { cancelRequest(); setPhoto(null); dispatch({ type: 'REMOVE', day: koreaToday() }); }} />; break;
    default: content = active ? <RegisteredHome active={active} error={state.error} busy={state.busy === 'refresh'} onRefresh={() => { void run('refresh'); }} onMap={() => go('map')} onEdit={editActive} onNew={() => startNew('photo')} /> : <WelcomeHome {...lookupProps} onPhoto={() => startNew('photo')} />;
  }
  return <SafeAreaView style={s.safe}><StatusBar style="dark" /><View style={s.header}><View style={s.headerInner}>
    {registration || state.screen === 'settings' ? <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={back} style={s.headerButton}><Text style={s.back}>←</Text><Text style={s.headerButtonText}>뒤로</Text></Pressable> : <View style={s.brand}><Text style={s.brandPlane}>✈</Text><Text style={s.brandText}>gatefinder<Text style={{ color: colors.orange }}>.</Text></Text></View>}
    {registration ? <Pressable accessibilityRole="button" accessibilityLabel="등록 취소" onPress={() => go('home')} style={s.headerButton}><Text style={s.headerButtonText}>취소</Text></Pressable> : state.screen === 'settings' ? <Text style={s.airport}>ICN · 인천공항</Text> : <Pressable accessibilityRole="button" accessibilityLabel="설정·안내" onPress={() => go('settings')} style={s.headerButton}><Text style={s.headerButtonText}>설정·안내</Text></Pressable>}
  </View></View><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}><View style={[s.content, state.screen === 'home' && !active && { maxWidth: 960 }]}>{content}</View></ScrollView></KeyboardAvoidingView>
  {!registration && state.screen !== 'settings' ? <View style={s.tabBar}><View accessibilityRole="tablist" style={s.tabInner}>{([{ screen: 'home', label: '내 항공편', icon: '✈' }, { screen: 'map', label: '공항 지도', icon: '▧' }] as const).map(tab => <Pressable key={tab.screen} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: state.screen === tab.screen }} onPress={() => go(tab.screen)} style={s.tab}><Text style={[s.tabIcon, state.screen === tab.screen && { color: colors.blue }]}>{tab.icon}</Text><Text style={[s.tabText, state.screen === tab.screen && { color: colors.blue, fontWeight: '800' }]}>{tab.label}</Text>{state.screen === tab.screen ? <View style={s.tabDot} /> : null}</Pressable>)}</View></View> : null}</SafeAreaView>;
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper }, header: { borderBottomWidth: 1, borderColor: '#E9EDF3', backgroundColor: colors.paper }, headerInner: { width: '100%', maxWidth: 1000, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 76, paddingHorizontal: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 }, brandPlane: { color: '#A9450A', fontSize: 23 }, brandText: { color: colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.8 }, headerButton: { minHeight: 46, minWidth: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 }, headerButtonText: { color: colors.ink, fontSize: 13, fontWeight: '600' }, back: { color: colors.blue, fontSize: 27 }, airport: { color: colors.muted, fontSize: 12 },
  page: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 36, flexGrow: 1 }, content: { width: '100%', maxWidth: 660, alignSelf: 'center' }, tabBar: { borderTopWidth: 1, borderColor: colors.border, backgroundColor: '#FFFFFF' }, tabInner: { flexDirection: 'row', maxWidth: 660, width: '100%', alignSelf: 'center' }, tab: { flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8 }, tabIcon: { fontSize: 23, color: '#5E6F83' }, tabText: { fontSize: 12, color: '#5E6F83' }, tabDot: { width: 5, height: 5, borderRadius: 4, backgroundColor: colors.orange, position: 'absolute', bottom: 5 },
});
