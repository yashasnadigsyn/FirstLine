import { Link, useNavigate } from 'react-router-dom';
import { useBookingStore } from '../hooks/useBooking';

export default function Booking() {
  const navigate = useNavigate();
  const { selection, setCheckInDate, clearSelection, total } = useBookingStore();

  if (!selection) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h1 className="text-3xl font-bold mb-4">Your Booking</h1>
        <p className="text-gray-500 mb-6">You haven't selected a room yet.</p>
        <Link
          to="/rooms"
          className="inline-block bg-amber-500 text-iron-900 px-6 py-3 rounded-lg font-bold hover:bg-amber-400 transition-colors"
        >
          Browse Rooms
        </Link>
      </div>
    );
  }

  const { room, checkInDate } = selection;
  const isValid = checkInDate && new Date(checkInDate) >= new Date(new Date().toDateString());

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-8">Your Booking</h1>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-20 h-20 bg-amber-50 rounded flex items-center justify-center text-3xl shrink-0">
            {room.image_url ? (
              <img src={room.image_url} alt={room.name} className="w-full h-full object-cover rounded" />
            ) : (
              '🛏️'
            )}
          </div>
          <div className="flex-grow">
            <h2 className="font-bold text-lg">{room.name}</h2>
            <p className="text-sm text-gray-600">{room.property_name}</p>
            <p className="text-sm text-gray-600">{room.property_address}</p>
          </div>
          <div className="text-right">
            <p className="text-amber-600 font-bold">₹{room.monthly_rent.toLocaleString()}/mo</p>
          </div>
        </div>

        <div className="mt-6 border-t pt-4">
          <label className="block text-sm font-medium mb-2">Check-in Date</label>
          <input
            type="date"
            value={checkInDate}
            min={new Date().toISOString().split('T')[0]}
            onChange={(e) => setCheckInDate(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          {!isValid && checkInDate && (
            <p className="text-red-600 text-xs mt-1">Please select a valid future date.</p>
          )}
        </div>

        <div className="mt-6 border-t pt-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span>Monthly Rent</span>
            <span>₹{room.monthly_rent.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Security Deposit</span>
            <span>₹{room.security_deposit.toLocaleString()}</span>
          </div>
          <div className="border-t pt-2 flex justify-between font-bold text-lg">
            <span>Total (Deposit + 1st Month)</span>
            <span className="text-amber-600">₹{total().toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <button
          onClick={clearSelection}
          className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg font-bold hover:bg-gray-300 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => navigate('/checkout')}
          disabled={!isValid}
          className="flex-1 bg-amber-500 text-iron-900 py-3 rounded-lg font-bold hover:bg-amber-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Proceed to Checkout
        </button>
      </div>
    </div>
  );
}
