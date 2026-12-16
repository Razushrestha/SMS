import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Response } from "express";
import { schemaUnavailable } from "./schema-error";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger("Exceptions");

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "string") {
        response.status(status).json({ statusCode: status, message: body });
        return;
      }
      response.status(status).json(body);
      return;
    }

    this.log.error(exception instanceof Error ? exception.stack ?? exception.message : exception);

    const request = host.switchToHttp().getRequest<{ url?: string }>();
    let overflow: unknown = exception;
    for (let i = 0; i < 5 && overflow; i += 1) {
      if (typeof overflow !== "object" || !overflow) break;
      const rec = overflow as { code?: string; message?: string; cause?: unknown };
      if (rec.code === "22003" || /numeric field overflow/i.test(rec.message ?? "")) {
        const path = request.url ?? "";
        const message = /employee/i.test(path) ? "Employee salary is too much" : "This amount is too much";
        response.status(400).json({ statusCode: 400, message });
        return;
      }
      overflow = rec.cause;
    }

    if (schemaUnavailable(exception)) {
      response.status(503).json({
        statusCode: 503,
        message: "A database table is missing or the API is out of date. Run npm run db:migrate, then restart the API.",
      });
      return;
    }

    const raw = exception instanceof Error ? exception.message : "";
    const message =
      !raw || raw === "Internal server error"
        ? "The request could not be completed. Reload the page and try again."
        : raw;
    response.status(500).json({ statusCode: 500, message });
  }
}
