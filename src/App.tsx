import { useEffect, useRef, useState } from "react";
import "./App.css";
import { DashboardHeader } from "./components/DashboardHeader";
import type { Notification, SpeedViolationEvent } from "./types/trip";
import { StatsCard } from "./components/StatsCard";
import { TrendingUp, Truck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ChartsSection } from "./components/ChartsSection";
import { Button } from "./components/ui/button";
import { useTripData } from "./hooks/useTripData";
import { LiveMap } from "./components/LiveMap";
import { TripCard } from "./components/TripCard";
import notificationSound from "./assets/notification.mp3";

export default function App() {
  const {
    trips,
    allTrips,
    loading,
    error,
    simulationTime,
    isPlaying,
    playbackSpeed,
    setIsPlaying,
    setPlaybackSpeed,
    resetSimulation,
  } = useTripData();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const notifiedSpeedViolationsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (trips.length === 0 || !simulationTime) return;

    const currentTime = simulationTime.getTime();
    const existingIds = new Set(notifications.map((n) => n.id));
    const newNotifications: Notification[] = [];

    trips.forEach((trip) => {
      const signalLostEvents = trip.events.filter(
        (e) => e.event_type === "signal_lost"
      );
      const signalRecoveredEvents = trip.events.filter(
        (e) => e.event_type === "signal_recovered"
      );

      if (
        signalLostEvents.length > signalRecoveredEvents.length &&
        trip.status === "Network Lost"
      ) {
        const lastSignalLost = signalLostEvents[signalLostEvents.length - 1];
        const lostTime = new Date(lastSignalLost.timestamp);
        const minutesLost = (currentTime - lostTime.getTime()) / (1000 * 60);

        if (minutesLost > 5) {
          const notifId = `signal-${trip.tripId}`;
          if (!existingIds.has(notifId)) {
            newNotifications.push({
              id: notifId,
              message: `Vehicle ${trip.vehicleNumber} lost signal for more than ${Math.floor(minutesLost)} minutes`,
              type: "signal",
              timestamp: lostTime,
            });
          }
        }
      }
      const stoppedEvents = trip.events.filter(
        (e) => e.event_type === "vehicle_stopped"
      );
      const movingEvents = trip.events.filter(
        (e) => e.event_type === "vehicle_moving"
      );

      if (
        stoppedEvents.length > movingEvents.length &&
        trip.status === "Stopped"
      ) {
        const lastStopped = stoppedEvents[stoppedEvents.length - 1];
        const stoppedTime = new Date(lastStopped.timestamp);
        const minutesStopped =
          (currentTime - stoppedTime.getTime()) / (1000 * 60);

        if (minutesStopped > 20) {
          const notifId = `stopped-${trip.tripId}`;
          if (!existingIds.has(notifId)) {
            newNotifications.push({
              id: notifId,
              message: `Vehicle ${trip.vehicleNumber} has been stopped for more than ${Math.floor(minutesStopped)} minutes`,
              type: "stopped",
              timestamp: stoppedTime,
            });
          }
        }
      }

      const speedViolationEvents = trip.events.filter((e) => {
        if (e.event_type !== "speed_violation") return false;
        const eventTime = new Date(e.timestamp).getTime();
        return eventTime <= currentTime;
      });

      speedViolationEvents.forEach((event) => {
        const violationId = `speed-${trip.tripId}-${event.timestamp}`;
        if (!notifiedSpeedViolationsRef.current.has(violationId)) {
          const violation = event as SpeedViolationEvent;
          const speedLimit = violation.speed_limit_kmh || 0;
          const violationAmount = violation.violation_amount_kmh || 0;
          const severity = violation.severity || "medium";

          const notifId = `speed-violation-${violationId}`;
          if (!existingIds.has(notifId)) {
            const message = `Vehicle ${trip.vehicleNumber} exceeded speed limit by ${Math.round(violationAmount)} km/h (Limit: ${speedLimit} km/h) - ${severity} severity`;

            newNotifications.push({
              id: notifId,
              message,
              type: "speed_violation",
              timestamp: new Date(event.timestamp),
            });

            notifiedSpeedViolationsRef.current.add(violationId);
          }
        }
      });
    });

    newNotifications.forEach((notif) => {
      const audio = new Audio(notificationSound);

      let toastStyle = {
        background: "#333",
        color: "#fff",
      };

      if (notif.type === "signal") {
        toastStyle = {
          background: "#FAC898",
          color: "#fff",
        };
        toast.error(notif.message, {
          duration: 60000,
          style: toastStyle,
        });
        audio.play();
      } else if (notif.type === "speed_violation") {
        toastStyle = {
          background: "#FAC898",
          color: "#fff",
        };
        toast.error(notif.message, {
          duration: 10000,
          style: toastStyle,
        });
        audio.play();
      } else if (notif.type === "stopped") {
        toastStyle = {
          background: "#1976D2",
          color: "#fff",
        };
        toast.warning(notif.message, {
          duration: 60000,
          style: toastStyle,
        });
        audio.play();
      }
    });

    const filtered = notifications.filter((n) => {
      if (n.type === "speed_violation") return true;
      const tripId = n.id.split("-").slice(1).join("-");
      const trip = trips.find((t) => t.tripId === tripId);
      if (!trip) return false;
      if (n.type === "signal" && trip.status !== "Network Lost") return false;
      if (n.type === "stopped" && trip.status !== "Stopped") return false;
      return true;
    });

    if (
      newNotifications.length > 0 ||
      filtered.length !== notifications.length
    ) {
      setNotifications([...filtered, ...newNotifications]);
    }
  }, [trips, simulationTime, notifications]);

  const handleDismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleReset = () => {
    resetSimulation();
    setNotifications([]);
    notifiedSpeedViolationsRef.current.clear();
  };

  const totalVehicles = trips.length;
  const activeVehicles = trips.filter((t) => t.status === "Active").length;
  const cancelledTrips = trips.filter((t) => t.status === "Cancelled").length;

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader
        notifications={notifications}
        onDismissNotification={handleDismissNotification}
      />

      <main className="container mx-auto px-4 sm:px-6 py-6 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <StatsCard
            title="Total Vehicles"
            value={totalVehicles}
            icon={Truck}
            iconColor="text-blue-500"
          />
          <StatsCard
            title="Active Vehicles"
            value={activeVehicles}
            icon={TrendingUp}
            iconColor="text-green-500"
          />
          <StatsCard
            title="Cancelled Trips"
            value={cancelledTrips}
            icon={XCircle}
            iconColor="text-destructive"
          />
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading trip data...
          </div>
        ) : error ? (
          <div className="text-center py-12 text-destructive">{error}</div>
        ) : (
          <>
            <ChartsSection key={simulationTime?.getTime()} trips={trips} />

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                  Live Vehicle Tracking
                </h2>


                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPlaying(!isPlaying)}>
                    {isPlaying ? "Pause" : "Start"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleReset}>
                    Reset
                  </Button>

   
                  <div className="flex flex-wrap gap-1">
                    {([1, 5, 10, 20, 40, 60, 100] as const).map((s) => (
                      <Button
                        key={s}
                        variant={playbackSpeed === s ? "default" : "outline"}
                        size="sm"
                        onClick={() => setPlaybackSpeed(s)}
                        className="min-w-[48px]">
                        {s}x
                      </Button>
                    ))}
                  </div>

                  {simulationTime && (
                    <div className="text-xs sm:text-sm text-muted-foreground font-mono ml-auto">
                      {simulationTime.toLocaleTimeString("en-US", {
                        hour12: false,
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border bg-card shadow-sm overflow-hidden">
                <LiveMap
                  trips={trips}
                  allTrips={allTrips}
                  simulationTime={simulationTime}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  setIsPlaying={setIsPlaying}
                  setPlaybackSpeed={setPlaybackSpeed}
                  resetSimulation={resetSimulation}
                />
              </div>
            </div>

  
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-4 sm:mb-6">
                Active Trips
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {trips.map((trip) => (
                  <TripCard key={trip.tripId} trip={trip} />
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
