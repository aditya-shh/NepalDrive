import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { api } from '../services/api';
import SEO from '../components/SEO';
import {
  ShieldCheck,
  ShieldAlert,
  CreditCard,
  Clock,
  FileText,
  CheckCircle,
  Star,
  MessageSquare,
  Car,
  LogOut,
  Check,
  Sparkles,
  UploadCloud,
  AlertTriangle,
  Eye,
  Trash2,
  RefreshCw,
  Download,
  Heart,
  Bell,
  Settings,
  Printer,
  Calendar,
  Compass,
  X,
  KeyRound,
} from 'lucide-react';
import UserAvatar from '../components/UserAvatar';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import { NEPAL_AVATARS, getAvatarForUser } from '../utils/avatars';

export default function Account() {
  const { user, loading, logout, reloadUser, updateToken } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'rentals' | 'payments' | 'saved' | 'documents' | 'reviews' | 'notifications' | 'settings'>('rentals');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'ALL' | 'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');

  const [bookings, setBookings] = useState<any[]>([]);
  const [packageBookings, setPackageBookings] = useState<any[]>([]);
  const [myPayments, setMyPayments] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [myReviews, setMyReviews] = useState<any[]>([]);
  const [myDocuments, setMyDocuments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [fetchingBookings, setFetchingBookings] = useState(true);
  const [fetchingDocuments, setFetchingDocuments] = useState(false);

  // Invoice Modal
  const [invoiceData, setInvoiceData] = useState<any>(null);

  // Extend / Modify Booking Modal
  const [extendModalBooking, setExtendModalBooking] = useState<any>(null);
  const [extendEndDate, setExtendEndDate] = useState('');
  const [extendDropoff, setExtendDropoff] = useState('');
  const [extendLoading, setExtendLoading] = useState(false);

  // Cancel Modal
  const [cancelModalBooking, setCancelModalBooking] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);

  // Honest Payment Initiation & Receipt Modal
  const todayStr = new Date().toISOString().slice(0, 10);
  const [checkoutConfig, setCheckoutConfig] = useState<any>(null);
  const [gatewayCapabilities, setGatewayCapabilities] = useState<any>(null);
  const [paymentModalBooking, setPaymentModalBooking] = useState<any>(null);
  const [paymentGateway, setPaymentGateway] = useState<string>('Bank QR Payment');
  const [paymentInitRes, setPaymentInitRes] = useState<any>(null);
  const [receiptTxId, setReceiptTxId] = useState('');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayStr);
  const [receiptNotes, setReceiptNotes] = useState('');
  const [receiptFileImg, setReceiptFileImg] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptMimeType, setReceiptMimeType] = useState('');
  const [receiptSubmitting, setReceiptSubmitting] = useState(false);
  const [paymentModalError, setPaymentModalError] = useState('');
  const [paymentNotice, setPaymentNotice] = useState('');
  const [previewReceiptPayment, setPreviewReceiptPayment] = useState<any | null>(null);

  // Document upload state
  const [uploadDocType, setUploadDocType] = useState('citizenship_front');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string>('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [selectedDocForPreview, setSelectedDocForPreview] = useState<any | null>(null);
  const [replacingDocId, setReplacingDocId] = useState<number | null>(null);

  // Review modal state
  const [reviewModalBooking, setReviewModalBooking] = useState<any | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');

  // Profile & Change Password states
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileLicense, setProfileLicense] = useState('');
  const [profileCitizenship, setProfileCitizenship] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');

  // Avatar picker modal
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [updatingAvatar, setUpdatingAvatar] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
    }
    if (user) {
      setProfileName(user.full_name || '');
      setProfilePhone(user.phone || '');
      setProfileLicense(user.driving_license || '');
      setProfileCitizenship(user.citizenship_no || '');
    }
  }, [user, loading, navigate]);

  const loadAccountData = async () => {
    if (!user) return;
    setFetchingBookings(true);
    try {
      const [bRes, pkgRes, payRes, favRes, rRes, nRes, cfgRes, capRes] = await Promise.all([
        api.getBookings().catch(() => null),
        api.getMyPackageBookings().catch(() => null),
        api.getMyPayments().catch(() => null),
        api.getFavorites().catch(() => null),
        api.getMyReviews().catch(() => null),
        api.getNotifications().catch(() => null),
        api.getCheckoutPaymentConfig().catch(() => null),
        api.getPaymentCapabilities().catch(() => null),
      ]);
      if (bRes?.success) setBookings(bRes.data || []);
      if (pkgRes?.success) setPackageBookings(pkgRes.data || []);
      if (payRes?.success) setMyPayments(payRes.data || []);
      if (favRes?.success) setFavorites(favRes.data || []);
      if (rRes?.success) setMyReviews(rRes.data || []);
      if (nRes?.success) setNotifications(nRes.data || []);
      if (cfgRes?.success) setCheckoutConfig(cfgRes.data);
      if (capRes?.success) setGatewayCapabilities(capRes.data);
    } finally {
      setFetchingBookings(false);
    }
  };

  const loadUserDocuments = async () => {
    if (!user) return;
    setFetchingDocuments(true);
    try {
      const res = await api.getMyDocuments();
      if (res.success) setMyDocuments(res.data || []);
    } finally {
      setFetchingDocuments(false);
    }
  };

  useEffect(() => {
    loadAccountData();
    loadUserDocuments();
  }, [user]);

  const handleViewBookingDetails = async (id: number) => {
    try {
      const res = await api.getBookingDetails(id);
      if (res.success) {
        setSelectedBooking(res.data);
        setPaymentNotice('');
      }
    } catch {}
  };

  const handleOpenInvoice = async (id: number) => {
    try {
      const res = await api.getBookingInvoice(id);
      if (res.success) setInvoiceData(res.data);
    } catch {}
  };

  const handleStartPayment = async (booking: any, gateway: string) => {
    setPaymentGateway(gateway);
    setPaymentModalBooking(booking);
    setPaymentInitRes(null);
    setPaymentModalError('');
    setReceiptTxId('');
    setReceiptNotes('');
    setReceiptFileImg('');
    setReceiptFileName('');
    setReceiptMimeType('');
    setReceiptDate(todayStr);

    const remaining = Math.max(0, Number(booking.remaining_balance ?? (Number(booking.total_amount) - Number(booking.paid_amount || 0))));
    const advReq = Number(booking.advance_required_amount ?? booking.total_amount);
    const advDue = Math.max(0, advReq - Number(booking.paid_amount || 0));
    setReceiptAmount(String(advDue > 0 ? advDue : remaining));

    try {
      const [res, cfgRes] = await Promise.all([
        api.initiatePayment({ booking_id: booking.id, gateway }),
        api.getCheckoutPaymentConfig().catch(() => null),
      ]);
      if (cfgRes?.success) setCheckoutConfig(cfgRes.data);
      if (res?.success && res.data) {
        setPaymentInitRes(res.data);
        if (res.data.expected_amount !== undefined) {
          setReceiptAmount(String(res.data.expected_amount));
        }
      }
    } catch (err: any) {
      setPaymentModalError(err?.message || 'Unable to initiate payment session.');
    }
  };

  const handlePaymentReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPaymentModalError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setPaymentModalError('Receipt file size must be under 10 MB.');
      return;
    }
    const valid = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!valid.includes(file.type.toLowerCase())) {
      setPaymentModalError('Accepted receipt formats: JPG, PNG, WEBP, PDF.');
      return;
    }
    setReceiptFileName(file.name);
    setReceiptMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => setReceiptFileImg(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleReceiptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalBooking) return;
    const isElectronic = paymentGateway === 'Bank QR Payment' || paymentGateway === 'Bank Transfer';
    if (isElectronic && !receiptTxId.trim()) {
      setPaymentModalError('Please enter your Transaction Reference / Bank UTR number.');
      return;
    }
    if (isElectronic && !receiptFileImg) {
      setPaymentModalError(`Please upload a payment receipt screenshot or PDF for ${paymentGateway}.`);
      return;
    }
    setReceiptSubmitting(true);
    setPaymentModalError('');
    try {
      const res = await api.submitManualPayment({
        booking_id: paymentModalBooking.id,
        payment_method: paymentGateway,
        transaction_ref: receiptTxId.trim() || undefined,
        submitted_amount: receiptAmount ? Number(receiptAmount) : undefined,
        payment_date: receiptDate || todayStr,
        payment_notes: receiptNotes.trim() || undefined,
        receipt_file_data: receiptFileImg || undefined,
        receipt_file_name: receiptFileName || undefined,
        receipt_mime_type: receiptMimeType || undefined,
      });
      if (res.success) {
        setPaymentNotice(res.message);
        await loadAccountData();
        await handleViewBookingDetails(paymentModalBooking.id);
        setPaymentModalBooking(null);
      }
    } catch (err: any) {
      setPaymentModalError(err?.message || 'Failed to submit payment proof.');
    } finally {
      setReceiptSubmitting(false);
    }
  };

  const handleExtendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendModalBooking) return;
    setExtendLoading(true);
    try {
      const res = await api.modifyBooking(extendModalBooking.id, {
        end_date: extendEndDate,
        dropoff_location: extendDropoff || undefined,
      });
      if (res.success) {
        setExtendModalBooking(null);
        await loadAccountData();
        if (selectedBooking?.id === extendModalBooking.id) {
          handleViewBookingDetails(extendModalBooking.id);
        }
      }
    } catch (err: any) {
      setPaymentNotice(err?.message || 'Could not update booking dates.');
    } finally {
      setExtendLoading(false);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModalBooking) return;
    setCancelLoading(true);
    try {
      const res = await api.cancelBooking(cancelModalBooking.id, cancelReason || 'Cancelled by customer');
      if (res.success) {
        setPaymentNotice(
          res.data?.within_free_window
            ? `Booking #${cancelModalBooking.id} cancelled within free cancellation window.`
            : `Booking #${cancelModalBooking.id} cancelled (Rs. ${Number(res.data?.cancellation_fee || 0).toLocaleString()} late fee applied).`
        );
        setCancelModalBooking(null);
        setCancelReason('');
        await loadAccountData();
        if (selectedBooking?.id === cancelModalBooking.id) {
          handleViewBookingDetails(cancelModalBooking.id);
        }
      }
    } catch (err: any) {
      setPaymentNotice(err?.message || 'Cancellation failed.');
    } finally {
      setCancelLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    setUploadSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Maximum allowed size is 10MB.');
      return;
    }
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf'];
    if (!validMimes.includes(file.type.toLowerCase())) {
      setUploadError('Supported formats: JPG, PNG, WEBP, PDF.');
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setFileBase64(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleUploadDocumentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !fileBase64) return;
    setUploadLoading(true);
    setUploadError('');
    setUploadSuccess('');
    try {
      const res = await api.uploadDocument({
        document_type: uploadDocType,
        file_data: fileBase64,
        file_name: selectedFile.name,
        mime_type: selectedFile.type,
      });
      if (res.success) {
        setUploadSuccess(res.message);
        setSelectedFile(null);
        setFileBase64('');
        setReplacingDocId(null);
        loadUserDocuments();
        reloadUser();
      } else {
        setUploadError(res.message || 'Upload failed.');
      }
    } catch (err: any) {
      setUploadError(err.message || 'Upload error.');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleDeleteDocument = async (docId: number) => {
    if (!confirm('Remove this pending document?')) return;
    try {
      await api.deleteDocument(docId);
      loadUserDocuments();
    } catch {}
  };

  const handleSelectAvatar = async (avatarIndex: number) => {
    setUpdatingAvatar(true);
    try {
      const res = await api.updateProfile({ avatar_index: avatarIndex });
      if (res.success) {
        setShowAvatarPicker(false);
        reloadUser();
      }
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await api.updateProfile({
        full_name: profileName,
        phone: profilePhone,
        driving_license: profileLicense,
        citizenship_no: profileCitizenship,
      });
      if (res.success) {
        setProfileMsg('Profile saved successfully.');
        reloadUser();
      }
    } catch (err: any) {
      setProfileMsg(err?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg('');
    if (newPassword !== confirmNewPassword) {
      setPasswordMsg('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      if (res.success) {
        if (res.token) updateToken(res.token);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setPasswordMsg('Password updated! All older sessions have been signed out.');
      }
    } catch (err: any) {
      setPasswordMsg(err?.message || 'Password change failed.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewModalBooking) return;
    setSubmittingReview(true);
    setReviewMessage('');
    try {
      const res = await api.submitReview({
        booking_id: reviewModalBooking.id,
        vehicle_id: reviewModalBooking.vehicle_id,
        rating: reviewRating,
        comment: reviewComment,
      });
      if (res.success) {
        setReviewMessage('Review published!');
        setTimeout(() => {
          setReviewModalBooking(null);
          setReviewComment('');
          loadAccountData();
        }, 1200);
      }
    } catch (err: any) {
      setReviewMessage(err?.message || 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading || !user) {
    return <div className="py-24 text-center">Loading account...</div>;
  }

  const currentAvatar = getAvatarForUser(user);
  const filteredBookings = bookings.filter((b) => {
    if (bookingStatusFilter === 'ALL') return true;
    if (bookingStatusFilter === 'UPCOMING') return ['Pending', 'Awaiting Payment', 'Confirmed', 'Approved'].includes(b.status);
    if (bookingStatusFilter === 'ACTIVE') return b.status === 'Active';
    if (bookingStatusFilter === 'COMPLETED') return b.status === 'Completed';
    if (bookingStatusFilter === 'CANCELLED') return ['Cancelled', 'Rejected', 'Refunded'].includes(b.status);
    return true;
  });

  const unreadNotifications = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-left">
      <SEO title="My Account & Rentals | NepalDrive" description="Manage your NepalDrive vehicle reservations, invoices, payments, saved vehicles, KYC documents, and settings." noindex />

      {/* Top Profile Header */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative group cursor-pointer" onClick={() => setShowAvatarPicker(true)}>
            <UserAvatar user={user} size="lg" showBadge />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-serif font-bold text-navy-900">{user.full_name}</h1>
              <span className="text-[11px] font-mono font-semibold text-stone-500 uppercase">{user.role}</span>
            </div>
            <p className="text-xs text-stone-500 font-mono">
              {user.email} &middot; {user.phone || 'No phone on file'}
            </p>
            <p className="text-[11px] font-mono text-stone-500">
              Persona: <b>{currentAvatar.name}</b>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.is_verified ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              KYC Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Complete KYC Verification
            </button>
          )}
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="px-3.5 py-2 text-xs font-semibold text-stone-700 hover:text-crimson-600 border border-stone-200 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {[
          { id: 'rentals', label: `My Bookings (${bookings.length})`, icon: Car },
          { id: 'payments', label: `Payments (${myPayments.length})`, icon: CreditCard },
          { id: 'saved', label: `Saved (${favorites.length})`, icon: Heart },
          { id: 'documents', label: `KYC Documents (${myDocuments.length})`, icon: FileText },
          { id: 'reviews', label: `Reviews (${myReviews.length})`, icon: Star },
          { id: 'notifications', label: `Alerts${unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}`, icon: Bell },
          { id: 'settings', label: 'Settings & Password', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                activeTab === tab.id ? 'bg-navy-900 text-white' : 'bg-white border border-stone-200 text-stone-700 hover:border-navy-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {paymentNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-mono rounded-xl flex justify-between items-center">
          <span>{paymentNotice}</span>
          <button onClick={() => setPaymentNotice('')} className="cursor-pointer font-bold">&times;</button>
        </div>
      )}

      {/* TAB: RENTALS & PACKAGES */}
      {activeTab === 'rentals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-stone-200 text-xs font-mono">
              {(['ALL', 'UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setBookingStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    bookingStatusFilter === st ? 'bg-navy-900 text-white font-bold' : 'text-stone-600 hover:text-navy-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {fetchingBookings ? (
              <div className="py-12 text-center text-xs font-mono text-stone-400 bg-white rounded-xl border">Loading bookings...</div>
            ) : filteredBookings.length === 0 ? (
              <div className="py-14 text-center bg-white rounded-xl border border-stone-200 p-8 space-y-3">
                <Car className="w-10 h-10 text-stone-300 mx-auto" />
                <h3 className="font-serif font-bold text-lg text-navy-900">No Vehicle Reservations Here</h3>
                <Link to="/vehicles" className="inline-block px-4 py-2 bg-crimson-500 text-white text-xs font-semibold rounded-lg">
                  Browse Vehicles &rarr;
                </Link>
              </div>
            ) : (
              filteredBookings.map((b) => (
                <div key={b.id} className="p-5 rounded-xl border border-stone-200 bg-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {b.image_url && <img src={b.image_url} alt={b.vehicle_name} className="w-16 h-12 object-cover rounded-lg border shrink-0" />}
                      <div>
                        <div className="font-serif font-bold text-navy-900 text-base">
                          {b.vehicle_name} <span className="text-xs font-mono text-stone-400 font-normal">&middot; #{b.id}</span>
                        </div>
                        <div className="text-xs text-stone-500 font-mono">
                          {String(b.start_date).slice(0, 10)} to {String(b.end_date).slice(0, 10)} &middot; {b.pickup_location} &rarr; {b.dropoff_location}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-mono flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded bg-stone-100 text-navy-900 font-bold uppercase">{b.status}</span>
                      <span className={`px-2.5 py-1 rounded font-bold ${b.payment_status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {b.payment_status}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 text-xs font-mono">
                    <div>
                      <span className="text-stone-500">Total: </span>
                      <span className="font-bold text-navy-900 text-sm tabular-nums">
                        Rs. {parseFloat(b.total_amount).toLocaleString()}
                      </span>
                      <span className="block text-[11px] text-stone-500 tabular-nums mt-0.5">
                        Paid: <b>Rs. {parseFloat(b.paid_amount || 0).toLocaleString()}</b> &middot; Remaining:{' '}
                        <b className={parseFloat(b.remaining_balance ?? b.total_amount) > 0 ? 'text-crimson-600' : 'text-emerald-700'}>
                          Rs. {parseFloat(b.remaining_balance ?? b.total_amount).toLocaleString()}
                        </b>
                      </span>
                      {b.driver_name && (
                        <span className="block text-[11px] text-emerald-700 mt-0.5">
                          Assigned Driver: {b.driver_name} ({b.driver_phone})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleViewBookingDetails(b.id)}
                        className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-navy-900 font-semibold rounded-lg cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => handleOpenInvoice(b.id)}
                        className="px-3 py-1.5 border border-stone-200 hover:bg-stone-50 text-navy-900 font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Invoice
                      </button>
                      {['Pending', 'Awaiting Payment', 'Confirmed', 'Approved'].includes(b.status) && (
                        <button
                          onClick={() => {
                            setExtendModalBooking(b);
                            setExtendEndDate(String(b.end_date).slice(0, 10));
                            setExtendDropoff(b.dropoff_location);
                          }}
                          className="px-3 py-1.5 border border-stone-200 hover:bg-stone-50 text-navy-900 rounded-lg cursor-pointer"
                        >
                          Extend Dates
                        </button>
                      )}
                      {(b.payment_status === 'Paid' || b.status === 'Confirmed' || b.status === 'Completed') && !b.has_reviewed && (
                        <button
                          onClick={() => {
                            setReviewModalBooking(b);
                            setReviewRating(5);
                            setReviewComment('');
                          }}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-white" /> Review
                        </button>
                      )}
                      {['Pending', 'Awaiting Payment', 'Confirmed'].includes(b.status) && (
                        <button
                          onClick={() => setCancelModalBooking(b)}
                          className="px-2.5 py-1.5 text-crimson-600 hover:bg-crimson-50 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}

            {/* Package Bookings Section */}
            {packageBookings.length > 0 && (
              <div className="pt-4 space-y-3">
                <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
                  <Compass className="w-4 h-4 text-crimson-500" />
                  Travel Package Reservations ({packageBookings.length})
                </h3>
                {packageBookings.map((pb) => (
                  <div key={pb.id} className="p-4 bg-white border border-stone-200 rounded-xl flex items-center justify-between gap-3 text-xs font-mono">
                    <div>
                      <div className="font-serif font-bold text-sm text-navy-900">{pb.package_title}</div>
                      <div className="text-stone-500">
                        Start: {String(pb.start_date).slice(0, 10)} &middot; {pb.travelers_count} Travelers &middot; {pb.pickup_location}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-navy-900 tabular-nums">Rs. {Number(pb.total_amount).toLocaleString()}</div>
                      <div className="text-[11px] uppercase text-amber-700 font-bold">{pb.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Desk: Selected Booking Summary & Honest Payment Initiation */}
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-stone-200 sticky top-20 space-y-4 text-xs font-mono">
            <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-crimson-500" />
              Booking &amp; Payment Desk
            </h3>

            {selectedBooking ? (
              <div className="space-y-4">
                <div className="p-3 bg-stone-50 rounded-xl space-y-1">
                  <span className="font-bold text-navy-900 block text-sm font-serif">{selectedBooking.vehicle_name}</span>
                  <span className="text-stone-500 block">
                    {String(selectedBooking.start_date).slice(0, 10)} &rarr; {String(selectedBooking.end_date).slice(0, 10)}
                  </span>
                  <span className="text-stone-500 block">Route: {selectedBooking.destination_location}</span>
                </div>

                <div className="space-y-1.5 border-t border-stone-100 pt-2">
                  <div className="flex justify-between text-stone-600">
                    <span>Base Rental:</span>
                    <span className="tabular-nums">Rs. {parseFloat(selectedBooking.base_amount).toLocaleString()}</span>
                  </div>
                  {parseFloat(selectedBooking.driver_amount || 0) > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Driver Allowance:</span>
                      <span className="tabular-nums">Rs. {parseFloat(selectedBooking.driver_amount).toLocaleString()}</span>
                    </div>
                  )}
                  {parseFloat(selectedBooking.services_amount || 0) > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Add-on Services:</span>
                      <span className="tabular-nums">Rs. {parseFloat(selectedBooking.services_amount).toLocaleString()}</span>
                    </div>
                  )}
                  {parseFloat(selectedBooking.pickup_fee || 0) > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Intercity Fee:</span>
                      <span className="tabular-nums">Rs. {parseFloat(selectedBooking.pickup_fee).toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-600">
                    <span>Refundable Deposit ({selectedBooking.deposit_status || 'Held'}):</span>
                    <span className="tabular-nums">Rs. {parseFloat(selectedBooking.deposit_amount).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between font-bold text-navy-900 pt-1.5 border-t text-sm">
                    <span>Grand Total:</span>
                    <span className="text-navy-900 tabular-nums">Rs. {parseFloat(selectedBooking.total_amount).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Required Advance:</span>
                    <span className="tabular-nums font-semibold">
                      Rs. {parseFloat(selectedBooking.advance_required_amount ?? selectedBooking.total_amount).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Verified Paid:</span>
                    <span className="tabular-nums font-bold">
                      Rs. {parseFloat(selectedBooking.paid_amount || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-crimson-600">
                    <span>Remaining Balance:</span>
                    <span className="tabular-nums">
                      Rs. {Math.max(0, parseFloat(selectedBooking.remaining_balance ?? (parseFloat(selectedBooking.total_amount) - parseFloat(selectedBooking.paid_amount || 0)))).toLocaleString()}
                    </span>
                  </div>
                </div>

                {parseFloat(selectedBooking.remaining_balance ?? (parseFloat(selectedBooking.total_amount) - parseFloat(selectedBooking.paid_amount || 0))) > 0 &&
                  !['Cancelled', 'Refunded'].includes(selectedBooking.status) && (
                    <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
                      <span className="text-[10px] font-bold uppercase text-navy-900 block">
                        {parseFloat(selectedBooking.paid_amount || 0) > 0
                          ? 'Pay Remaining Balance'
                          : 'Select Payment Method & Submit Proof'}
                      </span>
                      <div className="grid grid-cols-1 gap-2">
                        {(gatewayCapabilities?.accepted_methods || [
                          'Bank QR Payment',
                          'Bank Transfer',
                          'Cash at Rental Office',
                          'Cash at Vehicle Pickup',
                        ]).map((method: string) => (
                          <button
                            key={method}
                            type="button"
                            onClick={() => handleStartPayment(selectedBooking, method)}
                            className={`w-full py-2 px-3 font-semibold rounded-lg cursor-pointer text-left flex justify-between items-center ${
                              method === 'Bank QR Payment'
                                ? 'bg-navy-900 hover:bg-navy-800 text-white'
                                : method === 'Bank Transfer'
                                ? 'bg-stone-800 hover:bg-stone-900 text-white'
                                : 'bg-white border border-stone-300 hover:border-navy-900 text-navy-900'
                            }`}
                          >
                            <span>{method}</span>
                            <span>&rarr;</span>
                          </button>
                        ))}
                        {gatewayCapabilities?.esewa_configured && (
                          <button
                            type="button"
                            onClick={() => handleStartPayment(selectedBooking, 'eSewa')}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg cursor-pointer"
                          >
                            Live eSewa Checkout
                          </button>
                        )}
                        {gatewayCapabilities?.khalti_configured && (
                          <button
                            type="button"
                            onClick={() => handleStartPayment(selectedBooking, 'Khalti')}
                            className="w-full py-2 bg-purple-700 hover:bg-purple-800 text-white font-semibold rounded-lg cursor-pointer"
                          >
                            Live Khalti Checkout
                          </button>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div className="py-10 text-center text-stone-400">
                Select &ldquo;Details&rdquo; on any booking to inspect fees, deposit status, or submit payment proof.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PAYMENTS HISTORY */}
      {activeTab === 'payments' && (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <h2 className="text-xl font-serif font-bold text-navy-900">Payment &amp; Verification History</h2>
          {myPayments.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono text-stone-500">No payment transactions recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 uppercase">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Booking / Vehicle</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">Submitted / Expected</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Receipt</th>
                    <th className="py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {myPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-bold text-navy-900">{p.transaction_ref}</td>
                      <td className="py-3 pr-4">#{p.booking_id} &middot; {p.vehicle_name}</td>
                      <td className="py-3 pr-4">{p.gateway}</td>
                      <td className="py-3 pr-4 font-bold tabular-nums">
                        Rs. {Number(p.submitted_amount ?? p.amount).toLocaleString()}
                        {p.expected_amount && Number(p.expected_amount) !== Number(p.submitted_amount ?? p.amount) && (
                          <span className="block text-[10px] font-normal text-stone-500">
                            Expected: Rs. {Number(p.expected_amount).toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            p.status === 'Approved' || p.status === 'Successful'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'Rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.status}
                        </span>
                        {p.rejection_reason && (
                          <span className="block text-[10px] text-red-700 mt-1 max-w-xs font-sans">
                            Reason: {p.rejection_reason}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {p.receipt_preview_url ? (
                          <button
                            type="button"
                            onClick={() => setPreviewReceiptPayment(p)}
                            className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-navy-900 rounded font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                        ) : (
                          <span className="text-stone-400">None</span>
                        )}
                      </td>
                      <td className="py-3 text-stone-500">
                        {p.payment_date || new Date(p.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SAVED VEHICLES (WISHLIST) */}
      {activeTab === 'saved' && (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <h2 className="text-xl font-serif font-bold text-navy-900">Saved Vehicles</h2>
          {favorites.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono text-stone-500">No saved vehicles yet. Click the heart icon on any vehicle listing.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {favorites.map((v) => (
                <div key={v.id} className="border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between">
                  <img src={v.image_url} alt={v.name} className="w-full h-36 object-cover" />
                  <div className="p-4 space-y-2">
                    <div className="font-serif font-bold text-navy-900">{v.name}</div>
                    <div className="text-xs font-mono text-crimson-600 font-bold tabular-nums">
                      Rs. {Number(v.price_per_day).toLocaleString()} / day
                    </div>
                    <div className="flex justify-between pt-2">
                      <Link to={`/vehicles/${v.slug}`} className="text-xs font-semibold text-navy-900 hover:underline">
                        View &amp; Book &rarr;
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.removeFavorite(v.id);
                          loadAccountData();
                        }}
                        className="text-xs text-stone-400 hover:text-crimson-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: IDENTITY DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
            <h3 className="font-serif font-bold text-base text-navy-900 flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-crimson-500" />
              {replacingDocId ? 'Replace Document' : 'Upload Identity Document'}
            </h3>
            {uploadSuccess && <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-lg">{uploadSuccess}</div>}
            {uploadError && <div className="p-3 bg-red-50 text-red-800 text-xs rounded-lg">{uploadError}</div>}

            <form onSubmit={handleUploadDocumentSubmit} className="space-y-4 text-xs font-mono">
              <select
                value={uploadDocType}
                onChange={(e) => setUploadDocType(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg p-2.5"
              >
                <option value="citizenship_front">Citizenship Certificate (Front)</option>
                <option value="citizenship_back">Citizenship Certificate (Back)</option>
                <option value="driving_license">Government Driving License / IDP</option>
                <option value="passport">Passport &amp; Visa</option>
              </select>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={handleFileChange}
                className="w-full border border-dashed border-stone-300 rounded-lg p-3 bg-stone-50"
                required
              />
              <button
                type="submit"
                disabled={uploadLoading || !selectedFile}
                className="w-full py-3 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {uploadLoading ? 'Uploading...' : 'Submit for KYC Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-serif font-bold text-lg text-navy-900">Uploaded KYC Records ({myDocuments.length})</h3>
              <button onClick={loadUserDocuments} className="text-xs font-mono text-stone-500 flex items-center gap-1 cursor-pointer">
                <RefreshCw className={`w-3.5 h-3.5 ${fetchingDocuments ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
            {myDocuments.map((doc) => (
              <div key={doc.id} className="p-4 bg-white rounded-xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
                <div>
                  <div className="font-bold text-navy-900 uppercase">{doc.document_type.replace('_', ' ')}</div>
                  <div className="text-stone-500">{doc.original_filename} &middot; {doc.verification_status}</div>
                  {doc.rejection_reason && <div className="text-red-700 mt-1">Reason: {doc.rejection_reason}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setSelectedDocForPreview(doc)} className="px-3 py-1.5 bg-stone-100 rounded-lg flex items-center gap-1 cursor-pointer">
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                  {doc.verification_status === 'Pending' && (
                    <button onClick={() => handleDeleteDocument(doc.id)} className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: REVIEWS */}
      {activeTab === 'reviews' && (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <h2 className="text-xl font-serif font-bold text-navy-900">My Vehicle Reviews</h2>
          {myReviews.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono text-stone-500">No reviews written yet.</div>
          ) : (
            myReviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50 text-xs space-y-1">
                <div className="flex justify-between font-bold text-navy-900">
                  <span>{rev.vehicle_name}</span>
                  <span>{rev.rating}.0 / 5.0</span>
                </div>
                <p className="text-stone-700">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-serif font-bold text-navy-900">Account Notifications</h2>
            {unreadNotifications > 0 && (
              <button
                onClick={async () => {
                  await api.markAllNotificationsRead();
                  loadAccountData();
                }}
                className="text-xs font-mono font-bold text-crimson-500 cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="py-8 text-center text-xs text-stone-500">No notifications yet.</div>
          ) : (
            <div className="divide-y divide-stone-100">
              {notifications.map((n) => (
                <div key={n.id} className={`py-3 px-3 rounded-lg text-xs ${n.is_read ? '' : 'bg-crimson-50/40'}`}>
                  <div className="font-bold text-navy-900">{n.title}</div>
                  <div className="text-stone-600 mt-0.5">{n.message}</div>
                  <div className="text-[10px] font-mono text-stone-400 mt-1">{new Date(n.created_at).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: SETTINGS & CHANGE PASSWORD */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
            <h2 className="text-lg font-serif font-bold text-navy-900">Profile &amp; License Details</h2>
            {profileMsg && <div className="p-2.5 bg-emerald-50 text-emerald-800 rounded-lg">{profileMsg}</div>}
            <div>
              <label className="block text-stone-500 uppercase mb-1">Full Name</label>
              <input value={profileName} onChange={(e) => setProfileName(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Phone Number</label>
              <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Driving License Number</label>
              <input value={profileLicense} onChange={(e) => setProfileLicense(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Citizenship / Passport Number</label>
              <input value={profileCitizenship} onChange={(e) => setProfileCitizenship(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" />
            </div>
            <button type="submit" disabled={savingProfile} className="w-full py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
            <h2 className="text-lg font-serif font-bold text-navy-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-crimson-500" />
              Change Password
            </h2>
            {passwordMsg && <div className="p-2.5 bg-stone-100 text-navy-900 rounded-lg">{passwordMsg}</div>}
            <div>
              <label className="block text-stone-500 uppercase mb-1">Current Password</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">New Password (min 8 chars)</label>
              <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" required />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Confirm New Password</label>
              <input type="password" minLength={8} value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" required />
            </div>
            <button type="submit" disabled={changingPassword} className="w-full py-2.5 bg-crimson-500 text-white font-semibold rounded-lg cursor-pointer">
              {changingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceData && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-2xl w-full p-8 space-y-6 shadow-2xl">
            <div className="flex justify-between items-start border-b border-stone-200 pb-4">
              <div>
                <div className="font-serif text-2xl font-bold text-navy-900">NepalDrive Invoice</div>
                <div className="text-xs font-mono text-stone-500">{invoiceData.invoice_number}</div>
              </div>
              <div className="flex gap-2 no-print">
                <button onClick={() => window.print()} className="px-3 py-1.5 bg-navy-900 text-white text-xs rounded-lg flex items-center gap-1 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button onClick={() => setInvoiceData(null)} className="px-3 py-1.5 border rounded-lg text-xs cursor-pointer">Close</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs font-mono">
              <div>
                <div className="text-stone-400 uppercase">Billed To</div>
                <div className="font-bold text-navy-900">{invoiceData.customer.name}</div>
                <div>{invoiceData.customer.email}</div>
                <div>{invoiceData.customer.phone}</div>
              </div>
              <div className="text-right">
                <div className="text-stone-400 uppercase">Provider</div>
                <div className="font-bold text-navy-900">{invoiceData.company.name}</div>
                <div>{invoiceData.company.address}</div>
                <div>{invoiceData.company.phone}</div>
              </div>
            </div>
            <div className="border-t border-b border-stone-200 py-4 space-y-2 text-xs font-mono">
              <div className="font-bold text-sm font-serif">{invoiceData.booking.vehicle_name}</div>
              <div>
                Dates: {String(invoiceData.booking.start_date).slice(0, 10)} to {String(invoiceData.booking.end_date).slice(0, 10)} &middot;{' '}
                {invoiceData.booking.pickup_location} &rarr; {invoiceData.booking.dropoff_location}
              </div>
              <div className="flex justify-between pt-2">
                <span>Base Rental</span>
                <span className="tabular-nums">Rs. {Number(invoiceData.booking.base_amount).toLocaleString()}</span>
              </div>
              {Number(invoiceData.booking.driver_amount || 0) > 0 && (
                <div className="flex justify-between">
                  <span>Driver Charge</span>
                  <span className="tabular-nums">Rs. {Number(invoiceData.booking.driver_amount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Refundable Security Deposit</span>
                <span className="tabular-nums">Rs. {Number(invoiceData.booking.deposit_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-navy-900 pt-2 border-t">
                <span>Total Invoice ({invoiceData.currency})</span>
                <span className="tabular-nums">Rs. {Number(invoiceData.booking.total_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-700 pt-1">
                <span>Verified Paid</span>
                <span className="tabular-nums font-bold">Rs. {Number(invoiceData.booking.paid_amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-crimson-600">
                <span>Remaining Balance</span>
                <span className="tabular-nums font-bold">
                  Rs. {Math.max(0, Number(invoiceData.booking.remaining_balance ?? (Number(invoiceData.booking.total_amount) - Number(invoiceData.booking.paid_amount || 0)))).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Payment Submission & Receipt Modal */}
      {paymentModalBooking && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-lg w-full p-6 space-y-4 text-xs font-mono max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center border-b pb-2">
              <div>
                <h3 className="font-serif font-bold text-lg text-navy-900">Submit Payment &middot; {paymentGateway}</h3>
                <span className="text-[11px] text-stone-500">
                  Booking #{paymentModalBooking.id} &middot; Ref: {paymentInitRes?.transaction_ref || 'Pending'}
                </span>
              </div>
              <button onClick={() => setPaymentModalBooking(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] uppercase text-stone-500 block">Expected Payable</span>
                <span className="text-sm font-bold text-crimson-600 tabular-nums">
                  Rs. {Number(paymentInitRes?.expected_amount ?? paymentModalBooking.remaining_balance ?? paymentModalBooking.total_amount).toLocaleString()}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase text-stone-500 block">Remaining Balance</span>
                <span className="text-sm font-bold text-navy-900 tabular-nums">
                  Rs. {Math.max(0, Number(paymentModalBooking.remaining_balance ?? (Number(paymentModalBooking.total_amount) - Number(paymentModalBooking.paid_amount || 0)))).toLocaleString()}
                </span>
              </div>
            </div>

            {paymentGateway === 'Bank QR Payment' && (
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2 text-center">
                {checkoutConfig?.qr_image_url ? (
                  <img src={checkoutConfig.qr_image_url} alt="Bank Payment QR" className="max-h-52 mx-auto object-contain rounded" />
                ) : (
                  <div className="text-amber-800 font-sans">Bank QR image not configured yet by admin. Use Bank Transfer details below.</div>
                )}
              </div>
            )}

            {(paymentGateway === 'Bank QR Payment' || paymentGateway === 'Bank Transfer') && (
              <div className="p-3.5 bg-navy-950 text-white rounded-xl space-y-1">
                <div className="text-[10px] uppercase text-stone-300 font-bold">Configured Receiving Bank</div>
                {checkoutConfig?.bank_name || checkoutConfig?.account_number ? (
                  <>
                    {checkoutConfig.bank_name && <div>Bank: <b>{checkoutConfig.bank_name}</b></div>}
                    {checkoutConfig.account_holder && <div>Holder: <b>{checkoutConfig.account_holder}</b></div>}
                    {checkoutConfig.account_number && <div>Account No.: <b>{checkoutConfig.account_number}</b></div>}
                    {checkoutConfig.branch && <div>Branch: <b>{checkoutConfig.branch}</b></div>}
                  </>
                ) : (
                  <div className="text-amber-200 font-sans">Bank details are not yet configured by admin.</div>
                )}
              </div>
            )}

            {(checkoutConfig?.payment_instructions || paymentInitRes?.instructions) && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg font-sans text-amber-950">
                {checkoutConfig?.payment_instructions || paymentInitRes?.instructions}
              </div>
            )}

            {paymentInitRes?.payment_url && (
              <a href={paymentInitRes.payment_url} className="block w-full py-2.5 bg-purple-700 text-white text-center font-semibold rounded-lg">
                Launch Live Khalti Checkout &rarr;
              </a>
            )}

            {paymentModalError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg font-sans">{paymentModalError}</div>
            )}

            <form onSubmit={handleReceiptSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-500 uppercase mb-1">Amount Paid (NPR) *</label>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={receiptAmount}
                    onChange={(e) => setReceiptAmount(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border rounded-lg tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-stone-500 uppercase mb-1">Payment Date *</label>
                  <input
                    type="date"
                    max={todayStr}
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border rounded-lg"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">
                  Transaction Reference / UTR {paymentGateway === 'Bank QR Payment' || paymentGateway === 'Bank Transfer' ? '*' : '(Optional for Cash)'}
                </label>
                <input
                  value={receiptTxId}
                  onChange={(e) => setReceiptTxId(e.target.value)}
                  placeholder="e.g. FONEPAY-9918231 or Bank UTR"
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                  required={paymentGateway === 'Bank QR Payment' || paymentGateway === 'Bank Transfer'}
                />
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">
                  Upload Payment Receipt {paymentGateway === 'Bank QR Payment' || paymentGateway === 'Bank Transfer' ? '*' : '(Optional)'}
                </label>
                <label className="border-2 border-dashed border-stone-300 rounded-xl p-3 flex flex-col items-center gap-1 bg-stone-50 cursor-pointer">
                  <UploadCloud className="w-4 h-4 text-stone-400" />
                  <span className="font-sans text-stone-600">{receiptFileName || 'JPG, PNG, WEBP, or PDF (max 10 MB)'}</span>
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={handlePaymentReceiptFile} className="hidden" />
                </label>
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">Payment Notes (Optional)</label>
                <input
                  value={receiptNotes}
                  onChange={(e) => setReceiptNotes(e.target.value)}
                  placeholder="Sender name or branch details"
                  className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
                />
              </div>
              <button type="submit" disabled={receiptSubmitting} className="w-full py-2.5 bg-crimson-500 hover:bg-crimson-600 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50">
                {receiptSubmitting ? 'Submitting...' : 'Submit Payment Proof for Admin Verification'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Secure Signed Receipt Viewer Modal */}
      {previewReceiptPayment && (
        <div className="fixed inset-0 z-50 bg-navy-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-2xl w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-lg text-navy-900">
                Payment Receipt &middot; {previewReceiptPayment.transaction_ref}
              </h3>
              <button onClick={() => setPreviewReceiptPayment(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="bg-stone-50 rounded-xl border border-stone-200 p-2 flex items-center justify-center min-h-[260px]">
              {previewReceiptPayment.receipt_mime_type === 'application/pdf' ? (
                <iframe src={previewReceiptPayment.receipt_preview_url} title="Payment Receipt PDF" className="w-full h-[420px] rounded" />
              ) : (
                <img src={previewReceiptPayment.receipt_preview_url} alt="Payment Receipt Proof" className="max-h-[460px] object-contain rounded" />
              )}
            </div>
            <div className="flex justify-between items-center text-xs font-mono text-stone-500">
              <span>Status: <b>{previewReceiptPayment.status}</b></span>
              <a href={previewReceiptPayment.receipt_preview_url} target="_blank" rel="noopener noreferrer" className="text-crimson-600 font-bold hover:underline">
                Open Signed File in New Tab &rarr;
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Extend Dates Modal */}
      {extendModalBooking && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleExtendSubmit} className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-lg text-navy-900">Modify Booking #{extendModalBooking.id}</h3>
              <button type="button" onClick={() => setExtendModalBooking(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">New Return Date</label>
              <input
                type="date"
                min={String(extendModalBooking.start_date).slice(0, 10)}
                value={extendEndDate}
                onChange={(e) => setExtendEndDate(e.target.value)}
                className="w-full p-2.5 bg-stone-50 border rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Drop-off Hub</label>
              <input value={extendDropoff} onChange={(e) => setExtendDropoff(e.target.value)} className="w-full p-2.5 bg-stone-50 border rounded-lg" />
            </div>
            <button type="submit" disabled={extendLoading} className="w-full py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
              {extendLoading ? 'Updating...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* Cancel Booking Modal */}
      {cancelModalBooking && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleCancelSubmit} className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-lg text-navy-900">Cancel Booking #{cancelModalBooking.id}</h3>
              <button type="button" onClick={() => setCancelModalBooking(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="font-sans text-stone-600">
              Free cancellation applies 24+ hours before pickup. Cancellations within 24 hours incur a 20% rental fee; security deposits are released in full.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation (optional)"
              className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setCancelModalBooking(null)} className="flex-1 py-2.5 border rounded-lg cursor-pointer">
                Keep Booking
              </button>
              <button type="submit" disabled={cancelLoading} className="flex-1 py-2.5 bg-crimson-600 text-white font-semibold rounded-lg cursor-pointer">
                {cancelLoading ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewModalBooking && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReview} className="bg-white p-6 rounded-2xl border max-w-md w-full space-y-4 text-xs font-mono">
            <h3 className="font-serif font-bold text-lg text-navy-900">Review {reviewModalBooking.vehicle_name}</h3>
            {reviewMessage && <div className="p-2 bg-emerald-50 text-emerald-800 rounded">{reviewMessage}</div>}
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" onClick={() => setReviewRating(s)} className="cursor-pointer">
                  <Star className={`w-6 h-6 ${s <= reviewRating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your vehicle performance feedback..."
              className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
              required
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setReviewModalBooking(null)} className="flex-1 py-2 border rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={submittingReview} className="flex-1 py-2 bg-amber-500 text-white rounded-lg font-semibold cursor-pointer">
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Avatar Picker */}
      {showAvatarPicker && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl border max-w-2xl w-full space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-crimson-500" /> Choose Persona Avatar
              </h3>
              <button onClick={() => setShowAvatarPicker(false)} className="cursor-pointer">&times;</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {NEPAL_AVATARS.map((av) => (
                <button
                  key={av.id}
                  onClick={() => handleSelectAvatar(av.id)}
                  disabled={updatingAvatar}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer ${
                    user.avatar_index === av.id ? 'bg-crimson-50 border-crimson-500' : 'bg-stone-50 border-stone-200'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${av.bg} ${av.border} border`}>{av.emoji}</div>
                  <span className="text-[11px] font-bold text-navy-900">{av.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal isOpen={!!selectedDocForPreview} onClose={() => setSelectedDocForPreview(null)} document={selectedDocForPreview} />
    </div>
  );
}
