import { Body, Controller, Delete, Get, HttpStatus, Param, Put, Req, UseGuards } from '@nestjs/common';
import { ApiError } from '../common/errors';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { type AuthenticatedRequest, VerifyTokenGuard } from '../auth/verify-token.guard';
import { PlansService } from './plans.service';
import { type PlanPayload, planIdSchema, planSchema } from './schemas';

/**
 * Every route requires a verified ID token and only ever touches the plans of
 * the uid on that token. The plan id comes from the path; a body naming a
 * different id is rejected rather than trusted.
 */
@Controller('plans')
@UseGuards(VerifyTokenGuard)
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    return { ...(await this.plans.list(request.uid)), serverTime: Date.now() };
  }

  @Put(':id')
  async put(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ZodValidationPipe(planIdSchema)) id: string,
    @Body(new ZodValidationPipe(planSchema)) body: PlanPayload,
  ) {
    if (body.id !== id) {
      throw new ApiError(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', 'Plan id in the body does not match the path.', {
        issues: [{ path: 'id', message: 'Must equal the id in the path' }],
      });
    }
    return this.plans.put(request.uid, body);
  }

  @Delete(':id')
  async remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ZodValidationPipe(planIdSchema)) id: string,
  ) {
    await this.plans.remove(request.uid, id);
    return { deleted: true };
  }
}
