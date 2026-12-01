import { apiGet, requestBackend } from './apiClient';

// The real backend (NestJS) wraps every reply as { success, data, meta? }.
// json-server returns the data bare, so calls that moved to the backend go through here.
interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: { total: number; page: number; limit: number; totalPages: number };
}

type Query = Record<string, string | number | boolean | undefined | null>;

export async function backendGet<T>(path: string, query?: Query): Promise<T> {
  const body = await apiGet<Envelope<T>>(path, query);
  return body.data;
}

// Reads every page of a paged list (the backend gives at most 100 rows a page).
export async function backendGetAll<T>(path: string, query: Query = {}, limit = 100): Promise<T[]> {
  const first = await apiGet<Envelope<T[]>>(path, { ...query, page: 1, limit });
  const totalPages = first.meta?.totalPages ?? 1;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) =>
      apiGet<Envelope<T[]>>(path, { ...query, page: index + 2, limit }),
    ),
  );
  return [first, ...rest].flatMap((body) => body.data);
}

// Calls to the real backend under /backend, for the parts of MPDSR that have moved off db.json.
// Each returns the "data" part of the backend's reply.
export const server = {
  async get<T>(path: string, query?: Query): Promise<T> {
    return (await requestBackend<Envelope<T>>(path, {}, query)).data;
  },
  // Every page of a paged list (the backend gives at most 100 rows a page).
  async getAll<T>(path: string, query: Query = {}): Promise<T[]> {
    const pageOf = (page: number) => requestBackend<Envelope<T[]>>(path, {}, { ...query, page, limit: 100 });
    const first = await pageOf(1);
    const totalPages = first.meta?.totalPages ?? 1;
    const rest = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => pageOf(index + 2)));
    return [first, ...rest].flatMap((body) => body.data);
  },
  async post<T>(path: string, body: unknown): Promise<T> {
    return (await requestBackend<Envelope<T>>(path, { method: 'POST', body: JSON.stringify(body) })).data;
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    return (await requestBackend<Envelope<T>>(path, { method: 'PATCH', body: JSON.stringify(body) })).data;
  },
  async delete<T>(path: string): Promise<T | undefined> {
    const body = await requestBackend<Envelope<T> | undefined>(path, { method: 'DELETE' });
    return body?.data;
  },
};
