import type {
  CreateGameRequest,
  DailyGameRequest,
  HintRequest,
  LevelId,
  Locale,
  SaveGameRequest,
  ThemeId,
} from '@tintas/contracts';
import { ArrayNotEmpty, ArrayUnique, IsIn, IsInt, Matches, Max, Min } from 'class-validator';
import { LEVEL_IDS } from '../puzzle/levels.js';
import { LOCALES } from '../puzzle/locales.js';
import { THEME_IDS } from '../puzzle/themes.js';

export class DailyGameDto implements DailyGameRequest {
  @IsIn(LOCALES)
  locale: Locale;

  @IsIn(LEVEL_IDS)
  level: LevelId;
}

export class CreateGameDto extends DailyGameDto implements CreateGameRequest {
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(THEME_IDS, { each: true })
  themes: ThemeId[];
}

export class SaveGameDto implements SaveGameRequest {
  @Matches(/^[A-ZÑ.]{1,400}$/)
  letters: string;

  @IsInt()
  @Min(0)
  @Max(2 ** 31 - 1)
  elapsedSeconds: number;
}

export class HintDto extends SaveGameDto implements HintRequest {
  @IsInt()
  @Min(0)
  cell: number;
}
