export interface SessionUser {
  id: number;
  email: string;
  name: string;
  lastName: string;
}

export interface AuthenticatedSession {
  user: SessionUser;
  hasProjectInitializer: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegistrationData extends LoginCredentials {
  name: string;
  lastName: string;
}

export type SessionFailureCode = 'invalid-credentials' | 'email-taken' | 'invalid-response';

export class SessionFailure extends Error {
  constructor(readonly code: SessionFailureCode) {
    super(code);
    this.name = 'SessionFailure';
  }
}
