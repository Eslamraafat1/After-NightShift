/** Errors that are safe to show to API clients. */
export class AppError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
    this.name = "AppError";
  }
}
export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} was not found`);
export const forbidden = () => new AppError(403, "FORBIDDEN", "You do not have access to this");
export const conflict = (code: string, message: string, details?: unknown) => new AppError(409, code, message, details);
