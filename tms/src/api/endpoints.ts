import { apiFetch } from "./client";
import type {
  Ticket,
  ChatSession,
  ChatSessionDetailResponse,
  Customer,
  Booking,
  KnowledgeBaseEntry,
  RoomType,
} from "@firstline/shared";

export const getTickets = (params?: Record<string, string>) => {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiFetch<Ticket[]>(`/api/tickets${qs}`);
};

export const getTicket = (id: string) =>
  apiFetch<Ticket>(`/api/tickets/${id}`);

export const updateTicket = (
  id: string,
  data: Partial<Pick<Ticket, "status" | "priority" | "resolution" | "owner_notes">>,
) =>
  apiFetch<Ticket>(`/api/tickets/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const replyToTicket = (
  id: string,
  data: { content: string; owner_notes?: string; status?: string; resolution?: string },
) =>
  apiFetch<Ticket>(`/api/tickets/${id}/reply`, {
    method: "POST",
    body: JSON.stringify(data),
  });

export const getChatSessions = (params?: Record<string, string>) => {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiFetch<ChatSessionListResponse>(`/api/chat/sessions${qs}`);
};

export const getChatSession = (id: string) =>
  apiFetch<ChatSessionDetailResponse>(`/api/chat/sessions/${id}`);

export interface ChatSessionListResponse {
  sessions: ChatSession[];
  total: number;
}

export const getCustomer = (id: string) =>
  apiFetch<Customer>(`/api/customers/${id}`);

export const getCustomerBookings = (id: string) =>
  apiFetch<Booking[]>(`/api/customers/${id}/bookings`);

export const getBooking = (id: string) =>
  apiFetch<Booking>(`/api/bookings/${id}`);

export const getRooms = () => apiFetch<RoomType[]>("/api/rooms");

export const createRoom = (data: Omit<RoomType, "id" | "created_at">) =>
  apiFetch<RoomType>("/api/rooms", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const updateRoom = (
  id: string,
  data: Partial<Omit<RoomType, "id" | "created_at">>,
) =>
  apiFetch<RoomType>(`/api/rooms/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteRoom = (id: string) =>
  apiFetch<void>(`/api/rooms/${id}`, { method: "DELETE" });

export const getKnowledge = (params?: Record<string, string>) => {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return apiFetch<KnowledgeBaseEntry[]>(`/api/knowledge${qs}`);
};

export const getKnowledgeEntry = (id: string) =>
  apiFetch<KnowledgeBaseEntry>(`/api/knowledge/${id}`);

export const createKnowledgeEntry = (data: {
  title: string;
  content: string;
  category: string;
  metadata?: Record<string, unknown>;
}) =>
  apiFetch<KnowledgeBaseEntry>("/api/knowledge", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const updateKnowledgeEntry = (
  id: string,
  data: Partial<Pick<KnowledgeBaseEntry, "title" | "content" | "category" | "metadata">>,
) =>
  apiFetch<KnowledgeBaseEntry>(`/api/knowledge/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteKnowledgeEntry = (id: string) =>
  apiFetch<void>(`/api/knowledge/${id}`, { method: "DELETE" });

export const reindexKnowledge = (category?: string) => {
  const qs = category ? "?" + new URLSearchParams({ category }).toString() : "";
  return apiFetch<{ reindexed: number }>(`/api/knowledge/reindex${qs}`, {
    method: "POST",
  });
};

export interface DashboardStats {
  open_tickets: number;
  urgent_tickets: number;
  high_tickets: number;
  normal_tickets: number;
  low_tickets: number;
  avg_resolution_time_hours: number | null;
  total_tickets_today: number;
  resolved_tickets_today: number;
  active_chat_sessions: number;
  recent_tickets: Ticket[];
  recent_messages: {
    id: string;
    session_id: string;
    sender_type: string;
    content: string;
    created_at: string;
    customer_name?: string;
  }[];
}

export const getDashboardStats = () =>
  apiFetch<DashboardStats>("/api/analytics/dashboard");
