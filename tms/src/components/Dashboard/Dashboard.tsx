import { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  getDashboardStats,
  type DashboardStats,
} from "@/api/endpoints";
import { useSocket } from "@/hooks/useSocket";
import {
  AlertCircle,
  Clock,
  MessageSquare,
  Ticket,
  TrendingUp,
  AlertTriangle,
  User,
} from "lucide-react";
import type { Ticket as TicketType } from "@firstline/shared";

const priorityVariant = (p: string) => {
  switch (p) {
    case "urgent":
      return "urgent" as const;
    case "high":
      return "high" as const;
    case "normal":
      return "normal" as const;
    case "low":
      return "low" as const;
    default:
      return "default" as const;
  }
};

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { on, joinTmsRoom, isConnected } = useSocket();

  const fetchStats = useCallback(async () => {
    try {
      const data = await getDashboardStats();
      setStats(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  useEffect(() => {
    if (isConnected) {
      joinTmsRoom();
    }
  }, [isConnected, joinTmsRoom]);

  useEffect(() => {
    const unsubscribeNew = on("TICKET_NEW", () => {
      fetchStats();
    });
    const unsubscribeUpdated = on("TICKET_UPDATED", () => {
      fetchStats();
    });
    const unsubscribeMessage = on("CHAT_NEW_MESSAGE", () => {
      fetchStats();
    });
    return () => {
      unsubscribeNew();
      unsubscribeUpdated();
      unsubscribeMessage();
    };
  }, [on, fetchStats]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">Loading dashboard...</div>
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

  if (!stats) return null;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of your support operations
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
            <Ticket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.open_tickets}</div>
            <p className="text-xs text-muted-foreground">
              {stats.total_tickets_today} total today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Avg Resolution Time
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.avg_resolution_time_hours !== null
                ? `${stats.avg_resolution_time_hours.toFixed(1)}h`
                : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.resolved_tickets_today} resolved today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Active Chats
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.active_chat_sessions}
            </div>
            <p className="text-xs text-muted-foreground">AI-handled sessions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Resolution Rate
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.total_tickets_today > 0
                ? `${Math.round((stats.resolved_tickets_today / stats.total_tickets_today) * 100)}%`
                : "N/A"}
            </div>
            <p className="text-xs text-muted-foreground">Today</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tickets by Priority</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.urgent_tickets > 0 && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    <span className="text-sm">Urgent</span>
                  </div>
                  <Badge variant="urgent">{stats.urgent_tickets}</Badge>
                </div>
              )}
              {stats.high_tickets > 0 && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-orange-500" />
                    <span className="text-sm">High</span>
                  </div>
                  <Badge variant="high">{stats.high_tickets}</Badge>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-blue-500" />
                  <span className="text-sm">Normal</span>
                </div>
                <Badge variant="normal">{stats.normal_tickets}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-gray-400" />
                  <span className="text-sm">Low</span>
                </div>
                <Badge variant="low">{stats.low_tickets}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {stats.recent_messages.length === 0 &&
              stats.recent_tickets.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No recent activity
                </p>
              ) : (
                <>
                  {stats.recent_tickets.slice(0, 3).map((ticket: TicketType) => (
                    <div
                      key={ticket.id}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Ticket className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="text-sm truncate">
                          {ticket.subject}
                        </span>
                      </div>
                      <Badge variant={priorityVariant(ticket.priority)}>
                        {ticket.priority}
                      </Badge>
                    </div>
                  ))}
                  {stats.recent_tickets.length > 0 &&
                    stats.recent_messages.length > 0 && <Separator />}
                  {stats.recent_messages.slice(0, 3).map((msg) => (
                    <div
                      key={msg.id}
                      className="flex items-center gap-2 min-w-0"
                    >
                      <User className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="text-sm truncate">{msg.content}</span>
                      <span className="text-xs text-muted-foreground ml-auto shrink-0">
                        {msg.sender_type}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
