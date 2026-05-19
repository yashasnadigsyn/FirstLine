import { apiFetch } from './client';
import type { RoomType, Customer, Booking, CreateCustomerRequest, CreateBookingRequest, ChatSession, ChatSessionDetailResponse, UploadResponse } from '@firstline/shared';

export const getRooms = () => apiFetch<RoomType[]>('/api/rooms');

export const getRoom = (id: string) => apiFetch<RoomType>(`/api/rooms/${id}`);

export const createCustomer = (data: CreateCustomerRequest) =>
  apiFetch<Customer>('/api/customers', { method: 'POST', body: JSON.stringify(data) });

export const loginCustomer = (data: { email?: string; phone?: string }) =>
  apiFetch<Customer>('/api/customers/login', { method: 'POST', body: JSON.stringify(data) });

export const getCustomer = (id: string) => apiFetch<Customer>(`/api/customers/${id}`);

export const createBooking = (data: CreateBookingRequest) =>
  apiFetch<Booking>('/api/bookings', { method: 'POST', body: JSON.stringify(data) });

export const getCustomerBookings = (customerId: string) =>
  apiFetch<Booking[]>(`/api/customers/${customerId}/bookings`);

export const getBooking = (bookingId: string) =>
  apiFetch<Booking>(`/api/bookings/${bookingId}`);

export const createChatSession = (customerId?: string | null) =>
  apiFetch<ChatSession>('/api/chat/sessions', {
    method: 'POST',
    body: JSON.stringify({ customer_id: customerId || null, channel: 'web' }),
  });

export const getChatSession = (sessionId: string) =>
  apiFetch<ChatSessionDetailResponse>(`/api/chat/sessions/${sessionId}`);

export const uploadFile = async (file: File): Promise<UploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: formData });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return res.json();
};
