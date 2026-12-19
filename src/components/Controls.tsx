import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { addDays, dayChipLabel, formatClock, parseIso, todayIso, toIso } from "../lib/format";
import { tap } from "../lib/haptics";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

function dateFromIsoAndMinutes(iso: string, minutes: number) {
  const date = parseIso(iso);
  const clock = ((minutes % 1440) + 1440) % 1440;
  date.setHours(Math.floor(clock / 60), clock % 60, 0, 0);
  return date;
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function DateStrip({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const today = todayIso();
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState(() => parseIso(value));
  const days = useMemo(() => {
    const base = Array.from({ length: 14 }, (_, index) => addDays(today, index));
    if (value >= today && !base.includes(value)) return [value, ...base];
    return base;
  }, [today, value]);

  function openPicker() {
    setDraft(parseIso(value < today ? today : value));
    setPicking(true);
    tap("light");
  }

  function applyDate(next: Date) {
    const iso = toIso(next);
    if (iso < today) return;
    onChange(iso);
  }

  function onNativeChange(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === "android") {
      setPicking(false);
      if (event.type !== "set" || !date) return;
      applyDate(date);
      return;
    }
    if (date) setDraft(date);
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
        {days.map((iso) => {
          const selected = iso === value;
          return (
            <Pressable
              key={iso}
              accessibilityRole="button"
              onPress={() => {
                tap("light");
                onChange(iso);
              }}
              style={[styles.dateChip, selected && styles.dateChipOn]}
            >
              <Text style={[styles.dateDow, selected && styles.dateOnText]}>{dayChipLabel(iso, today)}</Text>
              <Text style={[styles.dateNum, selected && styles.dateOnText]}>{Number(iso.slice(-2))}</Text>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Pick any date" onPress={openPicker} style={[styles.dateChip, styles.moreChip]}>
          <Text style={styles.dateDow}>Any day</Text>
          <Text style={styles.moreLabel}>Calendar</Text>
        </Pressable>
      </ScrollView>
      {picking && Platform.OS === "android" ? (
        <DateTimePicker value={draft} mode="date" display="default" minimumDate={startOfToday()} onChange={onNativeChange} />
      ) : null}
      {Platform.OS === "ios" ? (
        <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
          <Pressable style={styles.sheetScrim} onPress={() => setPicking(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Pressable onPress={() => setPicking(false)} hitSlop={10}>
                <Text style={styles.sheetAction}>Cancel</Text>
              </Pressable>
              <Text style={styles.sheetTitle}>Travel day</Text>
              <Pressable
                onPress={() => {
                  applyDate(draft);
                  setPicking(false);
                }}
                hitSlop={10}
              >
                <Text style={[styles.sheetAction, styles.sheetDone]}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={draft}
              mode="date"
              display="inline"
              minimumDate={startOfToday()}
              onChange={onNativeChange}
              style={styles.iosPicker}
            />
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

/** System time picker — any hour and minute of the day. */
export function TimeField({
  label,
  value,
  onChange,
  dateIso,
}: {
  label: string;
  value: number;
  onChange: (minutes: number) => void;
  dateIso?: string;
}) {
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState(() => dateFromIsoAndMinutes(dateIso ?? todayIso(), value));

  function openPicker() {
    setDraft(dateFromIsoAndMinutes(dateIso ?? todayIso(), value));
    setPicking(true);
    tap("light");
  }

  function applyTime(next: Date) {
    onChange(next.getHours() * 60 + next.getMinutes());
  }

  function onNativeChange(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === "android") {
      setPicking(false);
      if (event.type !== "set" || !date) return;
      applyTime(date);
      return;
    }
    if (date) setDraft(date);
  }

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={openPicker} style={styles.timeField}>
        <View>
          <Text style={styles.timeFieldLabel}>{label}</Text>
          <Text style={styles.timeFieldValue}>{formatClock(value)}</Text>
        </View>
        <Text style={styles.timeFieldHint}>Any time</Text>
      </Pressable>

      {picking && Platform.OS === "android" ? (
        <DateTimePicker value={draft} mode="time" display="default" minuteInterval={1} onChange={onNativeChange} />
      ) : null}

      {Platform.OS === "ios" ? (
        <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
          <Pressable style={styles.sheetScrim} onPress={() => setPicking(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Pressable onPress={() => setPicking(false)} hitSlop={10}>
                <Text style={styles.sheetAction}>Cancel</Text>
              </Pressable>
              <Text style={styles.sheetTitle}>{label}</Text>
              <Pressable
                onPress={() => {
                  applyTime(draft);
                  setPicking(false);
                }}
                hitSlop={10}
              >
                <Text style={[styles.sheetAction, styles.sheetDone]}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker value={draft} mode="time" display="spinner" minuteInterval={1} onChange={onNativeChange} />
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

export function ChipStrip({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            onPress={() => {
              tap("light");
              onChange(option.id);
            }}
            style={[styles.timeChip, selected && styles.dateChipOn]}
          >
            <Text style={[styles.timeLabel, selected && styles.dateOnText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function ChoiceRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; hint?: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const wide = options.length > 2;
  return (
    <View style={styles.choices}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            onPress={() => {
              tap("light");
              onChange(option.id);
            }}
            style={[styles.choice, wide && styles.choiceWide, selected && styles.choiceOn]}
          >
            <Text style={[styles.choiceLabel, selected && styles.choiceLabelOn]}>{option.label}</Text>
            {option.hint ? <Text style={[styles.choiceHint, selected && styles.choiceHintOn]}>{option.hint}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <View style={styles.stepperCopy}>
        <Text style={styles.stepperLabel}>{label}</Text>
        {hint ? <Text style={styles.stepperHint}>{hint}</Text> : null}
      </View>
      <View style={styles.stepperControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease"
          disabled={value <= min}
          onPress={() => onChange(value - 1)}
          style={[styles.step, value <= min && styles.stepOff]}
        >
          <Text style={styles.stepGlyph}>−</Text>
        </Pressable>
        <Text style={styles.stepValue}>{value}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Increase"
          disabled={value >= max}
          onPress={() => onChange(value + 1)}
          style={[styles.step, value >= max && styles.stepOff]}
        >
          <Text style={styles.stepGlyph}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function WrapChips({ options, value, onChange }: { options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable key={option} accessibilityRole="button" onPress={() => onChange(option)} style={[styles.wrapChip, selected && styles.dateChipOn]}>
            <Text style={[styles.wrapText, selected && styles.dateOnText]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    marginHorizontal: -20,
    flexGrow: 0,
  },
  stripContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  dateChip: {
    width: 68,
    height: 64,
    borderRadius: 12,
    backgroundColor: colors.paperDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  moreChip: {
    width: 78,
  },
  dateChipOn: {
    backgroundColor: colors.ink,
  },
  dateDow: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.mute,
  },
  dateNum: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    marginTop: 2,
  },
  moreLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    marginTop: 2,
  },
  dateOnText: {
    color: colors.primaryText,
  },
  timeChip: {
    minWidth: 78,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.paperDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  timeLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
  },
  timeField: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 64,
  },
  timeFieldLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.mute,
  },
  timeFieldValue: {
    marginTop: 2,
    fontFamily: fonts.bodySemi,
    fontSize: 22,
  },
  timeFieldHint: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.mute,
  },
  sheetScrim: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingBottom: space[6],
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space[5],
    paddingVertical: space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  sheetTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  sheetAction: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    color: colors.mute,
    minWidth: 64,
  },
  sheetDone: {
    color: colors.focus,
    textAlign: "right",
  },
  iosPicker: {
    alignSelf: "center",
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choice: {
    flexGrow: 1,
    flexBasis: 0,
    borderRadius: 12,
    backgroundColor: colors.paperDeep,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  choiceWide: {
    flexBasis: "47%",
    flexGrow: 1,
  },
  choiceOn: {
    backgroundColor: colors.ink,
  },
  choiceLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    textAlign: "center",
  },
  choiceLabelOn: {
    color: colors.primaryText,
  },
  choiceHint: {
    marginTop: 2,
    color: colors.mute,
    fontSize: 12,
    textAlign: "center",
  },
  choiceHintOn: {
    color: colors.paperMute,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 14,
  },
  stepperCopy: {
    flex: 1,
  },
  stepperLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  stepperHint: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 2,
  },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  step: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paperDeep,
  },
  stepOff: {
    opacity: 0.35,
  },
  stepGlyph: {
    fontFamily: fonts.bodySemi,
    fontSize: 20,
    lineHeight: 22,
  },
  stepValue: {
    minWidth: 22,
    textAlign: "center",
    fontFamily: fonts.bodySemi,
    fontSize: 18,
  },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  wrapChip: {
    borderRadius: 999,
    backgroundColor: colors.paperDeep,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  wrapText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
});
