import { useState, useEffect, useRef } from "react";

const locationCache = new Map<string, string>();

let lastRequestTime = 0;
const minRequestInterval = 1000; 
const requestQueue: Array<() => void> = [];
let isProcessingQueue = false;


const processRequestQueue = async () => {
  if (isProcessingQueue || requestQueue.length === 0) return;

  isProcessingQueue = true;

  while (requestQueue.length > 0) {
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;

    if (timeSinceLastRequest < minRequestInterval) {
      await new Promise((resolve) =>
        setTimeout(resolve, minRequestInterval - timeSinceLastRequest)
      );
    }

    const request = requestQueue.shift();
    if (request) {
      lastRequestTime = Date.now();
      request();
    }
  }

  isProcessingQueue = false;
};

export const useLocationName = (
  location: { lat: number; lng: number } | undefined,
  enabled: boolean = true
): string => {
  const [locationName, setLocationName] = useState<string>("");
  const timeoutRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !location || !location.lat || !location.lng) {
      setLocationName("");
      return;
    }


    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }


    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }


    const cacheKey = `${location.lat.toFixed(3)},${location.lng.toFixed(3)}`;

    if (locationCache.has(cacheKey)) {
      setLocationName(locationCache.get(cacheKey) || "");
      return;
    }


    abortControllerRef.current = new AbortController();
    const fetchLocationName = async () => {
      try {
        await new Promise<void>((resolve) => {
          requestQueue.push(async () => {
            try {
              const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${location.lat}&lon=${location.lng}&zoom=10&addressdetails=1`,
                {
                  headers: {
                    "User-Agent": "VehiSight Fleet Tracking App",
                    "Accept-Language": "en",
                  },
                  signal: abortControllerRef.current?.signal,
                }
              );

              if (response.status === 429) {
                console.warn("Rate limited by Nominatim API, backing off...");
                locationCache.set(cacheKey, ""); 
                setLocationName("");
                resolve();
                return;
              }

              if (!response.ok) {
                throw new Error(
                  `Failed to fetch location name: ${response.status}`
                );
              }

              const data = await response.json();

      
              let name = "";
              if (data.address) {
            
                name =
                  data.address.city ||
                  data.address.town ||
                  data.address.village ||
                  data.address.municipality ||
                  data.address.county ||
                  data.address.state ||
                  "";

                if (name && data.address.state) {
                  name = `${name}, ${data.address.state}`;
                } else if (name && data.address.country) {
                  name = `${name}, ${data.address.country}`;
                }

                if (!name && data.display_name) {
                  const parts = data.display_name.split(",");
                  name = parts.slice(0, 2).join(", ").trim();
                }
              }
              locationCache.set(cacheKey, name || "Unknown Location");
              setLocationName(name || "Unknown Location");
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } catch (error: any) {
              if (error.name === "AbortError") {
                return;
              }
              console.error("Error fetching location name:", error);
              setLocationName("");
            } finally {
              resolve();
            }
          });

          processRequestQueue();
        });
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          console.error("Error in fetchLocationName:", error);
        }
      }
    };

  
    const debounceTime = 2000;
    timeoutRef.current = setTimeout(fetchLocationName, debounceTime);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [location, location?.lat, location?.lng, enabled]);

  return locationName;
};
