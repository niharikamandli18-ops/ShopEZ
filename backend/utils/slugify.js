const slugify = (text = '') =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const uniqueSlug = (text) => `${slugify(text)}-${Math.random().toString(36).slice(2, 7)}`;

module.exports = { slugify, uniqueSlug };
