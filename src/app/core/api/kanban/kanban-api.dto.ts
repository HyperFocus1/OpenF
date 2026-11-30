export interface KanbanApiProject {
  id: number;
  userId: number;
  title: string;
  description: string;
}

export interface KanbanCreateProjectRequest {
  title: string;
  description: string;
}

export interface KanbanApiColumn {
  id: number;
  projectId: number;
  name: string;
  color: string;
  positionX: number;
}

export interface KanbanApiTask {
  id: number;
  projectId: number;
  columnId: number;
  userId: number;
  code: string;
  title: string;
  description: string | null;
  status: 'PENDING' | 'COMPLETED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  positionY: number;
  createdAt: string;
  completedAt: string | null;
}
