/** Label + control + message. `htmlFor` must match the control's id; TextInput wires up the error text itself. */
export default function Field({ label, htmlFor, required = false, error, hint, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="ac-label">
        {label}
        {required && <i aria-hidden="true"> *</i>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="ac-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${htmlFor}-hint`} className="ac-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
