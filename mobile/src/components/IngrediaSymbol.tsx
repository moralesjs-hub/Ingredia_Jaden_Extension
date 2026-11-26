import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

const symbolNames = {
  find: {
    inactive: { ios: 'leaf', android: 'eco', web: 'eco' },
    active: { ios: 'leaf.fill', android: 'eco', web: 'eco' },
  },
  catalog: {
    inactive: { ios: 'book.closed', android: 'menu_book', web: 'menu_book' },
    active: { ios: 'book.closed.fill', android: 'menu_book', web: 'menu_book' },
  },
  saved: {
    inactive: { ios: 'heart', android: 'favorite', web: 'favorite' },
    active: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  },
  list: {
    inactive: { ios: 'list.bullet', android: 'checklist', web: 'checklist' },
    active: { ios: 'list.bullet', android: 'checklist', web: 'checklist' },
  },
  settings: {
    inactive: {
      ios: 'slider.horizontal.3',
      android: 'tune',
      web: 'tune',
    },
    active: {
      ios: 'slider.horizontal.3',
      android: 'tune',
      web: 'tune',
    },
  },
  scan: {
    inactive: {
      ios: 'viewfinder',
      android: 'center_focus_strong',
      web: 'center_focus_strong',
    },
    active: {
      ios: 'viewfinder',
      android: 'center_focus_strong',
      web: 'center_focus_strong',
    },
  },
  add: {
    inactive: { ios: 'plus', android: 'add', web: 'add' },
    active: { ios: 'plus', android: 'add', web: 'add' },
  },
  close: {
    inactive: { ios: 'xmark', android: 'close', web: 'close' },
    active: { ios: 'xmark', android: 'close', web: 'close' },
  },
  check: {
    inactive: { ios: 'checkmark', android: 'check', web: 'check' },
    active: { ios: 'checkmark', android: 'check', web: 'check' },
  },
  library: {
    inactive: {
      ios: 'photo.on.rectangle',
      android: 'photo_library',
      web: 'photo_library',
    },
    active: {
      ios: 'photo.on.rectangle',
      android: 'photo_library',
      web: 'photo_library',
    },
  },
} satisfies Record<
  string,
  Record<'active' | 'inactive', SymbolViewProps['name']>
>;

export type SymbolName = keyof typeof symbolNames;

type IngrediaSymbolProps = {
  symbol: SymbolName;
  color: ColorValue;
  size: number;
  active?: boolean;
};

export function IngrediaSymbol({
  symbol,
  color,
  size,
  active = false,
}: IngrediaSymbolProps) {
  return (
    <SymbolView
      name={symbolNames[symbol][active ? 'active' : 'inactive']}
      tintColor={color}
      size={size}
      weight="regular"
    />
  );
}
