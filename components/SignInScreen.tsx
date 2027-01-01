'use client';

import React, { useState } from 'react';
import { Sparkles, Lock, ArrowRight, ShieldCheck, CheckCircle2, User, KeyRound } from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';

interface SignInScreenProps {
  onSignedIn: () => void;
}

export function SignInScreen({ onSignedIn }: SignInScreenProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('nk_signed_out');
      }
      onSignedIn();
    } catch (err: any) {
      setError(err.message || 'Failed to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FDF7E1] via-[#F7F1D8] to-[#E4EAF7] flex flex-col items-center justify-center p-4 sm:p-6 text-[#04153B] font-sans selection:bg-[#C5D3F0]">
      {/* Decorative ambient Brandlabs Cobalt & Red glows */}
      <div className="fixed top-10 left-1/4 w-72 h-72 rounded-full bg-[#093189]/15 blur-3xl pointer-events-none" />
      <div className="fixed bottom-10 right-1/4 w-72 h-72 rounded-full bg-[#FC0500]/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fadeIn">
        {/* Workspace Brand Header with Circular NousKūn Brandlabs Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center relative mb-3">
            <img
              src="/brand/nouskun-wordmark.png"
              alt="NousKūn Brandlabs Logo"
              className="w-28 h-28 object-contain drop-shadow-xl"
            />
            <img
              src="/brand/nouskun-mascot.png"
              alt="NousKūn Brandlabs Mascot"
              className="w-14 h-14 object-contain absolute -bottom-1 -right-8 drop-shadow-lg"
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-anton uppercase tracking-wide text-[#093189]">
            Social Media Organiser
          </h1>

          <p className="text-xs sm:text-sm text-[#1644A8] mt-1 max-w-sm mx-auto">
            Your daily agency whiteboard, multi-brand content planner, team chat, and Instagram scheduler.
          </p>
        </div>

        {/* Sign-in Card */}
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border-2 border-[#093189]/15 shadow-2xl shadow-[#093189]/10 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-bold text-pink-950">Workspace Sign In</h2>
              <p className="text-xs text-pink-600/80">Private workspace behind authentication</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-pink-100 text-pink-700 border border-pink-200">
              Asia/Kolkata
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="p-3 rounded-2xl bg-gradient-to-r from-pink-50/80 to-pink-100/50 border border-pink-200/80 text-xs text-pink-800">
            Enter your email ID to sign into your team or client workspace. Your chats, mentions, and notifications sync to your email.
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1.5 uppercase tracking-wider">
                Email ID <span className="text-pink-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 bg-pink-50/40 border border-pink-200 rounded-xl text-pink-950 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1.5 uppercase tracking-wider">
                Your Name <span className="text-pink-400 font-normal normal-case">(optional if already added)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ashwitha Reddy"
                  className="w-full px-3.5 py-2.5 bg-pink-50/40 border border-pink-200 rounded-xl text-pink-950 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full btn-pink-primary py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-pink-500/25 transition disabled:opacity-50 mt-2"
            >
              <span>{isSubmitting ? 'Signing In...' : 'Enter Organiser Workspace'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Seed Brand Badges indicator */}
          <div className="pt-2 border-t border-pink-100 text-center">
            <div className="text-[11px] text-pink-500 font-medium flex items-center justify-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400" />
              <span>Loaded Brands: Nastea Rituals • The Baseline</span>
            </div>
          </div>
        </div>

        {/* Security / Desktop-first note */}
        <div className="mt-6 text-center text-xs text-pink-600/70 space-y-1">
          <p>Desktop-first agency operating system • Synced with client databases</p>
          <p>© {new Date().getFullYear()} NousKūn Brandlabs. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
