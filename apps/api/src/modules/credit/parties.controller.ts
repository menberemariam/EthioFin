import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CreatePartyDto } from "./dto/create-party.dto";
import { ListPartiesDto } from "./dto/list-parties.dto";
import { UpdatePartyDto } from "./dto/update-party.dto";
import { PartiesService } from "./parties.service";

@ApiTags("credit")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class PartiesController {
  constructor(private readonly parties: PartiesService) {}

  @Get("workspaces/:workspaceId/customers")
  listCustomers(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPartiesDto,
  ) {
    return this.parties.listCustomers(workspaceId, user, query);
  }

  @Post("workspaces/:workspaceId/customers")
  createCustomer(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePartyDto,
  ) {
    return this.parties.createCustomer(workspaceId, user, dto);
  }

  @Get("workspaces/:workspaceId/customers/:customerId")
  getCustomer(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("customerId", new ParseUUIDPipe()) customerId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.parties.getCustomer(workspaceId, customerId, user);
  }

  @Patch("workspaces/:workspaceId/customers/:customerId")
  updateCustomer(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("customerId", new ParseUUIDPipe()) customerId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePartyDto,
  ) {
    return this.parties.updateCustomer(workspaceId, customerId, user, dto);
  }

  @Post("workspaces/:workspaceId/customers/:customerId/archive")
  archiveCustomer(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("customerId", new ParseUUIDPipe()) customerId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.parties.archiveCustomer(workspaceId, customerId, user);
  }

  @Get("workspaces/:workspaceId/suppliers")
  listSuppliers(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPartiesDto,
  ) {
    return this.parties.listSuppliers(workspaceId, user, query);
  }

  @Post("workspaces/:workspaceId/suppliers")
  createSupplier(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePartyDto,
  ) {
    return this.parties.createSupplier(workspaceId, user, dto);
  }

  @Get("workspaces/:workspaceId/suppliers/:supplierId")
  getSupplier(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("supplierId", new ParseUUIDPipe()) supplierId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.parties.getSupplier(workspaceId, supplierId, user);
  }

  @Patch("workspaces/:workspaceId/suppliers/:supplierId")
  updateSupplier(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("supplierId", new ParseUUIDPipe()) supplierId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePartyDto,
  ) {
    return this.parties.updateSupplier(workspaceId, supplierId, user, dto);
  }

  @Post("workspaces/:workspaceId/suppliers/:supplierId/archive")
  archiveSupplier(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("supplierId", new ParseUUIDPipe()) supplierId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.parties.archiveSupplier(workspaceId, supplierId, user);
  }
}
