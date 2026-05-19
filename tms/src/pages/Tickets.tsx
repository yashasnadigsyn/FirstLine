import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTickets } from "@/api/endpoints";
import { useSocket } from "@/hooks/useSocket";
import type { Ticket } from "@firstline/shared";
import {
  Ticket as TicketIcon,
  Filter,
  ArrowUpDown,
  AlertTriangle,
  Clock,
  ChevronDown,
} from "lucide-react";

type SortKey = "priority" | "created_at" | "status";
type SortDir = "asc" | "desc";

const priorityOrder: Record<string, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

const statusOrder: Record<string, number> = {
  open: 0,
  in_progress: 1,
  waiting: 2,
  resolved: 3,
  closed: 4,
};

const categoryLabels: Record<string, string> = {
  maintenance: "Maintenance",
  food_quality: "Food Quality",
  booking_issue: "Booking Issue",
  payment: "Payment",
  amenity: "Amenity",
  other: "Other",
};

const categoryColors: Record<string, string> = {
  maintenance: "bg-orange-100 text-orange-800",
  food_quality: "bg-green-100 text-green-800",
  booking_issue: "bg-blue-100 text-blue-800",
  payment: "bg-red-100 text-red-800",
  amenity: "bg-purple-100 text-purple-800",
  other: "bg-gray-100 text-gray-800",
};

export default function Tickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const { on, joinTmsRoom, isConnected } = useSocket();
  const navigate = useNavigate();

  const fetchTickets = useCallback(async () => {
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (categoryFilter) params.category = categoryFilter;
      const data = await getTickets(
        Object.keys(params).length > 0 ? params : undefined,
      );
      setTickets(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, categoryFilter]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  useEffect(() => {
    if (isConnected) {
      joinTmsRoom();
    }
  }, [isConnected, joinTmsRoom]);

  useEffect(() => {
    const unsubNew = on("TICKET_NEW", () => {
      fetchTickets();
    });
    const unsubUpdated = on("TICKET_UPDATED", () => {
      fetchTickets();
    });
    return () => {
      unsubNew();
      unsubUpdated();
    };
  }, [on, fetchTickets]);

  const sortedTickets = [...tickets].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortKey === "priority") {
      return (
        (priorityOrder[a.priority] ?? 99) -
        (priorityOrder[b.priority] ?? 99)
      ) * dir;
    }
    if (sortKey === "status") {
      return (
        (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
      ) * dir;
    }
    return (
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    ) * dir;
  });

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "priority" ? "asc" : "desc");
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">Loading tickets...</div>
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
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tickets</h1>
          <p className="text-sm text-muted-foreground">
            Manage escalated support tickets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <FilterDropdown
            label="Status"
            icon={<Clock className="h-3 w-3" />}
            value={statusFilter}
            options={[
              { label: "All Statuses", value: "" },
              { label: "Open", value: "open" },
              { label: "In Progress", value: "in_progress" },
              { label: "Waiting", value: "waiting" },
              { label: "Resolved", value: "resolved" },
              { label: "Closed", value: "closed" },
            ]}
            onChange={setStatusFilter}
          />
          <FilterDropdown
            label="Priority"
            icon={<AlertTriangle className="h-3 w-3" />}
            value={priorityFilter}
            options={[
              { label: "All Priorities", value: "" },
              { label: "Urgent", value: "urgent" },
              { label: "High", value: "high" },
              { label: "Normal", value: "normal" },
              { label: "Low", value: "low" },
            ]}
            onChange={setPriorityFilter}
          />
          <FilterDropdown
            label="Category"
            icon={<Filter className="h-3 w-3" />}
            value={categoryFilter}
            options={[
              { label: "All Categories", value: "" },
              { label: "Maintenance", value: "maintenance" },
              { label: "Food Quality", value: "food_quality" },
              { label: "Booking Issue", value: "booking_issue" },
              { label: "Payment", value: "payment" },
              { label: "Amenity", value: "amenity" },
              { label: "Other", value: "other" },
            ]}
            onChange={setCategoryFilter}
          />
        </div>
      </div>

      <div className="rounded-lg border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Subject
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Customer
              </th>
              <th
                className="px-4 py-3 text-left text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("priority")}
              >
                <span className="inline-flex items-center gap-1">
                  Priority
                  <ArrowUpDown className="h-3 w-3" />
                </span>
              </th>
              <th
                className="px-4 py-3 text-left text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("status")}
              >
                <span className="inline-flex items-center gap-1">
                  Status
                  <ArrowUpDown className="h-3 w-3" />
                </span>
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                Category
              </th>
              <th
                className="px-4 py-3 text-left text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("created_at")}
              >
                <span className="inline-flex items-center gap-1">
                  Created
                  <ArrowUpDown className="h-3 w-3" />
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedTickets.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  <TicketIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No tickets found</p>
                </td>
              </tr>
            ) : (
              sortedTickets.map((ticket) => (
                <TicketRow
                  key={ticket.id}
                  ticket={ticket}
                  onClick={() => navigate(`/tickets/${ticket.id}`)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TicketRow({
  ticket,
  onClick,
}: {
  ticket: Ticket;
  onClick: () => void;
}) {
  const isUrgent = ticket.priority === "urgent";
  const isHigh = ticket.priority === "high";

  return (
    <tr
      onClick={onClick}
      className={`border-b cursor-pointer transition-colors hover:bg-accent/50 ${
        isUrgent
          ? "bg-red-50 hover:bg-red-100"
          : isHigh
            ? "bg-orange-50 hover:bg-orange-100"
            : ""
      }`}
    >
      <td className="px-4 py-3">
        <div className="max-w-xs">
          <p
            className={`text-sm truncate ${
              isUrgent
                ? "font-bold text-red-700"
                : isHigh
                  ? "font-semibold text-orange-800"
                  : "font-medium"
            }`}
          >
            {ticket.subject}
          </p>
          {ticket.ai_summary && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {ticket.ai_summary}
            </p>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {ticket.customer_name || "Unknown"}
      </td>
      <td className="px-4 py-3">
        <PriorityBadge priority={ticket.priority} />
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={ticket.status} />
      </td>
      <td className="px-4 py-3">
        <CategoryBadge category={ticket.category} />
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {formatDate(ticket.created_at)}
      </td>
    </tr>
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
  const styles: Record<string, string> = {
    open: "bg-yellow-100 text-yellow-800 border-yellow-200",
    in_progress: "bg-blue-100 text-blue-800 border-blue-200",
    waiting: "bg-purple-100 text-purple-800 border-purple-200",
    resolved: "bg-green-100 text-green-800 border-green-200",
    closed: "bg-gray-100 text-gray-600 border-gray-200",
  };

  const labels: Record<string, string> = {
    open: "Open",
    in_progress: "In Progress",
    waiting: "Waiting",
    resolved: "Resolved",
    closed: "Closed",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
        styles[status] || "bg-gray-100 text-gray-600 border-gray-200"
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

function CategoryBadge({ category }: { category: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        categoryColors[category] || "bg-gray-100 text-gray-800"
      }`}
    >
      {categoryLabels[category] || category}
    </span>
  );
}

function FilterDropdown({
  label,
  icon,
  value,
  options,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  options: { label: string; value: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(!open)}
        className="gap-1"
      >
        {icon}
        {selected?.value ? selected.label : label}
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

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHrs = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffHrs < 1) return "Just now";
  if (diffHrs < 24) return `${diffHrs}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}