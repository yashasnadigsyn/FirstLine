import { Link, useNavigate } from 'react-router-dom';
import type { RoomType } from '@firstline/shared';
import { useBookingStore } from '../hooks/useBooking';

const CATEGORY_LABELS: Record<string, string> = {
  single: 'Single',
  double: 'Double',
  shared: 'Shared',
  studio: 'Studio',
};

const CAPACITY_LABELS: Record<number, string> = {
  1: '1 Person',
  2: '2 People',
  3: '3 Sharing',
};

export function RoomCard({ room }: { room: RoomType }) {
  const navigate = useNavigate();
  const selectRoom = useBookingStore((s) => s.selectRoom);

  const handleBookNow = () => {
    selectRoom(room);
    navigate('/booking');
  };

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-shadow">
      <Link to={`/rooms/${room.id}`}>
        <div className="h-48 bg-gradient-to-br from-amber-100 to-amber-50 flex items-center justify-center">
          {room.image_url ? (
            <img src={room.image_url} alt={room.name} className="h-full object-cover w-full" />
          ) : (
            <div className="text-6xl">🛏️</div>
          )}
        </div>
      </Link>
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <Link to={`/rooms/${room.id}`} className="hover:text-amber-600">
            <h3 className="font-bold text-lg">{room.name}</h3>
          </Link>
          <span className="text-amber-600 font-bold text-lg ml-2 whitespace-nowrap">
            ₹{room.monthly_rent.toLocaleString()}
          </span>
        </div>
        <p className="text-xs text-gray-500 mb-2">{room.property_name}</p>
        {room.category && (
          <span className="inline-block text-xs bg-iron-100 text-iron-600 px-2 py-0.5 rounded mb-2 mr-2">
            {CATEGORY_LABELS[room.category] || room.category}
          </span>
        )}
        {room.capacity > 0 && (
          <span className="inline-block text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded mb-2">
            {CAPACITY_LABELS[room.capacity] || `${room.capacity} People`}
          </span>
        )}
        <p className="text-sm text-gray-600 line-clamp-2 mb-3">{room.description}</p>
        <div className="flex flex-wrap gap-1 mb-3">
          {room.amenities?.wifi && (
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">Wi-Fi</span>
          )}
          {room.amenities?.ac && (
            <span className="text-xs bg-cyan-100 text-cyan-700 px-2 py-0.5 rounded">AC</span>
          )}
          {room.amenities?.meals && (
            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Meals</span>
          )}
          {room.amenities?.laundry && (
            <span className="text-xs bg-pink-100 text-pink-700 px-2 py-0.5 rounded">Laundry</span>
          )}
          {room.amenities?.housekeeping && (
            <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">Housekeeping</span>
          )}
          {room.amenities?.parking && (
            <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">Parking</span>
          )}
        </div>
        <button
          onClick={handleBookNow}
          className="w-full bg-amber-500 text-iron-900 py-2 rounded-md font-semibold hover:bg-amber-400 transition-colors"
        >
          Book Now
        </button>
      </div>
    </div>
  );
}
