import { Provider } from '@angular/core';
import { KanbanMockServiceImpl } from '@core/services/kanban/kanban-mock-impl.service';
import { KanbanStateService } from '@core/services/kanban/kanban-state.service';
import { KANBAN_SERVICE_TOKEN } from './tokens';

/** Replaced at build time so the mock build remains isolated from the API. */
export function provideKanban(): Provider[] {
  return [{ provide: KANBAN_SERVICE_TOKEN, useClass: KanbanMockServiceImpl }, KanbanStateService];
}
