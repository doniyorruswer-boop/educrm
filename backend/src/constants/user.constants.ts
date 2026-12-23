/** Prisma select for a user shown inside another record. Never the whole row: it holds password hashes and pay. */
export const PUBLIC_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
} as const;
