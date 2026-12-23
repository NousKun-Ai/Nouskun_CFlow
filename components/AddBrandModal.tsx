'use client';

import React, { useState } from 'react';
import { X, Sparkles, Plus, ExternalLink } from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';

interface AddBrandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBrandAdded: (brand: any) => void;
}

export function AddBrandModal({ isOpen, onClose, onBrandAdded }: AddBrandModalProps) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [notionUrl, setNotionUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a brand name');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          handle: handle.trim(),
          notionUrl: notionUrl.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create brand');
      }

      onBrandAdded(data.brand);
      setName('');
      setHandle('');
      setNotionUrl('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-pink-950/30 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-pink-100 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-pink-400 hover:text-pink-700 hover:bg-pink-50 transition"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center text-pink-600">
            <Sparkles size={16} />
          </div>
          <h2 className="text-xl font-semibold text-pink-950">Add Client Brand</h2>
        </div>
        <p className="text-sm text-pink-700/70 mb-5">
          Create a new brand workspace. Its calendar and Notion shortcut will immediately appear in your sidebar.
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-pink-900 uppercase tracking-wider mb-1.5">
              Brand Name <span className="text-pink-600">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Lumina Skin, Maison Velvet"
              className="w-full px-3.5 py-2.5 bg-pink-50/50 border border-pink-200 rounded-xl text-pink-950 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Instagram size={13} className="text-pink-500" /> Instagram Handle{' '}
              <span className="text-xs font-normal text-pink-500">(Optional)</span>
            </label>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="e.g. @luminaskin (can be set later)"
              className="w-full px-3.5 py-2.5 bg-pink-50/50 border border-pink-200 rounded-xl text-pink-950 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
            />
            <p className="text-[11px] text-pink-600/70 mt-1">
              You can start planning content right away before connecting Instagram.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <ExternalLink size={13} className="text-pink-500" /> Notion Workspace URL{' '}
              <span className="text-xs font-normal text-pink-500">(Optional)</span>
            </label>
            <input
              type="url"
              value={notionUrl}
              onChange={(e) => setNotionUrl(e.target.value)}
              placeholder="https://notion.so/..."
              className="w-full px-3.5 py-2.5 bg-pink-50/50 border border-pink-200 rounded-xl text-pink-950 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-pink-800 hover:bg-pink-100/60 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="btn-pink-primary px-5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus size={16} />
              <span>{isSubmitting ? 'Creating...' : 'Create Brand'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
