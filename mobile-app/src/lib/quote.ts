import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Quote } from "@/contract/types";
import { api } from "./api";
import type { Line } from "./cart";

export const useQuote = (items: Line[], destination?: { lat: number; lng: number }, coupons: Record<string, string> = {}) => useQuery({ queryKey: ["quote", items, destination, coupons], enabled: items.length > 0, placeholderData: keepPreviousData, staleTime: 15_000, queryFn: () => api<Quote>("/quote", { body: { items, destination, coupons } }) });
