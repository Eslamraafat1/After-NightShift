import { Tabs } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useColors, useT, type Role } from "@/lib/prefs";
import type { Word } from "@/lib/words";
import { Icon, type IconName } from "./icon";
import { RoleHead, roleTone } from "./role-head";

export function RoleTabs({ who, tabs, badge }: { who: Role; tabs: { name: string; label: Word; icon: IconName }[]; badge?: Record<string, number> }) {
  const c = useColors(); const { t, num } = useT();
  return <Tabs screenOptions={{ header: () => <SafeAreaView edges={["top"]} style={{ backgroundColor: c.bg }}><RoleHead who={who} /></SafeAreaView>, sceneStyle: { backgroundColor: c.bg }, tabBarStyle: { backgroundColor: c.surface, borderTopWidth: 0, minHeight: 64 }, tabBarActiveTintColor: c.dark || who !== "buyer" ? c[roleTone[who]] : c.tomato, tabBarInactiveTintColor: c.muted, tabBarLabelStyle: { fontFamily: "ReadexBold", fontSize: 12, lineHeight: 20 }, tabBarBadgeStyle: { backgroundColor: "#ffdf8e", color: "#071d1e", fontFamily: "ReadexBold" } }}>
    {tabs.map((x) => <Tabs.Screen key={x.name} name={x.name} options={{ title: t(x.label), tabBarIcon: ({ color }) => <Icon name={x.icon} color={String(color)} />, tabBarBadge: badge?.[x.name] ? num(badge[x.name]!) : undefined }} />)}
  </Tabs>;
}
