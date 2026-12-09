import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SupportService } from './support.service';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';

@ApiTags('support')
@Controller('support')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Post('triage')
  @ApiOperation({ summary: 'Classify a support message using AI' })
  triage(@Body() dto: CreateSupportMessageDto) {
    // FIXED: Changed to queueTriage
    return this.supportService.queueTriage(dto.text);
  }
}
