import { ApiError } from './ApiError.js';
import { asyncHandler } from './asyncHandler.js';
import { escapeRegex } from './escapeRegex.js';
import { buildMeta } from './pagination.js';
import { withId } from './serialize.js';

/**
 * Generic admin CRUD handlers for simple resources (banners, coupons, shipping zones).
 *
 *  - list: pagination, search over `searchFields`, exact filters on `filterFields`, whitelisted sort
 *  - beforeSave(body, existingDoc|null): returns the data to persist (slug generation, normalisation)
 *  - beforeDelete(doc): throw to block the deletion
 *  - afterDelete(doc): cleanup (e.g. delete image files)
 *  - afterUpdate(before, after): cleanup of replaced values (plain objects)
 */
export function createCrud({
  Model,
  label,
  searchFields = [],
  filterFields = [],
  sortFields = ['sortOrder', 'createdAt'],
  defaultSort = { sortOrder: 1, _id: -1 },
  serialize = (d) => d,
  beforeSave,
  beforeDelete,
  afterDelete,
  afterUpdate,
}) {
  const plain = (doc) => doc.toObject({ versionKey: false });
  const present = (raw) => serialize(withId(raw));

  const findOrFail = async (id) => {
    const doc = await Model.findById(id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  };

  const list = asyncHandler(async (req, res) => {
    const { page, limit, search, sort, order, isActive } = req.query;
    const filter = {};

    if (isActive !== undefined) filter.isActive = isActive;

    for (const field of filterFields) {
      const value = req.query[field];
      if (value !== undefined && value !== '') filter[field] = value;
    }

    if (search && searchFields.length) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = searchFields.map((f) => ({ [f]: rx }));
    }

    const sortSpec = sort && sortFields.includes(sort) ? { [sort]: order === 'desc' ? -1 : 1 } : defaultSort;

    const [items, total] = await Promise.all([
      Model.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Model.countDocuments(filter),
    ]);

    res.json({ success: true, data: items.map(present), meta: buildMeta(page, limit, total) });
  });

  const get = asyncHandler(async (req, res) => {
    const doc = await findOrFail(req.params.id);
    res.json({ success: true, data: present(plain(doc)) });
  });

  const create = asyncHandler(async (req, res) => {
    const data = beforeSave ? await beforeSave(req.body, null) : req.body;
    const doc = await Model.create(data);
    res.status(201).json({ success: true, data: present(plain(doc)) });
  });

  const update = asyncHandler(async (req, res) => {
    const doc = await findOrFail(req.params.id);
    const before = plain(doc);
    const data = beforeSave ? await beforeSave(req.body, doc) : req.body;
    doc.set(data);
    await doc.save();
    if (afterUpdate) await afterUpdate(before, plain(doc));
    res.json({ success: true, data: present(plain(doc)) });
  });

  const remove = asyncHandler(async (req, res) => {
    const doc = await findOrFail(req.params.id);
    if (beforeDelete) await beforeDelete(doc);
    await doc.deleteOne();
    if (afterDelete) await afterDelete(doc);
    res.json({ success: true, message: `${label} deleted` });
  });

  return { list, get, create, update, remove };
}
