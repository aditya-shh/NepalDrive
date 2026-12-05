import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import SEO from '../components/SEO';
import {
  Search,
  Sliders,
  Star,
  Heart,
  Scale,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Snowflake,
  Briefcase,
} from 'lucide-react';

export default function Vehicles() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<number[]>([]);

  // Filter States
  const [searchText, setSearchText] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || 'All');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [transmission, setTransmission] = useState('All');
  const [fuel, setFuel] = useState('All');
  const [minSeats, setMinSeats] = useState('0');
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(40000);
  const [pickupDate, setPickupDate] = useState(searchParams.get('pickup') || '');
  const [returnDate, setReturnDate] = useState(searchParams.get('return') || '');
  const [selfDrive, setSelfDrive] = useState(false);
  const [withDriver, setWithDriver] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [sortOrder, setSortOrder] = useState('popular');
  const [page, setPage] = useState(1);

  // Vehicle Comparison tool (up to 3 vehicles)
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  useEffect(() => {
    api
      .getLocations()
      .then((res) => {
        if (res.success && res.data) setLocations(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const queryParams: Record<string, any> = {
          q: searchText.trim(),
          location: location !== 'All' ? location : '',
          category: category !== 'All' ? category : '',
          transmission: transmission !== 'All' ? transmission : '',
          fuel: fuel !== 'All' ? fuel : '',
          seats: Number(minSeats) > 0 ? minSeats : '',
          min_price: minPrice > 0 ? minPrice : '',
          max_price: maxPrice,
          start_date: pickupDate,
          end_date: returnDate || pickupDate,
          self_drive: selfDrive ? 'true' : '',
          with_driver: withDriver ? 'true' : '',
          availability: availableOnly ? 'Available' : '',
          include_rented: availableOnly ? '' : 'true',
          sort: sortOrder,
          page,
          limit: 9,
        };

        const res = await api.getVehicles(queryParams);
        if (res.success) {
          setVehicles(res.data || []);
          if (res.pagination) setPagination(res.pagination);
        }

        if (localStorage.getItem('nepaldrive_token')) {
          const favRes = await api.getFavorites();
          if (favRes.success) {
            setFavorites(favRes.data.map((f: any) => f.id));
          }
        }
      } catch (err) {
        console.error('Failed to load vehicles', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [
    searchText,
    location,
    category,
    transmission,
    fuel,
    minSeats,
    minPrice,
    maxPrice,
    pickupDate,
    returnDate,
    selfDrive,
    withDriver,
    availableOnly,
    sortOrder,
    page,
  ]);

  const toggleFavorite = async (vehicleId: number) => {
    if (!localStorage.getItem('nepaldrive_token')) return;
    try {
      if (favorites.includes(vehicleId)) {
        await api.removeFavorite(vehicleId);
        setFavorites(favorites.filter((id) => id !== vehicleId));
      } else {
        await api.addFavorite(vehicleId);
        setFavorites([...favorites, vehicleId]);
      }
    } catch {}
  };

  const toggleCompare = (vehicleId: number) => {
    setCompareIds((prev) => {
      if (prev.includes(vehicleId)) return prev.filter((id) => id !== vehicleId);
      if (prev.length >= 3) return [...prev.slice(1), vehicleId];
      return [...prev, vehicleId];
    });
  };

  const handleResetFilters = () => {
    setSearchText('');
    setLocation('All');
    setCategory('All');
    setTransmission('All');
    setFuel('All');
    setMinSeats('0');
    setMinPrice(0);
    setMaxPrice(40000);
    setPickupDate('');
    setReturnDate('');
    setSelfDrive(false);
    setWithDriver(false);
    setAvailableOnly(true);
    setSortOrder('popular');
    setPage(1);
    setSearchParams({});
  };

  const uniqueCities = Array.from(new Set(locations.map((l) => l.city))).sort();
  const comparedVehicles = vehicles.filter((v) => compareIds.includes(v.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SEO
        title="Browse Rental Vehicles in Nepal | Cars, SUVs, Jeeps, Bikes & Vans | NepalDrive"
        description="Compare cars, 4WD Jeeps, SUVs, motorcycles, scooters, vans, and pickups for rent across Kathmandu, Pokhara, Chitwan, Lumbini, and Nepal."
      />

      <div className="mb-8 text-left flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs text-crimson-500 uppercase tracking-widest font-semibold">
            NepalDrive Commercial Fleet
          </span>
          <h1 className="text-3xl font-serif font-bold text-navy-900 mt-1">
            {location === 'All' ? 'All Vehicles Across Nepal' : `Available Vehicles in ${location}`}
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Search by model, filter by seating or dates, and compare up to 3 vehicles side by side.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            placeholder="Search Fortuner, Scorpio, HiAce, Himalayan..."
            className="w-full pl-9 pr-3 py-2.5 bg-white border border-stone-200 rounded-xl text-sm focus:border-crimson-500 outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Filters Sidebar */}
        <aside className="lg:col-span-1 bg-white p-5 rounded-xl border border-stone-200 h-max space-y-5 text-left">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-navy-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-crimson-500" />
              Filters
            </h2>
            <button onClick={handleResetFilters} className="text-xs font-mono text-stone-500 hover:text-crimson-500 cursor-pointer">
              Reset
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase">Pickup City</label>
            <select
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setPage(1);
              }}
              className="w-full text-sm bg-stone-50 border border-stone-200 rounded-lg p-2 focus:border-crimson-500"
            >
              <option value="All">All Nepal Hubs</option>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase">Category</label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full text-sm bg-stone-50 border border-stone-200 rounded-lg p-2 focus:border-crimson-500"
            >
              <option value="All">All Categories</option>
              <option value="Car">Car / Hatchback</option>
              <option value="SUV">SUV</option>
              <option value="Jeep">4WD Jeep</option>
              <option value="Bike">Motorcycle</option>
              <option value="Scooter">Scooter</option>
              <option value="Van">Van</option>
              <option value="Minibus">Minibus / Coaster</option>
              <option value="Tourist">Tourist Vehicle</option>
              <option value="Pickup">Pickup Truck</option>
              <option value="Electric">Electric EV</option>
              <option value="Luxury">Luxury Sedan</option>
            </select>
          </div>

          {/* Dates availability check */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-mono font-semibold text-stone-500 uppercase mb-1">From</label>
              <input
                type="date"
                value={pickupDate}
                onChange={(e) => {
                  setPickupDate(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs bg-stone-50 border border-stone-200 rounded-lg p-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-semibold text-stone-500 uppercase mb-1">To</label>
              <input
                type="date"
                min={pickupDate}
                value={returnDate}
                onChange={(e) => {
                  setReturnDate(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs bg-stone-50 border border-stone-200 rounded-lg p-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase mb-1">Transmission</label>
              <select
                value={transmission}
                onChange={(e) => {
                  setTransmission(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs bg-stone-50 border border-stone-200 rounded-lg p-2"
              >
                <option value="All">Any</option>
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase mb-1">Fuel</label>
              <select
                value={fuel}
                onChange={(e) => {
                  setFuel(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs bg-stone-50 border border-stone-200 rounded-lg p-2"
              >
                <option value="All">Any</option>
                <option value="Diesel">Diesel</option>
                <option value="Petrol">Petrol</option>
                <option value="Electric">Electric</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono font-semibold text-stone-500 uppercase">Minimum Seats</label>
            <select
              value={minSeats}
              onChange={(e) => {
                setMinSeats(e.target.value);
                setPage(1);
              }}
              className="w-full text-sm bg-stone-50 border border-stone-200 rounded-lg p-2"
            >
              <option value="0">Any Capacity</option>
              <option value="2">2+ Seats (Bikes/Scooters)</option>
              <option value="5">5+ Seats (Cars/SUVs)</option>
              <option value="7">7+ Seats (Family 4WDs)</option>
              <option value="14">14+ Seats (Vans &amp; Minibuses)</option>
            </select>
          </div>

          {/* Price Range */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono font-medium text-stone-600">
              <span className="uppercase">Max Daily Rate</span>
              <span className="text-crimson-500 font-bold tabular-nums">Rs. {maxPrice.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min="2000"
              max="40000"
              step="500"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setPage(1);
              }}
              className="w-full accent-crimson-500"
            />
            <div className="flex items-center gap-2 text-xs">
              <input
                type="number"
                min="0"
                step="500"
                value={minPrice}
                onChange={(e) => setMinPrice(Number(e.target.value) || 0)}
                placeholder="Min NPR"
                className="w-1/2 p-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
              />
              <span className="text-stone-400">to</span>
              <input
                type="number"
                min="1000"
                step="500"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value) || 40000)}
                placeholder="Max NPR"
                className="w-1/2 p-1.5 bg-stone-50 border border-stone-200 rounded text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-stone-100 text-sm text-stone-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selfDrive}
                onChange={(e) => {
                  setSelfDrive(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-stone-300 text-crimson-500"
              />
              <span>Self-Drive Eligible</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={withDriver}
                onChange={(e) => {
                  setWithDriver(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-stone-300 text-crimson-500"
              />
              <span>With Driver Available</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-stone-300 text-crimson-500"
              />
              <span>Available Now Only</span>
            </label>
          </div>
        </aside>

        {/* Results Main Grid */}
        <section className="lg:col-span-3 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-stone-200">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-mono text-stone-600 tabular-nums">
                Showing {vehicles.length} of {pagination.total} vehicles (Page {pagination.page} / {pagination.total_pages})
              </span>
              {(searchText || location !== 'All' || category !== 'All' || transmission !== 'All' || fuel !== 'All' || Number(minSeats) > 0 || minPrice > 0 || maxPrice < 40000 || pickupDate || selfDrive || withDriver || !availableOnly) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-[11px] font-mono text-crimson-600 hover:text-crimson-700 underline cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-mono text-stone-400 uppercase">Sort</label>
              <select
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-medium bg-stone-50 border border-stone-200 rounded p-1.5"
              >
                <option value="popular">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((k) => (
                <div key={k} className="bg-white border border-stone-200 rounded-xl h-96 animate-pulse" />
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center border border-stone-200 space-y-4">
              <h3 className="font-serif text-xl font-bold text-navy-900">No Matching Vehicles Found</h3>
              <p className="text-sm text-stone-500 max-w-sm mx-auto">
                No vehicles match these filters or travel dates. Try widening your price range, clearing date filters, or selecting All Hubs.
              </p>
              <button
                onClick={handleResetFilters}
                className="px-4 py-2 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {vehicles.map((vehicle) => {
                const isFav = favorites.includes(vehicle.id);
                const isCompared = compareIds.includes(vehicle.id);
                return (
                  <div
                    key={vehicle.id}
                    className="bg-white border border-stone-200 hover:border-navy-700 rounded-xl overflow-hidden group transition-all flex flex-col justify-between text-left"
                  >
                    <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                      <img
                        src={vehicle.image_url}
                        alt={vehicle.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => toggleFavorite(vehicle.id)}
                        className={`absolute top-3 right-3 p-2 rounded-full bg-white/95 border border-stone-200 shadow-sm cursor-pointer ${
                          isFav ? 'text-crimson-500' : 'text-stone-400 hover:text-crimson-500'
                        }`}
                        title="Save to Wishlist"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(vehicle.id)}
                        className={`absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border shadow-sm cursor-pointer flex items-center gap-1 ${
                          isCompared
                            ? 'bg-navy-900 text-white border-navy-900'
                            : 'bg-white/95 text-navy-900 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        <Scale className="w-3 h-3" />
                        {isCompared ? 'Selected' : 'Compare'}
                      </button>
                    </div>

                    <div className="p-5 space-y-3 flex-grow flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-stone-500 font-mono">
                          <span>{vehicle.brand}</span>
                          <span>&middot;</span>
                          <span>{vehicle.type}</span>
                          <span>&middot;</span>
                          <span>{vehicle.year}</span>
                        </div>
                        <h3 className="text-lg font-serif font-bold text-navy-900 leading-tight mt-0.5">{vehicle.name}</h3>
                        <div className="text-[11px] font-mono text-stone-500 mt-1 flex items-center gap-1.5">
                          <span>{vehicle.self_drive ? 'Self-Drive' : 'Driver Required'}</span>
                          <span>&middot;</span>
                          <span className={vehicle.availability_status === 'Available' ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                            {vehicle.availability_status}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-b border-stone-100 py-2.5 text-center text-xs font-mono">
                        <div>
                          <span className="block text-[10px] text-stone-400 uppercase">Seats</span>
                          <span className="font-bold text-navy-900">{vehicle.seats} pax</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-stone-400 uppercase">Gear</span>
                          <span className="font-bold text-navy-900">{vehicle.transmission}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-stone-400 uppercase">Rating</span>
                          <span className="font-bold text-navy-900 flex items-center justify-center gap-0.5">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            {vehicle.rating}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div>
                          <span className="text-base font-mono font-bold text-navy-900 tabular-nums">
                            Rs. {parseFloat(vehicle.price_per_day).toLocaleString()}
                          </span>
                          <span className="text-xs text-stone-400"> / day</span>
                        </div>
                        <Link
                          to={`/vehicles/${vehicle.slug}`}
                          className="px-3.5 py-2 bg-crimson-500 hover:bg-crimson-600 text-white font-semibold text-xs rounded-lg transition-colors"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4 font-mono text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-2 bg-white border border-stone-200 rounded-lg disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <span className="px-3 py-2 text-stone-600">
                Page {pagination.page} of {pagination.total_pages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                className="px-3 py-2 bg-white border border-stone-200 rounded-lg disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Floating Comparison Bar */}
      {comparedVehicles.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-navy-900 text-white px-5 py-3 rounded-xl shadow-2xl border border-navy-700 flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-crimson-400" />
            <span>
              Compare ({comparedVehicles.length}/3):{' '}
              <b>{comparedVehicles.map((v) => v.name).join(' · ')}</b>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-3 py-1.5 bg-crimson-500 hover:bg-crimson-600 text-white rounded-lg font-semibold cursor-pointer"
            >
              Compare Now
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-stone-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-5xl w-full p-6 space-y-5 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="text-xl font-serif font-bold text-navy-900 flex items-center gap-2">
                <Scale className="w-5 h-5 text-crimson-500" />
                Side-by-Side Vehicle Comparison
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 text-stone-400 hover:text-navy-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono border-collapse">
                <thead>
                  <tr className="border-b border-stone-200">
                    <th className="p-3 text-left text-stone-500 uppercase">Specification</th>
                    {comparedVehicles.map((v) => (
                      <th key={v.id} className="p-3 text-left text-navy-900">
                        <img src={v.image_url} alt={v.name} loading="lazy" decoding="async" className="w-28 h-20 object-cover rounded-lg mb-2 border" />
                        <div className="font-serif text-sm font-bold">{v.name}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <td className="p-3 text-stone-500">Daily Rate (NPR)</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3 font-bold text-crimson-600 tabular-nums">
                        Rs. {parseFloat(v.price_per_day).toLocaleString()}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">Security Deposit</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3 tabular-nums">
                        Rs. {parseFloat(v.security_deposit).toLocaleString()}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">Category / Seats</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        {v.type} &middot; {v.seats} Seats
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">Transmission &amp; Fuel</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        {v.transmission} &middot; {v.fuel_type}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">A/C &amp; Luggage</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        <span className="inline-flex items-center gap-1 mr-2">
                          <Snowflake className="w-3 h-3" /> {v.has_ac ? 'Yes' : 'No'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="w-3 h-3" /> {v.luggage_capacity ?? 3} bags
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">Rental Options</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        {v.self_drive ? 'Self-Drive OK' : 'Chauffeur Only'} {v.with_driver ? '· Driver Avail.' : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-stone-500">Mileage Policy</td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        {v.mileage_limit || 'Unlimited km'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3"></td>
                    {comparedVehicles.map((v) => (
                      <td key={v.id} className="p-3">
                        <Link
                          to={`/vehicles/${v.slug}`}
                          onClick={() => setShowCompareModal(false)}
                          className="inline-block px-4 py-2 bg-crimson-500 text-white rounded-lg font-semibold"
                        >
                          Book This Vehicle &rarr;
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
