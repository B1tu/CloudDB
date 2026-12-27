import type { Account, AccountStatus, AdminDatabase, Page, Statistics } from '../types/api'
import { http } from './client'

export interface UserQuery {
  q: string
  role: string
  status: string
  page: number
  size: number
}

export interface AdminDatabaseQuery {
  q: string
  status: string
  ownerId: string
  page: number
  size: number
}

export async function getStatistics(signal?: AbortSignal) {
  return (await http.get<Statistics>('/admin/statistics', { signal })).data
}

export async function listUsers(params: UserQuery, signal?: AbortSignal) {
  return (await http.get<Page<Account>>('/admin/users', { params, signal })).data
}

export async function getUser(id: number, signal?: AbortSignal) {
  return (await http.get<Account>(`/admin/users/${id}`, { signal })).data
}

export async function changeUserStatus(id: number, status: AccountStatus) {
  return (await http.patch<Account>(`/admin/users/${id}/status`, { status })).data
}

export async function listAdminDatabases(
  { ownerId, ...rest }: AdminDatabaseQuery,
  signal?: AbortSignal,
) {
  const params = ownerId ? { ...rest, ownerId } : rest
  return (await http.get<Page<AdminDatabase>>('/admin/databases', { params, signal })).data
}

export async function getAdminDatabase(id: number, signal?: AbortSignal) {
  return (await http.get<AdminDatabase>(`/admin/databases/${id}`, { signal })).data
}
