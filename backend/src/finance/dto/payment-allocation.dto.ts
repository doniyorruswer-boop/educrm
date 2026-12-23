import { IsString, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';

export class AllocatePaymentDto {
  @IsString()
  @IsNotEmpty()
  paymentId: string;

  @IsString()
  @IsNotEmpty()
  invoiceId: string;

  @IsNumber()
  @Min(0.01)
  amount: number;
}

export class CreateRefundDto {
  @IsString()
  @IsNotEmpty()
  paymentId: string;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsString()
  @IsNotEmpty()
  reason: string;

  @IsString()
  @IsOptional()
  cashboxId?: string;
}
