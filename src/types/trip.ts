export interface Notification {
  id: string;
  message: string;
  type: "signal" | "stopped" | "speed_violation";
  timestamp: Date;
}

export interface Location {
  lat: number;
  lng: number;
  accuracy_meters?: number;
  altitude_meters?: number;
}

export interface Movement {
  speed_kmh: number;
  heading_degrees: number;
  moving: boolean;
}

export interface Device {
  battery_level: number;
  charging: boolean;
}

export interface Telemetry {
  odometer_km?: number;
  fuel_level_percent?: number;
  engine_hours?: number;
  coolant_temp_celsius?: number;
  oil_pressure_kpa?: number;
  battery_voltage?: number;
}


export interface BaseEvent {
  event_id: string;
  event_type: string;
  timestamp: string;
  vehicle_id: string;
  trip_id: string;
  device_id?: string;
  location?: Location;
  movement?: Movement;
  distance_travelled_km?: number;
  signal_quality?: "excellent" | "good" | "fair" | "poor";
  device?: Device;
  overspeed?: boolean;
}


export interface TripStartedEvent extends BaseEvent {
  event_type: "trip_started";
  planned_distance_km: number;
  estimated_duration_hours: number;
}

export interface TripCompletedEvent extends BaseEvent {
  event_type: "trip_completed";
  total_distance_km: number;
  duration_minutes: number;
  fuel_consumed_percent: number;
  location?: Location;
}

export interface TripCancelledEvent extends BaseEvent {
  event_type: "trip_cancelled";
  cancellation_reason: string;
  distance_completed_km: number;
  elapsed_time_minutes: number;
  location?: Location; 
}

export interface LocationPingEvent extends BaseEvent {
  event_type: "location_ping";
}

export interface SignalLostEvent extends BaseEvent {
  event_type: "signal_lost";
}

export interface SignalRecoveredEvent extends BaseEvent {
  event_type: "signal_recovered";
  signal_lost_duration_seconds?: number;
  signal_quality_after_recovery?: string;
}

export interface VehicleStoppedEvent extends BaseEvent {
  event_type: "vehicle_stopped";
}

export interface VehicleMovingEvent extends BaseEvent {
  event_type: "vehicle_moving";
  stop_duration_minutes?: number;
}

export interface SpeedViolationEvent extends BaseEvent {
  event_type: "speed_violation";
  speed_limit_kmh: number;
  violation_amount_kmh: number;
  severity: string;
}

export interface VehicleTelemetryEvent extends BaseEvent {
  event_type: "vehicle_telemetry";
  telemetry: Telemetry;
}

export interface DeviceErrorEvent extends BaseEvent {
  event_type: "device_error";
  error_type: string;
  error_code: string;
  error_message: string;
  severity: string;
}

export interface BatteryLowEvent extends BaseEvent {
  event_type: "battery_low";
  battery_level_percent: number;
  threshold_percent: number;
  estimated_remaining_hours: number;
}

export interface FuelLevelLowEvent extends BaseEvent {
  event_type: "fuel_level_low";
  fuel_level_percent: number;
  threshold_percent: number;
  estimated_range_km: number;
}

export interface RefuelingStartedEvent extends BaseEvent {
  event_type: "refueling_started";
}

export interface RefuelingCompletedEvent extends BaseEvent {
  event_type: "refueling_completed";
  refuel_duration_minutes: number;
  fuel_level_after_refuel: number;
  fuel_added_percent: number;
}

export type FleetEvent =
  | TripStartedEvent
  | TripCompletedEvent
  | TripCancelledEvent
  | LocationPingEvent
  | SignalLostEvent
  | SignalRecoveredEvent
  | VehicleStoppedEvent
  | VehicleMovingEvent
  | SpeedViolationEvent
  | VehicleTelemetryEvent
  | DeviceErrorEvent
  | BatteryLowEvent
  | FuelLevelLowEvent
  | RefuelingStartedEvent
  | RefuelingCompletedEvent;


export interface ProcessedTrip {
  tripId: string;
  vehicleId: string;
  tripName: string;
  vehicleNumber: string;
  status: "Active" | "Cancelled" | "Delayed" | "Not Started" | "Network Lost" | "Stopped" | "Completed";
  startLocation: Location;
  endLocation?: Location;
  distanceCovered: number;
  totalDistance: number;
  battery: number;
  fuel: number;
  signal: number;
  color: string;
  path: [number, number][];
  events: FleetEvent[];
  startTime?: Date;
  endTime?: Date;
  speedViolations: number;
  lastEventTime?: Date;
  currentLocation?: Location;
  currentSpeed?: number;
  tripIndex: number; 
}


export const TRIP_FILES = {
  trip_1: "trip_1_cross_country.json",
  trip_2: "trip_2_urban_dense.json",
  trip_3: "trip_3_mountain_cancelled.json",
  trip_4: "trip_4_southern_technical.json",
  trip_5: "trip_5_regional_logistics.json",
};

export const TRIP_NAMES = {
  trip_1: "Cross-Country Long Haul",
  trip_2: "Urban Dense Delivery",
  trip_3: "Mountain Route Cancelled",
  trip_4: "Southern Technical Issues",
  trip_5: "Regional Logistics",
};

export const TRIP_COLORS = [
  "#3B82F6", 
  "#10B981", 
  "#EF4444", 
  "#F59E0B", 
  "#8B5CF6",
];


