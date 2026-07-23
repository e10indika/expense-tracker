export type ID = string;

export interface BaseEntity {
  id: ID;
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}
