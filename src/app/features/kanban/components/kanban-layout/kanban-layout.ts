import { Component, input, model } from '@angular/core';
import { Tabs, TabOption } from '@shared/ui';

/** Persistent page frame, independent of the board request and its data. */
@Component({
  selector: 'of-kanban-layout',
  imports: [Tabs],
  template: `
    <div class="mx-auto min-w-0 max-w-[1480px] px-8 pt-10 pb-12 compact:px-4 compact:pt-6">
      <header
        class="flex flex-wrap items-center justify-between gap-4 border-b border-outline-subtle pb-5"
      >
        <h1 class="text-[34px] leading-tight font-bold tracking-[-0.03em]">Tasks</h1>
        @if (tabs().length) {
          <of-tabs
            label="Vistas de tareas"
            panelId="kanban-panel"
            [options]="tabs()"
            [(value)]="activeView"
          />
        }
      </header>
      <ng-content />
    </div>
  `,
  host: { class: 'block min-h-dvh min-w-0 bg-canvas text-content' },
})
export class KanbanLayout {
  readonly tabs = input.required<readonly TabOption[]>();
  readonly activeView = model.required<string>();
}
