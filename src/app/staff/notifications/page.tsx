import React from 'react';
import dynamic from 'next/dynamic';

const NotificationsListClient = dynamic(() => import('@/components/staff/notifications-list-client').then(m => m.NotificationsListClient), { ssr: false });

export default async function NotificationsPage() {
  return (
    <div className="max-w-3xl mx-auto py-8">
      <h1 className="text-2xl font-semibold mb-4">Notifications</h1>
      <div className="bg-white shadow rounded p-6">
        {/* @ts-ignore */}
        <NotificationsListClient />
      </div>
    </div>
  );
}

