"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { clearSlideshowReturnStorage } from "@/lib/slideshow-return";

export default function HomeBreadcrumbLink({
  href,
  prefetch,
  className,
  children,
}: {
  href: string;
  prefetch?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      onClick={() => clearSlideshowReturnStorage()}
      className={className}
    >
      {children}
    </Link>
  );
}
