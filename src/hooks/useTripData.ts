import { useState, useEffect, useCallback, useRef } from "react";
import {
  TRIP_FILES,
  TRIP_NAMES,
  TRIP_COLORS,
  type FleetEvent,
  type ProcessedTrip,
  type TripStartedEvent,
  type TripCancelledEvent,
  type TripCompletedEvent,
  type FuelLevelLowEvent,
  type VehicleTelemetryEvent,
} from "@/types/trip";

const signalQualityToPercent = (quality?: string): number => {
  switch (quality) {
    case "excellent":
      return 95;
    case "good":
      return 75;
    case "fair":
      return 50;
    case "poor":
      return 25;
    default:
      return 0;
  }
};

const processTripEvents = (
  events: FleetEvent[],
  tripIndex: number
): ProcessedTrip => {
  const tripStarted = events.find(
    (e: FleetEvent): e is TripStartedEvent => e.event_type === "trip_started"
  );
  const tripCompleted = events.find(
    (e: FleetEvent): e is TripCompletedEvent =>
      e.event_type === "trip_completed"
  );
  const tripCancelled = events.find(
    (e: FleetEvent): e is TripCancelledEvent =>
      e.event_type === "trip_cancelled"
  );

  if (!tripStarted) throw new Error("Trip must have a trip_started event");

  const tripId = tripStarted.trip_id;
  const vehicleId = tripStarted.vehicle_id;
  const tripName =
    Object.values(TRIP_NAMES)[tripIndex] || `Trip ${tripIndex + 1}`;
  const vehicleNumber = vehicleId;
  const color = TRIP_COLORS[tripIndex] || TRIP_COLORS[0];

  const locationEvents = events.filter(
    (e) => e.location?.lat !== undefined && e.location?.lng !== undefined
  );
  const lastLocationEvent = locationEvents[locationEvents.length - 1];

  let distanceCovered = 0;
  if (tripCompleted) distanceCovered = tripCompleted.total_distance_km || 0;
  else if (tripCancelled)
    distanceCovered = tripCancelled.distance_completed_km || 0;
  else if (lastLocationEvent?.distance_travelled_km !== undefined)
    distanceCovered = lastLocationEvent.distance_travelled_km;

  const totalDistance = tripStarted.planned_distance_km || 0;

  const deviceEvents = events.filter((e) => e.device);
  const latestDevice = deviceEvents[deviceEvents.length - 1];
  const battery = latestDevice?.device?.battery_level || 100;

  const isFuelLevelLowEvent = (e: FleetEvent): e is FuelLevelLowEvent =>
    e.event_type === "fuel_level_low";

  const isVehicleTelemetryEvent = (e: FleetEvent): e is VehicleTelemetryEvent =>
    e.event_type === "vehicle_telemetry";

  const fuelEvents = events.filter(
    (e) => isFuelLevelLowEvent(e) || isVehicleTelemetryEvent(e)
  );

  let fuel = 100;
  if (fuelEvents.length > 0) {
    const latestFuelEvent = fuelEvents[fuelEvents.length - 1];
    if (isVehicleTelemetryEvent(latestFuelEvent))
      fuel = latestFuelEvent.telemetry?.fuel_level_percent ?? fuel;
    else if (isFuelLevelLowEvent(latestFuelEvent))
      fuel = latestFuelEvent.fuel_level_percent ?? fuel;
  }
  if (tripCompleted?.fuel_consumed_percent !== undefined)
    fuel = Math.max(0, 100 - tripCompleted.fuel_consumed_percent);

  const signalEvents = events.filter((e) => e.signal_quality);
  const latestSignal = signalEvents[signalEvents.length - 1];
  const signal = signalQualityToPercent(latestSignal?.signal_quality);

  let status: ProcessedTrip["status"] = "Active";
  if (tripCompleted) status = "Completed";
  else if (tripCancelled) status = "Cancelled";
  else {
    const signalLostEvents = events.filter(
      (e) => e.event_type === "signal_lost"
    );
    const signalRecoveredEvents = events.filter(
      (e) => e.event_type === "signal_recovered"
    );
    if (signalLostEvents.length > signalRecoveredEvents.length)
      status = "Network Lost";
    else {
      const stoppedEvents = events.filter(
        (e) => e.event_type === "vehicle_stopped"
      );
      const movingEvents = events.filter(
        (e) => e.event_type === "vehicle_moving"
      );
      if (stoppedEvents.length > movingEvents.length) status = "Stopped";
    }
  }

  const speedViolations = events.filter(
    (e) => e.event_type === "speed_violation"
  ).length;

  const path: [number, number][] = locationEvents
    .map((e) =>
      e.location ? ([e.location.lng, e.location.lat] as [number, number]) : null
    )
    .filter((p): p is [number, number] => p !== null);

  const startLocation = tripStarted.location || { lat: 0, lng: 0 };

  let endLocation: { lat: number; lng: number } | undefined;
  if (tripCompleted?.location) endLocation = tripCompleted.location;
  else if (tripCancelled?.location) endLocation = tripCancelled.location;
  else if (lastLocationEvent?.location)
    endLocation = lastLocationEvent.location;

  const currentLocation = lastLocationEvent?.location;
  const currentSpeed = lastLocationEvent?.movement?.speed_kmh;

  const startTime = tripStarted.timestamp
    ? new Date(tripStarted.timestamp)
    : undefined;
  const endTime = tripCompleted?.timestamp
    ? new Date(tripCompleted.timestamp)
    : tripCancelled?.timestamp
      ? new Date(tripCancelled.timestamp)
      : undefined;
  const lastEventTime =
    events.length > 0 && events[events.length - 1].timestamp
      ? new Date(events[events.length - 1].timestamp)
      : undefined;

  return {
    tripId,
    vehicleId,
    tripName,
    vehicleNumber,
    status,
    startLocation,
    endLocation,
    distanceCovered,
    totalDistance,
    battery,
    fuel,
    signal,
    color,
    path,
    events,
    startTime,
    endTime,
    speedViolations,
    lastEventTime,
    currentLocation,
    currentSpeed,
    tripIndex,
  };
};

export const useTripData = () => {
  const [trips, setTrips] = useState<ProcessedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulationTime, setSimulationTime] = useState<Date | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<
    1 | 5 | 10 | 20 | 40 | 60 | 100
  >(10);
  const intervalRef = useRef<number | null>(null);
  const startTimeRef = useRef<Date | null>(null);
  const playbackSpeedRef = useRef<1 | 5 | 10 | 20 | 40 | 60 | 100>(10);

  const loadTripData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const tripFiles = Object.values(TRIP_FILES);
      const loadedTrips: ProcessedTrip[] = [];

      for (let i = 0; i < tripFiles.length; i++) {
        const fileName = tripFiles[i];
        try {
          const response = await fetch(`/assessment-fallback-data/${fileName}`);
          if (!response.ok) throw new Error(`Failed to load ${fileName}`);
          const events: FleetEvent[] = await response.json();
          events.sort(
            (a, b) =>
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );

          const hasTripStarted = events.some(
            (e) => e.event_type === "trip_started"
          );
          if (!hasTripStarted) continue;

          const processedTrip = processTripEvents(events, i);
          loadedTrips.push(processedTrip);
        } catch (err) {
          setError(
            `Failed to load ${fileName}: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }

      setTrips(loadedTrips);

      if (loadedTrips.length > 0) {
        const earliestStart = loadedTrips
          .map((t) => t.startTime)
          .filter((t): t is Date => t !== undefined)
          .sort((a, b) => a.getTime() - b.getTime())[0];
        const start = earliestStart ?? new Date();
        setSimulationTime(start);
        startTimeRef.current = start;
      }
    } catch {
      setError("Failed to load trip data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (!isPlaying || !simulationTime) return;

    const updatesPerSecond = 60;
    const millisecondsBetweenUpdates = 1000 / updatesPerSecond;

    const interval = setInterval(() => {
      setSimulationTime((prev) => {
        if (!prev) return prev;
        const secondsToAdvance = playbackSpeedRef.current / updatesPerSecond;
        return new Date(prev.getTime() + secondsToAdvance * 1000);
      });
    }, millisecondsBetweenUpdates);

    intervalRef.current = interval;

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isPlaying, simulationTime]);

  const interpolateLocation = (
    startLoc: { lat: number; lng: number },
    endLoc: { lat: number; lng: number },
    progress: number
  ): { lat: number; lng: number } => ({
    lat: startLoc.lat + (endLoc.lat - startLoc.lat) * progress,
    lng: startLoc.lng + (endLoc.lng - startLoc.lng) * progress,
  });

  const getTripsAtTime = useCallback(
    (time: Date | null): ProcessedTrip[] => {
      if (!time) return trips;

      return trips.map((trip) => {
        const tripStartedEvent = trip.events.find(
          (e) => e.event_type === "trip_started"
        );
        const otherEvents = trip.events.filter(
          (e) =>
            e.event_type !== "trip_started" && new Date(e.timestamp) <= time
        );
        const eventsUpToTime = tripStartedEvent
          ? [tripStartedEvent, ...otherEvents]
          : otherEvents;

        if (eventsUpToTime.length === 0 || !tripStartedEvent) {
          return {
            ...trip,
            status: "Not Started",
            distanceCovered: 0,
            battery: 100,
            fuel: 100,
            signal: 100,
            path: [],
            currentLocation: trip.startLocation,
            currentSpeed: 0,
            speedViolations: 0,
            events: eventsUpToTime,
          };
        }

        const tripStartTime = trip.startTime ?? null;
        if (!tripStartTime || time < tripStartTime) {
          return {
            ...trip,
            status: "Not Started",
            distanceCovered: 0,
            battery: 100,
            fuel: 100,
            signal: 100,
            path: [],
            currentLocation: trip.startLocation,
            currentSpeed: 0,
            speedViolations: 0,
            events: [tripStartedEvent],
          };
        }

        const processedTrip = processTripEvents(eventsUpToTime, trip.tripIndex);
        const allLocationEvents = trip.events
          .filter(
            (e) =>
              e.location?.lat !== undefined && e.location?.lng !== undefined
          )
          .sort(
            (a, b) =>
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );

        let interpolatedLocation =
          processedTrip.currentLocation || trip.startLocation;
        let interpolatedSpeed = processedTrip.currentSpeed || 0;

        if (allLocationEvents.length > 0) {
          const timeMs = time.getTime();
          let prevEvent: FleetEvent | null = null;
          let nextEvent: FleetEvent | null = null;

          for (let i = 0; i < allLocationEvents.length; i++) {
            const eventTime = new Date(
              allLocationEvents[i].timestamp
            ).getTime();
            if (eventTime <= timeMs) prevEvent = allLocationEvents[i];
            else {
              nextEvent = allLocationEvents[i];
              break;
            }
          }

          const getEventLocation = (
            event: FleetEvent
          ): { lat: number; lng: number } | null =>
            event.location
              ? { lat: event.location.lat, lng: event.location.lng }
              : null;

          const prevLocation = prevEvent ? getEventLocation(prevEvent) : null;
          const nextLocation = nextEvent ? getEventLocation(nextEvent) : null;

          if (prevLocation) {
            if (nextLocation) {
              const prevTime = new Date(prevEvent!.timestamp).getTime();
              const nextTime = new Date(nextEvent!.timestamp).getTime();
              const progress = Math.min(
                1,
                Math.max(0, (timeMs - prevTime) / (nextTime - prevTime))
              );
              interpolatedLocation = interpolateLocation(
                prevLocation,
                nextLocation,
                progress
              );

              const prevSpeed = prevEvent?.movement?.speed_kmh;
              const nextSpeed = nextEvent?.movement?.speed_kmh;
              interpolatedSpeed =
                prevSpeed !== undefined && nextSpeed !== undefined
                  ? prevSpeed + (nextSpeed - prevSpeed) * progress
                  : (prevSpeed ?? nextSpeed ?? 0);
            } else {
              interpolatedLocation = prevLocation;
              interpolatedSpeed = prevEvent?.movement?.speed_kmh ?? 0;
            }
          } else interpolatedLocation = trip.startLocation;
        } else interpolatedLocation = trip.startLocation;

        return {
          ...processedTrip,
          startLocation: trip.startLocation,
          endLocation: trip.endLocation,
          startTime: trip.startTime,
          currentLocation: interpolatedLocation,
          currentSpeed: interpolatedSpeed,
        };
      });
    },
    [trips]
  );

  const currentTrips = getTripsAtTime(simulationTime);

  const resetSimulation = useCallback(() => {
    setIsPlaying(false);
    if (startTimeRef.current) setSimulationTime(startTimeRef.current);
  }, []);

  useEffect(() => {
    loadTripData();
  }, [loadTripData]);

  return {
    trips: currentTrips,
    allTrips: trips,
    loading,
    error,
    simulationTime,
    isPlaying,
    playbackSpeed,
    setIsPlaying,
    setPlaybackSpeed,
    resetSimulation,
    setSimulationTime,
  };
};
