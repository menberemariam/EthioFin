import {
  Body,
  Delete,
  Controller,
  Get,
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
import { CreateWorkspaceDto } from "./dto/create-workspace.dto";
import { UpdateWorkspaceDto } from "./dto/update-workspace.dto";
import { CreateInvitationDto } from "./dto/create-invitation.dto";
import { UpdateMemberRoleDto } from "./dto/update-member-role.dto";
import { WorkspacesService } from "./workspaces.service";

@ApiTags("workspaces")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("workspaces")
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  @ApiOperation({ summary: "List workspaces the user belongs to" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.workspaces.listForUser(user);
  }

  @Post()
  @ApiOperation({ summary: "Create a workspace and become its owner" })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWorkspaceDto,
  ) {
    return this.workspaces.create(user, dto);
  }

  @Get(":workspaceId")
  @ApiOperation({ summary: "Get a workspace after membership authorization" })
  get(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workspaces.get(workspaceId, user);
  }

  @Patch(":workspaceId")
  @ApiOperation({ summary: "Rename a workspace with permission" })
  update(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspaces.update(workspaceId, user, dto);
  }

  @Get(":workspaceId/members")
  @ApiOperation({ summary: "List workspace members with authorized access" })
  listMembers(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.workspaces.listMembers(workspaceId, user);
  }

  @Post(":workspaceId/invitations")
  createInvitation(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.workspaces.createInvitation(workspaceId, user, dto);
  }

  @Patch(":workspaceId/members/:memberId")
  updateMemberRole(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("memberId", new ParseUUIDPipe()) memberId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspaces.updateMemberRole(workspaceId, memberId, user, dto);
  }

  @Delete(":workspaceId/members/:memberId")
  async removeMember(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("memberId", new ParseUUIDPipe()) memberId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: true }> {
    await this.workspaces.removeMember(workspaceId, memberId, user);
    return { success: true };
  }
}
