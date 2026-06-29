/**
 * Thrown by controllers for expected, client-facing failures (bad input,
 * not found, forbidden, conflict). A central error-handling middleware
 * (see server.ts) catches this and replies with { message } at the
 * given status — anything else thrown is treated as a 500 and logged.
 */
export class HttpError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}
