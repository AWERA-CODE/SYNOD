export interface Room {
  id: string;
  name: string;
  language: string;
  code: string;
  created_at: string;
  visibility?: 'public' | 'private';
  ownerId?: string;
}
