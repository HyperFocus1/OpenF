import { computed, inject, Service, signal } from '@angular/core';
import { AUTH_SERVICE_TOKEN } from '@configs/tokens';
import { AuthenticatedSession, LoginCredentials, RegistrationData } from '@models/auth/auth.model';

@Service()
export class SessionService {
  private readonly auth = inject(AUTH_SERVICE_TOKEN);
  private readonly sessionState = signal<AuthenticatedSession | null>(null);
  private initialized: Promise<void> | undefined;
  private revision = 0;
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly hasProjectInitializer = computed(
    () => this.sessionState()?.hasProjectInitializer ?? false,
  );
  readonly authenticated = computed(() => this.user() !== null);

  ensureInitialized(): Promise<void> {
    if (this.initialized) return this.initialized;
    const initialization = this.refresh().catch(() => {
      if (this.initialized === initialization) this.initialized = undefined;
    });
    return (this.initialized = initialization);
  }

  async refresh(): Promise<void> {
    const revision = ++this.revision;
    const session = await this.auth.restoreSession();
    if (revision === this.revision) this.sessionState.set(session);
  }

  async login(credentials: LoginCredentials): Promise<void> {
    await this.prepareAuthentication();
    const revision = ++this.revision;
    const session = await this.auth.login(credentials);
    if (revision === this.revision) this.accept(session);
  }

  async register(data: RegistrationData): Promise<void> {
    await this.prepareAuthentication();
    const revision = ++this.revision;
    const session = await this.auth.register(data);
    if (revision === this.revision) this.accept(session);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    this.clear();
  }

  clear(): void {
    ++this.revision;
    this.sessionState.set(null);
    this.initialized = undefined;
  }

  markProjectInitialized(): void {
    this.sessionState.update((session) =>
      session ? { ...session, hasProjectInitializer: true } : session,
    );
  }

  private async prepareAuthentication(): Promise<void> {
    const initialization = this.initialized;
    if (initialization) {
      await initialization;
      if (this.initialized === initialization) return;
    }
    await this.refresh();
  }

  private accept(session: AuthenticatedSession): void {
    this.sessionState.set(session);
    this.initialized = Promise.resolve();
  }
}
