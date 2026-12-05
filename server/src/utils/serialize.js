/** Turns a lean Mongo document into an API object: `_id` becomes `id`, `__v` is dropped. */
export const withId = (doc) => {
  if (!doc) return doc;
  const { _id, __v, ...rest } = doc;
  return { id: String(_id), ...rest };
};
