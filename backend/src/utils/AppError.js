export class AppError extends Error {
  constructor(statusCode, message, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';

    if (code) {
      this.code = code;
    }
  }
}
