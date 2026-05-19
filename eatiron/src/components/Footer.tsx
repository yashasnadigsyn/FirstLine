export default function Footer() {
  return (
    <footer className="bg-iron-900 text-gray-400 py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-white text-lg font-bold mb-2">
              <span className="text-amber-400">Stay</span>Nest
            </h3>
            <p className="text-sm">Premium PG accommodations with food, Wi-Fi, and housekeeping in Bengaluru.</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-2">Quick Links</h4>
            <ul className="text-sm space-y-1">
              <li><a href="/rooms" className="hover:text-amber-400 transition-colors">Our Rooms</a></li>
              <li><a href="/rooms" className="hover:text-amber-400 transition-colors">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-2">Contact</h4>
            <p className="text-sm">support@staynest.com</p>
            <p className="text-sm">+91 1800-STAY-NEST</p>
          </div>
        </div>
        <div className="border-t border-iron-700 mt-8 pt-4 text-center text-sm">
          &copy; 2026 StayNest. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
