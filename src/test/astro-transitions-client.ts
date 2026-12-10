// Doble de `astro:transitions/client` para vitest: ese módulo es virtual y solo existe
// dentro de Astro. Lo usa el buscador (`navigate`). Un test que quiera mirar la
// navegación lo moquea encima con `vi.mock('astro:transitions/client', …)`.
export const navigate = (_href: string): Promise<void> => Promise.resolve();
