import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { AccountsService } from "./accounts.service";
import { CreateAccountDto } from "./dto/create-account.dto";
import { UpdateAccountDto } from "./dto/update-account.dto";

@ApiTags("accounts")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get("workspaces/:workspaceId/accounts")
  list(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.accounts.list(workspaceId, user);
  }

  @Post("workspaces/:workspaceId/accounts")
  @ApiOperation({
    summary: "Create a manually recorded account and opening balance",
  })
  create(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Headers("idempotency-key") requestKey: string,
    @Body() dto: CreateAccountDto,
  ) {
    return this.accounts.create(workspaceId, user, dto, requestKey);
  }

  @Get("workspaces/:workspaceId/accounts/:accountId")
  get(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("accountId", new ParseUUIDPipe()) accountId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.accounts.get(workspaceId, accountId, user);
  }

  @Patch("workspaces/:workspaceId/accounts/:accountId")
  update(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("accountId", new ParseUUIDPipe()) accountId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.accounts.update(workspaceId, accountId, user, dto);
  }

  @Post("workspaces/:workspaceId/accounts/:accountId/archive")
  archive(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("accountId", new ParseUUIDPipe()) accountId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.accounts.archive(workspaceId, accountId, user);
  }
}
