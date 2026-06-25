'use client';

import Link from 'next/link';
import { Clock, AlertCircle } from 'lucide-react';

export default function MagicLinkExpiredPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-indigo-100 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
        {/* Icon */}
        <div className="mx-auto mb-6 flex items-center justify-center w-20 h-20 bg-amber-100 rounded-full">
          <Clock className="w-10 h-10 text-amber-600" />
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Magic Link Expired
        </h1>

        {/* Description */}
        <p className="text-gray-600 mb-6">
          Your magic link has expired. Magic links are valid for 24 hours for security reasons.
        </p>

        {/* Info Box */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-left text-sm text-amber-800">
              <p className="font-semibold mb-1">What to do:</p>
              <p>Contact your campus administrator to request a new magic link. They can send you a fresh access link to your student email.</p>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <Link
          href="/student/login"
          className="inline-block w-full bg-[#4b1d8f] hover:bg-[#330070] text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200"
        >
          Return to Login
        </Link>

        {/* Footer */}
        <p className="mt-6 text-sm text-gray-500">
          BISU E-Clearance System
        </p>
      </div>
    </div>
  );
}
