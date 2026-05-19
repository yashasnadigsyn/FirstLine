import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { ChatWidget } from '@firstline/chat-widget';
import { useAuth } from '../hooks/useAuth';

const API_URL = import.meta.env.VITE_API_URL || '';

export default function Layout() {
  const { customerId, customerName } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-iron-50 text-iron-900">
      <Navbar />
      <main className="flex-grow">
        <Outlet />
      </main>
      <Footer />
      <ChatWidget
        customerId={customerId}
        customerName={customerName}
        apiBaseUrl={API_URL}
        socketUrl={API_URL || undefined}
      />
    </div>
  );
}