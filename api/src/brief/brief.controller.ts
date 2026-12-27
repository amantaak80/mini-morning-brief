import { Controller, Get, Query } from '@nestjs/common';
import { BriefQueryDto } from './brief-query.dto.js';
import { type Brief, BriefService } from './brief.service.js';

@Controller('brief')
export class BriefController {
  constructor(private readonly briefs: BriefService) {}

  @Get()
  getBrief(@Query() query: BriefQueryDto): Promise<Brief> {
    return this.briefs.getBrief(query.date);
  }

  @Get('dates')
  listDates(): Promise<string[]> {
    return this.briefs.listDates();
  }
}
