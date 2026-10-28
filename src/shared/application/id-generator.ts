export interface IdGenerator {
  /** UUID v7 (ordenável pelo instante de criação). */
  next(): string;
}
