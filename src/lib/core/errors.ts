export type ErrorCode =
  | "invalid"
  | "forbidden"
  | "not_found"
  | "expired"
  | "wrong_code"
  | "wrong_credentials"
  | "conflict"
  | "rate_limited"
  | "unavailable";

/** An expected failure. The message is Persian and safe to show to the person. */
export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
