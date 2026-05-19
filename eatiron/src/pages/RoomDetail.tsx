import { useParams, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import type { RoomType } from '@firstline/shared';
import { getRoom } from '../api/endpoints';
import { useBookingStore } from '../hooks/useBooking';

const CATEGORY_LABELS: Record<string, string> = {
  single: 'Single Room',
  double: 'Double Room',
  shared: 'Shared Room',
  studio: 'Studio Apartment',
};

const FURNISHING_LABELS: Record<string, string> = {
  furnished: 'Fully Furnished',
  semi_furnished: 'Semi Furnished',
  unfurnished: 'Unfurnished',
};

export default function RoomDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectRoom = useBookingStore((s) => s.selectRoom);

  useEffect(() => {
    if (!id) return;
    getRoom(id)
      .then(setRoom)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBookNow = () => {
    if (!room) return;
    selectRoom(room);
    navigate('/booking');
  };

  if (loading) return <div className="max-w-7xl mx-auto px-4 py-12 text-center">Loading...</div>;
  if (error || !room) return <div className="max-w-7xl mx-auto px-4 py-12 text-center text-red-600">{error || 'Room not found'}</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link to="/rooms" className="text-amber-600 hover:underline mb-4 inline-block">
        &larr; Back to Rooms
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <div className="bg-gradient-to-br from-amber-100 to-amber-50 rounded-lg flex items-center justify-center h-80">
          {room.image_url ? (
            <img src={room.image_url} alt={room.name} className="h-full object-cover rounded-lg w-full" />
          ) : (
            <div className="text-8xl">🛏️</div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="bg-amber-100 text-amber-700 text-sm px-3 py-1 rounded-full font-medium">
              {CATEGORY_LABELS[room.category] || room.category}
            </span>
            <span className="bg-blue-100 text-blue-700 text-sm px-3 py-1 rounded-full font-medium">
              {FURNISHING_LABELS[room.furnishing_type] || room.furnishing_type}
            </span>
            {room.capacity > 0 && (
              <span className="bg-purple-100 text-purple-700 text-sm px-3 py-1 rounded-full font-medium">
                Sleeps {room.capacity}
              </span>
            )}
          </div>

          <h1 className="text-3xl font-bold mb-2">{room.name}</h1>
          <p className="text-gray-600 mb-1">{room.property_name}</p>
          {room.property_address && (
            <p className="text-sm text-gray-500 mb-4">{room.property_address}</p>
          )}

          <div className="flex items-baseline gap-3 mb-4">
            <p className="text-2xl text-amber-600 font-bold">₹{room.monthly_rent.toLocaleString()}/mo</p>
            <p className="text-sm text-gray-500">Security Deposit: ₹{room.security_deposit.toLocaleString()}</p>
          </div>

          <p className="text-gray-600 mb-6">{room.description}</p>

          {room.amenities && (
            <div className="bg-iron-50 rounded-lg p-4 mb-6">
              <h3 className="font-bold mb-3">Amenities</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                {room.amenities.wifi && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>📶</span> Wi-Fi</div>
                )}
                {room.amenities.ac && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>❄️</span> AC</div>
                )}
                {room.amenities.meals && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>🍲</span> Meals</div>
                )}
                {room.amenities.laundry && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>🧺</span> Laundry</div>
                )}
                {room.amenities.housekeeping && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>🧹</span> Housekeeping</div>
                )}
                {room.amenities.parking && (
                  <div className="bg-white p-2 rounded flex items-center gap-2"><span>🚗</span> Parking</div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
            {room.floor_area_sqft && (
              <div className="bg-white border rounded-lg p-3">
                <span className="text-gray-500">Floor Area</span>
                <p className="font-bold">{room.floor_area_sqft} sqft</p>
              </div>
            )}
            {room.available_from && (
              <div className="bg-white border rounded-lg p-3">
                <span className="text-gray-500">Available From</span>
                <p className="font-bold">{new Date(room.available_from).toLocaleDateString()}</p>
              </div>
            )}
          </div>

          <button
            onClick={handleBookNow}
            disabled={!room.available}
            className="w-full bg-amber-500 text-iron-900 py-3 rounded-lg text-lg font-bold hover:bg-amber-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {room.available ? 'Book Now' : 'Not Available'}
          </button>
        </div>
      </div>
    </div>
  );
}
