export interface ChatWidgetProps {
  apiBaseUrl?: string;
  socketUrl?: string;
  customerId?: string | null;
  customerName?: string | null;
}

export interface WidgetMessage {
  id: string;
  session_id: string;
  sender_type: 'customer' | 'ai' | 'owner' | 'system';
  sender_name: string | null;
  content: string;
  content_type: string;
  attachments?: { url: string; type: string; filename: string }[] | null;
  ai_metadata?: { agent: string; intent: string; confidence: number; reasoning: string } | null;
  is_internal: boolean;
  created_at: string;
}

export interface WidgetSession {
  id: string;
  customer_id: string | null;
  channel: string;
  status: string;
  current_agent: string | null;
  is_ai_handled: boolean;
  created_at: string;
  updated_at: string;
}