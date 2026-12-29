export type UserRole = 'consultant' | 'mentor' | 'admin';
export type StaffRole = 'mentor' | 'admin';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
  last_names: string;
  invite_code: string;
}

export interface RegisterResponse {
  ok: boolean;
  requiresEmailConfirmation: boolean;
  user?: AuthUser;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  last_names: string;
  email_verified: boolean;
  provider: string;
  is_anonymous: boolean;
}

export interface RefreshResponse {
  access_token: string;
  expires_in: number;
}

export interface LoginResponse {
  ok: boolean;
  autenticado: boolean;
  session?: {
    access_token: string;
    expires_in: number;
  };
  user?: AuthUser;
  error?: {
    code: string;
    message: string;
  };
}

export interface UserProfile {
  user_id: number;
  name: string;
  last_names: string;
  email: string;
  role_name: UserRole;
  family_group_id: number | null;
  family_group_name: string | null;
}

export interface UpdateProfilePayload {
  name: string;
  last_names: string;
}

export interface UpdatedUserProfile {
  user_id: number;
  name: string;
  last_names: string;
  email: string;
  role_name: UserRole;
}

export interface CatalogItem {
  id: number;
  name: string;
  [key: string]: unknown;
}

export interface ProxyQuestion {
  question_id: number;
  question: string;
  question_date: string;
  status: string;
  is_anonymous: boolean;
  author_display_name?: string;
  category_id: number;
  category_name: string;
  frequency_id: number;
  frequency_name: string;
  parent_question_id: number | null;
  answers_count: number;
}

export interface QuestionsFilterParams {
  status?: string | null;
  categoryId?: number | null;
  frequencyId?: number | null;
}

export interface CreateQuestionPayload {
  category_id: number;
  frequency_id: number;
  question: string;
  is_anonymous?: boolean;
  parent_question_id?: number | null;
}

export interface CreatedQuestion {
  question_id: number;
  category_id: number;
  frequency_id: number;
  parent_question_id: number | null;
  question: string;
  question_date: string;
  status: string;
  is_anonymous: boolean;
}

export interface AnswerItem {
  answer_id: number;
  question_id: number;
  mentor_id: number;
  mentor_name: string;
  answer: string;
  answer_date: string;
}

export interface AnswerMutationResult {
  answer_id: number;
  question_id: number;
  user_id: number;
  answer: string;
  answer_date: string;
}

export interface DeleteAnswerResult {
  deleted: true;
}

export interface SetUserRoleResult {
  updated: true;
  user_id: number;
  role_name: UserRole;
}

export interface CreateStaffPayload {
  email: string;
  name: string;
  last_names?: string;
  role: StaffRole;
}

export interface CreateStaffResult {
  ok: true;
}

export interface InvitationItem {
  invitation_id: number;
  max_uses: number;
  uses_count: number;
  expires_at: string;
  created_by: number | null;
  is_active: boolean;
}

export interface CreateInvitationPayload {
  max_uses: number;
  expires_at: string;
}

export interface CreatedInvitation {
  invitation_id: number;
  code: string;
  max_uses: number;
  expires_at: string;
}

export interface RevokeInvitationResult {
  revoked: true;
  invitation_id: number;
}

export class ProxyApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ProxyApiError';
    this.status = status;
    this.code = code;
  }
}
