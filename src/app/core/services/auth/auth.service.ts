import {
  AuthenticatedSession,
  LoginCredentials,
  RegistrationData,
} from '@models/auth/auth.model';

/** Authentication contract. API and mock implementations do not own application state. */
export interface AuthService {
  restoreSession(): Promise<AuthenticatedSession | null>;
  login(credentials: LoginCredentials): Promise<AuthenticatedSession>;
  register(data: RegistrationData): Promise<AuthenticatedSession>;
  logout(): Promise<void>;
}
