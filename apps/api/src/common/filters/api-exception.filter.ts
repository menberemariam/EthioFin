import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { Request, Response } from "express";

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const payload =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const rawMessage =
      typeof payload === "object" && payload !== null && "message" in payload
        ? (payload as { message?: unknown }).message
        : typeof payload === "string"
          ? payload
          : undefined;
    const message = Array.isArray(rawMessage)
      ? rawMessage.map(String)
      : typeof rawMessage === "string"
        ? rawMessage
        : status >= HttpStatus.INTERNAL_SERVER_ERROR
          ? "Internal server error"
          : "Request failed";

    response.status(status).json({
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
