export const initialsOf = (name) =>
  String(name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

export const roleLabel = (user) => (user?.isSuperAdmin ? 'Super admin' : user?.role?.name ?? 'Staff');