'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { SignInScreen } from './SignInScreen';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth');
        const data = await res.json();
        if (data.authenticated) {
          setIsAuthenticated(true);
          return;
        }
        // Automatically sign in as workspace owner unless user explicitly signed out to switch accounts
        const signedOut =
          typeof window !== 'undefined' &&
          window.sessionStorage.getItem('nk_signed_out') === '1';
        if (!signedOut) {
          const loginRes = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'ashwitha@nouskun.com' }),
          });
          if (loginRes.ok) {
            setIsAuthenticated(true);
            return;
          }
        }
        setIsAuthenticated(false);
      } catch {
        setIsAuthenticated(false);
      }
    };
    checkAuth();
  }, []);

  // Show subtle loading state while checking session
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-[#FDF7E1] flex items-center justify-center text-[#093189] font-medium">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/brand/nouskun-mascot.png"
            alt="NousKūn Brandlabs mascot"
            className="w-20 h-20 object-contain animate-bounce"
          />
          <div className="flex items-center gap-2 font-anton text-lg tracking-wide text-[#093189]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FC0500] animate-ping" />
            <span>Opening NousKūn Brandlabs...</span>
          </div>
        </div>
      </div>
    );
  }

  // If not authenticated, require sign in
  if (!isAuthenticated) {
    return <SignInScreen onSignedIn={() => setIsAuthenticated(true)} />;
  }

  // Full-screen pages for Content Plan, Post Composer, and Notion-style Date Pages
  const isFullScreenPage =
    pathname.includes('/plan/') ||
    pathname.includes('/composer/') ||
    pathname.includes('/date/');

  if (isFullScreenPage) {
    return (
      <div className="min-h-screen bg-[#FDF7E1] text-[#04153B] font-sans selection:bg-[#C5D3F0]">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF7E1] text-[#04153B] font-sans flex flex-col selection:bg-[#C5D3F0]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
        onSignOut={() => setIsAuthenticated(false)}
      />

      <div className="lg:pl-64 flex flex-col flex-1 min-w-0">
        <Navbar onMenuToggle={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
