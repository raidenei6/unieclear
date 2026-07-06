'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { BisuLoadingSpinner } from '@/components/shared/eclearance/BisuLoadingSpinner';
import { ArrowRight, GraduationCap, Shield, CheckCircle } from 'lucide-react';

function MagicLinkContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'landing'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function verifyAndLogin() {
      if (!token) {
        setStatus('error');
        setMessage('No magic link token provided.');
        return;
      }

      try {
        // Call the API to verify the magic link and create session
        const response = await fetch('/api/magic-link/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token }),
        });

        const data = await response.json();

        if (!response.ok) {
          // Check if the error is due to expired link
          if (data.expired) {
            router.push('/magic-link/expired');
            return;
          }
          setStatus('error');
          setMessage(data.error || 'Failed to verify magic link');
          return;
        }

        setStatus('landing');
      } catch (error) {
        setStatus('error');
        setMessage('Failed to verify magic link. Please try again.');
      }
    }

    verifyAndLogin();
  }, [token, router]);

  const handleContinue = () => {
    router.push('/student/dashboard');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900 flex items-center justify-center p-4">
      {status === 'loading' && (
        <div className="text-center">
          <BisuLoadingSpinner text="Verifying Magic Link..." />
          <h2 className="text-xl font-semibold mb-2 mt-4 text-white">Verifying Magic Link...</h2>
          <p className="text-purple-200">Please wait while we authenticate you.</p>
        </div>
      )}
      {status === 'landing' && (
        <div className="max-w-2xl w-full">
          <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-6 sm:p-8 md:p-12 shadow-2xl border border-white/20">
            {/* Logo Section */}
            <div className="flex justify-center mb-6 sm:mb-8">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/20 rounded-2xl flex items-center justify-center animate-bounce">
                <GraduationCap className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
              </div>
            </div>

            {/* Welcome Text */}
            <div className="text-center mb-6 sm:mb-8">
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-4 animate-fade-in">
                Welcome to BISU
              </h1>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-purple-200 mb-3 sm:mb-4 animate-fade-in-delay">
                E-Clearance System
              </h2>
              <p className="text-purple-100 text-sm sm:text-base md:text-lg px-2 animate-fade-in-delay-2">
                Your secure digital clearance portal for a seamless academic journey
              </p>
            </div>

            {/* Features */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
              <div className="bg-white/10 rounded-xl p-4 text-center animate-slide-up">
                <Shield className="w-7 h-7 sm:w-8 sm:h-8 text-purple-300 mx-auto mb-2" />
                <p className="text-white text-xs sm:text-sm font-medium">Secure</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 text-center animate-slide-up-delay">
                <CheckCircle className="w-7 h-7 sm:w-8 sm:h-8 text-purple-300 mx-auto mb-2" />
                <p className="text-white text-xs sm:text-sm font-medium">Fast</p>
              </div>
              <div className="bg-white/10 rounded-xl p-4 text-center animate-slide-up-delay-2">
                <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-purple-300 mx-auto mb-2" />
                <p className="text-white text-xs sm:text-sm font-medium">Easy</p>
              </div>
            </div>

            {/* Continue Button */}
            <div className="flex justify-center px-2">
              <button
                onClick={handleContinue}
                className="group w-full sm:w-auto bg-white text-purple-900 px-6 sm:px-8 py-3 sm:py-4 rounded-full font-semibold text-base sm:text-lg shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3 animate-pulse-slow"
              >
                Continue
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      )}
      {status === 'error' && (
        <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-2xl">
          <div className="text-center">
            <div className="inline-block rounded-full h-16 w-16 bg-red-100 mb-4 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-semibold mb-2 text-gray-900">Authentication Failed</h2>
            <p className="text-gray-600 mb-6">{message}</p>
            <button
              onClick={() => router.push('/')}
              className="bg-purple-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-purple-700 transition-colors"
            >
              Return to Home
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-purple-800 to-indigo-900 flex items-center justify-center">
        <div className="text-center">
          <BisuLoadingSpinner text="Loading..." />
        </div>
      </div>
    }>
      <MagicLinkContent />
    </Suspense>
  );
}
