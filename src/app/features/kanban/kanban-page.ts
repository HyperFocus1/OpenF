import { Component, inject } from '@angular/core';
import { provideKanban } from '@configs/kanban.providers';
import { Kanban } from './kanban';
import { Alert, Button } from '@shared/ui';
import { KanbanLayout } from './components/kanban-layout/kanban-layout';
import { KanbanLoading } from './components/kanban-loading/kanban-loading';
import { ProjectOnboarding } from './components/project-onboarding/project-onboarding';
import { KanbanUiStateService } from './kanban-ui-state.service';

/** Route boundary: connects DI with the input/output view, without mapping source data. */
@Component({
  selector: 'of-kanban-page',
  imports: [Alert, Button, Kanban, KanbanLayout, KanbanLoading, ProjectOnboarding],
  providers: [provideKanban(), KanbanUiStateService],
  template: `
    <of-kanban-layout
      [tabs]="state.empty() ? [] : state.tabs"
      [activeView]="state.activeView()"
      (activeViewChange)="state.dispatch({ type: 'viewChanged', value: $event })"
    >
      @if (state.view(); as view) {
        <of-kanban
          [view]="view"
          [savingMoves]="state.savingMoves()"
          (action)="state.dispatch($event)"
        />
      } @else if (state.empty()) {
        <of-project-onboarding
          [busy]="state.saving()"
          [error]="state.error()"
          (created)="state.createProject($event)"
        />
      } @else if (state.error()) {
        <div
          id="kanban-panel"
          role="tabpanel"
          [attr.aria-labelledby]="'kanban-panel-tab-' + state.activeView()"
          tabindex="0"
        >
          <of-alert class="mt-6">{{ state.error() }}</of-alert>
          <button ofButton="secondary" class="mt-4" (click)="state.reload()">
            Reintentar carga
          </button>
        </div>
      } @else if (state.activeView() === 'board') {
        <of-kanban-loading />
      } @else {
        <div
          id="kanban-panel"
          role="tabpanel"
          [attr.aria-labelledby]="'kanban-panel-tab-' + state.activeView()"
          tabindex="0"
          class="mt-7 min-h-96"
        ></div>
      }
    </of-kanban-layout>
  `,
  host: { class: 'block min-w-0', '[attr.aria-busy]': 'state.loading() || null' },
})
export class KanbanPage {
  protected readonly state = inject(KanbanUiStateService);
}
