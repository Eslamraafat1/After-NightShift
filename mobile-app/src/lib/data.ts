import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Localized } from "@/contract/types";
import { api, ApiError } from "./api";
import { useT } from "./prefs";
import { hasWord } from "./words";

export const client = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, gcTime: 86_400_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
/** Public shelves survive a restart, and so does what a rider needs on a road without signal. Everything else is fetched again. Signing out clears it all. */
export const keeps = (key: unknown) => /^\/(products|tonight|categories|stores)/.test(String(key)) || key === "/me" || key === "/rider/deliveries" || key === "/rider/summary";
export const persist = { persister: createAsyncStoragePersister({ storage: AsyncStorage, key: "after9.cache" }), maxAge: 86_400_000, buster: "2", dehydrateOptions: { shouldDehydrateQuery: (q: { queryKey: readonly unknown[]; state: { status: string } }) => q.state.status === "success" && keeps(q.queryKey[0]) } };
export const useApi = <T,>(path: string | null, every?: number) => useQuery({ queryKey: [path], queryFn: () => api<T>(path!), enabled: path !== null, refetchInterval: every });
export interface Me { id: string; name: string; named: boolean; roles: string[]; merchants: { id: string; name: Localized; state: string; stateReason: string | null; role: string }[]; seller: { id: string; handle: string; state: string } | null; riders: { id: string; merchantId: string; shop: Localized; online: boolean }[] }
export const useMe = () => useQuery({ queryKey: ["/me"], queryFn: () => api<Me>("/me").catch((e: unknown) => { if (e instanceof ApiError && e.status === 401) return null; throw e; }), staleTime: 60_000 });
/** The person's own name, or nothing while the account still carries ours. */
export const nameOf = (me: Me | null | undefined) => (me?.named ? me.name : "");
export function useProblem() { const { t } = useT(); return (e: unknown) => { const code = e instanceof ApiError ? `e_${e.code}` : "e_INTERNAL"; return t(hasWord(code) ? code : "e_INTERNAL"); }; }
/** A write that refreshes what it touched and reports its own trouble. */
export function useAct() { const q = useQueryClient(); const problem = useProblem(); const [error, setError] = useState<string | null>(null); const m = useMutation({ networkMode: "always", mutationFn: (f: () => Promise<unknown>) => f(), onSettled: () => q.invalidateQueries() }); return { busy: m.isPending, error, setError, act: async (f: () => Promise<unknown>) => { setError(null); try { await m.mutateAsync(f); return true; } catch (e) { setError(problem(e)); return false; } } }; }
