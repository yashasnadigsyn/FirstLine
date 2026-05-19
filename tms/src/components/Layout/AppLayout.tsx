import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  MessageSquare,
  Ticket,
  BookOpen,
  Settings,
  Activity,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useSocket } from "@/hooks/useSocket";
import { useEffect, useRef } from "react";
import type { Ticket as TicketType } from "@firstline/shared";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/live-chats", label: "Live Chats", icon: MessageSquare },
  { to: "/tickets", label: "Tickets", icon: Ticket },
  { to: "/analytics", label: "Analytics", icon: Activity },
  { to: "/knowledge", label: "Knowledge Base", icon: BookOpen },
  { to: "/settings", label: "Settings", icon: Settings },
];

async function sendNativeNotification(
  title: string,
  body: string,
) {
  try {
    const { isPermissionGranted, requestPermission } = await import(
      "@tauri-apps/plugin-notification"
    );
    let permitted = await isPermissionGranted();
    if (!permitted) {
      const permission = await requestPermission();
      permitted = permission === "granted";
    }
    if (permitted) {
      const { sendNotification } = await import(
        "@tauri-apps/plugin-notification"
      );
      sendNotification({
        title,
        body,
      });
    }
  } catch {
    console.warn("Tauri notification not available");
  }
}

function playNotificationSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.type = "sine";
    gain.gain.value = 0.3;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Audio not available
  }
}

export default function AppLayout() {
  const { on, joinTmsRoom, isConnected } = useSocket();
  const navigate = useNavigate();
  const pendingTicketRef = useRef<string | null>(null);

  useEffect(() => {
    if (isConnected) {
      joinTmsRoom();
    }
  }, [isConnected, joinTmsRoom]);

  useEffect(() => {
    const unsub = on("TICKET_NEW", (payload: unknown) => {
      const ticket = payload as TicketType | null;
      if (!ticket) return;

      const priority = ticket.priority;
      if (priority === "urgent" || priority === "high") {
        pendingTicketRef.current = ticket.id;

        const title =
          priority === "urgent"
            ? "URGENT Ticket"
            : "High Priority Ticket";
        const body =
          ticket.subject || ticket.description?.slice(0, 100) || "New ticket requires attention";

        sendNativeNotification(title, body);

        if (priority === "urgent") {
          playNotificationSound();
        }
      }
    });
    return unsub;
  }, [on]);

  useEffect(() => {
    const onFocus = async () => {
      const ticketId = pendingTicketRef.current;
      if (ticketId) {
        pendingTicketRef.current = null;
        try {
          const { getCurrentWindow } = await import("@tauri-apps/api/window");
          const appWindow = getCurrentWindow();
          if (await appWindow.isVisible()) {
            navigate(`/tickets/${ticketId}`);
          }
        } catch {
          navigate(`/tickets/${ticketId}`);
        }
      }
    };

    window.addEventListener("focus", onFocus);

    let unlistenTauri: (() => void) | undefined;
    (async () => {
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const appWindow = getCurrentWindow();
        unlistenTauri = await appWindow.onFocusChanged(({ payload }) => {
          if (payload) {
            const ticketId = pendingTicketRef.current;
            if (ticketId) {
              pendingTicketRef.current = null;
              navigate(`/tickets/${ticketId}`);
            }
          }
        });
      } catch {
        // Tauri window API not available (dev browser mode)
      }
    })();

    return () => {
      window.removeEventListener("focus", onFocus);
      if (unlistenTauri) unlistenTauri();
    };
  }, [navigate]);

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-60 flex-col bg-sidebar text-sidebar-foreground">
        <div className="flex h-14 items-center px-4">
          <Activity className="mr-2 h-5 w-5 text-primary" />
          <span className="text-lg font-bold tracking-tight">FirstLine TMS</span>
        </div>
        <Separator className="bg-sidebar-accent" />
        <nav className="flex-1 space-y-1 px-2 py-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <Separator className="bg-sidebar-accent" />
        <div className="px-4 py-3 text-xs text-sidebar-foreground/50">
          StayNest Demo
        </div>
      </aside>
      <main className="flex-1 overflow-auto bg-background">
        <Outlet />
      </main>
    </div>
  );
}
