import type { LevelId } from '@tintas/contracts';
import { useLocale } from '../../i18n/locale';
import styles from './LevelPicker.module.css';
import { LEVEL_IDS } from './preferences';

interface LevelPickerProps {
  value: LevelId;
  onChange: (level: LevelId) => void;
}

export function LevelPicker({ value, onChange }: LevelPickerProps) {
  const { t } = useLocale();
  return (
    <fieldset className={styles.levels}>
      <legend>{t.home.level}</legend>
      <div className={styles.options}>
        {LEVEL_IDS.map((level) => (
          <label key={level}>
            <input
              type="radio"
              name="level"
              value={level}
              checked={level === value}
              aria-describedby="level-rules"
              onChange={() => onChange(level)}
            />
            {t.levels[level].name}
          </label>
        ))}
      </div>
      <p id="level-rules">{t.levels[value].rules}</p>
    </fieldset>
  );
}
