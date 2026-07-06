"use client";

import { useState } from "react";

export function BisuLoadingSpinner({ text = "Loading..." }: { text?: string }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <div className="relative">
        {/* Outer rotating border */}
        <div className="absolute inset-0 w-24 h-24 border-4 border-[#4b1d8f] rounded-full animate-spin"></div>
        {/* Inner rotating logo */}
        <img
          src={imgError ? "/imgs/bisu-logo2.png" : "https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"}
          alt="BISU Logo"
          className="relative w-24 h-24 object-contain animate-spin"
          style={{ animationDirection: "reverse" }}
          onError={() => setImgError(true)}
        />
      </div>
      <p className="text-sm text-muted-foreground animate-pulse">{text}</p>
    </div>
  );
}
