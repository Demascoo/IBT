import { IsString, MinLength } from 'class-validator';

export class CreateSupportMessageDto {
  @IsString()
  @MinLength(5)
  text!: string;
}
