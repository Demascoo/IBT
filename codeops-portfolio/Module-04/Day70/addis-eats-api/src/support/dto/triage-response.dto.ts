import { IsIn, IsString } from 'class-validator';

export class TriageResponseDto {
  @IsString()
  @IsIn(['DELIVERY_FAILURE', 'FOOD QUALITY', 'PAYMENT', 'ACCOUNT', 'OTHER'])
  category!: string;

  @IsString()
  @IsIn(['LOW', 'HIGH'])
  urgency!: string;
}
