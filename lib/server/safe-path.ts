// Only a path on this site: no other domain, no protocol-relative "//host", no backslashes, no scheme.
export const safePath = (p: string | null | undefined): string => (p && /^\/(?!\/)[\w\-./?=&%]*$/.test(p) ? p : '/');
