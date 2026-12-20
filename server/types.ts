

export interface SupabaseServerConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
}

export interface SupabaseProxyConfig {
  supabaseUrl: string;
  anonKey: string;
}

export interface ProxyError {
  code: string;
  message: string;
  status: number;
}

export type ProxyResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: ProxyError };

export type UserRole = 'consultant' | 'mentor' | 'admin';
export type StaffRole = 'mentor' | 'admin';
