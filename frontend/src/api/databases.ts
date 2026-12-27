import type {
  CreateDatabaseRequest,
  Database,
  DatabaseSize,
  ProvisionedDatabase,
} from '../types/api'
import { http, WRITE_TIMEOUT } from './client'

export async function listDatabases(signal?: AbortSignal) {
  return (await http.get<Database[]>('/databases', { signal })).data
}

export async function getDatabase(id: number, signal?: AbortSignal) {
  return (await http.get<Database>(`/databases/${id}`, { signal })).data
}

export async function getDatabaseSize(id: number, signal?: AbortSignal) {
  return (await http.get<DatabaseSize>(`/databases/${id}/size`, { signal })).data
}

export async function createDatabase(body: CreateDatabaseRequest) {
  return (await http.post<ProvisionedDatabase>('/databases', body, { timeout: WRITE_TIMEOUT })).data
}

export async function resetCredentials(id: number) {
  return (
    await http.post<ProvisionedDatabase>(`/databases/${id}/credentials/reset`, undefined, {
      timeout: WRITE_TIMEOUT,
    })
  ).data
}

export async function deleteDatabase(id: number) {
  await http.delete(`/databases/${id}`, { timeout: WRITE_TIMEOUT })
}
