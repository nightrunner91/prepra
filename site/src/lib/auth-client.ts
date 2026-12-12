import { createAuthClient } from "better-auth/react";

/**
 * Клиент живёт на том же origin, что и сайт, поэтому baseURL не нужен:
 * запросы уходят на /api/auth/* текущего домена.
 */
export const authClient = createAuthClient();
