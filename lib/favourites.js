"use client";

import { useEffect, useState } from "react";

const KEY = "slayde-favourites";

export default function FavouritesContextManager() {
  return null; // logic exported below as pure helpers
}

export function readFavourites() {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

export function writeFavourites(list) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
}
