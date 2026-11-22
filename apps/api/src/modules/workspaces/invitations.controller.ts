import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { AcceptInvitationDto } from "./dto/accept-invitation.dto";
import { WorkspacesService } from "./workspaces.service";

@ApiTags("invitations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("invitations")
export class InvitationsController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Post("accept")
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.workspaces.acceptInvitation(user, dto);
  }
}
