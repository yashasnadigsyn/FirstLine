import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Navbar() {
  const { isLoggedIn, customerName, logout } = useAuth();
  const location = useLocation();

  return (
    <nav className="bg-iron-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center space-x-2">
            <span className="text-2xl font-bold text-amber-400">Stay</span>
            <span className="text-2xl font-bold">Nest</span>
          </Link>

          <div className="flex items-center space-x-6">
            <Link
              to="/rooms"
              className={`hover:text-amber-400 transition-colors ${
                location.pathname.startsWith('/rooms') ? 'text-amber-400' : ''
              }`}
            >
              Rooms
            </Link>

            {isLoggedIn ? (
              <div className="flex items-center space-x-3">
                <span className="text-sm text-gray-300">Hi, {customerName}</span>
                <button
                  onClick={logout}
                  className="text-sm text-gray-400 hover:text-amber-400 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="bg-amber-500 text-iron-900 px-4 py-2 rounded-md font-semibold hover:bg-amber-400 transition-colors"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
