import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceAccessService } from "./workspace-access.service";
import { WorkspacesController } from "./workspaces.controller";
import { InvitationsController } from "./invitations.controller";
import { WorkspacesService } from "./workspaces.service";

@Module({
  imports: [AuthModule],
  controllers: [WorkspacesController, InvitationsController],
  providers: [WorkspacesService, WorkspaceAccessService],
})
export class WorkspacesModule {}
