import { Link } from 'react-router-dom';
import { RoomCard } from '../components/RoomCard';
import type { RoomType } from '@firstline/shared';
import { useState, useEffect } from 'react';
import { getRooms } from '../api/endpoints';

const PROPERTIES = [
  {
    name: 'StayNest Koramangala',
    address: '#42, 4th Cross Road, Koramangala 5th Block, Bengaluru',
    image: '/PG1.png',
    rooms: 'Single, Double & Triple Sharing',
  },
  {
    name: 'StayNest Indiranagar',
    address: '#18, 100 Feet Road, Indiranagar, Bengaluru',
    image: '/PG2.png',
    rooms: 'Single, Double & Triple Sharing',
  },
  {
    name: 'StayNest Yelahanka',
    address: '#7, Airport Road, Yelahanka New Town, Bengaluru',
    image: '/PG3.png',
    rooms: 'Single, Double & Triple Sharing',
  },
  {
    name: 'StayNest Hebbal',
    address: '#25, Bellary Road, Hebbal, Bengaluru',
    image: '/PG4.png',
    rooms: 'Single, Double & Triple Sharing',
  },
  {
    name: 'StayNest Marathahalli',
    address: '#56, Outer Ring Road, Marathahalli, Bengaluru',
    image: '/PG5.png',
    rooms: 'Single, Double & Triple Sharing',
  },
  {
    name: 'StayNest Bellandur',
    address: '#33, Sarjapur Road, Bellandur, Bengaluru',
    image: '/PG6.png',
    rooms: 'Single, Double & Triple Sharing',
  },
];

export default function Landing() {
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRooms()
      .then(setRooms)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const featured = rooms.slice(0, 3);

  return (
    <div>
      <section className="bg-gradient-to-br from-iron-900 via-iron-800 to-iron-700 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-5xl font-extrabold mb-4">
            Find Your <span className="text-amber-400">Home Away From Home</span>
          </h1>
          <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
            Premium PG accommodations with food, Wi-Fi, and housekeeping in Bengaluru. Comfortable living at affordable monthly rents.
          </p>
          <Link
            to="/rooms"
            className="inline-block bg-amber-500 text-iron-900 px-8 py-3 rounded-lg text-lg font-bold hover:bg-amber-400 transition-colors shadow-lg"
          >
            Browse Rooms
          </Link>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4">Why StayNest?</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mt-8">
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-4xl mb-3">🛏️</div>
              <h3 className="font-bold text-lg mb-2">Fully Furnished Rooms</h3>
              <p className="text-gray-600 text-sm">Move in immediately with bed, wardrobe, desk, and more.</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-4xl mb-3">🍲</div>
              <h3 className="font-bold text-lg mb-2">Home-Style Meals</h3>
              <p className="text-gray-600 text-sm">Delicious, nutritious food included in your monthly rent.</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-4xl mb-3">📶</div>
              <h3 className="font-bold text-lg mb-2">High-Speed Wi-Fi & AC</h3>
              <p className="text-gray-600 text-sm">Stay connected and comfortable all year round.</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-4xl mb-3">🧹</div>
              <h3 className="font-bold text-lg mb-2">Daily Housekeeping</h3>
              <p className="text-gray-600 text-sm">Clean rooms and fresh linens so you can focus on what matters.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-8">Our Properties</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PROPERTIES.map((p) => (
              <Link
                key={p.name}
                to="/rooms"
                className="group bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-shadow"
              >
                <div className="h-56 overflow-hidden">
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-lg mb-1">{p.name}</h3>
                  <p className="text-sm text-gray-500 mb-2">{p.address}</p>
                  <span className="inline-block text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">
                    {p.rooms}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="bg-iron-100 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold text-center mb-8">Featured Rooms</h2>
            {loading ? (
              <div className="text-center text-gray-500">Loading rooms...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {featured.map((r) => (
                  <RoomCard key={r.id} room={r} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
