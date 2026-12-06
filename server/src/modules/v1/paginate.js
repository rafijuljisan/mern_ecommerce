/** Laravel's paginated resource collection: { data, links, meta }. */
export function paginate({ req, items, page, perPage, total }) {
  const path = `${req.protocol}://${req.get('host')}${req.originalUrl.split('?')[0]}`.replace(/\/$/, '');
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const url = (p) => `${path}?page=${p}`;

  const pages = [];
  if (lastPage <= 11) for (let p = 1; p <= lastPage; p += 1) pages.push(p);
  else {
    const window = new Set([1, 2, lastPage - 1, lastPage]);
    for (let p = page - 3; p <= page + 3; p += 1) if (p >= 1 && p <= lastPage) window.add(p);
    let previous = 0;
    for (const p of [...window].sort((a, b) => a - b)) {
      if (previous && p - previous > 1) pages.push('...');
      pages.push(p);
      previous = p;
    }
  }

  const from = total ? (page - 1) * perPage + 1 : null;

  return {
    data: items,
    links: {
      first: url(1),
      last: url(lastPage),
      prev: page > 1 ? url(page - 1) : null,
      next: page < lastPage ? url(page + 1) : null,
    },
    meta: {
      current_page: page,
      from,
      last_page: lastPage,
      links: [
        { url: page > 1 ? url(page - 1) : null, label: '&laquo; Previous', active: false },
        ...pages.map((p) => (p === '...' ? { url: null, label: '...', active: false } : { url: url(p), label: String(p), active: p === page })),
        { url: page < lastPage ? url(page + 1) : null, label: 'Next &raquo;', active: false },
      ],
      path,
      per_page: perPage,
      to: total ? from + items.length - 1 : null,
      total,
    },
  };
}
