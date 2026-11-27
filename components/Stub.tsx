import type { ReactNode } from 'react';

// Placeholder for screens that are routed but not built yet. Listed in replica/build-log.md.
export function Stub({ id, title, note, children }: { id: string; title: string; note: string; children?: ReactNode }) {
  return (
    <div className="page stub">
      <h1>{title}</h1>
      <p className="sub">{note}</p>
      {children}
      <p className="stubnote">Screen {id} is routed and waiting for its build pass.</p>
    </div>
  );
}
