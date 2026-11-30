import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideKanban } from '@configs/kanban.providers';
import { API_URL, KANBAN_SERVICE_TOKEN } from '@configs/tokens';
import { SessionService } from '@core/services/auth/session.service';
import { KanbanApiServiceImpl } from '@core/services/kanban/kanban-api-impl.service';
import { KanbanService } from '@core/services/kanban/kanban.service';
import { KanbanStateService } from '@core/services/kanban/kanban-state.service';
import { KanbanApiTask } from '@core/api/kanban/kanban-api.dto';
import { firstValueFrom } from 'rxjs';

const project = { id: 7, userId: 3, title: 'Proyecto real', description: 'Datos de la API' };
const columns = [
  { id: 10, projectId: 7, name: 'Por hacer', color: '#64748b', positionX: 0 },
  { id: 11, projectId: 7, name: 'En progreso', color: '#3b82f6', positionX: 1 },
  { id: 12, projectId: 7, name: 'En revisión', color: '#f59e0b', positionX: 2 },
  { id: 13, projectId: 7, name: 'Finalizado', color: '#22c55e', positionX: 3 },
];
const task: KanbanApiTask = {
  id: 21,
  projectId: 7,
  columnId: 10,
  userId: 3,
  code: 'ABC123',
  title: 'Tarea persistida',
  description: 'Viene del backend',
  status: 'PENDING' as const,
  priority: 'MEDIUM' as const,
  positionY: 100,
  createdAt: '2026-11-30T10:00:00',
  completedAt: null,
};

describe('Kanban API strategy', () => {
  let source: KanbanService;
  let http: HttpTestingController;
  let hasProjectInitializer: boolean;
  let markProjectInitialized: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    hasProjectInitializer = true;
    markProjectInitialized = vi.fn(() => {
      hasProjectInitializer = true;
    });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideKanban(),
        KanbanStateService,
        { provide: API_URL, useValue: '/api' },
        {
          provide: SessionService,
          useValue: {
            user: () => ({
              id: 3,
              email: 'ada@example.test',
              name: 'Ada',
              lastName: 'Lovelace',
            }),
            hasProjectInitializer: () => hasProjectInitializer,
            markProjectInitialized,
          },
        },
      ],
    });
    source = TestBed.inject(KANBAN_SERVICE_TOKEN);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function load(tasks: KanbanApiTask[] = [task]) {
    const pending = firstValueFrom(source.readBoard());
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush([...columns].reverse());
    http.expectOne('/api/v1/projects/7/tasks').flush(tasks);
    const board = await pending;
    if (!board) throw new Error('Se esperaba un tablero.');
    return board;
  }

  it('usa la implementación HTTP y transforma únicamente los datos recibidos', async () => {
    expect(source).toBeInstanceOf(KanbanApiServiceImpl);
    const board = await load();

    expect(board.project.name).toBe('Proyecto real');
    expect(board.project.members[0].name).toBe('Ada Lovelace');
    expect(board.columns.map((column) => column.id)).toEqual(['10', '11', '12', '13']);
    expect(board.tasks).toHaveLength(1);
    expect(board.tasks[0]).toMatchObject({
      id: '21',
      code: 'ABC123',
      title: 'Tarea persistida',
      columnId: '10',
      priority: 'medium',
    });
  });

  it('crea con el contrato Java y reconcilia sin recargar el tablero', () => {
    const state = TestBed.inject(KanbanStateService);
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush(columns);
    http.expectOne('/api/v1/projects/7/tasks').flush([task]);

    state.createTask({
      title: 'Nueva tarea',
      description: 'Persistirla',
      columnId: '11',
      priority: 'high',
    });
    const request = http.expectOne('/api/v1/tasks');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      projectId: 7,
      columnId: 11,
      title: 'Nueva tarea',
      description: 'Persistirla',
      priority: 'HIGH',
    });
    request.flush({ ...task, id: 22, columnId: 11, title: 'Nueva tarea', priority: 'HIGH' });
    expect(state.tasks().find((task) => task.id === '22')).toMatchObject({
      columnId: '11',
      priority: 'high',
    });
    expect(state.saving()).toBe(false);
    http.expectNone((request) => request.method === 'GET');
  });

  it('trata una cuenta sin proyectos como onboarding, no como error', async () => {
    const pending = firstValueFrom(source.readBoard());
    const request = http.expectOne('/api/v1/projects');
    expect(request.request.method).toBe('GET');
    request.flush([]);
    await expect(pending).resolves.toBeNull();
  });

  it('evita una carga y resuelve onboarding inmediatamente si la sesión nunca tuvo proyecto', async () => {
    hasProjectInitializer = false;
    await expect(firstValueFrom(source.readBoard())).resolves.toBeNull();
    http.expectNone('/api/v1/projects');
  });

  it('crea el primer proyecto y abre el tablero generado por el backend', async () => {
    const pending = firstValueFrom(
      source.createProject({ title: 'Mi proyecto', description: 'Objetivo inicial' }),
    );
    const create = http.expectOne('/api/v1/projects');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({
      title: 'Mi proyecto',
      description: 'Objetivo inicial',
    });
    create.flush(project);
    expect(markProjectInitialized).toHaveBeenCalledOnce();
    expect(hasProjectInitializer).toBe(true);
    http.expectOne('/api/v1/projects/7/columns').flush([...columns].reverse());
    http.expectNone('/api/v1/projects/7/tasks');
    await expect(pending).resolves.toMatchObject({
      project: { name: 'Proyecto real' },
      tasks: [],
    });
  });

  it.each([
    ['13', 'COMPLETED'],
    ['11', 'PENDING'],
  ] as const)('mueve a %s y guarda %s con un solo PATCH', async (columnId, status) => {
    await load([{ ...task, status: 'COMPLETED' }]);
    const pending = firstValueFrom(source.moveTask({ id: '21', columnId, beforeId: null }));
    const move = http.expectOne('/api/v1/tasks/21/position');
    expect(move.request.method).toBe('PATCH');
    expect(move.request.body).toEqual({ columnId: Number(columnId), positionOrder: 0, status });
    move.flush({ ...task, columnId: Number(columnId), positionY: 50, status });
    await expect(pending).resolves.toMatchObject({ id: '21', columnId, positionY: 50 });
    http.expectNone((request) => request.method === 'GET' || request.method === 'POST');
  });

  it('confirma movimientos y reutiliza el orden recibido sin recargar el tablero', () => {
    const state = TestBed.inject(KanbanStateService);
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush([...columns].reverse());
    http
      .expectOne('/api/v1/projects/7/tasks')
      .flush([task, { ...task, id: 22, columnId: 13, positionY: 100 }]);
    expect(state.view()!.columns.map((column) => column.id)).toEqual(['10', '11', '12', '13']);

    state.moveTask({ id: '21', columnId: '13', beforeId: '22' });
    const first = http.expectOne('/api/v1/tasks/21/position');
    expect(first.request.body).toEqual({ columnId: 13, positionOrder: 0, status: 'COMPLETED' });
    first.flush({ ...task, columnId: 13, positionY: 50, status: 'COMPLETED' });
    expect(state.tasks().find((task) => task.id === '21')).toMatchObject({
      columnId: '13',
      positionY: 50,
    });
    expect(state.completed()).toBe(2);
    expect(state.saving()).toBe(false);

    state.moveTask({ id: '22', columnId: '13', beforeId: '21' });
    const second = http.expectOne('/api/v1/tasks/22/position');
    expect(second.request.body.positionOrder).toBe(0);
    second.flush({ ...task, id: 22, columnId: 13, positionY: 25, status: 'COMPLETED' });
    expect(state.visibleTasks().map((task) => task.id)).toEqual(['22', '21']);
    http.expectNone((request) => request.method === 'GET' || request.method === 'POST');
  });

  it('cambia de columna desde el detalle sin complete, reopen ni lecturas adicionales', () => {
    const state = TestBed.inject(KanbanStateService);
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush(columns);
    http
      .expectOne('/api/v1/projects/7/tasks')
      .flush([{ ...task, columnId: 13, status: 'COMPLETED' }]);
    state.updateTask('21', { columnId: '11' });
    const move = http.expectOne('/api/v1/tasks/21/position');
    expect(move.request.body).toEqual({ columnId: 11, positionOrder: 0, status: 'PENDING' });
    move.flush({ ...task, columnId: 11, positionY: 100 });
    expect(state.tasks()[0].columnId).toBe('11');
    expect(state.completed()).toBe(0);
    expect(state.saving()).toBe(false);
    http.expectNone((request) => request.method === 'GET' || request.method === 'POST');
  });

  it('conserva el tablero confirmado si falla el PATCH y permite reintentar', () => {
    const state = TestBed.inject(KanbanStateService);
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush(columns);
    http.expectOne('/api/v1/projects/7/tasks').flush([task]);
    state.moveTask({ id: '21', columnId: '13', beforeId: null });
    http.expectOne('/api/v1/tasks/21/position').flush({}, { status: 500, statusText: 'Error' });
    expect(state.tasks()[0].columnId).toBe('10');
    expect(state.error()).toContain('No se pudo guardar');
    expect(state.saving()).toBe(false);
    state.moveTask({ id: '21', columnId: '11', beforeId: null });
    const retry = http.expectOne('/api/v1/tasks/21/position');
    expect(retry.request.body.positionOrder).toBe(0);
    retry.flush({ ...task, columnId: 11 });
    expect(state.tasks()[0].columnId).toBe('11');
    expect(state.error()).toBe('');
    http.expectNone((request) => request.method === 'GET' || request.method === 'POST');
  });
});
