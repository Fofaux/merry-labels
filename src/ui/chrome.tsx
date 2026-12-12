import type { ReactNode } from 'react';

const STEPS = [
  ['Labels', 'Label sheet'],
  ['Names', 'Addresses'],
  ['Design', 'Design the label'],
  ['Print', 'Print'],
] as const;

export function Holly() {
  return (
    <svg className="holly" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 30c2-12 14-20 22-16-2 6-8 8-10 8 8-2 16 2 16 8-6 1-10-2-14-1 4 7 0 14-8 12 4-3 4-8-6-11z" fill="#1e4d3a" />
      <circle cx="33" cy="14" r="4.2" fill="#8f2d3a" />
      <circle cx="24" cy="11" r="3.2" fill="#a33b48" />
      <circle cx="30" cy="20" r="2.6" fill="#8f2d3a" />
    </svg>
  );
}

export function Stepper({ step, canOpen, onStep }: { step: number; canOpen: (index: number) => boolean; onStep: (index: number) => void }) {
  return (
    <nav className="steps" aria-label="Steps">
      {STEPS.map(([short, full], index) => (
        <button
          key={short}
          type="button"
          aria-current={index === step ? 'step' : undefined}
          aria-label={`Step ${index + 1}: ${full}`}
          disabled={!canOpen(index)}
          onClick={() => onStep(index)}
        >
          <span>{index + 1}</span>
          {short}
        </button>
      ))}
    </nav>
  );
}

export function Dock({ children }: { children: ReactNode }) {
  return <div className="dock">{children}</div>;
}

export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="callout" role="note">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
