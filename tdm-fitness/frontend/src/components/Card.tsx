import type { ReactNode } from "react";

export default function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-graphite-700 bg-graphite-900 p-4 ${className}`}
    >
      {children}
    </div>
  );
}
