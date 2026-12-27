import type { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse } from '../types/api'
import { http } from './client'

export async function register(body: RegisterRequest) {
  return (await http.post<RegisterResponse>('/auth/register', body)).data
}

export async function login(body: LoginRequest) {
  return (await http.post<LoginResponse>('/auth/login', body)).data
}

export async function getMe() {
  return (await http.get<{ userId: number }>('/me')).data
}
