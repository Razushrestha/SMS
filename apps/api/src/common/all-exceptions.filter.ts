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
