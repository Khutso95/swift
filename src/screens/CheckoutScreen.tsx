import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button } from "../components/Button";
import { LookingRadar, RiseIn } from "../components/motion";
import { Paper } from "../components/Paper";
import { PassengerAvatar } from "../components/PassengerAvatar";
import { TopBar } from "../components/TopBar";
import { Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { totalFare, vehicleMeta } from "../data/offers";
import { getCity } from "../data/places";
import { getDeparture, type ApiFailure } from "../lib/api";
import { departureToOffer } from "../lib/apiAdapters";
import { formatClock, formatDateLong, modeLabel, money } from "../lib/format";
import { tap } from "../lib/haptics";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";
import type { Booking, Offer } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Checkout">;

const payments = ["Card · 4242", "Instant EFT"];

export function CheckoutScreen({ navigation, route }: Props) {
  const { profile, bookTrip } = useApp();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [payment, setPayment] = useState(
    payments.includes(profile.preferredPayment) ? profile.preferredPayment : payments[0],
  );
  const [done, setDone] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const from = getCity(route.params.fromId);
  const to = getCity(route.params.toId);
  const nameOk = profile.name.trim().length > 1;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getDeparture(route.params.offerId)
      .then((row) => {
        if (alive) setOffer(departureToOffer(row));
      })
      .catch((err: ApiFailure) => {
        if (alive) setError(err?.message ?? "This departure is no longer listed.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [route.params.offerId]);

  if (loading) {
    return (
      <Paper header={<TopBar title="Confirm" onBack={() => navigation.goBack()} />}>
        <Text>Loading from the Swift system…</Text>
      </Paper>
    );
  }

  if (!offer || !from || !to) {
    return (
      <Paper header={<TopBar title="Confirm" onBack={() => navigation.goBack()} />}>
        <Text>{error ?? "This departure is no longer listed."}</Text>
      </Paper>
    );
  }

  const total = totalFare(offer.price, offer.mode, route.params.seats);

  if (done) {
    return (
      <Paper header={<TopBar title="Booked" />}>
        <RiseIn>
          <LookingRadar label="Looking for a driver" hint={`${done.driverName} is notified. The fare stays held until they accept.`} />
        </RiseIn>
        <Text style={styles.success}>Request sent to {done.driverName}.</Text>
        <Text style={styles.ref}>{done.id}</Text>
        <Text style={styles.successBody}>
          {from.name} to {to.name}
          {"\n"}
          {formatDateLong(done.date)} · leaves {formatClock(done.departMinutes)}
          {"\n"}
          {done.pickup} to {done.dropoff}
        </Text>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            {money(done.total)} is held with {done.payment}. {done.driverName} receives it when they accept. If you don't get the ride, {money(Math.max(0, done.total - 20))} comes back and Swift keeps {money(Math.min(20, done.total))}.
          </Text>
        </View>
        <View style={styles.successActions}>
          <Button
            label="Track this booking"
            onPress={() =>
              navigation.reset({
                index: 1,
                routes: [{ name: "Main" }, { name: "TripStatus", params: { bookingId: done.id } }],
              })
            }
          />
          <Button label="Done" tone="ghost" onPress={() => navigation.reset({ index: 0, routes: [{ name: "Main" }] })} />
        </View>
      </Paper>
    );
  }

  async function confirm() {
    if (!offer || !nameOk || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await bookTrip({
        departureId: offer.id,
        seats: route.params.seats,
        pickup: route.params.pickup,
        dropoff: route.params.dropoff,
        payment,
        pickupLat: route.params.pickupLat,
        pickupLng: route.params.pickupLng,
        dropoffLat: route.params.dropoffLat,
        dropoffLng: route.params.dropoffLng,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      tap("success");
      setDone(result.booking);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper
      header={<TopBar title="Confirm" subtitle={`${from.name} to ${to.name}`} onBack={() => navigation.goBack()} />}
      footer={
        <Button
          label={!nameOk ? "Add your name in Profile" : busy ? "Paying…" : `Pay ${money(total)}`}
          disabled={!nameOk || busy}
          onPress={() => void confirm()}
        />
      }
    >
      <View style={styles.card}>
        <Row label="When" value={`${formatDateLong(offer.date)} · ${formatClock(offer.departMinutes)}`} />
        <Row label="Ride" value={`${modeLabel(offer.mode)} · ${vehicleMeta[offer.vehicleType].label}`} />
        <Row label="Pickup" value={route.params.pickup} />
        <Row label="Drop-off" value={route.params.dropoff} />
        <View style={styles.passengerRow}>
          <PassengerAvatar name={profile.name} photoUri={profile.photoUri} size={40} />
          <View style={styles.passengerCopy}>
            <Text style={styles.rowLabel}>Travelling as</Text>
            <Text style={styles.rowValue}>{`${profile.name} · ${profile.phone}`}</Text>
          </View>
        </View>
        <Row
          label="Fare"
          value={
            offer.mode === "shared"
              ? `${money(offer.price)} × ${route.params.seats}`
              : money(offer.price)
          }
        />
        <Row label="Booking fee" value="R0" />
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{money(total)}</Text>
        </View>
      </View>

      <Text style={styles.section}>Pay now to request the seat</Text>
      {payments.map((option) => {
        const selected = option === payment;
        return (
          <Pressable key={option} onPress={() => setPayment(option)} style={[styles.pay, selected && styles.payOn]}>
            <View style={[styles.radio, selected && styles.radioOn]} />
            <Text style={styles.payLabel}>{option}</Text>
          </Pressable>
        );
      })}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.demo}>Paying sends the request to the driver. They are paid only if they accept. A missed ride is refunded, less R20.</Text>
    </Paper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  row: {
    marginBottom: 12,
  },
  passengerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  passengerCopy: {
    flex: 1,
  },
  rowLabel: {
    color: colors.mute,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontFamily: fonts.bodySemi,
  },
  rowValue: {
    marginTop: 2,
    fontSize: 16,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
  },
  totalLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  total: {
    fontFamily: fonts.bodySemi,
    fontSize: 20,
  },
  section: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    marginTop: 22,
    marginBottom: 10,
  },
  pay: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 8,
  },
  payOn: {
    borderColor: colors.ink,
  },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.mute,
  },
  radioOn: {
    borderColor: colors.ink,
    backgroundColor: colors.amber,
  },
  payLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
  },
  demo: {
    color: colors.mute,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  error: {
    color: colors.clay,
    marginTop: 10,
    lineHeight: 20,
  },
  success: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
  },
  ref: {
    fontFamily: fonts.bodySemi,
    marginTop: 12,
    letterSpacing: 0.4,
  },
  successBody: {
    color: colors.inkSoft,
    marginTop: 10,
    lineHeight: 22,
  },
  notice: {
    marginTop: 18,
    backgroundColor: colors.amberSoft,
    borderRadius: 14,
    padding: 14,
  },
  noticeText: {
    fontSize: 14,
    lineHeight: 20,
  },
  successActions: {
    marginTop: 18,
    gap: 10,
  },
});
