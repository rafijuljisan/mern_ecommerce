import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { uniqueSlug } from '../../utils/slug.js';
import { deleteImages, imageUrls } from '../../services/imageService.js';

const parentIdOf = (c) => (c.parent ? String(c.parent) : null);

const toPublic = (c) => ({
  id: String(c._id),
  parentId: parentIdOf(c),
  name: c.name,
  slug: c.slug,
  image: imageUrls(c.image),
  metaTitle: c.metaTitle ?? null,
  metaDescription: c.metaDescription ?? null,
  showOnMenu: c.showOnMenu,
  sortOrder: c.sortOrder,
});

export const toAdmin = (c, productsCount = 0) => ({
  id: String(c._id),
  parentId: parentIdOf(c),
  name: c.name,
  slug: c.slug,
  image: c.image ?? null,
  imageUrls: imageUrls(c.image),
  metaTitle: c.metaTitle ?? null,
  metaDescription: c.metaDescription ?? null,
  ogImage: c.ogImage ?? null,
  ogImageUrls: imageUrls(c.ogImage),
  isActive: c.isActive,
  showOnMenu: c.showOnMenu,
  sortOrder: c.sortOrder,
  productsCount,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

function buildTree(items) {
  const nodes = new Map(items.map((i) => [i.id, { ...i, children: [] }]));
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

/** Active categories as a nested tree, for the storefront menu and filters. */
export async function publicTree({ menuOnly = false } = {}) {
  const filter = { isActive: true, ...(menuOnly ? { showOnMenu: true } : {}) };
  const rows = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
  return buildTree(rows.map(toPublic));
}

/** Id of the category plus every category below it. */
export async function descendantIds(rootId) {
  const all = await Category.find().select('parent').lean();
  const children = new Map();
  for (const c of all) {
    const key = parentIdOf(c);
    if (!key) continue;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(String(c._id));
  }

  const result = [String(rootId)];
  for (let i = 0; i < result.length; i += 1) {
    result.push(...(children.get(result[i]) ?? []));
  }
  return result;
}

export async function adminList({ search, isActive } = {}) {
  const filter = {};
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');

  const [rows, counts] = await Promise.all([
    Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.n]));
  return rows.map((r) => toAdmin(r, countMap.get(String(r._id)) ?? 0));
}

export async function adminGet(id) {
  const doc = await Category.findById(id).lean();
  if (!doc) throw ApiError.notFound('Category not found');
  const productsCount = await Product.countDocuments({ category: id });
  return toAdmin(doc, productsCount);
}

async function assertValidParent(parentId, selfId) {
  const all = await Category.find().select('parent').lean();
  const parents = new Map(all.map((c) => [String(c._id), parentIdOf(c)]));

  if (!parents.has(String(parentId))) {
    throw new ApiError(422, 'Parent category not found', [{ field: 'parentId', message: 'Parent category not found' }]);
  }

  const seen = new Set();
  let cursor = String(parentId);
  while (cursor && !seen.has(cursor)) {
    if (selfId && cursor === String(selfId)) {
      throw new ApiError(422, 'A category cannot be placed inside itself', [
        { field: 'parentId', message: 'A category cannot be placed inside itself or its own children' },
      ]);
    }
    seen.add(cursor);
    cursor = parents.get(cursor) ?? null;
  }
}

const COPY_FIELDS = ['name', 'image', 'metaTitle', 'metaDescription', 'ogImage', 'isActive', 'showOnMenu', 'sortOrder'];

async function toData(body, existing) {
  const data = {};
  for (const key of COPY_FIELDS) if (body[key] !== undefined) data[key] = body[key];

  if (body.slug) data.slug = await uniqueSlug(Category, body.slug, { excludeId: existing?._id });
  else if (!existing) data.slug = await uniqueSlug(Category, body.name);

  if (body.parentId !== undefined) {
    if (body.parentId) await assertValidParent(body.parentId, existing?._id);
    data.parent = body.parentId ?? null;
  }
  return data;
}

export async function createCategory(body) {
  const doc = await Category.create(await toData(body, null));
  return toAdmin(doc.toObject());
}

export async function updateCategory(id, body) {
  const doc = await Category.findById(id);
  if (!doc) throw ApiError.notFound('Category not found');

  const oldFiles = [doc.image, doc.ogImage];
  doc.set(await toData(body, doc));
  await doc.save();

  const stillUsed = new Set([doc.image, doc.ogImage]);
  await deleteImages(oldFiles.filter((f) => f && !stillUsed.has(f)));

  return adminGet(id);
}

export async function deleteCategory(id) {
  const doc = await Category.findById(id);
  if (!doc) throw ApiError.notFound('Category not found');

  if (await Category.exists({ parent: id })) {
    throw ApiError.conflict('This category has sub-categories. Move or delete them first.');
  }
  if (await Product.exists({ $or: [{ category: id }, { categories: id }] })) {
    throw ApiError.conflict('This category still has products. Move or delete them first.');
  }

  await doc.deleteOne();
  await deleteImages([doc.image, doc.ogImage]);
}
