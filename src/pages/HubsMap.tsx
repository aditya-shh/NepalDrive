import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import InteractiveMap, { HubLocation } from '../components/InteractiveMap';
import { api } from '../services/api';
import {
  MapPin,
  Car,
  Phone,
  Clock,
  ArrowRight,
  Store,
  Plane,
  Building2,
  Route,
} from 'lucide-react';

export default function HubsMap() {
  const [locations, setLocations] = useState<HubLocation[]>([]);
  const [selectedHub, setSelectedHub] = useState<HubLocation | null>(null);
  const [hubVehicles, setHubVehicles] = useState<any[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  useEffect(() => {
    api
      .getLocations()
      .then((res) => {
        if (res.success && res.data) {
          setLocations(res.data);
          if (res.data.length > 0) setSelectedHub(res.data[0]);
        }
      })
      .catch((err) => console.error('Failed to load locations', err));
  }, []);

  useEffect(() => {
    if (!selectedHub) return;
    setLoadingVehicles(true);
    api
      .getVehicles({ location: selectedHub.city })
      .then((res) => {
        if (res.success && res.data) setHubVehicles(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingVehicles(false));
  }, [selectedHub]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 text-left">
      <SEO
        title="Nepal Pickup & Return Locations | Kathmandu, Pokhara, Chitwan, Lumbini | NepalDrive"
        description="Official NepalDrive pickup hubs in Kathmandu, Lalitpur, Bhaktapur, Pokhara, Chitwan, Biratnagar, Butwal, Nepalgunj, Dharan & Lumbini with airport and hotel delivery."
      />

      {/* Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 border-b border-stone-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold flex items-center gap-1.5">
            <Store className="w-4 h-4" />
            Database-Managed Nepal Hubs
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-navy-900 tracking-tight">
            Pickup &amp; Return Locations Across Nepal
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            Pick up your rental at our regional stations or request direct Tribhuvan Airport (TIA), hotel lobby, or intercity drop-off anywhere in our network.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="px-4 py-3 bg-white rounded-xl border border-stone-200 text-center">
            <span className="block text-xl font-bold text-navy-900 tabular-nums">{locations.length}</span>
            <span className="text-[10px] text-stone-400 uppercase">Active Branches</span>
          </div>
        </div>
      </div>

      {/* Transfer Options Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-xl border border-stone-200 flex items-start gap-3">
          <Plane className="w-5 h-5 text-crimson-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-serif font-bold text-navy-900 text-sm">Airport Pickup &amp; Drop</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              24/7 arrival gate greeting at Kathmandu TIA, Pokhara International, Gautam Buddha (Lumbini), and Biratnagar airports.
            </p>
          </div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-stone-200 flex items-start gap-3">
          <Building2 className="w-5 h-5 text-crimson-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-serif font-bold text-navy-900 text-sm">Hotel &amp; Residence Delivery</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Key handover directly at your hotel in Thamel, Lazimpat, Patan, Lakeside Pokhara, or Sauraha Chitwan.
            </p>
          </div>
        </div>
        <div className="p-4 bg-white rounded-xl border border-stone-200 flex items-start gap-3">
          <Route className="w-5 h-5 text-crimson-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-serif font-bold text-navy-900 text-sm">One-Way Intercity Drop-Off</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Pick up in Kathmandu and return in Pokhara, Chitwan, or Butwal with automatic intercity fee calculation at checkout.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Map Component */}
      <InteractiveMap
        locations={locations}
        selectedLocation={selectedHub}
        onSelectLocation={(hub) => setSelectedHub(hub)}
        height="500px"
        showSearchBar={true}
        showHubCards={true}
        title="NepalDrive Regional Branches"
      />

      {/* Selected Hub Details & Vehicles */}
      {selectedHub && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4">
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-stone-200 space-y-5">
            <div className="space-y-1 border-b border-stone-100 pb-4">
              <span className="text-[11px] font-mono font-bold uppercase text-crimson-500">
                {selectedHub.city} Branch
              </span>
              <h2 className="text-2xl font-serif font-bold text-navy-900">{selectedHub.name}</h2>
              <p className="text-xs text-stone-500 font-mono tabular-nums">
                {parseFloat(String(selectedHub.latitude)).toFixed(4)}&deg; N, {parseFloat(String(selectedHub.longitude)).toFixed(4)}&deg; E
              </p>
            </div>

            <div className="space-y-3 text-xs font-mono text-stone-700">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-crimson-500 shrink-0 mt-0.5" />
                <span>{selectedHub.address}</span>
              </div>
              {selectedHub.phone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-stone-400 shrink-0" />
                  <a href={`tel:${selectedHub.phone}`} className="text-navy-900 font-bold hover:underline">
                    {selectedHub.phone}
                  </a>
                </div>
              )}
              {selectedHub.operating_hours && (
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-stone-400 shrink-0" />
                  <span>{selectedHub.operating_hours}</span>
                </div>
              )}
            </div>

            {selectedHub.description && (
              <p className="text-xs text-stone-600 leading-relaxed">{selectedHub.description}</p>
            )}

            <Link
              to={`/vehicles?location=${encodeURIComponent(selectedHub.city)}`}
              className="w-full py-3 px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold font-mono flex items-center justify-center gap-2 transition-colors"
            >
              <span>Browse Vehicles in {selectedHub.city}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-stone-200 space-y-5">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-navy-900">
                  Fleet Available at {selectedHub.city}
                </h3>
                <p className="text-xs text-stone-500 font-mono">Ready for branch pickup, hotel delivery, or chauffeur dispatch</p>
              </div>
              <span className="text-xs font-mono font-semibold text-emerald-700">
                {hubVehicles.length} Vehicles Listed
              </span>
            </div>

            {loadingVehicles ? (
              <div className="py-12 text-center text-xs font-mono text-stone-400">Loading hub vehicles...</div>
            ) : hubVehicles.length === 0 ? (
              <div className="py-10 text-center space-y-3 bg-stone-50 rounded-xl border border-stone-200">
                <Car className="w-8 h-8 text-stone-300 mx-auto" />
                <p className="text-xs text-stone-600 font-mono">
                  Intercity delivery available to {selectedHub.city} upon advance request.
                </p>
                <Link to="/vehicles" className="inline-block text-xs font-semibold text-crimson-500 hover:underline font-mono">
                  Browse All Nepal Vehicles &rarr;
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {hubVehicles.slice(0, 6).map((veh) => (
                  <div
                    key={veh.id}
                    className="p-4 rounded-xl border border-stone-200 bg-stone-50/50 hover:bg-white hover:border-navy-700 transition-all space-y-3 flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <img src={veh.image_url} alt={veh.name} className="w-20 h-16 object-cover rounded-lg border border-stone-200 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-crimson-500 font-semibold">
                          {veh.type} &middot; {veh.year}
                        </div>
                        <h4 className="font-serif font-bold text-navy-900 text-sm truncate">{veh.name}</h4>
                        <div className="text-xs font-mono font-bold text-navy-900 mt-1 tabular-nums">
                          Rs. {Number(veh.price_per_day).toLocaleString()} <span className="text-stone-400 font-normal">/ day</span>
                        </div>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-stone-500">
                        {veh.transmission} &middot; {veh.seats} Seats
                      </span>
                      <Link to={`/vehicles/${veh.slug}`} className="font-semibold text-crimson-500 hover:underline">
                        View &amp; Book &rarr;
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
