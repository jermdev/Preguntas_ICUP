import {
  ProxyApiError,
  type AnswerItem,
  type AnswerMutationResult,
  type CatalogItem,
  type CreatedInvitation,
  type CreatedQuestion,
  type CreateInvitationPayload,
  type CreateQuestionPayload,
  type CreateStaffPayload,
  type CreateStaffResult,
  type DeleteAnswerResult,
  type InvitationItem,
  type LoginPayload,
  type LoginResponse,
  type ProxyQuestion,
  type QuestionsFilterParams,
  type RefreshResponse,
  type RegisterPayload,
  type RegisterResponse,
  type RevokeInvitationResult,
  type SetUserRoleResult,
  type UpdatedUserProfile,
  type UpdateProfilePayload,
  type UserProfile,
  type UserRole,
} from '../types/proxy.types';
import { esErrorTecnico, MENSAJES_ERROR_USUARIO } from '../../shared/mensajesError';

const TOKEN_STORAGE_KEY = 'icup_access_token';
const SESSION_EXPIRY_KEY = 'icup_token_expires_at';
const REQUEST_TIMEOUT_MS = 15_000;

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isTokenExpired(): boolean {
  try {
    const expiryRaw = localStorage.getItem(SESSION_EXPIRY_KEY);
    if (!expiryRaw) return false;
    const expiryMs = Number(expiryRaw);
    return Number.isFinite(expiryMs) && Date.now() >= expiryMs;
  } catch {
    return false;
  }
}

export function setStoredToken(token: string, expiresInSeconds?: number): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    if (expiresInSeconds && expiresInSeconds > 0) {
      localStorage.setItem(SESSION_EXPIRY_KEY, String(Date.now() + expiresInSeconds * 1000));
    } else {
      localStorage.removeItem(SESSION_EXPIRY_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearStoredToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(SESSION_EXPIRY_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface ParsedErrorBody {
  message: string;
  code: string;
}

function parseErrorBody(body: unknown): ParsedErrorBody | null {
  if (!body || typeof body !== 'object') {
    return null;
  }

  const obj = body as Record<string, unknown>;

  if (obj.error && typeof obj.error === 'object') {
    const errObj = obj.error as Record<string, unknown>;
    return {
      message: typeof errObj.message === 'string' ? errObj.message.trim() : '',
      code:
        typeof errObj.code === 'string' && errObj.code.trim()
          ? errObj.code.trim()
          : 'API_ERROR',
    };
  }

  if (typeof obj.error === 'string' && obj.error.trim()) {
    return { message: obj.error.trim(), code: 'API_ERROR' };
  }

  if (typeof obj.message === 'string' && obj.message.trim()) {
    return { message: obj.message.trim(), code: 'API_ERROR' };
  }

  return null;
}

/**
 * Convierte cualquier respuesta no exitosa en un ProxyApiError con un
 * mensaje seguro para el usuario. Los detalles técnicos solo se registran
 * en consola y nunca se muestran en la interfaz.
 */
function buildApiError(status: number, body: unknown): ProxyApiError {
  const parsed = parseErrorBody(body);
  const code = parsed?.code ?? 'API_ERROR';
  const serverMessage = parsed?.message ?? '';

  // Fallos de infraestructura/servidor: mensaje genérico de la aplicación.
  if (esErrorTecnico(status, code)) {
    console.error('[API] Error del servidor:', { status, code, message: serverMessage });
    return new ProxyApiError(MENSAJES_ERROR_USUARIO.PROBLEMA_APLICACION, status, code);
  }

  // Sesión expirada o token inválido (no aplica a credenciales incorrectas del login).
  if (
    code === 'MISSING_TOKEN' ||
    code === 'REFRESH_FAILED' ||
    code === 'MISSING_REFRESH_TOKEN' ||
    code === 'UNAUTHORIZED' ||
    (status === 401 && code !== 'INVALID_CREDENTIALS' && code !== 'EMAIL_NOT_CONFIRMED')
  ) {
    return new ProxyApiError(MENSAJES_ERROR_USUARIO.SESION_EXPIRADA, status, code);
  }

  if (status === 401 && code === 'INVALID_CREDENTIALS') {
    return new ProxyApiError(serverMessage || 'Correo o contraseña incorrectos.', status, code);
  }

  if ((status === 401 || status === 403) && code === 'EMAIL_NOT_CONFIRMED') {
    return new ProxyApiError(
      serverMessage || 'Debes confirmar tu correo electrónico antes de iniciar sesión.',
      status,
      code,
    );
  }

  if (status === 403) {
    return new ProxyApiError(serverMessage || MENSAJES_ERROR_USUARIO.SIN_PERMISOS, status, code);
  }

  if (status === 404) {
    return new ProxyApiError(serverMessage || MENSAJES_ERROR_USUARIO.NO_ENCONTRADO, status, code);
  }

  if (status === 400 || status === 409 || status === 422) {
    return new ProxyApiError(serverMessage || MENSAJES_ERROR_USUARIO.VALIDACION, status, code);
  }

  return new ProxyApiError(MENSAJES_ERROR_USUARIO.SOLICITUD_INVALIDA, status, code);
}

let unauthorizedHandler: (() => void) | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

const AUTH_EXEMPT_PATHS = new Set(['/api/login', '/api/register', '/api/refresh', '/api/logout']);

function isAuthExemptPath(path: string): boolean {
  const pathname = path.split('?')[0];
  return AUTH_EXEMPT_PATHS.has(pathname);
}

/**
 * Intenta renovar el access token usando la cookie httpOnly de refresh.
 * Single-flight: múltiples llamadas concurrentes comparten una sola petición.
 */
export function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/refresh', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        clearStoredToken();
        unauthorizedHandler?.();
        return false;
      }

      const data = (await response.json()) as Partial<RefreshResponse>;
      if (typeof data.access_token !== 'string' || !data.access_token.trim()) {
        clearStoredToken();
        unauthorizedHandler?.();
        return false;
      }

      setStoredToken(
        data.access_token,
        typeof data.expires_in === 'number' ? data.expires_in : undefined,
      );
      return true;
    } catch {
      clearStoredToken();
      unauthorizedHandler?.();
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true,
  hasRetried = false,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const canRefresh = requiresAuth && !isAuthExemptPath(path);

  if (requiresAuth) {
    let token = getStoredToken();
    if ((!token || isTokenExpired()) && canRefresh && !hasRetried) {
      const refreshed = await refreshAccessToken();
      if (!refreshed) {
        throw new ProxyApiError(
          MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
          401,
          'MISSING_TOKEN',
        );
      }
      token = getStoredToken();
      hasRetried = true;
    }

    if (!token) {
      unauthorizedHandler?.();
      throw new ProxyApiError(
        MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
        401,
        'MISSING_TOKEN',
      );
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ProxyApiError(MENSAJES_ERROR_USUARIO.TIEMPO_AGOTADO, 0, 'TIMEOUT');
    }
    throw new ProxyApiError(MENSAJES_ERROR_USUARIO.RED, 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 401 && canRefresh && !hasRetried) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return requestJson<T>(path, options, requiresAuth, true);
    }
    throw new ProxyApiError(
      MENSAJES_ERROR_USUARIO.SESION_EXPIRADA,
      401,
      'REFRESH_FAILED',
    );
  }

  let parsedBody: unknown = null;
  let parseFailed = false;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsedBody = await response.json();
    } catch {
      parseFailed = true;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && requiresAuth && !canRefresh) {
      unauthorizedHandler?.();
    }
    throw buildApiError(response.status, parsedBody);
  }

  if (parseFailed || parsedBody === null) {
    throw new ProxyApiError(
      MENSAJES_ERROR_USUARIO.RESPUESTA_INESPERADA,
      0,
      'INVALID_RESPONSE',
    );
  }

  return parsedBody as T;
}

function buildQuestionQueryString(filters: QuestionsFilterParams = {}): string {
  const params = new URLSearchParams();
  if (filters.status && filters.status.trim() !== '') {
    params.set('status', filters.status.trim());
  }
  if (typeof filters.categoryId === 'number' && Number.isInteger(filters.categoryId) && filters.categoryId > 0) {
    params.set('categoryId', String(filters.categoryId));
  }
  if (typeof filters.frequencyId === 'number' && Number.isInteger(filters.frequencyId) && filters.frequencyId > 0) {
    params.set('frequencyId', String(filters.frequencyId));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const proxyApi = {
  // Auth
  login(payload: LoginPayload): Promise<LoginResponse> {
    return requestJson<LoginResponse>(
      '/api/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false,
    );
  },

  register(payload: RegisterPayload): Promise<RegisterResponse> {
    return requestJson<RegisterResponse>(
      '/api/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false,
    );
  },

  async refresh(): Promise<void> {
    const ok = await refreshAccessToken();
    if (!ok) {
      throw new ProxyApiError(MENSAJES_ERROR_USUARIO.SESION_EXPIRADA, 401, 'REFRESH_FAILED');
    }
  },

  async logout(): Promise<void> {
    const headers = new Headers({ Accept: 'application/json' });
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    await fetch('/api/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
    });
  },

  // Profile
  getProfile(): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/profile', { method: 'GET' });
  },

  updateProfile(payload: UpdateProfilePayload): Promise<UpdatedUserProfile> {
    return requestJson<UpdatedUserProfile>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Catalogs
  getCategories(): Promise<CatalogItem[]> {
    return requestJson<CatalogItem[]>('/api/categories', { method: 'GET' });
  },

  getFrequencies(): Promise<CatalogItem[]> {
    return requestJson<CatalogItem[]>('/api/frequencies', { method: 'GET' });
  },

  // Questions
  getQuestions(filters?: QuestionsFilterParams): Promise<ProxyQuestion[]> {
    return requestJson<ProxyQuestion[]>(`/api/questions${buildQuestionQueryString(filters)}`, {
      method: 'GET',
    });
  },

  getMyQuestions(filters?: QuestionsFilterParams): Promise<ProxyQuestion[]> {
    return requestJson<ProxyQuestion[]>(`/api/questions/mine${buildQuestionQueryString(filters)}`, {
      method: 'GET',
    });
  },

  createQuestion(payload: CreateQuestionPayload): Promise<CreatedQuestion> {
    return requestJson<CreatedQuestion>('/api/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Answers
  getAnswersByQuestion(questionId: number): Promise<AnswerItem[]> {
    return requestJson<AnswerItem[]>(`/api/questions/${questionId}/answers`, { method: 'GET' });
  },

  createAnswer(questionId: number, answer: string): Promise<AnswerMutationResult> {
    return requestJson<AnswerMutationResult>(`/api/questions/${questionId}/answers`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });
  },

  updateAnswer(answerId: number, answer: string): Promise<AnswerMutationResult> {
    return requestJson<AnswerMutationResult>(`/api/answers/${answerId}`, {
      method: 'PATCH',
      body: JSON.stringify({ answer }),
    });
  },

  deleteAnswer(answerId: number): Promise<DeleteAnswerResult> {
    return requestJson<DeleteAnswerResult>(`/api/answers/${answerId}`, {
      method: 'DELETE',
    });
  },

  // Admin
  setUserRole(userId: number, roleName: UserRole): Promise<SetUserRoleResult> {
    return requestJson<SetUserRoleResult>(`/api/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role_name: roleName }),
    });
  },

  inviteStaff(payload: CreateStaffPayload): Promise<CreateStaffResult> {
    return requestJson<CreateStaffResult>('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createInvitation(payload: CreateInvitationPayload): Promise<CreatedInvitation> {
    return requestJson<CreatedInvitation>('/api/admin/invitations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getInvitations(): Promise<InvitationItem[]> {
    return requestJson<InvitationItem[]>('/api/admin/invitations', {
      method: 'GET',
    });
  },

  revokeInvitation(invitationId: number): Promise<RevokeInvitationResult> {
    return requestJson<RevokeInvitationResult>(`/api/admin/invitations/${invitationId}`, {
      method: 'DELETE',
    });
  },
};
