import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import InteractiveMap from '../InteractiveMap';
import {
  MapPin,
  PlusCircle,
  Trash,
  Users,
  Banknote,
  Compass,
  Tag,
  HelpCircle,
  Settings,
  Check,
  X,
  RefreshCw,
  QrCode,
  Eye,
  UploadCloud,
  ShieldCheck,
  FileText,
} from 'lucide-react';

export function AdminHubsTab({
  locationsList,
  onRefresh,
  setMessage,
}: {
  locationsList: any[];
  onRefresh: () => void;
  setMessage: (m: string) => void;
}) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('Kathmandu');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('27.7172');
  const [lng, setLng] = useState('85.3240');
  const [phone, setPhone] = useState('+977-9703900903');
  const [hours, setHours] = useState('6:00 AM - 10:00 PM');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.createLocation({
        name,
        city,
        address,
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        phone,
        operating_hours: hours,
        description: desc,
      });
      if (res.success) {
        setMessage(`Location "${name}" added.`);
        setName('');
        setAddress('');
        setDesc('');
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Failed to add location.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (loc: any) => {
    try {
      await api.updateLocation(loc.id, { is_active: !loc.is_active });
      setMessage(`Updated ${loc.name} status.`);
      onRefresh();
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Failed to update location.'));
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this pickup hub location?')) return;
    try {
      await api.deleteLocation(id);
      setMessage('Location removed.');
      onRefresh();
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Delete failed.'));
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <h3 className="font-serif font-bold text-xl text-navy-900 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-crimson-500" />
          Nepal Pickup &amp; Return Hubs ({locationsList.length})
        </h3>
        <InteractiveMap locations={locationsList} height="340px" showSearchBar={false} showHubCards={false} title="Configured Branches" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {locationsList.map((loc) => (
            <div key={loc.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50 flex items-start justify-between gap-3 text-xs font-mono">
              <div>
                <div className="font-bold text-navy-900 text-sm font-serif">{loc.name}</div>
                <div className="text-crimson-600 font-semibold">{loc.city} &middot; {loc.operating_hours}</div>
                <div className="text-stone-500 mt-0.5">{loc.address}</div>
                <div className="text-stone-400">{loc.phone}</div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleActive(loc)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    loc.is_active !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  {loc.is_active !== false ? 'Active' : 'Inactive'}
                </button>
                <button type="button" onClick={() => handleDelete(loc.id)} className="text-stone-400 hover:text-crimson-600 cursor-pointer">
                  <Trash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleCreate} className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
        <h4 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-crimson-500" />
          Add New Nepal City / Hub Location
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Branch Name *" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (e.g. Biratnagar) *" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / Airport Address *" className="p-2.5 bg-stone-50 border rounded-lg" required />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="p-2.5 bg-stone-50 border rounded-lg" />
          <input value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" className="p-2.5 bg-stone-50 border rounded-lg" />
        </div>
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Branch services description" className="w-full p-2.5 bg-stone-50 border rounded-lg" />
        <button type="submit" disabled={saving} className="px-5 py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
          {saving ? 'Adding...' : 'Create Location Hub'}
        </button>
      </form>
    </div>
  );
}

export function AdminDriversTab({
  driversList,
  onRefresh,
  setMessage,
}: {
  driversList: any[];
  onRefresh: () => void;
  setMessage: (m: string) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [license, setLicense] = useState('');
  const [city, setCity] = useState('Kathmandu');
  const [expYears, setExpYears] = useState(5);
  const [dailyRate, setDailyRate] = useState(1500);
  const [languages, setLanguages] = useState('Nepali, English, Hindi');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.createDriver({
        full_name: fullName,
        phone,
        email,
        license_number: license,
        city,
        experience_years: Number(expYears),
        daily_rate: Number(dailyRate),
        languages,
      });
      if (res.success) {
        setMessage(`Driver ${fullName} added.`);
        setFullName('');
        setPhone('');
        setEmail('');
        setLicense('');
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Failed to add driver.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <h3 className="font-serif font-bold text-xl text-navy-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-crimson-500" />
          Certified Drivers Directory ({driversList.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          {driversList.map((d) => (
            <div key={d.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50 flex justify-between items-start gap-3">
              <div className="space-y-1">
                <div className="font-bold text-sm text-navy-900 font-serif">{d.full_name}</div>
                <div className="text-stone-600">{d.city} &middot; {d.experience_years} yrs exp &middot; Rs. {Number(d.daily_rate).toLocaleString()}/d</div>
                <div className="text-stone-500">Phone: {d.phone} &middot; Lic: {d.license_number}</div>
                <div className="text-stone-400">Languages: {d.languages}</div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <select
                  value={d.availability_status}
                  onChange={async (e) => {
                    await api.updateDriver(d.id, { availability_status: e.target.value });
                    onRefresh();
                  }}
                  className="p-1.5 bg-white border border-stone-300 rounded text-[11px]"
                >
                  <option value="Available">Available</option>
                  <option value="Assigned">Assigned</option>
                  <option value="Off Duty">Off Duty</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (confirm(`Delete driver ${d.full_name}?`)) {
                      await api.deleteDriver(d.id);
                      onRefresh();
                    }
                  }}
                  className="text-stone-400 hover:text-crimson-600 cursor-pointer"
                >
                  <Trash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
        <h4 className="font-serif font-bold text-lg text-navy-900">Register Certified Chauffeur</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone *" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input value={license} onChange={(e) => setLicense(e.target.value)} placeholder="License Number *" className="p-2.5 bg-stone-50 border rounded-lg" required />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Base City *" className="p-2.5 bg-stone-50 border rounded-lg" required />
          <input type="number" value={expYears} onChange={(e) => setExpYears(Number(e.target.value))} placeholder="Exp Years" className="p-2.5 bg-stone-50 border rounded-lg" />
          <input type="number" value={dailyRate} onChange={(e) => setDailyRate(Number(e.target.value))} placeholder="Rate NPR/day" className="p-2.5 bg-stone-50 border rounded-lg" />
          <input value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="Languages" className="p-2.5 bg-stone-50 border rounded-lg" />
        </div>
        <button type="submit" disabled={saving} className="px-5 py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
          {saving ? 'Saving...' : 'Add Driver'}
        </button>
      </form>
    </div>
  );
}

const CANONICAL_PAYMENT_METHODS = [
  'Bank QR Payment',
  'Bank Transfer',
  'Cash at Rental Office',
  'Cash at Vehicle Pickup',
];

export function AdminFinanceTab({
  financeData,
  onRefresh,
  setMessage,
}: {
  financeData: { payments: any[]; refunds: any[]; deposits: any[]; verification_audit?: any[] };
  onRefresh: () => void;
  setMessage: (m: string) => void;
}) {
  const { payments = [], refunds = [], deposits = [], verification_audit = [] } = financeData;

  const [paymentFilter, setPaymentFilter] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [verifiedAmounts, setVerifiedAmounts] = useState<Record<number, string>>({});
  const [rejectingPaymentId, setRejectingPaymentId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<any | null>(null);

  // Refund & Deduction inline panels (no browser prompt())
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [refundReason, setRefundReason] = useState('Booking cancelled');
  const [deductTarget, setDeductTarget] = useState<any | null>(null);
  const [deductAmount, setDeductAmount] = useState('2000');
  const [deductReason, setDeductReason] = useState('Minor damage / fuel shortfall');

  // Admin Bank, QR & Advance Settings State
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [branch, setBranch] = useState('');
  const [instructions, setInstructions] = useState('');
  const [advanceType, setAdvanceType] = useState<'percent' | 'fixed'>('percent');
  const [advanceValue, setAdvanceValue] = useState<number>(30);
  const [acceptedMethods, setAcceptedMethods] = useState<string[]>([...CANONICAL_PAYMENT_METHODS]);
  const [confirmOnAdvance, setConfirmOnAdvance] = useState(true);
  const [currentQrUrl, setCurrentQrUrl] = useState<string | null>(null);
  const [newQrData, setNewQrData] = useState<string>('');
  const [newQrName, setNewQrName] = useState<string>('');
  const [newQrMime, setNewQrMime] = useState<string>('');
  const [removeQrFlag, setRemoveQrFlag] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadPaymentSettings = async () => {
    try {
      const res = await api.getAdminPaymentSettings();
      if (res?.success && res.data) {
        const s = res.data;
        setBankName(s.bank_name || '');
        setAccountHolder(s.account_holder || '');
        setAccountNumber(s.account_number || '');
        setBranch(s.branch || '');
        setInstructions(s.payment_instructions || '');
        setAdvanceType(s.advance_type === 'fixed' ? 'fixed' : 'percent');
        setAdvanceValue(Number(s.advance_value ?? 30));
        setAcceptedMethods(
          Array.isArray(s.accepted_methods) && s.accepted_methods.length > 0
            ? s.accepted_methods
            : [...CANONICAL_PAYMENT_METHODS]
        );
        setConfirmOnAdvance(s.confirm_booking_on_advance !== false);
        setCurrentQrUrl(s.qr_image_url || null);
        setNewQrData('');
        setNewQrName('');
        setRemoveQrFlag(false);
      }
    } catch {}
  };

  useEffect(() => {
    loadPaymentSettings();
  }, []);

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage('❌ QR image must be smaller than 5 MB.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type.toLowerCase())) {
      setMessage('❌ QR image must be PNG, JPG, or WEBP.');
      return;
    }
    setNewQrName(file.name);
    setNewQrMime(file.type);
    setRemoveQrFlag(false);
    const reader = new FileReader();
    reader.onload = () => setNewQrData(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const toggleAcceptedMethod = (method: string) => {
    setAcceptedMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (acceptedMethods.length === 0) {
      setMessage('❌ Please keep at least one payment method enabled.');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await api.updateAdminPaymentSettings({
        bank_name: bankName,
        account_holder: accountHolder,
        account_number: accountNumber,
        branch,
        payment_instructions: instructions,
        advance_type: advanceType,
        advance_value: Number(advanceValue),
        accepted_methods: acceptedMethods,
        cash_at_office_enabled: acceptedMethods.includes('Cash at Rental Office'),
        cash_on_pickup_enabled: acceptedMethods.includes('Cash at Vehicle Pickup'),
        confirm_booking_on_advance: confirmOnAdvance,
        qr_image_data: newQrData || undefined,
        qr_image_name: newQrName || undefined,
        qr_mime_type: newQrMime || undefined,
        remove_qr: removeQrFlag,
      });
      if (res.success) {
        setMessage(res.message || 'Payment & QR settings saved.');
        await loadPaymentSettings();
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Failed to save payment settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleApprovePayment = async (p: any) => {
    const rawAmt = verifiedAmounts[p.id] ?? String(p.submitted_amount ?? p.expected_amount ?? p.amount ?? '');
    const amt = Number(rawAmt);
    if (isNaN(amt) || amt <= 0) {
      setMessage('❌ Verified NPR amount must be greater than zero.');
      return;
    }
    setActionBusyId(p.id);
    try {
      const res = await api.verifyAdminPayment(p.id, {
        action: 'approve',
        verified_amount: amt,
        notes: `Verified Rs. ${amt.toLocaleString()} against receiving bank account`,
      });
      if (res.success) {
        setMessage(res.message);
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Approval failed.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (paymentId: number) => {
    if (rejectionReason.trim().length < 3) {
      setMessage('❌ Please enter a clear rejection reason (at least 3 characters).');
      return;
    }
    setActionBusyId(paymentId);
    try {
      const res = await api.verifyAdminPayment(paymentId, {
        action: 'reject',
        rejection_reason: rejectionReason.trim(),
      });
      if (res.success) {
        setMessage(res.message);
        setRejectingPaymentId(null);
        setRejectionReason('');
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Rejection failed.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      const res = await api.refundAdminPayment(refundTarget.id, {
        amount: Number(refundTarget.amount),
        reason: refundReason.trim() || 'Booking cancelled',
      });
      if (res.success) {
        setMessage(res.message);
        setRefundTarget(null);
        onRefresh();
      }
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Refund failed.'));
    }
  };

  const handleDeductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductTarget) return;
    try {
      await api.updateDepositStatus(deductTarget.booking_id, {
        status: 'Partially Deducted',
        deduction_amount: Number(deductAmount),
        deduction_reason: deductReason.trim(),
      });
      setMessage(`Partial deduction recorded for Booking #${deductTarget.booking_id}.`);
      setDeductTarget(null);
      onRefresh();
    } catch (err: any) {
      setMessage('❌ ' + (err?.message || 'Deposit update failed.'));
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (paymentFilter === 'Pending') return ['Pending Verification', 'Pending', 'Processing'].includes(p.status);
    if (paymentFilter === 'Approved') return ['Approved', 'Successful'].includes(p.status);
    if (paymentFilter === 'Rejected') return ['Rejected', 'Failed'].includes(p.status);
    return true;
  });

  const pendingCount = payments.filter((p) => ['Pending Verification', 'Pending', 'Processing'].includes(p.status)).length;

  return (
    <div className="space-y-6 text-left">
      {/* 1. Payment Verification Queue */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div>
            <h3 className="font-serif font-bold text-xl text-navy-900 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-emerald-600" />
              Payment Submissions Verification Console ({filteredPayments.length})
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Inspect submitted payment evidence and reconcile actual received NPR against your receiving bank statement before confirming bookings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-stone-100 p-1 rounded-xl text-xs font-mono">
              {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPaymentFilter(tab)}
                  className={`px-3 py-1 rounded-lg cursor-pointer font-semibold ${
                    paymentFilter === tab ? 'bg-white text-navy-900 shadow-xs' : 'text-stone-500 hover:text-navy-900'
                  }`}
                >
                  {tab}
                  {tab === 'Pending' && pendingCount > 0 && (
                    <span className="ml-1.5 px-1.5 bg-crimson-600 text-white rounded-full text-[10px]">
                      {pendingCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button onClick={onRefresh} className="text-xs font-mono text-stone-500 flex items-center gap-1 cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>

        <div className="space-y-3 text-xs font-mono">
          {filteredPayments.length === 0 ? (
            <div className="py-10 text-center text-stone-400">
              No payment submissions matching &quot;{paymentFilter}&quot;.
            </div>
          ) : (
            filteredPayments.map((p) => {
              const isPending = ['Pending Verification', 'Pending', 'Processing'].includes(p.status);
              const defaultAmt = String(p.submitted_amount ?? p.expected_amount ?? p.amount ?? 0);
              const currentVerifyVal = verifiedAmounts[p.id] ?? defaultAmt;

              return (
                <div key={p.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-navy-900 text-sm">{p.transaction_ref}</span>
                        <span className="px-2 py-0.5 bg-white border border-stone-200 rounded text-[11px] font-semibold">
                          {p.gateway}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                            p.status === 'Approved' || p.status === 'Successful'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'Rejected'
                              ? 'bg-red-100 text-red-800'
                              : p.status === 'Refunded'
                              ? 'bg-stone-200 text-stone-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>

                      <div className="text-stone-700">
                        Customer: <b>{p.user_name}</b> ({p.user_email}{p.user_phone ? ` · ${p.user_phone}` : ''}) &middot;{' '}
                        Booking <b>#{p.booking_id}</b> ({p.vehicle_name})
                      </div>

                      <div className="flex flex-wrap gap-4 text-stone-600 tabular-nums pt-0.5">
                        <span>
                          Expected Due: <b>Rs. {Number(p.expected_amount ?? p.amount).toLocaleString()}</b>
                        </span>
                        <span>
                          Claimed Paid: <b className="text-crimson-600">Rs. {Number(p.submitted_amount ?? p.amount).toLocaleString()}</b>
                        </span>
                        <span>
                          Booking Ledger: <b>Rs. {Number(p.paid_amount ?? 0).toLocaleString()}</b> / Rs. {Number(p.booking_total ?? 0).toLocaleString()} paid
                          {' '}(Rem: Rs. {Number(p.remaining_balance ?? 0).toLocaleString()})
                        </span>
                        <span>Pay Date: <b>{p.payment_date || new Date(p.created_at).toLocaleDateString()}</b></span>
                      </div>

                      {p.notes && <div className="text-stone-500 font-sans">Notes: {p.notes}</div>}
                      {p.rejection_reason && (
                        <div className="text-red-700 font-sans">Rejection Reason: {p.rejection_reason}</div>
                      )}
                      {p.verified_by_email && (
                        <div className="text-emerald-800 text-[11px]">
                          Verified by {p.verified_by_email} at {p.verified_at ? new Date(p.verified_at).toLocaleString() : '—'}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {p.receipt_preview_url ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(p)}
                          className="px-3 py-1.5 bg-white border border-stone-300 hover:border-navy-900 text-navy-900 rounded-lg cursor-pointer flex items-center gap-1 font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect Receipt
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 bg-stone-200/60 text-stone-500 rounded-lg">No Receipt File</span>
                      )}

                      {isPending && (
                        <>
                          <div className="flex items-center gap-1 bg-white border border-stone-300 rounded-lg px-2 py-1">
                            <span className="text-[10px] text-stone-500">NPR</span>
                            <input
                              type="number"
                              min={1}
                              value={currentVerifyVal}
                              onChange={(e) => setVerifiedAmounts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                              className="w-24 outline-none font-bold text-navy-900 tabular-nums"
                              aria-label="Verified NPR amount"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={actionBusyId === p.id}
                            onClick={() => handleApprovePayment(p)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer flex items-center gap-1 font-semibold disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={actionBusyId === p.id}
                            onClick={() => {
                              setRejectingPaymentId(p.id);
                              setRejectionReason('');
                            }}
                            className="px-2.5 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer flex items-center gap-1 font-semibold"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}

                      {(p.status === 'Approved' || p.status === 'Successful') && (
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundReason('Booking cancelled');
                          }}
                          className="px-2.5 py-1.5 bg-stone-900 text-white rounded-lg cursor-pointer"
                        >
                          Issue Refund
                        </button>
                      )}
                    </div>
                  </div>

                  {rejectingPaymentId === p.id && (
                    <div className="pt-3 border-t border-red-200 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Mandatory rejection reason (e.g. Transaction not found in bank statement or amount mismatch)..."
                        className="flex-1 p-2 bg-white border border-red-300 rounded-lg font-sans"
                      />
                      <button
                        type="button"
                        disabled={actionBusyId === p.id}
                        onClick={() => handleConfirmReject(p.id)}
                        className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingPaymentId(null)}
                        className="px-3 py-2 border border-stone-300 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Admin Bank Account, QR Code & Advance Rules Configuration */}
      <form onSubmit={handleSavePaymentSettings} className="bg-white p-6 rounded-2xl border border-stone-200 space-y-5 text-xs font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <h3 className="font-serif font-bold text-xl text-navy-900 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-crimson-500" />
              Receiving Bank Account, QR Code &amp; Advance Rules
            </h3>
            <p className="text-xs text-stone-500 font-sans mt-0.5">
              All checkout QR images, receiving bank account fields, accepted payment methods, and advance percentages are dynamically loaded from these settings (zero hardcoded details).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-500 uppercase mb-1">Bank Name</label>
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Nabil Bank Limited"
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">Account Holder Name</label>
                <input
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="e.g. NepalDrive Fleet Pvt. Ltd."
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">Account Number</label>
                <input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Enter receiving bank account number"
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">Branch</label>
                <input
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. Durbar Marg, Kathmandu"
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-500 uppercase mb-1">Customer Payment Instructions</label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions displayed at customer checkout..."
                className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-stone-500 uppercase mb-1">Advance Calculation Rule</label>
                <select
                  value={advanceType}
                  onChange={(e: any) => setAdvanceType(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border rounded-lg"
                >
                  <option value="percent">Percentage of Total (%)</option>
                  <option value="fixed">Fixed Advance Amount (NPR)</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-500 uppercase mb-1">
                  {advanceType === 'percent' ? 'Advance Percentage (%)' : 'Fixed Advance (NPR)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={advanceType === 'percent' ? 100 : undefined}
                  value={advanceValue}
                  onChange={(e) => setAdvanceValue(Number(e.target.value))}
                  className="w-full p-2.5 bg-stone-50 border rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <label className="block text-stone-500 uppercase">Accepted Payment Methods</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CANONICAL_PAYMENT_METHODS.map((method) => (
                  <label
                    key={method}
                    className="flex items-center gap-2 p-2.5 bg-stone-50 border border-stone-200 rounded-lg cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={acceptedMethods.includes(method)}
                      onChange={() => toggleAcceptedMethod(method)}
                    />
                    <span className="font-sans font-semibold text-navy-900">{method}</span>
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer font-sans text-stone-700">
                <input
                  type="checkbox"
                  checked={confirmOnAdvance}
                  onChange={(e) => setConfirmOnAdvance(e.target.checked)}
                />
                Automatically mark booking Confirmed once verified paid amount reaches the required advance
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-3">
            <label className="block text-stone-600 uppercase font-bold">Bank QR Image (Private Storage)</label>
            <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col items-center justify-center min-h-[190px]">
              {newQrData ? (
                <img src={newQrData} alt="New QR Preview" className="max-h-48 object-contain rounded" />
              ) : currentQrUrl && !removeQrFlag ? (
                <img src={currentQrUrl} alt="Configured Bank QR" className="max-h-48 object-contain rounded" />
              ) : (
                <div className="text-stone-400 font-sans text-center">No QR image uploaded yet</div>
              )}
            </div>
            <label className="w-full py-2 px-3 bg-white border border-stone-300 hover:border-navy-900 rounded-lg flex items-center justify-center gap-2 cursor-pointer font-semibold text-navy-900">
              <UploadCloud className="w-4 h-4" />
              <span>{newQrName || 'Upload / Replace Bank QR Image'}</span>
              <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleQrFileChange} className="hidden" />
            </label>
            {(currentQrUrl || newQrData) && !removeQrFlag && (
              <button
                type="button"
                onClick={() => {
                  setNewQrData('');
                  setNewQrName('');
                  setRemoveQrFlag(true);
                }}
                className="w-full py-1.5 text-red-600 border border-red-200 rounded-lg cursor-pointer"
              >
                Remove QR Image
              </button>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="px-6 py-2.5 bg-navy-900 hover:bg-navy-800 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
        >
          {savingSettings ? 'Saving Payment Configuration...' : 'Save Bank, QR & Advance Settings'}
        </button>
      </form>

      {/* 3. Security Deposits Ledger */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <h3 className="font-serif font-bold text-lg text-navy-900">Security Deposits Settlement ({deposits.length})</h3>
        <div className="space-y-2 text-xs font-mono">
          {deposits.map((dep) => (
            <div key={dep.id} className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-navy-900">
                  Booking #{dep.booking_id} &middot; {dep.user_name} ({dep.vehicle_name})
                </div>
                <div className="text-stone-600 tabular-nums">
                  Deposit: Rs. {Number(dep.amount).toLocaleString()} &middot; Status: <b>{dep.status}</b>
                  {Number(dep.deduction_amount || 0) > 0 && ` · Deducted: Rs. ${Number(dep.deduction_amount).toLocaleString()} (${dep.deduction_reason || ''})`}
                </div>
              </div>
              {dep.status === 'Held' && (
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await api.updateDepositStatus(dep.booking_id, { status: 'Released', deduction_amount: 0 });
                      setMessage(`Deposit for Booking #${dep.booking_id} released.`);
                      onRefresh();
                    }}
                    className="px-3 py-1 bg-emerald-600 text-white rounded-lg cursor-pointer"
                  >
                    Release Full
                  </button>
                  <button
                    onClick={() => {
                      setDeductTarget(dep);
                      setDeductAmount('2000');
                      setDeductReason('Minor scratch / fuel shortfall');
                    }}
                    className="px-3 py-1 border border-stone-300 text-navy-900 rounded-lg cursor-pointer"
                  >
                    Deduct
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 4. Immutable Payment Verification Audit Trail */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-3">
        <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-navy-900" />
          Immutable Payment Verification Audit Trail ({verification_audit.length})
        </h3>
        {verification_audit.length === 0 ? (
          <div className="py-6 text-center text-xs font-mono text-stone-400">No verification audit entries recorded yet.</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs font-mono">
            {verification_audit.map((a) => (
              <div key={a.id} className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-navy-900">
                    {a.action}
                    {a.payment_id ? ` · Payment #${a.payment_id}` : ''}
                    {a.booking_id ? ` · Booking #${a.booking_id}` : ''}
                  </div>
                  <div className="text-stone-600 font-sans">{a.notes}</div>
                  <div className="text-[11px] text-stone-400">
                    Actor: {a.actor_email || 'system'} ({a.actor_role || 'SYSTEM'})
                    {a.old_status || a.new_status ? ` · ${a.old_status || '—'} → ${a.new_status || '—'}` : ''}
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  {a.verified_amount !== null && a.verified_amount !== undefined && (
                    <div className="font-bold text-emerald-700">Verified: Rs. {Number(a.verified_amount).toLocaleString()}</div>
                  )}
                  <div className="text-[11px] text-stone-400">{new Date(a.created_at).toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {refunds.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-3">
          <h3 className="font-serif font-bold text-lg text-navy-900">Refunds Log ({refunds.length})</h3>
          {refunds.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs font-mono flex justify-between">
              <span>Booking #{r.booking_id} ({r.user_name}) &middot; {r.reason}</span>
              <span className="font-bold text-navy-900 tabular-nums">Rs. {Number(r.amount).toLocaleString()} ({r.status})</span>
            </div>
          ))}
        </div>
      )}

      {/* Signed Receipt Preview Modal */}
      {previewReceipt && (
        <div className="fixed inset-0 z-50 bg-navy-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-2xl w-full p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center border-b pb-2">
              <div>
                <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-crimson-500" />
                  Submitted Receipt &middot; {previewReceipt.transaction_ref}
                </h3>
                <span className="text-stone-500">
                  {previewReceipt.user_name} &middot; Booking #{previewReceipt.booking_id} &middot; Claimed Rs.{' '}
                  {Number(previewReceipt.submitted_amount ?? previewReceipt.amount).toLocaleString()}
                </span>
              </div>
              <button type="button" onClick={() => setPreviewReceipt(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-stone-50 rounded-xl border border-stone-200 p-2 flex items-center justify-center min-h-[260px]">
              {previewReceipt.receipt_mime_type === 'application/pdf' ? (
                <iframe src={previewReceipt.receipt_preview_url} title="Customer Payment Receipt PDF" className="w-full h-[440px] rounded" />
              ) : (
                <img src={previewReceipt.receipt_preview_url} alt="Customer Payment Receipt" className="max-h-[460px] object-contain rounded" />
              )}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-stone-500">Private Signed Access URL (Time-Limited)</span>
              <a
                href={previewReceipt.receipt_preview_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-crimson-600 font-bold hover:underline"
              >
                Open Signed File in New Tab &rarr;
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleRefundSubmit} className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-lg text-navy-900">Issue Refund &middot; {refundTarget.transaction_ref}</h3>
              <button type="button" onClick={() => setRefundTarget(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="text-stone-600 tabular-nums">
              Amount to refund: <b>Rs. {Number(refundTarget.amount).toLocaleString()}</b>
            </div>
            <input
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Refund reason *"
              className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
              required
            />
            <button type="submit" className="w-full py-2.5 bg-crimson-600 text-white font-semibold rounded-lg cursor-pointer">
              Confirm Refund
            </button>
          </form>
        </div>
      )}

      {/* Deposit Deduction Modal */}
      {deductTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleDeductSubmit} className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-serif font-bold text-lg text-navy-900">Deduct Security Deposit &middot; Booking #{deductTarget.booking_id}</h3>
              <button type="button" onClick={() => setDeductTarget(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Deduction Amount (NPR)</label>
              <input
                type="number"
                min={1}
                value={deductAmount}
                onChange={(e) => setDeductAmount(e.target.value)}
                className="w-full p-2.5 bg-stone-50 border rounded-lg tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-stone-500 uppercase mb-1">Deduction Reason</label>
              <input
                value={deductReason}
                onChange={(e) => setDeductReason(e.target.value)}
                className="w-full p-2.5 bg-stone-50 border rounded-lg font-sans"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
              Save Deposit Deduction
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function AdminPackagesPromosTab({
  packagesData,
  promosList,
  onRefresh,
  setMessage,
}: {
  packagesData: { packages: any[]; package_bookings: any[] };
  promosList: any[];
  onRefresh: () => void;
  setMessage: (m: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Kathmandu Sightseeing');
  const [destination, setDestination] = useState('');
  const [durationDays, setDurationDays] = useState(1);
  const [vehicleType, setVehicleType] = useState('SUV');
  const [basePrice, setBasePrice] = useState(15000);
  const [highlights, setHighlights] = useState('Private A/C Vehicle, Experienced Driver, Fuel Included');
  const [desc, setDesc] = useState('');

  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoVal, setPromoVal] = useState(10);

  return (
    <div className="space-y-6 text-left">
      {/* Packages List & Create */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <h3 className="font-serif font-bold text-xl text-navy-900 flex items-center gap-2">
          <Compass className="w-5 h-5 text-crimson-500" />
          Travel Packages ({packagesData.packages.length}) &amp; Bookings ({packagesData.package_bookings.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
          {packagesData.packages.map((p) => (
            <div key={p.id} className="p-4 rounded-xl border border-stone-200 bg-stone-50 flex justify-between items-start gap-2">
              <div>
                <div className="font-serif font-bold text-sm text-navy-900">{p.title}</div>
                <div className="text-stone-500">{p.category} &middot; {p.duration_label} &middot; {p.vehicle_type}</div>
                <div className="text-crimson-600 font-bold mt-1 tabular-nums">Rs. {Number(p.base_price).toLocaleString()}</div>
              </div>
              <button
                onClick={async () => {
                  if (confirm('Delete package?')) {
                    await api.deletePackage(p.id);
                    onRefresh();
                  }
                }}
                className="text-stone-400 hover:text-crimson-600 cursor-pointer"
              >
                <Trash className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.createPackage({
              title,
              category,
              destination,
              duration_days: Number(durationDays),
              duration_label: `${durationDays} Day${durationDays > 1 ? 's' : ''}`,
              vehicle_type: vehicleType,
              base_price: Number(basePrice),
              highlights,
              description: desc,
            });
            setTitle('');
            setDestination('');
            setDesc('');
            setMessage('Travel package added.');
            onRefresh();
          }}
          className="pt-4 border-t border-stone-200 space-y-3 text-xs font-mono"
        >
          <div className="font-bold text-navy-900 uppercase">Create Travel Package</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Package Title *" className="p-2 bg-stone-50 border rounded-lg" required />
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category *" className="p-2 bg-stone-50 border rounded-lg" required />
            <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination Route *" className="p-2 bg-stone-50 border rounded-lg" required />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input type="number" min={1} value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} placeholder="Days" className="p-2 bg-stone-50 border rounded-lg" />
            <input value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} placeholder="Vehicle Type" className="p-2 bg-stone-50 border rounded-lg" />
            <input type="number" value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value))} placeholder="Price NPR" className="p-2 bg-stone-50 border rounded-lg" required />
            <input value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder="Comma highlights" className="p-2 bg-stone-50 border rounded-lg" />
          </div>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" rows={2} className="w-full p-2 bg-stone-50 border rounded-lg" />
          <button type="submit" className="px-4 py-2 bg-navy-900 text-white rounded-lg font-semibold cursor-pointer">Add Package</button>
        </form>
      </div>

      {/* Promo Codes CRUD */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
        <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
          <Tag className="w-4 h-4 text-crimson-500" />
          Discount &amp; Promo Codes ({promosList.length})
        </h3>
        <div className="flex flex-wrap gap-3">
          {promosList.map((pr) => (
            <div key={pr.id} className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center gap-3">
              <div>
                <div className="font-bold text-navy-900">{pr.code}</div>
                <div className="text-stone-500">
                  {pr.discount_type === 'percent' ? `${pr.discount_value}% off` : `Rs. ${pr.discount_value} off`} &middot; Used {pr.used_count}/{pr.max_uses}
                </div>
              </div>
              <button
                onClick={async () => {
                  await api.deletePromo(pr.id);
                  onRefresh();
                }}
                className="text-stone-400 hover:text-crimson-600 cursor-pointer"
              >
                <Trash className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.createPromo({ code: promoCode, discount_type: promoType, discount_value: Number(promoVal) });
            setPromoCode('');
            setMessage(`Promo code ${promoCode.toUpperCase()} added.`);
            onRefresh();
          }}
          className="flex flex-wrap gap-2 pt-2 border-t border-stone-100"
        >
          <input value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="CODE (e.g. HIMALAYA15)" className="p-2 bg-stone-50 border rounded-lg" required />
          <select value={promoType} onChange={(e: any) => setPromoType(e.target.value)} className="p-2 bg-stone-50 border rounded-lg">
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed NPR</option>
          </select>
          <input type="number" value={promoVal} onChange={(e) => setPromoVal(Number(e.target.value))} className="w-24 p-2 bg-stone-50 border rounded-lg" required />
          <button type="submit" className="px-4 py-2 bg-crimson-500 text-white font-semibold rounded-lg cursor-pointer">Create Promo</button>
        </form>
      </div>
    </div>
  );
}

export function AdminSettingsFaqTab({
  faqsList,
  settingsMap,
  onRefresh,
  setMessage,
}: {
  faqsList: any[];
  settingsMap: Record<string, string>;
  onRefresh: () => void;
  setMessage: (m: string) => void;
}) {
  const [formSettings, setFormSettings] = useState<Record<string, string>>(settingsMap);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqCat, setFaqCat] = useState('Booking');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-left">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await api.updateSettings(formSettings);
          setMessage('Company settings updated.');
          onRefresh();
        }}
        className="bg-white p-6 rounded-2xl border border-stone-200 space-y-3 text-xs font-mono"
      >
        <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
          <Settings className="w-4 h-4 text-crimson-500" />
          Platform Pricing &amp; Contact Configuration
        </h3>
        {[
          { key: 'driver_daily_rate', label: 'Daily Chauffeur Allowance (NPR)' },
          { key: 'intercity_dropoff_fee', label: 'Intercity Drop-off Fee (NPR)' },
          { key: 'free_cancellation_hours', label: 'Free Cancellation Window (Hours)' },
          { key: 'late_cancellation_fee_pct', label: 'Late Cancellation Fee (%)' },
          { key: 'support_phone', label: 'Public Support Phone' },
          { key: 'whatsapp_number', label: 'WhatsApp Number' },
          { key: 'support_email', label: 'Public Support Email' },
        ].map((f) => (
          <div key={f.key}>
            <label className="block text-stone-500 uppercase mb-1">{f.label}</label>
            <input
              value={formSettings[f.key] ?? settingsMap[f.key] ?? ''}
              onChange={(e) => setFormSettings((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className="w-full p-2 bg-stone-50 border rounded-lg"
            />
          </div>
        ))}
        <button type="submit" className="w-full py-2.5 bg-navy-900 text-white font-semibold rounded-lg cursor-pointer">
          Save Settings
        </button>
      </form>

      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4 text-xs font-mono">
        <h3 className="font-serif font-bold text-lg text-navy-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-crimson-500" />
          Manage FAQs ({faqsList.length})
        </h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {faqsList.map((f) => (
            <div key={f.id} className="p-3 bg-stone-50 border rounded-xl flex justify-between items-start gap-2">
              <div>
                <div className="font-bold text-navy-900 font-sans">{f.question}</div>
                <div className="text-stone-500 font-sans mt-0.5 line-clamp-2">{f.answer}</div>
              </div>
              <button
                onClick={async () => {
                  await api.deleteFaq(f.id);
                  onRefresh();
                }}
                className="text-stone-400 hover:text-crimson-600 cursor-pointer"
              >
                <Trash className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.createFaq({ category: faqCat, question: faqQ, answer: faqA });
            setFaqQ('');
            setFaqA('');
            setMessage('FAQ added.');
            onRefresh();
          }}
          className="space-y-2 pt-3 border-t"
        >
          <input value={faqCat} onChange={(e) => setFaqCat(e.target.value)} placeholder="Category" className="w-full p-2 bg-stone-50 border rounded-lg" />
          <input value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Question *" className="w-full p-2 bg-stone-50 border rounded-lg" required />
          <textarea value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Answer *" rows={3} className="w-full p-2 bg-stone-50 border rounded-lg font-sans" required />
          <button type="submit" className="w-full py-2 bg-crimson-500 text-white font-semibold rounded-lg cursor-pointer">
            Add FAQ Entry
          </button>
        </form>
      </div>
    </div>
  );
}
