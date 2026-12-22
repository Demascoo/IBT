import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  Res,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiBadRequestResponse,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { OrdersService } from './orders.service';
import { UpdateStatusDto } from './dto/update-status.dto';
import { FindOrdersQueryDto } from './dto/find-orders-query.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderOwnershipGuard } from './guards/order-ownership.guard';

@SkipThrottle({ strict: true })
@ApiBearerAuth()
@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List orders with paging and filters' })
  findAll(@Query() query: FindOrdersQueryDto, @Req() req: any) {
    return this.ordersService.findAll(query, req.user);
  }

  @Get(':id')
  @UseGuards(OrderOwnershipGuard)
  @ApiOperation({ summary: 'One order by id' })
  @ApiResponse({ status: 200, description: 'Returned the order' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return req.order;
  }

  @Roles('customer')
  @Post()
  @ApiOperation({ summary: 'Place a new order (customers only)' })
  @ApiCreatedResponse({ description: 'Created successfully' })
  @ApiBadRequestResponse({ description: 'Validation failed (bad data)' })
  async create(
    @Body() dto: CreateOrderDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const newOrder = await this.ordersService.create(dto, req.user);
    res.header('Location', `/api/v1/orders/${newOrder.id}`);
    return newOrder;
  }

  @Roles('staff', 'restaurant', 'courier')
  @Patch(':id/status')
  @ApiOperation({ summary: 'Move an order along the status machine' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @Req() req: any,
  ) {
    return this.ordersService.updateStatus(id, dto.status, req.user);
  }

  @Delete(':id')
  @UseGuards(OrderOwnershipGuard)
  @ApiOperation({ summary: 'Cancel an order (owner)' })
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@Param('id', ParseIntPipe) id: number): void {
    this.ordersService.cancel(id);
  }
}
