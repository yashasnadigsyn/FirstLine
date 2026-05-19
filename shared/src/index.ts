// ============================================================
// Data Model Interfaces
// ============================================================

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
}

export interface RoomType {
  id: string;
  name: string;
  description: string | null;
  property_name: string;
  property_address: string | null;
  category: 'single' | 'double' | 'shared' | 'studio';
  monthly_rent: number;
  security_deposit: number;
  capacity: number;
  amenities: {
    wifi: boolean;
    ac: boolean;
    meals: boolean;
    laundry: boolean;
    housekeeping: boolean;
    parking: boolean;
  };
  furnishing_type: 'furnished' | 'semi_furnished' | 'unfurnished';
  floor_area_sqft?: number;
  available_from?: string;
  image_url?: string;
  available: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  booking_number: string;
  customer_id: string;
  room_type_id: string;
  status: 'confirmed' | 'active' | 'completed' | 'cancelled';
  monthly_rent: number;
  security_deposit: number;
  total: number;
  check_in_date: string;
  check_out_date?: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  customer_id: string | null;
  channel: string;
  status: string;
  current_agent: string | null;
  is_ai_handled: boolean;
  customer_name: string | null;
  last_message: string | null;
  last_message_at: string | null;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChatSessionDetailResponse extends ChatSession {
  messages: Message[];
}

export interface Message {
  id: string;
  session_id: string;
  sender_type: 'customer' | 'ai' | 'owner' | 'system';
  sender_name: string | null;
  content: string;
  content_type: string;
  attachments: Attachment[] | null;
  ai_metadata: AIMetadata | null;
  is_internal: boolean;
  created_at: string;
}

export interface Attachment {
  url: string;
  type: string;
  filename: string;
}

export interface AIMetadata {
  agent: string;
  intent: string;
  confidence: number;
  reasoning: string;
}

export interface Ticket {
  id: string;
  session_id: string;
  customer_id: string;
  booking_id: string | null;
  subject: string;
  description: string | null;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  category: 'maintenance' | 'food_quality' | 'booking_issue' | 'payment' | 'amenity' | 'other';
  status: 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed';
  resolution: string | null;
  ai_summary: string | null;
  suggested_resolution: string | null;
  owner_notes: string | null;
  customer_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeBaseEntry {
  id: string;
  category: 'property' | 'policy' | 'faq';
  title: string;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

// ============================================================
// Request Interfaces
// ============================================================

export interface CreateCustomerRequest {
  name: string;
  email?: string;
  phone?: string;
}

export interface CreateBookingRequest {
  customer_id: string;
  room_type_id: string;
  check_in_date: string;
  monthly_rent: number;
  security_deposit: number;
}

export interface CreateMessageRequest {
  content: string;
  content_type?: string;
}

export interface CreateTicketRequest {
  session_id: string;
  customer_id: string;
  booking_id?: string;
  subject: string;
  description?: string;
  priority?: 'urgent' | 'high' | 'normal' | 'low';
  category: 'maintenance' | 'food_quality' | 'booking_issue' | 'payment' | 'amenity' | 'other';
}

export interface CreateChatSessionRequest {
  customer_id?: string | null;
  channel?: string;
}

// ============================================================
// Upload Response
// ============================================================

export interface UploadResponse {
  url: string;
  filename: string;
  content_type: string;
  size: number;
}

// ============================================================
// Socket.IO Event Constants
// ============================================================

export const SocketEvents = {
  // Client → Server
  CHAT_MESSAGE: 'chat:message',
  CHAT_TYPING: 'chat:typing',
  CHAT_PHOTO: 'chat:photo',
  CHAT_JOIN: 'chat:join',
  CHAT_OWNER_TAKEOVER: 'chat:owner_takeover',
  CHAT_OWNER_MESSAGE: 'chat:owner_message',
  CHAT_RETURN_TO_AI: 'chat:return_to_ai',
  TMS_JOIN: 'tms:join',
} as const;

export const ServerEvents = {
  // Server → Client (StayNest chat widget)
  CHAT_RESPONSE: 'chat:response',
  CHAT_RESPONSE_END: 'chat:response_end',
  CHAT_AGENT_INFO: 'chat:agent_info',
  CHAT_REQUEST_PHOTO: 'chat:request_photo',
  CHAT_SESSION_UPDATE: 'chat:session_update',
  CHAT_JOINED: 'chat:joined',

  // Server → Client (TMS)
  CHAT_NEW_MESSAGE: 'chat:new_message',
  TICKET_NEW: 'ticket:new',
  TICKET_UPDATED: 'ticket:updated',
} as const;

// ============================================================
// Socket.IO Event Payload Types
// ============================================================

export interface ChatMessagePayload {
  session_id: string;
  content: string;
  content_type?: string;
  customer_id?: string | null;
  customer_name?: string | null;
}

export interface ChatTypingPayload {
  session_id: string;
  is_typing: boolean;
}

export interface ChatJoinPayload {
  session_id: string;
  customer_id?: string | null;
  customer_name?: string | null;
}

export interface ChatPhotoPayload {
  session_id: string;
  file_url: string;
  filename: string;
  content_type: string;
  customer_id?: string | null;
}

export interface OwnerTakeoverPayload {
  session_id: string;
  customer_id?: string | null;
}

export interface OwnerMessagePayload {
  session_id: string;
  content: string;
  customer_id?: string | null;
}

export interface ReturnToAIPayload {
  session_id: string;
}

export interface ChatStreamPayload {
  session_id: string;
  token: string;
}

export interface ChatResponseEndPayload {
  session_id: string;
  message: Message;
  agent: string;
  intent: string;
  confidence: number;
}

export interface AgentInfoPayload {
  session_id: string;
  agent: string;
  intent: string;
  confidence: number;
}

export interface RequestPhotoPayload {
  session_id: string;
  message: string;
}

export interface SessionUpdatePayload {
  session_id: string;
  status?: string;
  current_agent?: string;
  is_ai_handled?: boolean;
}
