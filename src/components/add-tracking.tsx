"use client";

import { createContext, useContext } from "react";

export type InstagramSelection = { attempt: string; proof: string };
type AddTracking = {
  search: (empty: boolean) => void;
  saved: (listId: string) => void;
  select: (result?: InstagramSelection) => void;
  selection: () => InstagramSelection | undefined;
};
export const AddTrackingContext = createContext<AddTracking | null>(null);
export const useAddTracking = () => useContext(AddTrackingContext);
