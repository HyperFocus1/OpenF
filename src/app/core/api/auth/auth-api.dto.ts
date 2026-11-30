import type { SessionUser } from '@models/auth/auth.model';

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface AuthRegisterRequest extends AuthLoginRequest {
  name: string;
  last_name: string;
}

export interface AuthSessionResponse {
  user: SessionUser | null;
  hasProjectInitializer: boolean;
}
