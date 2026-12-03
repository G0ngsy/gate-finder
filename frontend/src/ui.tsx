import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const colors = { navy: '#102C3A', ink: '#153442', muted: '#637780', mint: '#B4F0D6', paper: '#F3F6F4', border: '#DDE6E2' };

export function Action({ label, onPress, secondary = false, disabled = false, loading = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; loading?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy: loading }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.button, secondary ? styles.secondary : styles.primary, (disabled || loading) && { opacity: 0.55 }, pressed && { opacity: 0.8 }]}>
    {loading ? <ActivityIndicator size="small" color={colors.ink} /> : null}
    <Text style={[styles.buttonText, secondary && { color: colors.ink }]}>{label}</Text>
  </Pressable>;
}

export function Field({ label, value, onChange, placeholder, numeric = false, autoCapitalize = 'none' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; numeric?: boolean; autoCapitalize?: 'none' | 'characters' }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#899991" autoCorrect={false} autoCapitalize={autoCapitalize} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} style={styles.input} />
  </View>;
}

export function Notice({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.notice, error && { backgroundColor: '#FFF0E9' }]}><Text style={[styles.noticeText, error && { color: '#8C3C24' }]}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 50, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primary: { backgroundColor: colors.mint }, secondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: '#FFFFFF' },
  buttonText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  field: { flex: 1, minWidth: 120, gap: 8 }, label: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: '#F6F8F6', borderWidth: 1, borderColor: colors.border, borderRadius: 12, minHeight: 50, paddingHorizontal: 14, paddingVertical: 12, color: colors.ink, fontSize: 16 },
  notice: { borderRadius: 12, padding: 14, backgroundColor: '#EAF3EE' }, noticeText: { color: '#385C4C', fontSize: 13, lineHeight: 21 },
});
