import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { CategoriesController } from "./categories.controller";
import { CategoriesService } from "./categories.service";

@Module({
  imports: [AuthModule],
  controllers: [CategoriesController],
  providers: [CategoriesService, WorkspaceAccessService],
})
export class CategoriesModule {}
