"use client";

import * as React from "react";

export function useResendCooldown(defaultSeconds = 60) {
  const [secondsLeft, setSecondsLeft] = React.useState(0);
  const isCoolingDown = secondsLeft > 0;

  React.useEffect(() => {
    if (!isCoolingDown) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [isCoolingDown]);

  const startCooldown = React.useCallback(
    (seconds?: number) => {
      const nextSeconds =
        typeof seconds === "number" && seconds > 0
          ? Math.ceil(seconds)
          : defaultSeconds;
      setSecondsLeft(nextSeconds);
    },
    [defaultSeconds]
  );

  const resetCooldown = React.useCallback(() => {
    setSecondsLeft(0);
  }, []);

  return {
    secondsLeft,
    isCoolingDown,
    startCooldown,
    resetCooldown,
  };
}
