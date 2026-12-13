import { useEffect, useState } from 'react';

const pad = (value) => String(value).padStart(2, '0');

/** Ticking countdown to `endsAt` (ISO date). Renders nothing once it has ended. */
export default function Countdown({ endsAt, onEnd }) {
  const target = endsAt ? new Date(endsAt).getTime() : 0;
  const [left, setLeft] = useState(() => Math.max(0, target - Date.now()));

  useEffect(() => {
    if (!target) return undefined;

    const tick = () => {
      const remaining = Math.max(0, target - Date.now());
      setLeft(remaining);
      if (remaining === 0) onEnd?.();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [target, onEnd]);

  if (!target || left <= 0) return null;

  const total = Math.floor(left / 1000);
  const parts = [
    ...(total >= 86_400 ? [[Math.floor(total / 86_400), 'd']] : []),
    [Math.floor((total % 86_400) / 3600), 'h'],
    [Math.floor((total % 3600) / 60), 'm'],
    [total % 60, 's'],
  ];

  return (
    <div className="inline-flex items-center gap-1.5" role="timer" aria-label="Time left">
      {parts.map(([value, unit]) => (
        <span key={unit} className="sf-tick">
          <b>{pad(value)}</b>
          <small>{unit}</small>
        </span>
      ))}
    </div>
  );
}