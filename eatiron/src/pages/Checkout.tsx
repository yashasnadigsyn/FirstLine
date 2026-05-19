import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookingStore } from '../hooks/useBooking';
import { useAuth } from '../hooks/useAuth';
import { createBooking } from '../api/endpoints';

export default function Checkout() {
  const navigate = useNavigate();
  const { selection, clearSelection, total } = useBookingStore();
  const { customerId, isLoggedIn } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!selection) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl font-bold mb-4">Checkout</h1>
        <p className="text-gray-500 mb-6">No room selected.</p>
      </div>
    );
  }

  const { room, checkInDate } = selection;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn || !customerId) {
      setError('Please login before confirming a booking.');
      return;
    }
    if (!checkInDate) {
      setError('Please select a check-in date.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const booking = await createBooking({
        customer_id: customerId,
        room_type_id: room.id,
        check_in_date: checkInDate,
        monthly_rent: room.monthly_rent,
        security_deposit: room.security_deposit,
      });
      clearSelection();
      navigate(`/booking-confirmed/${booking.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-8">Checkout</h1>

      {!isLoggedIn && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-lg mb-6">
          Please <a href="/login" className="underline font-bold">login</a> to confirm a booking.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="font-bold text-lg">Tenant Details</h2>

          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="Your name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="+91 9876543210"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Check-in Date</label>
            <input
              type="date"
              value={checkInDate}
              readOnly
              className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-100 text-gray-600"
            />
          </div>

          {error && <div className="text-red-600 text-sm">{error}</div>}

          <button
            type="submit"
            disabled={submitting || !isLoggedIn}
            className="w-full bg-amber-500 text-iron-900 py-3 rounded-lg text-lg font-bold hover:bg-amber-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Confirming...' : `Confirm Booking — ₹${total().toLocaleString()}`}
          </button>
        </form>

        <div>
          <h2 className="font-bold text-lg mb-4">Booking Summary</h2>
          <div className="bg-white rounded-lg shadow p-4 space-y-3">
            <div className="text-sm">
              <p className="font-medium">{room.name}</p>
              <p className="text-gray-500">{room.property_name}</p>
            </div>
            <div className="border-t pt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Monthly Rent</span>
                <span>₹{room.monthly_rent.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Security Deposit</span>
                <span>₹{room.security_deposit.toLocaleString()}</span>
              </div>
            </div>
            <div className="border-t pt-3 flex justify-between font-bold text-lg">
              <span>Total</span>
              <span className="text-amber-600">₹{total().toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
