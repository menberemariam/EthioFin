import { Controller, Get, Module } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("health")
@Controller("health")
class HealthController {
  @Get()
  @ApiOperation({ summary: "Check that the API process is responding" })
  check(): { status: string } {
    return { status: "ok" };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
