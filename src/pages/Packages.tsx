import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../store/AuthContext';
import SEO from '../components/SEO';
import {
  Compass,
  MapPin,
  Calendar,
  Users,
  CheckCircle2,
  X,
  Phone,
  MessageCircle,
  Car,
} from 'lucide-react';

const PACKAGE_CATEGORIES = [
  'All',
  'Kathmandu Sightseeing',
  'Pokhara Tour',
  'Chitwan Transport',
  'Airport Transfer',
  'Wedding Package',
  'Corporate Transport',
  'Lumbini Tour',
];

export default function Packages() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [packages, setPackages] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  const [bookingPkg, setBookingPkg] = useState<any | null>(null);
  const [startDate, setStartDate] = useState('');
  const [travelersCount, setTravelersCount] = useState(4);
  const [pickupLocation, setPickupLocation] = useState('Kathmandu');
  const [customNotes, setCustomNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Bank QR Payment');
  const [submitting, setSubmitting] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [bookingErr, setBookingErr] = useState('');

  useEffect(() => {
    Promise.all([api.getPackages(), api.getLocations()])
      .then(([pkgRes, locRes]) => {
        if (pkgRes?.success) setPackages(pkgRes.data || []);
        if (locRes?.success) setLocations(locRes.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredPackages =
    selectedCategory === 'All'
      ? packages
      : packages.filter((p) => p.category.toLowerCase().includes(selectedCategory.toLowerCase()));

  const uniqueCities = Array.from(new Set(locations.map((l) => l.city))).sort();

  const handlePackageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!bookingPkg) return;
    setSubmitting(true);
    setBookingErr('');
    setBookingMsg('');
    try {
      const res = await api.bookPackage(bookingPkg.id, {
        start_date: startDate,
        travelers_count: travelersCount,
        pickup_location: pickupLocation,
        custom_route_notes: customNotes,
        payment_method: paymentMethod,
      });
      if (res.success) {
        setBookingMsg(res.message || 'Travel package booked successfully!');
        setTimeout(() => {
          setBookingPkg(null);
          setBookingMsg('');
          navigate('/account');
        }, 1800);
      }
    } catch (err: any) {
      setBookingErr(err?.message || 'Unable to submit package booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 text-left">
      <SEO
        title="Nepal Travel & Transportation Packages | Sightseeing, Airport, Wedding & Corporate | NepalDrive"
        description="Fixed-price chauffeur-driven travel and transport packages in Nepal: Kathmandu sightseeing, Pokhara tours, Chitwan & Lumbini transfers, Tribhuvan Airport pickup, weddings, and corporate fleets."
      />

      {/* Header */}
      <div className="border-b border-stone-200 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            Configured Nepal Travel &amp; Transport Packages
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-navy-900">
            Tour, Airport &amp; Corporate Fleet Packages
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            All-inclusive chauffeur transport packages across Nepal with transparent NPR pricing, fuel estimates, and verified local drivers.
          </p>
        </div>

        <Link
          to="/contact"
          className="px-4 py-2.5 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
        >
          Request Custom Multi-City Route &rarr;
        </Link>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap gap-2">
        {PACKAGE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors border ${
              selectedCategory === cat
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-stone-700 border-stone-200 hover:border-navy-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-96 bg-white rounded-xl border border-stone-200 animate-pulse" />
          ))}
        </div>
      ) : filteredPackages.length === 0 ? (
        <div className="bg-white rounded-xl p-12 border border-stone-200 text-center space-y-3">
          <p className="text-sm text-stone-600">No active packages match "{selectedCategory}".</p>
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="px-4 py-2 bg-crimson-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            View All Packages
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPackages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-navy-700 transition-all"
            >
              <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                <img
                  src={pkg.image_url}
                  alt={pkg.title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-6 space-y-4 flex-grow flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-crimson-500 font-semibold">
                    {pkg.category} &middot; {pkg.duration_label}
                  </div>
                  <h2 className="text-xl font-serif font-bold text-navy-900">{pkg.title}</h2>
                  <p className="text-xs text-stone-600 leading-relaxed">{pkg.description}</p>
                  <div className="flex items-center gap-3 text-[11px] font-mono text-stone-500 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-crimson-500" />
                      {pkg.destination}
                    </span>
                    <span>&middot;</span>
                    <span className="flex items-center gap-1">
                      <Car className="w-3.5 h-3.5 text-navy-700" />
                      {pkg.vehicle_type}
                    </span>
                  </div>

                  {Array.isArray(pkg.highlights) && pkg.highlights.length > 0 && (
                    <ul className="space-y-1 pt-2 border-t border-stone-100 text-xs text-stone-600">
                      {pkg.highlights.slice(0, 4).map((h: string, i: number) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-4 border-t border-stone-200 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] font-mono text-stone-400 uppercase">Package Rate</span>
                    <span className="text-lg font-mono font-bold text-navy-900 tabular-nums">
                      Rs. {parseFloat(pkg.base_price).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        navigate('/login');
                        return;
                      }
                      setBookingPkg(pkg);
                      setBookingErr('');
                      setBookingMsg('');
                    }}
                    className="px-4 py-2.5 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                  >
                    Book Package
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Custom Inquiry Banner */}
      <div className="bg-navy-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1">
          <h3 className="text-xl font-serif font-bold">Need a Custom Corporate, NGO, or Wedding Convoy?</h3>
          <p className="text-sm text-stone-300">
            We configure multi-vehicle contracts, decorated wedding cars, and monthly project fleets across Nepal.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href="tel:+9779703900903"
            className="px-4 py-2.5 bg-white text-navy-900 font-semibold text-xs rounded-lg flex items-center gap-2"
          >
            <Phone className="w-4 h-4 text-crimson-500" />
            +977-9703900903
          </a>
          <a
            href="https://wa.me/9779703900903"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Quote
          </a>
        </div>
      </div>

      {/* Package Booking Modal */}
      {bookingPkg && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-stone-100 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase text-crimson-500 font-bold">
                  {bookingPkg.category} &middot; {bookingPkg.duration_label}
                </span>
                <h3 className="text-xl font-serif font-bold text-navy-900">{bookingPkg.title}</h3>
              </div>
              <button type="button" onClick={() => setBookingPkg(null)} className="text-stone-400 hover:text-navy-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingMsg ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-sm text-center">
                {bookingMsg}
              </div>
            ) : (
              <form onSubmit={handlePackageSubmit} className="space-y-4 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-stone-500 uppercase font-bold mb-1">Travel Date *</label>
                    <div className="relative flex items-center">
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5" />
                      <input
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full pl-8 pr-2 py-2 bg-stone-50 border border-stone-200 rounded-lg"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-stone-500 uppercase font-bold mb-1">Passengers</label>
                    <div className="relative flex items-center">
                      <Users className="w-3.5 h-3.5 text-stone-400 absolute left-2.5" />
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={travelersCount}
                        onChange={(e) => setTravelersCount(Number(e.target.value))}
                        className="w-full pl-8 pr-2 py-2 bg-stone-50 border border-stone-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-stone-500 uppercase font-bold mb-1">Pickup City / Hotel / Airport</label>
                  <select
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                  >
                    {uniqueCities.length > 0 ? (
                      uniqueCities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))
                    ) : (
                      <option value="Kathmandu">Kathmandu</option>
                    )}
                    <option value="Tribhuvan International Airport (TIA)">Tribhuvan International Airport (TIA)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-500 uppercase font-bold mb-1">Flight / Hotel / Route Notes</label>
                  <textarea
                    rows={3}
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Hotel name, flight arrival number, or extra stops..."
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg font-sans"
                  />
                </div>

                <div>
                  <label className="block text-stone-500 uppercase font-bold mb-1">Preferred Payment</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                  >
                    <option value="Bank QR Payment">Bank QR Payment</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash at Rental Office">Cash at Rental Office</option>
                    <option value="Cash at Vehicle Pickup">Cash at Vehicle Pickup</option>
                  </select>
                </div>

                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex justify-between items-center font-bold text-sm">
                  <span>Fixed Package Rate</span>
                  <span className="text-crimson-600 tabular-nums">Rs. {parseFloat(bookingPkg.base_price).toLocaleString()}</span>
                </div>

                {bookingErr && <div className="p-2.5 bg-red-50 text-red-700 rounded-lg">{bookingErr}</div>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-crimson-500 hover:bg-crimson-600 text-white font-semibold rounded-lg cursor-pointer"
                >
                  {submitting ? 'Submitting Package Request...' : 'Confirm Package Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
