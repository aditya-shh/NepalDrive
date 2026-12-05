import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../store/AuthContext';
import SEO from '../components/SEO';
import {
  MapPin,
  Calendar,
  ShieldCheck,
  ChevronRight,
  Check,
  FileText,
  Star,
  QrCode,
  UploadCloud,
  AlertTriangle,
  Lock,
  Snowflake,
  Briefcase,
  Tag,
  Clock,
} from 'lucide-react';
import UserAvatar from '../components/UserAvatar';
import RentalAgreementSection from '../components/RentalAgreementSection';

const POPULAR_DESTINATIONS = [
  'Kathmandu Valley & Nagarkot',
  'Pokhara Lakeside & Sarangkot',
  'Upper Mustang Circuit',
  'Chitwan Safari Corridor',
  'Lumbini Peace Sanctuary',
];

export default function VehicleDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [vehicle, setVehicle] = useState<any>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviews, setReviews] = useState<any[]>([]);
  const [relatedVehicles, setRelatedVehicles] = useState<any[]>([]);
  const [availabilityRanges, setAvailabilityRanges] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [gatewayCapabilities, setGatewayCapabilities] = useState<any>(null);
  const [checkoutConfig, setCheckoutConfig] = useState<any>(null);

  // Booking widget Form states
  const [pickupDate, setPickupDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [rentalUnit, setRentalUnit] = useState<'daily' | 'hourly' | 'weekly' | 'monthly'>('daily');
  const [hours, setHours] = useState(4);
  const [pickupLoc, setPickupLoc] = useState('Kathmandu');
  const [dropoffLoc, setDropoffLoc] = useState('Kathmandu');
  const [destinationLoc, setDestinationLoc] = useState('Pokhara Lakeside & Sarangkot');
  const [selfDrive, setSelfDrive] = useState(true);
  const [hasDriver, setHasDriver] = useState(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');
  const [payMethod, setPayMethod] = useState<string>('Bank QR Payment');

  // Authoritative quote from server
  const [quote, setQuote] = useState<any>(null);

  // Identification fields (required only for self-drive)
  const [drivingLicense, setDrivingLicense] = useState(user?.driving_license || '');
  const [citizenshipNo, setCitizenshipNo] = useState(user?.citizenship_no || '');

  // Rental agreement checkboxes
  const [confirmIdentity, setConfirmIdentity] = useState(false);
  const [confirmOriginalRetention, setConfirmOriginalRetention] = useState(false);
  const [confirmRentalTerms, setConfirmRentalTerms] = useState(false);

  // Booking & payment states
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<any>(null);
  const [bookingError, setBookingError] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [paymentInitInfo, setPaymentInitInfo] = useState<any>(null);
  const [receiptImage, setReceiptImage] = useState<string>('');
  const [receiptFileName, setReceiptFileName] = useState<string>('');
  const [receiptMimeType, setReceiptMimeType] = useState<string>('');
  const [transactionId, setTransactionId] = useState<string>('');
  const [submittedAmount, setSubmittedAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(todayStr);
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptSuccess, setReceiptSuccess] = useState('');

  useEffect(() => {
    if (user?.driving_license && !drivingLicense) setDrivingLicense(user.driving_license);
    if (user?.citizenship_no && !citizenshipNo) setCitizenshipNo(user.citizenship_no);
    if (user) {
      api.getCheckoutPaymentConfig()
        .then((res) => {
          if (res?.success && res.data) {
            setCheckoutConfig(res.data);
          }
        })
        .catch(() => {});
    } else {
      setCheckoutConfig(null);
    }
  }, [user]);

  useEffect(() => {
    async function loadVehicle() {
      if (!slug) return;
      setLoading(true);
      try {
        const [res, locRes, srvRes, capRes] = await Promise.all([
          api.getVehicleBySlug(slug),
          api.getLocations().catch(() => null),
          api.getServices().catch(() => null),
          api.getPaymentCapabilities().catch(() => null),
        ]);

        if (locRes?.success) setLocations(locRes.data || []);
        if (srvRes?.success) setServices(srvRes.data || []);
        if (capRes?.success && capRes.data) {
          setGatewayCapabilities(capRes.data);
          if (Array.isArray(capRes.data.accepted_methods) && capRes.data.accepted_methods.length > 0) {
            setPayMethod((prev) => (capRes.data.accepted_methods.includes(prev) ? prev : capRes.data.accepted_methods[0]));
          }
        }

        if (res.success && res.data) {
          const v = res.data;
          setVehicle(v);
          setActiveImage(v.image_url);
          if (v.pickup_locations?.[0]) {
            setPickupLoc(v.pickup_locations[0]);
            setDropoffLoc(v.pickup_locations[0]);
          }
          if (!v.self_drive && v.with_driver) {
            setSelfDrive(false);
            setHasDriver(true);
          }

          const [revRes, availRes, relRes] = await Promise.all([
            api.getVehicleReviews(v.id).catch(() => null),
            api.getVehicleAvailability(v.id).catch(() => null),
            api.getVehicles({ category: v.type, limit: 4 }).catch(() => null),
          ]);
          if (revRes?.success) setReviews(revRes.data || []);
          if (availRes?.success) setAvailabilityRanges(availRes.data?.booked_ranges || []);
          if (relRes?.success) {
            setRelatedVehicles((relRes.data || []).filter((item: any) => item.id !== v.id).slice(0, 3));
          }
        } else {
          setError('Vehicle not found.');
        }
      } catch (err: any) {
        setError(err.message || 'Vehicle fetch failed.');
      } finally {
        setLoading(false);
      }
    }
    loadVehicle();
  }, [slug]);

  // Live server quote update whenever dates/services/promo/driver change
  useEffect(() => {
    if (!vehicle || !pickupDate || !returnDate) {
      setQuote(null);
      return;
    }
    if (returnDate < pickupDate) {
      setQuote(null);
      return;
    }
    api
      .quoteBooking({
        vehicle_id: vehicle.id,
        start_date: pickupDate,
        end_date: returnDate,
        pickup_location: pickupLoc,
        dropoff_location: dropoffLoc,
        self_drive: selfDrive,
        has_driver: hasDriver,
        rental_unit: rentalUnit,
        hours,
        service_ids: selectedServiceIds,
        promo_code: appliedPromoCode || undefined,
      })
      .then((res) => {
        if (res.success) setQuote(res.data);
      })
      .catch(() => {});
  }, [vehicle, pickupDate, returnDate, pickupLoc, dropoffLoc, selfDrive, hasDriver, rentalUnit, hours, selectedServiceIds, appliedPromoCode]);

  const handleApplyPromo = async () => {
    setPromoFeedback('');
    if (!promoCodeInput.trim()) return;
    try {
      const res = await api.validatePromo(promoCodeInput.trim(), quote?.base_amount);
      if (res.success && res.data) {
        setAppliedPromoCode(res.data.code);
        setPromoFeedback(
          `Applied ${res.data.code}: ${
            res.data.discount_type === 'percent' ? `${res.data.discount_value}% off` : `Rs. ${Number(res.data.discount_value).toLocaleString()} off`
          }`
        );
      }
    } catch (err: any) {
      setAppliedPromoCode('');
      setPromoFeedback(err?.message || 'Invalid promo code.');
    }
  };

  const toggleService = (id: number) => {
    setSelectedServiceIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const compressImageFile = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
        return;
      }
      const img = new Image();
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      img.onload = () => {
        const maxWidth = 1600;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          resolve(img.src);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setBookingError('Receipt file size exceeds 10MB limit.');
        return;
      }
      const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
      if (!validMimes.includes(file.type.toLowerCase())) {
        setBookingError('Supported receipt formats: JPG, PNG, WEBP, or PDF.');
        return;
      }
      setBookingError('');
      setReceiptFileName(file.name);
      const base64Data = await compressImageFile(file);
      setReceiptImage(base64Data);
      setReceiptMimeType(file.type === 'application/pdf' ? 'application/pdf' : file.type.startsWith('image/') && file.type !== 'image/svg+xml' ? 'image/jpeg' : file.type);
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    if (pickupDate < todayStr) {
      setBookingError('Pickup date cannot be in the past.');
      return;
    }
    if (returnDate < pickupDate) {
      setBookingError('Return date cannot be earlier than pickup date.');
      return;
    }
    if (!destinationLoc.trim()) {
      setBookingError('Please enter your travel route or destination in Nepal.');
      return;
    }

    const licenseToUse = (drivingLicense || user.driving_license || '').trim();
    const citizenshipToUse = (citizenshipNo || user.citizenship_no || '').trim();

    if (selfDrive && (!licenseToUse || !citizenshipToUse)) {
      setBookingError('Driving license and citizenship/passport numbers are required for self-drive rentals.');
      return;
    }

    if (!confirmIdentity || !confirmOriginalRetention || !confirmRentalTerms) {
      setBookingError('Please confirm all 3 rental agreement & original document retention checkboxes.');
      return;
    }

    setBookingError('');
    setBookingLoading(true);
    try {
      const payload = {
        vehicle_id: vehicle.id,
        start_date: pickupDate,
        end_date: returnDate,
        rental_unit: rentalUnit,
        hours: rentalUnit === 'hourly' ? hours : undefined,
        pickup_location: pickupLoc,
        dropoff_location: dropoffLoc,
        destination_location: destinationLoc.trim(),
        self_drive: selfDrive,
        has_driver: hasDriver,
        service_ids: selectedServiceIds,
        promo_code: appliedPromoCode || undefined,
        payment_method: payMethod,
        driving_license: licenseToUse || null,
        citizenship_no: citizenshipToUse || null,
      };

      const res = await api.createBooking(payload);
      if (res.success) {
        setBookingSuccess(res.data);
        try {
          await api.acceptRentalAgreement({
            booking_id: res.data.id,
            confirm_identity_ownership: confirmIdentity,
            confirm_original_retention: confirmOriginalRetention,
            confirm_rental_terms: confirmRentalTerms,
          });
        } catch {}

        // Refresh checkout bank/QR config & initiate authoritative session metadata
        const [initRes, cfgRes] = await Promise.all([
          api.initiatePayment({ booking_id: res.data.id, gateway: payMethod }).catch(() => null),
          api.getCheckoutPaymentConfig().catch(() => null),
        ]);
        if (cfgRes?.success && cfgRes.data) setCheckoutConfig(cfgRes.data);
        if (initRes?.success && initRes.data) {
          setPaymentInitInfo(initRes.data);
          setSubmittedAmount(String(initRes.data.expected_amount ?? res.data.advance_required_amount ?? res.data.total_amount ?? ''));
        } else {
          setSubmittedAmount(String(res.data.advance_required_amount ?? res.data.total_amount ?? ''));
        }
        setPaymentDate(todayStr);
        setShowQrModal(true);
      } else {
        setBookingError(res.message || 'Booking failed.');
      }
    } catch (err: any) {
      setBookingError(err.message || 'These dates conflict with another reservation. Please select different dates.');
    } finally {
      setBookingLoading(false);
    }
  };

  const isElectronicMethod = payMethod === 'Bank QR Payment' || payMethod === 'Bank Transfer';

  const handleUploadPaymentReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingSuccess) return;
    if (isElectronicMethod && !transactionId.trim()) {
      setBookingError('Please enter your Bank / QR Transaction Reference number.');
      return;
    }
    if (isElectronicMethod && !receiptImage) {
      setBookingError(`Please upload your payment receipt screenshot or PDF for ${payMethod}.`);
      return;
    }

    setBookingError('');
    setUploadingReceipt(true);
    setReceiptSuccess('');
    try {
      const res = await api.submitManualPayment({
        booking_id: bookingSuccess.id,
        payment_method: payMethod,
        transaction_ref: transactionId.trim() || undefined,
        submitted_amount: submittedAmount ? Number(submittedAmount) : undefined,
        payment_date: paymentDate || todayStr,
        payment_notes: paymentNotes.trim() || undefined,
        receipt_file_data: receiptImage || undefined,
        receipt_file_name: receiptFileName || undefined,
        receipt_mime_type: receiptMimeType || undefined,
      });

      if (res.success) {
        setReceiptSuccess(
          res.message ||
            'Payment proof submitted! Status is Pending Verification until confirmed against our receiving bank account.'
        );
        setTimeout(() => navigate('/account'), 2000);
      }
    } catch (err: any) {
      setBookingError(err.message || 'Failed to submit payment verification details.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center animate-pulse">
        <div className="h-12 bg-stone-200 rounded-xl max-w-sm mx-auto mb-6" />
        <div className="h-96 bg-stone-100 rounded-2xl max-w-5xl mx-auto" />
      </div>
    );
  }

  if (error || !vehicle) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <h2 className="text-2xl font-serif font-bold text-navy-900 mb-2">Vehicle Not Found</h2>
        <p className="text-sm text-stone-500 mb-6">{error || 'The requested vehicle does not exist.'}</p>
        <Link to="/vehicles" className="px-4 py-2 bg-crimson-500 text-white font-medium text-xs rounded-lg">
          Back to Fleet
        </Link>
      </div>
    );
  }

  const galleryImages: string[] = Array.isArray(vehicle.image_gallery) && vehicle.image_gallery.length > 0
    ? vehicle.image_gallery
    : [vehicle.image_url];

  const isUnavailable = vehicle.availability_status === 'Rented' || vehicle.availability_status === 'Maintenance';
  const uniqueCities = Array.from(new Set([...(vehicle.pickup_locations || []), ...locations.map((l) => l.city)]));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SEO
        title={`${vehicle.name} Rental in Nepal | Rs. ${parseFloat(vehicle.price_per_day).toLocaleString()}/day | NepalDrive`}
        description={`Rent ${vehicle.brand} ${vehicle.model} (${vehicle.year}) across Nepal. ${vehicle.seats} seats, ${vehicle.transmission}, ${vehicle.fuel_type}.`}
      />

      {/* Breadcrumb */}
      <nav className="flex items-center space-x-2 text-xs font-mono text-stone-500 mb-6">
        <Link to="/" className="hover:text-crimson-500">Home</Link>
        <ChevronRight className="w-3 h-3" />
        <Link to="/vehicles" className="hover:text-crimson-500">Vehicles</Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-navy-900 font-semibold">{vehicle.name}</span>
      </nav>

      {isUnavailable && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-center gap-3 text-amber-950">
          <Lock className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="text-xs">
            <strong className="block font-serif text-sm">Vehicle Currently {vehicle.availability_status}</strong>
            <span>Check upcoming availability dates below or browse similar vehicles.</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Area (8 cols) */}
        <div className="lg:col-span-8 space-y-8 text-left">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden aspect-[16/9] bg-stone-100 border border-stone-200">
              <img
                src={activeImage || vehicle.image_url}
                alt={vehicle.name}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            {galleryImages.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`w-24 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      activeImage === imgUrl ? 'border-crimson-500' : 'border-stone-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl} alt={`${vehicle.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono text-crimson-500 font-semibold">
              {vehicle.brand} &middot; {vehicle.model} &middot; {vehicle.year}
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-navy-900">{vehicle.name}</h1>
            <div className="flex flex-wrap gap-4 text-xs font-mono text-stone-600">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-crimson-500" />
                Hubs: {vehicle.pickup_locations.join(', ')}
              </span>
              <span>Category: {vehicle.type}</span>
              <span>
                Status:{' '}
                <b className={vehicle.availability_status === 'Available' ? 'text-emerald-700' : 'text-amber-700'}>
                  {vehicle.availability_status}
                </b>
              </span>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed pt-2">{vehicle.description}</p>
          </div>

          {/* Technical Specs Grid */}
          <div className="space-y-3">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-navy-900">Specifications &amp; Comfort</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Transmission</span>
                <span className="font-bold text-navy-900">{vehicle.transmission}</span>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Fuel Type</span>
                <span className="font-bold text-navy-900">{vehicle.fuel_type}</span>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Seating</span>
                <span className="font-bold text-navy-900">{vehicle.seats} Passengers</span>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Air Conditioning</span>
                <span className="font-bold text-navy-900 flex items-center gap-1">
                  <Snowflake className="w-3.5 h-3.5 text-himalaya-500" />
                  {vehicle.has_ac !== false ? 'Dual Zone A/C' : 'N/A'}
                </span>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Luggage Capacity</span>
                <span className="font-bold text-navy-900 flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-stone-500" />
                  {vehicle.luggage_capacity ?? 3} Standard Bags
                </span>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-stone-200">
                <span className="block text-[10px] text-stone-400 uppercase">Refundable Deposit</span>
                <span className="font-bold text-navy-900 tabular-nums">
                  Rs. {parseFloat(vehicle.security_deposit).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Policies & Live Availability Calendar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-3 text-xs">
              <h2 className="font-mono font-bold uppercase text-navy-900">Rental, Mileage &amp; Cancellation Policies</h2>
              <div className="space-y-2 text-stone-600">
                <div>
                  <strong className="text-navy-900 block">Mileage Limit:</strong>
                  <span>{vehicle.mileage_limit || 'Unlimited km within Nepal highways'}</span>
                </div>
                <div>
                  <strong className="text-navy-900 block">Fuel Policy:</strong>
                  <span>{vehicle.fuel_policy || 'Full-to-Full'}</span>
                </div>
                <div>
                  <strong className="text-navy-900 block">Cancellation Rule:</strong>
                  <span>{vehicle.cancellation_policy || 'Free cancellation up to 24 hours before pickup; 20% fee within 24 hours.'}</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-3 text-xs">
              <h2 className="font-mono font-bold uppercase text-navy-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-crimson-500" />
                Live Availability Schedule
              </h2>
              {availabilityRanges.length === 0 ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 font-mono">
                  Open availability — no upcoming conflicting reservations on calendar.
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-stone-500">Reserved dates (unavailable for overlapping booking):</p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto font-mono">
                    {availabilityRanges.map((r) => (
                      <div key={r.id} className="px-3 py-1.5 bg-red-50 border border-red-200 rounded text-red-900 flex justify-between">
                        <span>{String(r.start_date).slice(0, 10)} &rarr; {String(r.end_date).slice(0, 10)}</span>
                        <span className="uppercase text-[10px] font-bold">{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          <div className="space-y-4 pt-4 border-t border-stone-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif font-bold text-navy-900 flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                Verified Customer Reviews ({reviews.length})
              </h2>
              <span className="font-mono font-bold text-sm text-navy-900">{vehicle.rating} / 5.0</span>
            </div>
            {reviews.length === 0 ? (
              <div className="p-6 bg-white rounded-xl border border-stone-200 text-center text-xs font-mono text-stone-500">
                No reviews yet for this vehicle.
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-stone-200 bg-white space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar user={{ full_name: r.author_name, avatar_index: r.avatar_index }} size="sm" />
                        <div>
                          <span className="font-bold text-navy-900 block">{r.author_name}</span>
                          <span className="text-[10px] text-stone-400 font-mono">{new Date(r.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-amber-800 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> {r.rating}.0
                      </span>
                    </div>
                    <p className="text-stone-700 leading-relaxed pl-10">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Related Vehicles */}
          {relatedVehicles.length > 0 && (
            <div className="space-y-4 pt-6 border-t border-stone-200">
              <h2 className="text-xl font-serif font-bold text-navy-900">Similar {vehicle.type} Options</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relatedVehicles.map((rel) => (
                  <Link
                    key={rel.id}
                    to={`/vehicles/${rel.slug}`}
                    className="bg-white border border-stone-200 hover:border-navy-700 rounded-xl overflow-hidden flex flex-col"
                  >
                    <img src={rel.image_url} alt={rel.name} className="w-full h-32 object-cover" />
                    <div className="p-3.5">
                      <div className="font-serif font-bold text-sm text-navy-900 truncate">{rel.name}</div>
                      <div className="text-xs font-mono text-crimson-600 font-bold mt-1 tabular-nums">
                        Rs. {parseFloat(rel.price_per_day).toLocaleString()} / day
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Area: Booking Widget (4 cols) */}
        <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-stone-200 sticky top-20 shadow-sm text-left space-y-5">
          <div className="border-b border-stone-100 pb-4 flex items-baseline justify-between">
            <div>
              <span className="block text-[10px] font-mono text-stone-400 uppercase">Daily Rental Rate</span>
              <span className="text-2xl font-mono font-bold text-navy-900 tabular-nums">
                Rs. {parseFloat(vehicle.price_per_day).toLocaleString()}
              </span>
              <span className="text-xs text-stone-500 font-mono"> / day</span>
            </div>
            <span className="text-[11px] font-mono text-stone-500">Weekly -10% &middot; Monthly -20%</span>
          </div>

          {bookingSuccess ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-navy-900">Reservation #{bookingSuccess.id} Logged</h3>
              <p className="text-xs text-stone-600">
                Complete payment or upload your transfer receipt to confirm dates.
              </p>

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-left text-xs font-mono space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-500">Total Payable:</span>
                  <span className="font-bold text-crimson-600 tabular-nums">
                    Rs. {parseFloat(bookingSuccess.total_amount).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Status:</span>
                  <span className="font-bold text-amber-700">{bookingSuccess.payment_status}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="w-full py-3 bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-amber-400" />
                Complete Payment / Upload Receipt
              </button>

              <Link
                to="/account"
                className="block w-full py-2.5 text-stone-700 border border-stone-200 font-semibold text-xs rounded-lg"
              >
                Manage in My Account
              </Link>
            </div>
          ) : (
            <form onSubmit={handleBookingSubmit} className="space-y-4 text-xs font-mono">
              {/* Rental Plan */}
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Rental Plan</label>
                <div className="grid grid-cols-4 gap-1">
                  {(['daily', 'hourly', 'weekly', 'monthly'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setRentalUnit(unit)}
                      className={`py-1.5 rounded-lg border text-[11px] capitalize cursor-pointer ${
                        rentalUnit === unit
                          ? 'bg-navy-900 text-white border-navy-900 font-bold'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </div>

              {rentalUnit === 'hourly' && (
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Duration Hours (Same-day)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                  />
                </div>
              )}

              {/* Pickup & Return Locations */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Pickup Hub</label>
                  <select
                    value={pickupLoc}
                    onChange={(e) => setPickupLoc(e.target.value)}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                  >
                    {uniqueCities.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                    <option value="Tribhuvan International Airport (TIA)">Kathmandu Airport (TIA)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Return Hub</label>
                  <select
                    value={dropoffLoc}
                    onChange={(e) => setDropoffLoc(e.target.value)}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                  >
                    {uniqueCities.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                    <option value="Tribhuvan International Airport (TIA)">Kathmandu Airport (TIA)</option>
                  </select>
                </div>
              </div>

              {/* Destination */}
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Destination / Route *</label>
                <input
                  type="text"
                  value={destinationLoc}
                  onChange={(e) => setDestinationLoc(e.target.value)}
                  className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                  required
                />
                <div className="flex flex-wrap gap-1 pt-1">
                  {POPULAR_DESTINATIONS.slice(0, 3).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDestinationLoc(d)}
                      className="text-[10px] px-2 py-0.5 bg-stone-100 hover:bg-stone-200 rounded text-stone-600 cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Pickup Date *</label>
                  <input
                    type="date"
                    min={todayStr}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Return Date *</label>
                  <input
                    type="date"
                    min={pickupDate || todayStr}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg"
                    required
                  />
                </div>
              </div>

              {/* Driver Formula */}
              <div className="space-y-1.5 pt-2 border-t border-stone-100">
                <label className="block text-[10px] font-bold text-stone-500 uppercase">Driver Option</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!vehicle.self_drive}
                    onClick={() => {
                      setSelfDrive(true);
                      setHasDriver(false);
                    }}
                    className={`p-2 rounded-lg border font-semibold cursor-pointer ${
                      selfDrive ? 'bg-navy-900 text-white border-navy-900' : 'bg-stone-50 text-stone-600 border-stone-200 disabled:opacity-40'
                    }`}
                  >
                    Self-Drive
                  </button>
                  <button
                    type="button"
                    disabled={!vehicle.with_driver}
                    onClick={() => {
                      setSelfDrive(false);
                      setHasDriver(true);
                    }}
                    className={`p-2 rounded-lg border font-semibold cursor-pointer ${
                      hasDriver ? 'bg-navy-900 text-white border-navy-900' : 'bg-stone-50 text-stone-600 border-stone-200 disabled:opacity-40'
                    }`}
                  >
                    With Driver
                  </button>
                </div>
              </div>

              {/* Additional Services */}
              {services.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-stone-100">
                  <label className="block text-[10px] font-bold text-stone-500 uppercase">Optional Add-Ons</label>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {services.map((srv) => (
                      <label key={srv.id} className="flex items-center justify-between gap-2 p-2 bg-stone-50 rounded-lg border border-stone-200 cursor-pointer">
                        <span className="flex items-center gap-2 font-sans text-stone-700">
                          <input
                            type="checkbox"
                            checked={selectedServiceIds.includes(srv.id)}
                            onChange={() => toggleService(srv.id)}
                            className="rounded text-crimson-500"
                          />
                          {srv.name}
                        </span>
                        <span className="font-bold text-navy-900 tabular-nums">
                          Rs. {Number(srv.price).toLocaleString()} {srv.price_type === 'per_day' ? '/d' : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Promo Code */}
              <div className="pt-2 border-t border-stone-100 space-y-1.5">
                <label className="block text-[10px] font-bold text-stone-500 uppercase">Promo Code</label>
                <div className="flex gap-2">
                  <div className="relative flex-grow flex items-center">
                    <Tag className="w-3.5 h-3.5 text-stone-400 absolute left-2.5" />
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g. NEPAL10"
                      className="w-full pl-8 pr-2 py-2 bg-stone-50 border border-stone-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-3 py-2 bg-stone-900 text-white rounded-lg font-semibold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && <p className="text-[11px] text-emerald-700">{promoFeedback}</p>}
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                >
                  {(gatewayCapabilities?.accepted_methods || [
                    'Bank QR Payment',
                    'Bank Transfer',
                    'Cash at Rental Office',
                    'Cash at Vehicle Pickup',
                  ]).map((method: string) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                  {gatewayCapabilities?.esewa_configured && <option value="eSewa">eSewa Wallet (Live Gateway)</option>}
                  {gatewayCapabilities?.khalti_configured && <option value="Khalti">Khalti Wallet (Live Gateway)</option>}
                </select>
              </div>

              {/* Conditional Identification Credentials */}
              <div className="space-y-2.5 pt-2 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-navy-900 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-crimson-500" />
                    {selfDrive ? 'License & ID (Required for Self-Drive)' : 'ID Details (Optional with Driver)'}
                  </span>
                  {user?.is_verified && (
                    <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3" /> Verified
                    </span>
                  )}
                </div>

                {selfDrive ? (
                  <>
                    <input
                      type="text"
                      value={drivingLicense}
                      onChange={(e) => setDrivingLicense(e.target.value)}
                      placeholder="Driving License Number *"
                      className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                      required
                    />
                    <input
                      type="text"
                      value={citizenshipNo}
                      onChange={(e) => setCitizenshipNo(e.target.value)}
                      placeholder="Citizenship / Passport Number *"
                      className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                      required
                    />
                  </>
                ) : (
                  <p className="text-[11px] font-sans text-stone-500 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                    Chauffeur-driven booking selected: personal driving license is not required.
                  </p>
                )}
              </div>

              {/* Authoritative Quote Breakdown */}
              {quote && (
                <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Base Rental ({quote.days} Days):</span>
                    <span className="tabular-nums">Rs. {quote.base_amount.toLocaleString()}</span>
                  </div>
                  {quote.applied_plan_note && (
                    <div className="text-[10px] text-emerald-700 font-semibold">{quote.applied_plan_note}</div>
                  )}
                  {quote.driver_amount > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Driver Allowance:</span>
                      <span className="tabular-nums">Rs. {quote.driver_amount.toLocaleString()}</span>
                    </div>
                  )}
                  {quote.pickup_fee > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Intercity Drop-off Fee:</span>
                      <span className="tabular-nums">Rs. {quote.pickup_fee.toLocaleString()}</span>
                    </div>
                  )}
                  {quote.services_amount > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Add-on Services:</span>
                      <span className="tabular-nums">Rs. {quote.services_amount.toLocaleString()}</span>
                    </div>
                  )}
                  {quote.discount_amount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Promo Discount ({quote.applied_promo_code}):</span>
                      <span className="tabular-nums">- Rs. {quote.discount_amount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-600 pt-1 border-t border-stone-200">
                    <span>Rental Subtotal:</span>
                    <span className="font-semibold tabular-nums">Rs. {quote.rental_subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Refundable Security Deposit:</span>
                    <span className="tabular-nums">Rs. {quote.security_deposit.toLocaleString()}</span>
                  </div>
                  <hr className="border-stone-200" />
                  <div className="flex justify-between font-bold text-navy-900 text-sm">
                    <span>Total Booking Value:</span>
                    <span className="tabular-nums">Rs. {quote.total_amount.toLocaleString()}</span>
                  </div>
                  {quote.advance_required_amount !== undefined && (
                    <div className="pt-1.5 border-t border-stone-200 space-y-1">
                      <div className="flex justify-between font-bold text-crimson-600">
                        <span>
                          Advance Payable Now (
                          {quote.advance_rule?.type === 'fixed'
                            ? 'Fixed'
                            : `${quote.advance_rule?.value ?? 30}%`}
                          ):
                        </span>
                        <span className="tabular-nums">Rs. {Number(quote.advance_required_amount).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-stone-500">
                        <span>Remaining Balance After Advance:</span>
                        <span className="tabular-nums">
                          Rs. {Math.max(0, Number(quote.total_amount) - Number(quote.advance_required_amount)).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <RentalAgreementSection
                confirmIdentity={confirmIdentity}
                onConfirmIdentityChange={setConfirmIdentity}
                confirmOriginalRetention={confirmOriginalRetention}
                onConfirmOriginalRetentionChange={setConfirmOriginalRetention}
                confirmRentalTerms={confirmRentalTerms}
                onConfirmRentalTermsChange={setConfirmRentalTerms}
              />

              {bookingError && (
                <div className="text-xs text-crimson-700 bg-crimson-50 border border-crimson-200 p-3 rounded-lg flex items-start gap-2 font-sans">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bookingError}</span>
                </div>
              )}

              {user ? (
                <button
                  type="submit"
                  disabled={bookingLoading || isUnavailable}
                  className="w-full py-3 bg-crimson-500 hover:bg-crimson-600 text-white font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isUnavailable ? `Vehicle ${vehicle.availability_status}` : bookingLoading ? 'Creating Reservation...' : 'Confirm & Proceed to Payment'}
                </button>
              ) : (
                <Link
                  to="/login"
                  className="block w-full py-3 bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs text-center rounded-lg"
                >
                  Sign In to Book This Vehicle
                </Link>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Manual Payment Verification & QR Receipt Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl border border-stone-200 max-w-lg w-full space-y-4 text-left shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-serif font-bold text-lg text-navy-900">
                  Submit Payment Proof &middot; {payMethod}
                </h3>
                <p className="text-[11px] font-mono text-stone-500">
                  Booking #{bookingSuccess?.id} &middot; Ref: {paymentInitInfo?.transaction_ref || 'Pending'} &middot; Manual Admin Verification
                </p>
              </div>
              <button type="button" onClick={() => setShowQrModal(false)} className="text-stone-400 hover:text-navy-900 text-xl leading-none cursor-pointer">
                &times;
              </button>
            </div>

            {/* Authoritative Expected Advance & Total Summary */}
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <span className="text-[10px] uppercase text-stone-500 block">Payable Advance Due</span>
                <span className="text-base font-bold text-crimson-600 tabular-nums">
                  Rs. {Number(paymentInitInfo?.expected_amount ?? bookingSuccess?.advance_required_amount ?? bookingSuccess?.total_amount ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase text-stone-500 block">Total Booking Value</span>
                <span className="text-sm font-bold text-navy-900 tabular-nums">
                  Rs. {Number(bookingSuccess?.total_amount ?? 0).toLocaleString()}
                </span>
                <span className="block text-[10px] text-stone-500 tabular-nums">
                  Balance Later: Rs. {Math.max(0, Number(bookingSuccess?.total_amount ?? 0) - Number(paymentInitInfo?.expected_amount ?? bookingSuccess?.advance_required_amount ?? 0)).toLocaleString()}
                </span>
              </div>
            </div>

            {/* If live eSewa or Khalti checkout form/url returned by server */}
            {paymentInitInfo?.form_action && paymentInitInfo?.form_fields && (
              <form action={paymentInitInfo.form_action} method="POST" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                {Object.entries(paymentInitInfo.form_fields).map(([k, v]) => (
                  <input key={k} type="hidden" name={k} value={String(v)} />
                ))}
                <button type="submit" className="w-full py-2.5 bg-emerald-600 text-white font-semibold text-xs rounded-lg cursor-pointer">
                  Continue to Live eSewa Gateway &rarr;
                </button>
              </form>
            )}
            {paymentInitInfo?.payment_url && (
              <a
                href={paymentInitInfo.payment_url}
                className="block w-full py-2.5 bg-purple-700 text-white text-center font-semibold text-xs rounded-lg"
              >
                Continue to Live Khalti Checkout &rarr;
              </a>
            )}

            {/* Admin-Configured Bank QR & Account Details */}
            {payMethod === 'Bank QR Payment' && (
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center gap-2 font-serif font-bold text-sm text-navy-900">
                  <QrCode className="w-4 h-4 text-crimson-500" />
                  Receiving Bank QR Code
                </div>
                {checkoutConfig?.qr_image_url ? (
                  <div className="flex flex-col items-center bg-white p-3 rounded-xl border border-stone-200">
                    <img
                      src={checkoutConfig.qr_image_url}
                      alt="Authorized Bank Payment QR"
                      className="max-h-56 w-auto object-contain rounded"
                    />
                  </div>
                ) : (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                    Bank QR image has not yet been uploaded by the administrator. Please check the bank transfer details below or choose Cash payment.
                  </div>
                )}
              </div>
            )}

            {(payMethod === 'Bank QR Payment' || payMethod === 'Bank Transfer') && (
              <div className="p-3.5 bg-navy-950 text-white rounded-xl space-y-1 text-xs font-mono">
                <div className="text-[10px] uppercase tracking-wider text-stone-300 font-bold mb-1">
                  Configured Bank Account Details
                </div>
                {checkoutConfig?.bank_name || checkoutConfig?.account_number ? (
                  <>
                    {checkoutConfig.bank_name && <div>Bank: <b>{checkoutConfig.bank_name}</b></div>}
                    {checkoutConfig.account_holder && <div>Account Holder: <b>{checkoutConfig.account_holder}</b></div>}
                    {checkoutConfig.account_number && <div>Account No.: <b>{checkoutConfig.account_number}</b></div>}
                    {checkoutConfig.branch && <div>Branch: <b>{checkoutConfig.branch}</b></div>}
                  </>
                ) : (
                  <div className="text-amber-200 font-sans">
                    Bank account details are being finalized by administration. Contact our office desk or choose Cash at Rental Office / Pickup.
                  </div>
                )}
              </div>
            )}

            {(checkoutConfig?.payment_instructions || paymentInitInfo?.instructions) && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950">
                {checkoutConfig?.payment_instructions || paymentInitInfo?.instructions}
              </div>
            )}

            {bookingError && (
              <div className="p-3 bg-crimson-50 border border-crimson-200 rounded-lg text-xs text-crimson-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bookingError}</span>
              </div>
            )}

            {receiptSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs space-y-1">
                <div className="font-bold">Submitted — Pending Verification</div>
                <div>{receiptSuccess}</div>
              </div>
            ) : (
              <form onSubmit={handleUploadPaymentReceipt} className="space-y-3 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-stone-700 uppercase mb-1">Amount Paid (NPR) *</label>
                    <input
                      type="number"
                      min={1}
                      step="1"
                      value={submittedAmount}
                      onChange={(e) => setSubmittedAmount(e.target.value)}
                      className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg tabular-nums"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 uppercase mb-1">Payment Date *</label>
                    <input
                      type="date"
                      max={todayStr}
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 uppercase mb-1">
                    Transaction Reference / UTR {isElectronicMethod ? '*' : '(Optional for Cash)'}
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder={isElectronicMethod ? 'e.g. FONEPAY-89120312 or Bank Ref' : 'e.g. Office Counter / Cash on Pickup'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg"
                    required={isElectronicMethod}
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 uppercase mb-1">
                    Payment Receipt (JPG/PNG/WEBP/PDF) {isElectronicMethod ? '*' : '(Optional)'}
                  </label>
                  <label className="border-2 border-dashed border-stone-300 rounded-xl p-4 flex flex-col items-center justify-center gap-1 bg-stone-50 cursor-pointer">
                    <UploadCloud className="w-5 h-5 text-stone-400" />
                    <span className="text-stone-600 font-sans text-center">
                      {receiptFileName || 'Upload payment screenshot or bank voucher (max 10 MB)'}
                    </span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={handleReceiptFileChange} className="hidden" />
                  </label>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 uppercase mb-1">Notes (Optional)</label>
                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Sender bank name or remarks"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg font-sans"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(false)}
                    className="w-1/3 py-2.5 border border-stone-200 rounded-lg cursor-pointer"
                  >
                    Later
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingReceipt}
                    className="w-2/3 py-2.5 bg-crimson-500 hover:bg-crimson-600 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {uploadingReceipt ? 'Submitting...' : 'Submit for Verification'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
