import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import {
  getTicket,
  getChatSession,
  getCustomer,
  getCustomerBookings,
  getBooking,
  updateTicket,
  replyToTicket,
} from "@/api/endpoints";
import { useSocket } from "@/hooks/useSocket";
import type {
  Ticket,
  ChatSessionDetailResponse,
  Customer,
  Booking,
  Message,
  AIMetadata,
} from "@firstline/shared";
import {
  ArrowLeft,
  User,
  Bot,
  Eye,
  Send,
  Hand,
  RotateCcw,
  CheckCircle,
  AlertTriangle,
  Wrench,
  RefreshCw,
  XCircle,
  ChevronUp,
  Home,
  Phone,
  Mail,
  FileText,
  Sparkles,
  MessageSquare,
  CreditCard,
  Bed,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function getAttachmentUrl(url: string): string {
  if (url.startsWith("http")) return url;
  return `${API_BASE_URL}${url}`;
}

const categoryLabels: Record<string, string> = {
  maintenance: "Maintenance",
  food_quality: "Food Quality",
  booking_issue: "Booking Issue",
  payment: "Payment",
  amenity: "Amenity",
  other: "Other",
};

const statusStyles: Record<string, string> = {
  open: "bg-yellow-100 text-yellow-800 border-yellow-200",
  in_progress: "bg-blue-100 text-blue-800 border-blue-200",
  waiting: "bg-purple-100 text-purple-800 border-purple-200",
  resolved: "bg-green-100 text-green-800 border-green-200",
  closed: "bg-gray-100 text-gray-600 border-gray-200",
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In Progress",
  waiting: "Waiting",
  resolved: "Resolved",
  closed: "Closed",
};

interface BookingDetail extends Booking {
  room_type?: {
    name: string;
    property_name?: string;
    property_address?: string;
  };
}

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { on, emit, joinTmsRoom, isConnected } = useSocket();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [sessionDetail, setSessionDetail] =
    useState<ChatSessionDetailResponse | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingDetail, setBookingDetail] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownerMessage, setOwnerMessage] = useState("");
  const [isOwnerActive, setIsOwnerActive] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [metadataMessage, setMetadataMessage] = useState<Message | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchTicketData = useCallback(async () => {
    if (!id) return;
    try {
      const ticketData = await getTicket(id);
      setTicket(ticketData);
      setError(null);

      if (ticketData.session_id) {
        try {
          const session = await getChatSession(ticketData.session_id);
          setSessionDetail(session);
          setIsOwnerActive(!session.is_ai_handled);
        } catch {
          setSessionDetail(null);
        }
      }

      if (ticketData.customer_id) {
        try {
          const cust = await getCustomer(ticketData.customer_id);
          setCustomer(cust);
        } catch {
          setCustomer(null);
        }
        try {
          const bookingList = await getCustomerBookings(ticketData.customer_id);
          setBookings(bookingList);
        } catch {
          setBookings([]);
        }
      }

      if (ticketData.booking_id) {
        try {
          const detail = await getBooking(ticketData.booking_id);
          setBookingDetail(detail as BookingDetail);
        } catch {
          setBookingDetail(null);
        }
      } else {
        setBookingDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ticket");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTicketData();
  }, [fetchTicketData]);

  useEffect(() => {
    if (isConnected) joinTmsRoom();
  }, [isConnected, joinTmsRoom]);

  useEffect(() => {
    const unsubTicketUpdated = on("TICKET_UPDATED", (data: unknown) => {
      const payload = data as { id?: string };
      if (payload?.id === id) fetchTicketData();
    });
    const unsubNewMessage = on("CHAT_NEW_MESSAGE", (data: unknown) => {
      const payload = data as { session_id?: string };
      if (payload?.session_id === ticket?.session_id) {
        fetchTicketData();
      }
    });
    const unsubSessionUpdate = on("CHAT_SESSION_UPDATE", (data: unknown) => {
      const payload = data as {
        session_id?: string;
        is_ai_handled?: boolean;
      };
      if (payload?.session_id === ticket?.session_id) {
        if (payload.is_ai_handled !== undefined) {
          setIsOwnerActive(!payload.is_ai_handled);
        }
        fetchTicketData();
      }
    });
    return () => {
      unsubTicketUpdated();
      unsubNewMessage();
      unsubSessionUpdate();
    };
  }, [on, fetchTicketData, ticket?.session_id, id]);

  useEffect(() => {
    scrollToBottom();
  }, [sessionDetail?.messages?.length]);

  const handleTakeOver = () => {
    if (!ticket?.session_id) return;
    emit("CHAT_OWNER_TAKEOVER", {
      session_id: ticket.session_id,
      customer_id: ticket.customer_id,
    });
    setIsOwnerActive(true);
    if (ticket.status === "open") {
      updateTicket(ticket.id, { status: "in_progress" }).then(fetchTicketData);
    }
  };

  const handleReturnToAI = () => {
    if (!ticket?.session_id) return;
    emit("CHAT_RETURN_TO_AI", { session_id: ticket.session_id });
    setIsOwnerActive(false);
  };

  const handleSendOwnerMessage = async () => {
    if (!ownerMessage.trim() || !ticket?.session_id || sendingMessage) return;
    setSendingMessage(true);
    try {
      emit("CHAT_OWNER_MESSAGE", {
        session_id: ticket.session_id,
        content: ownerMessage.trim(),
        customer_id: ticket.customer_id,
      });
      await replyToTicket(ticket.id, {
        content: ownerMessage.trim(),
      });
      setOwnerMessage("");
      setTimeout(fetchTicketData, 500);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleQuickAction = async (
    action: string,
    updateData: Partial<Pick<Ticket, "status" | "priority" | "resolution" | "owner_notes">>,
    messageContent: string,
  ) => {
    if (!ticket || actionLoading) return;
    setActionLoading(action);
    try {
      await updateTicket(ticket.id, updateData);
      if (ticket.session_id && messageContent) {
        emit("CHAT_OWNER_MESSAGE", {
          session_id: ticket.session_id,
          content: messageContent,
          customer_id: ticket.customer_id,
        });
        await replyToTicket(ticket.id, { content: messageContent });
      }
      fetchTicketData();
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">Loading ticket...</div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-destructive">{error || "Ticket not found"}</div>
      </div>
    );
  }

  const messages = sessionDetail?.messages || [];
  const relatedBooking = bookingDetail;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b bg-card">
        <div className="flex items-center gap-4 p-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/tickets")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-bold tracking-tight truncate">
                {ticket.subject}
              </h1>
              <PriorityBadge priority={ticket.priority} />
              <StatusBadge status={ticket.status} />
              <Badge variant="outline" className="text-xs shrink-0">
                {categoryLabels[ticket.category] || ticket.category}
              </Badge>
            </div>
            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {ticket.customer_name || "Unknown"}
              </span>
              {relatedBooking && (
                <span className="flex items-center gap-1">
                  <Home className="h-3 w-3" />
                  {relatedBooking.booking_number}
                </span>
              )}
              <span className="flex items-center gap-1">
                <ClockIcon className="h-3 w-3" />
                {formatDateTime(ticket.created_at)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!isOwnerActive ? (
              <Button onClick={handleTakeOver} className="gap-1.5">
                <Hand className="h-4 w-4" />
                Take Over
              </Button>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
                  <User className="h-3 w-3" />
                  You are chatting
                </span>
                <Button
                  variant="outline"
                  onClick={handleReturnToAI}
                  className="gap-1.5"
                >
                  <RotateCcw className="h-4 w-4" />
                  Return to AI
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 flex flex-col border-r">
          <div className="flex-1 overflow-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="h-12 w-12 mb-3 opacity-50" />
                <p>No conversation messages</p>
                <p className="text-xs mt-1">
                  Take over to start chatting with the customer
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <TicketMessageBubble
                  key={msg.id}
                  message={msg}
                  isHighlighted={metadataMessage?.id === msg.id}
                  onClick={() =>
                    setMetadataMessage(
                      metadataMessage?.id === msg.id ? null : msg,
                    )
                  }
                />
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {metadataMessage && (
            <AIMetadataBar metadata={metadataMessage.ai_metadata} />
          )}

          {isOwnerActive && (
            <div className="border-t p-3 bg-card">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ownerMessage}
                  onChange={(e) => setOwnerMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendOwnerMessage();
                    }
                  }}
                  placeholder="Type a reply to the customer..."
                  className="flex-1 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={sendingMessage}
                />
                <Button
                  onClick={handleSendOwnerMessage}
                  disabled={!ownerMessage.trim() || sendingMessage}
                  size="icon"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {!isOwnerActive && (
            <div className="border-t p-3 bg-muted/30 text-center text-sm text-muted-foreground">
              AI is handling this conversation. Click "Take Over" to chat
              directly.
            </div>
          )}
        </div>

        <div className="w-[340px] shrink-0 overflow-auto bg-card">
          <div className="p-4 space-y-4">
            <InfoCard title="Customer Info" icon={<User className="h-4 w-4" />}>
              {customer ? (
                <div className="space-y-2 text-sm">
                  <div className="font-medium">{customer.name}</div>
                  {customer.email && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-3 w-3" />
                      {customer.email}
                    </div>
                  )}
                  {customer.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      {customer.phone}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  Customer info not available
                </div>
              )}
            </InfoCard>

            <InfoCard
              title="Booking Details"
              icon={<Home className="h-4 w-4" />}
            >
              {relatedBooking ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Booking</span>
                    <span className="font-medium">
                      {relatedBooking.booking_number}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status</span>
                    <span>{relatedBooking.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-medium">
                      ₹{Number(relatedBooking.total).toFixed(2)}
                    </span>
                  </div>
                  {relatedBooking.room_type && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Room</span>
                        <span className="font-medium">
                          {relatedBooking.room_type.name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Property</span>
                        <span>{relatedBooking.room_type.property_name}</span>
                      </div>
                      {relatedBooking.room_type.property_address && (
                        <div className="text-muted-foreground text-xs">
                          {relatedBooking.room_type.property_address}
                        </div>
                      )}
                    </>
                  )}
                  {relatedBooking.monthly_rent !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Monthly Rent</span>
                      <span>₹{Number(relatedBooking.monthly_rent).toFixed(2)}</span>
                    </div>
                  )}
                  {relatedBooking.check_in_date && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Check-in</span>
                      <span>{new Date(relatedBooking.check_in_date).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>
              ) : bookings.length > 0 ? (
                <div className="space-y-2 text-sm">
                  <div className="text-muted-foreground text-xs mb-2">
                    No booking linked to this ticket. Recent bookings:
                  </div>
                  {bookings.slice(0, 3).map((booking) => (
                    <div
                      key={booking.id}
                      className="flex justify-between items-center"
                    >
                      <span className="font-medium text-xs">
                        {booking.booking_number}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ₹{Number(booking.total).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  No booking information
                </div>
              )}
            </InfoCard>

            {ticket.ai_summary && (
              <InfoCard
                title="AI Summary"
                icon={<Sparkles className="h-4 w-4" />}
              >
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.ai_summary}
                </p>
              </InfoCard>
            )}

            {ticket.suggested_resolution && (
              <InfoCard
                title="Suggested Resolution"
                icon={<FileText className="h-4 w-4" />}
              >
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.suggested_resolution}
                </p>
              </InfoCard>
            )}

            {ticket.description && (
              <InfoCard
                title="Description"
                icon={<FileText className="h-4 w-4" />}
              >
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </InfoCard>
            )}

            <InfoCard
              title="Quick Actions"
              icon={<AlertTriangle className="h-4 w-4" />}
            >
              <div className="space-y-2">
                <QuickActionButton
                  label="Schedule Maintenance"
                  icon={<Wrench className="h-4 w-4" />}
                  loading={actionLoading === "schedule_maintenance"}
                  disabled={ticket.status === "resolved" || ticket.status === "closed"}
                  onClick={() =>
                    handleQuickAction(
                      "schedule_maintenance",
                      {
                        status: "resolved",
                        resolution: "Maintenance scheduled by owner",
                        owner_notes: "Scheduled maintenance via quick action",
                      },
                      "We have scheduled maintenance for your issue. Our facility manager will attend to it within 24 hours. Thank you for your patience!",
                    )
                  }
                />
                <QuickActionButton
                  label="Escalate to Manager"
                  icon={<ChevronUp className="h-4 w-4" />}
                  loading={actionLoading === "escalate_manager"}
                  disabled={ticket.status === "resolved" || ticket.status === "closed"}
                  onClick={() =>
                    handleQuickAction(
                      "escalate_manager",
                      {
                        status: "in_progress",
                        priority: "high" as Ticket["priority"],
                        owner_notes: "Escalated to manager via quick action",
                      },
                      "Your issue has been escalated to the facility manager. They will contact you shortly to resolve this matter.",
                    )
                  }
                />
                <QuickActionButton
                  label="Waive Late Fee"
                  icon={<CreditCard className="h-4 w-4" />}
                  loading={actionLoading === "waive_late_fee"}
                  disabled={ticket.status === "resolved" || ticket.status === "closed"}
                  onClick={() =>
                    handleQuickAction(
                      "waive_late_fee",
                      {
                        status: "resolved",
                        resolution: "Late fee waived by owner",
                        owner_notes: "Waived late fee via quick action",
                      },
                      "We have waived the late fee on your account. Please ensure future payments are made on time to avoid additional charges. Thank you!",
                    )
                  }
                />
                <QuickActionButton
                  label="Offer Room Change"
                  icon={<Bed className="h-4 w-4" />}
                  loading={actionLoading === "offer_room_change"}
                  disabled={ticket.status === "resolved" || ticket.status === "closed"}
                  onClick={() =>
                    handleQuickAction(
                      "offer_room_change",
                      {
                        status: "in_progress",
                        owner_notes: "Offered room change via quick action",
                      },
                      "We apologize for the inconvenience. We can offer you a room change to a similar or upgraded room. Please let us know if you would like to proceed.",
                    )
                  }
                />
                <QuickActionButton
                  label="Close Ticket"
                  icon={<XCircle className="h-4 w-4" />}
                  loading={actionLoading === "close_ticket"}
                  disabled={ticket.status === "closed"}
                  onClick={() =>
                    handleQuickAction(
                      "close_ticket",
                      {
                        status: "closed",
                        owner_notes: "Closed via quick action",
                      },
                      "Your issue has been marked as resolved. If you need any further assistance, feel free to reach out. Thank you!",
                    )
                  }
                />
                <QuickActionButton
                  label="Escalate"
                  icon={<ChevronUp className="h-4 w-4" />}
                  loading={actionLoading === "escalate"}
                  disabled={ticket.priority === "urgent"}
                  variant="destructive"
                  onClick={() => {
                    const nextPriority =
                      ticket.priority === "normal"
                        ? "high"
                        : ticket.priority === "low"
                          ? "normal"
                          : ticket.priority === "high"
                            ? "urgent"
                            : "urgent";
                    handleQuickAction(
                      "escalate",
                      {
                        priority: nextPriority as Ticket["priority"],
                        owner_notes: `Escalated from ${ticket.priority} to ${nextPriority}`,
                      },
                      "",
                    );
                  }}
                />
              </div>
            </InfoCard>

            {ticket.owner_notes && (
              <InfoCard
                title="Owner Notes"
                icon={<FileText className="h-4 w-4" />}
              >
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.owner_notes}
                </p>
              </InfoCard>
            )}

            {ticket.resolution && (
              <InfoCard
                title="Resolution"
                icon={<CheckCircle className="h-4 w-4" />}
              >
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.resolution}
                </p>
              </InfoCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const variant =
    priority === "urgent"
      ? "urgent"
      : priority === "high"
        ? "high"
        : priority === "normal"
          ? "normal"
          : priority === "low"
            ? "low"
            : "default";

  return (
    <Badge variant={variant} className="uppercase text-xs font-bold">
      {priority}
    </Badge>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
        statusStyles[status] || "bg-gray-100 text-gray-600 border-gray-200"
      }`}
    >
      {statusLabels[status] || status}
    </span>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function TicketMessageBubble({
  message,
  isHighlighted,
  onClick,
}: {
  message: Message;
  isHighlighted: boolean;
  onClick: () => void;
}) {
  const isCustomer = message.sender_type === "customer";
  const isOwner = message.sender_type === "owner";
  const isSystem = message.sender_type === "system";
  const hasMetadata = message.ai_metadata !== null;

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <div className="rounded-full bg-muted px-4 py-1 text-xs text-muted-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
          isCustomer
            ? "bg-accent"
            : isOwner
              ? "bg-blue-100 text-blue-900"
              : "bg-primary text-primary-foreground"
        } ${isHighlighted ? "ring-2 ring-primary" : ""} ${
          hasMetadata ? "cursor-pointer" : ""
        }`}
        onClick={hasMetadata ? onClick : undefined}
      >
        <div className="flex items-center gap-1.5 mb-0.5">
          {isCustomer && <User className="h-3 w-3" />}
          {!isCustomer && !isOwner && <Bot className="h-3 w-3" />}
          <span className="text-xs font-medium opacity-70">
            {message.sender_name ||
              (isCustomer
                ? "Customer"
                : isOwner
                  ? "Owner"
                  : "FirstLine AI")}
          </span>
          {hasMetadata && <Eye className="h-3 w-3 opacity-50" />}
        </div>
        {message.content_type === "image" &&
        message.attachments &&
        message.attachments.length > 0 ? (
          <div>
            {message.attachments.map((att, i) => (
              att.type?.startsWith("image/") ? (
                <a key={i} href={getAttachmentUrl(att.url)} target="_blank" rel="noopener noreferrer">
                  <img src={getAttachmentUrl(att.url)} alt={att.filename} className="max-w-[200px] rounded-lg my-1 cursor-pointer" />
                </a>
              ) : (
                <a
                  key={i}
                  href={getAttachmentUrl(att.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs underline opacity-80 mb-1"
                >
                  📎 {att.filename}
                </a>
              )
            ))}
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        ) : (
          <p className="whitespace-pre-wrap">{message.content}</p>
        )}
        <div className="text-xs opacity-50 mt-1">
          {new Date(message.created_at).toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}

function AIMetadataBar({ metadata }: { metadata: AIMetadata | null }) {
  if (!metadata) return null;

  return (
    <div className="border-t bg-muted/50 p-3">
      <div className="flex items-center gap-2 mb-1.5">
        <Bot className="h-3.5 w-3.5" />
        <span className="text-xs font-semibold">AI Trace</span>
      </div>
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-muted-foreground">Agent</span>
          <p className="font-medium">{metadata.agent}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Intent</span>
          <p className="font-medium">{metadata.intent}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Confidence</span>
          <p className="font-medium">
            {(metadata.confidence * 100).toFixed(1)}%
          </p>
        </div>
      </div>
      <div className="mt-1.5 text-xs">
        <span className="text-muted-foreground">Reasoning: </span>
        <span>{metadata.reasoning}</span>
      </div>
    </div>
  );
}

function InfoCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">{children}</CardContent>
    </Card>
  );
}

function QuickActionButton({
  label,
  icon,
  loading,
  disabled,
  variant = "outline",
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  loading: boolean;
  disabled?: boolean;
  variant?: "outline" | "destructive" | "default";
  onClick: () => void;
}) {
  return (
    <Button
      variant={variant}
      size="sm"
      className="w-full justify-start gap-2"
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? (
        <RefreshCw className="h-4 w-4 animate-spin" />
      ) : (
        icon
      )}
      {label}
    </Button>
  );
}

function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
