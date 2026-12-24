import type { Published } from '@/editor/state';

/** An error whose message is written for the person using the editor. Anything else stays in the server log. */
export class PlainError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/** The content points to an upload that is not stored, which would show as a broken image or a dead link. */
export class MissingFileError extends PlainError {
  constructor(path: string) {
    super(`The file ${path.split('/').pop()} is missing. Choose it again, or remove it.`);
  }
}

/** The content changed somewhere else since the editor opened it. */
export class ConflictError extends PlainError {
  constructor(readonly current: Published) {
    super('The site changed somewhere else since you started editing.', 409);
  }
}
