import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { CreditController } from "./credit.controller";
import { CreditService } from "./credit.service";
import { PartiesController } from "./parties.controller";
import { PartiesService } from "./parties.service";

@Module({
  imports: [AuthModule],
  controllers: [CreditController, PartiesController],
  providers: [CreditService, PartiesService, WorkspaceAccessService],
})
export class CreditModule {}
