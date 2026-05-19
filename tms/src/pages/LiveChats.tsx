import { useEffect, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getChatSessions,
  getChatSession,
  type ChatSessionListResponse,
} from "@/api/endpoints";
import { useSocket } from "@/hooks/useSocket";
import type {
  ChatSession,
  ChatSessionDetailResponse,
  Message,
  AIMetadata,
} from "@firstline/shared";
import {
  MessageSquare,
  User,
  Bot,
  Filter,
  X,
  Clock,
  Eye,
  ChevronDown,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function getAttachmentUrl(url: string): string {
  if (url.startsWith("http")) return url;
  return `${API_BASE_URL}${url}`;
}

const agentLabels: Record<string, string> = {
  router: "Router",
  catalog: "Catalog Agent",
  resolution: "Resolution Agent",
  policy: "Policy Agent",
  db: "DB Agent",
  ticketing: "Ticketing Agent",
};

const agentColors: Record<string, string> = {
  router: "bg-purple-100 text-purple-800",
  catalog: "bg-blue-100 text-blue-800",
  resolution: "bg-orange-100 text-orange-800",
  policy: "bg-green-100 text-green-800",
  db: "bg-gray-100 text-gray-800",
  ticketing: "bg-red-100 text-red-800",
};

export default function LiveChats() {
  const [sessionsData, setSessionsData] =
    useState<ChatSessionListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [agentFilter, setAgentFilter] = useState<string>("");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [selectedSessionDetail, setSelectedSessionDetail] =
    useState<ChatSessionDetailResponse | null>(null);
  const [metadataMessage, setMetadataMessage] = useState<Message | null>(null);
  const { on, joinTmsRoom, isConnected } = useSocket();

  const fetchSessions = useCallback(async () => {
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      const data = await getChatSessions(params);
      setSessionsData(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 10000);
    return () => clearInterval(interval);
  }, [fetchSessions]);

  useEffect(() => {
    if (isConnected) {
      joinTmsRoom();
    }
  }, [isConnected, joinTmsRoom]);

  useEffect(() => {
    const unsubNew = on("CHAT_NEW_MESSAGE", () => {
      fetchSessions();
    });
    const unsubUpdate = on("CHAT_SESSION_UPDATE", () => {
      fetchSessions();
    });
    return () => {
      unsubNew();
      unsubUpdate();
    };
  }, [on, fetchSessions]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSelectedSessionDetail(null);
      return;
    }
    let cancelled = false;
    getChatSession(selectedSessionId).then((data) => {
      if (!cancelled) setSelectedSessionDetail(data);
    });
  }, [selectedSessionId]);

  const sessions = sessionsData?.sessions ?? [];
  const filteredSessions = agentFilter
    ? sessions.filter((s) => s.current_agent === agentFilter)
    : sessions;

  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    setMetadataMessage(null);
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">Loading live chats...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-destructive">{error}</div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <div className="flex-1 p-6 overflow-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Live Chats</h1>
            <p className="text-sm text-muted-foreground">
              Monitor active AI conversations in real-time
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusFilter
              value={statusFilter}
              onChange={setStatusFilter}
            />
            <AgentFilter value={agentFilter} onChange={setAgentFilter} />
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <MessageSquare className="h-12 w-12 mb-3 opacity-50" />
            <p>No chat sessions found</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredSessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                selected={selectedSessionId === session.id}
                onClick={() => handleSelectSession(session.id)}
              />
            ))}
          </div>
        )}
      </div>

      {selectedSessionId && (
        <ChatSlideOutPanel
          session={selectedSessionDetail}
          onClose={() => {
            setSelectedSessionId(null);
            setMetadataMessage(null);
          }}
          metadataMessage={metadataMessage}
          onMessageClick={(msg) =>
            setMetadataMessage(
              metadataMessage?.id === msg.id ? null : msg,
            )
          }
        />
      )}
    </div>
  );
}

function StatusFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = [
    { label: "All Statuses", value: "" },
    { label: "Active", value: "active" },
    { label: "Closed", value: "closed" },
  ];

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(!open)}
        className="gap-1"
      >
        <Filter className="h-3 w-3" />
        {value ? value.charAt(0).toUpperCase() + value.slice(1) : "Status"}
        <ChevronDown className="h-3 w-3" />
      </Button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-40 rounded-md border bg-popover shadow-md">
          {options.map((opt) => (
            <button
              key={opt.value}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-accent ${
                value === opt.value ? "font-medium" : ""
              }`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AgentFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = [
    { label: "All Agents", value: "" },
    { label: "Router", value: "router" },
    { label: "Catalog Agent", value: "catalog" },
    { label: "Resolution Agent", value: "resolution" },
    { label: "Policy Agent", value: "policy" },
    { label: "DB Agent", value: "db" },
    { label: "Ticketing Agent", value: "ticketing" },
  ];

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(!open)}
        className="gap-1"
      >
        <Bot className="h-3 w-3" />
        {value ? agentLabels[value] || value : "Agent"}
        <ChevronDown className="h-3 w-3" />
      </Button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-48 rounded-md border bg-popover shadow-md">
          {options.map((opt) => (
            <button
              key={opt.value}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-accent ${
                value === opt.value ? "font-medium" : ""
              }`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SessionRow({
  session,
  selected,
  onClick,
}: {
  session: ChatSession;
  selected: boolean;
  onClick: () => void;
}) {
  const agentKey = session.current_agent || "router";
  const agentLabel = agentLabels[agentKey] || agentKey;
  const agentColor = agentColors[agentKey] || "bg-gray-100 text-gray-800";

  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-lg border p-4 transition-colors hover:bg-accent/50 ${
        selected ? "border-primary bg-accent" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm truncate">
              {session.customer_name || "Anonymous"}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${agentColor}`}
            >
              {agentLabel}
            </span>
            {!session.is_ai_handled && (
              <Badge variant="outline" className="text-xs">
                <User className="h-3 w-3 mr-1" />
                Owner
              </Badge>
            )}
          </div>
          {session.last_message && (
            <p className="text-sm text-muted-foreground truncate">
              {session.last_message}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end shrink-0 gap-1">
          <div className="flex items-center gap-1">
            <Badge
              variant={
                session.status === "active" ? "normal" : ("outline" as const)
              }
              className="text-xs"
            >
              {session.status}
            </Badge>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatTime(session.updated_at)}
          </div>
          <span className="text-xs text-muted-foreground">
            {session.message_count} msg{session.message_count !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </button>
  );
}

function ChatSlideOutPanel({
  session,
  onClose,
  metadataMessage,
  onMessageClick,
}: {
  session: ChatSessionDetailResponse | null;
  onClose: () => void;
  metadataMessage: Message | null;
  onMessageClick: (msg: Message) => void;
}) {
  const [_loading, setLoading] = useState(!session);

  useEffect(() => {
    if (session) setLoading(false);
  }, [session]);

  if (!session) {
    return (
      <div className="w-[480px] border-l bg-card flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <span className="text-sm font-medium">Loading...</span>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <div className="animate-pulse">Loading conversation...</div>
        </div>
      </div>
    );
  }

  const messages = session.messages || [];

  return (
    <div className="w-[480px] border-l bg-card flex flex-col shrink-0">
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h3 className="font-semibold">
            {session.customer_name || "Anonymous"}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <Badge
              variant={session.status === "active" ? "normal" : "outline"}
              className="text-xs"
            >
              {session.status}
            </Badge>
            {session.current_agent && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                  agentColors[session.current_agent] || "bg-gray-100 text-gray-800"
                }`}
              >
                {agentLabels[session.current_agent] || session.current_agent}
              </span>
            )}
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            No messages yet
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id}>
              <MessageBubble
                message={msg}
                isHighlighted={metadataMessage?.id === msg.id}
                onClick={() => onMessageClick(msg)}
              />
            </div>
          ))
        )}
      </div>

      {metadataMessage && (
        <AIMetadataPanel metadata={metadataMessage.ai_metadata} />
      )}
    </div>
  );
}

function MessageBubble({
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
  const isAI = message.sender_type === "ai";
  const hasMetadata = message.ai_metadata !== null;

  return (
    <div
      className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}
    >
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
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
          {isAI && <Bot className="h-3 w-3" />}
          <span className="text-xs font-medium opacity-70">
            {message.sender_name ||
              (isCustomer
                ? "Customer"
                : isOwner
                  ? "Owner"
                  : "FirstLine AI")}
          </span>
          {hasMetadata && (
            <Eye className="h-3 w-3 opacity-50" />
          )}
        </div>
        <p className="whitespace-pre-wrap">{message.content}</p>
        {message.attachments && message.attachments.length > 0 && (
          <div className="mt-2 space-y-1">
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
                  className="block text-xs underline opacity-80"
                >
                  📎 {att.filename}
                </a>
              )
            ))}
          </div>
        )}
        <div className="text-xs opacity-50 mt-1">
          {new Date(message.created_at).toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}

function AIMetadataPanel({ metadata }: { metadata: AIMetadata | null }) {
  if (!metadata) return null;

  return (
    <div className="border-t bg-muted/50 p-4">
      <div className="flex items-center gap-2 mb-2">
        <Bot className="h-4 w-4" />
        <span className="text-sm font-semibold">AI Metadata</span>
      </div>
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="text-xs text-muted-foreground">Agent</span>
            <p className="text-sm font-medium">{metadata.agent}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Intent</span>
            <p className="text-sm font-medium">{metadata.intent}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">Confidence</span>
            <p className="text-sm font-medium">
              {(metadata.confidence * 100).toFixed(1)}%
            </p>
          </div>
        </div>
        <div>
          <span className="text-xs text-muted-foreground">Reasoning</span>
          <p className="text-sm mt-0.5">{metadata.reasoning}</p>
        </div>
      </div>
    </div>
  );
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHrs = Math.floor(diffMs / 3600000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return date.toLocaleDateString();
}