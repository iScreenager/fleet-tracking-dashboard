import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Truck, Battery, Fuel, Signal, MapPin, Gauge,  TriangleAlert } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { ProcessedTrip } from "@/types/trip";
import { useLocationName } from "@/hooks/useLocationName";

interface TripCardProps {
  trip: ProcessedTrip;
}

const statusColors = {
  Active: "bg-green-500", 
  Cancelled: "bg-red-500", 
  Delayed: "bg-yellow-500", 
  "Not Started": "bg-gray-500", 
  "Network Lost": "bg-red-500", 
  Stopped: "bg-yellow-500",
  Completed: "bg-blue-500", 
};

const formatLocation = (
  location: { lat: number; lng: number } | undefined,
  locationName?: string
): string => {
  if (!location) return "N/A";
  if (locationName) {
    return locationName;
  }
  const coords = `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
  return coords;
};


export const TripCard = ({ trip }: TripCardProps) => {
  const {
    tripName,
    vehicleNumber,
    status,
    startLocation,
    endLocation,
    currentLocation,
    distanceCovered,
    totalDistance,
    battery,
    fuel,
    signal,
    currentSpeed,
    speedViolations,
  } = trip;

  const startLocationName = useLocationName(startLocation);
  const currentLocationName = useLocationName(currentLocation);
  const endLocationName = useLocationName(endLocation);

  const progressPercentage =
    totalDistance > 0 ? (distanceCovered / totalDistance) * 100 : 0;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="font-semibold text-lg text-foreground">
              {tripName}
            </h3>
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
              <Truck className="h-4 w-4" />
              {vehicleNumber}
            </p>
          </div>
          <Badge
            className={statusColors[status] || statusColors["Not Started"]}>
            {status}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
     
        <div className="space-y-2">
          <div className="flex items-start gap-2 text-sm">
            <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground">Start Location</p>
              {startLocationName ? (
                <p className="text-xs font-semibold text-foreground">
                  {startLocationName}
                </p>
              ) : (
                <p className="text-xs font-medium text-foreground break-all">
                  {formatLocation(startLocation)}
                </p>
              )}
            </div>
          </div>

          {currentLocation && (
            <div className="flex items-start gap-2 text-sm">
              <MapPin className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground">
                  Current Location
                </p>
                {currentLocationName ? (
                  <p className="text-xs font-semibold text-foreground">
                    {currentLocationName}
                  </p>
                ) : (
                  <p className="text-xs font-medium text-foreground break-all">
                    {formatLocation(currentLocation)}
                  </p>
                )}
              </div>
            </div>
          )}

          {endLocation && (
            <div className="flex items-start gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground">End Location</p>
                {endLocationName ? (
                  <p className="text-xs font-semibold text-foreground">
                    {endLocationName}
                  </p>
                ) : (
                  <p className="text-xs font-medium text-foreground break-all">
                    {formatLocation(endLocation)}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>


        <div>
          <div className="relative">
            <Progress value={progressPercentage} className="h-3" />
            <Truck
              className="absolute h-5 w-5 text-primary -top-1 transition-all duration-300"
              style={{
                left: `calc(${Math.min(progressPercentage, 100)}% - 1px)`,
              }}
            />
          </div>

          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>0 km</span>
            <span className="font-semibold text-foreground">
              {Math.round(distanceCovered * 10) / 10} km /{" "}
              {Math.round(totalDistance * 10) / 10} km
            </span>
          </div>
        </div>

     
        <div className="grid grid-cols-4 gap-2">
          <div className="flex items-center gap-2">
            <Battery
              className={`h-4 w-4 ${battery > 20 ? "text-yellow-500" : "text-red-500"}`}
            />
            <div>
              <p className="text-xs text-muted-foreground">Battery</p>
              <p className="text-sm font-semibold">{Math.round(battery)}%</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Fuel
              className={`h-4 w-4 ${fuel > 20 ? "text-blue-500" : "text-red-500"}`}
            />
            <div>
              <p className="text-xs text-muted-foreground">Fuel</p>
              <p className="text-sm font-semibold">{Math.round(fuel)}%</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Signal
              className={`h-4 w-4 ${signal > 50 ? "text-green-500" : "text-red-500"}`}
            />
            <div>
              <p className="text-xs text-muted-foreground">Signal</p>
              <p className="text-sm font-semibold">{signal}%</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-purple-500" />
            <div>
              <p className="text-xs text-muted-foreground">Speed</p>
              <p className="text-sm font-semibold">
                {currentSpeed !== undefined
                  ? `${Math.round(currentSpeed)} km/h`
                  : "N/A"}
              </p>
            </div>
          </div>
        </div>


        {speedViolations > 0 && (
          <div className="flex items-start gap-2 text-xs text-red-500 pt-2">
            <span className="font-semibold flex justify-center items-center gap-2">
            <TriangleAlert width={14} height={14} color="red"/> {speedViolations} Speed Violation
              {speedViolations > 1 ? "s" : ""}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
