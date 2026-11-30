import { Provider } from '@angular/core';
import { KanbanApiServiceImpl } from '@core/services/kanban/kanban-api-impl.service';
import { KanbanStateService } from '@core/services/kanban/kanban-state.service';
import { KANBAN_SERVICE_TOKEN } from './tokens';

export function provideKanban(): Provider[] {
  return [{ provide: KANBAN_SERVICE_TOKEN, useClass: KanbanApiServiceImpl }, KanbanStateService];
}
