/**
 * Project showcase data. Edit this list to add or remove projects; the
 * `/projects` page renders it. Entries are intentionally empty so no fictional
 * history is shown.
 */
export interface Project {
  name: string;
  description: string;
  /** Public project URL (optional). */
  url?: string;
  /** Source repository URL (optional). */
  repository?: string;
  tags: string[];
  status: "active" | "maintained" | "archived" | "planned";
}

export const projects: Project[] = [];
