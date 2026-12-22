import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  Res,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../auth/public.decorator';
import { Roles } from '../auth/roles.decorator';
import { RestaurantsService } from './restaurants.service';
import { DishesService } from '../dishes/dishes.service';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { PageQueryDto } from '../shared/page-query.dto';
import { ImageFileValidator } from '../common/validators/image-file.validator';

// No class-level @Public(): only the read routes are public.
@SkipThrottle({ strict: true })
@Controller('restaurants')
export class RestaurantsController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
    private readonly dishesService: DishesService,
  ) {}

  @Public()
  @Get()
  findAll(@Query('isOpen') isOpen?: string) {
    const parsedIsOpen =
      isOpen === 'true' ? true : isOpen === 'false' ? false : undefined;
    return this.restaurantsService.findAll(parsedIsOpen);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.restaurantsService.findOne(id);
  }

  // Validate the parent first: a missing restaurant is 404, not an empty page.
  @Public()
  @Get(':id/dishes')
  dishes(@Param('id', ParseIntPipe) id: number, @Query() page: PageQueryDto) {
    this.restaurantsService.findOne(id); // throws 404 if missing
    return this.dishesService.findAllByRestaurant(id, page.limit, page.offset);
  }

  @Roles('staff')
  @Post()
  create(
    @Body() dto: CreateRestaurantDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const newRestaurant = this.restaurantsService.create(dto);
    res.header('Location', `/api/v1/restaurants/${newRestaurant.id}`);
    return newRestaurant;
  }

  @Roles('staff')
  @Post(':id/image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  async uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [new ImageFileValidator({})],
        errorHttpStatusCode: 422,
      }),
    )
    file: any,
  ) {
    return this.restaurantsService.setImage(id, file);
  }
}
