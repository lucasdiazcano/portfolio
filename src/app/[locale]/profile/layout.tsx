import type { Metadata } from 'next';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return portfolioShareMetadata('profile', (await params).locale);
}

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
