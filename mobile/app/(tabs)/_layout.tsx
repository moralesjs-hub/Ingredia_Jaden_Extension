import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { IngrediaSymbol } from '@/src/components/IngrediaSymbol';
import { colors, typography } from '@/src/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bone },
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: Platform.OS === 'ios' ? 88 : 66,
          paddingTop: 9,
          paddingBottom: Platform.OS === 'ios' ? 25 : 9,
          backgroundColor: colors.white,
          borderTopColor: colors.hairline,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarItemStyle: { minHeight: 48 },
        tabBarLabelStyle: {
          fontFamily: typography.medium,
          fontSize: 10,
          letterSpacing: 0.25,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Find',
          tabBarIcon: ({ color, focused }) => (
            <IngrediaSymbol symbol="find" active={focused} color={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Catalog',
          tabBarIcon: ({ color, focused }) => (
            <IngrediaSymbol symbol="catalog" active={focused} color={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'Saved',
          tabBarIcon: ({ color, focused }) => (
            <IngrediaSymbol symbol="saved" active={focused} color={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="list"
        options={{
          title: 'List',
          tabBarIcon: ({ color, focused }) => (
            <IngrediaSymbol symbol="list" active={focused} color={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <IngrediaSymbol symbol="settings" active={focused} color={color} size={21} />
          ),
        }}
      />
    </Tabs>
  );
}
