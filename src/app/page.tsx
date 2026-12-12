'use client';

import { api } from '@/lib/api';
import {
  clearSession,
  firstApp,
  hasSystemAccess,
  isHostedPreview,
  readSession,
  sessionFromPayload,
  writeSession,
  type SessionPayload
} from '@/lib/session';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    async function route() {
      if (isHostedPreview()) {
        const session = readSession();
        if (!session) {
          router.replace('/login/');
          return;
        }
        router.replace(
          hasSystemAccess(session.access)
            ? '/dashboard/'
            : `/applications/?name=${encodeURIComponent(firstApp(session.access))}`
        );
        return;
      }
      try {
        const data = await api<SessionPayload>('/auth/session');
        if (!data?.authenticated) {
          clearSession();
          router.replace('/login/');
          return;
        }
        const session = sessionFromPayload(data, readSession()?.email || '');
        writeSession(session.email, session.access);
        router.replace(
          hasSystemAccess(session.access)
            ? '/dashboard/'
            : `/applications/?name=${encodeURIComponent(firstApp(session.access))}`
        );
      } catch {
        clearSession();
        router.replace('/login/');
      }
    }
    route();
  }, [router]);
  return null;
}
