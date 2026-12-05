import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { Shield, Sparkles, MapPin, Phone, FileCheck, Award } from 'lucide-react';

export default function About() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-left space-y-12">
      <SEO
        title="About Us | Registered Vehicle Hire in Nepal | NepalDrive"
        description="Learn more about NepalDrive Private Limited, a commercial vehicle rental operator in Kathmandu, Pokhara, Chitwan, and across 13 cities in Nepal."
      />

      <div className="space-y-4 max-w-3xl">
        <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
          NepalDrive Private Limited
        </span>
        <h1 className="text-4xl font-serif font-bold text-navy-900 leading-tight">
          Dependable Commercial Vehicle Hire Across Nepal
        </h1>
        <p className="text-base text-stone-600 leading-relaxed">
          Operating out of Lazimpat, Kathmandu with dispatch stations across Pokhara, Chitwan, Lumbini, Biratnagar, Butwal, Dharan, Nepalgunj, and Mustang, NepalDrive provides inspected 4WD Jeeps, family SUVs, city cars, electric EVs, tourist HiAce vans, and dual-sport motorcycles for travelers, families, and organizations.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 bg-white border border-stone-200 rounded-2xl space-y-3">
          <div className="p-2.5 bg-crimson-50 text-crimson-600 rounded-lg w-max">
            <Shield className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-serif font-bold text-navy-900">40-Point Highway Inspection</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Every vehicle undergoes documented brake, suspension, tire tread, and cooling system checks prior to handover, backed by highway replacement coverage.
          </p>
        </div>

        <div className="p-6 bg-white border border-stone-200 rounded-2xl space-y-3">
          <div className="p-2.5 bg-crimson-50 text-crimson-600 rounded-lg w-max">
            <FileCheck className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-serif font-bold text-navy-900">Registered &amp; VAT Compliant</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Properly insured commercial fleet registered under Nepal Department of Transport Management regulations, offering formal PAN/VAT invoices for NGOs and corporate clients.
          </p>
        </div>

        <div className="p-6 bg-white border border-stone-200 rounded-2xl space-y-3">
          <div className="p-2.5 bg-crimson-50 text-crimson-600 rounded-lg w-max">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-serif font-bold text-navy-900">No Hidden Surprises</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Transparent NPR daily rates, clear advance rules, verified manual bank/QR receipts, and refundable security deposits released upon return inspection.
          </p>
        </div>
      </div>

      <div className="p-8 bg-navy-900 text-white rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-crimson-400">
            <Award className="w-4 h-4" />
            Head Office &amp; Dispatch Center
          </div>
          <h2 className="text-2xl font-serif font-bold">Lazimpat Road, Kathmandu 44600</h2>
          <p className="text-xs text-stone-300 leading-relaxed">
            Visit our main dispatch office 5 minutes from Thamel or coordinate Tribhuvan International Airport, Pokhara, and Sauraha pickups directly with our operations team.
          </p>
          <div className="pt-2 space-y-1.5 text-xs font-mono text-stone-300">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-crimson-400" />
              <span>Hours: 6:00 AM – 10:00 PM NST (24/7 Airport Arrivals)</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-crimson-400" />
              <span>Dispatch Hotline: +977-9703900903</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap md:justify-end gap-3">
          <Link
            to="/vehicles"
            className="px-5 py-3 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            Browse Fleet
          </Link>
          <Link
            to="/contact"
            className="px-5 py-3 bg-white text-navy-900 hover:bg-stone-100 text-xs font-semibold rounded-lg transition-colors"
          >
            Contact Dispatch
          </Link>
        </div>
      </div>
    </div>
  );
}
