import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { wischAktion } from '../wischen';

describe('Wischrichtung', () => {
  it('nach rechts = duplizieren, nach links = löschen', () => {
    expect(wischAktion('right')).toBe('duplizieren');
    expect(wischAktion('left')).toBe('loeschen');
  });
  it('passt zur Bibliothek: öffnen der linken Aktionen (toValue > 0) meldet RIGHT', () => {
    const quelle = readFileSync(
      join(__dirname, '../../../node_modules/react-native-gesture-handler/src/components/ReanimatedSwipeable/ReanimatedSwipeable.tsx'),
      'utf8',
    );
    expect(quelle).toMatch(/toValue > 0 \? SwipeDirection\.RIGHT : SwipeDirection\.LEFT/);
  });
});
