"use client";

import { createContext, useContext } from "react";

import type { InstagramSelection } from "@/lib/instagram-attribution";
export type { InstagramSelection };
type AddTracking = {
  search: (empty: boolean) => void;
  saved: (listId: string) => void;
  select: (result?: InstagramSelection) => void;
  selection: () => InstagramSelection | undefined;
};
export const AddTrackingContext = createContext<AddTracking | null>(null);
export const useAddTracking = () => useContext(AddTrackingContext);
