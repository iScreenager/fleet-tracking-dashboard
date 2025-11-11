import { useEffect, useRef, useMemo, memo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ProcessedTrip } from "@/types/trip";

// Fix for default marker icons in React-Leaflet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const vehicleColors: Record<number, string> = {
  1: "#3b82f6", 
  2: "#10b981", 
  3: "#f59e0b", 
  4: "#ef4444",
  5: "#8b5cf6", 
};

function createVehicleIcon(
  color: string,
  status: string,
  vehicleNumber: string
) {
  return L.divIcon({
    className: "vehicle-marker",
    html: `
      <div style="
        position: relative;
        width: 32px;
        height: 32px;
        background-color: ${color};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        ${status === "Completed" ? "opacity: 0.6;" : ""}
        ${status === "Cancelled" ? "opacity: 0.4; background-color: #6b7280;" : ""}
      ">
        <span style="
          color: white;
          font-size: 10px;
          font-weight: bold;
          text-shadow: 1px 1px 2px rgba(0,0,0,0.5);
        ">${vehicleNumber}</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function MapBounds({ trips }: { trips: ProcessedTrip[] }) {
  const map = useMap();
  const hasFittedRef = useRef(false);
  const userInteractedRef = useRef(false);

  useEffect(() => {
    
    if (hasFittedRef.current || userInteractedRef.current || trips.length === 0)
      return;

    const locations = trips
      .map((trip) => trip.currentLocation || trip.startLocation)
      .filter(
        (loc): loc is { lat: number; lng: number } =>
          loc !== undefined && loc.lat !== undefined && loc.lng !== undefined
      );

    if (locations.length > 0) {
      const bounds = L.latLngBounds(
        locations.map((loc) => [loc.lat, loc.lng] as [number, number])
      );
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
        hasFittedRef.current = true;
      }
    }
  }, [trips, map]);

  useEffect(() => {
    const handleInteraction = () => {
      userInteractedRef.current = true;
    };

    map.on("zoomstart", handleInteraction);
    map.on("dragstart", handleInteraction);
    map.on("boxzoomstart", handleInteraction);

    return () => {
      map.off("zoomstart", handleInteraction);
      map.off("dragstart", handleInteraction);
      map.off("boxzoomstart", handleInteraction);
    };
  }, [map]);

  return null;
}


const RoutePath = memo(
  ({
    trip,
    allTrip,
    color,
  }: {
    trip: ProcessedTrip;
    allTrip: ProcessedTrip;
    color: string;
  }) => {
    const path = useMemo(() => {
     
      if (!allTrip.events || !allTrip.startLocation) return [];

      const routePath: [number, number][] = [];


      if (
        allTrip.startLocation &&
        typeof allTrip.startLocation.lat === "number" &&
        typeof allTrip.startLocation.lng === "number" &&
        !isNaN(allTrip.startLocation.lat) &&
        !isNaN(allTrip.startLocation.lng)
      ) {
        routePath.push([allTrip.startLocation.lat, allTrip.startLocation.lng]);
      }

 
      const locationEvents = allTrip.events
        .filter(
          (
            e
          ): e is typeof e & {
            location: { lat: number; lng: number };
            timestamp: string;
          } =>
            e.location !== undefined &&
            e.location.lat !== undefined &&
            e.location.lng !== undefined &&
            typeof e.location.lat === "number" &&
            typeof e.location.lng === "number" &&
            !isNaN(e.location.lat) &&
            !isNaN(e.location.lng) &&
            e.location.lat >= -90 &&
            e.location.lat <= 90 &&
            e.location.lng >= -180 &&
            e.location.lng <= 180 &&
            e.timestamp !== undefined
        )
        .sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );


      locationEvents.forEach((e) => {
        const point: [number, number] = [e.location.lat, e.location.lng];
        const lastPoint = routePath[routePath.length - 1];
        if (
          !lastPoint ||
          lastPoint[0] !== point[0] ||
          lastPoint[1] !== point[1]
        ) {
          routePath.push(point);
        }
      });

      if (
        allTrip.endLocation &&
        typeof allTrip.endLocation.lat === "number" &&
        typeof allTrip.endLocation.lng === "number" &&
        !isNaN(allTrip.endLocation.lat) &&
        !isNaN(allTrip.endLocation.lng)
      ) {
        const endPoint: [number, number] = [
          allTrip.endLocation.lat,
          allTrip.endLocation.lng,
        ];
        const lastPoint = routePath[routePath.length - 1];
        if (
          !lastPoint ||
          lastPoint[0] !== endPoint[0] ||
          lastPoint[1] !== endPoint[1]
        ) {
          routePath.push(endPoint);
        }
      }

      return routePath;
    }, [allTrip.events, allTrip.startLocation, allTrip.endLocation]);

    if (path.length <= 1) return null;

    return (
      <Polyline
        key={`route-${trip.tripId}`}
        positions={path}
        pathOptions={{
          color,
          weight: 5, 
          opacity: 0.8, 
        }}
      />
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.trip.tripId === nextProps.trip.tripId &&
      prevProps.allTrip.tripId === nextProps.allTrip.tripId &&
      prevProps.color === nextProps.color
    );
  }
);

RoutePath.displayName = "RoutePath";


const VehicleMarker = ({
  trip,
  color,
}: {
  trip: ProcessedTrip;
  color: string;
  simulationTime: Date | null;
}) => {
  const currentLocation = trip.currentLocation || trip.startLocation;
  const markerRef = useRef<L.Marker | null>(null);
  const vehicleNumber =
    trip.vehicleNumber?.replace("VH_", "") ||
    trip.vehicleId?.replace("VH_", "") ||
    "?";


  const markerPosition = useMemo<[number, number] | null>(() => {
    if (!currentLocation || !currentLocation.lat || !currentLocation.lng)
      return null;
    return [currentLocation.lat, currentLocation.lng];
  }, [currentLocation]);

  const icon = useMemo(
    () => createVehicleIcon(color, trip.status, vehicleNumber),
    [color, trip.status, vehicleNumber]
  );


  const finalDistanceCovered = trip.distanceCovered || 0;

  const statusLabels: Record<string, string> = {
    Active: "Active",
    Completed: "Completed",
    Cancelled: "Cancelled",
    "Not Started": "Not Started",
    Delayed: "Delayed",
    "Network Lost": "Network Lost",
    Stopped: "Stopped",
  };


  useEffect(() => {
    if (markerRef.current && markerPosition) {
      markerRef.current.setLatLng(markerPosition);
    }
  }, [markerPosition]);

  if (!markerPosition) return null;

  return (
    <Marker
      ref={markerRef}
      position={markerPosition}
      icon={icon}
      key={`marker-${trip.tripId}-${markerPosition[0]}-${markerPosition[1]}`}>
      <Popup>
        <div className="text-sm min-w-[200px]">
          <div className="font-semibold text-foreground mb-2">
            {trip.tripName}
          </div>
          <div className="space-y-1 text-muted-foreground">
            <div>
              <strong>Vehicle Number:</strong> {trip.vehicleNumber}
            </div>
            <div>
              <strong>Distance Covered:</strong>{" "}
              {Math.round(finalDistanceCovered * 10) / 10} km
            </div>
            <div>
              <strong>Status:</strong>{" "}
              {statusLabels[trip.status] || trip.status}
            </div>
            <div></div>
            {trip.currentSpeed && (
              <div>
                <strong>Speed:</strong> {Math.round(trip.currentSpeed)} km/h
              </div>
            )}
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

VehicleMarker.displayName = "VehicleMarker";

interface LiveMapProps {
  trips: ProcessedTrip[];
  allTrips: ProcessedTrip[];
  simulationTime: Date | null;
  isPlaying: boolean;
  playbackSpeed: 1 | 5 | 10 | 20 | 40 | 60 | 100;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: 1 | 5 | 10 | 20 | 40 | 60 | 100) => void;
  resetSimulation: () => void;
}

export const LiveMap = ({ trips, allTrips, simulationTime }: LiveMapProps) => {
  
  const tripComponents = useMemo(() => {
    return trips.map((trip) => {
      const currentLocation = trip.currentLocation || trip.startLocation;
      if (!currentLocation || !currentLocation.lat || !currentLocation.lng)
        return null;

      const allTrip = allTrips.find((t) => t.tripId === trip.tripId) || trip;

      const tripNumber = trip.tripIndex + 1;
      const color = vehicleColors[tripNumber] || vehicleColors[1];

      return (
        <div key={trip.tripId}>
          <RoutePath trip={trip} allTrip={allTrip} color={color} />
          <VehicleMarker
            trip={trip}
            color={color}
            simulationTime={simulationTime}
          />
        </div>
      );
    });
  }, [trips, allTrips, simulationTime]);

  return (
    <div className="w-full h-[500px] rounded-lg overflow-hidden border border-border">
      <MapContainer
        center={[39.8283, -98.5795]} 
        zoom={4}
        style={{ height: "100%", width: "100%" }}
        className="z-0"
        scrollWheelZoom={true}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapBounds trips={trips} />
        {tripComponents}
      </MapContainer>
    </div>
  );
};
