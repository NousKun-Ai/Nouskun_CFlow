import { cookies } from 'next/headers';
import { prisma } from './prisma';

export interface ActiveMember {
  id: string;
  name: string;
  email: string;
  role: 'TEAM' | 'CLIENT';
  brandSlugs: string[];
  title?: string | null;
}

export function parseBrandSlugs(raw?: string | null): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export function formatMember(m: any): ActiveMember {
  return {
    id: m.id,
    name: m.name,
    email: m.email.toLowerCase(),
    role: m.role === 'CLIENT' ? 'CLIENT' : 'TEAM',
    brandSlugs: parseBrandSlugs(m.brandSlugs),
    title: m.title || null,
  };
}

export async function ensureDefaultOwner() {
  const existing = await prisma.workspaceMember.findUnique({
    where: { email: 'ashwitha@nouskun.com' },
  });
  if (!existing) {
    return prisma.workspaceMember.create({
      data: {
        name: 'Ashwitha Reddy',
        email: 'ashwitha@nouskun.com',
        role: 'TEAM',
        brandSlugs: '[]',
        title: 'Creative Lead',
      },
    });
  }
  return existing;
}

export async function getActiveMemberFromCookies(): Promise<ActiveMember | null> {
  const cookieStore = await cookies();
  const session = cookieStore.get('nk_session');
  if (!session || session.value !== 'authenticated') {
    return null;
  }

  const emailCookie = cookieStore.get('nk_member_email')?.value?.trim().toLowerCase();
  if (emailCookie) {
    const member = await prisma.workspaceMember.findUnique({
      where: { email: emailCookie },
    });
    if (member) return formatMember(member);
  }

  // Fallback for pre-existing session cookies
  const owner = await ensureDefaultOwner();
  return formatMember(owner);
}

/**
 * Return all workspace members connected to a specific brand chat:
 * - ALL TEAM members
 * - CLIENT members whose brandSlugs includes this brand's slug
 */
export async function getBrandChatMembers(brandSlug: string): Promise<ActiveMember[]> {
  await ensureDefaultOwner();
  const all = await prisma.workspaceMember.findMany({
    orderBy: [{ role: 'desc' }, { name: 'asc' }], // TEAM first, then CLIENT
  });
  return all
    .map(formatMember)
    .filter((m) => m.role === 'TEAM' || m.brandSlugs.includes(brandSlug));
}
