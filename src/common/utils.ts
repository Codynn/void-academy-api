import { NotFoundException } from '@nestjs/common';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);

export const slugify = (input: string) =>
  String(input || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200) || 'item';

/** Unique slug: base, base-1, base-2, ... checked with `exists`. */
export const uniqueSlug = async (base: string, exists: (slug: string) => Promise<boolean>) => {
  const root = slugify(base);
  let slug = root;
  for (let i = 1; await exists(slug); i++) slug = `${root}-${i}`;
  return slug;
};

export const toInt = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

export const notFound = (what: string, id: string) => new NotFoundException(`No ${what} found with id: ${id}`);

/** Copy only allowed keys that are present in `body`. */
export const pick = <T extends object>(body: any, keys: (keyof T)[]): Partial<T> => {
  const out: any = {};
  for (const k of keys) if (body && body[k as string] !== undefined) out[k] = body[k as string];
  return out;
};
