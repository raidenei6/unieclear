'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { BisuLoadingSpinner } from '@/components/shared/eclearance/BisuLoadingSpinner';

function MagicLinkContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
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

        setStatus('success');
        // The verify route has already created a student session cookie.
        // Send the student to the real student dashboard, which reads that
        // session via getSession(). (Do NOT re-verify the token — it is
        // single-use and was just consumed.)
        setTimeout(() => {
          window.location.href = '/student/dashboard';
        }, 500);
      } catch (error) {
        setStatus('error');
        setMessage('Failed to verify magic link. Please try again.');
      }
    }

    verifyAndLogin();
  }, [token, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-md">
        {status === 'loading' && (
          <div className="text-center">
            <BisuLoadingSpinner text="Verifying Magic Link..." />
            <h2 className="text-xl font-semibold mb-2 mt-4">Verifying Magic Link...</h2>
            <p className="text-gray-600">Please wait while we authenticate you.</p>
          </div>
        )}
        {status === 'success' && (
          <div className="text-center">
            <div className="inline-block rounded-full h-8 w-8 bg-green-500 mb-4 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2 text-green-600">Authentication Successful</h2>
            <p className="text-gray-600">Redirecting to dashboard...</p>
          </div>
        )}
        {status === 'error' && (
          <div className="text-center">
            <div className="inline-block rounded-full h-8 w-8 bg-red-500 mb-4 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2 text-red-600">Authentication Failed</h2>
            <p className="text-gray-600">{message}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <BisuLoadingSpinner text="Loading..." />
        </div>
      </div>
    }>
      <MagicLinkContent />
    </Suspense>
  );
}
