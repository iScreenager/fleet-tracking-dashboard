import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import type {
  ProcessedTrip,
  FleetEvent,
  VehicleTelemetryEvent,
} from "@/types/trip";

interface ChartsSectionProps {
  trips: ProcessedTrip[];
}

const vehicleColors = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(38 92% 50%)",
];

const isVehicleTelemetryEvent = (e: FleetEvent): e is VehicleTelemetryEvent =>
  e.event_type === "vehicle_telemetry";

export const ChartsSection = ({ trips }: ChartsSectionProps) => {
  const completedTripsData = useMemo(() => {
    const completed = trips.filter((t) => t.status === "Completed").length;
    const pending = trips.length - completed;
    return [
      { name: "Completed", value: completed },
      { name: "Pending", value: pending },
    ];
  }, [trips]);

  const speedViolationData = useMemo(() => {
    return trips.map((trip) => ({
      vehicle: trip.vehicleNumber,
      violations: trip.speedViolations,
    }));
  }, [trips]);

  const fuelConsumptionData = useMemo(() => {
    const hourlyData: Record<string, Record<string, number>> = {};

    trips.forEach((trip) => {
      const vehicleKey = trip.vehicleNumber;

      trip.events.forEach((event) => {
        if (
          isVehicleTelemetryEvent(event) &&
          event.telemetry?.fuel_level_percent !== undefined
        ) {
          const eventTime = new Date(event.timestamp);
          const hour = eventTime.getHours();
          const hourKey = `${hour.toString().padStart(2, "0")}:00`;

          if (!hourlyData[hourKey]) hourlyData[hourKey] = {};

          hourlyData[hourKey][vehicleKey] =
            100 - event.telemetry.fuel_level_percent;
        }
      });
    });

    return Object.entries(hourlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, vehicles]) => ({
        hour,
        ...vehicles,
      }))
      .slice(0, 12);
  }, [trips]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Completed Trips</CardTitle>
        </CardHeader>
        <CardContent className="pb-8">
        
          <ResponsiveContainer width="100%" height={220}>
     
            <PieChart>
              <Pie
                data={completedTripsData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                dataKey="value">
                <Cell fill="#7F00FF" />
                <Cell fill="#C9C8C7" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: "#7F00FF" }}
              />
              <span className="text-sm text-muted-foreground">
                Completed: {completedTripsData[0].value}/{trips.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: "#C9C8C7" }}
              />
              <span className="text-sm text-muted-foreground">
                Pending: {completedTripsData[1].value}/{trips.length}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Speed Violations</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={speedViolationData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="vehicle"
                stroke="hsl(var(--muted-foreground))"
                fontSize={10}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                }}
              />
              <Bar dataKey="violations" fill="#FA5053" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fuel Consumption</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={fuelConsumptionData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="hour"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              {trips.map((trip, index) => (
                <Line
                  key={trip.vehicleId}
                  type="monotone"
                  dataKey={trip.vehicleNumber}
                  stroke={
                    trip.color || vehicleColors[index % vehicleColors.length]
                  }
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
};
