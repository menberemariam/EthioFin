import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CreateIncomeExpenseDto } from "./dto/create-income-expense.dto";
import { CreateTransferDto } from "./dto/create-transfer.dto";
import { ListTransactionsDto } from "./dto/list-transactions.dto";
import { ReverseTransactionDto } from "./dto/reverse-transaction.dto";
import { UpdateTransactionDto } from "./dto/update-transaction.dto";
import { TransactionsService } from "./transactions.service";

@ApiTags("transactions")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  @Get("workspaces/:workspaceId/transactions/summary")
  summary(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    return this.transactions.summary(workspaceId, user, from, to);
  }

  @Get("workspaces/:workspaceId/transactions")
  list(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListTransactionsDto,
  ) {
    return this.transactions.list(workspaceId, user, query);
  }

  @Post("workspaces/:workspaceId/transactions/income")
  @ApiOperation({ summary: "Record income in a manually tracked account" })
  createIncome(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreateIncomeExpenseDto,
  ) {
    return this.transactions.createIncome(workspaceId, user, dto, key);
  }

  @Post("workspaces/:workspaceId/transactions/expense")
  @ApiOperation({ summary: "Record an expense in a manually tracked account" })
  createExpense(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreateIncomeExpenseDto,
  ) {
    return this.transactions.createExpense(workspaceId, user, dto, key);
  }

  @Post("workspaces/:workspaceId/transactions/transfers")
  @ApiOperation({ summary: "Record an atomic internal account transfer" })
  createTransfer(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: CreateTransferDto,
  ) {
    return this.transactions.createTransfer(workspaceId, user, dto, key);
  }

  @Get("workspaces/:workspaceId/transactions/:transactionId")
  get(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("transactionId", new ParseUUIDPipe()) transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.transactions.get(workspaceId, transactionId, user);
  }

  @Patch("workspaces/:workspaceId/transactions/:transactionId")
  update(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("transactionId", new ParseUUIDPipe()) transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactions.update(workspaceId, transactionId, user, dto);
  }

  @Post("workspaces/:workspaceId/transactions/:transactionId/reverse")
  @ApiOperation({
    summary: "Post a correcting reversal without deleting history",
  })
  reverse(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("transactionId", new ParseUUIDPipe()) transactionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") key: string,
    @Body() dto: ReverseTransactionDto,
  ) {
    return this.transactions.reverse(
      workspaceId,
      transactionId,
      user,
      dto,
      key,
    );
  }
}
