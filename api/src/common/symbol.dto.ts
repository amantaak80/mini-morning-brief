import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

export class SymbolDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9&-]{1,32}$/, {
    message: 'symbol must be 1 to 32 letters, digits, "&" or "-"',
  })
  symbol: string;
}
