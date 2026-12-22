import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('block')
  blockLoop() {
    let sum = 0;
    for (let i = 0; i < 5_000_000_000; i++) {
      sum += i;
    }
    return { done: true, sum };
  }
}
