'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Nav() {
  const path = usePathname() || '/';
  return (
    <nav className="nav">
      <Link href="/" className={path === '/' ? 'on' : ''}>Board</Link>
      <Link href="/team" className={path.startsWith('/team') ? 'on' : ''}>AI Workforce</Link>
      <Link href="/command" className={path.startsWith('/command') ? 'on' : ''}>Command Center</Link>
    </nav>
  );
}
