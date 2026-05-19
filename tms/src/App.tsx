import { BrowserRouter, Routes, Route } from "react-router-dom";
import AppLayout from "@/components/Layout/AppLayout";
import Dashboard from "@/components/Dashboard/Dashboard";
import LiveChats from "@/pages/LiveChats";
import Tickets from "@/pages/Tickets";
import TicketDetail from "@/pages/TicketDetail";
import Analytics from "@/pages/Analytics";
import Knowledge from "@/pages/Knowledge";
import Settings from "@/pages/Settings";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/live-chats" element={<LiveChats />} />
          <Route path="/tickets" element={<Tickets />} />
          <Route path="/tickets/:id" element={<TicketDetail />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/knowledge" element={<Knowledge />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
