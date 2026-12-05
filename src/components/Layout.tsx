import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { api } from '../services/api';
import {
  Compass,
  Menu,
  X,
  LogOut,
  Shield,
  MapPin,
  Phone,
  MessageCircle,
  Bell,
  CheckCheck,
} from 'lucide-react';
import UserAvatar from './UserAvatar';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const isActive = (path: string) => location.pathname === path;

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let mounted = true;
    api
      .getNotifications()
      .then((res) => {
        if (mounted && res.success) {
          setNotifications(res.data || []);
          setUnreadCount(res.unread_count || 0);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user, location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {}
  };

  return (
    <div className="flex flex-col min-h-screen bg-stone-50 font-sans text-navy-900">
      {/* Slim Top Utility Strip with Direct Phone & WhatsApp Support */}
      <div className="bg-navy-900 text-stone-300 border-b border-navy-800 text-[11px] font-mono hidden sm:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span>Kathmandu &middot; Pokhara &middot; Chitwan &middot; Lumbini &middot; Nationwide Nepal Fleet</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="tel:+9779703900903" className="hover:text-white flex items-center gap-1.5 transition-colors">
              <Phone className="w-3 h-3 text-crimson-400" />
              <span>+977-9703900903</span>
            </a>
            <a
              href="https://wa.me/9779703900903"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white flex items-center gap-1.5 text-emerald-300 transition-colors"
            >
              <MessageCircle className="w-3 h-3" />
              <span>WhatsApp 24/7 Dispatch</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Zone 1: Brand Title */}
            <div className="flex items-center shrink-0">
              <Link to="/" className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-serif font-bold tracking-tight text-navy-900">
                  Nepal<span className="text-crimson-500">Drive</span>
                </span>
              </Link>
            </div>

            {/* Zone 2: Primary Navigation (Single Row, Clean Links) */}
            <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-stone-600">
              <Link
                to="/vehicles"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap ${isActive('/vehicles') ? 'text-navy-900 font-semibold' : ''}`}
              >
                Vehicles
              </Link>
              <Link
                to="/packages"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap ${isActive('/packages') ? 'text-navy-900 font-semibold' : ''}`}
              >
                Packages
              </Link>
              <Link
                to="/locations"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap flex items-center gap-1 ${
                  isActive('/locations') || isActive('/map') ? 'text-navy-900 font-semibold' : ''
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-crimson-500" />
                Locations
              </Link>
              <Link
                to="/how-it-works"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap ${isActive('/how-it-works') ? 'text-navy-900 font-semibold' : ''}`}
              >
                How It Works
              </Link>
              <Link
                to="/faq"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap ${isActive('/faq') ? 'text-navy-900 font-semibold' : ''}`}
              >
                FAQ
              </Link>
              <Link
                to="/contact"
                className={`hover:text-crimson-500 transition-colors whitespace-nowrap ${isActive('/contact') ? 'text-navy-900 font-semibold' : ''}`}
              >
                Contact
              </Link>
            </nav>

            {/* Zone 3: Actions & Account */}
            <div className="hidden md:flex items-center space-x-3 relative">
              {user ? (
                <div className="flex items-center space-x-2.5">
                  {/* Notifications Bell */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen((prev) => !prev)}
                      className="relative p-2 rounded-lg text-stone-600 hover:bg-stone-100 hover:text-navy-900 transition-colors cursor-pointer"
                      aria-label="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-crimson-500 text-white text-[10px] font-mono font-bold rounded-full flex items-center justify-center">
                          {unreadCount}
                        </span>
                      )}
                    </button>

                    {notificationsOpen && (
                      <div className="absolute right-0 mt-2 w-80 bg-white border border-stone-200 rounded-xl shadow-xl z-50 overflow-hidden text-left">
                        <div className="px-4 py-3 bg-navy-900 text-white flex items-center justify-between">
                          <span className="text-xs font-mono font-bold uppercase tracking-wider">Notifications</span>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllRead}
                              className="text-[11px] text-stone-300 hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              Mark all read
                            </button>
                          )}
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                          {notifications.length === 0 ? (
                            <div className="p-6 text-center text-xs text-stone-500">No updates yet.</div>
                          ) : (
                            notifications.slice(0, 8).map((n) => (
                              <div key={n.id} className={`p-3 text-xs space-y-0.5 ${n.is_read ? 'bg-white' : 'bg-crimson-50/40'}`}>
                                <div className="font-semibold text-navy-900">{n.title}</div>
                                <div className="text-stone-600 leading-snug">{n.message}</div>
                                <div className="text-[10px] font-mono text-stone-400">
                                  {new Date(n.created_at).toLocaleDateString()}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg shadow-sm transition-colors whitespace-nowrap"
                    >
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      Admin Portal
                    </Link>
                  )}
                  <Link
                    to="/account"
                    className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-navy-900 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <UserAvatar user={user} size="xs" />
                    <span>My Account</span>
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-stone-500 hover:text-crimson-500 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-3">
                  <Link
                    to="/login"
                    className="text-xs font-medium text-stone-700 hover:text-crimson-500 transition-colors whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="px-4 py-2 text-xs font-semibold text-white bg-crimson-500 hover:bg-crimson-600 rounded-lg shadow-sm transition-colors whitespace-nowrap"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile menu trigger */}
            <div className="md:hidden flex items-center gap-2">
              <a
                href="tel:+9779703900903"
                className="p-2 text-navy-900 hover:text-crimson-500"
                aria-label="Call NepalDrive Support"
              >
                <Phone className="w-5 h-5" />
              </a>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="text-stone-600 hover:text-crimson-500 p-2"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu panel */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-stone-200 py-4 px-4 space-y-3">
            <Link
              to="/vehicles"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
            >
              Browse Vehicles
            </Link>
            <Link
              to="/packages"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
            >
              Travel Packages
            </Link>
            <Link
              to="/locations"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium flex items-center gap-1.5"
            >
              <MapPin className="w-4 h-4 text-crimson-500" />
              Nepal Pickup Locations
            </Link>
            <Link
              to="/how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
            >
              How It Works
            </Link>
            <Link
              to="/faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
            >
              FAQ
            </Link>
            <Link
              to="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
            >
              Contact &amp; Support
            </Link>
            <a
              href="https://wa.me/9779703900903"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-emerald-700 text-sm font-semibold"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp: +977-9703900903
            </a>
            <hr className="border-stone-100" />
            {user ? (
              <div className="space-y-2">
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-navy-900 font-semibold text-sm"
                  >
                    Admin Portal
                  </Link>
                )}
                <Link
                  to="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-stone-700 hover:text-crimson-500 text-sm font-medium"
                >
                  My Account Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                    navigate('/');
                  }}
                  className="block w-full text-left text-stone-500 hover:text-crimson-500 text-sm font-medium"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2 text-stone-700 hover:text-crimson-500 text-sm font-medium border border-stone-200 rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2 bg-crimson-500 hover:bg-crimson-600 text-white text-sm font-semibold rounded-lg"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-grow">{children}</main>

      {/* Navy Corporate Footer */}
      <footer className="bg-navy-900 text-stone-300 border-t border-navy-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-12">
            {/* Column 1: Brand details */}
            <div className="space-y-4">
              <span className="font-serif text-2xl font-bold tracking-tight text-white block">
                Nepal<span className="text-crimson-400">Drive</span>
              </span>
              <p className="text-sm text-stone-400 leading-relaxed">
                Commercial vehicle rentals across Nepal. Inspected 4WD Jeeps, SUVs, city sedans, tourist vans, and motorcycles with self-drive or local drivers.
              </p>
              <div className="text-xs font-mono text-stone-400 pt-1">
                Lazimpat Road, Kathmandu 44600, Nepal
              </div>
            </div>

            {/* Column 2: Explore Fleet */}
            <div>
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-4">
                Vehicle Categories
              </h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/vehicles?category=SUV" className="hover:text-white transition-colors">
                    4x4 SUVs &amp; Prado
                  </Link>
                </li>
                <li>
                  <Link to="/vehicles?category=Jeep" className="hover:text-white transition-colors">
                    Himalayan Jeeps
                  </Link>
                </li>
                <li>
                  <Link to="/vehicles?category=Electric" className="hover:text-white transition-colors">
                    Electric EVs
                  </Link>
                </li>
                <li>
                  <Link to="/vehicles?category=Van" className="hover:text-white transition-colors">
                    Tourist Vans &amp; Minibuses
                  </Link>
                </li>
                <li>
                  <Link to="/vehicles?category=Bike" className="hover:text-white transition-colors">
                    Motorcycles &amp; Scooters
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: Services & Information */}
            <div>
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-4">
                Services &amp; Info
              </h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link to="/packages" className="hover:text-white transition-colors">
                    Nepal Travel Packages
                  </Link>
                </li>
                <li>
                  <Link to="/locations" className="hover:text-white transition-colors flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-crimson-400" />
                    Pickup Locations &amp; Map
                  </Link>
                </li>
                <li>
                  <Link to="/how-it-works" className="hover:text-white transition-colors">
                    How Rental Works
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    About NepalDrive
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-white transition-colors">
                    FAQs &amp; Policies
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white transition-colors">
                    Contact Support
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Direct Support */}
            <div>
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-white mb-4">
                24/7 Dispatch Desk
              </h3>
              <p className="text-sm text-stone-400 leading-relaxed mb-4">
                Need airport pickup at Tribhuvan International Airport, corporate transport, or route advice? Reach our dispatchers directly.
              </p>
              <a href="tel:+9779703900903" className="text-white font-mono text-base font-semibold hover:underline block">
                +977-9703900903
              </a>
              <a
                href="https://wa.me/9779703900903"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 text-xs font-mono mt-2"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Chat on WhatsApp
              </a>
              <div className="text-stone-400 text-xs mt-2">support@nepaldrive.com</div>
            </div>
          </div>

          <hr className="border-navy-800 my-8 sm:my-10" />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-stone-400">
            <div>&copy; 2026 NepalDrive Private Limited. Registered Commercial Vehicle Rental Service in Nepal.</div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms &amp; Cancellation
              </Link>
              <a href="/sitemap.xml" className="hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">
                Sitemap
              </a>
              <a
                href="https://github.com/aditya-shh"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile aditya-shh"
                title="GitHub: aditya-shh"
                className="font-mono font-semibold tracking-tight text-stone-300 hover:text-crimson-400 transition-colors"
              >
                &lt;/AS&gt;
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
