"use client";

import { useState } from "react";

export function BisuLoadingSpinner() {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <div className="relative">
        {/* Rotating circular border */}
        <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
        <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
        
        {/* BISU Logo */}
        <img
          src={imgError ? "/imgs/bisu-logo2.png" : "https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"}
          alt="BISU Logo"
          className="relative w-24 h-24 object-contain"
          onError={() => setImgError(true)}
        />
      </div>
      <p className="text-sm text-muted-foreground animate-pulse">Loading...</p>
    </div>
  );
}
