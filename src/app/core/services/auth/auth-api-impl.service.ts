import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@configs/tokens';
import {
  AuthLoginRequest,
  AuthRegisterRequest,
  AuthSessionResponse,
} from '@core/api/auth/auth-api.dto';
import {
  AuthenticatedSession,
  LoginCredentials,
  RegistrationData,
  SessionFailure,
} from '@models/auth/auth.model';
import { AuthService } from './auth.service';

@Injectable()
export class AuthApiServiceImpl implements AuthService {
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_URL).replace(/\/$/, '') + '/session';

  async restoreSession(): Promise<AuthenticatedSession | null> {
    try {
      return this.toSession(await firstValueFrom(this.http.get<AuthSessionResponse>(this.url)));
    } catch (error: unknown) {
      if (error instanceof HttpErrorResponse && error.status === 401) return null;
      throw error;
    }
  }

  login(credentials: LoginCredentials): Promise<AuthenticatedSession> {
    const request: AuthLoginRequest = credentials;
    return this.authenticate('login', request);
  }

  register(data: RegistrationData): Promise<AuthenticatedSession> {
    const request: AuthRegisterRequest = {
      name: data.name,
      last_name: data.lastName,
      email: data.email,
      password: data.password,
    };
    return this.authenticate('register', request);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<void>(this.url + '/logout', {}));
    } catch (error: unknown) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
    }
  }

  private async authenticate(
    action: 'login' | 'register',
    request: AuthLoginRequest | AuthRegisterRequest,
  ): Promise<AuthenticatedSession> {
    // Always obtain the current anonymous session and CSRF cookie before a mutation.
    await this.restoreSession();
    const result = await firstValueFrom(
      this.http.post<AuthSessionResponse>(this.url + '/' + action, request),
    );
    const session = this.toSession(result);
    if (!session) throw new SessionFailure('invalid-response');
    return session;
  }

  private toSession(response: AuthSessionResponse): AuthenticatedSession | null {
    if (!response.user) return null;
    if (typeof response.hasProjectInitializer !== 'boolean') {
      throw new SessionFailure('invalid-response');
    }
    return {
      user: response.user,
      hasProjectInitializer: response.hasProjectInitializer,
    };
  }
}
