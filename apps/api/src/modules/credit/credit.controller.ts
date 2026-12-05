import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CreditService } from "./credit.service";
import { CreatePaymentDto, CreditReasonDto, ListCreditDto } from "./dto/credit-actions.dto";
import { CreatePayableDto, CreateReceivableDto } from "./dto/create-credit.dto";

@ApiTags("credit")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CreditController {
  constructor(private readonly credit: CreditService) {}

  @Get("workspaces/:workspaceId/credit/summary")
  summary(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.credit.summary(workspaceId, user);
  }

  @Get("workspaces/:workspaceId/receivables")
  listReceivables(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCreditDto,
  ) {
    return this.credit.listReceivables(workspaceId, user, query);
  }

  @Post("workspaces/:workspaceId/receivables")
  @ApiOperation({ summary: "Record money owed by a customer" })
  createReceivable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreateReceivableDto,
  ) {
    return this.credit.createReceivable(workspaceId, user, dto, key);
  }

  @Get("workspaces/:workspaceId/receivables/:receivableId")
  getReceivable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("receivableId", new ParseUUIDPipe()) receivableId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.credit.getReceivable(workspaceId, receivableId, user);
  }

  @Post("workspaces/:workspaceId/receivables/:receivableId/payments")
  @ApiOperation({ summary: "Record a customer receipt against a receivable" })
  addReceivablePayment(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("receivableId", new ParseUUIDPipe()) receivableId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.credit.addReceivablePayment(
      workspaceId,
      receivableId,
      user,
      dto,
      key,
    );
  }

  @Post(
    "workspaces/:workspaceId/receivables/:receivableId/payments/:paymentId/reverse",
  )
  @ApiOperation({ summary: "Reverse a customer receipt" })
  reverseReceivablePayment(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("receivableId", new ParseUUIDPipe()) receivableId: string,
    @Param("paymentId", new ParseUUIDPipe()) paymentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreditReasonDto,
  ) {
    return this.credit.reverseReceivablePayment(
      workspaceId,
      receivableId,
      paymentId,
      user,
      dto,
      key,
    );
  }

  @Post("workspaces/:workspaceId/receivables/:receivableId/cancel")
  @ApiOperation({ summary: "Cancel a receivable before any payment" })
  cancelReceivable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("receivableId", new ParseUUIDPipe()) receivableId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreditReasonDto,
  ) {
    return this.credit.cancelReceivable(workspaceId, receivableId, user, dto);
  }

  @Get("workspaces/:workspaceId/payables")
  listPayables(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCreditDto,
  ) {
    return this.credit.listPayables(workspaceId, user, query);
  }

  @Post("workspaces/:workspaceId/payables")
  @ApiOperation({ summary: "Record money owed to a supplier" })
  createPayable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreatePayableDto,
  ) {
    return this.credit.createPayable(workspaceId, user, dto, key);
  }

  @Get("workspaces/:workspaceId/payables/:payableId")
  getPayable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("payableId", new ParseUUIDPipe()) payableId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.credit.getPayable(workspaceId, payableId, user);
  }

  @Post("workspaces/:workspaceId/payables/:payableId/payments")
  @ApiOperation({ summary: "Record a supplier payment against a payable" })
  addPayablePayment(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("payableId", new ParseUUIDPipe()) payableId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.credit.addPayablePayment(
      workspaceId,
      payableId,
      user,
      dto,
      key,
    );
  }

  @Post(
    "workspaces/:workspaceId/payables/:payableId/payments/:paymentId/reverse",
  )
  @ApiOperation({ summary: "Reverse a supplier payment" })
  reversePayablePayment(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("payableId", new ParseUUIDPipe()) payableId: string,
    @Param("paymentId", new ParseUUIDPipe()) paymentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreditReasonDto,
  ) {
    return this.credit.reversePayablePayment(
      workspaceId,
      payableId,
      paymentId,
      user,
      dto,
      key,
    );
  }

  @Post("workspaces/:workspaceId/payables/:payableId/cancel")
  @ApiOperation({ summary: "Cancel a payable before any payment" })
  cancelPayable(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("payableId", new ParseUUIDPipe()) payableId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreditReasonDto,
  ) {
    return this.credit.cancelPayable(workspaceId, payableId, user, dto);
  }
}
