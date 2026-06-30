"use client";

import { useState } from "react";

export function BisuLoadingSpinner({ text = "Loading..." }: { text?: string }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <div className="relative">
        {/* BISU Logo with rotating border */}
        <img
          src={imgError ? "/imgs/bisu-logo2.png" : "https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"}
          alt="BISU Logo"
          className="relative w-24 h-24 object-contain border-4 border-[#4b1d8f] rounded-full animate-spin"
          onError={() => setImgError(true)}
        />
      </div>
      <p className="text-sm text-muted-foreground animate-pulse">{text}</p>
    </div>
  );
}
