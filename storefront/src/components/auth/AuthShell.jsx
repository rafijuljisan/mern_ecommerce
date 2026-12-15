/** Centered card used by every sign-in page. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="sf-container py-8 sm:py-14">
      <div className="sf-panel mx-auto w-full max-w-md p-6 sm:p-8">
        <header className="mb-6 text-center">
          <h1 className="text-2xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p>}
        </header>

        {children}
      </div>

      {footer && <p className="mx-auto mt-5 max-w-md text-center text-sm text-ink-soft">{footer}</p>}
    </div>
  );
}
