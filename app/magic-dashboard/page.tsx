'use client';

import { useEffect, useState } from 'react';
import { StudentDashboardView } from "../student/dashboard/_components/student-dashboard-view";
import type { StudentClearanceData } from "@/types/eclearance";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";

export default function MagicStudentDashboardPage() {
  const [data, setData] = useState<StudentClearanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDashboard() {
      try {
        const token = localStorage.getItem('magic_link_token');
        if (!token) {
          setError('No authentication token found. Please use the magic link from your email.');
          setLoading(false);
          return;
        }

        const response = await fetch('/api/magic-link/dashboard', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token }),
        });

        if (!response.ok) {
          setError('Failed to load dashboard data. Please try again.');
          setLoading(false);
          return;
        }

        const dashboardData = await response.json();
        setData(dashboardData);
        setLoading(false);
      } catch (err) {
        setError('Failed to load dashboard. Please try again.');
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-md">
          <div className="text-center">
            <BisuLoadingSpinner text="Loading Dashboard..." />
            <h2 className="text-xl font-semibold mb-2 mt-4">Loading Dashboard...</h2>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-md">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error</h1>
          <p className="text-gray-600">{error || 'Failed to load dashboard data'}</p>
        </div>
      </div>
    );
  }

  return <StudentDashboardView data={data} />;
}
