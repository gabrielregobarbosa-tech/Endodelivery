'use client';
import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="ed-wheel" role="status" aria-label="Abrindo"><span className="ed-rotor" aria-hidden="true" /></span> : null;
}

export default function NavLink({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<Pending /></Link>;
}
