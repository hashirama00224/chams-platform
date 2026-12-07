import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Route accessible sans JWT (login, register, refresh). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
