import { Injectable } from '@angular/core';
import {
  AuthenticatedSession,
  LoginCredentials,
  RegistrationData,
  SessionFailure,
  SessionUser,
} from '@models/auth/auth.model';
import { AuthService } from './auth.service';

interface DemoAccount { user: SessionUser; password: string; }

/** Ephemeral demo only. No HTTP, cookies, tokens or browser storage. Reload resets it. */
@Injectable()
export class AuthMockServiceImpl implements AuthService {
  private readonly accounts: DemoAccount[] = [{
    user: { id: 1, email: 'admin@gmail.com', name: 'Demo', lastName: 'OpenF' },
    password: '1234',
  },
  {
    user: { id: 2, email: 'demo@openf.local', name: 'Demo', lastName: 'OpenF' },
    password: 'OpenF1234!',
  }];
  private currentUser: SessionUser | null = null;

  async restoreSession(): Promise<AuthenticatedSession | null> {
    return this.currentUser ? this.session(this.currentUser) : null;
  }

  async login(credentials: LoginCredentials): Promise<AuthenticatedSession> {
    const account = this.accounts.find(item => item.user.email === credentials.email.trim().toLowerCase());
    if (!account || account.password !== credentials.password) throw new SessionFailure('invalid-credentials');
    this.currentUser = { ...account.user };
    return this.session(this.currentUser);
  }

  async register(data: RegistrationData): Promise<AuthenticatedSession> {
    const email = data.email.trim().toLowerCase();
    if (this.accounts.some(item => item.user.email === email)) throw new SessionFailure('email-taken');
    const user = { id: this.accounts.length + 1, email, name: data.name.trim(), lastName: data.lastName.trim() };
    this.accounts.push({ user, password: data.password });
    this.currentUser = { ...user };
    return this.session(user);
  }

  async logout(): Promise<void> {
    this.currentUser = null;
  }

  private session(user: SessionUser): AuthenticatedSession {
    return { user: { ...user }, hasProjectInitializer: true };
  }
}
