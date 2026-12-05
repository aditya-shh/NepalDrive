import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { api } from '../services/api';
import { ChevronDown, ChevronUp } from 'lucide-react';

const FALLBACK_FAQS = [
  {
    id: 1,
    category: 'Documents',
    question: 'What documents are required to rent a self-drive vehicle in Nepal?',
    answer:
      'Citizens of Nepal must provide a valid Driving License and Citizenship Certificate. Foreign nationals require an International Driving Permit (IDP) alongside a valid passport. When hiring a vehicle with a NepalDrive driver, only basic contact and ID confirmation is needed.',
  },
  {
    id: 2,
    category: 'Pricing & Fuel',
    question: 'Is fuel included in the standard daily hire price?',
    answer:
      'Self-drive rentals operate on a Full-to-Full fuel policy: you receive the tank full and return it full. Chauffeur-driven tour packages can be booked either Fuel-Included or Fuel-at-Actual depending on your route.',
  },
  {
    id: 3,
    category: 'Deposits & Refunds',
    question: 'How does the refundable security deposit work?',
    answer:
      'A refundable security deposit (Rs. 5,000 to Rs. 50,000 depending on vehicle class) is held for self-drive rentals and separated clearly on your invoice. It is refunded within 24 hours after physical return inspection.',
  },
  {
    id: 4,
    category: 'Cancellation',
    question: 'What is the cancellation and refund policy?',
    answer:
      'Cancellations made at least 24 hours before scheduled pickup receive a 100% free refund. Cancellations within 24 hours incur a 20% late cancellation fee on rental charges, with 100% of any security deposit refunded.',
  },
];

export default function FAQ() {
  const [faqs, setFaqs] = useState<any[]>(FALLBACK_FAQS);
  const [openId, setOpenId] = useState<number | null>(1);

  useEffect(() => {
    api
      .getFaqs()
      .then((res) => {
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          setFaqs(res.data);
          setOpenId(res.data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-14 text-left space-y-10">
      <SEO
        title="Frequently Asked Questions | Vehicle Rental Rules in Nepal | NepalDrive"
        description="Answers on driving licenses, security deposits, insurance, cancellation policy, airport pickup, and payment methods in Nepal."
        schema={faqSchema}
      />

      <div className="space-y-3">
        <span className="font-mono text-xs uppercase tracking-widest text-crimson-500 font-semibold">
          Rental Policies &amp; Help Center
        </span>
        <h1 className="text-4xl font-serif font-bold text-navy-900 leading-tight">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-stone-600">
          Clear guidelines on eligibility, security deposits, mileage, insurance, and cancellations across Nepal.
        </p>
      </div>

      <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl bg-white">
        {faqs.map((faq) => {
          const isOpen = openId === faq.id;
          return (
            <div key={faq.id} className="p-5">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : faq.id)}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <div>
                  <span className="block text-[10px] font-mono uppercase text-crimson-500 font-semibold">
                    {faq.category || 'General'}
                  </span>
                  <h2 className="font-serif font-bold text-lg text-navy-900 mt-0.5">{faq.question}</h2>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
                )}
              </button>
              {isOpen && <p className="text-sm text-stone-600 leading-relaxed mt-3">{faq.answer}</p>}
            </div>
          );
        })}
      </div>

      <div className="p-6 bg-navy-900 text-white rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-serif font-bold text-lg">Still have route or permit questions?</h3>
          <p className="text-xs text-stone-300 mt-0.5">Our Kathmandu dispatch team responds within 30 minutes.</p>
        </div>
        <Link
          to="/contact"
          className="px-4 py-2.5 bg-crimson-500 hover:bg-crimson-600 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
        >
          Contact Support
        </Link>
      </div>
    </div>
  );
}
