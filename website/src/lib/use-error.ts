"use client";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { ApiError } from "./client-api";

export function useErrorText() {
  const t = useTranslations("errors");
  return useCallback((e: unknown) => (e instanceof ApiError && t.has(e.code as "generic") ? t(e.code as "generic") : t("generic")), [t]);
}
