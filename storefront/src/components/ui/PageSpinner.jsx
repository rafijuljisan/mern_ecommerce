/** Centered spinner for a page that is waiting on the network. */
export default function PageSpinner({ label = 'Loading' }) {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status" aria-label={label}>
      <span className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
    </div>
  );
}
