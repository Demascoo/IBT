import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  ParseIntPipe,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { Roles } from '../auth/roles.decorator';
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { PageQueryDto } from '../shared/page-query.dto';

// No class-level @Public(): only the read routes are public.
@SkipThrottle({ strict: true })
@ApiTags('dishes')
@Controller('dishes')
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List all dishes with paging' })
  @ApiResponse({ status: 200, description: 'Returns Page<Dish>' })
  findAll(@Query() page: PageQueryDto) {
    return this.dishesService.findAll(page.limit, page.offset);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one dish by ID' })
  @ApiResponse({ status: 200, description: 'Returns the dish' })
  @ApiNotFoundResponse({ description: 'Dish not found' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.dishesService.findOne(id);
  }

  @Roles('restaurant', 'staff')
  @Post()
  @ApiOperation({ summary: 'Create a dish (own restaurant, or staff)' })
  @ApiCreatedResponse({ description: 'Dish created successfully' })
  create(@Body() dto: CreateDishDto, @Req() req: any) {
    return this.dishesService.create(dto, req.user);
  }

  @Roles('restaurant', 'staff')
  @Patch(':id')
  @ApiOperation({ summary: 'Update a dish (own restaurant, or staff)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDishDto,
    @Req() req: any,
  ) {
    return this.dishesService.update(id, dto, req.user);
  }
}
