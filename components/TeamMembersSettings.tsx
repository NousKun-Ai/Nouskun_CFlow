'use client';

import React, { useState, useEffect } from 'react';
import { Users, Plus, Trash2, CheckCircle2, Mail } from 'lucide-react';

interface BrandOption {
  id: string;
  slug: string;
  name: string;
}

interface Member {
  id: string;
  name: string;
  email: string;
  role: 'TEAM' | 'CLIENT';
  brandSlugs: string[];
  title?: string | null;
}

interface TeamMembersSettingsProps {
  brands: BrandOption[];
}

export function TeamMembersSettings({ brands }: TeamMembersSettingsProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'TEAM' | 'CLIENT'>('CLIENT');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMembers = async () => {
    try {
      const res = await fetch('/api/members');
      const data = await res.json();
      if (Array.isArray(data.members)) setMembers(data.members);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  useEffect(() => {
    if (role === 'CLIENT' && selectedSlugs.length === 0 && brands[0]?.slug) {
      setSelectedSlugs([brands[0].slug]);
    }
  }, [role, brands, selectedSlugs.length]);

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
          brandSlugs: role === 'CLIENT' ? selectedSlugs : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save member');
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === data.member.id);
        return exists
          ? prev.map((m) => (m.id === data.member.id ? data.member : m))
          : [...prev, data.member];
      });
      setName('');
      setEmail('');
      setNotice(`Added ${data.member.name} (${data.member.role}) to workspace chat!`);
      setTimeout(() => setNotice(null), 3500);
    } catch (err: any) {
      alert(err.message || 'Failed to add member');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (m: Member) => {
    if (!confirm(`Remove ${m.name} (${m.email}) from workspace?`)) return;
    await fetch(`/api/members/${m.id}`, { method: 'DELETE' });
    setMembers((prev) => prev.filter((x) => x.id !== m.id));
  };

  const toggleMemberBrand = async (m: Member, slug: string) => {
    const next = m.brandSlugs.includes(slug)
      ? m.brandSlugs.filter((s) => s !== slug)
      : [...m.brandSlugs, slug];
    const res = await fetch(`/api/members/${m.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brandSlugs: next }),
    });
    const data = await res.json();
    if (data.member) {
      setMembers((prev) => prev.map((x) => (x.id === m.id ? data.member : x)));
    }
  };

  const teamMembers = members.filter((m) => m.role === 'TEAM');
  const clientMembers = members.filter((m) => m.role === 'CLIENT');

  return (
    <section
      id="team-chat"
      className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-5 scroll-mt-20"
    >
      <div className="flex items-center justify-between pb-3 border-b border-pink-100 flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
            <Users size={18} className="text-pink-600" />
            <span>Team Members &amp; Client Chat Access</span>
          </h2>
          <p className="text-xs text-pink-600/80">
            Team members join every brand chat and receive all &ldquo;Updated&rdquo; notifications. Clients only see their assigned brand(s) and separate chat room (Settings &amp; AI tools stay hidden from clients).
          </p>
        </div>
        <span className="text-xs font-semibold text-pink-700 bg-pink-50 px-2.5 py-1 rounded-full border border-pink-200">
          {teamMembers.length} Team • {clientMembers.length} Client{clientMembers.length === 1 ? '' : 's'}
        </span>
      </div>

      {notice && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={14} className="text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Add Member Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 rounded-2xl bg-pink-50/60 border border-pink-200 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-pink-900 mb-1">
              Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Riya Sharma"
              className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-pink-900 mb-1">
              Email ID *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="riya@nastea.com"
              className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-pink-900 mb-1">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value === 'TEAM' ? 'TEAM' : 'CLIENT')}
              className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs font-semibold text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
            >
              <option value="TEAM">Team Member (all brands + notifications)</option>
              <option value="CLIENT">Client (assigned brand chat only)</option>
            </select>
          </div>
        </div>

        {role === 'CLIENT' && brands.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-pink-800">Assign to brand(s):</span>
            {brands.map((b) => {
              const checked = selectedSlugs.includes(b.slug);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggleSlug(b.slug)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    checked
                      ? 'bg-pink-600 text-white border-pink-600'
                      : 'bg-white text-pink-700 border-pink-200 hover:bg-pink-100'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>{isSaving ? 'Adding...' : 'Add to Chat'}</span>
          </button>
        </div>
      </form>

      {/* Member Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Team */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-pink-600">
            Team Members ({teamMembers.length})
          </div>
          <div className="space-y-2">
            {teamMembers.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-2xl bg-pink-50/40 border border-pink-200/80 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-pink-950 truncate">{m.name}</div>
                  <div className="text-[11px] font-mono text-pink-600 truncate flex items-center gap-1">
                    <Mail size={10} />
                    <span>{m.email}</span>
                  </div>
                  <div className="text-[10px] text-pink-500 mt-0.5">
                    Connected to all brand chats
                  </div>
                </div>
                {m.email !== 'ashwitha@nouskun.com' && (
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    className="p-1.5 text-pink-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    title="Remove member"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Clients */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-700">
            Client Accounts ({clientMembers.length})
          </div>
          {clientMembers.length === 0 ? (
            <div className="p-4 rounded-2xl border border-dashed border-pink-200 text-xs text-pink-400 text-center">
              No clients added yet. Add Nastea&apos;s 2 clients and Baseline&apos;s clients above.
            </div>
          ) : (
            <div className="space-y-2">
              {clientMembers.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200/80 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-pink-950 truncate">{m.name}</div>
                      <div className="text-[11px] font-mono text-purple-700 truncate flex items-center gap-1">
                        <Mail size={10} />
                        <span>{m.email}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(m)}
                      className="p-1.5 text-pink-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                      title="Remove client"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {brands.map((b) => {
                      const active = m.brandSlugs.includes(b.slug);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleMemberBrand(m, b.slug)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
                            active
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-white text-pink-600 border-pink-200 hover:bg-pink-50'
                          }`}
                        >
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
