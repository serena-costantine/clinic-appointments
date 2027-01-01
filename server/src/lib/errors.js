// An error with a message that is safe to show to the user.
export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const notFound = (what) => new ApiError(404, `${what} not found.`);
