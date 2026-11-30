import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideKanban } from '@configs/kanban.providers';
import { API_URL, KANBAN_SERVICE_TOKEN } from '@configs/tokens';
import { SessionService } from '@core/services/auth/session.service';
import { KanbanApiServiceImpl } from '@core/services/kanban/kanban-api-impl.service';
import { KanbanService } from '@core/services/kanban/kanban.service';
import { firstValueFrom } from 'rxjs';

const project = { id: 7, userId: 3, title: 'Proyecto real', description: 'Datos de la API' };
const columns = [
  { id: 10, projectId: 7, name: 'Por hacer', color: '#64748b', positionY: 0 },
  { id: 11, projectId: 7, name: 'En progreso', color: '#3b82f6', positionY: 1 },
  { id: 12, projectId: 7, name: 'En revisión', color: '#f59e0b', positionY: 2 },
  { id: 13, projectId: 7, name: 'Finalizado', color: '#22c55e', positionY: 3 },
];
const task = {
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

  async function load(tasks = [task]) {
    const pending = firstValueFrom(source.readBoard());
    http.expectOne('/api/v1/projects').flush([project]);
    http.expectOne('/api/v1/projects/7/columns').flush(columns);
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

  it('crea con el contrato Java y convierte sus IDs y enums', async () => {
    await load();
    const pending = firstValueFrom(
      source.createTask({
        title: 'Nueva tarea',
        description: 'Persistirla',
        columnId: '11',
        priority: 'high',
      }),
    );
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
    await expect(pending).resolves.toMatchObject({ id: '22', columnId: '11', priority: 'high' });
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
    http.expectOne('/api/v1/projects/7/columns').flush(columns);
    http.expectOne('/api/v1/projects/7/tasks').flush([]);
    await expect(pending).resolves.toMatchObject({
      project: { name: 'Proyecto real' },
      tasks: [],
    });
  });

  it('mueve por posición y sincroniza el estado completado', async () => {
    await load();
    const pending = firstValueFrom(source.moveTask({ id: '21', columnId: '13', beforeId: null }));
    const move = http.expectOne('/api/v1/tasks/21/position');
    expect(move.request.method).toBe('PATCH');
    expect(move.request.body).toEqual({ columnId: 13, positionOrder: 0 });
    move.flush({ ...task, columnId: 13 });
    const complete = http.expectOne('/api/v1/tasks/21/complete');
    expect(complete.request.method).toBe('POST');
    complete.flush({ ...task, columnId: 13, status: 'COMPLETED', completedAt: '2026-11-30T11:00:00' });
    await expect(pending).resolves.toBeUndefined();
  });
});
