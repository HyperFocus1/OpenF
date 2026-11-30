import { Component, computed, input, output, signal } from '@angular/core';
import {
  form,
  FormField as SignalField,
  maxLength,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { ProjectDraft } from '@models/kanban/kanban.model';
import { Alert, Button, FormField, Icon, Input } from '@shared/ui';

@Component({
  selector: 'of-project-onboarding',
  imports: [Alert, Button, FormField, Icon, Input, SignalField],
  template: `
    <section
      id="kanban-panel"
      class="grid min-h-[calc(100dvh-13rem)] place-items-center py-10 compact:min-h-0 compact:py-8"
      role="region"
      aria-labelledby="project-onboarding-title"
    >
      <div
        class="w-full max-w-[540px] rounded-2xl border border-outline-subtle bg-surface p-8 compact:p-5"
      >
        <div
          class="mb-6 flex size-14 items-center justify-center rounded-2xl bg-selected text-primary [--of-icon-size:25px]"
          aria-hidden="true"
        >
          <of-icon name="projects" />
        </div>
        <h2
          id="project-onboarding-title"
          class="text-[26px] leading-tight font-medium tracking-[-0.02em] text-content-strong"
        >
          Crea tu primer proyecto
        </h2>
        <p class="mt-3 max-w-[58ch] text-[13px] leading-5 text-content-muted">
          Ponle un nombre y define el objetivo. Prepararemos un tablero con sus columnas iniciales
          para que puedas empezar.
        </p>

        @if (error()) {
          <of-alert class="mt-6">{{ error() }}</of-alert>
        }

        <form
          class="mt-7 flex flex-col gap-5"
          novalidate
          [attr.aria-busy]="busy() || null"
          (submit)="onSubmit($event)"
        >
          <fieldset class="m-0 flex min-w-0 flex-col gap-5 border-0 p-0" [disabled]="busy()">
            <of-form-field
              label="Nombre del proyecto"
              controlId="project-title"
              hint="Máximo 15 caracteres."
              [error]="titleError()"
            >
              <input
                id="project-title"
                ofInput
                placeholder=" "
                autocomplete="off"
                [formField]="projectForm.title"
                [ofInvalid]="!!titleError()"
                [attr.aria-describedby]="
                  titleError() ? 'project-title-error' : 'project-title-hint'
                "
              />
            </of-form-field>

            <label class="flex min-w-0 flex-col gap-2 text-xs text-content-muted">
              Objetivo del proyecto
              <textarea
                id="project-description"
                rows="4"
                class="w-full resize-y rounded-control border border-[var(--of-input-outline)] bg-transparent p-3 font-sans text-[13px] leading-5 text-content outline-none placeholder:text-content-muted hover:border-[var(--of-input-outline-hover)] focus:border-focus focus:ring-2 focus:ring-[var(--of-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50"
                [class.border-danger]="!!descriptionError()"
                placeholder="¿Qué quieres conseguir con este proyecto?"
                [formField]="projectForm.description"
                [attr.aria-invalid]="descriptionError() ? 'true' : null"
                [attr.aria-describedby]="'project-description-message'"
              ></textarea>
              <span
                id="project-description-message"
                class="px-1 text-xs leading-[18px]"
                [class.text-danger]="!!descriptionError()"
              >
                {{ descriptionError() ?? 'Entre 8 y 400 caracteres.' }}
              </span>
            </label>

            <button
              ofButton="primary"
              icon="plus"
              size="lg"
              type="submit"
              class="mt-1 w-full"
              [busy]="busy()"
            >
              {{ busy() ? 'Creando proyecto…' : 'Crear proyecto' }}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  `,
  host: { class: 'block min-w-0' },
})
export class ProjectOnboarding {
  readonly busy = input(false);
  readonly error = input('');
  readonly created = output<ProjectDraft>();
  private readonly draft = signal<ProjectDraft>({ title: '', description: '' });
  protected readonly projectForm = form(this.draft, (path) => {
    required(path.title, { message: 'Escribe el nombre del proyecto.' });
    maxLength(path.title, 15, { message: 'Usa un máximo de 15 caracteres.' });
    validate(path.title, ({ value }) =>
      value().trim()
        ? null
        : { kind: 'blank', message: 'Escribe el nombre del proyecto.' },
    );
    required(path.description, { message: 'Describe el objetivo del proyecto.' });
    minLength(path.description, 8, { message: 'Usa al menos 8 caracteres.' });
    maxLength(path.description, 400, { message: 'Usa un máximo de 400 caracteres.' });
    validate(path.description, ({ value }) =>
      value().trim()
        ? null
        : { kind: 'blank', message: 'Describe el objetivo del proyecto.' },
    );
  });
  protected readonly titleError = computed(() =>
    this.projectForm.title().touched()
      ? (this.projectForm.title().errors()[0]?.message ?? null)
      : null,
  );
  protected readonly descriptionError = computed(() =>
    this.projectForm.description().touched()
      ? (this.projectForm.description().errors()[0]?.message ?? null)
      : null,
  );

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.projectForm, {
      action: async () => {
        this.created.emit({
          title: this.draft().title.trim(),
          description: this.draft().description.trim(),
        });
      },
    });
  }
}
