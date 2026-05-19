import { useState, useEffect } from 'react';
import { RoomCard } from '../components/RoomCard';
import type { RoomType } from '@firstline/shared';
import { getRooms } from '../api/endpoints';

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'single', label: 'Single' },
  { value: 'double', label: 'Double' },
  { value: 'shared', label: 'Shared' },
  { value: 'studio', label: 'Studio' },
];

const PROPERTIES = [
  { value: '', label: 'All Properties' },
  { value: 'StayNest Koramangala', label: 'StayNest Koramangala' },
  { value: 'StayNest Indiranagar', label: 'StayNest Indiranagar' },
  { value: 'StayNest Yelahanka', label: 'StayNest Yelahanka' },
  { value: 'StayNest Hebbal', label: 'StayNest Hebbal' },
  { value: 'StayNest Marathahalli', label: 'StayNest Marathahalli' },
  { value: 'StayNest Bellandur', label: 'StayNest Bellandur' },
];

export default function Rooms() {
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [property, setProperty] = useState('');
  const [maxRent, setMaxRent] = useState<number>(25000);

  useEffect(() => {
    getRooms()
      .then(setRooms)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = rooms.filter((r) => {
    if (category && r.category !== category) return false;
    if (property && r.property_name !== property) return false;
    if (r.monthly_rent > maxRent) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-6">Our Rooms</h1>

      <div className="flex flex-wrap gap-4 mb-8 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Property</label>
          <select
            value={property}
            onChange={(e) => setProperty(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            {PROPERTIES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Max Rent: ₹{maxRent.toLocaleString()}</label>
          <input
            type="range"
            min={5000}
            max={25000}
            step={1000}
            value={maxRent}
            onChange={(e) => setMaxRent(Number(e.target.value))}
            className="w-48"
          />
        </div>

        <button
          onClick={() => { setCategory(''); setProperty(''); setMaxRent(25000); }}
          className="text-sm text-amber-600 hover:underline font-medium"
        >
          Reset Filters
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading rooms...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No rooms found.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((r) => (
            <RoomCard key={r.id} room={r} />
          ))}
        </div>
      )}
    </div>
  );
}
