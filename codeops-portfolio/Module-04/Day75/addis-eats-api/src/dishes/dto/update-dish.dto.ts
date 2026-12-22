import { IsOptional, IsString, IsInt, Min, Length } from 'class-validator';

export class UpdateDishDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  priceSantim?: number;
}
