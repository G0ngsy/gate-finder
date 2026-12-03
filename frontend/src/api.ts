import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';

export type Ticket = { flight_no: string | null; gate: string | null; departure_time: string | null; destination: string | null };
export type Flight = { flight_no: string; destination: string; gate: string | null; terminal: string; map_key: string | null; status: string; scheduled_at: string; estimated_at: string };
export type Departures = { flight_no: string; departure_date: string; checked_at: string; flights: Flight[] };

const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
export const API_URL = configured || (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000');

async function request<T>(path: string, init: RequestInit, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, signal });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : '입력한 정보와 서버 연결을 확인해주세요.');
  }
  if (data === null) throw new Error('서버 응답을 읽을 수 없습니다. 다시 조회해주세요.');
  return data as T;
}

export function getDepartures(flight: string, day: string, signal: AbortSignal) {
  return request<Departures>(`/api/departures?flight_no=${encodeURIComponent(flight)}&departure_date=${encodeURIComponent(day)}`, {}, signal);
}

export function analyzePhoto(asset: ImagePickerAsset, signal: AbortSignal) {
  const body = new FormData();
  if (Platform.OS === 'web') {
    if (!asset.file) throw new Error('사진 파일을 다시 선택해주세요.');
    body.append('image', asset.file, asset.fileName || 'boarding-pass.jpg');
  } else {
    // React Native's FormData accepts a file URI rather than a browser Blob.
    body.append('image', { uri: asset.uri, name: asset.fileName || 'boarding-pass.jpg', type: asset.mimeType || 'image/jpeg' } as unknown as Blob);
  }
  return request<Ticket>('/api/analyze', { method: 'POST', body }, signal);
}

export function koreaToday() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function dateIsSupported(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== value) return false;
  const difference = (day - Date.parse(`${koreaToday()}T00:00:00Z`)) / 86400000;
  return difference >= -3 && difference <= 6;
}

export function formatTime(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 12) return `${digits.slice(8, 10)}:${digits.slice(10, 12)}`;
  return value || '미정';
}
