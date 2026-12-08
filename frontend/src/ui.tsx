import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const colors = {
  navy: '#20364B', ink: '#20364B', muted: '#5F7082', blue: '#2457E6',
  orange: '#FF8A3D', sky: '#EDF4FF', paper: '#FFFCF7', border: '#DCE3ED',
};

export function Action({ label, onPress, secondary = false, disabled = false, loading = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; loading?: boolean }) {
  const unavailable = disabled || loading;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: unavailable, busy: loading }} disabled={unavailable} onPress={onPress} style={({ pressed }) => [styles.button, secondary ? styles.secondary : styles.primary, unavailable && { opacity: 0.6 }, pressed && { opacity: 0.8 }]}>
    {loading ? <ActivityIndicator size="small" color={secondary ? colors.blue : '#FFFFFF'} /> : null}
    <Text style={[styles.buttonText, secondary && { color: colors.blue }]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, value, onChange, placeholder, numeric = false, autoCapitalize = 'none' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; numeric?: boolean; autoCapitalize?: 'none' | 'characters' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#768395" autoCorrect={false} autoCapitalize={autoCapitalize} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} style={styles.input} />
  </View>;
}

export function Notice({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.notice, error && styles.error]}>
    <Text style={[styles.noticeText, error && { color: '#A32E33' }]}>{error ? '⚠  ' : ''}{children}</Text>
  </View>;
}

export const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primary: { backgroundColor: colors.blue }, secondary: { borderWidth: 1, borderColor: '#BBCDF7', backgroundColor: '#FFFFFF' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  field: { gap: 8 }, label: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CAD5E4', borderRadius: 14, minHeight: 54, paddingHorizontal: 15, paddingVertical: 13, color: colors.ink, fontSize: 16 },
  notice: { borderRadius: 14, padding: 15, backgroundColor: colors.sky, borderWidth: 1, borderColor: '#D9E7FF' }, noticeText: { color: '#34557D', fontSize: 13, lineHeight: 22 },
  error: { backgroundColor: '#FFF2F2', borderColor: '#E4B1B4' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EBF1', borderRadius: 24, padding: 24, gap: 18 },
  title: { color: colors.ink, fontSize: 27, fontWeight: '800', lineHeight: 37, letterSpacing: -0.8 },
  body: { color: colors.muted, fontSize: 14, lineHeight: 24 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' }, stack: { gap: 20 },
});
