"use client";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useCart } from "./cart";
import { useEffect } from "react";
import { api } from "./client-api";
import type { Quote } from "./types";
import { onPrice } from "./visitor";

export function useQuote(destination?: { lat: number; lng: number }, coupons: Record<string, string> = {}) {
  const items = useCart();
  const query = useQuery({
    queryKey: ["quote", items, destination ?? null, coupons], enabled: items.length > 0, placeholderData: keepPreviousData, retry: 1,
    queryFn: () => api<Quote>("/quote", { body: { items, coupons, ...(destination && { destination: { lat: destination.lat, lng: destination.lng } }) } }),
  });
  const { refetch } = query; useEffect(() => onPrice(() => void refetch()), [refetch]);
  return { items, ...query };
}
