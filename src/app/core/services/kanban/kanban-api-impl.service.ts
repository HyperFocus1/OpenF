import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_URL } from '@configs/tokens';
import {
  KanbanApiColumn,
  KanbanApiProject,
  KanbanApiTask,
  KanbanCreateProjectRequest,
} from '@core/api/kanban/kanban-api.dto';
import {
  KanbanColumn,
  KanbanPriority,
  KanbanSnapshot,
  KanbanTask,
  ProjectDraft,
  TaskChanges,
  TaskDraft,
  TaskMove,
  TaskPerson,
  TaskReactionChange,
} from '@models/kanban/kanban.model';
import { concatMap, defer, forkJoin, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { SessionService } from '../auth/session.service';
import { KanbanService } from './kanban.service';

const PRIORITIES: KanbanPriority[] = [
  {
    id: 'high',
    label: 'Alta',
    shortLabel: 'Alta',
    rank: 0,
    icon: 'chart',
    tone: 'danger',
    color: '#65503e',
  },
  {
    id: 'medium',
    label: 'Media',
    shortLabel: 'Media',
    rank: 1,
    icon: 'chart',
    tone: 'primary',
    color: '#50513e',
  },
  {
    id: 'low',
    label: 'Baja',
    shortLabel: 'Baja',
    rank: 2,
    icon: 'chart',
    tone: 'neutral',
    color: '#494453',
  },
];

@Injectable()
export class KanbanApiServiceImpl implements KanbanService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly url = inject(API_URL).replace(/\/$/, '') + '/v1';
  private activeProject: KanbanApiProject | null = null;
  private board: KanbanSnapshot | null = null;
  private apiTasks = new Map<string, KanbanApiTask>();

  readBoard(): Observable<KanbanSnapshot | null> {
    return defer(() => {
      if (!this.session.hasProjectInitializer()) {
        this.clearBoard();
        return of(null);
      }
      return this.http.get<KanbanApiProject[]>(this.url + '/projects').pipe(
        switchMap((projects) => {
          // shortcut: the API has no active-project selector; use the first project until routing exposes one.
          const project = projects[0];
          if (!project) {
            this.clearBoard();
            return of(null);
          }
          return this.loadProject(project);
        }),
      );
    });
  }

  createProject(draft: ProjectDraft): Observable<KanbanSnapshot> {
    const request: KanbanCreateProjectRequest = {
      title: draft.title,
      description: draft.description,
    };
    return this.http
      .post<KanbanApiProject>(this.url + '/projects', request)
      .pipe(
        tap(() => this.session.markProjectInitialized()),
        switchMap((project) => this.loadProject(project)),
      );
  }

  createTask(draft: TaskDraft): Observable<KanbanTask> {
    return defer(() => {
      const project = this.requireProject();
      return this.http
        .post<KanbanApiTask>(this.url + '/tasks', {
          projectId: project.id,
          columnId: this.numericId(draft.columnId, 'columna'),
          title: draft.title,
          description: draft.description,
          priority: this.apiPriority(draft.priority),
        })
        .pipe(
          tap((task) => this.apiTasks.set(String(task.id), task)),
          map((task) => this.toTask(task, this.currentUser(project))),
        );
    });
  }

  updateTask(id: string, changes: TaskChanges): Observable<void> {
    return defer(() => {
      if (changes.bookmarked !== undefined) {
        return throwError(() => new Error('La API todavía no admite tareas guardadas.'));
      }
      const task = this.requireTask(id);
      let request: Observable<unknown> = of(undefined);
      if (changes.priority !== undefined) {
        request = request.pipe(
          concatMap(() =>
            this.http
              .put<KanbanApiTask>(`${this.url}/tasks/${task.id}`, {
                title: task.title,
                description: task.description,
                priority: this.apiPriority(changes.priority!),
              })
              .pipe(tap((updated) => this.apiTasks.set(id, updated))),
          ),
        );
      }
      if (changes.columnId !== undefined) {
        request = request.pipe(
          concatMap(() => this.moveTask({ id, columnId: changes.columnId!, beforeId: null })),
        );
      }
      return request.pipe(map(() => undefined));
    });
  }

  moveTask(move: TaskMove): Observable<void> {
    return defer(() => {
      const task = this.requireTask(move.id);
      const destination = [...this.apiTasks.values()]
        .filter(
          (candidate) =>
            candidate.columnId === this.numericId(move.columnId, 'columna') &&
            candidate.id !== task.id,
        )
        .sort((left, right) => left.positionY - right.positionY);
      const beforeIndex = destination.findIndex(
        (candidate) => String(candidate.id) === move.beforeId,
      );
      const positionOrder = beforeIndex < 0 ? destination.length : beforeIndex;
      return this.http
        .patch<KanbanApiTask>(`${this.url}/tasks/${task.id}/position`, {
          columnId: this.numericId(move.columnId, 'columna'),
          positionOrder,
        })
        .pipe(
          switchMap((moved) => {
            const completed = this.board?.columns.find(
              (column) => column.id === move.columnId,
            )?.completed;
            if (completed && moved.status !== 'COMPLETED') {
              return this.http.post<KanbanApiTask>(`${this.url}/tasks/${task.id}/complete`, {});
            }
            if (completed === false && moved.status === 'COMPLETED') {
              return this.http.post<KanbanApiTask>(`${this.url}/tasks/${task.id}/reopen`, {});
            }
            return of(moved);
          }),
          tap((moved) => this.apiTasks.set(move.id, moved)),
          map(() => undefined),
        );
    });
  }

  addComment(): Observable<void> {
    return throwError(() => new Error('La API todavía no admite comentarios.'));
  }

  toggleCommentReaction(_change: TaskReactionChange): Observable<void> {
    return throwError(() => new Error('La API todavía no admite reacciones.'));
  }

  private loadProject(project: KanbanApiProject): Observable<KanbanSnapshot> {
    return forkJoin({
      columns: this.http.get<KanbanApiColumn[]>(`${this.url}/projects/${project.id}/columns`),
      tasks: this.http.get<KanbanApiTask[]>(`${this.url}/projects/${project.id}/tasks`),
    }).pipe(
      map(({ columns, tasks }) => {
        this.activeProject = project;
        this.apiTasks = new Map(tasks.map((task) => [String(task.id), task]));
        this.board = this.toSnapshot(project, columns, tasks);
        return this.board;
      }),
    );
  }

  private clearBoard(): void {
    this.activeProject = null;
    this.board = null;
    this.apiTasks.clear();
  }

  private toSnapshot(
    project: KanbanApiProject,
    columns: KanbanApiColumn[],
    tasks: KanbanApiTask[],
  ): KanbanSnapshot {
    const person = this.currentUser(project);
    const ordered = [...columns].sort((left, right) => left.positionY - right.positionY);
    const completedId = ordered.at(-1)?.id;
    const reviewId = ordered.length > 2 ? ordered.at(-2)?.id : undefined;
    const mappedColumns: KanbanColumn[] = ordered.map((column, index) => {
      const completed = column.id === completedId;
      const review = column.id === reviewId;
      return {
        id: String(column.id),
        projectId: String(column.projectId),
        name: column.name,
        position: column.positionY,
        color: column.color,
        icon: completed ? 'check-circle' : review ? 'eye' : index === 1 ? 'clock' : 'circle',
        tone: completed || index === 1 ? 'primary' : 'neutral',
        completed,
        review,
      };
    });
    return {
      project: {
        accessLabel: 'Privado',
        status: { id: 'active', label: 'En curso', icon: 'circle', tone: 'primary' },
        name: project.title,
        code: String(project.id),
        workspace: 'Tareas',
        tagline: project.description,
        description: project.description,
        sprintGoal: '',
        teamName: '',
        members: [person],
        currentUser: person,
        dateRange: '',
        dueDate: '',
        dueShort: '',
        year: new Date().getFullYear(),
        areas: [],
        weeks: [],
        roadmapTitle: '',
        contact: this.session.user()?.email ?? '',
        social: '',
      },
      columns: mappedColumns,
      priorities: PRIORITIES,
      categories: [{ id: 'uncategorized', label: 'Sin categoría', icon: 'tag', tone: 'neutral' }],
      tools: [],
      defaults: {
        columnId: mappedColumns[0]?.id ?? null,
        priority: 'medium',
        categoryId: 'uncategorized',
        toolIds: [],
      },
      tasks: tasks.map((task) => this.toTask(task, person)),
    };
  }

  private toTask(task: KanbanApiTask, person: TaskPerson): KanbanTask {
    return {
      id: String(task.id),
      code: task.code,
      positionY: task.positionY,
      title: task.title,
      description: task.description ?? '',
      columnId: String(task.columnId),
      priority: task.priority.toLowerCase(),
      categoryId: 'uncategorized',
      toolIds: [],
      assignees: [person],
      due: '',
      amount: '',
      areas: [],
      contact: this.session.user()?.email ?? '',
      social: '',
      files: [],
      comments: [],
      tags: [],
      activity: [],
      commentCount: 0,
      attachmentCount: 0,
      cover: null,
      bookmarked: false,
      startWeek: 0,
      duration: 1,
    };
  }

  private currentUser(project: KanbanApiProject): TaskPerson {
    const user = this.session.user();
    return {
      name: user ? `${user.name} ${user.lastName}`.trim() : `Usuario ${project.userId}`,
      role: 'Miembro',
    };
  }

  private requireProject(): KanbanApiProject {
    if (!this.activeProject) throw new Error('Primero carga un proyecto.');
    return this.activeProject;
  }

  private requireTask(id: string): KanbanApiTask {
    const task = this.apiTasks.get(id);
    if (!task) throw new Error('La tarea no está disponible.');
    return task;
  }

  private numericId(id: string, resource: string): number {
    const value = Number(id);
    if (!Number.isSafeInteger(value) || value <= 0)
      throw new Error(`El ID de ${resource} no es válido.`);
    return value;
  }

  private apiPriority(priority: string): KanbanApiTask['priority'] {
    const value = priority.toUpperCase();
    if (value !== 'LOW' && value !== 'MEDIUM' && value !== 'HIGH') {
      throw new Error('La prioridad no está disponible.');
    }
    return value;
  }
}
