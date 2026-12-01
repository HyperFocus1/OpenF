import { Component, input, output, signal } from '@angular/core';
import { ColumnId } from '@models/kanban/kanban.model';
import { BoardColumnView } from '@models/kanban/kanban-view.model';
import { Avatar, Icon, Tag } from '@shared/ui';

@Component({
  selector: 'of-kanban-list',
  imports: [Avatar, Icon, Tag],
  template: `
    <div class="flex flex-col gap-4 compact:gap-3" aria-label="Lista de tareas">
      @for (column of columns(); track column.id) {
        <section
          class="overflow-hidden rounded-panel border border-outline-subtle bg-surface"
          [attr.aria-labelledby]="'list-column-heading-' + column.id"
        >
          <header class="flex min-h-12 items-center gap-2.5 bg-surface-active px-4 py-2.5">
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-content [--of-icon-size:15px]"
              [attr.aria-controls]="'list-column-' + column.id"
              [attr.aria-expanded]="!collapsed().has(column.id)"
              (click)="toggle(column.id)"
            >
              <of-icon
                name="chevron"
                class="text-content-muted transition-transform"
                [class.rotate-90]="!collapsed().has(column.id)"
              />
              <span
                class="size-2 shrink-0 rounded-full"
                [style.background-color]="column.color"
              ></span>
              <h2
                class="truncate text-[14px] font-semibold tracking-[-0.01em]"
                [id]="'list-column-heading-' + column.id"
              >
                {{ column.label }}
              </h2>
              <span
                class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-on-primary"
                >{{ column.tasks.length }}</span
              >
            </button>
            <button
              type="button"
              class="flex size-8 items-center justify-center rounded-full border border-outline bg-transparent text-content transition-colors hover:border-content hover:bg-surface [--of-icon-size:15px]"
              [attr.aria-label]="'Añadir tarea en ' + column.label"
              [disabled]="!column.canCreateTask"
              (click)="added.emit(column.id)"
            >
              <of-icon name="plus" />
            </button>
          </header>

          @if (!collapsed().has(column.id)) {
            <div [id]="'list-column-' + column.id" class="overflow-x-auto">
              <table class="w-full min-w-[1080px] table-fixed border-collapse text-left">
                <caption class="of-sr-only">
                  Tareas en
                  {{
                    column.label
                  }}
                </caption>
                <thead class="text-[12px] font-medium text-content-muted">
                  <tr>
                    <th scope="col" class="w-[21%] px-4 py-3 font-medium">Tarea</th>
                    <th scope="col" class="w-[23%] px-4 py-3 font-medium">Descripción</th>
                    <th scope="col" class="w-[11%] px-4 py-3 font-medium">Fecha límite</th>
                    <th scope="col" class="w-[10%] px-4 py-3 font-medium">Responsable</th>
                    <th scope="col" class="w-[13%] px-4 py-3 font-medium">Tipo</th>
                    <th scope="col" class="w-[13%] px-4 py-3 font-medium">Prioridad</th>
                    <th scope="col" class="w-[9%] px-4 py-3 text-right font-medium">Actividad</th>
                  </tr>
                </thead>
                <tbody>
                  @for (task of column.tasks; track task.id) {
                    <tr
                      class="border-t border-outline-subtle text-[13px] transition-colors hover:bg-surface-hover"
                    >
                      <td class="px-4 py-3.5 align-middle">
                        <button
                          type="button"
                          class="flex max-w-full flex-col items-start border-0 bg-transparent p-0 text-left text-content hover:underline hover:underline-offset-4"
                          [attr.aria-label]="task.title"
                          (click)="opened.emit(task.id)"
                        >
                          <span class="line-clamp-2 text-[14px] leading-5 font-semibold">{{
                            task.title
                          }}</span>
                          <span class="mt-1 text-[10px] text-content-muted">{{ task.code }}</span>
                        </button>
                      </td>
                      <td class="px-4 py-3.5 align-middle text-content-muted">
                        <span class="line-clamp-2 leading-5" [title]="task.description">{{
                          task.description
                        }}</span>
                      </td>
                      <td class="px-4 py-3.5 align-middle whitespace-nowrap text-content-muted">
                        {{ task.due || 'Sin fecha' }}
                      </td>
                      <td class="px-4 py-3.5 align-middle">
                        <span class="flex items-center pl-1 [&>of-avatar]:-ml-1">
                          @for (person of task.assignees.slice(0, 3); track person.name) {
                            <of-avatar [name]="person.name" [src]="person.avatarUrl" size="sm" />
                          }
                        </span>
                      </td>
                      <td class="px-4 py-3.5 align-middle">
                        <of-tag [color]="task.category.color">{{ task.category.label }}</of-tag>
                      </td>
                      <td class="px-4 py-3.5 align-middle">
                        <of-tag [color]="task.priority.color" [emoji]="task.priority.emoji">{{
                          task.priority.label
                        }}</of-tag>
                      </td>
                      <td class="px-4 py-3.5 align-middle">
                        <span
                          class="flex items-center justify-end gap-3 text-content-muted [--of-icon-size:14px]"
                        >
                          <span
                            class="inline-flex items-center gap-1"
                            [attr.aria-label]="task.commentCount + ' comentarios'"
                            ><of-icon name="message" />{{ task.commentCount }}</span
                          >
                          <span
                            class="inline-flex items-center gap-1"
                            [attr.aria-label]="task.attachmentCount + ' archivos'"
                            ><of-icon name="file" />{{ task.attachmentCount }}</span
                          >
                          <button
                            type="button"
                            class="flex size-8 items-center justify-center rounded-control border-0 bg-transparent text-content hover:bg-surface-active [--of-icon-size:16px]"
                            [attr.aria-label]="'Abrir ' + task.title"
                            (click)="opened.emit(task.id)"
                          >
                            <of-icon name="more" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  } @empty {
                    <tr class="border-t border-outline-subtle">
                      <td colspan="7" class="px-4 py-7 text-center text-[13px] text-content-muted">
                        No hay tareas en este estado.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </div>
  `,
  host: { class: 'block min-w-0' },
})
export class KanbanList {
  readonly columns = input.required<readonly BoardColumnView[]>();
  readonly opened = output<string>();
  readonly added = output<ColumnId>();
  protected readonly collapsed = signal<ReadonlySet<ColumnId>>(new Set());

  protected toggle(id: ColumnId): void {
    this.collapsed.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}
