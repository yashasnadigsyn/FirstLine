import { useParams, Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getBooking, getRoom } from '../api/endpoints';
import type { Booking, RoomType } from '@firstline/shared';

const STATUS_COLORS: Record<string, string> = {
  confirmed: 'bg-green-100 text-green-700',
  active: 'bg-blue-100 text-blue-700',
  completed: 'bg-gray-100 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
};

export default function BookingConfirmation() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [room, setRoom] = useState<RoomType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    getBooking(bookingId)
      .then(async (b) => {
        setBooking(b);
        try {
          const r = await getRoom(b.room_type_id);
          setRoom(r);
        } catch {
          // room fetch failed, ignore
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [bookingId]);

  if (loading) return <div className="max-w-3xl mx-auto px-4 py-16 text-center">Loading booking details...</div>;
  if (error || !booking) return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-red-600">{error || 'Booking not found'}</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
      <div className="bg-white rounded-lg shadow-lg p-8">
        <div className="text-5xl mb-4">✅</div>
        <h1 className="text-3xl font-bold mb-2">Booking Confirmed!</h1>
        <p className="text-gray-500 mb-6">Thank you for choosing StayNest.</p>

        <div className="bg-amber-50 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-600">Booking Number</p>
          <p className="text-2xl font-bold text-amber-600">{booking.booking_number}</p>
        </div>

        {room && (
          <div className="text-left mb-6">
            <h2 className="font-bold text-lg mb-3">Room Details</h2>
            <div className="bg-iron-50 rounded-lg p-4 space-y-2 text-sm">
              <p><span className="font-medium">Room:</span> {room.name}</p>
              <p><span className="font-medium">Property:</span> {room.property_name}</p>
              {room.property_address && (
                <p><span className="font-medium">Address:</span> {room.property_address}</p>
              )}
            </div>
          </div>
        )}

        <div className="text-left mb-6">
          <h2 className="font-bold text-lg mb-3">Payment Details</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Monthly Rent</span>
              <span>₹{booking.monthly_rent.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Security Deposit</span>
              <span>₹{booking.security_deposit.toLocaleString()}</span>
            </div>
            <div className="border-t pt-2 flex justify-between font-bold text-lg">
              <span>Total Paid</span>
              <span className="text-amber-600">₹{Number(booking.total).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="text-left mb-6">
          <h2 className="font-bold text-lg mb-3">Dates</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Check-in Date</span>
              <span className="font-medium">{new Date(booking.check_in_date).toLocaleDateString()}</span>
            </div>
            {booking.check_out_date && (
              <div className="flex justify-between">
                <span>Check-out Date</span>
                <span className="font-medium">{new Date(booking.check_out_date).toLocaleDateString()}</span>
              </div>
            )}
          </div>
        </div>

        <div className="text-left mb-6">
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLORS[booking.status] || 'bg-gray-100 text-gray-700'}`}>
            Status: {booking.status}
          </span>
        </div>

        <Link
          to="/rooms"
          className="inline-block bg-amber-500 text-iron-900 px-8 py-3 rounded-lg font-bold hover:bg-amber-400 transition-colors"
        >
          Browse More Rooms
        </Link>
      </div>
    </div>
  );
}
