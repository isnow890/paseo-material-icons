import { useRef, useSyncExternalStore } from "react";
import { Image, Pressable, Text, View, type GestureResponderEvent } from "react-native";
import { defineTranslations, useTranslation, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsAction, SettingsCard, SettingsRow, SettingsSection, SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import { defaults, type Store } from "./preferences";
import { images, pairs } from "./icons";
import { fileIcon } from "./resolve";

const messages = defineTranslations({ resources: {
  en: {
    scope: "Where to show icons", files: "File icons", folders: "Folder icons",
    changes: "Apply to Git Changes", arrows: "Show folder arrows",
    style: "Icon style", size: "Icon size", saturation: "Saturation",
    restore: "Default settings", reset: "Reset", preview: "Preview",
    local: "Changes apply immediately to all projects in this app or browser.",
    error: "Local storage is unavailable or invalid. Changes may only last for this session.",
  },
  ko: {
    scope: "적용 범위", files: "파일 아이콘", folders: "폴더 아이콘",
    changes: "Git 변경사항에 적용", arrows: "폴더 펼침 화살표 표시",
    style: "아이콘 스타일", size: "아이콘 크기", saturation: "채도",
    restore: "기본 설정", reset: "기본값 복원", preview: "미리보기",
    local: "이 앱이나 브라우저의 모든 프로젝트에 바로 적용됩니다.",
    error: "저장된 설정을 읽거나 쓸 수 없습니다. 앱을 닫으면 변경한 값이 사라질 수 있습니다.",
  },
}});

type RangeProps = {
  label: string; value: number; min: number; max: number; step: number;
  unit: string; onChange(v: number): void;
  theme: PluginSurfaceProps["theme"]; compact: boolean;
};

function Range({ label, value, min, max, step, unit, onChange, theme, compact }: RangeProps) {
  const width = useRef(0);
  const start = useRef(0);
  const colors = theme.colors;
  const percent = (value - min) / (max - min) * 100;
  const change = (next: number) => {
    if (!Number.isFinite(next)) return;
    const clamped = Math.min(max, Math.max(min, next));
    if (value !== clamped) onChange(clamped);
  };
  function drag(e: GestureResponderEvent) {
    if (!width.current) return;
    const fraction = (e.nativeEvent.pageX - start.current) / width.current;
    change(min + Math.round(fraction * (max - min) / step) * step);
  }
  function button(direction: number) {
    const symbol = direction === 1 ? "+" : "−";
    const disabled = direction === 1 ? value >= max : value <= min;
    return <Pressable accessibilityRole="button" accessibilityLabel={label + " " + symbol}
      onPress={() => change(value + direction * step)} disabled={disabled}
      style={{ width: 28, height: 32, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : 1 }}>
      <Text style={{ color: colors.foreground, fontSize: theme.fontSize?.lg ?? 16 }}>{symbol}</Text>
    </Pressable>;
  }
  return <SettingsRow label={label} hint={value + unit}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {button(-1)}
      <View accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: value + unit }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={e => change(value + (e.nativeEvent.actionName === "increment" ? step : -step))}
        onLayout={e => { width.current = e.nativeEvent.layout.width; }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={e => {
          start.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
          drag(e);
        }}
        onResponderMove={drag}
        style={{ width: compact ? 86 : 148, height: 32, justifyContent: "center", marginHorizontal: 6 }}>
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: colors.border }}>
          <View style={{ width: `${percent}%`, height: 4, borderRadius: 2, backgroundColor: colors.accent }} />
          <View style={{ position: "absolute", left: `${percent}%`, marginLeft: -6, top: -4,
            width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent }} />
        </View>
      </View>
      {button(1)}
    </View>
  </SettingsRow>;
}

const src = pairs.find(([name]) => name === "src") ?? pairs[0];
const samples = ["index.ts", "README.md", "query.sql"].map(fileIcon);

export function IconSettings({ store, theme, layout }: PluginSurfaceProps & { store: Store }) {
  const { t } = useTranslation(messages);
  const { value, failed } = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const active = value.files || value.folders;
  const colors = theme.colors;
  return <View style={{ gap: 16 }}>
    <SettingsSection title={t("scope")}>
      <SettingsCard>
        {(["files", "folders", "changes", "arrows"] as const).map(key =>
          <SettingsSwitch key={key} label={t(key)} value={value[key]}
            disabled={(key === "arrows" && !value.folders) || (key === "changes" && !active)}
            onValueChange={checked => store.update({ [key]: checked })} />)}
      </SettingsCard>
    </SettingsSection>
    <SettingsSection title={t("style")}>
      <SettingsCard>
        {active && <SettingsRow label={t("preview")}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            {value.folders && value.arrows && <Text style={{ color: colors.foregroundMuted,
              fontSize: theme.fontSize?.base ?? 14 }}>›</Text>}
            {[...(value.folders ? [src[1]] : []), ...(value.files ? samples : [])].map(id =>
              <View key={id} style={{ filter: `saturate(${value.saturation}%)` }}>
                <Image source={{ uri: images[id] }} style={{ width: value.size, height: value.size }} />
              </View>)}
          </View>
        </SettingsRow>}
        <Range theme={theme} compact={layout.compact} label={t("size")} value={value.size}
          min={12} max={24} step={1} unit="px" onChange={size => store.update({ size })} />
        <Range theme={theme} compact={layout.compact} label={t("saturation")} value={value.saturation}
          min={0} max={100} step={5} unit="%" onChange={saturation => store.update({ saturation })} />
        <SettingsAction label={t("restore")} actionLabel={t("reset")} onPress={() => store.update(defaults)} />
      </SettingsCard>
    </SettingsSection>
    <Text style={{ fontSize: theme.fontSize?.sm ?? 12, color: failed ? colors.statusWarning : colors.foregroundMuted }}>
      {t(failed ? "error" : "local")}
    </Text>
  </View>;
}
