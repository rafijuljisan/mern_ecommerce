import { Link } from 'react-router-dom';

/** Internal paths use the router; full URLs (admin-entered banner links) open as normal anchors. */
export default function SmartLink({ to, children, ...props }) {
  if (/^https?:\/\//i.test(to)) {
    const external = new URL(to).origin !== window.location.origin;
    return (
      <a href={to} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} {...props}>
      {children}
    </Link>
  );
}