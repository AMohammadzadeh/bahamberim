"use client";

import { createContext, useContext } from "react";

type AddTracking = { search: (empty: boolean) => void; saved: (listId: string) => void };
export const AddTrackingContext = createContext<AddTracking | null>(null);
export const useAddTracking = () => useContext(AddTrackingContext);
