import React from 'react';
import SEO from '../components/SEO';

export default function Terms() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-14 text-left space-y-6">
      <SEO
        title="Terms, Cancellation & Refund Policy | NepalDrive"
        description="NepalDrive Terms of Service, self-drive eligibility, fuel & mileage policies, security deposit handling, and cancellation & refund rules."
        noindex
      />
      <div className="border-b border-stone-200 pb-4">
        <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">Legal &amp; Policies</span>
        <h1 className="text-3xl font-serif font-bold text-navy-900 mt-1">Terms, Cancellation &amp; Refund Policy</h1>
        <p className="text-xs text-stone-500 font-mono mt-1">Last updated: November 2026 &middot; NepalDrive Private Limited</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-serif font-bold text-navy-900">1. Rental Eligibility &amp; Documentation</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          For self-drive rentals, the primary driver must be at least 21 years old and hold a valid Nepalese Driving License or an International Driving Permit (IDP) with Passport. Customers always retain their original citizenship certificate—digital verification and visual inspection at pickup are sufficient. For chauffeur-driven rentals, only standard contact verification is required.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-serif font-bold text-navy-900">2. Fuel &amp; Mileage Policy</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          Vehicles are delivered with a documented fuel level (Full-to-Full unless otherwise stated on the booking contract). Excess distance beyond any capped vehicle plan is billed strictly per kilometer as listed on the vehicle details page.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-serif font-bold text-navy-900">3. Security Deposit &amp; Refund Settlement</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          Refundable security deposits are itemized separately from rental charges on every invoice. Upon vehicle return in clean mechanical condition without new damage or unpaid traffic violations, 100% of the held deposit is released back to the customer within 24 hours.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-serif font-bold text-navy-900">4. Cancellation, Modification &amp; Refund Policy</h2>
        <ul className="list-disc pl-5 text-sm text-stone-600 space-y-1.5 leading-relaxed">
          <li>
            <strong>Free Cancellation Window:</strong> Cancellations submitted at least <b>24 hours prior</b> to the scheduled pickup time qualify for a 100% refund of prepaid rental fees and security deposit.
          </li>
          <li>
            <strong>Late Cancellation (&lt;24 Hours):</strong> Cancellations made within 24 hours of pickup incur a 20% cancellation fee on the base rental charge. Any collected security deposit is refunded in full.
          </li>
          <li>
            <strong>Modifications &amp; Extensions:</strong> Trip extensions and early returns can be requested from your Account Dashboard and are automatically checked for calendar conflicts before confirmation.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-serif font-bold text-navy-900">5. Insurance &amp; Road Liability</h2>
        <p className="text-sm text-stone-600 leading-relaxed">
          All commercial NepalDrive vehicles carry active third-party and comprehensive vehicle insurance. In cases of collision or off-road negligence, customer liability is capped at the applicable deductible or authorized security deposit limit, except in cases of drunk driving or unauthorized drivers.
        </p>
      </section>
    </div>
  );
}
