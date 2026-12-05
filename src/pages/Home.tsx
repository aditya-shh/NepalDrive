import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SEO from '../components/SEO';
import {
  Search,
  MapPin,
  Calendar,
  Compass,
  Shield,
  Award,
  Sparkles,
  Map,
  ArrowRight,
  Phone,
  MessageCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Star,
  Clock,
  Car,
} from 'lucide-react';
import InteractiveMap, { HubLocation } from '../components/InteractiveMap';
import { api } from '../services/api';

const CATEGORIES = [
  {
    label: '4x4 SUVs & Prado',
    type: 'SUV',
    priceFrom: 'Rs. 14,500',
    image: '/assets/images/fortuner_suv_1791105671393.jpg',
    desc: 'High-clearance 7-seater SUVs built for highways and mountain resorts.',
  },
  {
    label: 'Off-Road 4WD Jeeps',
    type: 'Jeep',
    priceFrom: 'Rs. 13,500',
    image: '/assets/images/scorpio_jeep_1791105688961.jpg',
    desc: 'Scorpio-N & Jimny 4x4 ready for Mustang, Manang, and hill tracks.',
  },
  {
    label: 'City Cars & Sedans',
    type: 'Car',
    priceFrom: 'Rs. 8,000',
    image: '/assets/images/hyundai_creta_suv_1791629081920.jpg',
    desc: 'Comfortable compact & executive cars for Kathmandu, Pokhara & business travel.',
  },
  {
    label: 'Vans, Minibuses & Tourist',
    type: 'Van',
    priceFrom: 'Rs. 16,000',
    image: '/assets/images/toyota_hiace_van_1791628695584.jpg',
    desc: '14-seater HiAce & 22-seater Coaster with dual AC for group tours.',
  },
  {
    label: 'Motorcycles & Scooters',
    type: 'Bike',
    priceFrom: 'Rs. 2,200',
    image: '/assets/images/himalayan_bike_1791109029852.jpg',
    desc: 'Royal Enfield Himalayan, Classic 350 & city scooters for solo riders.',
  },
  {
    label: '4x4 Pickup & Electric EVs',
    type: 'Pickup',
    priceFrom: 'Rs. 9,500',
    image: '/assets/images/hilux_pickup_1791109013549.jpg',
    desc: 'Hilux dual-cabs for expedition gear & zero-emission Hyundai/BYD EVs.',
  },
];

const DESTINATIONS = [
  { name: 'Kathmandu Valley', note: 'Heritage & Airport Transfers', query: 'Kathmandu' },
  { name: 'Pokhara Lakeside', note: 'Sarangkot & Annapurna Gateway', query: 'Pokhara' },
  { name: 'Chitwan National Park', note: 'Terai Safari Highway', query: 'Chitwan' },
  { name: 'Lumbini Sanctuary', note: 'Sacred Peace Corridor', query: 'Lumbini' },
  { name: 'Upper Mustang & Jomsom', note: '4WD Mountain Permit Routes', query: 'Mustang' },
  { name: 'Nagarkot & Dhulikhel', note: 'Sunrise Ridge Escapes', query: 'Nagarkot' },
];

const CUSTOMER_REVIEWS = [
  {
    name: 'Suman Adhikari',
    route: 'Kathmandu → Pokhara · Scorpio-N 4WD',
    rating: 5,
    quote:
      'Picked up at Lazimpat right at 6:30 AM. Brakes and tires were spotless for Mugling–Pokhara road sections and our security deposit was released the same afternoon we returned.',
  },
  {
    name: 'Dr. Elena Fischer',
    route: 'TIA Airport → Patan · Hyundai Kona EV',
    rating: 5,
    quote:
      'Used NepalDrive for a two-week research assignment in Lalitpur. Clean VAT invoicing, verified QR advance receipt in minutes, and punctual airport meet-and-greet.',
  },
  {
    name: 'Ramesh Gurung',
    route: 'Pokhara → Jomsom · Toyota Hilux 4x4',
    rating: 5,
    quote:
      'Hired with an experienced local Mustang driver for our family pilgrimage to Muktinath. Transparent daily rate and zero last-minute surcharges.',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [location, setLocation] = useState('All');
  const [category, setCategory] = useState('All');
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');

  const [locations, setLocations] = useState<HubLocation[]>([]);
  const [featuredVehicles, setFeaturedVehicles] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.getLocations().catch(() => null),
      api.getVehicles({ featured: 'true', limit: 6 }).catch(() => null),
      api.getPackages().catch(() => null),
      api.getFaqs().catch(() => null),
    ])
      .then(([locRes, vehRes, pkgRes, faqRes]) => {
        if (!mounted) return;
        if (locRes?.success && locRes.data) setLocations(locRes.data);
        if (vehRes?.success && vehRes.data) setFeaturedVehicles(vehRes.data.slice(0, 6));
        if (pkgRes?.success && pkgRes.data) setPackages(pkgRes.data.slice(0, 3));
        if (faqRes?.success && faqRes.data) setFaqs(faqRes.data.slice(0, 5));
      })
      .finally(() => {
        if (mounted) setLoadingFeed(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const uniqueCities = Array.from(new Set(locations.map((l) => l.city))).sort();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = new URLSearchParams();
    if (location && location !== 'All') query.append('location', location);
    if (category !== 'All') query.append('category', category);
    if (pickupDate) query.append('pickup', pickupDate);
    if (returnDate) query.append('return', returnDate);
    navigate(`/vehicles?${query.toString()}`);
  };

  const webSiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'AutoRental',
    name: 'NepalDrive',
    url: window.location.origin,
    telephone: '+977-9703900903',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Lazimpat Road',
      addressLocality: 'Kathmandu',
      addressCountry: 'NP',
    },
    description:
      'Rent inspected cars, 4WD SUVs, Jeeps, tourist vans, motorcycles, and scooters across Kathmandu, Pokhara, Chitwan, Lumbini, and Nepal.',
  };

  return (
    <div className="relative bg-stone-50 text-navy-900">
      <SEO
        title="Vehicle Rental in Nepal | Cars, SUVs, Jeeps & Bikes | NepalDrive"
        description="Commercial vehicle rentals in Kathmandu, Pokhara, Chitwan & across Nepal. Self-drive or professional driver hire with transparent NPR pricing."
        schema={webSiteSchema}
      />

      {/* 1. Hero Section */}
      <section className="relative min-h-[600px] py-16 sm:py-24 flex items-center justify-center overflow-hidden bg-navy-900">
        <div className="absolute inset-0 z-0">
          <img
            src="/assets/images/hero_nepal_roadtrip_1791105653973.jpg"
            alt="4WD SUV navigating mountain highway in Nepal"
            className="w-full h-full object-cover opacity-55"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-900/60 to-navy-900/45" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center text-white space-y-6 w-full">
          <span className="font-mono text-xs uppercase tracking-widest text-stone-300 block">
            Licensed Nepal Vehicle Hire &middot; Self-Drive &amp; Chauffeur Services
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight text-white leading-tight max-w-4xl mx-auto">
            Reliable Vehicles for Every Road Across Nepal
          </h1>
          <p className="text-base sm:text-lg text-stone-200 font-light max-w-2xl mx-auto leading-relaxed">
            Book inspected 4x4 SUVs, rugged mountain Jeeps, city cars, tourist vans, and touring motorcycles in NPR across 12+ Nepal hubs.
          </p>

          {/* Search & Availability Form */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-10 bg-white p-5 sm:p-6 rounded-2xl shadow-xl border border-stone-200 max-w-5xl mx-auto text-navy-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-left"
          >
            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Pickup Hub
              </label>
              <div className="relative flex items-center">
                <MapPin className="absolute left-3 w-4 h-4 text-crimson-500" />
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:border-crimson-500"
                >
                  <option value="All">All Nepal Locations</option>
                  {uniqueCities.length > 0 ? (
                    uniqueCities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Kathmandu">Kathmandu</option>
                      <option value="Pokhara">Pokhara</option>
                      <option value="Lalitpur">Lalitpur</option>
                      <option value="Bhaktapur">Bhaktapur</option>
                      <option value="Chitwan">Chitwan</option>
                      <option value="Lumbini">Lumbini</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Category
              </label>
              <div className="relative flex items-center">
                <Compass className="absolute left-3 w-4 h-4 text-crimson-500" />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:border-crimson-500"
                >
                  <option value="All">All Vehicles</option>
                  <option value="Car">Car / Sedan</option>
                  <option value="SUV">SUV</option>
                  <option value="Jeep">4WD Jeep</option>
                  <option value="Bike">Motorcycle</option>
                  <option value="Scooter">Scooter</option>
                  <option value="Van">Van</option>
                  <option value="Minibus">Minibus / Coaster</option>
                  <option value="Tourist">Tourist Vehicle</option>
                  <option value="Pickup">Pickup Truck</option>
                  <option value="Electric">Electric EV</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Pickup Date
              </label>
              <div className="relative flex items-center">
                <Calendar className="absolute left-3 w-4 h-4 text-crimson-500" />
                <input
                  type="date"
                  min={todayStr}
                  value={pickupDate}
                  onChange={(e) => {
                    const nextPickup = e.target.value;
                    setPickupDate(nextPickup);
                    if (returnDate && nextPickup && returnDate < nextPickup) {
                      setReturnDate(nextPickup);
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:border-crimson-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase tracking-wider mb-1">
                Return Date
              </label>
              <div className="relative flex items-center">
                <Calendar className="absolute left-3 w-4 h-4 text-crimson-500" />
                <input
                  type="date"
                  min={pickupDate || todayStr}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:border-crimson-500"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full bg-crimson-500 hover:bg-crimson-600 text-white font-semibold text-sm py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer h-[42px]"
              >
                <Search className="w-4 h-4" />
                Search Fleet
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. Core Trust Pillars */}
      <section className="bg-white py-8 border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-4">
              <div className="p-2.5 bg-navy-900 text-white rounded-lg shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-base text-navy-900">Verified Drivers &amp; Fitness Checks</h2>
                <p className="text-sm text-stone-600 mt-0.5">
                  Every vehicle undergoes 40-point mountain brake, tire, and road-insurance inspection before handover.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-2.5 bg-navy-900 text-white rounded-lg shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-base text-navy-900">Transparent NPR Pricing</h2>
                <p className="text-sm text-stone-600 mt-0.5">
                  Daily rates, weekly/monthly fleet discounts, and refundable security deposits shown clearly upfront.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-2.5 bg-navy-900 text-white rounded-lg shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-base text-navy-900">Airport, Hotel &amp; Intercity Delivery</h2>
                <p className="text-sm text-stone-600 mt-0.5">
                  Pickup at Tribhuvan Airport, Thamel, Lakeside Pokhara, or drop off across major Nepali cities.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Popular Vehicle Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
              Fleet Categories
            </span>
            <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">
              Vehicles Matched to Nepal&apos;s Terrain
            </h2>
          </div>
          <Link to="/vehicles" className="text-xs font-mono font-bold text-navy-900 hover:text-crimson-500 flex items-center gap-1">
            Browse Complete Fleet <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.type}
              to={`/vehicles?category=${encodeURIComponent(cat.type)}`}
              className="bg-white border border-stone-200 hover:border-navy-700 rounded-xl overflow-hidden group transition-all flex flex-col"
            >
              <div className="aspect-[16/10] bg-stone-100 overflow-hidden relative">
                <img
                  src={cat.image}
                  alt={cat.label}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-5 flex-grow flex flex-col justify-between space-y-3">
                <div>
                  <h3 className="text-lg font-serif font-bold text-navy-900">{cat.label}</h3>
                  <p className="text-sm text-stone-600 mt-1 leading-snug">{cat.desc}</p>
                </div>
                <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-navy-900 tabular-nums">From {cat.priceFrom} / day</span>
                  <span className="text-crimson-500 font-semibold group-hover:translate-x-0.5 transition-transform">
                    Explore &rarr;
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Featured Vehicles from Live Database */}
      {(loadingFeed || featuredVehicles.length > 0) && (
        <section className="bg-white py-16 border-t border-b border-stone-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
                  Featured Fleet
                </span>
                <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">
                  Most Booked Vehicles in Nepal
                </h2>
              </div>
              <Link
                to="/vehicles"
                className="px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                View All Vehicles
              </Link>
            </div>

            {loadingFeed ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="bg-stone-100 border border-stone-200 rounded-xl h-80 animate-pulse" />
                ))}
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredVehicles.map((v) => (
                <div
                  key={v.id}
                  className="bg-stone-50/70 border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-stone-300 transition-all"
                >
                  <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                    <img
                      src={v.image_url}
                      alt={v.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5 space-y-4 flex-grow flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-mono text-stone-500 flex items-center gap-1.5">
                        <span>{v.type}</span>
                        <span>&middot;</span>
                        <span>{v.transmission}</span>
                        <span>&middot;</span>
                        <span>{v.seats} Seats</span>
                      </div>
                      <h3 className="text-lg font-serif font-bold text-navy-900 mt-1">{v.name}</h3>
                      <div className="flex items-center gap-2 mt-1.5 text-xs font-mono text-stone-600">
                        <span className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          {v.rating}
                        </span>
                        <span>&middot;</span>
                        <span>{v.self_drive ? 'Self-Drive' : 'With Driver'}</span>
                        <span>&middot;</span>
                        <span className={v.availability_status === 'Available' ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                          {v.availability_status}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
                      <div>
                        <span className="text-lg font-mono font-bold text-navy-900 tabular-nums">
                          Rs. {parseFloat(v.price_per_day).toLocaleString()}
                        </span>
                        <span className="text-xs text-stone-500"> / day</span>
                      </div>
                      <Link
                        to={`/vehicles/${v.slug}`}
                        className="px-4 py-2 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Nepal Travel & Transport Packages */}
      {packages.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
                Curated Transport Packages
              </span>
              <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">
                Airport Transfers, Sightseeing &amp; Multi-Day Tours
              </h2>
            </div>
            <Link to="/packages" className="text-xs font-mono font-bold text-crimson-500 hover:underline flex items-center gap-1">
              Explore All Packages <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {packages.map((pkg) => (
              <div key={pkg.id} className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between">
                <div className="aspect-[16/10] bg-stone-100">
                  <img
                    src={pkg.image_url}
                    alt={pkg.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="p-5 space-y-3 flex-grow flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-mono text-crimson-500 font-semibold">
                      {pkg.category} &middot; {pkg.duration_label}
                    </div>
                    <h3 className="text-lg font-serif font-bold text-navy-900 mt-1">{pkg.title}</h3>
                    <p className="text-xs text-stone-600 mt-1 line-clamp-2">{pkg.description}</p>
                  </div>
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-base font-mono font-bold text-navy-900 tabular-nums">
                      Rs. {parseFloat(pkg.base_price).toLocaleString()}
                    </span>
                    <Link to="/packages" className="text-xs font-semibold text-crimson-500 hover:underline">
                      Book Package &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Interactive Nepal Locations Map */}
      <section className="bg-white py-16 border-t border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold flex items-center gap-1.5">
                <Map className="w-4 h-4" />
                Nationwide Pickup &amp; Return Hubs
              </span>
              <h2 className="text-3xl font-serif font-bold text-navy-900">
                Service Across {uniqueCities.length || 12} Cities in Nepal
              </h2>
              <p className="text-sm text-stone-600 max-w-2xl">
                Kathmandu, Lalitpur, Bhaktapur, Pokhara, Chitwan, Biratnagar, Butwal, Nepalgunj, Dharan, Lumbini, Nagarkot &amp; Mustang.
              </p>
            </div>
            <Link
              to="/locations"
              className="inline-flex items-center gap-2 text-xs font-mono font-bold text-navy-900 hover:text-crimson-500 bg-stone-50 border border-stone-200 px-4 py-2.5 rounded-lg"
            >
              <span>Explore All Branches</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <InteractiveMap locations={locations} height="420px" showSearchBar={false} showHubCards={false} title="NepalDrive Locations Map" />

          {/* Popular Destinations Quick Links */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            {DESTINATIONS.map((d) => (
              <Link
                key={d.name}
                to={`/vehicles?q=${encodeURIComponent(d.query)}`}
                className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 hover:border-navy-700 transition-colors"
              >
                <div className="font-serif font-bold text-sm text-navy-900">{d.name}</div>
                <div className="text-[11px] text-stone-500 mt-0.5">{d.note}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. How The Rental Process Works + Why Choose Us */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
                Simple 4-Step Process
              </span>
              <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">How Renting Works</h2>
            </div>

            <div className="space-y-4">
              {[
                { step: '01', title: 'Select Vehicle & Dates', desc: 'Filter live availability across Kathmandu, Pokhara, Chitwan, Lumbini and other cities.' },
                { step: '02', title: 'Choose Self-Drive or Chauffeur', desc: 'Upload license & ID securely for self-drive, or select a verified local driver.' },
                { step: '03', title: 'Complete Payment or QR Receipt', desc: 'Pay via eSewa, Khalti, Fonepay QR, bank transfer, or office pickup.' },
                { step: '04', title: 'Inspect, Drive & Return', desc: 'Pick up at our branch, hotel, or Tribhuvan Airport and receive deposit refund on return.' },
              ].map((s) => (
                <div key={s.step} className="flex items-start gap-4 p-4 bg-white rounded-xl border border-stone-200">
                  <span className="font-mono text-sm font-bold text-crimson-500">{s.step}</span>
                  <div>
                    <h3 className="font-serif font-bold text-navy-900 text-base">{s.title}</h3>
                    <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
                Why NepalDrive
              </span>
              <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">Built for Real Travel in Nepal</h2>
            </div>

            <div className="bg-navy-900 text-white rounded-2xl p-7 space-y-5">
              <div className="space-y-3 text-sm text-stone-200">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Full commercial tourist &amp; third-party insurance included on every rental.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>You retain your original citizenship certificate—only verified copies &amp; inspection needed.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>24/7 roadside assistance along Prithvi Highway, East-West Highway, and Mustang corridors.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Dedicated fleet desk for weddings, diplomatic delegations, NGOs, and trekking teams.</span>
                </div>
              </div>

              <div className="pt-4 border-t border-navy-800 flex flex-wrap gap-3">
                <a
                  href="tel:+9779703900903"
                  className="px-4 py-2.5 bg-white text-navy-900 font-semibold text-xs rounded-lg flex items-center gap-2 hover:bg-stone-100"
                >
                  <Phone className="w-4 h-4 text-crimson-500" />
                  Call +977-9703900903
                </a>
                <a
                  href="https://wa.me/9779703900903"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Booking Desk
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7.5 Verified Customer Reviews */}
      <section className="bg-stone-50 py-14 border-t border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
                Customer Experiences
              </span>
              <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">
                Trusted by Travelers Across Nepal
              </h2>
            </div>
            <span className="text-xs font-mono text-stone-500">4.9 / 5 Average Fleet Rating</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CUSTOMER_REVIEWS.map((rev) => (
              <div
                key={rev.name}
                className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
                </div>
                <div className="pt-3 border-t border-stone-100">
                  <div className="font-serif font-bold text-sm text-navy-900">{rev.name}</div>
                  <div className="text-[11px] font-mono text-stone-500 mt-0.5">{rev.route}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Frequently Asked Questions */}
      {faqs.length > 0 && (
        <section className="bg-white py-16 border-t border-stone-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center">
              <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">FAQ</span>
              <h2 className="text-3xl font-serif font-bold text-navy-900 mt-1">Common Rental Questions</h2>
            </div>

            <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl bg-stone-50/40">
              {faqs.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={faq.id || idx} className="p-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="w-full flex items-center justify-between text-left gap-4 cursor-pointer"
                    >
                      <span className="font-serif font-bold text-base text-navy-900">{faq.question}</span>
                      {open ? <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />}
                    </button>
                    {open && <p className="text-sm text-stone-600 mt-2.5 leading-relaxed">{faq.answer}</p>}
                  </div>
                );
              })}
            </div>

            <div className="text-center">
              <Link to="/faq" className="text-xs font-mono font-bold text-crimson-500 hover:underline">
                View All Policies &amp; FAQs &rarr;
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 9. Bottom Booking & Custom Inquiry CTA */}
      <section className="bg-navy-900 text-white py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center md:text-left">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold">Ready to Plan Your Journey Across Nepal?</h2>
            <p className="text-sm text-stone-300">
              Reserve online in minutes or speak with our Lazimpat dispatch office for custom multi-vehicle rates.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/vehicles"
              className="px-5 py-3 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-2"
            >
              <Car className="w-4 h-4" />
              Book a Vehicle
            </Link>
            <Link
              to="/contact"
              className="px-5 py-3 bg-white text-navy-900 hover:bg-stone-100 text-xs font-semibold rounded-lg transition-colors"
            >
              Contact Dispatch
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
