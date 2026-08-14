export const SUPER_ADMIN_EMAIL = 'mostafakareem978@gmail.com';

export const isSuperAdmin = (user) =>
    !!user && typeof user.email === 'string' &&
    user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

export const slugify = (s) =>
    String(s || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
        .replace(/^-+|-+$/g, '');