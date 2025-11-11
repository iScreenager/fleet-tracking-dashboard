import { Bell } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import busLogo from "@/assets/bus-logo.png";
import type { Notification } from "@/types/trip";
import { useEffect } from "react";

interface DashboardHeaderProps {
  notifications: Notification[];
  onDismissNotification: (id: string) => void;
}

export const DashboardHeader = ({
  notifications,
  onDismissNotification,
}: DashboardHeaderProps) => {
  useEffect(() => {
    console.log("Notifications updated:", notifications);
  }, [notifications]);

  return (
    <header className="bg-card border-b border-border px-4 sm:px-6 py-3 sm:py-4">
      <div className="flex justify-between gap-3 sm:gap-6">

        <div className="flex items-center gap-2 ">
          <img
            src={busLogo}
            alt="Fleet Logo"
            className="w-6 h-6 sm:w-8 sm:h-8"
          />
          <h1 className="text-md sm:text-2xl font-bold text-foreground whitespace-nowrap">
            Fleet Tracking Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative shrink-0"
                aria-label="Notifications">
                <Bell className="h-4 w-4 sm:h-6 sm:w-6" />
                {notifications.length > 0 && (
                  <Badge
                    variant="destructive"
                    className="absolute -top-1 -right-1 h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center p-0 text-[10px] sm:text-xs">
                    {notifications.length}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-72 sm:w-80 p-2"
              align="end"
              sideOffset={8}>
              <div className="p-3 border-b border-border">
                <h3 className="font-semibold text-sm sm:text-base">
                  Notifications
                </h3>
              </div>
              <div className="max-h-80 overflow-auto">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground text-sm">
                    No new notifications
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-3 sm:p-4 border-b border-border last:border-0 ${
                        notif.type === "signal"
                          ? "bg-destructive/5"
                          : notif.type === "speed_violation"
                            ? "bg-destructive/10"
                            : "bg-warning/5"
                      }`}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs sm:text-sm flex-1">
                          {notif.message}
                        </p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 sm:h-6 sm:w-6 p-0 text-lg leading-none"
                          onClick={() => onDismissNotification(notif.id)}>
                          ×
                        </Button>
                      </div>
                      <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                        {notif.timestamp.toLocaleTimeString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-1">
            <span className="hidden sm:inline text-sm font-medium text-foreground">
              Admin User
            </span>
            <Avatar className="h-6 w-6">
              <AvatarImage src="https://api.dicebear.com/7.x/avataaars/svg?seed=Admin" />
              <AvatarFallback>AD</AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
    </header>
  );
};
